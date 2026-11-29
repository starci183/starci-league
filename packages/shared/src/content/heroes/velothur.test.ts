import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveSkill } from "../../engine/cast.ts";
import { kill, mitigate } from "../../engine/combat.ts";
import { chooseSummon, createGame } from "../../engine/game.ts";
import { createHost, loadPlugin, type PluginHost, type World } from "../../engine/host.ts";
import type { Side, Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";
import { allPlugins } from "../index.ts";
import { UNRAVEL } from "./velothur.ts";

const B = BALANCE.velothur;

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

const burstOn = (unit: Unit): number => Math.round(B.p2 + B.p4 * unit.base.maxHp); // Velothur's AP is 0

test("Velothur R on a lone enemy: all 10 rays land on it and it bursts every p1 = 3 Unravel for true damage", () => {
  const { world, ua, ub } = duel("velothur", "valbrand");
  resolveSkill(world, ua, "velothur.r", "own", []);
  const rayHit = Math.round(mitigate(ub, B.r2, "magic")); // 25 magic into 30 MR = 19
  const bursts = Math.floor(B.r1 / B.p1); // rays 3, 6, 9
  // 10 × 19 + 3 × (40 + 5% × 450 = 62.5 → 63 true) = 379.
  assert.equal(ub.base.maxHp - ub.hp, B.r1 * rayHit + bursts * burstOn(ub));
  // Valbrand max HP 491 (Steadfast): bursts 40 + 5% × 491 = 64.55 → 65 true each → 385.
  assert.equal(ub.base.maxHp - ub.hp, 385);
  assert.equal(ub.stacks[UNRAVEL], B.r1 - bursts * B.p1, "one Unravel left after three bursts");
});

test("Velothur E: a burst spreads to another enemy, which bursts too and spreads back, before ray 2", () => {
  const { world, ua, ub } = duel("velothur", "valbrand");
  const mirri = addUnit(world, "B", "mirri", 1);
  ub.stacks[UNRAVEL] = 2;
  mirri.stacks[UNRAVEL] = 2;
  resolveSkill(world, ua, "velothur.e", "own", [ub]);
  // Mirri only took the chain burst: 40 + 5% × 340 = 57 true, her MR does not reduce it.
  assert.equal(mirri.base.maxHp - mirri.hp, 57);
  assert.equal(mirri.stacks[UNRAVEL], 0, "Mirri spent her 3 Unravel and spread 1 back");
  // Valbrand: ray 1 (3 Unravel, burst), spread back (1), ray 2 (2).
  assert.equal(ub.stacks[UNRAVEL], 2);
  const ray1 = Math.round(mitigate(ub, B.e2, "magic"));
  const ray2 = Math.round(mitigate(ub, B.e4 * (ray1 + burstOn(ub)), "magic"));
  assert.equal(ub.base.maxHp - ub.hp, ray1 + burstOn(ub) + ray2, "ray 2 reads missing HP after ray 1 and its burst");
});

test("Velothur Q: the split rays go to q3 = 2 other enemies, no repeat, each takes 1 Unravel", () => {
  const { world, ua, ub } = duel("velothur", "valbrand");
  const mirri = addUnit(world, "B", "mirri", 1);
  const lirien = addUnit(world, "B", "lirien", 3);
  resolveSkill(world, ua, "velothur.q", "own", [ub]);
  for (const unit of [ub, mirri, lirien]) assert.equal(unit.stacks[UNRAVEL], 1, unit.heroId);
  assert.equal(ub.base.maxHp - ub.hp, Math.round(mitigate(ub, B.q1, "magic")));
  assert.equal(mirri.base.maxHp - mirri.hp, Math.round(mitigate(mirri, B.q4, "magic")));
  // Q stays weaker than E, and every chain stops (a burst spends more than it spreads).
  assert.ok(B.q1 + B.q3 * B.q4 < B.e1 * B.e2);
  assert.ok(B.p5 < B.p1);
});

test("R into 5 enemies: every ray adds 1 Unravel and every burst spends p1 and spreads p5, so the chain stops", () => {
  const { world, ua, ub } = duel("velothur", "valbrand");
  const others = ([0, 1, 3, 4] as const).map((lane) => addUnit(world, "B", "mirri", lane));
  for (const unit of [ub, ...others]) unit.stacks[UNRAVEL] = 2;
  const logBefore = world.state.log.length;
  resolveSkill(world, ua, "velothur.r", "own", []);
  const bursts = world.state.log.slice(logBefore).filter((line) => line.startsWith("Unravel nổ")).length;
  const total = [ub, ...others].reduce((n, u) => n + (u.stacks[UNRAVEL] ?? 0), 0);
  assert.ok(bursts > 0);
  assert.equal(total, 5 * 2 + B.r1 + bursts * (B.p5 - B.p1));
});

test("borrowed casts add no Unravel, and a carrier that dies loses its Unravel", () => {
  const { world, ua: mirri, ub } = duel("mirri", "valbrand");
  ub.stacks[UNRAVEL] = 2;
  const before = ub.hp;
  resolveSkill(world, mirri, "velothur.e", "stolen", [ub]);
  assert.ok(ub.hp < before, "the stolen rays still deal damage");
  assert.equal(ub.stacks[UNRAVEL], 2, "no Unravel added, no burst");

  const { world: w2, ua: velothur, ub: target } = duel("velothur", "valbrand");
  target.stacks[UNRAVEL] = 2;
  kill(w2, target, velothur);
  assert.equal(target.stacks[UNRAVEL], 0);
});
