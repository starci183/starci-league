import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveSkill } from "../../engine/cast.ts";
import { applyStatus, attackSpeedOf, dealDamage, emit, hasStatus, kill, removeStatus, shieldUnit, summonToken, swapLanes, totalShield } from "../../engine/combat.ts";
import { attack, chooseDraw, chooseSummon, createGame, endTurn, pass, playSkill } from "../../engine/game.ts";
import { createHost, loadPlugin, type HeroDef, type World } from "../../engine/host.ts";
import type { ChainLink, Origin, Side, Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";
import { basePlugin } from "../base.ts";
import { mirri } from "./mirri.ts";
import { eyeOfTheStorm, TAILWIND, zephyra } from "./zephyra.ts";

const B = BALANCE.zephyra;
const fixtureHero: HeroDef = {
  id: "wind-test", name: "Wind test", role: "support", damageType: "magic",
  stats: { maxHp: 1000, ad: 60, ap: 0, armor: 0, mr: 0 },
  skills: {
    Q: { id: "wind-test.q", slot: "Q", name: "Single", cost: 0, speed: "normal", target: { kind: "oneEnemy" },
      resolve: (ctx) => { for (const target of ctx.targets) ctx.deal(target, 140, "true"); } },
    E: { id: "wind-test.e", slot: "E", name: "Single E", cost: 0, speed: "normal", target: { kind: "oneEnemy" },
      resolve: (ctx) => { for (const target of ctx.targets) ctx.deal(target, 140, "true"); } },
    R: { id: "wind-test.r", slot: "R", name: "Area", cost: 0, speed: "normal", target: { kind: "allEnemies" },
      resolve: (ctx) => { for (const target of ctx.targets) ctx.deal(target, 140, "true"); } },
  },
};

const duel = (a = "zephyra", b = "wind-test"): { world: World; ua: Unit; ub: Unit } => {
  const host = createHost();
  loadPlugin(host, basePlugin);
  loadPlugin(host, { id: "shield-heroes", heroes: [zephyra, mirri], statuses: [eyeOfTheStorm] });
  loadPlugin(host, { id: "wind-test", heroes: [fixtureHero], statuses: [
    { id: "wind-test.isolated", name: "Isolated", harmful: true, blocksAllyHelp: true },
    { id: "wind-test.wounds", name: "Wounds", harmful: true, healingTaken: 0.5 },
  ] });
  const world = createGame(host, { seed: 7, rosters: { A: [a], B: [b] } });
  chooseSummon(world, "A", { heroId: a, lane: 2 });
  chooseSummon(world, "B", { heroId: b, lane: 2 });
  const ua = world.state.units.find((u) => u.side === "A");
  const ub = world.state.units.find((u) => u.side === "B");
  assert.ok(ua && ub);
  // Isolate each measured action from the first Standby's real passive Shield.
  for (const unit of world.state.units) { unit.shield = 0; unit.stacks = {}; }
  world.state.players.A.hand = [];
  world.state.players.B.hand = [];
  world.state.players.A.mana = 200;
  world.state.players.B.mana = 200;
  return { world, ua, ub };
};

const addUnit = (world: World, side: Side, lane: 0 | 1 | 3 | 4, heroId = "wind-test"): Unit => {
  const hero = world.host.heroes.get(heroId);
  assert.ok(hero);
  const unit: Unit = { uid: `u-${world.state.nextId++}`, heroId, side, lane, role: hero.role, damageType: hero.damageType,
    base: { ...hero.stats }, hp: hero.stats.maxHp, shield: 0, statuses: [], stacks: {}, respawnRound: null, cardlessUsed: false };
  world.state.units.push(unit);
  return unit;
};

const skillCard = (world: World, side: Side, skillId: string, heroId: string, origin?: "stolen"): string => {
  const cid = `skill-${world.state.nextId++}`;
  world.state.players[side].hand.push({ cid, kind: "skill", skillId, heroId, ...(origin ? { origin } : {}) });
  return cid;
};

const attackCard = (world: World, side: Side): string => {
  const cid = `attack-${world.state.nextId++}`;
  world.state.players[side].hand.push({ cid, kind: "attack" });
  return cid;
};

const settle = (world: World): void => {
  assert.ok(world.state.priority);
  pass(world, world.state.priority);
  assert.ok(world.state.priority);
  pass(world, world.state.priority);
};

const wind = (unit: Unit): number => unit.stacks[TAILWIND] ?? 0;

const eCost = (world: World, caster: Unit, target: Unit): number | null => {
  const cost = world.host.skills.get("zephyra.e")?.cost;
  assert.equal(typeof cost, "function");
  assert.ok(typeof cost === "function");
  return cost(world, caster, [target]);
};

test("Q and E: equal immediate Shields at every AP/power; no damage, healing, stun or stat bonus", () => {
  for (const ap of [0, 50, 200]) for (const amp of [0.7, 1]) {
    const values: Array<number> = [];
    for (const slot of ["q", "e"]) {
      const { world, ua, ub } = duel();
      ua.base.ap = ap;
      ua.hp = 200;
      resolveSkill(world, ua, `zephyra.${slot}`, "own", [ua], [], amp);
      values.push(ua.shield);
      assert.equal(ua.shield, Math.round((120 + 0.6 * ap) * amp));
      assert.equal(ua.hp, 200);
      assert.equal(ub.hp, ub.base.maxHp);
      assert.equal(ua.base.ap, ap);
      assert.equal(ua.base.ad, B.stats.ad);
      assert.equal(ua.statuses.length + ub.statuses.length, 0);
      assert.equal(wind(ua), 0);
    }
    assert.equal(values[0], values[1]);
  }
  assert.equal(B.q0, B.e0);
});

test("Repeated shields and breaks never accumulate Wind or increase passive/skill power", () => {
  const { world, ua, ub } = duel();
  const ally = addUnit(world, "A", 1);
  for (let i = 0; i < 20; i++) {
    assert.equal(shieldUnit(world, null, ua, 100), 100);
    assert.equal(attackSpeedOf(world, ua), 1.08);
    dealDamage(world, ub, ua, 100, "true", null);
    assert.equal(attackSpeedOf(world, ua), 1);
    assert.equal(ally.shield, 25 * (i + 1));
    assert.equal(wind(ua), 0);
    assert.equal(wind(ally), 0);
    assert.equal(ua.stacks["zephyra.shield.size"], 0);
  }
  resolveSkill(world, ua, "zephyra.q", "own", [ua]);
  assert.equal(ua.shield, 120);
  assert.equal(attackSpeedOf(world, ally), 1.08);
});

test("Late arrival has full flat power, regardless of prior shields or legacy Wind data", () => {
  const { world, ua, ub } = duel("wind-test", "wind-test");
  shieldUnit(world, null, ua, 100);
  const zephyra = addUnit(world, "A", 1, "zephyra");
  assert.equal(attackSpeedOf(world, ua), 1.08);
  zephyra.stacks[TAILWIND] = 15000;
  resolveSkill(world, zephyra, "zephyra.q", "own", [zephyra]);
  assert.equal(zephyra.shield, 120);
  dealDamage(world, ub, ua, 100, "true", null);
  assert.equal(zephyra.shield, 145);
  assert.equal(wind(zephyra), 15000, "legacy data is neither read nor spent");
});

test("Standby grants 15 flat Shield to the lowest current HP ally, including self, only on her own side", () => {
  const { world, ua } = duel();
  const ally = addUnit(world, "A", 1);
  ally.hp = 100;
  emit(world, { type: "turnStart", side: "A" });
  emit(world, { type: "standby", side: "B" });
  assert.equal(ally.shield, 0);
  emit(world, { type: "standby", side: "A" });
  assert.equal(ally.shield, 15);
  assert.equal(wind(ua), 0);
  ua.hp = 50;
  ua.base.ap = 200;
  emit(world, { type: "standby", side: "A" });
  assert.equal(ua.shield, 15, "flat base, no AP coefficient");
  ally.hp = 10;
  applyStatus(world, ally, "wind-test.isolated", 2);
  emit(world, { type: "standby", side: "A" });
  assert.equal(ua.shield, 30, "lowest eligible ally receives the grant");
  assert.equal(wind(ua), 0);
});

test("A partially consumed Shield passes 25% of its full original size once, to the lowest-HP adjacent living ally", () => {
  const { world, ua, ub } = duel();
  const left = addUnit(world, "A", 1);
  const right = addUnit(world, "A", 3);
  left.hp = 100;
  right.hp = 200;
  shieldUnit(world, null, ua, 100);
  dealDamage(world, ub, ua, 60, "true", null);
  assert.equal(ua.shield, 40);
  assert.equal(wind(ua), 0);
  dealDamage(world, ub, ua, 40, "true", null);
  assert.equal(left.shield, 25);
  assert.equal(right.shield, 0);
  assert.equal(wind(ua), 0);
  emit(world, { type: "basicAttack", attacker: ub, target: ua, damageDealt: 0 });
  assert.equal(left.shield, 25);
  assert.equal(wind(ua), 0);
});

test("A top-up adds to original Shield size; a received transfer can break and travel again without a cast", () => {
  const { world, ua, ub } = duel();
  const ally = addUnit(world, "A", 1);
  shieldUnit(world, null, ua, 100);
  dealDamage(world, ub, ua, 60, "true", null);
  assert.equal(shieldUnit(world, null, ua, 50), 50);
  dealDamage(world, ub, ua, 90, "true", null);
  assert.equal(ally.shield, 38, "round(150 * 25%)");
  assert.equal(wind(ua), 0);
  dealDamage(world, ub, ally, 38, "true", null);
  assert.equal(ua.shield, 10);
  assert.equal(wind(ua), 0);
});

test("Typed Shields grant flat speed and each break independently; true damage leaves typed Shields", () => {
  const { world, ua, ub } = duel();
  shieldUnit(world, null, ua, 100, "physical");
  shieldUnit(world, null, ua, 100, "magic");
  assert.equal(wind(ua), 0);
  assert.equal(attackSpeedOf(world, ua), 1 + B.p3);
  dealDamage(world, ub, ua, 5, "true", null);
  assert.equal(totalShield(ua), 200);
  ua.base.armor = 0;
  dealDamage(world, ub, ua, 100, "physical", null);
  assert.equal(wind(ua), 0);
  assert.equal(ua.shieldMagic, 100);
  ua.base.mr = 0;
  dealDamage(world, ub, ua, 100, "magic", null);
  assert.equal(wind(ua), 0);
  assert.equal(attackSpeedOf(world, ua), 1);
});

test("Flat speed affects only currently shielded allied heroes, never the summon slot", () => {
  const { world, ua, ub } = duel();
  const ally = addUnit(world, "A", 1);
  const token = summonToken(world, ua, { kind: "wind-token", maxHp: 100 });
  shieldUnit(world, null, ua, 10);
  assert.equal(ua.shield, 10);
  assert.equal(attackSpeedOf(world, ua), 1.08);
  assert.equal(attackSpeedOf(world, ally), 1);
  assert.equal(attackSpeedOf(world, ub), 1);
  assert.equal(shieldUnit(world, null, token, 100), 100);
  assert.equal(attackSpeedOf(world, token), 1);
  assert.equal(wind(ua), 0);
  dealDamage(world, ub, token, 100, "true", null);
  assert.equal(wind(ua), 0);
});

test("No jump over a dead adjacent occupant; no lane-edge wrap or token recipient", () => {
  const { world, ua, ub } = duel();
  ua.lane = 0;
  const adjacent = addUnit(world, "A", 1);
  const far = addUnit(world, "A", 4);
  kill(world, adjacent, ub);
  const token = summonToken(world, ua, { kind: "wind-token", maxHp: 100 });
  shieldUnit(world, null, ua, 100);
  dealDamage(world, ub, ua, 100, "true", null);
  assert.equal(wind(ua), 0);
  assert.equal(far.shield + token.shield + adjacent.shield, 0);
});

test("Shield transfer follows current adjacency after a lane swap", () => {
  const { world, ua, ub } = duel();
  const shielded = addUnit(world, "A", 1);
  const moved = addUnit(world, "A", 4);
  const recipient = addUnit(world, "A", 3);
  shieldUnit(world, null, shielded, 100);
  assert.ok(swapLanes(world, shielded, moved));
  dealDamage(world, ub, shielded, 100, "true", null);
  assert.equal(recipient.shield, 25);
  assert.equal(ua.shield, 0);
});

test("Death disables the passive; respawn immediately restores its flat strength", () => {
  const { world, ua, ub } = duel();
  const ally = addUnit(world, "A", 1);
  kill(world, ua, ub);
  assert.equal(shieldUnit(world, null, ally, 100), 100);
  emit(world, { type: "standby", side: "A" });
  assert.equal(ally.shield, 100);
  assert.equal(attackSpeedOf(world, ally), 1);
  ua.respawnRound = null;
  ua.hp = B.stats.maxHp;
  assert.equal(attackSpeedOf(world, ally), 1.08);
  resolveSkill(world, ua, "zephyra.q", "own", [ua]);
  assert.equal(ua.shield, 120);
});

test("Wounds reduce actual Shields; isolation refuses ally shields, speed and transfers", () => {
  const { world, ua, ub } = duel();
  const ally = addUnit(world, "A", 1);
  applyStatus(world, ally, "wind-test.wounds", 2);
  assert.equal(shieldUnit(world, ua, ally, 100), 50);
  assert.equal(wind(ua), 0);
  applyStatus(world, ally, "wind-test.isolated", 2);
  assert.equal(shieldUnit(world, ua, ally, 100), 0);
  assert.equal(shieldUnit(world, ally, ally, 100), 50);
  assert.equal(wind(ua), 0);
  assert.equal(attackSpeedOf(world, ally), 1);
  shieldUnit(world, null, ua, 100);
  dealDamage(world, ub, ua, ua.shield, "true", null);
  assert.equal(ally.shield, 100, "isolated adjacent ally receives no transfer");
});

test("E grants its Shield at resolution before the answered enemy attack", () => {
  const { world, ua, ub } = duel("wind-test", "zephyra");
  ub.base.mr = 0;
  attack(world, "A", ua.uid, ub.uid, attackCard(world, "A"));
  playSkill(world, "B", skillCard(world, "B", "zephyra.e", "zephyra"), ub.uid, [ub.uid]);
  assert.equal(wind(ub), 0);
  assert.equal(ub.shield, 0);
  settle(world);
  assert.equal(ub.shield, 120 - 60);
  assert.equal(ub.hp, B.stats.maxHp);
  assert.equal(wind(ub), 0);
});

test("E accepts only the targeted ally of an enemy attack/single skill, not area, trigger, spell or friendly link", () => {
  const { world, ua, ub } = duel("wind-test", "zephyra");
  const ally = addUnit(world, "B", 1);
  const link: ChainLink = { side: "A", casterUid: ua.uid, skillId: "wind-test.q", origin: "own", targetUids: [ub.uid] };
  world.state.chain = [link];
  assert.equal(eCost(world, ub, ub), 25);
  assert.equal(eCost(world, ub, ally), null);
  for (const changed of [{ skillId: "wind-test.r" }, { trigger: true }, { spell: true }, { side: "B" as const }]) {
    world.state.chain = [{ ...link, ...changed }];
    assert.equal(eCost(world, ub, ub), null);
  }
  world.state.chain = [];
  assert.equal(eCost(world, ub, ub), null);
});

test("Tank pull fixes the target before E checks it; shielding never redirects or damages the attacker", () => {
  const { world, ua, ub } = duel("wind-test", "zephyra");
  const tank = addUnit(world, "B", 1);
  tank.role = "tank";
  playSkill(world, "A", skillCard(world, "A", "wind-test.q", "wind-test"), ua.uid, [ub.uid]);
  assert.deepEqual(world.state.chain[0]?.targetUids, [tank.uid]);
  assert.equal(eCost(world, ub, ub), null);
  assert.equal(eCost(world, ub, tank), 25);
  playSkill(world, "B", skillCard(world, "B", "zephyra.e", "zephyra"), ub.uid, [tank.uid]);
  settle(world);
  assert.equal(tank.hp, 980);
  assert.equal(ua.hp, 1000);
  assert.equal(ub.hp, B.stats.maxHp);
});

test("Negated E and a Q whose target died grant no Shield", () => {
  const { world, ua, ub } = duel("wind-test", "zephyra");
  attack(world, "A", ua.uid, ub.uid, attackCard(world, "A"));
  playSkill(world, "B", skillCard(world, "B", "zephyra.e", "zephyra"), ub.uid, [ub.uid]);
  const link = world.state.chain.at(-1);
  assert.ok(link);
  link.mod = { byUid: ua.uid, bySkillId: "wind-test.q", negate: true, damageScale: 1, reflect: 0 };
  settle(world);
  assert.equal(ub.shield, 0);
  assert.ok(ub.hp < B.stats.maxHp);
  const ally = addUnit(world, "B", 1);
  kill(world, ally, ua);
  resolveSkill(world, ub, "zephyra.q", "own", [ally]);
  assert.equal(ally.shield, 0);
});

test("R grants equal AP-scaled Shields to every living allied hero with no ramp, healing or damage", () => {
  for (const ap of [0, 100]) for (const amp of [0.7, 1]) {
    const { world, ua, ub } = duel();
    const left = addUnit(world, "A", 1);
    const right = addUnit(world, "A", 3);
    const fallen = addUnit(world, "A", 4);
    kill(world, fallen, ub);
    const token = summonToken(world, ua, { kind: "wind-token", maxHp: 100 });
    ua.base.ap = ap;
    ua.hp = 200;
    resolveSkill(world, ua, "zephyra.r", "own", [], [], amp);
    const amount = Math.round((70 + 0.6 * ap) * amp);
    assert.deepEqual([ua.shield, left.shield, right.shield], [amount, amount, amount]);
    assert.equal(wind(ua), 0);
    assert.equal(ua.hp, 200);
    assert.equal(ub.hp, 1000);
    assert.equal(token.shield + fallen.shield, 0);
    assert.ok([ua, left, right].every((u) => u.statuses.find((s) => s.id === eyeOfTheStorm.id)?.turns === 2));
  }
});

test("R replaces the 25% pass with 100%, once even with passive and several R carriers", () => {
  const { world, ua, ub } = duel();
  const ally = addUnit(world, "A", 1);
  resolveSkill(world, ua, "zephyra.r", "own", []);
  assert.deepEqual([ua.shield, ally.shield], [70, 70]);
  dealDamage(world, ub, ua, 70, "true", null);
  assert.equal(ally.shield, 140);
  assert.equal(wind(ua), 0);
});

test("R is normal-speed, lasts exactly two own End Phases, and leaves all received Shields intact", () => {
  const { world, ua } = duel();
  const ally = addUnit(world, "A", 1);
  playSkill(world, "A", skillCard(world, "A", "zephyra.r", "zephyra"), ua.uid);
  settle(world);
  endTurn(world, "A");
  assert.equal(ua.statuses.find((s) => s.id === eyeOfTheStorm.id)?.turns, 1);
  endTurn(world, "B");
  // The first side alternates each round, so B takes the first turn of round two.
  if (world.state.turn === "B") {
    if (world.state.step === "draw") chooseDraw(world, "B", { kind: "skill", heroId: "wind-test" });
    endTurn(world, "B");
  }
  if (world.state.step === "draw") chooseDraw(world, "A", { kind: "skill", heroId: "zephyra" });
  endTurn(world, "A");
  assert.equal(hasStatus(ua, eyeOfTheStorm.id), false);
  assert.equal(hasStatus(ally, eyeOfTheStorm.id), false);
  assert.ok(ua.shield >= 70 && ally.shield >= 70);
});

test("Mirri copies R through the chain for 80 mana; no passive speed is borrowed", () => {
  const { world, ua, ub } = duel("mirri", "zephyra");
  const ally = addUnit(world, "A", 1);
  const mana = world.state.players.A.mana;
  playSkill(world, "A", skillCard(world, "A", "mirri.r", "mirri"), ua.uid, [ub.uid]);
  settle(world);
  assert.equal(world.state.players.A.mana, mana - 80);
  assert.deepEqual([ua.shield, ally.shield], [107, 107]);
  assert.equal(wind(ub), 0);
  dealDamage(world, ub, ua, 107, "true", null);
  assert.equal(ally.shield, 214, "copied R still passes 100% without Tailwind");
  assert.equal(attackSpeedOf(world, ally), 1);
});

test("Stolen/recycled Q and E read their caster's side and adaptive power; a weaker cast scales amounts once", () => {
  for (const origin of ["stolen", "recycled", "copied"] satisfies Array<Origin>) for (const slot of ["q", "e"]) {
    const { world, ua, ub } = duel("wind-test", "zephyra");
    ua.base.ad = 100;
    resolveSkill(world, ua, `zephyra.${slot}`, origin, [ua], [], 0.7);
    assert.equal(ua.shield, 126, "(120 + 0.6 * 100) * 70%");
    assert.equal(wind(ub), 0);
    assert.equal(ua.statuses.length, 0);
  }
});

test("Borrowed Q has the same value with or without an allied Zephyra", () => {
  const { world, ua } = duel();
  const thief = addUnit(world, "A", 1);
  thief.base.ad = 0;
  resolveSkill(world, thief, "zephyra.q", "stolen", [thief]);
  assert.equal(thief.shield, 120);
  assert.equal(wind(ua), 0);
  assert.equal(wind(thief), 0);
});

test("A lethal Shield break transfers before death, and R persists on surviving allies when its caster dies", () => {
  const { world, ua, ub } = duel();
  const ally = addUnit(world, "A", 1);
  resolveSkill(world, ua, "zephyra.r", "own", []);
  dealDamage(world, ub, ua, 500, "true", null);
  assert.notEqual(ua.respawnRound, null);
  assert.equal(ally.shield, 140);
  assert.equal(wind(ua), 0);
  const neighbor = addUnit(world, "A", 0);
  dealDamage(world, ub, ally, 140, "true", null);
  assert.equal(neighbor.shield, 140, "R still transfers after the native passive dies");
  assert.equal(wind(ua), 0);
});

test("Removing R restores the ordinary passive transfer immediately", () => {
  const { world, ua, ub } = duel();
  const ally = addUnit(world, "A", 1);
  resolveSkill(world, ua, "zephyra.r", "own", []);
  removeStatus(world, ua, eyeOfTheStorm.id);
  removeStatus(world, ally, eyeOfTheStorm.id);
  dealDamage(world, ub, ua, 70, "true", null);
  assert.equal(ally.shield, 70 + 18);
});

test("Respawn never transfers an old layer that broke while the passive and R were inactive", () => {
  const { world, ua, ub } = duel();
  const ally = addUnit(world, "A", 1);
  shieldUnit(world, null, ally, 100);
  kill(world, ua, ub);
  dealDamage(world, ub, ally, 100, "true", null);
  ua.respawnRound = null;
  ua.hp = B.stats.maxHp;
  assert.equal(shieldUnit(world, null, ally, 50), 50);
  dealDamage(world, ub, ally, 50, "true", null);
  assert.equal(ua.shield, 13);
});

test("Per-layer bookkeeping survives serialized state without accumulating passive power", () => {
  const { world, ua, ub } = duel();
  const ally = addUnit(world, "A", 1);
  shieldUnit(world, null, ua, 100);
  dealDamage(world, ub, ua, 60, "true", null);
  world.state = structuredClone(world.state);
  const source = world.state.units.find((u) => u.uid === ua.uid);
  const target = world.state.units.find((u) => u.uid === ub.uid);
  const neighbor = world.state.units.find((u) => u.uid === ally.uid);
  assert.ok(source && target && neighbor);
  dealDamage(world, target, source, 40, "true", null);
  assert.equal(neighbor.shield, 25);
  assert.equal(attackSpeedOf(world, neighbor), 1.08);
  assert.equal(attackSpeedOf(world, source), 1);
});

test("Two Shield kinds broken by the same hit each pass once, without duplicating the event", () => {
  const { world, ua, ub } = duel();
  const ally = addUnit(world, "A", 1);
  ua.base.armor = 0;
  shieldUnit(world, null, ua, 100);
  shieldUnit(world, null, ua, 100, "physical");
  dealDamage(world, ub, ua, 200, "physical", null);
  assert.equal(totalShield(ua), 0);
  assert.equal(ally.shield, 25 + 25);
  assert.equal(wind(ua), 0);
});
