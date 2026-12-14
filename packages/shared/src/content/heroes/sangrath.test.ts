import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveSkill } from "../../engine/cast.ts";
import { applyStatus, dealDamage, hasStatus, isAlive, removeStatus, summonToken, swapLanes } from "../../engine/combat.ts";
import type { GameEvent } from "../../engine/events.ts";
import { attack, chooseSummon, createGame, endTurn, pass, playSkill, skillCost } from "../../engine/game.ts";
import { createHost, loadPlugin, type PluginHost, type World } from "../../engine/host.ts";
import type { TargetSpec } from "../../engine/skill.ts";
import type { Side, Unit } from "../../engine/types.ts";
import { allPlugins } from "../index.ts";
import { bonusAd, DEMON, DEMON_AD, lifestealFrac, payHp } from "./sangrath.ts";

const contentHost = (): PluginHost => {
  const host = createHost();
  for (const plugin of allPlugins) loadPlugin(host, plugin);
  loadPlugin(host, { id: "sangrath-probe", heroes: [{
    id: "probe", name: "Probe", role: "marksman", damageType: "physical",
    stats: { maxHp: 420, ad: 75, ap: 0, armor: 36, mr: 32 },
    skills: {
      Q: { id: "probe.q", slot: "Q", name: "Q", cost: 0, speed: "normal", target: { kind: "self" }, resolve: () => {} },
      E: { id: "probe.e", slot: "E", name: "E", cost: 0, speed: "quick", target: { kind: "self" }, resolve: () => {} },
      R: { id: "probe.r", slot: "R", name: "R", cost: 0, speed: "normal", target: { kind: "self" }, resolve: () => {} },
    },
  }] });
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

test("Sangrath Q Crimson Cleave: pays 84 HP, cuts 135 through the probe's 36 armor, drains 28% back", () => {
  const { world, ua, ub } = duel("sangrath", "probe");
  resolveSkill(world, ua, "sangrath.q", "own", [ub]);
  // Pays 20% of 420 = 84 → 336 HP, 20% missing: AD 74 + 14.8. 20 + 0.9 × 88.8 + 1.0 × 84 = 183.92 → × 100 / 136 = 135.
  assert.equal(ub.base.maxHp - ub.hp, 135);
  // Drain 10% + 90% × 0.2 = 28% of 135 = 37.8 → 38: 336 + 38.
  assert.equal(ua.hp, 374);
});

test("Sangrath basic attack: pays 10% HP, hits with the AD that gives, drains by missing HP; never pays below 1 HP", () => {
  const { world, ua, ub } = duel("sangrath", "probe");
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

test("Sangrath E Blood Guard: Quick when attacked, pays 84 HP for 138 Shield without a counter-hit", () => {
  const { world, ua, ub } = duel("probe", "sangrath");
  attack(world, "A", ua.uid, ub.uid, giveAttack(world, "A"));
  const mana = world.state.players.B.mana;
  playSkill(world, "B", giveSkill(world, "B", "sangrath.e", "sangrath"), ub.uid);
  pass(world, "A");
  pass(world, "B");
  // Pays 84 → 336, then 20% missing: 84 × (1 + 3.2 × 0.2) = 137.76 → 138.
  assert.equal(ua.hp, ua.base.maxHp);
  // The marksman probe hits for 150% AD: 112.5 / 1.3 → 87; only the Shield absorbs it.
  assert.equal(ub.hp, 336);
  assert.equal(ub.shield, 51);
  assert.equal(world.state.players.B.mana, mana);
});

/** Stable incoming skills let Sangrath's reaction tests avoid depending on other heroes' changing kits. */
const guardHost = (): PluginHost => {
  const host = contentHost();
  const specs: Array<[string, TargetSpec]> = [
    ["single", { kind: "oneEnemy" }], ["opposite", { kind: "opposite" }],
    ["area", { kind: "allEnemies" }], ["multi", { kind: "upToEnemies", count: 3 }],
  ];
  loadPlugin(host, {
    id: "sangrath-test",
    skills: specs.map(([name, target]) => ({
      id: `test.${name}`, slot: "Q", name, target, cost: 0, speed: "normal",
      resolve: (ctx) => { for (const target of ctx.targets) ctx.deal(target, 140, "true"); },
    })),
  });
  return host;
};

const addUnit = (world: World, model: Unit, lane: Unit["lane"], role = model.role): Unit => {
  const unit: Unit = {
    ...model, uid: `unit-${world.state.nextId++}`, lane, role, base: { ...model.base },
    hp: model.base.maxHp, shield: 0, statuses: [], stacks: {}, respawnRound: null,
  };
  world.state.units.push(unit);
  return unit;
};

const settle = (world: World): void => {
  assert.ok(world.state.priority);
  pass(world, world.state.priority);
  assert.ok(world.state.priority);
  pass(world, world.state.priority);
};

test("Blood Guard rejects idle, friendly, area, multi-target, spell and trigger links; accepts enemy single-target skills", () => {
  for (const kind of ["single", "opposite", "area", "multi"] as const) {
    const { world, ua, ub } = duel("probe", "sangrath", guardHost());
    const guard = world.host.skills.get("sangrath.e");
    assert.ok(guard);
    assert.equal(skillCost(world, guard, ub), null);
    playSkill(world, "A", giveSkill(world, "A", `test.${kind}`, ua.heroId), ua.uid, [ub.uid]);
    const eligible = kind === "single" || kind === "opposite";
    assert.equal(skillCost(world, guard, ub), eligible ? 0 : null, kind);
    if (!eligible) {
      assert.throws(() => playSkill(world, "B", giveSkill(world, "B", "sangrath.e", ub.heroId), ub.uid), /chưa dùng được/);
      continue;
    }
    const top = world.state.chain.at(-1);
    assert.ok(top);
    top.trigger = true;
    assert.equal(skillCost(world, guard, ub), null);
    delete top.trigger;
    top.spell = true;
    assert.equal(skillCost(world, guard, ub), null);
    delete top.spell;
    top.side = "B";
    assert.equal(skillCost(world, guard, ub), null);
    top.side = "A";
    ub.hp = 1;
    assert.equal(skillCost(world, guard, ub), null);
  }
});

test("Blood Guard answers an off-lane skill, takes HP only at resolution and shields before the incoming hit", () => {
  const { world, ua, ub } = duel("probe", "sangrath", guardHost());
  const distant = addUnit(world, ua, 1);
  addUnit(world, ub, 1);
  playSkill(world, "A", giveSkill(world, "A", "test.single", distant.heroId), distant.uid, [ub.uid]);
  world.state.players.B.mana = 0;
  playSkill(world, "B", giveSkill(world, "B", "sangrath.e", ub.heroId), ub.uid);
  assert.equal(ub.hp, 420);
  assert.equal(ub.shield, 0);
  settle(world);
  assert.equal(ub.hp, 334, "84 HP paid, 138 Shield absorbs all but 2 of the incoming 140");
  assert.equal(ub.shield, 0);
  assert.equal(distant.hp, distant.base.maxHp);
  assert.equal(ua.hp, ua.base.maxHp);
  assert.equal(world.state.players.B.mana, 0);
});

test("Blood Guard answers off-lane basic attacks without hitting that attacker", () => {
  const { world, ua, ub } = duel("probe", "sangrath");
  const distant = addUnit(world, ua, 1, "marksman");
  addUnit(world, ub, 1);
  attack(world, "A", distant.uid, ub.uid, giveAttack(world, "A"));
  playSkill(world, "B", giveSkill(world, "B", "sangrath.e", ub.heroId), ub.uid);
  settle(world);
  assert.equal(ub.hp, 336);
  assert.equal(ub.shield, 51);
  assert.equal(distant.hp, distant.base.maxHp);
});

test("Blood Guard still shields when the answered caster falls, but fizzles if Sangrath is silenced", () => {
  for (const silence of [false, true]) {
    const { world, ua, ub } = duel("probe", "sangrath", guardHost());
    playSkill(world, "A", giveSkill(world, "A", "test.single", ua.heroId), ua.uid, [ub.uid]);
    playSkill(world, "B", giveSkill(world, "B", "sangrath.e", ub.heroId), ub.uid);
    if (silence) applyStatus(world, ub, "silence", 1);
    else { ua.hp = 0; ua.respawnRound = 4; }
    settle(world);
    assert.equal(ub.hp, silence ? 280 : 336);
    assert.equal(ub.shield, silence ? 0 : 138);
  }
});

test("Blood Guard pays through existing Shield, has no damage/heal events and uses post-payment missing HP", () => {
  const { world, ua } = duel("sangrath", "probe");
  const events: GameEvent[] = [];
  loadPlugin(world.host, { id: "sangrath-observer", statuses: [{
    id: "test.observe", name: "Observe", harmful: false, onEvent: (_w, _u, event) => { events.push(event); },
  }] });
  applyStatus(world, ua, "test.observe", 1);
  ua.hp = 210;
  ua.shield = 50;
  events.length = 0;
  assert.equal(resolveSkill(world, ua, "sangrath.e", "own", []), 0);
  assert.equal(ua.hp, 168);
  assert.equal(ua.shield, 173, "42 × (1 + 3.2 × 0.6) = 122.64 → 123 added");
  assert.equal(bonusAd(ua), 44.4);
  assert.equal(lifestealFrac(ua), 0.64);
  assert.deepEqual(events.map((e) => e.type), ["hpPaid", "shielded", "skillResolved"]);
  const cost = events[0];
  assert.ok(cost?.type === "hpPaid" && cost.amount === 42 && cost.remaining === 168);
});

test("Q damage and E Shield stay within 10% across half to full HP against the 32-armor benchmark", () => {
  const { world, ua, ub } = duel("sangrath", "probe");
  ub.base.armor = 32;
  for (let hp = 210; hp <= 420; hp++) {
    ua.hp = hp;
    ub.hp = ub.base.maxHp;
    const damage = resolveSkill(world, ua, "sangrath.q", "own", [ub]);
    ua.hp = hp;
    ua.shield = 0;
    resolveSkill(world, ua, "sangrath.e", "own", []);
    assert.ok(Math.abs(ua.shield - damage) / damage <= 0.1, `HP ${hp}: Q ${damage}, E ${ua.shield}`);
  }
  ua.hp = 84;
  ua.shield = 0;
  resolveSkill(world, ua, "sangrath.e", "own", []);
  assert.equal(ua.hp, 67);
  assert.equal(ua.shield, 63, "critical HP pays less despite the larger multiplier");
});

test("borrowed Blood Guard uses the borrower's HP, no adaptive damage, and scales Shield only once", () => {
  for (const origin of ["copied", "stolen", "recycled"] as const) {
    const { world, ua, ub } = duel("mirri", "sangrath");
    ua.base.ap = 999;
    resolveSkill(world, ua, "sangrath.e", origin, [], [], 0.7);
    assert.equal(ua.hp, 272);
    assert.equal(ua.shield, 78, "68 × 1.64 × 0.7 rounded once");
    assert.equal(ub.hp, 420);
    assert.equal(bonusAd(ua), 0, "borrowing E grants no Blood Price passive");
  }
});

test("stolen Blood Guard keeps its Quick condition and costs the thief no mana", () => {
  const { world, ua, ub } = duel("probe", "clasp", guardHost());
  const cid = `stolen-${world.state.nextId++}`;
  world.state.players.B.hand.push({ cid, kind: "skill", skillId: "sangrath.e", heroId: "clasp", stolen: true });
  playSkill(world, "A", giveSkill(world, "A", "test.single", ua.heroId), ua.uid, [ub.uid]);
  const hp = ub.hp;
  const paid = Math.round(hp * 0.2);
  world.state.players.B.mana = 0;
  playSkill(world, "B", cid, ub.uid);
  settle(world);
  const shield = Math.round(paid * (1 + 3.2 * paid / hp));
  assert.equal(ub.hp, hp - paid - Math.max(0, 140 - shield));
  assert.equal(ub.shield, Math.max(0, shield - 140));
  assert.equal(ua.hp, ua.base.maxHp);
});

test("Blood Guard respects grievous wounds and remains usable without a living opposite", () => {
  const { world, ua, ub } = duel("sangrath", "probe");
  applyStatus(world, ua, "grievous", 1);
  ub.hp = 0;
  ub.respawnRound = 4;
  resolveSkill(world, ua, "sangrath.e", "own", []);
  assert.equal(ua.hp, 336);
  assert.equal(ua.shield, 69);
});

test("tank pull removes Blood Guard eligibility; opposite Q is never pulled to an adjacent tank", () => {
  const { world, ua, ub } = duel("probe", "sangrath", guardHost());
  addUnit(world, ua, 1);
  const tank = addUnit(world, ub, 1, "tank");
  playSkill(world, "A", giveSkill(world, "A", "test.single", ua.heroId), ua.uid, [ub.uid]);
  assert.deepEqual(world.state.chain[0]?.targetUids, [tank.uid]);
  const guard = world.host.skills.get("sangrath.e");
  assert.ok(guard);
  assert.equal(skillCost(world, guard, ub), null);

  const game = duel("sangrath", "probe");
  addUnit(game.world, game.ua, 1);
  const enemyTank = addUnit(game.world, game.ub, 1, "tank");
  playSkill(game.world, "A", giveSkill(game.world, "A", "sangrath.q", game.ua.heroId), game.ua.uid, [game.ub.uid]);
  assert.deepEqual(game.world.state.chain[0]?.targetUids, [game.ub.uid]);
  settle(game.world);
  assert.equal(enemyTank.hp, enemyTank.base.maxHp);
  assert.equal(enemyTank.pullUsed, undefined);
  assert.equal(game.ub.base.maxHp - game.ub.hp, 135);
});

test("Sangrath cannot hit off-lane enemies or tokens, including redirected Q; a moved attack target stays locked", () => {
  const { world, ua, ub } = duel("sangrath", "probe");
  const distant = addUnit(world, ub, 1);
  addUnit(world, ua, 1);
  const token = summonToken(world, ub, { kind: "test-token", maxHp: 200 });
  assert.ok(token);
  for (const target of [distant, token]) {
    const hp = ua.hp;
    assert.equal(dealDamage(world, ua, target, 74, "physical", null), 0);
    assert.equal(resolveSkill(world, ua, "sangrath.q", "own", [target], [], 1, { fixedTargets: true }), 0);
    assert.equal(target.hp, target.base.maxHp);
    assert.equal(ua.hp, hp);
  }
  attack(world, "A", ua.uid, ub.uid, giveAttack(world, "A"));
  swapLanes(world, ub, distant);
  settle(world);
  // Khoá theo tướng (owner 2026-12-05): the attack keeps the hero in front at declaration and lands in its new lane.
  assert.ok(ub.hp < ub.base.maxHp);
  assert.ok(ua.hp < 420, "the hit pays its HP as usual");
  assert.equal(distant.hp, distant.base.maxHp);
});

test("low-HP actions pay at least 1 HP, never kill their caster, and cannot resolve for free at 1 HP", () => {
  for (const skillId of ["sangrath.q", "sangrath.e", "sangrath.r"]) {
    const { world, ua, ub } = duel("sangrath", "probe");
    ua.hp = 2;
    if (skillId === "sangrath.q") ub.shield = 1000;
    resolveSkill(world, ua, skillId, "own", [ub]);
    assert.equal(ua.hp, 1);
    assert.ok(isAlive(ua));
    const snapshot = structuredClone([ua, ub]);
    resolveSkill(world, ua, skillId, "own", [ub]);
    assert.deepEqual([ua, ub], snapshot);
  }
  const { world, ua, ub } = duel("sangrath", "probe");
  ua.hp = 2;
  ub.shield = 1000;
  dealDamage(world, ua, ub, 74, "physical", null);
  assert.equal(ua.hp, 1);
  const shield = ub.shield;
  dealDamage(world, ua, ub, 74, "physical", null);
  assert.equal(ub.shield, shield);
});

test("Demon Rebirth expires after two own turns and removes its bonus without restoring HP", () => {
  const { world, ua } = duel("sangrath", "probe");
  resolveSkill(world, ua, "sangrath.r", "own", []);
  let ownEnds = 0;
  for (let turn = 0; turn < 4 && ownEnds < 2; turn++) {
    const side = world.state.turn;
    world.state.players[side].hand = [];
    endTurn(world, side);
    if (side === "A") ownEnds++;
    assert.equal(hasStatus(ua, DEMON), ownEnds < 2);
  }
  assert.equal(ownEnds, 2);
  assert.ok(!hasStatus(ua, DEMON));
  assert.equal(ua.stacks[DEMON_AD], undefined);
  assert.equal(ua.hp, 210);
  resolveSkill(world, ua, "sangrath.r", "own", []);
  removeStatus(world, ua, DEMON);
  assert.equal(ua.stacks[DEMON_AD], undefined);
});

test("Sangrath R Demon Rebirth: pays half HP, +55.5 AD on his attacks, escapes the first death with 30% HP and no life lost", () => {
  const { world, ua, ub } = duel("sangrath", "probe");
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
