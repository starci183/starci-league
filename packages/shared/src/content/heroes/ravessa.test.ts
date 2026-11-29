import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveSkill } from "../../engine/cast.ts";
import { chooseSummon, createGame, endTurn, pass, playSkill } from "../../engine/game.ts";
import { createHost, loadPlugin, type PluginHost, type World } from "../../engine/host.ts";
import type { Side, Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";
import { allPlugins } from "../index.ts";
import { DAGGER } from "./ravessa.ts";

const B = BALANCE.ravessa;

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
  ua.statuses = [];
  ub.statuses = [];
  return { world, ua, ub };
};

const giveSkill = (world: World, side: Side, skillId: string, heroId: string): string => {
  const cid = `test-${world.state.nextId++}`;
  world.state.players[side].hand.push({ cid, kind: "skill", skillId, heroId });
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

const daggersIn = (world: World, side: Side): string[] =>
  world.state.players[side].hand.flatMap((c) => (c.kind === "skill" && c.skillId === DAGGER ? [c.cid] : []));

/** Ends A's turn and plays on (empty summon steps, B's turns) until A's next main phase. */
const nextATurn = (world: World): void => {
  endTurn(world, "A");
  while (!(world.state.phase === "main" && world.state.turn === "A")) {
    if (world.state.phase === "summon") {
      chooseSummon(world, "A", null);
      chooseSummon(world, "B", null);
    } else endTurn(world, "B");
  }
};

const resolveChain = (world: World, first: Side): void => {
  pass(world, first === "A" ? "B" : "A");
  pass(world, first);
};

test("Ravessa Fallen Blades: a Dagger card each own turn, no cap; a Dagger slashes 45 (33 through Valbrand's 36 armor)", () => {
  const { world, ua, ub } = duel("ravessa", "valbrand");
  assert.equal(daggersIn(world, "A").length, B.p1, "one Dagger at her first turn start");
  // Keep only the Daggers in hand so the hand limit never burns one.
  for (let i = 0; i < 2; i++) {
    nextATurn(world);
    world.state.players.A.hand = world.state.players.A.hand.filter((c) => c.kind === "skill" && c.skillId === DAGGER);
  }
  assert.equal(daggersIn(world, "A").length, 3 * B.p1, "kept Daggers pile up");
  const before = ub.hp;
  const mana = world.state.players.A.mana;
  playSkill(world, "A", daggersIn(world, "A")[0] as string, ua.uid, [ub.uid]);
  resolveChain(world, "A");
  // 18 + 0.35 × 76 = 44.6 → 44.6 × 100 / 136 = 32.8 → 33.
  assert.equal(before - ub.hp, 33);
  assert.equal(world.state.players.A.mana, mana - B.p2, "a Dagger costs p2 = 0 mana");
  assert.ok(world.state.players.A.grave.some((c) => c.kind === "skill" && c.skillId === DAGGER), "a thrown Dagger goes to the graveyard");
});

test("Ravessa Q Blade Toss: 77 on any enemy (56 through 36 armor) and one more Dagger; Q stays weaker than E", () => {
  const { world, ua, ub } = duel("ravessa", "valbrand");
  const far = addUnit(world, "B", "valbrand", 4);
  const daggers = daggersIn(world, "A").length;
  playSkill(world, "A", giveSkill(world, "A", "ravessa.q", "ravessa"), ua.uid, [far.uid]);
  resolveChain(world, "A");
  // 35 + 0.55 × 76 = 76.8 → 76.8 × 100 / 136 = 56.5 → 56, on an enemy that is not opposite her (q1 25 → 35 in the
  // balance pass, docs/BALANCE.md).
  assert.equal(far.base.maxHp - far.hp, 56);
  assert.equal(ub.hp, ub.base.maxHp);
  assert.equal(daggersIn(world, "A").length, daggers + B.q3);
  const q = B.q1 + B.q2 * B.stats.ad + (B.p3 + B.p4 * B.stats.ad) * B.q3;
  assert.ok(q <= B.e1 + B.e2 * B.stats.ad, "Q plus its Dagger never beats E");
});

test("Ravessa E Shadow Step: Quick when targeted, swaps with the ally, dodges the link, then cuts 138 opposite her new lane", () => {
  const { world, ua: ravessa, ub: valbrand } = duel("ravessa", "valbrand");
  const ally = addUnit(world, "A", "mordrek", 1);
  const facingAlly = addUnit(world, "B", "valbrand", 1);
  const eCard = giveSkill(world, "A", "ravessa.e", "ravessa");
  endTurn(world, "A");
  playSkill(world, "B", giveSkill(world, "B", "valbrand.q", "valbrand"), valbrand.uid, [ravessa.uid]);
  const mana = world.state.players.A.mana;
  playSkill(world, "A", eCard, ravessa.uid, [ally.uid]);
  resolveChain(world, "A");
  assert.equal(ravessa.hp, ravessa.base.maxHp, "Valbrand's Q was dodged");
  assert.equal(ravessa.lane, 1);
  assert.equal(ally.lane, 2);
  // 70 + 0.9 × 76 = 138.4 → 138.4 × 100 / 136 = 101.8 → 102 on the Valbrand now opposite her (e1 45 → 70 in the balance pass).
  assert.equal(facingAlly.base.maxHp - facingAlly.hp, 102);
  assert.equal(world.state.players.A.mana, mana - B.e0);
});

test("Ravessa E needs an ally and, on an open chain, a link aimed at her", () => {
  const { world, ua: ravessa, ub: valbrand } = duel("ravessa", "valbrand");
  assert.throws(() => playSkill(world, "A", giveSkill(world, "A", "ravessa.e", "ravessa"), ravessa.uid, [ravessa.uid]), /chưa dùng được/);
  const ally = addUnit(world, "A", "mordrek", 1);
  endTurn(world, "A");
  // Valbrand's R picks one enemy: the ally, not Ravessa.
  playSkill(world, "B", giveSkill(world, "B", "valbrand.r", "valbrand"), valbrand.uid, [ally.uid]);
  assert.throws(() => playSkill(world, "A", giveSkill(world, "A", "ravessa.e", "ravessa"), ravessa.uid, [ally.uid]), /chưa dùng được/);
});

test("Ravessa R Emerald Lotus: locked until she throws a Dagger this turn; 101 magic each, 151 on the enemy opposite", () => {
  const { world, ua: ravessa, ub: valbrand } = duel("ravessa", "valbrand");
  const other = addUnit(world, "B", "valbrand", 1);
  assert.throws(() => playSkill(world, "A", giveSkill(world, "A", "ravessa.r", "ravessa"), ravessa.uid, [valbrand.uid, other.uid]), /chưa dùng được/);
  playSkill(world, "A", daggersIn(world, "A")[0] as string, ravessa.uid, [other.uid]);
  resolveChain(world, "A");
  const [hpOpposite, hpOther] = [valbrand.hp, other.hp];
  playSkill(world, "A", giveSkill(world, "A", "ravessa.r", "ravessa"), ravessa.uid, [valbrand.uid, other.uid]);
  resolveChain(world, "A");
  // 40 + 0.8 × 76 = 100.8 magic → 100.8 × 100 / 130 = 77.5 → 78; opposite × 1.5 = 151.2 → 116.3 → 116.
  assert.equal(hpOpposite - valbrand.hp, 116);
  assert.equal(hpOther - other.hp, 78);
  // Next turn the Dagger no longer counts; a borrowed cast (Mirri's copy path) skips the condition.
  nextATurn(world);
  assert.throws(() => playSkill(world, "A", giveSkill(world, "A", "ravessa.r", "ravessa"), ravessa.uid, [valbrand.uid]), /chưa dùng được/);
  const mirri = addUnit(world, "A", "mirri", 3);
  const before = valbrand.hp;
  resolveSkill(world, mirri, "ravessa.r", "copied", [valbrand]);
  // Mirri: adaptive max(62, 0) = 62 → 40 + 0.8 × 62 = 89.6 magic, Valbrand is not opposite Mirri → 68.9 → 69.
  assert.equal(before - valbrand.hp, 69);
});

test("Shadow Step is a partial dodge: an all-enemy skill still hits the ally she swapped with, not her", () => {
  const { world, ua: ravessa, ub: lirien } = duel("ravessa", "lirien");
  const ally = addUnit(world, "A", "mordrek", 1);
  const eCard = giveSkill(world, "A", "ravessa.e", "ravessa");
  endTurn(world, "A");
  playSkill(world, "B", giveSkill(world, "B", "lirien.r", "lirien"), lirien.uid);
  playSkill(world, "A", eCard, ravessa.uid, [ally.uid]);
  resolveChain(world, "A");
  assert.equal(ravessa.hp, ravessa.base.maxHp, "she dodged");
  assert.equal(ravessa.lane, 1);
  assert.ok(ally.hp < ally.base.maxHp, "her ally was still hit (was: the whole link was negated)");
});
