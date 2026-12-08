import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveSkill } from "../../engine/cast.ts";
import { applyStatus, dealDamage, emit, hasStatus, isAlive, kill, shieldUnit, summonToken } from "../../engine/combat.ts";
import { attack, chooseSummon, createGame, pass, playSkill } from "../../engine/game.ts";
import { createHost, loadPlugin, type World } from "../../engine/host.ts";
import type { TargetSpec } from "../../engine/skill.ts";
import type { Side, Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";
import { allPlugins } from "../index.ts";
import { ICE_FORTRESS, ICE_SHIELD, TWIN_ARMOR } from "./borvik.ts";

const B = BALANCE.borvik;
const setup = (): { world: World; enemy: Unit; guard: Unit; ally: Unit; far: Unit } => {
  const host = createHost();
  for (const plugin of allPlugins) loadPlugin(host, plugin);
  const specs: Array<[string, TargetSpec]> = [
    ["single", { kind: "oneEnemy" }], ["opposite", { kind: "opposite" }],
    ["area", { kind: "upToEnemies", count: 3 }], ["all", { kind: "allEnemies" }],
    ["near", { kind: "oppositeAndAdjacent" }],
  ];
  loadPlugin(host, {
    id: "borvik-test",
    heroes: [{
      id: "probe", name: "Probe", role: "fighter", damageType: "physical",
      stats: { maxHp: 420, ad: 140, ap: 0, armor: 32, mr: 32 },
      skills: {
        Q: { id: "probe.q", slot: "Q", name: "Q", cost: 0, speed: "normal", target: { kind: "self" }, resolve: () => {} },
        E: { id: "probe.e", slot: "E", name: "E", cost: 0, speed: "quick", target: { kind: "self" }, resolve: () => {} },
        R: { id: "probe.r", slot: "R", name: "R", cost: 0, speed: "normal", target: { kind: "self" }, resolve: () => {} },
      },
    }],
    skills: specs.map(([id, target]) => ({
      id: `test.${id}`, slot: "Q", name: id, cost: 0, speed: "normal", target,
      resolve: (ctx) => { for (const unit of ctx.targets) ctx.deal(unit, 140, "true"); },
    })),
    statuses: [
      { id: "test.double", name: "Double", harmful: false, beforeHitDealt: (_w, _u, hit) => { hit.amount *= 2; } },
      { id: "test.cancel", name: "Cancel", harmful: false, beforeHitTaken: (_w, _u, hit) => { hit.cancelled = true; } },
    ],
    spells: [{ id: "test.spell", name: "Spell", speed: "normal", cost: 0, target: "oneEnemy", resolve: () => {} }],
  });
  const world = createGame(host, { seed: 7, rosters: { A: ["probe"], B: ["borvik"] } });
  chooseSummon(world, "A", { heroId: "probe", lane: 2 });
  chooseSummon(world, "B", { heroId: "borvik", lane: 2 });
  const enemy = world.state.units.find((u) => u.side === "A");
  const guard = world.state.units.find((u) => u.side === "B");
  assert.ok(enemy && guard);
  guard.lane = 0;
  world.state.openLanes = [0, 1, 2, 3, 4];
  const add = (side: Side, lane: Unit["lane"], heroId = "probe"): Unit => {
    const hero = host.heroes.get(heroId);
    assert.ok(hero);
    const unit: Unit = {
      uid: `test-${world.state.nextId++}`, heroId, side, lane, role: hero.role, damageType: hero.damageType,
      base: { ...hero.stats }, hp: hero.stats.maxHp, shield: 0, statuses: [], stacks: {}, respawnRound: null, cardlessUsed: false,
    };
    world.state.units.push(unit);
    return unit;
  };
  for (const lane of [0, 1, 3, 4] as const) add("A", lane);
  for (const lane of [1, 2, 3, 4] as const) add("B", lane);
  const ally = world.state.units.find((u) => u.side === "B" && u.lane === 2);
  const far = world.state.units.find((u) => u.side === "B" && u.lane === 4);
  assert.ok(ally && far);
  return { world, enemy, guard, ally, far };
};

const card = (world: World, side: Side, skillId: string, heroId = "borvik"): string => {
  const cid = `card-${world.state.nextId++}`;
  world.state.players[side].hand.push({ cid, kind: "skill", heroId, skillId });
  return cid;
};
const settle = (world: World): void => {
  assert.ok(world.state.priority);
  pass(world, world.state.priority);
  assert.ok(world.state.priority);
  pass(world, world.state.priority);
};
const incoming = (world: World, enemy: Unit, ally: Unit, id = "test.single"): void => {
  playSkill(world, enemy.side, card(world, enemy.side, id, "probe"), enemy.uid, [ally.uid]);
};
const bulwark = (world: World, guard: Unit): void => {
  playSkill(world, guard.side, card(world, guard.side, "borvik.e"), guard.uid, [guard.uid]);
};

test("Twin Armor counts every landed hit after mitigation, including shields; no cap, no team armor", () => {
  const { world, enemy, guard, ally } = setup();
  dealDamage(world, enemy, guard, 140, "physical", null);
  assert.equal(guard.hp, 396, "first hit uses the original 35 armor");
  assert.equal(guard.base.armor, 36.5);
  shieldUnit(world, guard, guard, 10000);
  for (let i = 0; i < 40; i++) dealDamage(world, enemy, guard, 1, "magic", "test.single");
  assert.equal(guard.stacks[TWIN_ARMOR], 41);
  assert.equal(guard.base.armor, 35 + 41 * 1.5);
  assert.equal(guard.base.mr, 34 + 41 * 1.5);
  assert.equal(ally.base.armor, 32);
  applyStatus(world, guard, "test.cancel", 1);
  dealDamage(world, enemy, guard, 100, "true", null);
  dealDamage(world, enemy, guard, 0, "true", null);
  assert.equal(guard.stacks[TWIN_ARMOR], 41, "cancelled and zero hits add nothing");
  kill(world, guard, enemy);
  assert.equal(guard.stacks[TWIN_ARMOR], 21, "existing half-stack loss on death remains");
  assert.equal(guard.base.mr, 34 + 21 * 1.5);
});

test("passive protects both adjacent lanes without casting, carries each share and gains Twin Armor", () => {
  const { world, enemy, guard, ally, far } = setup();
  // Swap occupied lanes so Borvik has a living ally on either side.
  ally.lane = guard.lane;
  guard.lane = 2;
  const neighbors = world.state.units.filter((u) => u.side === guard.side && [1, 3].includes(u.lane));
  assert.equal(neighbors.length, 2);
  const mana = world.state.players.B.mana;
  for (const target of neighbors) {
    dealDamage(world, enemy, target, 140, "physical", null);
    assert.equal(target.hp, 335, "112 damage is mitigated by the ally's 32 armor");
    assert.equal(target.base.armor, 32, "the passive carries damage, not team armor");
  }
  assert.equal(guard.hp, 458, "28 / 1.35 and 28 / 1.365 each round to 21 HP");
  assert.equal(guard.stacks[TWIN_ARMOR], 2);
  assert.equal(guard.base.armor, 38);
  assert.equal(guard.base.mr, 37);
  assert.equal(world.state.players.B.mana, mana);
  assert.deepEqual(guard.statuses, []);
  for (const target of [ally, far]) {
    dealDamage(world, enemy, target, 100, "true", null);
    assert.equal(target.hp, 320, "non-adjacent allies take the full hit");
  }
  assert.equal(guard.hp, 458);
  assert.equal(guard.stacks[TWIN_ARMOR], 2);
});

test("passive carries attacks, single-target skills, area skills and enemy spells, using Borvik's own resistance", () => {
  for (const id of [null, "test.single", "test.area", "test.spell"]) {
    const { world, enemy, guard } = setup();
    const adjacent = world.state.units.find((u) => u.side === guard.side && u.lane === 1);
    assert.ok(adjacent);
    dealDamage(world, id === "test.spell" ? null : enemy, adjacent, 100, "magic", id);
    assert.equal(adjacent.hp, 359, "80 / 1.32 rounds to 61 HP");
    assert.equal(guard.hp, 485, "20 / 1.34 rounds to 15 HP");
    assert.equal(guard.stacks[TWIN_ARMOR], 1);
  }
});

test("passive stops when Borvik is downed, including after a lethal carried hit", () => {
  const { world, enemy, guard } = setup();
  const adjacent = world.state.units.find((u) => u.side === guard.side && u.lane === 1);
  assert.ok(adjacent);
  guard.hp = 10;
  dealDamage(world, enemy, adjacent, 100, "true", null);
  assert.equal(adjacent.hp, 340);
  assert.equal(isAlive(guard), false);
  assert.equal(guard.stacks[TWIN_ARMOR], 1, "the lethal share still grants its hit's stack before death");
  dealDamage(world, enemy, adjacent, 100, "true", "test.single");
  assert.equal(adjacent.hp, 240);
  assert.equal(guard.hp, 0);
  assert.equal(guard.stacks[TWIN_ARMOR], 1);
});

test("passive ignores friendly damage, HP payments, cancelled hits and summon-slot targets", () => {
  const { world, enemy, guard } = setup();
  const adjacent = world.state.units.find((u) => u.side === guard.side && u.lane === 1);
  assert.ok(adjacent);
  dealDamage(world, adjacent, adjacent, 10, "true", null);
  dealDamage(world, null, adjacent, 10, "true", null);
  applyStatus(world, adjacent, "test.cancel", 1);
  dealDamage(world, enemy, adjacent, 100, "true", "test.single");
  const token = summonToken(world, guard, { kind: "test-token", maxHp: 100 });
  dealDamage(world, enemy, token, 10, "true", null);
  assert.equal(adjacent.hp, 400);
  assert.equal(token.hp, 90);
  assert.equal(guard.hp, 500);
  assert.equal(guard.stacks[TWIN_ARMOR] ?? 0, 0);
});

test("passive shares source bonuses once and counts fully shielded carried hits", () => {
  const { world, enemy, guard } = setup();
  const adjacent = world.state.units.find((u) => u.side === guard.side && u.lane === 1);
  assert.ok(adjacent);
  applyStatus(world, enemy, "test.double", 1);
  shieldUnit(world, guard, guard, 100);
  dealDamage(world, enemy, adjacent, 100, "true", null);
  assert.equal(adjacent.hp, 260);
  assert.equal(guard.hp, 500);
  assert.equal(guard.shield, 60, "the carried 40 is not doubled again");
  assert.equal(guard.stacks[TWIN_ARMOR], 1);
});

test("R replaces the adjacent passive share and applies only once despite passive and status hooks", () => {
  for (const slot of ["r"] as const) {
    const { world, enemy, guard } = setup();
    const adjacent = world.state.units.find((u) => u.side === guard.side && u.lane === 1);
    assert.ok(adjacent);
    resolveSkill(world, guard, `borvik.${slot}`, "own", []);
    dealDamage(world, enemy, adjacent, 100, "true", "test.area");
    assert.equal(adjacent.hp, 420);
    assert.equal(guard.hp, 450);
    assert.equal(guard.stacks[TWIN_ARMOR], 1);
    // Q does not override the passive on attacks; R expires back to the passive.
    if (slot === "r") emit(world, { type: "turnStart", side: guard.side });
    dealDamage(world, enemy, adjacent, 100, "true", null);
    assert.equal(guard.hp, 430);
    assert.equal(guard.stacks[TWIN_ARMOR], 2);
    emit(world, { type: "turnStart", side: guard.side });
    dealDamage(world, enemy, adjacent, 100, "true", "test.area");
    assert.equal(guard.hp, 410);
    assert.equal(guard.stacks[TWIN_ARMOR], 3);
  }
});

test("borrowed R takes priority over Borvik's adjacent passive regardless of hook order", () => {
  for (const slot of ["r"] as const) {
    const { world, enemy, guard, far } = setup();
    const adjacent = world.state.units.find((u) => u.side === guard.side && u.lane === 1);
    assert.ok(adjacent);
    resolveSkill(world, far, `borvik.${slot}`, "copied", []);
    dealDamage(world, enemy, adjacent, 100, "true", "test.area");
    assert.equal(adjacent.hp, 420);
    assert.equal(far.hp, 370);
    assert.equal(guard.hp, 500);
    assert.equal(guard.stacks[TWIN_ARMOR] ?? 0, 0);
  }
});

test("E redirects single-target and opposite links from distant allies, shields first, and grants only the hit's stack", () => {
  for (const id of ["test.single", "test.opposite"]) {
    const { world, enemy, guard, ally } = setup();
    incoming(world, enemy, ally, id);
    const mana = world.state.players.B.mana;
    bulwark(world, guard);
    assert.equal(world.state.players.B.mana, mana - 25);
    settle(world);
    assert.equal(ally.hp, 420);
    assert.equal(guard.hp, 500);
    assert.equal(guard.shield, 4);
    assert.equal(guard.stacks[TWIN_ARMOR], 1);
    assert.equal(guard.pullUsed, undefined, "E does not spend the tank pull");
  }
});

test("E redirects every strike of a basic attack, and each hit grants one stack", () => {
  const { world, enemy, guard, ally } = setup();
  enemy.base.attackSpeed = 2;
  const cid = `attack-${world.state.nextId++}`;
  world.state.players.A.hand.push({ cid, kind: "attack" });
  attack(world, "A", enemy.uid, ally.uid, cid);
  bulwark(world, guard);
  settle(world);
  assert.equal(ally.hp, 420);
  assert.equal(guard.stacks[TWIN_ARMOR], 2);
  // 84 / 1.35 -> 62; then 84 / 1.365 -> 62. Shield 88 absorbs the first 88.
  assert.equal(guard.hp, 464);
  assert.equal(guard.shield, 0);
});

test("E rejects self, area skills with one target, friendly links, triggers, spells and tokens", () => {
  for (const kind of ["self", "area", "friendly", "trigger", "spell", "token"]) {
    const { world, enemy, guard, ally } = setup();
    incoming(world, enemy, kind === "self" ? guard : ally, kind === "area" ? "test.area" : "test.single");
    const link = world.state.chain.at(-1);
    assert.ok(link);
    if (kind === "friendly") link.side = guard.side;
    if (kind === "trigger") link.trigger = true;
    if (kind === "spell") link.spell = true;
    if (kind === "token") {
      const token = summonToken(world, guard, { kind: "test-token", maxHp: 100 });
      link.attack = { cardless: false };
      link.targetUids = [token.uid];
    }
    const skill = world.host.skills.get("borvik.e");
    assert.ok(skill && typeof skill.cost === "function");
    assert.equal(skill.cost(world, guard, [guard]), null, kind);
  }
});

test("tank pull still claims adjacent oneEnemy skills once, while E works after that privilege is spent", () => {
  const { world, enemy, guard } = setup();
  const adjacent = world.state.units.find((u) => u.side === "B" && u.lane === 1);
  assert.ok(adjacent);
  incoming(world, enemy, adjacent);
  assert.deepEqual(world.state.chain.at(-1)?.targetUids, [guard.uid]);
  assert.equal(guard.pullUsed, true);
  assert.throws(() => bulwark(world, guard), /chưa dùng được/);
  settle(world);
  incoming(world, enemy, adjacent);
  bulwark(world, guard);
  settle(world);
  assert.equal(adjacent.hp, 420);
  assert.equal(guard.pullUsed, true);
});

test("E carries a skill's status too; a dead attacker's fizzled hit gives no free Twin Armor", () => {
  for (const fizzle of [false, true]) {
    const { world, enemy, guard, ally } = setup();
    const skill = world.host.skills.get("test.single");
    assert.ok(skill);
    skill.resolve = (ctx) => {
      for (const target of ctx.targets) {
        ctx.deal(target, 140, "true");
        ctx.status(target, "silence", 1);
      }
    };
    incoming(world, enemy, ally);
    bulwark(world, guard);
    if (fizzle) kill(world, enemy, guard);
    settle(world);
    assert.equal(hasStatus(ally, "silence"), false);
    assert.equal(hasStatus(guard, "silence"), !fizzle);
    assert.equal(guard.stacks[TWIN_ARMOR] ?? 0, fizzle ? 0 : 1);
    assert.equal(guard.shield, fizzle ? 88 : 4);
  }
});

test("R intercepts all enemy damage at 50%, including spells, and floors direct and carried hits at 1 HP", () => {
  const { world, enemy, guard, ally, far } = setup();
  resolveSkill(world, guard, "borvik.r", "own", []);
  guard.hp = 20;
  dealDamage(world, enemy, ally, 200, "true", null);
  assert.equal(guard.hp, 1);
  dealDamage(world, enemy, far, 200, "magic", "test.single");
  dealDamage(world, null, far, 200, "true", "test.spell");
  dealDamage(world, enemy, guard, 999, "true", "test.area");
  assert.equal(ally.hp, 420);
  assert.equal(far.hp, 420);
  assert.equal(guard.hp, 1);
  assert.equal(guard.stacks[TWIN_ARMOR], 4);
  assert.equal(world.state.players.B.livesLost, 0);
  assert.ok(isAlive(guard));
});

test("R expires at the next own turn, not the opponent's turn", () => {
  const { world, enemy, guard, ally } = setup();
  resolveSkill(world, guard, "borvik.r", "own", []);
  emit(world, { type: "turnStart", side: "A" });
  dealDamage(world, enemy, ally, 140, "true", "test.area");
  assert.equal(ally.hp, 420);
  assert.equal(guard.hp, 430);
  assert.equal(guard.stacks[TWIN_ARMOR], 1);
  emit(world, { type: "turnStart", side: "B" });
  assert.equal(hasStatus(guard, ICE_FORTRESS), false);
  guard.hp = 1;
  dealDamage(world, enemy, ally, 140, "true", "test.area");
  assert.equal(ally.hp, 280);
  dealDamage(world, enemy, guard, 1, "true", null);
  assert.equal(isAlive(guard), false);
});

test("R borrowed or recycled protection follows the caster's side without borrowing Twin Armor or creating stun", () => {
  for (const origin of ["copied", "stolen", "recycled"] as const) {
    for (const slot of ["r"] as const) {
      const { world, enemy, guard, ally, far } = setup();
      resolveSkill(world, ally, `borvik.${slot}`, origin, []);
      dealDamage(world, enemy, far, 140, "true", "test.area");
      assert.equal(ally.hp, 350);
      assert.equal(far.hp, 420);
      assert.equal(ally.stacks[TWIN_ARMOR] ?? 0, 0);
      assert.equal(guard.stacks[TWIN_ARMOR] ?? 0, 0);
      assert.ok(world.state.units.every((u) => !hasStatus(u, "stun") && !hasStatus(u, "borvik.frostmark")));
      assert.equal(enemy.hp, 420);
    }
  }
});

test("carried damage keeps source attribution without applying source bonuses twice or looping between protectors", () => {
  const { world, enemy, guard, ally, far } = setup();
  resolveSkill(world, guard, "borvik.r", "own", []);
  resolveSkill(world, ally, "borvik.r", "copied", []);
  applyStatus(world, enemy, "test.double", 1);
  dealDamage(world, enemy, far, 100, "true", "test.area");
  assert.equal(far.hp, 420);
  assert.equal(guard.hp, 400, "100 * 2 * 50%, not 100 * 2 * 50% * 2");
  assert.equal(ally.hp, 420);
  assert.equal(guard.stacks[TWIN_ARMOR], 1);
});

test("Q and E protection values are within 10% at equal mana on the documented 140-damage benchmark (10 Song Giáp)", () => {
  const q = setup();
  q.guard.stacks[TWIN_ARMOR] = 10;
  castQ(q.world, q.guard, q.ally);
  assert.equal(q.ally.shield, 140);
  dealDamage(q.world, q.enemy, q.ally, 140, "true", "test.single");
  assert.equal(q.ally.hp, 420, "a 140 hit is fully absorbed");
  const qSaved = 140 - (420 - q.ally.hp);
  const e = setup();
  incoming(e.world, e.enemy, e.ally);
  bulwark(e.world, e.guard);
  settle(e.world);
  const eSaved = 140 - (420 - e.ally.hp) + e.guard.shield;
  assert.equal(qSaved, 140);
  assert.equal(eSaved, 144);
  assert.equal(B.q0, B.e0);
  assert.ok(Math.abs(eSaved - qSaved) / qSaved <= 0.1);
});

test("stolen E uses the thief's own shield stats and transfers across lanes without Twin Armor", () => {
  const { world, enemy, guard, ally, far } = setup();
  incoming(world, enemy, ally);
  const cid = card(world, "B", "borvik.e", far.heroId);
  const stolen = world.state.players.B.hand.find((c) => c.cid === cid);
  assert.ok(stolen && stolen.kind === "skill");
  stolen.stolen = true;
  far.base.maxHp = 600;
  far.hp = 600;
  far.base.armor = 80;
  playSkill(world, "B", cid, far.uid, [far.uid]);
  settle(world);
  assert.equal(ally.hp, 420);
  assert.equal(far.hp, 600);
  assert.equal(far.shield, 116 - 84);
  assert.equal(far.stacks[TWIN_ARMOR] ?? 0, 0);
  assert.equal(guard.stacks[TWIN_ARMOR] ?? 0, 0);
});

test("Mirri's real Copycat casts Ice Fortress on Mirri at 75 mana and keeps Borvik's passive separate", () => {
  const { world, enemy, guard } = setup();
  const mirriDef = world.host.heroes.get("mirri");
  assert.ok(mirriDef);
  const displaced = world.state.units.find((u) => u.side === "A" && u.lane === 0);
  assert.ok(displaced);
  displaced.lane = enemy.lane;
  enemy.lane = 0;
  enemy.heroId = "mirri";
  enemy.role = mirriDef.role;
  enemy.damageType = mirriDef.damageType;
  enemy.base = { ...mirriDef.stats };
  enemy.hp = enemy.base.maxHp;
  const mana = world.state.players.A.mana;
  playSkill(world, "A", card(world, "A", "mirri.r", "mirri"), enemy.uid);
  assert.equal(world.state.players.A.mana, mana - 75);
  settle(world);
  assert.equal(hasStatus(enemy, ICE_FORTRESS), true);
  dealDamage(world, guard, displaced, 100, "true", null);
  assert.equal(displaced.hp, 420);
  assert.equal(enemy.hp, enemy.base.maxHp - 50);
  assert.equal(enemy.stacks[TWIN_ARMOR] ?? 0, 0);
  assert.equal(hasStatus(guard, ICE_FORTRESS), false);
});

test("R keeps debuffs on the original ally while carrying damage", () => {
  const r = setup();
  resolveSkill(r.world, r.guard, "borvik.r", "own", []);
  const skill = r.world.host.skills.get("test.single");
  assert.ok(skill);
  skill.resolve = (ctx) => {
    for (const unit of ctx.targets) {
      ctx.deal(unit, 100, "true");
      ctx.status(unit, "silence", 1);
    }
  };
  incoming(r.world, r.enemy, r.ally);
  settle(r.world);
  assert.equal(r.ally.hp, 420);
  assert.equal(hasStatus(r.ally, "silence"), true);
  assert.equal(hasStatus(r.guard, "silence"), false);
});

const castQ = (world: World, guard: Unit, target: Unit): void => {
  world.state.turn = guard.side;
  playSkill(world, guard.side, card(world, guard.side, "borvik.q"), guard.uid, [target.uid]);
  settle(world);
};

test("Q Khiên Băng: one other ally gets q1 + q2 x Song Giáp as a snapshot, no damage, mana q0", () => {
  const { world, enemy, guard, ally, far } = setup();
  guard.stacks[TWIN_ARMOR] = 10;
  const mana = world.state.players.B.mana;
  castQ(world, guard, far);
  assert.equal(world.state.players.B.mana, mana - B.q0);
  assert.equal(far.shield, 140);
  assert.equal(hasStatus(far, ICE_SHIELD), true);
  assert.equal(ally.shield, 0);
  assert.equal(guard.shield, 0);
  assert.equal(enemy.hp, 420, "no damage");
  assert.ok(world.state.units.every((u) => !hasStatus(u, "stun")));
  guard.stacks[TWIN_ARMOR] = 30;
  assert.equal(far.shield, 140, "later stacks do not change the snapshot");
  const fresh = setup();
  castQ(fresh.world, fresh.guard, fresh.ally);
  assert.equal(fresh.ally.shield, B.q1, "0 stacks: only q1");
});

test("Q rejects Borvik himself and a summon token", () => {
  const { world, guard } = setup();
  const token = summonToken(world, guard, { kind: "test-token", maxHp: 100 });
  world.state.turn = "B";
  const mana = world.state.players.B.mana;
  for (const target of [guard, token]) {
    assert.throws(() => playSkill(world, "B", card(world, "B", "borvik.q"), guard.uid, [target.uid]));
  }
  assert.equal(world.state.players.B.mana, mana);
  assert.equal(guard.shield, 0);
  assert.equal(token.shield, 0);
});

test("Khiên Băng gives Borvik Song Giáp for each hit it absorbs, in full or in part, and not for a hit past it", () => {
  const { world, enemy, guard, ally } = setup();
  castQ(world, guard, ally);
  assert.equal(ally.shield, 100);
  dealDamage(world, enemy, ally, 40, "true", "test.single");
  assert.equal(ally.shield, 60);
  assert.equal(guard.stacks[TWIN_ARMOR], 1, "full absorb");
  assert.equal(guard.base.armor, 36.5);
  assert.equal(ally.hp, 420);
  // A big hit breaks the shield: 60 absorbed, 90 reaches the ally; it still counts once.
  dealDamage(world, enemy, ally, 150, "true", null);
  assert.equal(ally.shield, 0);
  assert.equal(ally.hp, 330);
  assert.equal(guard.stacks[TWIN_ARMOR], 2, "partial absorb");
  dealDamage(world, enemy, ally, 50, "true", null);
  assert.equal(ally.hp, 280);
  assert.equal(guard.stacks[TWIN_ARMOR], 2, "nothing left to absorb");
  assert.equal(guard.hp, 500, "Borvik takes none of it");
});

test("Khiên Băng: other Shield on the ally does not count as Khiên Băng once it is used up; a dead Borvik gets no stacks but the Shield stays", () => {
  const { world, enemy, guard, ally } = setup();
  castQ(world, guard, ally);
  dealDamage(world, enemy, ally, 100, "true", null);
  assert.equal(guard.stacks[TWIN_ARMOR], 1);
  shieldUnit(world, null, ally, 50);
  dealDamage(world, enemy, ally, 30, "true", null);
  assert.equal(guard.stacks[TWIN_ARMOR], 1, "the ice part is gone");
  const dead = setup();
  castQ(dead.world, dead.guard, dead.ally);
  kill(dead.world, dead.guard, dead.enemy);
  assert.equal(dead.ally.shield, 100, "the shield stays");
  dealDamage(dead.world, dead.enemy, dead.ally, 40, "true", null);
  assert.equal(dead.ally.shield, 60);
  assert.equal(dead.guard.stacks[TWIN_ARMOR], 0, "no stacks after death (half of 0)");
});

test("Khiên Băng ends at Borvik's own turnStart, taking only its unused part", () => {
  const { world, enemy, guard, ally } = setup();
  castQ(world, guard, ally);
  shieldUnit(world, null, ally, 25);
  dealDamage(world, enemy, ally, 30, "true", null);
  assert.equal(ally.shield, 95);
  emit(world, { type: "turnStart", side: "A" });
  assert.equal(hasStatus(ally, ICE_SHIELD), true, "the opponent's turn does not end it");
  emit(world, { type: "turnStart", side: "B" });
  assert.equal(hasStatus(ally, ICE_SHIELD), false);
  assert.equal(ally.shield, 25, "the other Shield stays");
  assert.equal(ally.stacks["borvik.iceShieldLeft"], undefined);
  dealDamage(world, enemy, ally, 10, "true", null);
  assert.equal(guard.stacks[TWIN_ARMOR], 1, "only the first hit counted");
});

test("recasting Q on the same ally replaces the old Khiên Băng instead of stacking", () => {
  const { world, enemy, guard, ally } = setup();
  castQ(world, guard, ally);
  guard.stacks[TWIN_ARMOR] = 5;
  castQ(world, guard, ally);
  assert.equal(ally.shield, 120, "q1 + q2 x 5, the old 100 is gone");
  assert.equal(ally.statuses.filter((s) => s.id === ICE_SHIELD).length, 1);
  dealDamage(world, enemy, ally, 10, "true", null);
  assert.equal(guard.stacks[TWIN_ARMOR], 6, "one hit counts once");
});

test("a stolen or copied Q uses the thief's own Song Giáp (0) and gives no stacks to anyone", () => {
  for (const origin of ["copied", "stolen", "recycled"] as const) {
    const { world, enemy, guard, ally, far } = setup();
    guard.stacks[TWIN_ARMOR] = 10;
    far.stacks[TWIN_ARMOR] = 0;
    resolveSkill(world, far, "borvik.q", origin, [ally.uid].map((uid) => world.state.units.find((u) => u.uid === uid)!));
    assert.equal(ally.shield, B.q1);
    dealDamage(world, enemy, ally, 150, "true", null);
    assert.equal(far.stacks[TWIN_ARMOR] ?? 0, 0);
    assert.equal(guard.stacks[TWIN_ARMOR], 10);
    assert.equal(enemy.hp, 420);
  }
});

test("a hit that kills the shielded ally still counts for the Khiên Băng it used, while Borvik is alive", () => {
  const { world, enemy, guard, ally } = setup();
  castQ(world, guard, ally);
  ally.hp = 50;
  dealDamage(world, enemy, ally, 300, "true", null);
  assert.equal(isAlive(ally), false);
  assert.equal(guard.stacks[TWIN_ARMOR], 1, "100 absorbed, then the ally fell");
  assert.equal(guard.base.armor, 36.5);
});
