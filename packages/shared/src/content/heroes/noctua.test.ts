import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveSkill } from "../../engine/cast.ts";
import { dealDamage, hasStatus, mitigate } from "../../engine/combat.ts";
import { attack, chooseSummon, createGame, endTurn as endTurnRaw, pass, playSkill, skillCost, chooseDraw, discardCards } from "../../engine/game.ts";
import { createHost, getSkill, loadPlugin, type PluginHost, type World } from "../../engine/host.ts";
import type { Side, Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";
import { allPlugins } from "../index.ts";
import { LANTERN, LANTERN_LURE, noctua } from "./noctua.ts";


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

/** A host where Owl Eyes never rolls a miss (the rest of the passive stays), so a test is not decided by its dice. */
const hostNoRoll = (): PluginHost => {
  const host = contentHost();
  host.heroes.set("noctua", { ...noctua, passive: { ...noctua.passive, beforeHitTaken: undefined } });
  return host;
};

/** A host where every enemy basic hit on Noctua misses (as a real Owl Eyes miss), to test what a miss does. */
const hostAlwaysMiss = (): PluginHost => {
  const host = contentHost();
  host.heroes.set("noctua", {
    ...noctua,
    passive: {
      ...noctua.passive,
      beforeHitTaken: (_world, carrier, hit) => {
        if (hit.skillId !== null || !hit.source || hit.source.side === carrier.side) return;
        hit.cancelled = true;
        hit.missed = true;
      },
    },
  });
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

/** The temporary Lantern Lure cards the passive has handed to `side`. */
const lanternCards = (world: World, side: Side): number =>
  world.state.players[side].hand.filter((c) => c.kind === "skill" && c.skillId === LANTERN_LURE && c.temp).length;

/** Physical damage of `amount` on `target` after its Armor. */
const physical = (target: Unit, amount: number): number => Math.round(mitigate(target, amount, "physical"));

test("Noctua Q Needle Thrust: {q1 + q2 × AD} physical, 85 on Valbrand (36 armor)", () => {
  const { world, ua, ub } = duel("noctua", "valbrand");
  const before = ub.hp;
  resolveSkill(world, ua, "noctua.q", "own", [ub]);
  // 65 + 0.7 × 72 = 115.4 → 115.4 × 100 / 136 = 84.9 → 85.
  assert.equal(before - ub.hp, 85);
});

test("Noctua Owl Eyes: a miss counters the attacker and gives 1 temp E card; a second miss in the same turn counters, no card", () => {
  const { world, ua, ub } = duel("noctua", "valbrand", hostAlwaysMiss());
  endTurn(world, "A");
  // 20 + 0.3 × 72 = 41.6 physical through Valbrand's 36 Armor: 31.
  const counter = physical(ub, B.p3 + B.p4 * B.stats.ad);
  assert.equal(counter, 31);
  let before = ub.hp;
  attack(world, "B", ub.uid, ua.uid, giveAttack(world, "B"));
  resolveChain(world, "B");
  assert.equal(ua.hp, ua.base.maxHp, "the hit missed");
  assert.equal(before - ub.hp, counter);
  assert.equal(lanternCards(world, "A"), 1);
  const card = world.state.players.A.hand.find((c) => c.kind === "skill" && c.skillId === LANTERN_LURE && c.temp);
  assert.equal(card?.kind === "skill" && card.tempUntil, "B", "it lasts to the end of the enemy turn");
  before = ub.hp;
  attack(world, "B", ub.uid, ua.uid, giveAttack(world, "B"));
  resolveChain(world, "B");
  assert.equal(before - ub.hp, counter, "still counters");
  assert.equal(lanternCards(world, "A"), 1, "cap: 1 card per turn");
});

test("Noctua Owl Eyes: about p1 of enemy basic hits miss her, about p1 + e1 under Đèn Dụ; skill hits never miss", () => {
  const { world, ua, ub } = duel("noctua", "valbrand");
  const rate = (): number => {
    const tries = 500;
    let missed = 0;
    for (let i = 0; i < tries; i++) {
      ua.hp = ua.base.maxHp;
      ub.hp = ub.base.maxHp;
      if (dealDamage(world, ub, ua, 50, "physical", null) === 0) missed++;
    }
    return missed / tries;
  };
  const plain = rate();
  assert.ok(plain > B.p1 * 0.7 && plain < B.p1 * 1.3, `plain ${plain}`);
  ua.statuses.push({ id: LANTERN, turns: 1 });
  const lit = rate();
  assert.ok(lit > (B.p1 + B.e1) * 0.85 && lit < (B.p1 + B.e1) * 1.15, `lantern ${lit}`);
  for (let i = 0; i < 100; i++) {
    ua.hp = ua.base.maxHp;
    assert.ok(dealDamage(world, ub, ua, 50, "physical", "valbrand.q") > 0);
  }
});

test("Noctua Owl Eyes: p2 enemy turns in a row with no basic attack on her give 1 E card at the start of her turn", () => {
  const { world } = duel("noctua", "valbrand", hostNoRoll());
  world.state.players.A.hand = [];
  endTurn(world, "A");
  endTurn(world, "B"); // 1 quiet enemy turn; round 2 starts with B
  endTurn(world, "B"); // 2 quiet enemy turns; A's turn starts
  assert.equal(world.state.turn, "A");
  assert.equal(lanternCards(world, "A"), 1);
});

test("Noctua Owl Eyes: an enemy basic attack on her resets the quiet count", () => {
  const { world, ua, ub } = duel("noctua", "valbrand", hostNoRoll());
  world.state.players.A.hand = [];
  endTurn(world, "A");
  endTurn(world, "B"); // 1 quiet
  attack(world, "B", ub.uid, ua.uid, giveAttack(world, "B"));
  resolveChain(world, "B");
  endTurn(world, "B"); // attacked: back to 0
  assert.equal(lanternCards(world, "A"), 0);
});

test("Noctua E Lantern Lure: Quick only on an enemy basic attack on another ally; the attack hits Noctua instead", () => {
  // Noctua moved to lane 1, Valbrand in lane 2 facing Lirien.
  const { world, ua, ub } = duel("noctua", "valbrand", hostNoRoll());
  ua.lane = 1;
  const lirien = addUnit(world, "A", "lirien", 2);
  const e = getSkill(world.host, LANTERN_LURE);
  assert.equal(e.speed, "quick");
  assert.equal(skillCost(world, e, ua, [ua]), null, "nothing on the chain");
  endTurn(world, "A");
  attack(world, "B", ub.uid, lirien.uid, giveAttack(world, "B"));
  assert.equal(skillCost(world, e, ua, [ua]), B.e0);
  playSkill(world, "A", giveSkill(world, "A", LANTERN_LURE, "noctua"), ua.uid, [ua.uid]);
  assert.ok(!hasStatus(ua, LANTERN), "not yet: the E link has not resolved");
  resolveChain(world, "A");
  assert.equal(lirien.hp, lirien.base.maxHp, "Lirien is not hit");
  // Valbrand's card attack: 75 × 100 / 132 = 56.8 → 57 on Noctua.
  assert.equal(ua.base.maxHp - ua.hp, 57);
  assert.ok(!hasStatus(ua, LANTERN), "Đèn Dụ leaves after the attack it pulled");
});

test("Noctua E is not playable on an attack aimed at Noctua herself", () => {
  const { world, ua, ub } = duel("noctua", "valbrand");
  endTurn(world, "A");
  attack(world, "B", ub.uid, ua.uid, giveAttack(world, "B"));
  assert.equal(skillCost(world, getSkill(world.host, LANTERN_LURE), ua, [ua]), null);
});

test("Noctua R Moth Swarm: burns every enemy attack card; each is a forced attack on her by the enemies in turn; 1 E card per turn", () => {
  const { world, ua, ub } = duel("noctua", "valbrand", hostAlwaysMiss());
  const lirien = addUnit(world, "B", "lirien", 0);
  const foe = world.state.players.B;
  foe.hand = [];
  for (let i = 0; i < 4; i++) giveAttack(world, "B");
  const spell = giveSkill(world, "B", "lirien.q", "lirien");
  world.state.players.A.hand = [];
  playSkill(world, "A", giveSkill(world, "A", "noctua.r", "noctua"), ua.uid, []);
  resolveChain(world, "A");
  assert.deepEqual(foe.hand.map((c) => c.cid), [spell], "only the attack cards burn");
  assert.equal(foe.grave.filter((c) => c.kind === "attack").length, 4);
  // 4 attacks, all missed: Lirien (lane 0) and Valbrand take turns, 2 counters each; only 1 E card this turn.
  assert.equal(ua.hp, ua.base.maxHp);
  assert.equal(ub.base.maxHp - ub.hp, 2 * physical(ub, B.p3 + B.p4 * B.stats.ad));
  assert.equal(lirien.base.maxHp - lirien.hp, 2 * physical(lirien, B.p3 + B.p4 * B.stats.ad));
  assert.equal(lanternCards(world, "A"), 1);
});

test("Noctua R Moth Swarm: with no misses the volley lands on her; if she is gone the cards are just burned", () => {
  const { world, ua } = duel("noctua", "valbrand", hostNoRoll());
  world.state.players.B.hand = [];
  giveAttack(world, "B");
  giveAttack(world, "B");
  playSkill(world, "A", giveSkill(world, "A", "noctua.r", "noctua"), ua.uid, []);
  resolveChain(world, "A");
  // Two of Valbrand's attacks: 57 each.
  assert.equal(ua.base.maxHp - ua.hp, 2 * 57);
  // Recast with Noctua dead (resolved directly): the cards burn, nobody attacks.
  giveAttack(world, "B");
  ua.respawnRound = 9;
  const hp = ua.hp;
  resolveSkill(world, ua, "noctua.r", "own", []);
  assert.equal(world.state.players.B.hand.filter((c) => c.kind === "attack").length, 0);
  assert.equal(ua.hp, hp);
});
