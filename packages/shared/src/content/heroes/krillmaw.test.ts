import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveSkill } from "../../engine/cast.ts";
import { applyStatus, emit, kill, summonToken } from "../../engine/combat.ts";
import { attack, chooseDraw, chooseSummon, createGame, endTurn, pass } from "../../engine/game.ts";
import { createHost, loadPlugin, type World } from "../../engine/host.ts";
import type { SkillModule } from "../../engine/skill.ts";
import type { Side, Unit } from "../../engine/types.ts";
import { allPlugins } from "../index.ts";
import { HUNGER, TORRENT } from "./krillmaw.ts";

const targetSkill = (slot: "Q" | "E" | "R"): SkillModule => ({
  id: `target.${slot}`, slot, name: "Target", cost: 0, speed: "normal", target: { kind: "self" }, resolve: () => {},
});

/** Standard balance target, without another hero's passive affecting the measurements. */
const duel = (heroId = "krillmaw"): { world: World; ua: Unit; ub: Unit } => {
  const host = createHost();
  for (const plugin of allPlugins) loadPlugin(host, plugin);
  loadPlugin(host, { id: "krillmaw-test", heroes: [{
    id: "target", name: "Target", role: "fighter", damageType: "physical",
    stats: { maxHp: 420, ad: 70, ap: 0, armor: 32, mr: 32 },
    skills: { Q: targetSkill("Q"), E: targetSkill("E"), R: targetSkill("R") },
  }] });
  const world = createGame(host, { seed: 7, rosters: { A: [heroId], B: ["target"] } });
  chooseSummon(world, "A", { heroId, lane: 2 });
  chooseSummon(world, "B", { heroId: "target", lane: 2 });
  const [ua, ub] = world.state.units as [Unit, Unit];
  return { world, ua, ub };
};

const addTarget = (world: World, side: Side, lane: 0 | 1 | 3 | 4, maxHp = 420): Unit => {
  const unit: Unit = {
    uid: `t-${world.state.nextId++}`, heroId: "target", side, lane, role: "fighter", damageType: "physical",
    base: { maxHp, ad: 70, ap: 0, armor: 32, mr: 32 }, hp: maxHp, shield: 0,
    statuses: [], stacks: {}, respawnRound: null, cardlessUsed: false,
  };
  world.state.units.push(unit);
  return unit;
};

const basicAttack = (world: World, attacker: Unit, target: Unit, temporary = false): void => {
  let cid: string;
  if (temporary) {
    const card = world.state.players[attacker.side].hand.find((c) => c.kind === "attack" && c.temp);
    assert.ok(card, "use the marksman's engine-generated temporary card");
    cid = card.cid;
  } else {
    cid = `atk-${world.state.nextId++}`;
    world.state.players[attacker.side].hand.push({ cid, kind: "attack" });
  }
  attack(world, attacker.side, attacker.uid, target.uid, cid);
  pass(world, target.side);
  pass(world, attacker.side);
  if (temporary) {
    assert.ok(!world.state.players[attacker.side].hand.some((c) => c.cid === cid));
    assert.ok(!world.state.players[attacker.side].grave.some((c) => c.cid === cid));
  }
};

test("Hunger grows only in his side's Standby, with no cap", () => {
  const { world, ua } = duel();
  assert.equal(ua.stacks[HUNGER], 1);
  ua.stacks[HUNGER] = 1000;
  emit(world, { type: "turnStart", side: "A" });
  emit(world, { type: "standby", side: "B" });
  assert.equal(ua.stacks[HUNGER], 1000);
  emit(world, { type: "standby", side: "A" });
  assert.equal(ua.stacks[HUNGER], 1001);
});

test("Hunger gains from allied and enemy deaths, downed retains it, dead Krillmaw gains nothing", () => {
  const { world, ua, ub } = duel();
  const ally = addTarget(world, "A", 1);
  kill(world, ub, ua);
  kill(world, ally, ub);
  assert.equal(ua.stacks[HUNGER], 3);
  kill(world, ua, null);
  assert.equal(ua.stacks[HUNGER], 6, "downed adds p6, not another p2");
  emit(world, { type: "standby", side: "A" });
  kill(world, addTarget(world, "B", 3), null);
  assert.equal(ua.stacks[HUNGER], 6);
});

test("Crit multiplies all Hunger gains and never makes his attacks crit", () => {
  const { world, ua, ub } = duel();
  ua.base.crit = 1;
  emit(world, { type: "standby", side: "A" });
  assert.equal(ua.stacks[HUNGER], 4, "1 + 3 from Standby");
  basicAttack(world, ua, ub);
  assert.equal(420 - ub.hp, 100, "(115.5 + 4 * 4.1) / 1.32, with no crit multiplier");
  kill(world, ub, ua);
  assert.equal(ua.stacks[HUNGER], 7);
  kill(world, ua, null);
  assert.equal(ua.stacks[HUNGER], 16);
});

test("Temporary attack card receives Hunger on every hit", () => {
  const { world, ua, ub } = duel();
  ua.stacks[HUNGER] = 8;
  ua.base.attackSpeed = 2;
  basicAttack(world, ua, ub, true);
  assert.equal(420 - ub.hp, 224, "two hits, each (115.5 + 8 * (0.005 * 420 + 2)) / 1.32");
});

test("Fractional Crit rolls whole Hunger gains instead of rounding or storing fractions", () => {
  const { world, ua } = duel();
  ua.base.crit = 0.25; // 1.5 Hunger: one guaranteed, one with 50% probability.
  const gains = new Set<number>();
  for (let seed = 1; seed <= 20; seed++) {
    world.state.rngSeed = seed;
    const before = ua.stacks[HUNGER] ?? 0;
    emit(world, { type: "standby", side: "A" });
    gains.add((ua.stacks[HUNGER] ?? 0) - before);
  }
  assert.deepEqual([...gains].sort(), [1, 2]);
});

test("E splashes on a shielded hit, but a missed attack grants no Hunger damage or splash", () => {
  const { world, ua, ub } = duel();
  const other = addTarget(world, "B", 1);
  ua.stacks[HUNGER] = 8;
  ub.shield = 500;
  resolveSkill(world, ua, "krillmaw.e", "own", [ua]);
  basicAttack(world, ua, ub, true);
  assert.equal(ub.hp, 420);
  assert.equal(ub.shield, 384);
  assert.equal(other.hp, 383);
  applyStatus(world, ua, "blind", 1);
  basicAttack(world, ua, ub);
  assert.equal(ub.shield, 384);
  assert.equal(other.hp, 383);
});

test("E temporary attack splashes every other living enemy hero with their own max-HP Hunger bonus", () => {
  const { world, ua, ub } = duel();
  const others = [addTarget(world, "B", 0, 500), addTarget(world, "B", 1, 340), addTarget(world, "B", 3, 550)];
  const dead = addTarget(world, "B", 4);
  kill(world, dead, null);
  const ally = addTarget(world, "A", 1);
  const token = summonToken(world, ub, { kind: "test-token", maxHp: 500 });
  ua.stacks[HUNGER] = 8;
  resolveSkill(world, ua, "krillmaw.e", "own", [ua]);
  basicAttack(world, ua, ub, true);
  assert.equal(420 - ub.hp, 116);
  assert.deepEqual(others.map((u) => u.base.maxHp - u.hp), [40, 34, 42]);
  assert.equal(ally.hp, 420);
  assert.equal(dead.hp, 0);
  assert.equal(token.hp, 500, "summon slot is not an enemy hero or an opposite lane");
});

test("E splashes once per attack hit, without recursively splashing", () => {
  const { world, ua, ub } = duel();
  const other = addTarget(world, "B", 1);
  ua.stacks[HUNGER] = 8;
  ua.base.attackSpeed = 2;
  resolveSkill(world, ua, "krillmaw.e", "own", [ua]);
  basicAttack(world, ua, ub);
  assert.equal(420 - ub.hp, 232);
  assert.equal(420 - other.hp, 74);
});

test("E lasts two of his own turns, including the cast turn", () => {
  const { world, ua } = duel();
  world.state.players.A.hand = [];
  world.state.players.B.hand = [];
  resolveSkill(world, ua, "krillmaw.e", "own", [ua]);
  endTurn(world, "A");
  assert.equal(ua.statuses.find((s) => s.id === TORRENT)?.turns, 1);
  endTurn(world, "B");
  chooseDraw(world, "B", { kind: "deck" });
  assert.equal(ua.statuses.find((s) => s.id === TORRENT)?.turns, 1);
  endTurn(world, "B");
  chooseDraw(world, "A", { kind: "deck" });
  endTurn(world, "A");
  assert.ok(!ua.statuses.some((s) => s.id === TORRENT));
});

test("Q deals physical damage then applies the shared shred for two target turns", () => {
  const { world, ua, ub } = duel();
  ua.stacks[HUNGER] = 8;
  resolveSkill(world, ua, "krillmaw.q", "own", [ub]);
  assert.equal(420 - ub.hp, 149, "Q itself is not boosted by Hunger or its own shred");
  assert.equal(ub.statuses.find((s) => s.id === "shred")?.turns, 2);
  const before = ub.hp;
  basicAttack(world, ua, ub);
  assert.equal(before - ub.hp, 121, "Hunger attack uses 30% less armor");
});

test("R uses max HP and Hunger, with p2 plus r5 Hunger on a kill", () => {
  const { world, ua, ub } = duel();
  ua.stacks[HUNGER] = 8;
  resolveSkill(world, ua, "krillmaw.r", "own", [ub]);
  assert.equal(420 - ub.hp, 224);
  ub.hp = 320;
  resolveSkill(world, ua, "krillmaw.r", "own", [ub]);
  assert.equal(320 - ub.hp, 224, "missing HP does not change R damage");
  ub.hp = 1;
  ua.base.crit = 0.5;
  resolveSkill(world, ua, "krillmaw.r", "own", [ub]);
  assert.equal(ua.stacks[HUNGER], 16, "(r5 + p2) * (1 + p5 * crit)");
  const fresh = addTarget(world, "B", 1);
  ua.stacks[HUNGER] = 30;
  resolveSkill(world, ua, "krillmaw.r", "own", [fresh]);
  assert.equal(420 - fresh.hp, 259, "late finisher scales with Hunger");
});

test("Borrowed R feeds nobody, borrowed E has splash but no Hunger", () => {
  const { world, ua, ub } = duel("mirri");
  resolveSkill(world, ua, "krillmaw.r", "copied", [ub]);
  assert.equal(420 - ub.hp, 202);
  ub.hp = 1;
  resolveSkill(world, ua, "krillmaw.r", "copied", [ub]);
  assert.equal(ua.stacks[HUNGER], undefined);
  const primary = addTarget(world, "B", 1);
  const other = addTarget(world, "B", 3);
  ua.lane = 1;
  resolveSkill(world, ua, "krillmaw.e", "stolen", [ua]);
  basicAttack(world, ua, primary);
  assert.equal(420 - other.hp, 8);
});

test("Q and E added damage are within 10% at 8 Hunger over two attacks on three standard targets", () => {
  const measure = (torrent: boolean): number => {
    const { world, ua, ub } = duel();
    const enemies = [ub, addTarget(world, "B", 1), addTarget(world, "B", 3)];
    ua.stacks[HUNGER] = 8;
    if (torrent) resolveSkill(world, ua, "krillmaw.e", "own", [ua]);
    basicAttack(world, ua, ub, true);
    basicAttack(world, ua, ub);
    return enemies.reduce((sum, unit) => sum + 420 - unit.hp, 0);
  };
  const eValue = measure(true) - measure(false);
  const { world, ua, ub } = duel();
  resolveSkill(world, ua, "krillmaw.q", "own", [ub]);
  const qValue = 420 - ub.hp;
  assert.equal(qValue, 149);
  assert.equal(eValue, 156);
  assert.ok(Math.abs(qValue - eValue) / Math.max(qValue, eValue) <= 0.1);
  assert.ok(qValue >= 84 && qValue <= 168);
  assert.ok(eValue >= 84 && eValue <= 168);
});
