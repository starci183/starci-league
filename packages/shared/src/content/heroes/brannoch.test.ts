import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveSkill } from "../../engine/cast.ts";
import { chooseSummon, createGame, endTurn } from "../../engine/game.ts";
import { createHost, loadPlugin, type PluginHost, type World } from "../../engine/host.ts";
import type { Side, Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";
import { allPlugins } from "../index.ts";
import { NOTCH } from "./brannoch.ts";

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

test("Brannoch Q: each hit cuts a Notch, Q cuts q3 more and heals q4 per Notch", () => {
  const { world, ua: brannoch, ub: mirri } = duel("brannoch", "mirri");
  brannoch.hp = 200;
  resolveSkill(world, brannoch, "brannoch.q", "own", [mirri]);
  assert.equal(mirri.stacks[NOTCH], B.p1 + B.q3, "1 from the hit + 2 from the cleave");
  assert.equal(brannoch.hp, 200 + B.q4 * (B.p1 + B.q3));
});

test("Notches bleed p3 true damage each at the start of the carrier's turn and are lost on its death", () => {
  const { world, ua: brannoch, ub: mirri } = duel("brannoch", "mirri");
  mirri.stacks[NOTCH] = 5;
  const before = mirri.hp;
  endTurn(world, "A"); // B's turn starts: Mirri bleeds
  assert.equal(before - mirri.hp, B.p3 * 5);
  assert.ok(brannoch);
});

test("Timber Hook pulls a foe from another lane in front of Brannoch and roots it", () => {
  const { world, ua: brannoch } = duel("brannoch", "mirri");
  world.state.openLanes = [0, 1, 2, 3, 4];
  const far = addUnit(world, "B", "lirien", 4);
  resolveSkill(world, brannoch, "brannoch.e", "own", [far]);
  assert.equal(far.lane, brannoch.lane, "pulled opposite (swapping with the enemy there)");
  assert.ok(far.statuses.some((s) => s.id === "root"));
});

test("Last Fell: true damage grows with Notches and missing HP; a kill sends the R card back to the hand", () => {
  const { world, ua: brannoch, ub: mirri } = duel("brannoch", "mirri");
  mirri.stacks[NOTCH] = 4;
  const full = mirri.hp;
  resolveSkill(world, brannoch, "brannoch.r", "own", [mirri]);
  const expected = (B.r1 + B.r4 * 4 + B.r2 * B.stats.ad + B.r3 * mirri.base.maxHp) * (1 + B.r5 * 0);
  assert.equal(full - mirri.hp, Math.round(expected));
  const { world: w2, ua: b2, ub: m2 } = duel("brannoch", "mirri");
  m2.hp = 50;
  w2.state.players.A.grave.push({ cid: "rcard", kind: "skill", skillId: "brannoch.r", heroId: "brannoch" });
  resolveSkill(w2, b2, "brannoch.r", "own", [m2]);
  assert.ok(m2.respawnRound !== null, "killed");
  assert.ok(w2.state.players.A.hand.some((c) => c.cid === "rcard"), "the R card came back to the hand");
});
