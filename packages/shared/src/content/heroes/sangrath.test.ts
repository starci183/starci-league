import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveSkill } from "../../engine/cast.ts";
import { dealDamage, hasStatus, isAlive } from "../../engine/combat.ts";
import { attack, chooseSummon, createGame, pass, playSkill } from "../../engine/game.ts";
import { createHost, loadPlugin, type PluginHost, type World } from "../../engine/host.ts";
import type { Side, Unit } from "../../engine/types.ts";
import { allPlugins } from "../index.ts";
import { DEMON, DEMON_AD, payHp } from "./sangrath.ts";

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

const giveAttack = (world: World, side: Side): string => {
  const cid = `atk-${world.state.nextId++}`;
  world.state.players[side].hand.push({ cid, kind: "attack" });
  return cid;
};

test("Sangrath Q Crimson Cleave: pays 84 HP, cuts 135 through Valbrand's 36 armor, drains 28% back", () => {
  const { world, ua, ub } = duel("sangrath", "valbrand");
  resolveSkill(world, ua, "sangrath.q", "own", [ub]);
  // Pays 20% of 420 = 84 → 336 HP, 20% missing: AD 74 + 14.8. 20 + 0.9 × 88.8 + 1.0 × 84 = 183.92 → × 100 / 136 = 135.
  assert.equal(ub.base.maxHp - ub.hp, 135);
  // Drain 10% + 90% × 0.2 = 28% of 135 = 37.8 → 38: 336 + 38.
  assert.equal(ua.hp, 374);
});

test("Sangrath basic attack: pays 10% HP, hits with the AD that gives, drains by missing HP; never pays below 1 HP", () => {
  const { world, ua, ub } = duel("sangrath", "valbrand");
  attack(world, "A", ua.uid, ub.uid, giveAttack(world, "A"));
  pass(world, "B");
  pass(world, "A");
  // Pays 42 → 378 (10% missing): 74 × 1.1 = 81.4 → × 100 / 136 = 59.9 → 60; drains 19% of 60 = 11.4 → 11.
  assert.equal(ub.base.maxHp - ub.hp, 60);
  assert.equal(ua.hp, 389);
  ua.hp = 1;
  assert.equal(payHp(ua, 0.5), 0);
  assert.equal(ua.hp, 1);
  assert.throws(() => playSkill(world, "A", giveSkill(world, "A", "sangrath.q", "sangrath"), ua.uid), /chưa dùng được/);
});

test("Sangrath E Blood Guard: Quick when attacked, strikes the attacker for 149 and shields half of it", () => {
  const { world, ua, ub } = duel("valbrand", "sangrath");
  attack(world, "A", ua.uid, ub.uid, giveAttack(world, "A"));
  const mana = world.state.players.B.mana;
  playSkill(world, "B", giveSkill(world, "B", "sangrath.e", "sangrath"), ub.uid);
  pass(world, "A");
  pass(world, "B");
  // Pays 84 → 336: 30 + 1.0 × 88.8 + 1.0 × 84 = 202.8 → × 100 / 136 = 149; shield 74.5 → 75.
  assert.equal(ua.base.maxHp - ua.hp, 149);
  // Valbrand's attack then lands on the shield: 75 × 100 / 130 = 57.7 → 58, shield 75 → 17, HP untouched.
  assert.equal(ub.hp, 336);
  assert.equal(ub.shield, 17);
  assert.equal(world.state.players.B.mana, mana);
});

test("Sangrath R Demon Rebirth: pays half HP, +55.5 AD on his attacks, escapes the first death with 30% HP and no life lost", () => {
  const { world, ua, ub } = duel("sangrath", "valbrand");
  resolveSkill(world, ua, "sangrath.r", "own", []);
  // Pays 210 → 210 HP (AD 74 + 37): demon AD 50% × 111 = 55.5.
  assert.equal(ua.hp, 210);
  assert.equal(ua.stacks[DEMON_AD], 55.5);
  assert.ok(hasStatus(ua, DEMON));
  assert.throws(() => playSkill(world, "A", giveSkill(world, "A", "sangrath.r", "sangrath"), ua.uid), /chưa dùng được/);
  attack(world, "A", ua.uid, ub.uid, giveAttack(world, "A"));
  pass(world, "B");
  pass(world, "A");
  // Pays 21 → 189 (55% missing): 74 + 40.7 + 55.5 = 170.2 → × 100 / 136 = 125; drains 59.5% of 125 = 74.4 → 74.
  assert.equal(ub.base.maxHp - ub.hp, 125);
  assert.equal(ua.hp, 263);
  dealDamage(world, ub, ua, 1000, "true", "test");
  assert.ok(isAlive(ua));
  assert.equal(ua.hp, 126);
  assert.ok(!hasStatus(ua, DEMON));
  assert.equal(world.state.players.A.livesLost, 0);
  dealDamage(world, ub, ua, 1000, "true", "test");
  assert.ok(!isAlive(ua));
  assert.equal(world.state.players.A.livesLost, 1);
});

test("Mirri copying Demon Rebirth pays her own HP, reads her adaptive power and is saved herself", () => {
  const { world, ua, ub } = duel("mirri", "sangrath");
  resolveSkill(world, ua, "sangrath.r", "copied", []);
  // Mirri pays 50% of 340; demon AD 50% × max(62, 0) = 31 (no Blood Price: that passive is Sangrath's).
  assert.equal(ua.hp, 170);
  assert.equal(ua.stacks[DEMON_AD], 31);
  assert.equal(ub.hp, 420);
  dealDamage(world, ub, ua, 1000, "true", "test");
  assert.ok(isAlive(ua));
  assert.equal(ua.hp, 102);
  assert.equal(world.state.players.A.livesLost, 0);
});
