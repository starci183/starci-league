import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveSkill } from "../../engine/cast.ts";
import { chooseSummon, createGame, endTurn as endTurnRaw, chooseDraw, discardCards } from "../../engine/game.ts";
import { createHost, loadPlugin, type PluginHost, type World } from "../../engine/host.ts";
import type { Side, Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";
import { allPlugins } from "../index.ts";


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

const B = BALANCE.tiffany;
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

test("Fan Love: p1 of Tiffany's damage heals her lowest-HP ally", () => {
  const { world, ua: tiffany, ub: valbrand } = duel("tiffany", "valbrand");
  const hurt = addUnit(world, "A", "mordrek", 1);
  hurt.hp = 100;
  const before = valbrand.hp;
  resolveSkill(world, tiffany, "tiffany.e", "own", []);
  const dealt = before - valbrand.hp;
  assert.equal(hurt.hp, 100 + Math.round(dealt * B.p1));
});

test("Encore Note bounces to another enemy for q3; Q stays weaker than E per target", () => {
  const { world, ua: tiffany, ub: valbrand } = duel("tiffany", "valbrand");
  const other = addUnit(world, "B", "mirri", 1);
  const [v, m] = [valbrand.hp, other.hp];
  resolveSkill(world, tiffany, "tiffany.q", "own", [valbrand]);
  assert.ok(v - valbrand.hp > 0 && m - other.hp > 0, "both enemies hit");
  assert.ok(B.q1 < B.e1 && B.q2 <= B.e2, "Q weaker than E");
});

test("Fan Love heals only a damaged ally, the one with the lowest HP share", () => {
  const { world, ua: tiffany, ub: valbrand } = duel("tiffany", "valbrand");
  const low = addUnit(world, "A", "mordrek", 1);
  const lower = addUnit(world, "A", "mirri", 3);
  low.hp = Math.round(low.base.maxHp * 0.5);
  lower.hp = Math.round(lower.base.maxHp * 0.3);
  const [lowHp, lowerHp] = [low.hp, lower.hp];
  const before = valbrand.hp;
  resolveSkill(world, tiffany, "tiffany.q", "own", [valbrand]);
  const dealt = before - valbrand.hp;
  assert.equal(lower.hp, lowerHp + Math.round(dealt * B.p1), "the lowest share heals p1 of the damage");
  assert.equal(low.hp, lowHp, "the others get nothing");
  assert.equal(tiffany.hp, tiffany.base.maxHp, "full HP: not a candidate");
  assert.deepEqual(tiffany.stacks, {}, "no Fan points, no streak");
});

test("Grand Concert: r1 + r2 × AP + r3 per OTHER living ally, counted when it resolves", () => {
  const { world, ua: tiffany, ub: valbrand } = duel("tiffany", "valbrand");
  const mr = valbrand.base.mr;
  const hit = (allies: number): number => Math.round(((B.r1 + B.r3 * allies) * 100) / (100 + mr));
  let before = valbrand.hp;
  resolveSkill(world, tiffany, "tiffany.r", "own", []);
  assert.equal(before - valbrand.hp, hit(0), "alone: r1 only");
  // Enemies no longer count; two living allies do, a dead one does not.
  addUnit(world, "B", "pyrra", 1);
  const a1 = addUnit(world, "A", "mordrek", 1);
  addUnit(world, "A", "mirri", 3);
  valbrand.hp = valbrand.base.maxHp;
  before = valbrand.hp;
  resolveSkill(world, tiffany, "tiffany.r", "own", []);
  assert.equal(before - valbrand.hp, hit(2));
  a1.hp = 0;
  a1.respawnRound = 99;
  valbrand.hp = valbrand.base.maxHp;
  before = valbrand.hp;
  resolveSkill(world, tiffany, "tiffany.r", "own", []);
  assert.equal(before - valbrand.hp, hit(1));
});

test("a borrowed Grand Concert counts the copier's own living allies", () => {
  const { world, ua: mirri, ub: valbrand } = duel("mirri", "valbrand");
  addUnit(world, "A", "mordrek", 1);
  addUnit(world, "B", "tiffany", 1);
  addUnit(world, "B", "pyrra", 3);
  const withAlly = valbrand.hp;
  resolveSkill(world, mirri, "tiffany.r", "copied", []);
  const one = withAlly - valbrand.hp;
  // Remove Mirri's ally: the copy loses exactly one ally's worth (r3, scaled by the copy and Valbrand's MR).
  world.state.units = world.state.units.filter((u) => u.heroId !== "mordrek");
  valbrand.hp = withAlly;
  resolveSkill(world, mirri, "tiffany.r", "copied", []);
  const none = withAlly - valbrand.hp;
  assert.ok(one > none, "her allies count, not Tiffany's");
});
