import assert from "node:assert/strict";
import { test } from "node:test";
import { pickTargets, resolveSkill } from "../../engine/cast.ts";
import { emit, hasStatus } from "../../engine/combat.ts";
import { attack, chooseSummon, createGame, endTurn, pass, playSkill } from "../../engine/game.ts";
import { createHost, loadPlugin, type PluginHost, type World } from "../../engine/host.ts";
import { RULES } from "../../engine/rules.ts";
import type { Side, Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";
import { allPlugins } from "../index.ts";

const B = BALANCE.kaszhra;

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
  // The passive rolled at A's first turn start; tests begin from a clean board.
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

test("Kaszhra Q Leaf Reap: 88 on the enemy opposite, 150 when it is Isolated (Valbrand 36 armor)", () => {
  const { world, ua, ub } = duel("kaszhra", "valbrand");
  let before = ub.hp;
  resolveSkill(world, ua, "kaszhra.q", "own", [ub]);
  // 40 + 0.6 × 80 = 88 → 88 × 100 / 136 = 64.7 → 65.
  assert.equal(before - ub.hp, 65);
  ub.statuses.push({ id: "isolated", turns: 1 });
  before = ub.hp;
  resolveSkill(world, ua, "kaszhra.q", "own", [ub]);
  // 88 + 30 + 0.4 × 80 = 150 → 150 × 100 / 136 = 110.3 → 110.
  assert.equal(before - ub.hp, 110);
});

test("Kaszhra E Pounce: Isolates then cuts 160, once per turn", () => {
  const { world, ua, ub } = duel("kaszhra", "valbrand");
  const before = ub.hp;
  playSkill(world, "A", giveSkill(world, "A", "kaszhra.e", "kaszhra"), ua.uid, [ub.uid]);
  pass(world, "B");
  pass(world, "A");
  // 80 + 1.0 × 80 = 160 → 160 × 100 / 136 = 117.6 → 118.
  assert.equal(before - ub.hp, 118);
  assert.ok(hasStatus(ub, "isolated"));
  assert.equal(world.state.players.A.mana, RULES.mana.start - B.e0);
  assert.throws(() => playSkill(world, "A", giveSkill(world, "A", "kaszhra.e", "kaszhra"), ua.uid, [ub.uid]), /chưa dùng được/);
});

test("Kaszhra basic attack: 160 on a plain enemy, 191 on an Isolated one (before Valbrand's armor)", () => {
  const { world, ua, ub } = duel("kaszhra", "valbrand");
  let before = ub.hp;
  attack(world, "A", ua.uid, ub.uid, giveAttack(world, "A"));
  pass(world, "B");
  pass(world, "A");
  assert.equal(before - ub.hp, 118, "200% × 80 = 160 → 117.6 → 118");
  ub.statuses.push({ id: "isolated", turns: 1 });
  before = ub.hp;
  attack(world, "A", ua.uid, ub.uid, giveAttack(world, "A"));
  pass(world, "B");
  pass(world, "A");
  assert.equal(before - ub.hp, 140, "160 + 15 + 0.2 × 80 = 191 → 140.4 → 140");
});

test("Kaszhra R Leaf Veil: dodges the link aimed at her, Stealth, Isolates the enemy opposite, free Leaf Reap, R back near the top", () => {
  const { world, ua, ub } = duel("kaszhra", "valbrand");
  endTurn(world, "A");
  const rCid = giveSkill(world, "A", "kaszhra.r", "kaszhra");
  assert.equal(world.state.turn, "B");
  playSkill(world, "B", giveSkill(world, "B", "valbrand.q", "valbrand"), ub.uid, []);
  const before = { hp: ua.hp, mana: world.state.players.A.mana };
  playSkill(world, "A", rCid, ua.uid, []);
  pass(world, "B");
  pass(world, "A");
  assert.equal(ua.hp, before.hp, "Silencing Strike was dodged");
  assert.ok(!hasStatus(ua, "silence"));
  assert.equal(world.state.players.A.mana, before.mana - B.r0);
  assert.ok(hasStatus(ua, "stealth"));
  assert.ok(hasStatus(ub, "isolated"));
  assert.deepEqual(pickTargets(world, ub, { kind: "oneEnemy" }, [ua]), [], "Stealth: no single target");
  const temp = world.state.players.A.hand.find((c) => c.kind === "skill" && c.temp);
  assert.ok(temp && temp.kind === "skill" && temp.skillId === "kaszhra.q" && temp.discount === B.q0 - B.r3);
  const { grave, deck } = world.state.players.A;
  assert.ok(!grave.some((c) => c.cid === rCid), "the R card skips the graveyard");
  const spot = deck.findIndex((c) => c.cid === rCid);
  assert.ok(spot >= 0 && spot < B.r4, `R card in the top ${B.r4} (at ${spot})`);
  // The temporary card lives through her next turn; Stealth ends when she deals damage.
  endTurn(world, "B");
  assert.ok(world.state.players.A.hand.some((c) => c.cid === temp.cid));
  resolveSkill(world, ua, "kaszhra.q", "own", [ub]);
  assert.ok(!hasStatus(ua, "stealth"));
});

test("Isolated Prey: a stealthed enemy opposite is revealed and surely Isolated at the start of Kaszhra's turn", () => {
  const { world, ua, ub } = duel("kaszhra", "valbrand");
  ub.statuses.push({ id: "stealth", turns: 1 });
  emit(world, { type: "turnStart", side: ua.side });
  assert.ok(!hasStatus(ub, "stealth"));
  assert.ok(hasStatus(ub, "isolated"));
});
