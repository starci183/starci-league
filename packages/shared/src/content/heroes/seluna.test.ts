import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveSkill } from "../../engine/cast.ts";
import { applyStatus, dealDamage, emit, healUnit, kill, shieldUnit, summonToken } from "../../engine/combat.ts";
import { attack, chooseSummon, createGame, pass, playSkill } from "../../engine/game.ts";
import { createHost, loadPlugin, type HeroDef, type World } from "../../engine/host.ts";
import type { Side, Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";
import { basePlugin } from "../base.ts";
import { borvik, iceFortress, iceShield } from "./borvik.ts";
import { isolated } from "./kaszhra.ts";
import { seluna as selunaHero } from "./seluna.ts";

// Stable targets keep Seluna's rules independent of concurrent balance changes to other heroes.
const dummy: HeroDef = {
  id: "seluna-test", name: "Test", role: "mage", damageType: "magic",
  stats: { maxHp: 420, ad: 140, ap: 0, armor: 0, mr: 0 },
  skills: {
    Q: { id: "seluna-test.q", slot: "Q", name: "Hit", speed: "normal", cost: 0,
      target: { kind: "oneEnemy" }, resolve: (ctx) => { for (const u of ctx.targets) ctx.deal(u, 140, "true"); } },
    E: { id: "seluna-test.e", slot: "E", name: "Area", speed: "normal", cost: 0,
      target: { kind: "allEnemies" }, resolve: (ctx) => { for (const u of ctx.targets) ctx.deal(u, 140, "true"); } },
    R: { id: "seluna-test.r", slot: "R", name: "Lethal", speed: "normal", cost: 0,
      target: { kind: "oneEnemy" }, resolve: (ctx) => { for (const u of ctx.targets) for (let i = 0; i < 3; i++) ctx.deal(u, 200, "physical"); } },
  },
};

const setup = (): { world: World; seluna: Unit; enemy: Unit; ally: Unit } => {
  const host = createHost();
  loadPlugin(host, basePlugin);
  loadPlugin(host, { id: "seluna-tests", heroes: [selunaHero, dummy, borvik], statuses: [isolated, iceShield, iceFortress] });
  const world = createGame(host, { seed: 7, rosters: { A: ["seluna"], B: [dummy.id] } });
  chooseSummon(world, "A", { heroId: "seluna", lane: 2 });
  chooseSummon(world, "B", { heroId: dummy.id, lane: 2 });
  const seluna = world.state.units.find((u) => u.heroId === "seluna");
  const enemy = world.state.units.find((u) => u.side === "B");
  assert.ok(seluna && enemy);
  const ally = addUnit(world, "A", dummy.id, 1);
  world.state.players.A.mana = 200;
  world.state.players.B.mana = 200;
  return { world, seluna, enemy, ally };
};

const addUnit = (world: World, side: Side, heroId: string, lane: 0 | 1 | 2 | 3 | 4): Unit => {
  const hero = world.host.heroes.get(heroId);
  assert.ok(hero);
  const unit: Unit = {
    uid: `t-${world.state.nextId++}`, heroId, side, lane, role: hero.role, damageType: hero.damageType,
    base: { ...hero.stats }, hp: hero.stats.maxHp, shield: 0, statuses: [], stacks: {}, respawnRound: null, cardlessUsed: false,
  };
  world.state.units.push(unit);
  return unit;
};

const giveSkill = (world: World, caster: Unit, skillId: string): string => {
  const cid = `test-${world.state.nextId++}`;
  world.state.players[caster.side].hand.push({ cid, kind: "skill", skillId, heroId: caster.heroId });
  return cid;
};

const settle = (world: World): void => {
  const first = world.state.priority;
  assert.ok(first);
  pass(world, first);
  const second = world.state.priority;
  assert.ok(second);
  pass(world, second);
};

const eCost = (world: World, caster: Unit, target: Unit): number | null => {
  const cost = world.host.skills.get("seluna.e")?.cost;
  assert.equal(typeof cost, "function");
  if (typeof cost !== "function") throw new Error("E needs a rescue condition");
  return cost(world, caster, [target]);
};

test("Damage and healing never build a resource or amplify other heal sources", () => {
  const { world, seluna, ally, enemy } = setup();
  for (let i = 0; i < 20; i++) {
    dealDamage(world, enemy, ally, 100, "true", null);
    assert.equal(healUnit(world, ally, ally, 100), 100);
  }
  assert.deepEqual(seluna.stacks, {});
  ally.hp = 100;
  assert.equal(healUnit(world, null, ally, 100), 100);
  assert.equal(shieldUnit(world, seluna, ally, 100), 100);
  applyStatus(world, ally, "grievous", 2, enemy.uid);
  assert.equal(healUnit(world, ally, ally, 100), 50);
});

test("Standby heals a flat amount on its own side, selecting lowest current HP including self", () => {
  const { world, seluna, ally } = setup();
  seluna.hp = 90;
  ally.hp = 100;
  emit(world, { type: "turnStart", side: "A" });
  emit(world, { type: "standby", side: "B" });
  assert.equal(seluna.hp, 90);
  emit(world, { type: "standby", side: "A" });
  assert.equal(seluna.hp, 105);
  assert.equal(ally.hp, 100);
  emit(world, { type: "standby", side: "A" });
  assert.equal(ally.hp, 115);
  assert.deepEqual(seluna.stacks, {});
});

test("Standby excludes tokens, dead and isolated allies; grievous reduces the flat heal", () => {
  const { world, seluna, ally, enemy } = setup();
  const dead = addUnit(world, "A", dummy.id, 0);
  kill(world, dead, enemy);
  const token = summonToken(world, seluna, { kind: "test-token", maxHp: 100 });
  token.hp = 1;
  ally.hp = 1;
  applyStatus(world, ally, "isolated", 2, enemy.uid);
  seluna.hp = 100;
  applyStatus(world, seluna, "isolated", 2, enemy.uid);
  applyStatus(world, seluna, "grievous", 2, enemy.uid);
  emit(world, { type: "standby", side: "A" });
  assert.equal(seluna.hp, 108);
  assert.equal(ally.hp, 1);
  assert.equal(token.hp, 1);
  assert.equal(dead.hp, 0);
  kill(world, seluna, enemy);
  emit(world, { type: "standby", side: "A" });
  assert.equal(ally.hp, 1);
});

test("Q and E are equally strong immediately, across HP and borrowed power", () => {
  for (const hp of [1, 84, 126, 210, 419, 420]) {
    for (const amp of [0.7, 1, 1.2]) {
      const outcomes = ["seluna.q", "seluna.e"].map((skill) => {
        const { world, seluna, ally, enemy } = setup();
        ally.hp = hp;
        resolveSkill(world, seluna, skill, "own", [ally], [], amp);
        assert.equal(ally.hp, Math.min(420, hp + Math.round((60 + 0.35 * (420 - hp)) * amp)));
        assert.equal(seluna.hp, seluna.base.maxHp, "no HP payment");
        assert.equal(enemy.hp, enemy.base.maxHp, "no skill damage");
        assert.equal(ally.shield, 0, "no shields");
        assert.deepEqual(seluna.stacks, {});
        return ally.hp;
      });
      assert.equal(outcomes[0], outcomes[1]);
    }
  }
  assert.equal(BALANCE.seluna.q0, BALANCE.seluna.e0);
});

test("Late arrival and repeated casts need no earlier damage or healing history", () => {
  const { world, seluna, ally, enemy } = setup();
  world.state.round = 20;
  for (let i = 0; i < 10; i++) {
    ally.hp = 100;
    resolveSkill(world, seluna, "seluna.q", "own", [ally]);
    assert.equal(ally.hp, 272);
    dealDamage(world, enemy, ally, 100, "true", null);
  }
  assert.deepEqual(seluna.stacks, {});
});

test("Q reads missing HP at resolution", () => {
  const { world, seluna, ally } = setup();
  ally.hp = 210;
  playSkill(world, "A", giveSkill(world, seluna, "seluna.q"), seluna.uid, [ally.uid]);
  ally.hp = 100;
  settle(world);
  assert.equal(ally.hp, 272);
});

test("E permits an ally or self below 30%, refuses exactly 30%, enemies, tokens and isolated allies", () => {
  const { world, seluna, enemy, ally } = setup();
  ally.hp = 126;
  assert.equal(eCost(world, seluna, ally), null);
  ally.hp = 125;
  assert.equal(eCost(world, seluna, ally), 25);
  seluna.hp = 100;
  assert.equal(eCost(world, seluna, seluna), 25);
  enemy.hp = 1;
  assert.equal(eCost(world, seluna, enemy), null);
  const token = summonToken(world, seluna, { kind: "test-token", maxHp: 100 });
  token.hp = 1;
  assert.equal(eCost(world, seluna, token), null);
  applyStatus(world, ally, "isolated", 2, enemy.uid);
  assert.equal(eCost(world, seluna, ally), null);
  applyStatus(world, seluna, "isolated", 2, enemy.uid);
  assert.equal(eCost(world, seluna, seluna), 25);
});

test("E is Quick on the chain and heals before the answered hit without self damage", () => {
  const { world, seluna, enemy, ally } = setup();
  world.state.turn = "B";
  ally.hp = 100;
  playSkill(world, "B", giveSkill(world, enemy, "seluna-test.q"), enemy.uid, [ally.uid]);
  playSkill(world, "A", giveSkill(world, seluna, "seluna.e"), seluna.uid, [ally.uid]);
  settle(world);
  assert.equal(ally.hp, 132, "100 + 172 heal - 140 hit");
  assert.equal(seluna.hp, 375);
  assert.deepEqual(seluna.stacks, {});
});

test("E forecasts a pending hit below 30% without mutating the live state or RNG", () => {
  const { world, seluna, enemy, ally } = setup();
  world.state.turn = "B";
  ally.hp = 210;
  playSkill(world, "B", giveSkill(world, enemy, "seluna-test.q"), enemy.uid, [ally.uid]);
  const before = structuredClone(world.state);
  assert.equal(eCost(world, seluna, ally), 25);
  assert.equal(eCost(world, seluna, ally), 25);
  assert.deepEqual(world.state, before);
  playSkill(world, "A", giveSkill(world, seluna, "seluna.e"), seluna.uid, [ally.uid]);
  settle(world);
  assert.equal(ally.hp, 204, "210 + 134 healing - 140 damage");
});

test("E prediction respects shields, exact threshold, negation and disabled attackers", () => {
  for (const reason of ["shield", "threshold", "negate", "silence", "dead"]) {
    const { world, seluna, enemy, ally } = setup();
    world.state.turn = "B";
    ally.hp = reason === "threshold" ? 266 : 210;
    playSkill(world, "B", giveSkill(world, enemy, "seluna-test.q"), enemy.uid, [ally.uid]);
    const link = world.state.chain[0];
    assert.ok(link);
    if (reason === "shield") ally.shield = 100;
    if (reason === "negate") link.mod = { negate: true, damageScale: 1, reflect: 0, byUid: seluna.uid, bySkillId: "test" };
    if (reason === "silence") applyStatus(world, enemy, "silence", 1, seluna.uid);
    if (reason === "dead") kill(world, enemy, seluna);
    const before = structuredClone(world.state);
    assert.equal(eCost(world, seluna, ally), null, reason);
    assert.deepEqual(world.state, before);
  }
});

test("E forecasts area hits and tank sharing, and follows redirects to their actual recipient", () => {
  const { world, seluna, enemy, ally } = setup();
  world.state.turn = "B";
  ally.hp = 250;
  playSkill(world, "B", giveSkill(world, enemy, "seluna-test.e"), enemy.uid, []);
  assert.equal(eCost(world, seluna, ally), 25);
  const tank = addUnit(world, "A", "borvik", 0);
  assert.equal(eCost(world, seluna, ally), null, "the guard carries enough to prevent crossing 30%");
  kill(world, tank, enemy);
  const link = world.state.chain[0];
  assert.ok(link);
  link.mod = { redirect: true, redirectUid: seluna.uid, damageScale: 1, reflect: 0, byUid: seluna.uid, bySkillId: "test" };
  seluna.hp = 200;
  assert.equal(eCost(world, seluna, ally), null);
  assert.equal(eCost(world, seluna, seluna), 25);
});

test("E uses armor and matching typed shields across all hits, including lethal damage", () => {
  const { world, seluna, enemy, ally } = setup();
  world.state.turn = "B";
  ally.hp = 420;
  ally.base.armor = 300;
  playSkill(world, "B", giveSkill(world, enemy, "seluna-test.r"), enemy.uid, [ally.uid]);
  assert.equal(eCost(world, seluna, ally), null, "three mitigated hits leave 270 HP");
  ally.base.armor = 0;
  ally.shieldPhysical = 400;
  assert.equal(eCost(world, seluna, ally), null, "typed shield leaves 220 HP");
  ally.shieldPhysical = 0;
  assert.equal(eCost(world, seluna, ally), 25, "lethal third hit remains a rescue opportunity");
});

test("Negated, dead-target and newly isolated casts do not heal", () => {
  for (const reason of ["negate", "dead", "isolated"]) {
    const { world, seluna, ally, enemy } = setup();
    ally.hp = 100;
    playSkill(world, "A", giveSkill(world, seluna, "seluna.q"), seluna.uid, [ally.uid]);
    const link = world.state.chain[0];
    assert.ok(link);
    if (reason === "negate") link.mod = { negate: true, damageScale: 1, reflect: 0, byUid: enemy.uid, bySkillId: "test" };
    if (reason === "dead") kill(world, ally, enemy);
    if (reason === "isolated") applyStatus(world, ally, "isolated", 2, enemy.uid);
    settle(world);
    assert.equal(ally.hp, reason === "dead" ? 0 : 100);
    assert.deepEqual(seluna.stacks, {});
  }
});

test("Borrowed heals have full base strength without any native Seluna on the caster's side", () => {
  for (const origin of ["copied", "stolen", "recycled"] as const) {
    const { world, ally, enemy } = setup();
    ally.hp = 100;
    resolveSkill(world, ally, "seluna.q", origin, [ally]);
    assert.equal(ally.hp, 272);
    enemy.hp = 100;
    resolveSkill(world, enemy, "seluna.e", origin, [enemy]);
    assert.equal(enemy.hp, 272);
  }
});

test("R heals each eligible hero independently, excluding tokens, dead and isolated allies", () => {
  const { world, seluna, ally, enemy } = setup();
  const dead = addUnit(world, "A", dummy.id, 0);
  const isolated = addUnit(world, "A", dummy.id, 3);
  kill(world, dead, enemy);
  applyStatus(world, isolated, "isolated", 2, enemy.uid);
  isolated.hp = 100;
  const token = summonToken(world, seluna, { kind: "test-token", maxHp: 100 });
  token.hp = 50;
  seluna.hp = 100;
  ally.hp = 100;
  resolveSkill(world, seluna, "seluna.r", "own", []);
  assert.equal(seluna.hp, 266);
  assert.equal(ally.hp, 282);
  assert.equal(isolated.hp, 100);
  assert.equal(dead.hp, 0);
  assert.equal(token.hp, 50);
  assert.deepEqual(seluna.stacks, {});
});

test("Allied basic attacks gain no bonus damage from Seluna", () => {
  const { world, enemy, ally } = setup();
  enemy.lane = 1;
  enemy.hp = 300;
  const cid = `attack-${world.state.nextId++}`;
  world.state.players.A.hand.push({ cid, kind: "attack" });
  attack(world, "A", ally.uid, enemy.uid, cid);
  settle(world);
  assert.equal(enemy.hp, 160);
});

test("Copied R heals the caster's side and scales once", () => {
  const { world, seluna, enemy } = setup();
  seluna.hp = 100;
  enemy.hp = 100;
  resolveSkill(world, enemy, "seluna.r", "copied", [], [], 1.2);
  assert.equal(enemy.hp, 318);
  assert.equal(seluna.hp, 100);
});

test("Tank pull does not retarget an allied heal; blocked or dead casters cannot heal", () => {
  for (const reason of ["pull", "silence", "dead"]) {
    const { world, seluna, ally, enemy } = setup();
    const tank = addUnit(world, "A", "borvik", 0);
    tank.hp = 100;
    ally.hp = 100;
    playSkill(world, "A", giveSkill(world, seluna, "seluna.q"), seluna.uid, [ally.uid]);
    assert.deepEqual(world.state.chain[0]?.targetUids, [ally.uid]);
    assert.equal(tank.pullUsed ?? false, false);
    if (reason === "silence") applyStatus(world, seluna, "silence", 1, enemy.uid);
    if (reason === "dead") kill(world, seluna, enemy);
    settle(world);
    assert.equal(ally.hp, reason === "pull" ? 272 : 100);
  }
});
