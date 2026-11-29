import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveSkill } from "../../engine/cast.ts";
import { dealDamage, hasStatus, kill, mitigate, shieldUnit } from "../../engine/combat.ts";
import { attack, chooseSummon, createGame, endTurn, pass, playSkill } from "../../engine/game.ts";
import { createHost, loadPlugin, type PluginHost, type World } from "../../engine/host.ts";
import type { Side, Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";
import { allPlugins } from "../index.ts";
import { EYE, SHIELD_ACC, TAILWIND } from "./zephyra.ts";

const B = BALANCE.zephyra;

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

test("Zephyra Q: 40 + 25% of her side's total Shield as magic damage, and the Shields are not spent", () => {
  const { world, ua: zephyra, ub: mirri } = duel("zephyra", "mirri");
  const ally = addUnit(world, "A", "valbrand", 1);
  zephyra.shield = 120;
  ally.shield = 200;
  const before = mirri.hp;
  resolveSkill(world, zephyra, "zephyra.q", "own", [mirri]);
  // 40 + 0.25 × 320 = 120 magic into Mirri's 34 MR = 89.6 → 90.
  assert.equal(before - mirri.hp, Math.round(mitigate(mirri, B.q1 + B.q3 * 320, "magic")));
  assert.equal(before - mirri.hp, 90);
  assert.equal(zephyra.shield + ally.shield, 320, "Gale Burst reads the Shields, it does not spend them");
  const stun = mirri.statuses.find((s) => s.id === "stun");
  assert.ok(!stun || stun.turns === 1, "Stun 0,6 (X,Y): none or 1 turn");
});

test("Tailwind: 10 Tailwind make R's 60 Shields 96 each, and the 192 received make one more Tailwind", () => {
  const { world, ua: zephyra } = duel("zephyra", "mirri");
  const ally = addUnit(world, "A", "valbrand", 1);
  ally.hp = 300;
  zephyra.stacks[TAILWIND] = 10;
  resolveSkill(world, zephyra, "zephyra.r", "own", []);
  // 60 × (1 + 6% × 10) = 96 on each ally; heal 50% of 60 = 30.
  assert.equal(zephyra.shield, 96);
  assert.equal(ally.shield, 96);
  assert.equal(ally.hp, 330);
  assert.equal(zephyra.stacks[TAILWIND], 11, "192 received: one more Tailwind (p1 = 150)");
  assert.equal(zephyra.stacks[SHIELD_ACC], 42);
});

test("Zephyra E answers an attack on an ally: Shield 90 and Eye of the Storm (+30% of the Shield as AD and AP) until it breaks", () => {
  const { world, ua: mirri, ub: zephyra } = duel("mirri", "zephyra");
  const eye = giveSkill(world, "B", "zephyra.e", "zephyra");
  attack(world, "A", mirri.uid, zephyra.uid, giveAttack(world, "A"));
  playSkill(world, "B", eye, zephyra.uid, [zephyra.uid]);
  pass(world, "A");
  pass(world, "B");
  // Mirri's 62 magic into 29 MR = 48.1 → 48, all absorbed: Shield 90 − 48 = 42, Eye = round(0.3 × 42) = 13 (e1 70 → 90 in
  // the balance pass, docs/BALANCE.md).
  const hit = Math.round(mitigate(zephyra, BALANCE.mirri.stats.ad, "magic"));
  assert.equal(zephyra.hp, B.stats.maxHp);
  assert.equal(zephyra.shield, B.e1 - hit);
  assert.equal(zephyra.base.ad, B.stats.ad + Math.round(B.e3 * (B.e1 - hit)));
  assert.equal(zephyra.base.ap, Math.round(B.e3 * (B.e1 - hit)));
  assert.equal(zephyra.base.ap, 13);
  // The Shield breaks: the Eye ends and the stats come back.
  dealDamage(world, mirri, zephyra, 100, "true", null);
  assert.equal(hasStatus(zephyra, EYE), false);
  assert.equal(zephyra.base.ad, B.stats.ad);
  assert.equal(zephyra.base.ap, 0);
  endTurn(world, "A");
  const spare = giveSkill(world, "B", "zephyra.e", "zephyra");
  assert.throws(() => playSkill(world, "B", spare, zephyra.uid, [zephyra.uid]), /chưa dùng được/, "nothing aims at an ally");
});

test("Zephyra R is a team save: only while an enemy aims at an ally; Shield 60 and heal 30 on every ally", () => {
  const { world, ua: mirri, ub: zephyra } = duel("mirri", "zephyra");
  const ally = addUnit(world, "B", "valbrand", 1);
  ally.hp = 400;
  const embrace = giveSkill(world, "B", "zephyra.r", "zephyra");
  attack(world, "A", mirri.uid, zephyra.uid, giveAttack(world, "A"));
  playSkill(world, "B", embrace, zephyra.uid);
  pass(world, "A");
  pass(world, "B");
  assert.equal(ally.shield, B.r1);
  assert.equal(ally.hp, 400 + B.r1 * B.r3);
  assert.equal(zephyra.shield, B.r1 - Math.round(mitigate(zephyra, BALANCE.mirri.stats.ad, "magic")), "the attack hit the new Shield");
  endTurn(world, "A");
  const spare = giveSkill(world, "B", "zephyra.r", "zephyra");
  assert.throws(() => playSkill(world, "B", spare, zephyra.uid), /chưa dùng được/, "nothing aims at an ally");
});

test("Tailwind attack speed: with 25 Tailwind (+200%) a shielded ally's attack card makes 3 hits", () => {
  const { world, ua: zephyra, ub: mirri } = duel("zephyra", "mirri");
  zephyra.shield = 500;
  zephyra.stacks[TAILWIND] = 25;
  const before = mirri.hp;
  attack(world, "A", zephyra.uid, mirri.uid, giveAttack(world, "A"));
  pass(world, "B");
  pass(world, "A");
  // 100% base + 8% × 25 = 300%: 3 hits of 67 magic into 34 MR = 50.
  assert.equal(before - mirri.hp, 3 * Math.round(mitigate(mirri, B.stats.ad, "magic")));
  assert.equal(before - mirri.hp, 150);
});

test("Tailwind thickens and counts a Shield from any source on her side (no polling); an enemy's Shield is untouched", () => {
  const { world, ua: zephyra, ub: mirri } = duel("zephyra", "mirri");
  const ally = addUnit(world, "A", "valbrand", 1);
  zephyra.stacks[TAILWIND] = 5;
  // 100 from another giver × (1 + 6% × 5) = 130, counted right away.
  assert.equal(shieldUnit(world, ally, ally, 100), 130);
  assert.equal(zephyra.stacks[SHIELD_ACC], 130);
  shieldUnit(world, null, ally, 20 / 1.3);
  assert.equal(zephyra.stacks[TAILWIND], 6, "150 received: one more Tailwind");
  assert.equal(zephyra.stacks[SHIELD_ACC], 0);
  assert.equal(shieldUnit(world, mirri, mirri, 100), 100, "an enemy's Shield gets nothing");
  assert.equal(zephyra.stacks[SHIELD_ACC], 0);
});

test("Eye of the Storm cleans its bonus in onRemove: a carrier that dies with no Zephyra alive keeps no extra AD or AP", () => {
  const { world, ua: zephyra, ub: mirri } = duel("zephyra", "mirri");
  const ally = addUnit(world, "A", "valbrand", 1);
  resolveSkill(world, zephyra, "zephyra.e", "own", [ally]);
  assert.ok(hasStatus(ally, EYE));
  assert.ok(ally.base.ad > BALANCE.valbrand.stats.ad);
  kill(world, zephyra, mirri);
  kill(world, ally, mirri);
  assert.equal(ally.base.ad, BALANCE.valbrand.stats.ad);
  assert.equal(ally.base.ap, 0);
});
