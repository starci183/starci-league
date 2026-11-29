import assert from "node:assert/strict";
import { test } from "node:test";
import { kill, mitigate } from "../../engine/combat.ts";
import { chooseSummon, createGame, endTurn, pass, playSkill } from "../../engine/game.ts";
import { createHost, loadPlugin, type PluginHost, type World } from "../../engine/host.ts";
import type { Side, Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";
import { allPlugins } from "../index.ts";

const B = BALANCE.valbrand;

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

const giveSkill = (world: World, side: Side, skillId: string, heroId: string): string => {
  const cid = `test-${world.state.nextId++}`;
  world.state.players[side].hand.push({ cid, kind: "skill", skillId, heroId });
  return cid;
};

/** Plays a card and lets the chain resolve with both sides passing. */
const cast = (world: World, side: Side, skillId: string, caster: Unit, targets: Unit[] = []): void => {
  playSkill(world, side, giveSkill(world, side, skillId, "valbrand"), caster.uid, targets.map((t) => t.uid));
  pass(world, side === "A" ? "B" : "A");
  pass(world, side);
};

const hit = (target: Unit, amount: number): number => Math.round(mitigate(target, amount, "physical"));

test("Steadfast: +3% max HP and +2% per empty item slot (491), Q +3% per enemy lane without a living hero", () => {
  const { world, ua: valbrand, ub: mirri } = duel("valbrand", "mirri");
  // 450 × (1 + 0.03 + 0.02 × 3 empty slots) = 490.5 → 491.
  assert.equal(valbrand.base.maxHp, Math.round(B.stats.maxHp * (1 + B.p1 + B.p2 * B.p3)));
  assert.equal(valbrand.base.maxHp, 491);
  assert.equal(valbrand.hp, 491);
  const q = B.q1 + B.q2 * B.stats.ad;
  // One enemy hero on the board: 4 of the 5 lanes are empty (unopened ones count) → × 1.12: 114.8 into 30 armor = 88
  // (q1 20 → 35 in the balance pass, docs/BALANCE.md).
  let before = mirri.hp;
  cast(world, "A", "valbrand.q", valbrand, [mirri]);
  assert.equal(before - mirri.hp, hit(mirri, q * (1 + 4 * B.p4)));
  assert.equal(before - mirri.hp, 88);
  // A second enemy in lane 1, and a dead one in lane 3 (a dead hero's lane counts as empty): 3 empty lanes → × 1.09.
  addUnit(world, "B", "mirri", 1);
  kill(world, addUnit(world, "B", "mirri", 3), valbrand);
  before = mirri.hp;
  cast(world, "A", "valbrand.q", valbrand, [mirri]);
  assert.equal(before - mirri.hp, hit(mirri, q * (1 + 3 * B.p4)));
  assert.equal(before - mirri.hp, 86); // 102.5 × 1.09 = 111.7 into 30 armor (q1 20 → 35 in the balance pass)
});

test("Q at most twice per turn and R once per turn; R true damage is doubled only on the enemy opposite", () => {
  const { world, ua: valbrand, ub: mirri } = duel("valbrand", "mirri");
  cast(world, "A", "valbrand.q", valbrand, [mirri]);
  cast(world, "A", "valbrand.q", valbrand, [mirri]);
  assert.throws(() => playSkill(world, "A", giveSkill(world, "A", "valbrand.q", "valbrand"), valbrand.uid, [mirri.uid]), /chưa dùng được/);
  // R on an enemy in another lane: 60 + 12% max HP, not doubled.
  const side = addUnit(world, "B", "mirri", 1);
  side.base.maxHp = side.hp = 1000;
  cast(world, "A", "valbrand.r", valbrand, [side]);
  assert.equal(1000 - side.hp, B.r1 + B.r2 * 1000);
  assert.throws(() => playSkill(world, "A", giveSkill(world, "A", "valbrand.r", "valbrand"), valbrand.uid, [mirri.uid]), /chưa dùng được/);
  // The counter lives on Valbrand (a borrowed cast by another hero is neither counted nor limited).
  assert.equal(valbrand.stacks["valbrand.castsR"], 1);
  // Doubled on the enemy opposite (checked on a fresh turn through a fresh game).
  const fresh = duel("valbrand", "mirri");
  fresh.ub.base.maxHp = fresh.ub.hp = 1000;
  cast(fresh.world, "A", "valbrand.r", fresh.ua, [fresh.ub]);
  assert.equal(1000 - fresh.ub.hp, (B.r1 + B.r2 * 1000) * B.r3);
});

test("E Iron Whirl on his own turn: the enemy opposite takes it in full, up to 2 others 30%, he heals 40% of the total; once per turn", () => {
  const { world, ua: valbrand, ub: mirri } = duel("valbrand", "mirri");
  const left = addUnit(world, "B", "mirri", 1);
  const right = addUnit(world, "B", "mirri", 3);
  const far = addUnit(world, "B", "mirri", 4);
  valbrand.hp = 200;
  const hpBefore = [mirri, left, right, far].map((u) => u.hp);
  cast(world, "A", "valbrand.e", valbrand, [mirri]);
  // 4 enemy lanes held: 1 empty → × 1.03. 40 + 0.95 × 75 = 111.25 × 1.03 = 114.6 → 88 into 30 armor; others 30% = 34.4 → 26
  // (e1 25 → 40 in the balance pass).
  const full = (B.e1 + B.e2 * B.stats.ad) * (1 + B.p4);
  const lost = [mirri, left, right, far].map((u, i) => (hpBefore[i] ?? 0) - u.hp);
  assert.equal(lost[0], hit(mirri, full));
  assert.equal(lost[0], 88);
  const splashed = lost.slice(1).filter((l) => l > 0);
  assert.equal(splashed.length, B.e4, "exactly 2 of the 3 other enemies are hit");
  for (const l of splashed) assert.equal(l, hit(mirri, full * B.e5));
  const total = lost.reduce((a, b) => a + b, 0);
  assert.equal(valbrand.hp, 200 + Math.round(total * B.e3));
  assert.throws(() => playSkill(world, "A", giveSkill(world, "A", "valbrand.e", "valbrand"), valbrand.uid, [mirri.uid]), /chưa dùng được/);
});

test("E is Quick only when Valbrand is targeted, and the per-turn limit resets on the next turn", () => {
  const { world, ua: valbrand, ub: mirri } = duel("valbrand", "mirri");
  const ally = addUnit(world, "A", "mirri", 1);
  cast(world, "A", "valbrand.e", valbrand, [mirri]); // A's turn: his one E
  endTurn(world, "A");
  // B's Mirri aims at Valbrand's ally: no answer.
  playSkill(world, "B", giveSkill(world, "B", "mirri.q", "mirri"), mirri.uid, [ally.uid]);
  assert.throws(() => playSkill(world, "A", giveSkill(world, "A", "valbrand.e", "valbrand"), valbrand.uid, [mirri.uid]), /chưa dùng được/);
  pass(world, "A");
  pass(world, "B");
  // Now at Valbrand: he answers with E (a new turn, so his E is available again).
  playSkill(world, "B", giveSkill(world, "B", "mirri.q", "mirri"), mirri.uid, [valbrand.uid]);
  const before = mirri.hp;
  playSkill(world, "A", giveSkill(world, "A", "valbrand.e", "valbrand"), valbrand.uid, [mirri.uid]);
  pass(world, "B");
  pass(world, "A");
  assert.ok(before - mirri.hp > 0, "the Quick E hit the enemy opposite");
});
