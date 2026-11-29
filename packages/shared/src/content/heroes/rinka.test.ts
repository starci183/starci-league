import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveSkill } from "../../engine/cast.ts";
import { attackSpeedOf, dealDamage, kill } from "../../engine/combat.ts";
import { attack, chooseSummon, createGame, pass, playSkill } from "../../engine/game.ts";
import { createHost, loadPlugin, type PluginHost, type World } from "../../engine/host.ts";
import type { Side, Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";
import { allPlugins } from "../index.ts";
import { CHARM, ESSENCE } from "./rinka.ts";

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

test("Rinka Q Fan Gust: magic gust, then 5% of the missing HP as true damage; the cast gives 1 Essence and attack speed", () => {
  const { world, ua: rinka, ub: valbrand } = duel("rinka", "valbrand");
  valbrand.hp -= 200;
  const before = valbrand.hp;
  resolveSkill(world, rinka, "rinka.q", "own", [valbrand]);
  // 110 magic through 30 MR = 84.6 → 85; then 5% of (200 + 85) missing = 14.25 → 14 true (q1 45 → 110 in the balance
  // pass, docs/BALANCE.md).
  assert.equal(before - valbrand.hp, 99);
  assert.equal(rinka.stacks[ESSENCE], 1);
  // Essence speed is an engine `attackSpeedBonus` now: the base stays 100%.
  assert.equal(rinka.base.attackSpeed, 1);
  assert.equal(attackSpeedOf(world, rinka), 1 + B.p4);
});

test("Essence: each basic hit gets +1 magic damage per Essence, the attack card adds 1 Essence, dying loses half", () => {
  const { world, ua: rinka, ub: valbrand } = duel("rinka", "valbrand");
  rinka.stacks[ESSENCE] = 10;
  // Essence now adds its speed at once (+30%); a 70% base keeps this attack at exactly 100%: one hit.
  rinka.base.attackSpeed = 1 - 10 * B.p4;
  const before = valbrand.hp;
  attack(world, "A", rinka.uid, valbrand.uid, giveAttack(world, "A"));
  pass(world, "B");
  pass(world, "A");
  // (70 + 10 × 1) magic through 30 MR = 61.5 → 62.
  assert.equal(before - valbrand.hp, 62);
  assert.equal(rinka.stacks[ESSENCE], 11);
  assert.ok(Math.abs(attackSpeedOf(world, rinka) - (rinka.base.attackSpeed ?? 0) - 0.33) < 1e-9, "11 Essence × 3% attack speed");
  kill(world, rinka, valbrand);
  assert.equal(rinka.stacks[ESSENCE], 6, "11 - floor(11 × 50%)");
});

test("Rinka E Spirit Swap: she swaps lanes with an ally and hits the enemy opposite her new lane; 2 Essence", () => {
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
  // 150 magic through Pyrra's 30 MR = 115.4 → 115 (e1 80 → 150 in the balance pass).
  assert.equal(before - pyrra.hp, 115);
  assert.equal(rinka.stacks[ESSENCE], 2, "one for the swap, one for the skill");
  assert.equal(valbrand.lane, 2);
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

test("Mirri copying Enthrall charms for Mirri: the prey is pulled opposite Mirri, gets no Essence bonus, ends when Mirri dies", () => {
  const { world, ua: mirri, ub: rinka } = duel("mirri", "rinka");
  const valbrand = addUnit(world, "B", "valbrand", 1);
  rinka.stacks[ESSENCE] = 20; // Rinka's Essence must not boost Mirri's copy
  const before = valbrand.hp;
  playSkill(world, "A", giveSkill(world, "A", "mirri.r", "mirri"), mirri.uid, [], [valbrand.uid]);
  pass(world, "B");
  pass(world, "A");
  // (285 + 0.7 × max(62, 0)) × 1 = 328.4 magic through 30 MR = 252.6 → 253; no Essence added (r1 180 → 285 in the balance pass).
  assert.equal(before - valbrand.hp, 253);
  assert.deepEqual(valbrand.statuses.map((s) => [s.id, s.sourceUid]), [[CHARM, mirri.uid]]);
  assert.equal(valbrand.lane, 2, "pulled opposite Mirri");
  assert.equal(rinka.lane, 1, "Rinka was swapped out");
  assert.equal(rinka.stacks[ESSENCE], 21, "Rinka's lane change still gives her 1 Essence");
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
