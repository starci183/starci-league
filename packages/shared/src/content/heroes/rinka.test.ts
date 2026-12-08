import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveSkill } from "../../engine/cast.ts";
import { attackSpeedOf, dealDamage, hasStatus, kill, swapLanes } from "../../engine/combat.ts";
import { attack, chooseSummon, createGame, pass, playSkill } from "../../engine/game.ts";
import { createHost, loadPlugin, type PluginHost, type World } from "../../engine/host.ts";
import type { Side, Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";
import { allPlugins } from "../index.ts";
import { CHARM, FOX_DASH, FOX_DASH_ICON } from "./rinka.ts";

const B = BALANCE.rinka;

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

const giveAttack = (world: World, side: Side): string => {
  const cid = `atk-${world.state.nextId++}`;
  world.state.players[side].hand.push({ cid, kind: "attack" });
  return cid;
};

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

/** Rinka's Hồ Ly Lướt entries (a flag: zero or one). */
const charges = (unit: Unit): number => unit.statuses.filter((s) => s.id === FOX_DASH).length;

test("Rinka Q Fan Gust: magic gust, then 5% of the missing HP as true damage; casting gives no charge and no attack speed", () => {
  const { world, ua: rinka, ub: valbrand } = duel("rinka", "valbrand");
  valbrand.hp -= 200;
  const before = valbrand.hp;
  resolveSkill(world, rinka, "rinka.q", "own", [valbrand]);
  // 110 magic through 30 MR = 84.6 → 85; then 5% of (200 + 85) missing = 14.25 → 14 true (q1 45 → 110 in the balance
  // pass, docs/BALANCE.md).
  assert.equal(before - valbrand.hp, 99);
  assert.equal(charges(rinka), 0, "only a lane change gives the charge");
  assert.deepEqual(rinka.stacks, {}, "no counter of any kind (Essence is gone)");
  assert.equal(attackSpeedOf(world, rinka), 1, "her attack speed no longer grows");
});

test("Hồ Ly Lướt: a lane change gives ONE charge (a second move adds nothing), the next Q spends it for +35%, death clears it", () => {
  const { world, ua: rinka, ub: valbrand } = duel("rinka", "valbrand");
  const mordrek = addUnit(world, "A", "mordrek", 1);
  // An ally's swap (Hoán Vị goes through the same `swapLanes`) moves her: one charge, shown with her passive icon.
  assert.ok(swapLanes(world, mordrek, rinka));
  assert.deepEqual(rinka.statuses.filter((s) => s.id === FOX_DASH).map((s) => [s.sourceUid, s.skillId]), [[rinka.uid, FOX_DASH_ICON]]);
  // Moving back while she holds it: still one charge.
  assert.ok(swapLanes(world, rinka, mordrek));
  assert.equal(charges(rinka), 1, "the charge never stacks");
  assert.deepEqual(rinka.statuses.map((s) => s.id), [FOX_DASH]);
  assert.equal(mordrek.statuses.length, 0, "the ally that moved gets nothing");
  // The charge survives her turn ending (it has no duration).
  for (const status of rinka.statuses) status.turns -= 5;
  valbrand.hp -= 200;
  const before = valbrand.hp;
  resolveSkill(world, rinka, "rinka.q", "own", [valbrand]);
  // 110 × 1.35 = 148.5 magic through 30 MR = 114.2 → 114; then 5% of (200 + 114) missing = 15.7 × 1.35 = 21.2 → 21 true.
  assert.equal(before - valbrand.hp, 135);
  assert.equal(charges(rinka), 0, "the Q spent it");
  const after = valbrand.hp;
  resolveSkill(world, rinka, "rinka.q", "own", [valbrand]);
  assert.ok(after - valbrand.hp < 135, "the next Q has no bonus");
  // A fresh charge, then death: it is gone.
  swapLanes(world, mordrek, rinka);
  assert.equal(charges(rinka), 1);
  kill(world, rinka, valbrand);
  assert.equal(charges(rinka), 0, "death clears the charge");
});

test("Rinka E Spirit Swap: the swap's own charge waits for her next skill; a charge held before boosts the swap and a new one replaces it", () => {
  const { world, ua: rinka, ub: valbrand } = duel("rinka", "valbrand");
  const mordrek = addUnit(world, "A", "mordrek", 1);
  const pyrra = addUnit(world, "B", "pyrra", 1);
  assert.throws(() => playSkill(world, "A", giveSkill(world, "A", "rinka.e", "rinka"), rinka.uid, [rinka.uid]), /chưa dùng được/);
  const before = pyrra.hp;
  playSkill(world, "A", giveSkill(world, "A", "rinka.e", "rinka"), rinka.uid, [mordrek.uid]);
  pass(world, "B");
  pass(world, "A");
  assert.equal(rinka.lane, 1);
  assert.equal(mordrek.lane, 2, "Mordrek now faces Valbrand");
  // 150 magic through Pyrra's 30 MR = 115.4 → 115 (e1 80 → 150 in the balance pass): no bonus from the charge it just made.
  assert.equal(before - pyrra.hp, 115);
  assert.equal(charges(rinka), 1, "the swap gave her the charge");
  assert.equal(valbrand.lane, 2);
  // Swap back holding the charge: the E deals +35% and she ends with one charge again (spent, then regained by the move).
  const vBefore = valbrand.hp;
  resolveSkill(world, rinka, "rinka.e", "own", [mordrek]);
  assert.equal(rinka.lane, 2);
  // 150 × 1.35 = 202.5 magic through Valbrand's MR.
  assert.equal(vBefore - valbrand.hp, Math.round((202.5 * 100) / (100 + valbrand.base.mr)));
  assert.equal(charges(rinka), 1);
});

test("Rinka R Enthrall with a charge deals +35% and spends it", () => {
  const { world, ua: rinka } = duel("rinka", "valbrand");
  const mordrek = addUnit(world, "A", "mordrek", 1);
  const pyrra = addUnit(world, "B", "pyrra", 1);
  swapLanes(world, mordrek, rinka);
  const before = pyrra.hp;
  resolveSkill(world, rinka, "rinka.r", "own", [pyrra]);
  // 285 × 1.35 = 384.75 magic through 30 MR = 296.0 → 296.
  assert.equal(before - pyrra.hp, 296);
  assert.equal(charges(rinka), 0);
});


test("Rinka R Enthrall: the prey is pulled opposite her, deals 40% less to her and feeds her 20% of her damage", () => {
  const { world, ua: rinka, ub: valbrand } = duel("rinka", "valbrand");
  const pyrra = addUnit(world, "B", "pyrra", 1);
  const before = pyrra.hp;
  resolveSkill(world, rinka, "rinka.r", "own", [pyrra]);
  // 285 magic through 30 MR = 219.2 → 219 (r1 180 → 285 in the balance pass).
  assert.equal(before - pyrra.hp, 219);
  assert.deepEqual(pyrra.statuses.map((s) => [s.id, s.sourceUid]), [[CHARM, rinka.uid]]);
  assert.equal(pyrra.lane, 2, "pulled opposite Rinka");
  assert.equal(valbrand.lane, 1, "the enemy standing there swapped out");
  const rBefore = rinka.hp;
  dealDamage(world, pyrra, rinka, 100, "true", "test");
  assert.equal(rBefore - rinka.hp, 100 * (1 - B.r3), "the prey deals 40% less to its charmer");
  const rMid = rinka.hp;
  dealDamage(world, valbrand, rinka, 50, "true", "test");
  assert.equal(rMid - rinka.hp, 50, "an enemy that is not charmed deals full damage");
  const rLow = rinka.hp;
  dealDamage(world, rinka, pyrra, 100, "true", "test");
  assert.equal(rinka.hp - rLow, 100 * B.r4, "Rinka heals 20% of what she deals to the prey");
  // Charming a new prey frees the old one.
  resolveSkill(world, rinka, "rinka.r", "own", [valbrand]);
  assert.equal(pyrra.statuses.some((s) => s.id === CHARM), false);
  assert.equal(valbrand.statuses.some((s) => s.id === CHARM && s.sourceUid === rinka.uid), true);
});

test("Mirri copying Enthrall charms for Mirri: the prey is pulled opposite Mirri, no charge bonus or charge for Mirri, ends when Mirri dies", () => {
  const { world, ua: mirri, ub: rinka } = duel("mirri", "rinka");
  const valbrand = addUnit(world, "B", "valbrand", 1);
  // Mirri moves first (a Hoán Vị-like swap): she gets no charge; Rinka's own charge must not boost Mirri's copy.
  const ally = addUnit(world, "A", "mordrek", 3);
  swapLanes(world, mirri, ally);
  swapLanes(world, mirri, ally);
  rinka.statuses.push({ id: FOX_DASH, turns: 1, sourceUid: rinka.uid, skillId: FOX_DASH_ICON });
  const before = valbrand.hp;
  playSkill(world, "A", giveSkill(world, "A", "mirri.r", "mirri"), mirri.uid, [], [valbrand.uid]);
  pass(world, "B");
  pass(world, "A");
  // (285 + 0.7 × max(62, 0)) × 1 = 328.4 magic through 30 MR = 252.6 → 253; no charge bonus (r1 180 → 285 in the balance pass).
  assert.equal(before - valbrand.hp, 253);
  assert.equal(hasStatus(mirri, FOX_DASH), false, "Mirri never gets the charge");
  assert.deepEqual(valbrand.statuses.map((s) => [s.id, s.sourceUid]), [[CHARM, mirri.uid]]);
  assert.equal(valbrand.lane, 2, "pulled opposite Mirri");
  assert.equal(rinka.lane, 1, "Rinka was swapped out");
  assert.equal(charges(rinka), 1, "Rinka was moved holding her charge: still one, and Mirri's copy did not spend it");
  kill(world, mirri, null);
  assert.equal(valbrand.statuses.some((s) => s.id === CHARM), false, "the Charm ends with its charmer");
});

test("Charm is a perSource status: Rinka's and Mirri's Charms live side by side on one prey, each hook runs once", () => {
  const { world, ua: rinka, ub: valbrand } = duel("rinka", "valbrand");
  const mirri = addUnit(world, "A", "mirri", 1);
  resolveSkill(world, rinka, "rinka.r", "own", [valbrand]);
  resolveSkill(world, mirri, "rinka.r", "copied", [valbrand]);
  assert.deepEqual(valbrand.statuses.filter((s) => s.id === CHARM).map((s) => s.sourceUid), [rinka.uid, mirri.uid]);
  const before = rinka.hp;
  dealDamage(world, valbrand, rinka, 100, "true", "test");
  assert.equal(before - rinka.hp, 100 * (1 - B.r3), "reduced once, not once per Charm entry");
  // Mirri's Charm ends with her; Rinka's stays.
  kill(world, mirri, null);
  assert.deepEqual(valbrand.statuses.filter((s) => s.id === CHARM).map((s) => s.sourceUid), [rinka.uid]);
});

test("a recycled Enthrall (Cinderclaw's Shell) deals its damage but puts no Charm and pulls no one", () => {
  const { world, ua: rinka, ub: valbrand } = duel("rinka", "valbrand");
  const pyrra = addUnit(world, "B", "pyrra", 1);
  resolveSkill(world, rinka, "rinka.r", "recycled", [pyrra]);
  assert.ok(pyrra.hp < pyrra.base.maxHp);
  assert.equal(pyrra.statuses.some((s) => s.id === CHARM), false);
  assert.equal(pyrra.lane, 1);
  assert.equal(valbrand.lane, 2);
});

test("Cinderclaw recycling Rinka's Q gets no charge bonus and leaves Rinka's charge alone; his own lane change gives him none", () => {
  const { world, ua: rinka, ub: valbrand } = duel("rinka", "valbrand");
  const cinder = addUnit(world, "A", "cinderclaw", 1);
  swapLanes(world, rinka, cinder);
  swapLanes(world, rinka, cinder);
  assert.equal(hasStatus(cinder, FOX_DASH), false, "the passive is Rinka's only");
  assert.equal(charges(rinka), 1);
  const before = valbrand.hp;
  resolveSkill(world, cinder, "rinka.q", "recycled", [valbrand]);
  const withCharge = before - valbrand.hp;
  assert.equal(charges(rinka), 1, "Rinka keeps her charge");
  // The same recycled cast with Rinka holding nothing deals exactly the same: the charge never reaches Cinderclaw.
  rinka.statuses = [];
  valbrand.hp = before;
  resolveSkill(world, cinder, "rinka.q", "recycled", [valbrand]);
  assert.equal(before - valbrand.hp, withCharge);
});
