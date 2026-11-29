import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveSkill } from "../../engine/cast.ts";
import { kill } from "../../engine/combat.ts";
import { attack, chooseSummon, createGame, endTurn, pass } from "../../engine/game.ts";
import { createHost, loadPlugin, type PluginHost, type World } from "../../engine/host.ts";
import type { Side, Unit } from "../../engine/types.ts";
import { allPlugins } from "../index.ts";
import { HUNGER, TORRENT } from "./krillmaw.ts";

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

const giveAttack = (world: World, side: Side): string => {
  const cid = `atk-${world.state.nextId++}`;
  world.state.players[side].hand.push({ cid, kind: "attack" });
  return cid;
};

const basicAttack = (world: World, attacker: Unit, target: Unit): void => {
  attack(world, attacker.side, attacker.uid, target.uid, giveAttack(world, attacker.side));
  pass(world, target.side);
  pass(world, attacker.side);
};

test("Krillmaw Hunger: +1 at his turn start, +1 per other death, crit multiplies it, and death keeps it plus 3", () => {
  const { world, ua, ub } = duel("krillmaw", "valbrand");
  assert.equal(ua.stacks[HUNGER], 1, "A's first turn started with Krillmaw on the board");
  kill(world, ub, ua);
  assert.equal(ua.stacks[HUNGER], 2, "another hero died: +1");
  ua.base.crit = 0.5; // × (1 + 2 × 0.5) = 2
  kill(world, ua, null);
  assert.equal(ua.stacks[HUNGER], 2 + 3 * 2, "no Hunger lost on death, and +3 × 2 for dying");
});

test("Krillmaw basic attack: each Hunger adds 0.5% of the target's max HP + 2 to the hit", () => {
  const { world, ua, ub } = duel("krillmaw", "valbrand");
  ua.stacks[HUNGER] = 10;
  const before = ub.hp;
  basicAttack(world, ua, ub);
  // 150% × 77 = 115.5, + 10 × (0.5% × 450 + 2) = 42.5 → 158 physical, Valbrand armor 36: 158 × 100 / 136 = 116.2 → 116.
  // Valbrand now has 491 max HP (Steadfast): + 10 × (0.5% × 491 + 2) → 118.
  assert.equal(before - ub.hp, 118);
});

test("Torrent Barrage: for 2 of his turns, attacks hit every enemy; others take 20% of the attack, all + 4% max HP", () => {
  const { world, ua, ub } = duel("krillmaw", "valbrand");
  const mordrek = addUnit(world, "B", "mordrek", 1);
  const pyrra = addUnit(world, "B", "pyrra", 3);
  ua.stacks[HUNGER] = 0;
  resolveSkill(world, ua, "krillmaw.e", "own", [ua]);
  const hp = [ub.hp, mordrek.hp, pyrra.hp];
  basicAttack(world, ua, ub);
  // Valbrand (chosen): 115.5 + 4% × 450 = 133.5, armor 36 → 98.2 → 98.
  // Mordrek: 20% × 115.5 + 4% × 450 = 41.1, armor 34 → 30.7 → 31. Pyrra: 23.1 + 4% × 340 = 36.7, armor 28 → 28.7 → 29
  // (e3 40% → 20% in the balance pass, docs/BALANCE.md).
  assert.deepEqual([hp[0]! - ub.hp, hp[1]! - mordrek.hp, hp[2]! - pyrra.hp], [99, 31, 29]); // Valbrand max HP 491 (Steadfast)
  endTurn(world, "A");
  assert.equal(ua.statuses.find((s) => s.id === TORRENT)?.turns, 1, "the cast turn was the first of 2");
});

test("Corroding Bubble shreds armor; Depth Charge grows with Hunger, feeds on a kill, and a copy reads no Hunger", () => {
  const { world, ua, ub } = duel("krillmaw", "valbrand");
  const before = ub.hp;
  resolveSkill(world, ua, "krillmaw.q", "own", [ub]);
  // 70 + 0.6 × 77 = 116.2, armor 36 → 85.4 → 85 (q1 40 → 70 in the balance pass, docs/BALANCE.md).
  assert.equal(before - ub.hp, 85);
  assert.equal(ub.statuses.find((s) => s.id === "shred")?.turns, 2);
  ub.statuses = [];
  ub.hp = ub.base.maxHp;
  ua.stacks[HUNGER] = 10;
  resolveSkill(world, ua, "krillmaw.r", "own", [ub]);
  // 175 + 0.8 × 77 + (10% + 10 × 0.5%) × 491 (Valbrand with Steadfast) = 310.25, armor 36 → 228.1 → 228
  // (r1 80 → 175 in the balance pass, docs/BALANCE.md).
  assert.equal(ub.base.maxHp - ub.hp, 228);
  ub.hp = 1;
  resolveSkill(world, ua, "krillmaw.r", "own", [ub]);
  assert.equal(ua.stacks[HUNGER], 10 + 3 + 1, "the kill: +3 from Depth Charge and +1 from the passive");

  const { world: w2, ua: mirri, ub: target } = duel("mirri", "valbrand");
  resolveSkill(w2, mirri, "krillmaw.r", "copied", [target]);
  // Mirri: 175 + 0.8 × max(62, 0) + 10% × 491 (Valbrand with Steadfast) = 273.7 magic, MR 30 → 210.5 → 211; no Hunger gained.
  assert.equal(target.base.maxHp - target.hp, 211);
  assert.equal(mirri.stacks[HUNGER], undefined);
});
