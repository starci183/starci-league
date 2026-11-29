import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveSkill } from "../../engine/cast.ts";
import { attack, chooseSummon, createGame, pass, playSkill } from "../../engine/game.ts";
import { createHost, loadPlugin, type PluginHost, type World } from "../../engine/host.ts";
import type { Side, Unit } from "../../engine/types.ts";
import { allPlugins } from "../index.ts";
import { DAWNGUARD, armorOf } from "./solenne.ts";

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

const giveAttack = (world: World, side: Side): string => {
  const cid = `atk-${world.state.nextId++}`;
  world.state.players[side].hand.push({ cid, kind: "attack" });
  return cid;
};

const stunTurns = (unit: Unit): number | undefined => unit.statuses.find((s) => s.id === "stun")?.turns;

test("Dawnplate and Sunrise Bash: armor 35 × 1.25, Q hits the enemy opposite on armor and stuns it 1.175 turns", () => {
  const { world, ua: solenne, ub: valbrand } = duel("solenne", "valbrand");
  assert.equal(solenne.base.armor, 43.75);
  resolveSkill(world, solenne, "solenne.q", "own", []);
  // 20 + 0.8 × 43.75 = 55 physical, Valbrand armor 36: 55 × 100 / 136 = 40.4 → 40.
  assert.equal(valbrand.base.maxHp - valbrand.hp, 40);
  const turns = stunTurns(valbrand);
  assert.ok(turns === 1 || turns === 2, `stun 1 + 0.175 chance of a 2nd turn, got ${turns}`);
});

test("Dawn Riposte answers a basic attack: the attacker is hit and stunned, so the attack fizzles, and she gains armor", () => {
  const { world, ua: valbrand, ub: solenne } = duel("valbrand", "solenne");
  attack(world, "A", valbrand.uid, solenne.uid, giveAttack(world, "A"));
  playSkill(world, "B", giveSkill(world, "B", "solenne.e", "solenne"), solenne.uid);
  pass(world, "A");
  pass(world, "B");
  // 35 + 0.6 × 43.75 = 61.25 magic, Valbrand MR 30: 47.1 → 47.
  assert.equal(valbrand.base.maxHp - valbrand.hp, 47);
  assert.ok((stunTurns(valbrand) ?? 0) >= 1);
  assert.equal(solenne.hp, solenne.base.maxHp, "the stunned attacker's link fizzled");
  // 10 + 0.4 × 43.75 = 27.5 armor for 2 turns.
  assert.equal(solenne.statuses.find((s) => s.id === DAWNGUARD)?.turns, 2);
  assert.equal(armorOf(solenne), 71.25);
});

test("Dawn Riposte answers a skill too: Valbrand's Silencing Strike fizzles; E is not playable when nobody targets her", () => {
  const { world, ua: valbrand, ub: solenne } = duel("valbrand", "solenne");
  assert.throws(() => playSkill(world, "B", giveSkill(world, "B", "solenne.e", "solenne"), solenne.uid));
  playSkill(world, "A", giveSkill(world, "A", "valbrand.q", "valbrand"), valbrand.uid, [solenne.uid]);
  playSkill(world, "B", giveSkill(world, "B", "solenne.e", "solenne"), solenne.uid);
  pass(world, "A");
  pass(world, "B");
  assert.equal(solenne.hp, solenne.base.maxHp);
  assert.ok(!solenne.statuses.some((s) => s.id === "silence"), "the silence never landed");
});

test("Dawnguard armor cuts physical hits and feeds Daybreak, which hits every enemy but stuns only the one opposite", () => {
  const { world, ua: valbrand, ub: solenne } = duel("valbrand", "solenne");
  const mordrek = addUnit(world, "A", "mordrek", 1);
  resolveSkill(world, solenne, "solenne.e", "own", []); // no answered link: only the armor
  attack(world, "A", valbrand.uid, solenne.uid, giveAttack(world, "A"));
  pass(world, "B");
  pass(world, "A");
  // 75 physical vs 71.25 armor: 75 × 100 / 171.25 = 43.8 → 44 (52 without Dawnguard).
  assert.equal(solenne.base.maxHp - solenne.hp, 44);
  resolveSkill(world, solenne, "solenne.r", "own", []);
  // 70 + 0.9 × 71.25 = 134.1 magic: Valbrand and Mordrek both MR 30 → 103.2 → 103.
  assert.equal(valbrand.base.maxHp - valbrand.hp, 103);
  assert.equal(mordrek.base.maxHp - mordrek.hp, 103);
  const turns = stunTurns(valbrand);
  assert.ok(turns === 2 || turns === 3, `opposite stunned 2 + 0.36 chance of a 3rd, got ${turns}`);
  assert.equal(stunTurns(mordrek), undefined, "the enemy not opposite is not stunned");
});

test("Mirri copying Daybreak reads her own armor and stuns the enemy opposite her", () => {
  const { world, ua: mirri, ub: valbrand } = duel("mirri", "valbrand");
  resolveSkill(world, mirri, "solenne.r", "copied", []);
  // 70 + 0.9 × 30 = 97, Mirri's magic vs MR 30 → 74.6 → 75.
  assert.equal(valbrand.base.maxHp - valbrand.hp, 75);
  assert.ok((stunTurns(valbrand) ?? 0) >= 2);
});
