import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveSkill } from "../../engine/cast.ts";
import { dealDamage, hasStatus } from "../../engine/combat.ts";
import { attack, chooseSummon, createGame, endTurn, pass, playSkill } from "../../engine/game.ts";
import { createHost, loadPlugin, type PluginHost, type World } from "../../engine/host.ts";
import { RULES } from "../../engine/rules.ts";
import type { Side, Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";
import { allPlugins } from "../index.ts";
import { LIT, noctua } from "./noctua.ts";

const B = BALANCE.noctua;

const contentHost = (): PluginHost => {
  const host = createHost();
  for (const plugin of allPlugins) loadPlugin(host, plugin);
  return host;
};

/** A host where Noctua has no Owl Eyes, so a test of other mechanics is not decided by the passive's roll. */
const hostWithoutOwlEyes = (): PluginHost => {
  const host = contentHost();
  host.heroes.set("noctua", { ...noctua, passive: {} });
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

const giveAttack = (world: World, side: Side): string => {
  const cid = `atk-${world.state.nextId++}`;
  world.state.players[side].hand.push({ cid, kind: "attack" });
  return cid;
};

test("Noctua Q Needle Thrust: 115 on a plain enemy, 151 when Lit by anyone, 197 when Lit by Noctua (Valbrand 36 armor)", () => {
  const { world, ua, ub } = duel("noctua", "valbrand");
  let before = ub.hp;
  resolveSkill(world, ua, "noctua.q", "own", [ub]);
  // 65 + 0.7 × 72 = 115.4 → 115.4 × 100 / 136 = 84.9 → 85 (q1 40 → 65 in the balance pass, docs/BALANCE.md).
  assert.equal(before - ub.hp, 85);
  ub.statuses.push({ id: LIT, turns: 2, sourceUid: "someone-else" });
  before = ub.hp;
  resolveSkill(world, ua, "noctua.q", "own", [ub]);
  // 65 + 1.2 × 72 = 151.4 → 111.3 → 111 (Lit by another unit: no +30% for Noctua).
  assert.equal(before - ub.hp, 111);
  ub.statuses = [{ id: LIT, turns: 2, sourceUid: ua.uid }];
  before = ub.hp;
  resolveSkill(world, ua, "noctua.q", "own", [ub]);
  // 151.4 × 1.3 = 196.8 → 144.7 → 145 (e1 20% → 30% in the balance pass).
  assert.equal(before - ub.hp, 145);
});

test("Noctua E Lantern Lure: Lights one enemy for 2 of its turns, her cardless attack deals 30% more", () => {
  const { world, ua, ub } = duel("noctua", "valbrand", hostWithoutOwlEyes());
  playSkill(world, "A", giveSkill(world, "A", "noctua.e", "noctua"), ua.uid, [ub.uid]);
  pass(world, "B");
  pass(world, "A");
  assert.equal(world.state.players.A.mana, RULES.mana.start - B.e0);
  assert.deepEqual(ub.statuses.find((s) => s.id === LIT), { id: LIT, turns: B.e2, sourceUid: ua.uid });
  const before = ub.hp;
  attack(world, "A", ua.uid, ub.uid, null);
  pass(world, "B");
  pass(world, "A");
  // 0.66 × 72 = 47.5 × 1.3 = 61.8 → 61.8 × 100 / 136 = 45.4 → 45 (35 without the lantern; e1 20% → 30% in the balance pass).
  assert.equal(before - ub.hp, 45);
  // It ticks on Valbrand's side only: still there after his first turn, gone after his second (round 2 starts with B).
  endTurn(world, "A");
  endTurn(world, "B");
  assert.ok(hasStatus(ub, LIT));
  assert.equal(world.state.turn, "B");
  endTurn(world, "B");
  assert.ok(!hasStatus(ub, LIT));
});

test("Noctua Owl Eyes: about 20% of enemy basic hits miss her, skill hits never do", () => {
  const { world, ua, ub } = duel("noctua", "valbrand");
  const tries = 500;
  let missed = 0;
  for (let i = 0; i < tries; i++) {
    ua.hp = ua.base.maxHp;
    if (dealDamage(world, ub, ua, 50, "physical", null) === 0) missed++;
  }
  assert.ok(missed > tries * B.p1 * 0.7 && missed < tries * B.p1 * 1.3, `missed ${missed} of ${tries}`);
  for (let i = 0; i < 100; i++) {
    ua.hp = ua.base.maxHp;
    assert.ok(dealDamage(world, ub, ua, 50, "physical", "valbrand.q") > 0);
  }
});

test("Noctua R Moth Swarm: every enemy is Blind, its next basic attack misses, the one after lands", () => {
  const { world, ua, ub } = duel("noctua", "valbrand", hostWithoutOwlEyes());
  playSkill(world, "A", giveSkill(world, "A", "noctua.r", "noctua"), ua.uid, []);
  pass(world, "B");
  pass(world, "A");
  assert.ok(hasStatus(ub, "blind"));
  endTurn(world, "A");
  // Still Blind in Valbrand's turn (it lasts to the end of it).
  assert.ok(hasStatus(ub, "blind"));
  let before = ua.hp;
  attack(world, "B", ub.uid, ua.uid, giveAttack(world, "B"));
  pass(world, "A");
  pass(world, "B");
  assert.equal(ua.hp, before, "the blinded attack misses");
  assert.ok(!hasStatus(ub, "blind"), "Mù ends after one attack");
  before = ua.hp;
  attack(world, "B", ub.uid, ua.uid, giveAttack(world, "B"));
  pass(world, "A");
  pass(world, "B");
  // 75 × 100 / 132 = 56.8 → 57.
  assert.equal(before - ua.hp, 57);
});

test("Noctua R Moth Swarm: an unused Mù ends at the end of the enemy's next turn", () => {
  const { world, ua, ub } = duel("noctua", "valbrand");
  playSkill(world, "A", giveSkill(world, "A", "noctua.r", "noctua"), ua.uid, []);
  pass(world, "B");
  pass(world, "A");
  endTurn(world, "A");
  endTurn(world, "B");
  assert.ok(!hasStatus(ub, "blind"));
});
