import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveSkill } from "../../engine/cast.ts";
import { applyStatus, healUnit, kill } from "../../engine/combat.ts";
import { attack, chooseSummon, createGame, pass, playSkill } from "../../engine/game.ts";
import { createHost, loadPlugin, type PluginHost, type World } from "../../engine/host.ts";
import type { Side, Unit } from "../../engine/types.ts";
import { allPlugins } from "../index.ts";
import { HEAL_ACC, LIGHT } from "./seluna.ts";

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

test("Seluna Q Falling Star: magic star, then she heals herself, more with Holy Light", () => {
  const { world, ua: seluna, ub: valbrand } = duel("seluna", "valbrand");
  seluna.hp = 300;
  resolveSkill(world, seluna, "seluna.q", "own", [valbrand]);
  // 75 magic through 30 MR = 57.7 → 58; she heals 30 (q1 45 → 75 in the balance pass, docs/BALANCE.md).
  assert.equal(valbrand.base.maxHp - valbrand.hp, 58);
  assert.equal(seluna.hp, 330);
  seluna.stacks[LIGHT] = 10;
  resolveSkill(world, seluna, "seluna.q", "own", [valbrand]);
  // 30 × (1 + 10 × 3%) = 39.
  assert.equal(seluna.hp, 369);
});

test("Seluna E Life Exchange: Quick when one other ally is targeted; she pays 40 HP, the ally heals 100 before the hit", () => {
  const { world, ua: valbrand, ub: seluna } = duel("valbrand", "seluna");
  const mordrek = addUnit(world, "B", "mordrek", 1);
  mordrek.hp = 200;
  // No enemy link yet: E has no use. Aimed at Seluna herself: not "another ally".
  assert.throws(() => playSkill(world, "B", giveSkill(world, "B", "seluna.e", "seluna"), seluna.uid, [mordrek.uid]));
  playSkill(world, "A", giveSkill(world, "A", "valbrand.r", "valbrand"), valbrand.uid, [mordrek.uid]);
  assert.throws(() => playSkill(world, "B", giveSkill(world, "B", "seluna.e", "seluna"), seluna.uid, [seluna.uid]));
  playSkill(world, "B", giveSkill(world, "B", "seluna.e", "seluna"), seluna.uid, [mordrek.uid]);
  pass(world, "A");
  pass(world, "B");
  assert.equal(seluna.hp, 375 - 40);
  // Healed to 300 first, then Vanguard's Verdict: 60 + 12% × 450 = 114 true (not the same lane) → 186.
  assert.equal(mordrek.hp, 186);
  assert.equal(seluna.stacks[HEAL_ACC], 100, "100 HP restored, not yet a Holy Light");
});

test("Isolation: an Isolated ally cannot be the target of E, and R gives it nothing", () => {
  const { world, ua: valbrand, ub: seluna } = duel("valbrand", "seluna");
  const mordrek = addUnit(world, "B", "mordrek", 1);
  mordrek.hp = 100;
  applyStatus(world, mordrek, "isolated", 2, valbrand.uid);
  playSkill(world, "A", giveSkill(world, "A", "valbrand.r", "valbrand"), valbrand.uid, [mordrek.uid]);
  assert.throws(() => playSkill(world, "B", giveSkill(world, "B", "seluna.e", "seluna"), seluna.uid, [mordrek.uid]));
  pass(world, "B");
  pass(world, "A");
  const hp = mordrek.hp;
  resolveSkill(world, seluna, "seluna.r", "own", []);
  assert.equal(mordrek.hp, hp);
});

test("Seluna R Constellation Wish: every ally heals 70, double under 40% HP; 150 HP restored = 1 Holy Light; dying loses half", () => {
  const { world, ua: seluna, ub: valbrand } = duel("seluna", "valbrand");
  const mordrek = addUnit(world, "A", "mordrek", 1);
  seluna.hp = 300; // 80%: 70
  mordrek.hp = 150; // 33%: 140
  resolveSkill(world, seluna, "seluna.r", "own", []);
  assert.equal(seluna.hp, 370);
  assert.equal(mordrek.hp, 290);
  assert.equal(seluna.stacks[LIGHT], 1, "210 restored → 1 Holy Light");
  assert.equal(seluna.stacks[HEAL_ACC], 60, "the remainder is kept");
  seluna.stacks[LIGHT] = 3;
  kill(world, seluna, valbrand);
  assert.equal(seluna.stacks[LIGHT], 2, "3 - floor(3 × 50%)");
});

test("Starlight Grace: an ally's basic attack deals 12 more when the attacker still has more HP than its target", () => {
  const { world } = duel("seluna", "mordrek");
  const valbrand = addUnit(world, "A", "valbrand", 1);
  const pyrra = addUnit(world, "B", "pyrra", 1);
  attack(world, "A", valbrand.uid, pyrra.uid, null);
  pass(world, "B");
  pass(world, "A");
  // Cardless: 75 × 0.66 = 49.5 through 28 armor = 38.7 → 39; Valbrand 450 > Pyrra 301, so +12 / 1.28 = 9.4 → 9.
  assert.equal(pyrra.base.maxHp - pyrra.hp, 48);
  valbrand.hp = 100;
  const before = pyrra.hp;
  attack(world, "A", valbrand.uid, pyrra.uid, giveAttack(world, "A"));
  pass(world, "B");
  pass(world, "A");
  // 75 through 28 armor = 58.6 → 59, no bonus: Valbrand has less HP than Pyrra.
  assert.equal(before - pyrra.hp, 59);
});

test("Holy Light counts and boosts every heal her side receives, from any healer (old kit); enemies' heals are untouched", () => {
  const { world, ua: seluna, ub: valbrand } = duel("seluna", "valbrand");
  const mordrek = addUnit(world, "A", "mordrek", 1);
  mordrek.hp = 100;
  seluna.stacks[LIGHT] = 10;
  // Another healer (Mordrek healing himself): 100 × (1 + 10 × 3%) = 130, and the 130 restored feed her counter.
  assert.equal(healUnit(world, mordrek, mordrek, 100), 130);
  assert.equal(seluna.stacks[HEAL_ACC], 130);
  // 150 more restored: 280 → one Holy Light, 130 kept.
  mordrek.hp = 100;
  healUnit(world, null, mordrek, 150 / 1.3);
  assert.equal(seluna.stacks[LIGHT], 11);
  assert.equal(seluna.stacks[HEAL_ACC], 130);
  valbrand.hp = 100;
  assert.equal(healUnit(world, valbrand, valbrand, 100), 100, "an enemy's heal gets no Light");
  assert.equal(seluna.stacks[HEAL_ACC], 130, "and is not counted");
});
