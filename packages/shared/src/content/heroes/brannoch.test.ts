import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveSkill } from "../../engine/cast.ts";
import { dealDamage, isAlive } from "../../engine/combat.ts";
import { attack, chooseSummon, createGame, endTurn, pass } from "../../engine/game.ts";
import { createHost, loadPlugin, type PluginHost, type World } from "../../engine/host.ts";
import type { Side, Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";
import { allPlugins } from "../index.ts";
import { MOMENTUM } from "./brannoch.ts";

const B = BALANCE.brannoch;

const contentHost = (): PluginHost => {
  const host = createHost();
  for (const plugin of allPlugins) loadPlugin(host, plugin);
  return host;
};

const duel = (a: string, b: string): { world: World; ua: Unit; ub: Unit } => {
  const world = createGame(contentHost(), { seed: 7, rosters: { A: [a], B: [b] } });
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

test("Momentum: each damaging cast or attack on an enemy hero gives p1, once; every Momentum makes all his damage +p2", () => {
  const { world, ua: brannoch, ub: mirri } = duel("brannoch", "mirri");
  world.state.openLanes = [0, 1, 2, 3, 4];
  const far = addUnit(world, "B", "lirien", 4);
  resolveSkill(world, brannoch, "brannoch.e", "own", [far]);
  assert.equal(brannoch.stacks[MOMENTUM], B.p1, "one damaging cast, one gain");
  // Same E on a fresh target, without and with Momentum: the hit grows by p2 per Momentum.
  const plain = duel("brannoch", "mirri");
  const hp0 = plain.ub.hp;
  resolveSkill(plain.world, plain.ua, "brannoch.e", "own", [plain.ub]);
  const base = hp0 - plain.ub.hp;
  const boosted = duel("brannoch", "mirri");
  boosted.ua.stacks[MOMENTUM] = 10;
  const hp1 = boosted.ub.hp;
  resolveSkill(boosted.world, boosted.ua, "brannoch.e", "own", [boosted.ub]);
  assert.ok(Math.abs(hp1 - boosted.ub.hp - base * (1 + B.p2 * 10)) <= 2, "+p2 per Momentum");
  assert.equal(boosted.ua.stacks[MOMENTUM], 10 + B.p1);
  assert.ok(mirri);
});

test("Momentum: a basic attack on an enemy hero gives p1 once, however many hits it lands", () => {
  const { world, ua: brannoch, ub: mirri } = duel("brannoch", "mirri");
  brannoch.base.attackSpeed = 3; // several hits in one attack: still one gain
  const cid = `atk-${world.state.nextId++}`;
  world.state.players.A.hand.push({ cid, kind: "attack" });
  const before = mirri.hp;
  attack(world, "A", brannoch.uid, mirri.uid, cid);
  pass(world, "B");
  pass(world, "A");
  assert.ok(mirri.hp < before, "the attack landed");
  assert.equal(brannoch.stacks[MOMENTUM], B.p1);
  resolveSkill(world, brannoch, "brannoch.e", "own", [mirri]);
  assert.equal(brannoch.stacks[MOMENTUM], 2 * B.p1, "the next cast counts again");
});

test("Momentum: no bleeding; Brannoch's death loses p3 of it, rounded down", () => {
  const { world, ua: brannoch, ub: mirri } = duel("brannoch", "mirri");
  brannoch.stacks[MOMENTUM] = 7;
  const before = mirri.hp;
  endTurn(world, "A"); // B's turn starts: nothing bleeds
  assert.equal(mirri.hp, before, "no damage at the foe's Standby");
  assert.equal(brannoch.stacks[MOMENTUM], 7, "the stacks stay on Brannoch");
  brannoch.hp = 1;
  dealDamage(world, mirri, brannoch, 500, "true", null);
  assert.ok(!isAlive(brannoch));
  assert.equal(brannoch.stacks[MOMENTUM], 7 - Math.floor(7 * B.p3));
});

test("Brannoch Q: the hit gives p1, the cleave q3 more, then he heals q4 per Momentum", () => {
  const { world, ua: brannoch, ub: mirri } = duel("brannoch", "mirri");
  brannoch.hp = 200;
  brannoch.stacks[MOMENTUM] = 2;
  resolveSkill(world, brannoch, "brannoch.q", "own", [mirri]);
  const m = 2 + B.p1 + B.q3;
  assert.equal(brannoch.stacks[MOMENTUM], m);
  assert.equal(brannoch.hp, 200 + B.q4 * m);
});

test("Timber Hook pulls a foe from another lane in front of Brannoch and roots it", () => {
  const { world, ua: brannoch } = duel("brannoch", "mirri");
  world.state.openLanes = [0, 1, 2, 3, 4];
  const far = addUnit(world, "B", "lirien", 4);
  resolveSkill(world, brannoch, "brannoch.e", "own", [far]);
  assert.equal(far.lane, brannoch.lane, "pulled opposite (swapping with the enemy there)");
  assert.ok(far.statuses.some((s) => s.id === "root"));
});

test("Last Fell: true damage grows with his Momentum and missing HP; a kill sends the R card back to the hand", () => {
  const { world, ua: brannoch, ub: mirri } = duel("brannoch", "mirri");
  brannoch.stacks[MOMENTUM] = 4;
  const full = mirri.hp;
  resolveSkill(world, brannoch, "brannoch.r", "own", [mirri]);
  const expected = (B.r1 + B.r4 * 4 + B.r2 * B.stats.ad + B.r3 * mirri.base.maxHp) * (1 + B.r5 * 0) * (1 + B.p2 * 4);
  assert.ok(Math.abs(full - mirri.hp - expected) <= 2);
  const { world: w2, ua: b2, ub: m2 } = duel("brannoch", "mirri");
  m2.hp = 50;
  w2.state.players.A.grave.push({ cid: "rcard", kind: "skill", skillId: "brannoch.r", heroId: "brannoch" });
  resolveSkill(w2, b2, "brannoch.r", "own", [m2]);
  assert.ok(m2.respawnRound !== null, "killed");
  assert.ok(w2.state.players.A.hand.some((c) => c.cid === "rcard"), "the R card came back to the hand");
});
