import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveSkill } from "../../engine/cast.ts";
import { applyStatus, dealDamage, hasStatus, removeStatus, summonToken } from "../../engine/combat.ts";
import { attack, chooseSummon, createGame, endTurn, pass, playSkill } from "../../engine/game.ts";
import { createHost, loadPlugin, type HeroDef, type PluginHost, type World } from "../../engine/host.ts";
import type { Lane } from "../../index.ts";
import type { Side, Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";
import { basePlugin } from "../base.ts";
import { mirri } from "./mirri.ts";
import { solenne } from "./solenne.ts";
import { random } from "../../engine/rng.ts";

const B = BALANCE.solenne;
const probe: HeroDef = {
  id: "solenne-test", name: "Probe", role: "fighter", damageType: "physical",
  stats: { maxHp: 10000, ad: 100, ap: 0, armor: 32, mr: 32 },
  skills: {
    Q: { id: "solenne-test.q", slot: "Q", name: "Single", speed: "normal", cost: 0, target: { kind: "oneEnemy" },
      resolve: (ctx) => { for (const target of ctx.targets) ctx.deal(target, 140, "true"); } },
    E: { id: "solenne-test.e", slot: "E", name: "Area", speed: "normal", cost: 0, target: { kind: "allEnemies" },
      resolve: (ctx) => { for (const target of ctx.targets) ctx.deal(target, 140, "true"); } },
    R: { id: "solenne-test.r", slot: "R", name: "Multi-hit", speed: "normal", cost: 0, target: { kind: "oneEnemy" },
      resolve: (ctx) => { for (let i = 0; i < 5; i++) for (const target of ctx.targets) ctx.deal(target, 10, "true"); } },
  },
};
const contentHost = (): PluginHost => {
  const host = createHost();
  loadPlugin(host, basePlugin);
  loadPlugin(host, { id: "solenne-test", heroes: [probe, solenne, mirri] });
  return host;
};
const duel = (a = "solenne", b = probe.id): { world: World; ua: Unit; ub: Unit } => {
  const world = createGame(contentHost(), { seed: 7, rosters: { A: [a], B: [b] } });
  chooseSummon(world, "A", { heroId: a, lane: 2 });
  chooseSummon(world, "B", { heroId: b, lane: 2 });
  const [ua, ub] = world.state.units as [Unit, Unit];
  return { world, ua, ub };
};
const addUnit = (world: World, side: Side, heroId: string, lane: Lane): Unit => {
  const hero = world.host.heroes.get(heroId);
  assert.ok(hero);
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
const settle = (world: World): void => {
  assert.ok(world.state.priority);
  pass(world, world.state.priority);
  assert.ok(world.state.priority);
  pass(world, world.state.priority);
};
const stunTurns = (unit: Unit): number | undefined => unit.statuses.find((s) => s.id === "stun")?.turns;
const answerE = (world: World, caster: Unit): void =>
  playSkill(world, caster.side, giveSkill(world, caster.side, "solenne.e", caster.heroId), caster.uid);

/** Puts the game's RNG on the first seed whose next rolls satisfy `ok` (rolls in order), so a test can force hits and misses. */
const seedFor = (world: World, n: number, ok: (roll: (i: number) => number) => boolean): void => {
  for (let seed = 1; seed < 5000; seed++) {
    const replay = { ...world.state, rngSeed: seed };
    const rolls = Array.from({ length: n }, () => random(replay));
    if (ok((i) => rolls[i] ?? 1)) {
      world.state.rngSeed = seed;
      return;
    }
  }
  assert.fail("no seed found");
};
/** Solenne's own chance to stun per hit: twice the allies' chance. */
const own = B.p1 * B.p4;
/** Records the damage `from` deals to `to` (through the probe hero's passive, carried by `to`). */
const hitsOn = (world: World, from: Unit, to: Unit): number[] => {
  const amounts: number[] = [];
  world.host.heroes.set(probe.id, { ...probe, passive: { onEvent: (_w, carrier, event) => {
    if (carrier === to && event.type === "damageDealt" && event.source === from && event.target === to) amounts.push(event.amount);
  } } });
  return amounts;
};

test("Sunrise Bash is Quick: a sure stun on the opposite hero, no roll and no damage", () => {
  const { world, ua, ub } = duel();
  const neighbor = addUnit(world, "B", probe.id, 1);
  assert.equal(world.host.skills.get("solenne.q")?.speed, "quick");
  const seed = world.state.rngSeed;
  resolveSkill(world, ua, "solenne.q", "own", []);
  assert.equal(stunTurns(ub), B.q1);
  assert.equal(ub.hp, ub.base.maxHp);
  assert.equal(stunTurns(neighbor), undefined);
  assert.equal(world.state.rngSeed, seed, "a whole-turn stun rolls nothing");
});

test("Dawn Riposte answers an attack with three stabs that scale with max HP; each stab rolls the passive", () => {
  const { world, ua, ub } = duel(probe.id, "solenne");
  const stabs = hitsOn(world, ub, ua);
  // all three rolls miss even at her doubled chance: the attack still lands
  seedFor(world, 3, (r) => [0, 1, 2].every((i) => r(i) >= own));
  const seed = world.state.rngSeed;
  attack(world, "A", ua.uid, ub.uid, giveAttack(world, "A"));
  answerE(world, ub);
  settle(world);
  const per = Math.round(ub.base.maxHp * B.e2);
  assert.equal(per, 15, "500 HP gives 15 per stab");
  assert.equal(stabs.length, B.e1);
  for (const amount of stabs) assert.equal(amount, Math.round((per * 100) / (100 + ua.base.armor)));
  assert.equal(stunTurns(ua), undefined);
  assert.ok(ub.hp < ub.base.maxHp, "no stun: the answered attack resolves");
  const replay = { ...world.state, rngSeed: seed };
  for (let i = 0; i < B.e1; i++) random(replay);
  assert.ok(world.state.rngSeed !== seed, "the stabs rolled");
});

test("A Dawn Riposte stab that stuns makes the answered attack fail", () => {
  const { world, ua, ub } = duel(probe.id, "solenne");
  // the second stab's roll lies between the ally chance and her doubled chance: only her own hit can stun on it
  seedFor(world, 3, (r) => r(0) >= own && r(1) >= B.p1 && r(1) < own && r(2) >= own);
  attack(world, "A", ua.uid, ub.uid, giveAttack(world, "A"));
  answerE(world, ub);
  settle(world);
  assert.equal(stunTurns(ua), B.p2);
  assert.equal(ub.hp, ub.base.maxHp);
});

test("Dawn Riposte is illegal without a single-target link aimed at her, or against area/trigger/spell links", () => {
  const { world, ua, ub } = duel(probe.id, "solenne");
  assert.throws(() => answerE(world, ub));
  playSkill(world, "A", giveSkill(world, "A", probe.skills.E.id, probe.id), ua.uid);
  assert.throws(() => answerE(world, ub));
  settle(world);
  const cost = world.host.skills.get("solenne.e")?.cost;
  assert.equal(typeof cost, "function");
  if (typeof cost !== "function") return;
  world.state.chain = [{ side: "A", casterUid: ua.uid, skillId: probe.skills.Q.id, origin: "own", targetUids: [ub.uid] }];
  assert.equal(cost(world, ub, []), B.e0);
  for (const kind of ["trigger", "spell"] as const) {
    world.state.chain = [{ side: "A", casterUid: ua.uid, skillId: probe.skills.Q.id, origin: "own", targetUids: [ub.uid], [kind]: true }];
    assert.equal(cost(world, ub, []), null);
  }
});

test("Tank pull still redirects one adjacent single-target skill and enables E on the pulled link", () => {
  const { world, ua, ub } = duel(probe.id, "solenne");
  const ally = addUnit(world, "B", probe.id, 1);
  playSkill(world, "A", giveSkill(world, "A", probe.skills.Q.id, probe.id), ua.uid, [ally.uid]);
  assert.deepEqual(world.state.chain[0]?.targetUids, [ub.uid]);
  answerE(world, ub);
  settle(world);
  assert.equal(ally.hp, ally.base.maxHp);
  assert.ok(ua.hp < ua.base.maxHp, "the stabs landed on the pulled skill's caster");
});

test("Daybreak hits every enemy hero twice for a share of max HP and rolls the passive on all five, at twice the chance", () => {
  const { world, ua, ub } = duel();
  const foes = [ub, ...([0, 1, 3, 4] as const).map((lane) => addUnit(world, "B", probe.id, lane))];
  for (const foe of foes) foe.base.mr = 0;
  const token = summonToken(world, ub, { kind: "test-token", maxHp: 100 });
  world.state.rngSeed = 11;
  const replay = { ...world.state };
  const rolls = Array.from({ length: 2 * foes.length }, () => random(replay));
  resolveSkill(world, ua, "solenne.r", "own", []);
  assert.equal(world.state.rngSeed, replay.rngSeed, "one roll per hit: two on each of the five enemies");
  const per = Math.round(ua.base.maxHp * B.r2);
  assert.equal(per, 20);
  foes.forEach((foe, i) => {
    const first = (rolls[i] ?? 1) < own;
    const second = (rolls[foes.length + i] ?? 1) < own;
    // a stun from the first wave makes the second wave's hit take the passive's bonus
    assert.equal(foe.base.maxHp - foe.hp, 2 * per + (first ? Math.round(B.p3 * ua.base.maxHp) : 0), `foe ${i}`);
    assert.equal(stunTurns(foe), first || second ? B.p2 : undefined, `foe ${i}`);
  });
  assert.equal(token.hp, 100, "tokens are not heroes");
});

test("Dawnlight: allies roll at p1, Solenne's own hits at twice that; a stunned enemy takes +share of her max HP from every source", () => {
  const { world, ua, ub } = duel();
  const ally = addUnit(world, "A", probe.id, 1);
  seedFor(world, 2, (r) => r(0) >= B.p1 && r(0) < own && r(1) >= B.p1 && r(1) < own);
  dealDamage(world, ally, ub, 10, "true", null);
  assert.equal(stunTurns(ub), undefined, "an ally's roll between p1 and 2 x p1 misses");
  dealDamage(world, ua, ub, 10, "true", null);
  assert.equal(stunTurns(ub), B.p2, "the same roll stuns on Solenne's own hit");
  const bonus = B.p3 * ua.base.maxHp;
  assert.equal(bonus, 10);
  assert.equal(dealDamage(world, ally, ub, 100, "true", "x.other"), 100 + bonus);
  assert.equal(dealDamage(world, ua, ub, 100, "true", "x.own"), 100 + bonus);
  assert.equal(dealDamage(world, null, ub, 100, "true", "test-spell"), 100 + bonus);
  applyStatus(world, ally, "stun", 1);
  assert.equal(dealDamage(world, ub, ally, 100, "true", null), 100, "never on her own side");
  const token = summonToken(world, ub, { kind: "test-token", maxHp: 1000 });
  applyStatus(world, token, "stun", 1);
  assert.equal(dealDamage(world, ua, token, 100, "true", null), 100);
  ua.respawnRound = 4;
  assert.equal(dealDamage(world, ally, ub, 100, "true", null), 100, "a dead Solenne has no aura");
});

test("Dawnlight's budget is per target: a multi-hit on one enemy rolls three times, an area cast rolls on every enemy", () => {
  for (let seed = 1; seed <= 30; seed++) {
    const { world, ua: sol, ub: target } = duel();
    const ally = addUnit(world, "A", probe.id, 2);
    sol.lane = 1;
    const second = addUnit(world, "B", probe.id, 1);
    world.state.rngSeed = seed;
    const replay = { ...world.state };
    for (let i = 0; i < 3; i++) random(replay);
    resolveSkill(world, ally, probe.skills.R.id, "own", [target]);
    assert.equal(world.state.rngSeed, replay.rngSeed, "five hits on one target, three rolls");
    removeStatus(world, target, "stun");
    removeStatus(world, second, "stun");
    const area = { ...world.state };
    random(area);
    random(area);
    resolveSkill(world, ally, probe.skills.E.id, "own", []);
    assert.equal(world.state.rngSeed, area.rngSeed, "one roll on each enemy of an area cast");
    assert.equal(world.damageAction, undefined, "damage scope does not leak into the next action");
  }
});

test("Mirri copies Daybreak: two waves on every enemy scaled by Mirri's max HP, no Solenne passive", () => {
  const { world, ua, ub } = duel("mirri", "solenne");
  ub.pullUsed = true;
  const other = addUnit(world, "B", probe.id, 0);
  other.base.mr = 0;
  const seed = world.state.rngSeed;
  playSkill(world, "A", giveSkill(world, "A", "mirri.r", "mirri"), ua.uid, [ub.uid], []);
  settle(world);
  assert.equal(other.base.maxHp - other.hp, 2 * Math.round(ua.base.maxHp * B.r2));
  assert.equal(stunTurns(other), undefined);
  assert.equal(world.state.rngSeed, seed, "the copy carries no passive rolls");
});

test("Stolen and recycled Solenne skills: Q's stun is crowd control and a recycled Q does nothing", () => {
  const { world, ua, ub } = duel(probe.id, probe.id);
  resolveSkill(world, ua, "solenne.q", "stolen", []);
  assert.equal(stunTurns(ub), B.q1);
  removeStatus(world, ub, "stun");
  resolveSkill(world, ua, "solenne.q", "recycled", []);
  assert.equal(stunTurns(ub), undefined);
  assert.equal(ub.hp, ub.base.maxHp);
});

test("Dawnlight keeps separate nested cast budgets and restores the outer multi-hit budget", () => {
  const { world, ua, ub } = duel();
  const ally = addUnit(world, "A", probe.id, 1);
  const hits: { id: string; index: number; skill: string | null }[] = [];
  let nested = false;
  world.host.heroes.set(probe.id, { ...probe, passive: { onEvent: (_w, carrier, event) => {
    if (carrier !== ally || event.type !== "damageDealt" || event.source !== ally) return;
    hits.push({ id: event.actionId, index: event.hitIndex, skill: event.skillId });
    if (!nested) {
      nested = true;
      resolveSkill(world, ally, probe.skills.Q.id, "copied", [ub]);
    }
  } } });
  const replay = { ...world.state };
  for (let i = 0; i < 4; i++) random(replay);
  resolveSkill(world, ally, probe.skills.R.id, "own", [ub]);
  const outer = hits.filter((hit) => hit.skill === probe.skills.R.id);
  assert.deepEqual(outer.map((hit) => hit.index), [1, 2, 3, 4, 5]);
  assert.equal(new Set(outer.map((hit) => hit.id)).size, 1);
  assert.notEqual(hits[1]?.id, outer[0]?.id, "the nested copy has its own action");
  assert.equal(hits[1]?.index, 1);
  assert.equal(world.state.rngSeed, replay.rngSeed, "three outer rolls plus one inner roll");
  assert.equal(world.damageAction, undefined);
  assert.ok(ua.hp > 0);
});

test("Dawnlight does not roll for shields, friendly damage, tokens or source-less spells; downed Solenne stops it", () => {
  const { world, ua, ub } = duel();
  const seed = world.state.rngSeed;
  ub.shield = 100;
  dealDamage(world, ua, ub, 10, "true", null);
  dealDamage(world, ua, ua, 10, "true", null);
  dealDamage(world, null, ub, 10, "true", "test.spell");
  const token = summonToken(world, ub, { kind: "test", maxHp: 100 });
  dealDamage(world, ua, token, 10, "true", null);
  ua.respawnRound = 4;
  ub.shield = 0;
  dealDamage(world, ua, ub, 10, "true", null);
  assert.equal(world.state.rngSeed, seed);
});
