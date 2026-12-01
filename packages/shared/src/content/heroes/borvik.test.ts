import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveSkill } from "../../engine/cast.ts";
import { dealDamage, hasStatus, kill } from "../../engine/combat.ts";
import { attack, chooseSummon, createGame, pass, playSkill } from "../../engine/game.ts";
import { createHost, loadPlugin, type PluginHost, type World } from "../../engine/host.ts";
import type { Side, Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";
import { allPlugins } from "../index.ts";
import { FROSTMARK, TWIN_ARMOR } from "./borvik.ts";

const B = BALANCE.borvik;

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

test("Borvik Q Glacier Toss: max-HP magic damage and a Frostmark; an ally's hit Stuns and consumes it, Borvik's own hit does not", () => {
  const { world, ua: borvik, ub: valbrand } = duel("borvik", "valbrand");
  const lirien = addUnit(world, "A", "lirien", 1);
  const before = valbrand.hp;
  resolveSkill(world, borvik, "borvik.q", "own", [valbrand]);
  // 65 + 10% × 500 = 115 magic through 30 MR = 88.5 → 88 (q1 60 → 65 in the balance pass, docs/BALANCE.md).
  assert.equal(before - valbrand.hp, 88);
  assert.deepEqual(valbrand.statuses.map((s) => [s.id, s.turns, s.sourceUid]), [[FROSTMARK, B.q3, borvik.uid]]);
  dealDamage(world, borvik, valbrand, 10, "true", null);
  assert.equal(hasStatus(valbrand, "stun"), false, "the placer's own hit keeps the mark");
  assert.equal(hasStatus(valbrand, FROSTMARK), true);
  dealDamage(world, lirien, valbrand, 10, "true", null);
  assert.equal(hasStatus(valbrand, FROSTMARK), false, "the mark is consumed");
  assert.deepEqual(valbrand.statuses.map((s) => [s.id, s.turns]), [["stun", B.p1]]);
  assert.equal(borvik.stacks[TWIN_ARMOR], B.p2);
  assert.equal(borvik.base.armor, 35 + B.p2 * B.p4);
});

test("Frostmark remembers its placer's side: a stolen Glacier Toss helps the thief's allies, and a Shell places no mark", () => {
  const { world, ua: borvik, ub: valbrand } = duel("borvik", "valbrand");
  const lirien = addUnit(world, "A", "lirien", 1);
  const pyrra = addUnit(world, "B", "pyrra", 1);
  resolveSkill(world, valbrand, "borvik.q", "stolen", [lirien]);
  assert.equal(lirien.statuses.find((s) => s.id === FROSTMARK)?.sourceUid, valbrand.uid);
  dealDamage(world, borvik, lirien, 5, "true", null);
  assert.equal(hasStatus(lirien, "stun"), false, "Borvik is not an ally of the thief");
  dealDamage(world, pyrra, lirien, 5, "true", null);
  assert.equal(hasStatus(lirien, "stun"), true, "the thief's ally Stuns the carrier");
  assert.equal(borvik.stacks[TWIN_ARMOR] ?? 0, 0);
  assert.equal(valbrand.stacks[TWIN_ARMOR] ?? 0, 0, "Twin Armor is Borvik's own");
  resolveSkill(world, borvik, "borvik.q", "recycled", [pyrra]);
  assert.equal(hasStatus(pyrra, FROSTMARK), false, "a recycled cast has no crowd control");
});

test("Borvik E Bulwark: the single-target link aimed at another ally moves onto Borvik at 60%, with Twin Armor and a shield first", () => {
  const { world, ua: mirri, ub: lirien } = duel("mirri", "lirien");
  const borvik = addUnit(world, "B", "borvik", 1);
  // His pull ("câu chiêu", owner 2026-12-02) is spent this turn, so Mirri's Q stays on Lirien for Bulwark to answer.
  borvik.pullUsed = true;
  playSkill(world, "A", giveSkill(world, "A", "mirri.q", "mirri"), mirri.uid, [lirien.uid]);
  const mana = world.state.players.B.mana;
  playSkill(world, "B", giveSkill(world, "B", "borvik.e", "borvik"), borvik.uid, [borvik.uid]);
  assert.equal(world.state.players.B.mana, mana - B.e0);
  pass(world, "A");
  pass(world, "B");
  assert.equal(lirien.hp, lirien.base.maxHp, "Lirien takes nothing");
  assert.equal(borvik.stacks[TWIN_ARMOR], B.e5);
  // Shield 40 + 6% × 500 + 50% × 38 armor = 89. Hex Palm 60 × 60% = 36 magic through 34 + 3 = 37 MR = 26.3 → 26
  // (Mirri q1 125 → 60 on 2026-11-30: her Q is a cheap card to fish for R).
  assert.equal(borvik.hp, borvik.base.maxHp);
  assert.equal(borvik.shield, 89 - 26);
});

test("Bulwark on a basic attack: Borvik takes it at 60% and the redirected attack also counts for Twin Armor", () => {
  const { world, ua: valbrand, ub: lirien } = duel("valbrand", "lirien");
  const borvik = addUnit(world, "B", "borvik", 1);
  attack(world, "A", valbrand.uid, lirien.uid, giveAttack(world, "A"));
  playSkill(world, "B", giveSkill(world, "B", "borvik.e", "borvik"), borvik.uid, [borvik.uid]);
  pass(world, "A");
  pass(world, "B");
  assert.equal(lirien.hp, lirien.base.maxHp);
  // 75 × 60% = 45 physical through 38 armor = 32.6 → 33, taken by the 89 shield.
  assert.equal(borvik.shield, 89 - 33);
  assert.equal(borvik.stacks[TWIN_ARMOR], B.e5 + B.p3);
});

test("Bulwark is not playable when the link aims at Borvik himself", () => {
  const { world, ua: valbrand, ub: borvik } = duel("valbrand", "borvik");
  addUnit(world, "B", "lirien", 1);
  playSkill(world, "A", giveSkill(world, "A", "valbrand.q", "valbrand"), valbrand.uid);
  assert.throws(() => playSkill(world, "B", giveSkill(world, "B", "borvik.e", "borvik"), borvik.uid, [borvik.uid]), /chưa dùng được/);
});

test("Twin Armor: each enemy basic attack on Borvik adds armor and MR, dying loses half", () => {
  const { world, ua: valbrand, ub: borvik } = duel("valbrand", "borvik");
  for (let i = 0; i < 3; i++) {
    attack(world, "A", valbrand.uid, borvik.uid, giveAttack(world, "A"));
    pass(world, "B");
    pass(world, "A");
  }
  assert.equal(borvik.stacks[TWIN_ARMOR], 3 * B.p3);
  assert.equal(borvik.base.armor, 35 + 3 * B.p4);
  assert.equal(borvik.base.mr, 34 + 3 * B.p4);
  kill(world, borvik, valbrand);
  assert.equal(borvik.stacks[TWIN_ARMOR], 2, "3 - floor(3 × 50%)");
  assert.equal(borvik.base.armor, 35 + 2 * B.p4);
});

test("Borvik R Avalanche: magic damage on every enemy, Stun 2 turns on the enemy opposite and 1 on the others", () => {
  const { world, ua: borvik, ub: valbrand } = duel("borvik", "valbrand");
  const pyrra = addUnit(world, "B", "pyrra", 1);
  const before = valbrand.hp;
  resolveSkill(world, borvik, "borvik.r", "own", []);
  // 50 + 8% × 500 = 90 magic through 30 MR = 69.2 → 69.
  assert.equal(before - valbrand.hp, 69);
  assert.equal(pyrra.base.maxHp - pyrra.hp, 69);
  assert.equal(valbrand.statuses.find((s) => s.id === "stun")?.turns, B.r3);
  assert.equal(pyrra.statuses.find((s) => s.id === "stun")?.turns, B.r4);
});
