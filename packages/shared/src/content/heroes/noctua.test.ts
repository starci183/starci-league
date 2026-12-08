import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveSkill } from "../../engine/cast.ts";
import { dealDamage, mitigate } from "../../engine/combat.ts";
import { attack, chooseSummon, createGame, endTurn as endTurnRaw, pass, playSkill, skillCost, chooseDraw, discardCards } from "../../engine/game.ts";
import { createHost, getSkill, loadPlugin, type PluginHost, type World } from "../../engine/host.ts";
import type { Side, Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";
import { allPlugins } from "../index.ts";
import { dodgeChance, NEEDLE_THRUST, NIGHT_GLIDE, ROLL } from "./noctua.ts";


/**
 * Ends a side's turn (discarding its first lasting cards when the End Phase asks for it, hand limit 6); when the next turn
 * waits in its Draw Phase (owner, 2026-12-02), takes the `deck` choice so the turn goes on as the old "draw 1" did (also for a
 * turn still waiting there, after a summon round).
 */
const endTurn = (world: World, side: Side): void => {
  if (world.state.step === "draw" && world.state.turn === side) chooseDraw(world, side, { kind: "deck" });
  endTurnRaw(world, side);
  const pending = world.state.pendingDiscard;
  if (pending?.side === side) {
    const lasting = world.state.players[side].hand.filter((c) => !(c.kind === "skill" && c.temp));
    discardCards(world, side, lasting.slice(0, pending.count).map((c) => c.cid));
  }
  if (world.state.step === "draw" && !world.state.winner) chooseDraw(world, world.state.turn, { kind: "deck" });
};

const B = BALANCE.noctua;

type LaneNo = 0 | 1 | 2 | 3 | 4;

const contentHost = (): PluginHost => {
  const host = createHost();
  for (const plugin of allPlugins) loadPlugin(host, plugin);
  return host;
};

/** A game where A summons `a` and B summons `b` into the middle lane, now in A's main phase. */
const duel = (a: string, b: string, host = contentHost()): { world: World; ua: Unit; ub: Unit } => {
  const world = createGame(host, { seed: 7, rosters: { A: [a], B: [b] } });
  chooseSummon(world, "A", { heroId: a, lane: 2 });
  chooseSummon(world, "B", { heroId: b, lane: 2 });
  const [ua, ub] = world.state.units as [Unit, Unit];
  ua.statuses = [];
  ub.statuses = [];
  return { world, ua, ub };
};

/** Puts one more hero on the board directly (no summon), at full HP. */
const addUnit = (world: World, side: Side, heroId: string, lane: LaneNo): Unit => {
  const hero = world.host.heroes.get(heroId);
  if (!hero) throw new Error(heroId);
  const unit: Unit = {
    uid: `t-${world.state.nextId++}`, heroId, side, lane, role: hero.role, damageType: hero.damageType, base: { ...hero.stats },
    hp: hero.stats.maxHp, shield: 0, statuses: [], stacks: {}, respawnRound: null, cardlessUsed: false,
  };
  world.state.units.push(unit);
  return unit;
};

const giveSkill = (world: World, side: Side, skillId: string, heroId: string): string => {
  const cid = `test-${world.state.nextId++}`;
  world.state.players[side].hand.push({ cid, kind: "skill", skillId, heroId });
  return cid;
};

const giveAttack = (world: World, side: Side): string => {
  const cid = `atk-${world.state.nextId++}`;
  world.state.players[side].hand.push({ cid, kind: "attack" });
  return cid;
};

/** Both sides pass on the open chain (the opponent of `first` first), so it resolves. */
const resolveChain = (world: World, first: Side): void => {
  pass(world, first === "A" ? "B" : "A");
  pass(world, first);
};

/** The temporary cards of one skill the passive handed to `side`. */
const tempCards = (world: World, side: Side, skillId: string) =>
  world.state.players[side].hand.filter((c) => c.kind === "skill" && c.skillId === skillId && c.temp);

/** Physical damage of `amount` on `target` after its Armor. */
const physical = (target: Unit, amount: number): number => Math.round(mitigate(target, amount, "physical"));

const COUNTER = B.p3 + B.p4 * B.stats.ad;

/** B's turn: `attacker` attacks Noctua `ua` with a card; Owl Eyes' roll is then forced to `roll` (1 dodge, 2 no dodge). The chain stays open. */
const openAttack = (world: World, attacker: Unit, ua: Unit, roll: 1 | 2): void => {
  endTurn(world, "A");
  attack(world, "B", attacker.uid, ua.uid, giveAttack(world, "B"));
  assert.ok(ua.stacks[ROLL], "Owl Eyes rolled when the attack joined the chain");
  ua.stacks[ROLL] = roll;
};

const nq = (world: World, ua: Unit, id: string): number | null => skillCost(world, getSkill(world.host, id), ua, [ua]);

test("Noctua Owl Eyes: dodge chance is p1 + p2 x Attack, no cap, and the rolls follow it", () => {
  const { world, ua, ub } = duel("noctua", "valbrand");
  assert.ok(Math.abs(dodgeChance(ua) - (B.p1 + B.p2 * 72)) < 1e-9);
  const rate = (): number => {
    const tries = 600;
    let missed = 0;
    for (let i = 0; i < tries; i++) {
      ua.hp = ua.base.maxHp;
      if (dealDamage(world, ub, ua, 50, "physical", null) === 0) missed++;
    }
    return missed / tries;
  };
  const low = rate();
  assert.ok(Math.abs(low - dodgeChance(ua)) < 0.07, `low ${low}`);
  ua.base.ad = 472;
  assert.ok(Math.abs(dodgeChance(ua) - (B.p1 + B.p2 * 472)) < 1e-9);
  const high = rate();
  assert.ok(high > low + 0.25, `Attack raises the dodge: ${low} -> ${high}`);
  for (let i = 0; i < 100; i++) {
    ua.hp = ua.base.maxHp;
    assert.ok(dealDamage(world, ub, ua, 50, "physical", "valbrand.q") > 0, "skills never miss");
  }
});

test("Noctua Owl Eyes: a dodge counter-stabs the opposite attacker for p3 + p4 x Attack, once, and the attack misses", () => {
  const { world, ua, ub } = duel("noctua", "valbrand");
  openAttack(world, ub, ua, 1);
  const before = ub.hp;
  resolveChain(world, "B");
  assert.equal(ua.hp, ua.base.maxHp, "the hit missed");
  assert.equal(before - ub.hp, physical(ub, COUNTER));
});

test("Noctua Owl Eyes: no counter-stab on an attacker who is not opposite; her Q and E are closed to it", () => {
  const { world, ua, ub } = duel("noctua", "valbrand");
  ua.lane = 1;
  const pyrra = addUnit(world, "B", "pyrra", 2);
  endTurn(world, "A");
  attack(world, "B", pyrra.uid, ua.uid, giveAttack(world, "B"));
  for (const roll of [1, 2] as const) {
    ua.stacks[ROLL] = roll;
    assert.equal(nq(world, ua, NEEDLE_THRUST), null);
    assert.equal(nq(world, ua, NIGHT_GLIDE), null);
  }
  ua.stacks[ROLL] = 1;
  const hpPyrra = pyrra.hp;
  const hpValbrand = ub.hp;
  resolveChain(world, "B");
  assert.equal(ua.hp, ua.base.maxHp);
  assert.equal(pyrra.hp, hpPyrra, "Pyrra is not opposite: no counter");
  assert.equal(ub.hp, hpValbrand);
});

test("Noctua Owl Eyes: each rolled hit gives temporary Q and E cards with chance p5 / p6 (start certain); they last through the enemy's next turn", () => {
  const { world, ua, ub } = duel("noctua", "valbrand");
  world.state.players.A.hand = [];
  openAttack(world, ub, ua, 2);
  const q = tempCards(world, "A", NEEDLE_THRUST);
  const e = tempCards(world, "A", NIGHT_GLIDE);
  assert.equal(q.length, B.p5);
  assert.equal(e.length, B.p6);
  const card = q[0];
  assert.ok(card?.kind === "skill" && card.tempUntil === "B");
  // The chance is X,Y: with p5 = 0.5 about half of the rolls give a Q card.
  const stats = BALANCE.noctua as { p5: number };
  const saved = stats.p5;
  stats.p5 = 0.5;
  try {
    let got = 0;
    for (let i = 0; i < 200; i++) {
      world.state.players.A.hand = [];
      ua.stacks[ROLL] = 0;
      ua.hp = ua.base.maxHp;
      dealDamage(world, ub, ua, 1, "physical", null);
      got += tempCards(world, "A", NEEDLE_THRUST).length;
    }
    assert.ok(got > 70 && got < 130, `about half: ${got}`);
  } finally {
    stats.p5 = saved;
  }
});

test("Noctua Q Needle Thrust: Quick, playable only after a dodge; adds q1 + q2 x Attack to the counter-stab", () => {
  const { world, ua, ub } = duel("noctua", "valbrand");
  assert.equal(getSkill(world.host, NEEDLE_THRUST).speed, "quick");
  assert.equal(nq(world, ua, NEEDLE_THRUST), null, "no chain");
  openAttack(world, ub, ua, 2);
  assert.equal(nq(world, ua, NEEDLE_THRUST), null, "Owl Eyes failed to dodge");
  ua.stacks[ROLL] = 1;
  assert.equal(nq(world, ua, NEEDLE_THRUST), B.q0);
  const card = tempCards(world, "A", NEEDLE_THRUST)[0];
  assert.ok(card);
  playSkill(world, "A", card.cid, ua.uid, [ua.uid]);
  assert.equal(nq(world, ua, NEEDLE_THRUST), null, "once per attack");
  const before = ub.hp;
  resolveChain(world, "A");
  assert.equal(ua.hp, ua.base.maxHp);
  assert.equal(before - ub.hp, physical(ub, COUNTER + B.q1 + B.q2 * B.stats.ad));
  assert.equal(nq(world, ua, NEEDLE_THRUST), null, "the window is closed");
});

test("Noctua E Night Glide: Quick, playable only when Owl Eyes failed; the hit then misses and the counter-stab follows", () => {
  const { world, ua, ub } = duel("noctua", "valbrand");
  assert.equal(getSkill(world.host, NIGHT_GLIDE).speed, "quick");
  assert.equal(nq(world, ua, NIGHT_GLIDE), null, "no chain");
  openAttack(world, ub, ua, 1);
  assert.equal(nq(world, ua, NIGHT_GLIDE), null, "already dodged");
  ua.stacks[ROLL] = 2;
  assert.equal(nq(world, ua, NIGHT_GLIDE), B.e0);
  const card = tempCards(world, "A", NIGHT_GLIDE)[0];
  assert.ok(card);
  playSkill(world, "A", card.cid, ua.uid, [ua.uid]);
  const before = ub.hp;
  resolveChain(world, "A");
  assert.equal(ua.hp, ua.base.maxHp, "the hit missed");
  assert.equal(before - ub.hp, physical(ub, COUNTER));
});

test("Noctua without E: a failed roll lands the full hit and no counter-stab", () => {
  const { world, ua, ub } = duel("noctua", "valbrand");
  openAttack(world, ub, ua, 2);
  const before = ub.hp;
  resolveChain(world, "B");
  assert.ok(ua.hp < ua.base.maxHp);
  assert.equal(ub.hp, before);
});

test("Noctua R Moonlit Ball: the opposite enemy attacks with every attack card; each hit that lands adds r1 to her dodge", () => {
  const { world, ua, ub } = duel("noctua", "valbrand");
  const foe = world.state.players.B;
  foe.hand = [];
  for (let i = 0; i < 3; i++) giveAttack(world, "B");
  const spell = giveSkill(world, "B", "lirien.q", "lirien");
  world.state.players.A.hand = [];
  const base = dodgeChance(ua);
  playSkill(world, "A", giveSkill(world, "A", "noctua.r", "noctua"), ua.uid, []);
  resolveChain(world, "A");
  assert.deepEqual(foe.hand.map((c) => c.cid), [spell], "only the attack cards are spent");
  assert.equal(foe.grave.filter((c) => c.kind === "attack").length, 3);
  // Attack 1: the hit lands (no dodge) -> ramp r1; Q/E windows open on each attack.
  assert.equal(world.state.chain.length, 1);
  assert.equal(world.state.chain[0]?.attack ? 1 : 0, 1, "a real attack link");
  assert.ok(ua.stacks[ROLL], "Owl Eyes rolled");
  ua.stacks[ROLL] = 2;
  const hp0 = ua.hp;
  pass(world, "A");
  pass(world, "B");
  assert.ok(ua.hp < hp0, "hit 1 lands");
  assert.ok(Math.abs(dodgeChance(ua) - (base + B.r1)) < 1e-9);
  // Attack 2: dodged -> counter, no ramp.
  assert.equal(world.state.chain.length, 1, "the second attack is on the chain");
  ua.stacks[ROLL] = 1;
  const hpFoe = ub.hp;
  const hp1 = ua.hp;
  pass(world, "A");
  pass(world, "B");
  assert.equal(ua.hp, hp1);
  assert.equal(hpFoe - ub.hp, physical(ub, COUNTER));
  assert.ok(Math.abs(dodgeChance(ua) - (base + B.r1)) < 1e-9, "a dodge adds nothing");
  // Attack 3: lands -> ramp 2 x r1 while it runs the roll used base + r1; afterwards the ball is over and the ramp gone.
  ua.stacks[ROLL] = 2;
  pass(world, "A");
  pass(world, "B");
  assert.equal(world.state.chain.length, 0);
  assert.equal(world.state.priority, null);
  assert.equal(dodgeChance(ua), base);
});

test("Noctua R Moonlit Ball: Q and E answer each forced attack; if she is gone the cards are just burned", () => {
  const { world, ua, ub } = duel("noctua", "valbrand");
  world.state.players.B.hand = [];
  giveAttack(world, "B");
  world.state.players.A.hand = [];
  playSkill(world, "A", giveSkill(world, "A", "noctua.r", "noctua"), ua.uid, []);
  resolveChain(world, "A");
  ua.stacks[ROLL] = 2;
  assert.equal(nq(world, ua, NIGHT_GLIDE), B.e0, "E opens on a forced attack too");
  playSkill(world, "A", tempCards(world, "A", NIGHT_GLIDE)[0]?.cid as string, ua.uid, [ua.uid]);
  const before = ub.hp;
  resolveChain(world, "A");
  assert.equal(ua.hp, ua.base.maxHp);
  assert.equal(before - ub.hp, physical(ub, COUNTER));
  // Recast with Noctua dead (resolved directly): the cards burn, nobody attacks.
  giveAttack(world, "B");
  ua.respawnRound = 9;
  const hp = ua.hp;
  resolveSkill(world, ua, "noctua.r", "own", []);
  assert.equal(world.state.players.B.hand.filter((c) => c.kind === "attack").length, 0);
  assert.equal(ua.hp, hp);
  assert.equal(world.state.chain.length, 0);
});
