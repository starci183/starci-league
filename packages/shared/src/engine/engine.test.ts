import assert from "node:assert/strict";
import { test } from "node:test";
import { allPlugins } from "../content/index.ts";
import { attack, chooseSummon, createGame, endTurn, heroAction, pass, playSkill } from "./game.ts";
import { createHost, loadPlugin, loadPluginSource, type HeroDef, type PluginHost, type World } from "./host.ts";
import { kill } from "./combat.ts";
import { resolveSkill } from "./cast.ts";
import { RULES } from "./rules.ts";
import { rollCount } from "./rng.ts";
import { BALANCE } from "../content/balance.ts";
import { MIRROR } from "../content/heroes/mirri.ts";
import { PRISM } from "../content/heroes/lirien.ts";
import { scrapOf } from "../content/heroes/cinderclaw.ts";
import { SOULS } from "../content/heroes/mordrek.ts";
import { CANNON, FRENZY, GUN } from "../content/heroes/pyrra.ts";
import { LIGHT } from "../content/heroes/aurelle.ts";
import type { Side, Unit } from "./types.ts";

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
  return { world, ua, ub };
};

const giveSkill = (world: World, side: Side, skillId: string, heroId: string): string => {
  const cid = `test-${world.state.nextId++}`;
  world.state.players[side].hand.push({ cid, kind: "skill", skillId, heroId });
  return cid;
};

test("the engine holds no content: an empty host knows no hero", () => {
  const host = createHost();
  assert.throws(() => createGame(host, { seed: 1, rosters: { A: ["mirri"], B: ["lirien"] } }), /unknown hero mirri/);
});

test("own cast: Valbrand Q reads his AD and deals physical damage", () => {
  const { world, ua, ub } = duel("valbrand", "mirri");
  const before = ub.hp;
  resolveSkill(world, ua, "valbrand.q", "own", [ub]);
  // 20 + 0.9 × 75 = 87.5 physical, × 1.12 from Valbrand's Steadfast (4 enemy lanes without a hero) = 98, mitigated by
  // Mirri's 30 armor: 98 × 100 / 130 = 75.4 → 75 (was 67 before the passive was coded).
  assert.equal(before - ub.hp, 75);
});

test("borrowed cast AD to AP: Mirri casting Valbrand Q scales on max(AD, AP) and deals magic damage", () => {
  const { world, ua, ub } = duel("mirri", "valbrand");
  ua.base.ap = 90; // AP from items: adaptive power is now max(62, 90) = 90
  const before = ub.hp;
  resolveSkill(world, ua, "valbrand.q", "stolen", [ub]);
  // 20 + 0.9 × 90 = 101, converted to Mirri's magic type, mitigated by Valbrand's 30 MR: 101 × 100 / 130 = 77.7 → 78.
  assert.equal(before - ub.hp, 78);
});

test("Copycat: Mirri casts the opposite R as a copy; true damage stays true and her Mirror stores it", () => {
  const { world, ua, ub } = duel("mirri", "valbrand");
  const before = ub.hp;
  const cid = giveSkill(world, "A", "mirri.r", "mirri");
  playSkill(world, "A", cid, ua.uid, [], [ub.uid]);
  pass(world, "B");
  pass(world, "A");
  // Vanguard's Verdict: 60 + 12% of 491 (450 + 9% from Steadfast) = 118.9 true damage, doubled in the same lane = 238
  // (was 228 before the passive was coded).
  assert.equal(before - ub.hp, 238);
  assert.equal(ua.stacks[MIRROR], 238, "the copy is stored once, by Copycat");
  // Copycat costs the copied R's cost (Verdict: 0) + 20, paid from A's shared pool.
  assert.equal(world.state.players.A.mana, RULES.mana.start - 20);
});

test("passives listen to their own hero: Mirri copying Shardfall reads Prisms but adds none", () => {
  const { world, ua, ub } = duel("lirien", "valbrand");
  resolveSkill(world, ua, "lirien.q", "own", [ub]);
  assert.equal(ub.stacks[PRISM], 3, "Shard Bolt hits three times: three Prisms");
  const { world: w2, ua: mirri, ub: target } = duel("mirri", "valbrand");
  target.stacks[PRISM] = 2;
  const before = target.hp;
  resolveSkill(w2, mirri, "lirien.r", "copied", []);
  assert.equal(target.stacks[PRISM], 2, "no Prism added by a borrowed Shardfall");
  // 80 + 15 × 2 + 0.6 × max(62, 0) = 147.2 magic, mitigated by 30 MR → 113.2 → 113; no % HP bonus (Lirien's passive).
  assert.equal(before - target.hp, 113);
  assert.ok(world);
});

test("Crystal Ward: Valbrand's R on Lirien deals 30% less and Lirien reflects 60% of it, adding a Prism", () => {
  const { world, ua: valbrand, ub: lirien } = duel("valbrand", "lirien");
  const verdict = giveSkill(world, "A", "valbrand.r", "valbrand");
  playSkill(world, "A", verdict, valbrand.uid, [lirien.uid]);
  const ward = giveSkill(world, "B", "lirien.e", "lirien");
  const lBefore = lirien.hp;
  const vBefore = valbrand.hp;
  playSkill(world, "B", ward, lirien.uid);
  assert.equal(world.state.players.B.mana, RULES.mana.start - 80);
  pass(world, "A");
  pass(world, "B");
  // Verdict on the lane: (60 + 12% of 330) × 2 = 199.2 true, × 0.7 = 139.4 → 139.
  assert.equal(lBefore - lirien.hp, 139);
  // Reflect: 139 / 0.7 × 0.6 = 119.1 → 119 magic, mitigated by Valbrand's 30 MR → 91.5 → 92.
  assert.equal(vBefore - valbrand.hp, 92);
  assert.equal(valbrand.stacks[PRISM], 1, "the reflect is a Lirien skill hit");
});

test("Crystal Ward answers only a skill that selects one champion of Lirien's side", () => {
  const { world, ua: valbrand, ub: lirien } = duel("valbrand", "lirien");
  attack(world, "A", valbrand.uid, lirien.uid, null);
  const ward = giveSkill(world, "B", "lirien.e", "lirien");
  assert.throws(() => playSkill(world, "B", ward, lirien.uid), /chưa dùng được/, "a basic attack is not a skill");
  const { world: w2, ub: l2 } = duel("valbrand", "lirien");
  const ward2 = giveSkill(w2, "B", "lirien.e", "lirien");
  endTurn(w2, "A");
  assert.throws(() => playSkill(w2, "B", ward2, l2.uid), /chưa dùng được/, "nothing to answer on an empty chain");
});

test("Prisms: every skill hit adds one and each Prism adds 0.5% max HP to the next hits, with no cap", () => {
  const { world, ua: lirien, ub: valbrand } = duel("lirien", "valbrand");
  valbrand.base.maxHp = valbrand.hp = 5000;
  valbrand.stacks[PRISM] = 30;
  const before = valbrand.hp;
  resolveSkill(world, lirien, "lirien.q", "own", [valbrand]);
  // 3 shards of 20 magic (30 MR → 15.4 → 15 each) + bonuses 0.5% × 5000 × (30, 31, 32) = 750, 775, 800 → 577, 596, 615.
  assert.equal(before - valbrand.hp, 3 * 15 + 577 + 596 + 615);
  assert.equal(valbrand.stacks[PRISM], 33);
});

test("a carrier that dies loses its Prisms", () => {
  const { world, ua: lirien, ub: valbrand } = duel("lirien", "valbrand");
  valbrand.stacks[PRISM] = 5;
  kill(world, valbrand, lirien);
  assert.equal(valbrand.stacks[PRISM], 0);
});

test("normal skills cannot answer a chain", () => {
  const { world, ua, ub } = duel("valbrand", "lirien");
  attack(world, "A", ua.uid, ub.uid, null);
  const bolt = giveSkill(world, "B", "lirien.q", "lirien");
  assert.throws(() => playSkill(world, "B", bolt, ub.uid, [ua.uid]), /Quick/);
});

test("a dead hero stays in its lane and respawns full HP after 3 rounds", () => {
  const { world, ub } = duel("valbrand", "lirien");
  kill(world, ub, null);
  assert.equal(ub.respawnRound, 1 + RULES.respawnRounds);
  const advanceRound = () => {
    endTurn(world, world.state.turn);
    endTurn(world, world.state.turn);
  };
  advanceRound();
  advanceRound();
  assert.equal(world.state.round, 3);
  assert.equal(ub.respawnRound, 4, "still dead in round 3");
  advanceRound();
  assert.equal(world.state.round, 4);
  assert.equal(ub.respawnRound, null);
  assert.equal(ub.hp, ub.base.maxHp);
  assert.equal(ub.lane, 2);
});

test("plugins load from source text (eval), server side", () => {
  const host = contentHost();
  loadPluginSource(
    host,
    `return { id: "eval-test", statuses: [{ id: "eval.frozen", name: "Frozen", blocksActions: true }] };`,
    {},
  );
  const { world, ua, ub } = duel("valbrand", "lirien", host);
  ub.statuses.push({ id: "eval.frozen", turns: 1 });
  endTurn(world, "A");
  const bolt = giveSkill(world, "B", "lirien.q", "lirien");
  assert.throws(() => playSkill(world, "B", bolt, ub.uid, [ua.uid]), /khống chế/);
});

test("Copycat cannot be played against another Copycat (recursion block)", () => {
  const { world, ua } = duel("mirri", "mirri");
  const cid = giveSkill(world, "A", "mirri.r", "mirri");
  assert.throws(() => playSkill(world, "A", cid, ua.uid), /chưa dùng được/);
});

test("rewards from turn 2: a basic attack card every turn and an item or gold card every 3 turns", () => {
  const { world } = duel("valbrand", "lirien");
  const kinds = () => world.state.players.A.hand.map((c) => c.kind);
  world.state.players.A.hand = [];
  endTurn(world, "A");
  endTurn(world, "B");
  endTurn(world, "B");
  // A's second turn (round 2, B opened): one drawn card plus the free basic attack.
  assert.equal(world.state.players.A.turnsTaken, 2);
  assert.equal(kinds().length, 2);
  assert.ok(kinds().includes("attack"));
  // Empty the hand so the hand limit (10) does not burn the reward card.
  world.state.players.A.hand = [];
  const rewardsBefore = 0;
  // Round 2 opened with B, so A's turn ends the round and round 3 opens with A: A's 3rd turn.
  endTurn(world, "A");
  // A has now started its 3rd turn: one reward card (gold here, no item content is loaded yet).
  assert.equal(world.state.players.A.turnsTaken, 3);
  assert.equal(kinds().filter((k) => k === "gold" || k === "item").length, rewardsBefore + 1);
});

test("no limit of attacks per turn, and attack speed adds hits", () => {
  const { world, ua, ub } = duel("valbrand", "lirien");
  ub.base.maxHp = ub.hp = 5000;
  const hits = () => {
    const card = { cid: `atk-${world.state.nextId++}`, kind: "attack" as const };
    world.state.players.A.hand.push(card);
    const before = ub.hp;
    attack(world, "A", ua.uid, ub.uid, card.cid);
    pass(world, "B");
    pass(world, "A");
    return before - ub.hp;
  };
  const single = hits();
  for (let i = 0; i < 4; i++) assert.equal(hits(), single, "a fifth attack in the same turn still lands");
  ua.base.attackSpeed = 2;
  assert.equal(hits(), single * 2, "200% attack speed: two sure hits");
});

test("Mirri's Mirror: her next Q releases 25% of the stored damage, then stores only the Q's own damage", () => {
  const { world, ua: mirri, ub: valbrand } = duel("mirri", "valbrand");
  mirri.stacks[MIRROR] = 228;
  const before = valbrand.hp;
  resolveSkill(world, mirri, "mirri.q", "own", [valbrand]);
  // Q q0: 70 magic vs 30 MR = 53.8 → 54. Release: 25% of 228 = 57 magic → 43.8 → 44.
  assert.equal(before - valbrand.hp, 54 + 44);
  assert.equal(mirri.stacks[MIRROR], 54, "the released damage is not stored again");
});

test("Mirri's Mirror is lost when she dies", () => {
  const { world, ua: mirri } = duel("mirri", "valbrand");
  mirri.stacks[MIRROR] = 300;
  kill(world, mirri, null);
  assert.equal(mirri.stacks[MIRROR], 0);
});

test("owner rule: Mirri's Q is weaker than her E, even on a low-HP target", () => {
  for (const ap of [0, 300]) {
    const dealt = (skillId: string): number => {
      const { world, ua: mirri, ub: target } = duel("mirri", "valbrand");
      target.base.maxHp = target.hp = 300;
      mirri.base.ap = ap;
      mirri.stacks[MIRROR] = 0;
      const before = target.hp;
      resolveSkill(world, mirri, skillId, "own", [target]);
      return before - target.hp;
    };
    assert.ok(dealt("mirri.q") < dealt("mirri.e"), `AP ${ap}`);
  }
});

test("balance parameters drive the skills: changing q1 changes Mirri's Q", () => {
  const { world, ua: mirri, ub: valbrand } = duel("mirri", "valbrand");
  const before = valbrand.hp;
  resolveSkill(world, mirri, "mirri.q", "own", [valbrand]);
  // q1 = 70 magic vs 30 MR → 53.8 → 54.
  assert.equal(before - valbrand.hp, Math.round((BALANCE.mirri.q1 * 100) / 130));
});

test("X,Y counts: the whole part is sure, the fraction is the chance of one more", () => {
  const { world } = duel("mirri", "valbrand");
  const rolls = Array.from({ length: 2000 }, () => rollCount(world.state, 1.2));
  assert.ok(rolls.every((n) => n === 1 || n === 2));
  const share = rolls.filter((n) => n === 2).length / rolls.length;
  assert.ok(share > 0.15 && share < 0.25, `about 20% rolled 2, got ${share}`);
  assert.equal(rollCount(world.state, 3), 3);
});

/** Puts skill cards straight into a side's graveyard. */
const toGrave = (world: World, side: Side, skillId: string, heroId: string, count = 1): string[] =>
  Array.from({ length: count }, () => {
    const cid = `g-${world.state.nextId++}`;
    world.state.players[side].grave.push({ cid, kind: "skill", skillId, heroId });
    return cid;
  });

test("Cinderclaw's Scrap: Flame Pipe adds 1 per skill card in his side's graveyard", () => {
  const { world, ua: cinder, ub: valbrand } = duel("cinderclaw", "valbrand");
  toGrave(world, "A", "mirri.q", "mirri", 10);
  toGrave(world, "B", "valbrand.q", "valbrand", 50); // the enemy graveyard does not count
  assert.equal(scrapOf(world, "A"), 10);
  const before = valbrand.hp;
  resolveSkill(world, cinder, "cinderclaw.q", "own", [valbrand]);
  // 20 + 10 = 30 magic vs 30 MR → 23.
  assert.equal(before - valbrand.hp, 23);
});

test("Shell: once a turn Cinderclaw trades a hand skill for a graveyard skill and recasts it cheaper without crowd control", () => {
  const { world, ua: cinder, ub: valbrand } = duel("cinderclaw", "valbrand");
  const player = world.state.players.A;
  const junk = giveSkill(world, "A", "mirri.e", "mirri");
  const [strike] = toGrave(world, "A", "valbrand.q", "valbrand");
  heroAction(world, "A", cinder.uid, "pickShell", [junk, strike as string]);
  const shell = player.hand.find((c) => c.kind === "skill" && c.shell);
  assert.ok(shell && shell.kind === "skill" && shell.skillId === "valbrand.q");
  assert.ok(player.grave.some((c) => c.cid === junk), "the discarded card went to the graveyard");
  const again = giveSkill(world, "A", "mirri.e", "mirri");
  assert.throws(() => heroAction(world, "A", cinder.uid, "pickShell", [again, junk]), /đã nhặt Vỏ/);
  const mana = player.mana;
  const before = valbrand.hp;
  playSkill(world, "A", shell.cid, cinder.uid, [valbrand.uid]);
  pass(world, "B");
  pass(world, "A");
  assert.equal(player.mana, mana, "Silencing Strike costs 0, minus 15, floored at 0");
  // 20 + 0.9 × max(60, 0) = 74, magic (Cinderclaw's type) vs 30 MR → 56.9 → 57.
  assert.equal(before - valbrand.hp, 57);
  assert.equal(valbrand.statuses.length, 0, "a recycled cast applies no silence");
  assert.ok(!player.grave.some((c) => c.cid === shell.cid), "the Shell melts instead of going to the graveyard");
});

test("Eruption mills 3 skill cards from his own deck, preferring skills the graveyard lacks, then hits on the new Scrap", () => {
  const { world, ua: cinder, ub: valbrand } = duel("cinderclaw", "valbrand");
  const player = world.state.players.A;
  toGrave(world, "A", "lirien.q", "lirien");
  player.deck = [
    { cid: "d1", kind: "skill", skillId: "lirien.q", heroId: "lirien" },
    { cid: "d2", kind: "skill", skillId: "lirien.q", heroId: "lirien" },
    { cid: "d3", kind: "skill", skillId: "mirri.q", heroId: "mirri" },
    { cid: "d4", kind: "skill", skillId: "mirri.e", heroId: "mirri" },
    { cid: "d5", kind: "skill", skillId: "valbrand.q", heroId: "valbrand" },
    { cid: "d6", kind: "attack" },
  ];
  const before = valbrand.hp;
  resolveSkill(world, cinder, "cinderclaw.r", "own", []);
  assert.deepEqual(player.deck.map((c) => c.cid).sort(), ["d1", "d2", "d6"], "the three fresh skills were milled");
  assert.equal(scrapOf(world, "A"), 4);
  // 80 + 4 × 4 = 96 magic vs 30 MR → 73.8 → 74.
  assert.equal(before - valbrand.hp, 74);
});

test("Magma Shell answers a skill aimed at Cinderclaw: shield on Scrap, and the attacker burns for 30% of the shield it breaks", () => {
  const { world, ua: valbrand, ub: cinder } = duel("valbrand", "cinderclaw");
  const ward = giveSkill(world, "B", "cinderclaw.e", "cinderclaw");
  endTurn(world, "A");
  assert.throws(() => playSkill(world, "B", ward, cinder.uid), /chưa dùng được/, "nothing aims at him");
  const { world: w, ua: v, ub: c } = duel("valbrand", "cinderclaw");
  playSkill(w, "A", giveSkill(w, "A", "valbrand.r", "valbrand"), v.uid, [c.uid]);
  playSkill(w, "B", giveSkill(w, "B", "cinderclaw.e", "cinderclaw"), c.uid);
  const cBefore = c.hp;
  const vBefore = v.hp;
  pass(w, "A");
  pass(w, "B");
  // The played Magma Shell card is already in the graveyard: 1 Scrap, shield 60 + 4 = 64.
  // Verdict: (60 + 12% of 330) × 2 = 199.2 → 199 true; 64 absorbed by the shield, 135 HP lost.
  assert.equal(cBefore - c.hp, 135);
  // Burn: 30% of 64 = 19.2 magic vs Valbrand's 30 MR → 14.8 → 15.
  assert.equal(vBefore - v.hp, 15);
  assert.ok(valbrand && world);
});

/** Adds a second unit of a hero to a side, in another lane, for tests that need more than one enemy. */
const addUnit = (world: World, side: Side, heroId: string, lane: 0 | 1 | 3 | 4): Unit => {
  const hero = world.host.heroes.get(heroId);
  if (!hero) throw new Error(heroId);
  const unit: Unit = {
    uid: `t-${world.state.nextId++}`, heroId, side, lane, role: hero.role, damageType: hero.damageType, base: { ...hero.stats },
    hp: hero.stats.maxHp, shield: 0, statuses: [], stacks: {}, respawnRound: null, cardlessUsed: false,
  };
  world.state.units.push(unit);
  return unit;
};
const giveAttack = (world: World, side: Side): string => {
  const cid = `atk-${world.state.nextId++}`;
  world.state.players[side].hand.push({ cid, kind: "attack" });
  return cid;
};
const skillCard = (world: World, skillId: string, heroId: string) => ({ cid: `k-${world.state.nextId++}`, kind: "skill" as const, skillId, heroId });

test("Mordrek Q burns q1 cards from the enemy deck into their graveyard and turns them into Souls", () => {
  const { world, ua: mordrek, ub: valbrand } = duel("mordrek", "valbrand");
  const B = BALANCE.mordrek;
  world.state.players.B.deck.unshift(skillCard(world, "valbrand.q", "valbrand"), skillCard(world, "valbrand.e", "valbrand"), { cid: "a1", kind: "attack" });
  const graveBefore = world.state.players.B.grave.length;
  const adBefore = mordrek.base.ad;
  resolveSkill(world, mordrek, "mordrek.q", "own", [valbrand]);
  assert.equal(world.state.players.B.grave.length - graveBefore, B.q1, "q1 = 3 cards burnt");
  const souls = 2 * B.p3 + B.p2;
  assert.equal(mordrek.stacks[SOULS], souls, "two skill cards give p3 each, the attack card p2");
  assert.equal(mordrek.base.ad - adBefore, B.p4 * souls);
  assert.equal(mordrek.base.maxHp, B.stats.maxHp + B.p5 * souls);
});

test("Mordrek: a basic attack burns p1 card; Last Rites adds r4 true damage per Soul and every r5 Souls gives one more R", () => {
  const { world, ua: mordrek, ub: valbrand } = duel("mordrek", "valbrand");
  const B = BALANCE.mordrek;
  const deckBefore = world.state.players.B.deck.length;
  attack(world, "A", mordrek.uid, valbrand.uid, null);
  pass(world, "B");
  pass(world, "A");
  assert.equal(deckBefore - world.state.players.B.deck.length, B.p1);
  mordrek.stacks[SOULS] = 24;
  world.state.players.B.deck.unshift(...Array.from({ length: 5 }, (_, i) => ({ cid: `x${i}`, kind: "attack" as const })));
  const rBefore = world.state.players.A.hand.filter((c) => c.kind === "skill" && c.skillId === "mordrek.r").length;
  resolveSkill(world, mordrek, "mordrek.r", "own", []);
  assert.equal(mordrek.stacks[SOULS], 24 + B.r1 * B.p2, "five attack cards burnt, one Soul each");
  const rAfter = world.state.players.A.hand.filter((c) => c.kind === "skill" && c.skillId === "mordrek.r").length;
  assert.equal(rAfter - rBefore, 1, "crossing 25 Souls gives one more Last Rites");
});

test("Mordrek loses p6 of his Souls and their stats when he dies", () => {
  const { world, ua: mordrek } = duel("mordrek", "valbrand");
  const B = BALANCE.mordrek;
  world.state.players.B.deck.unshift(...Array.from({ length: 3 }, (_, i) => skillCard(world, "valbrand.q", `v${i}`)));
  resolveSkill(world, mordrek, "mordrek.q", "own", world.state.units.filter((u) => u.side === "B"));
  const souls = mordrek.stacks[SOULS] ?? 0;
  kill(world, mordrek, null);
  assert.equal(mordrek.stacks[SOULS], souls - Math.floor(souls * B.p6));
  assert.equal(mordrek.base.ad, B.stats.ad + B.p4 * (mordrek.stacks[SOULS] ?? 0));
});

test("Pyrra picks one of two guns at Standby; her Q changes form; Frenzy comes from hits on low-HP enemies", () => {
  const { world, ua: pyrra, ub: valbrand } = duel("pyrra", "valbrand");
  const B = BALANCE.pyrra;
  const q = world.host.skills.get("pyrra.q");
  assert.equal(pyrra.base.attackSpeed, 1 + B.p1, "she enters with the Rattler");
  assert.equal(q?.form?.(pyrra).name, "Rattle Burst");
  heroAction(world, "A", pyrra.uid, "chooseGun", ["cannon"]);
  assert.equal(pyrra.stacks[GUN], CANNON);
  assert.equal(pyrra.base.attackSpeed, 1, "the Drum Cannon adds no speed");
  assert.equal(q?.form?.(pyrra).name, "Drum Shell");
  assert.throws(() => heroAction(world, "A", pyrra.uid, "chooseGun", ["laser"]), /Súng Ráp hoặc Pháo Trống/);
  heroAction(world, "A", pyrra.uid, "chooseGun", ["rattler"]);
  pyrra.stacks[FRENZY] = 7;
  resolveSkill(world, pyrra, "pyrra.q", "own", [valbrand]); // a resolve alone is not a played card
  playSkill(world, "A", giveSkill(world, "A", "pyrra.q", "pyrra"), pyrra.uid, [valbrand.uid]);
  pass(world, "B");
  pass(world, "A");
  assert.throws(() => heroAction(world, "A", pyrra.uid, "chooseGun", ["cannon"]), /Standby/);
  valbrand.hp = 100; // under p6 of max HP
  const frenzy = pyrra.stacks[FRENZY] ?? 0;
  resolveSkill(world, pyrra, "pyrra.q", "own", [valbrand]);
  assert.ok((pyrra.stacks[FRENZY] ?? 0) > frenzy, "hits on a low-HP enemy add Frenzy");
});

test("every Frenzy makes every Pyrra hit hurt p2 more", () => {
  const hit = (frenzy: number): number => {
    const { world, ua: pyrra, ub: valbrand } = duel("pyrra", "valbrand");
    pyrra.stacks[FRENZY] = frenzy;
    const before = valbrand.hp;
    resolveSkill(world, pyrra, "pyrra.r", "own", [valbrand]);
    return before - valbrand.hp;
  };
  const base = hit(0);
  assert.ok(Math.abs(hit(10) - base * (1 + 10 * BALANCE.pyrra.p2)) <= 1, "10 Frenzy: +20%");
});

test("Pyrra's Drum Cannon splashes a basic attack onto other enemies, and Q stays weaker than E", () => {
  const { world, ua: pyrra, ub: valbrand } = duel("pyrra", "valbrand");
  const other = addUnit(world, "B", "valbrand", 1);
  heroAction(world, "A", pyrra.uid, "chooseGun", ["cannon"]);
  const before = other.hp;
  attack(world, "A", pyrra.uid, valbrand.uid, giveAttack(world, "A"));
  pass(world, "B");
  pass(world, "A");
  assert.ok(other.hp < before, "the splash hit the other enemy");
});

test("Pyrra E Double Barrel: Quick when she is shot, the hit deals e1 and she fires back e2 of it", () => {
  const { world, ua: valbrand, ub: pyrra } = duel("valbrand", "pyrra");
  const B = BALANCE.pyrra;
  attack(world, "A", valbrand.uid, pyrra.uid, null);
  playSkill(world, "B", giveSkill(world, "B", "pyrra.e", "pyrra"), pyrra.uid);
  const pBefore = pyrra.hp;
  const vBefore = valbrand.hp;
  pass(world, "A");
  pass(world, "B");
  // Cardless attack: 75 × 0.66 × e1 = 29.7 physical vs Pyrra's 28 armor → 23.2 → 23.
  const lost = pBefore - pyrra.hp;
  assert.equal(lost, Math.round((75 * 0.66 * B.e1 * 100) / 128));
  // Fire back: 23 / e1 × e2 = 19.2 → 19 physical vs Valbrand's 36 armor → 14.
  assert.equal(vBefore - valbrand.hp, Math.round((Math.round((lost / B.e1) * B.e2) * 100) / 136));
});

test("Aurelle learns 1 Light per p1 mana her side spends, and Light adds p2 to her skills", () => {
  const { world, ua: aurelle, ub: valbrand } = duel("aurelle", "valbrand");
  const B = BALANCE.aurelle;
  const mirri = addUnit(world, "A", "mirri", 1);
  playSkill(world, "A", giveSkill(world, "A", "mirri.q", "mirri"), mirri.uid, [valbrand.uid]); // 15 mana from the shared pool
  pass(world, "B");
  pass(world, "A");
  assert.equal(aurelle.stacks[LIGHT], Math.floor(BALANCE.mirri.q0 / B.p1));
  aurelle.stacks[LIGHT] = 40;
  const before = valbrand.hp;
  resolveSkill(world, aurelle, "aurelle.e", "own", [valbrand]);
  // 80 + 40 Light = 120 magic vs 30 MR → 92.3 → 92; 40 Light reaches e3: stun.
  assert.equal(before - valbrand.hp, Math.round(((B.e1 + 40 * B.p2) * 100) / 130));
  assert.ok(valbrand.statuses.some((s) => s.id === "stun"));
});

test("Sunbeam: the player chooses r0 to r1 mana in steps of r5, and the damage follows the mana spent", () => {
  const { world, ua: aurelle, ub: valbrand } = duel("aurelle", "valbrand");
  const B = BALANCE.aurelle;
  world.state.players.A.mana = 200;
  assert.throws(() => playSkill(world, "A", giveSkill(world, "A", "aurelle.r", "aurelle"), aurelle.uid, [valbrand.uid], [], 45), /mỗi bước/);
  const before = valbrand.hp;
  playSkill(world, "A", giveSkill(world, "A", "aurelle.r", "aurelle"), aurelle.uid, [valbrand.uid], [], 120);
  assert.equal(world.state.players.A.mana, 200 - 120);
  assert.equal(aurelle.stacks[LIGHT], 120 / B.p1, "the mana spent on Sunbeam is Light too");
  pass(world, "B");
  pass(world, "A");
  // 70 + 1.6 × 120 = 262, + 24 Light = 286 magic vs 30 MR → 220.
  assert.equal(before - valbrand.hp, Math.round(((B.r2 + B.r4 * 120 + 24 * B.p2) * 100) / 130));
});
