import assert from "node:assert/strict";
import { test } from "node:test";
import { allPlugins } from "../content/index.ts";
import { BALANCE } from "../content/balance.ts";
import { applyStatus, kill } from "./combat.ts";
import { attack, attackTargets, fighterOpenings, chooseSummon, createGame, endTurn, pass, playSkill } from "./game.ts";
import { createHost, loadPlugin, type PluginHost, type World } from "./host.ts";
import { RULES } from "./rules.ts";
import { isTempCard, type Card, type Side, type Unit } from "./types.ts";

// The owner's role changes of 2026-12-02: the mage's temporary card is free at 70% power, the marksman brings a temporary
// basic-attack card, and a tank pulls an enemy single-target skill aimed at an adjacent ally ("câu chiêu").

const contentHost = (): PluginHost => {
  const host = createHost();
  for (const plugin of allPlugins) loadPlugin(host, plugin);
  return host;
};

/** A game where A summons `a` and B summons `b` into the middle lane; A's first turn has begun. */
const duel = (a: string, b: string): { world: World; ua: Unit; ub: Unit } => {
  const world = createGame(contentHost(), { seed: 7, rosters: { A: [a], B: [b] } });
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

const give = (world: World, side: Side, card: Omit<Extract<Card, { kind: "skill" }>, "cid" | "kind">): string => {
  const cid = `test-${world.state.nextId++}`;
  world.state.players[side].hand.push({ cid, kind: "skill", ...card });
  return cid;
};

const resolveAll = (world: World): void => {
  while (world.state.chain.length > 0) pass(world, world.state.priority ?? world.state.turn);
};

test("fighter rolls once per turn, one full hit, no manual free action", () => {
  assert.equal(RULES.fighterOpeningChance, 0.5);
  for (const [seed, success] of [[7, true], [1, false]] as const) {
    const { world, ua, ub } = duel("sangrath", "sylvaren");
    resolveAll(world);
    ua.hp = ua.base.maxHp;
    ua.base.attackSpeed = 3;
    ub.hp = ub.base.maxHp;
    ub.base.armor = 0;
    ua.cardlessUsed = false;
    world.state.rngSeed = seed;
    const count = world.state.players.A.hand.length;
    fighterOpenings(world, "A");
    const rng = world.state.rngSeed;
    fighterOpenings(world, "A");
    assert.equal(world.state.rngSeed, rng);
    assert.equal(world.state.chain.length, success ? 1 : 0);
    if (success) assert.equal(world.state.priority, "B");
    resolveAll(world);
    assert.equal(ub.base.maxHp - ub.hp, success ? 81 : 0);
    assert.equal(world.state.players.A.hand.length, count);
    assert.throws(() => attack(world, "A", ua.uid, ub.uid, null), /đầu lượt/);
    ub.lane = 1;
    assert.deepEqual(attackTargets(world, ua), []);
    assert.deepEqual(attackTargets(world, { ...ua, role: "marksman" }), [ub]);
  }
});

test("mage temporary card (owner, 2026-12-02): the real card is marked free at RULES.mageTempPower", () => {
  assert.equal(RULES.mageTempCost, 0);
  assert.equal(RULES.mageTempPower, 0.7);
  const { world } = duel("mirri", "valbrand");
  const temp = world.state.players.A.hand.find((c) => c.kind === "skill" && c.temp && c.heroId === "mirri");
  assert.ok(temp && temp.kind === "skill");
  assert.equal(temp.fixedCost, RULES.mageTempCost);
  assert.equal(temp.power, RULES.mageTempPower);
  assert.equal(temp.tempUntil, "B");
});

test("mage temporary card: Mirri's Q costs 0 mana and deals 70% of the same Q from a lasting card", () => {
  const loss = (temp: boolean): { dealt: number; paid: number } => {
    const { world, ua: mirri, ub: valbrand } = duel("mirri", "valbrand");
    const player = world.state.players.A;
    const cid = give(world, "A", temp ? { skillId: "mirri.q", heroId: "mirri", temp: true, tempUntil: "B", fixedCost: RULES.mageTempCost, power: RULES.mageTempPower } : { skillId: "mirri.q", heroId: "mirri" });
    const [mana, hp] = [player.mana, valbrand.hp];
    playSkill(world, "A", cid, mirri.uid, [valbrand.uid]);
    const paid = mana - player.mana;
    assert.equal(world.state.chain.at(-1)?.amp, temp ? RULES.mageTempPower : undefined);
    resolveAll(world);
    return { dealt: hp - valbrand.hp, paid };
  };
  const plain = loss(false);
  const free = loss(true);
  assert.equal(plain.paid, BALANCE.mirri.q0);
  assert.equal(free.paid, 0);
  assert.ok(plain.dealt > 0);
  assert.ok(Math.abs(free.dealt - plain.dealt * RULES.mageTempPower) <= 1, `${free.dealt} vs 70% of ${plain.dealt}`);
});

test("mage temporary card: a skill not playable now (cost function null) stays refused, free or not", () => {
  const { world, ua: mirri } = duel("mirri", "valbrand");
  // Ravessa's Q needs an enemy opposite her: in lane 0 she has none.
  const ravessa = addUnit(world, "A", "ravessa", 0);
  const cid = give(world, "A", { skillId: "ravessa.q", heroId: "ravessa", temp: true, tempUntil: "B", fixedCost: 0, power: 0.7 });
  assert.throws(() => playSkill(world, "A", cid, ravessa.uid, []), /chưa dùng được/);
  assert.ok(mirri);
});

test("marksman temporary attack card: one per living marksman at its side's turn start; any hero plays it; it never counts, vanishes after use and at the end of the opponent's next turn", () => {
  assert.equal(RULES.marksmanTempAttack, 1);
  const { world, ua: krillmaw } = duel("krillmaw", "valbrand");
  const a = world.state.players.A;
  const temps = () => a.hand.filter((c) => c.kind === "attack" && c.temp);
  // A's first turn began: Krillmaw's card is in the hand, lasting until the end of B's next turn.
  assert.equal(temps().length, 1);
  const first = temps()[0]!;
  assert.ok(first.kind === "attack" && first.tempUntil === "B" && isTempCard(first));
  // Any hero plays it: a fighter of A in lane 1 attacks the enemy opposite with it; it vanishes, no graveyard.
  const valbrandA = addUnit(world, "A", "valbrand", 1);
  const foe = addUnit(world, "B", "borvik", 1);
  attack(world, "A", valbrandA.uid, foe.uid, first.cid);
  resolveAll(world);
  assert.ok(!a.hand.includes(first));
  assert.ok(!a.grave.some((c) => c.cid === first.cid), "a temporary card vanishes after use");
  // An unused one: never counts for the hand limit, survives A's End Phase, vanishes at the end of B's turn.
  a.hand = [...Array.from({ length: RULES.handLimit }, (_, i): Card => ({ cid: `l-${i}`, kind: "attack" })), { cid: "tmp", kind: "attack", temp: true, tempUntil: "B" }];
  endTurn(world, "A");
  assert.equal(world.state.pendingDiscard, null, "the temporary card does not count");
  assert.ok(a.hand.some((c) => c.cid === "tmp"));
  assert.equal(world.state.turn, "B");
  endTurn(world, "B");
  assert.ok(!a.hand.some((c) => c.cid === "tmp"), "gone at the end of the opponent's turn");
  // Round 2 opens with B; B's next turn waits in the Draw Phase. A dead marksman brings nothing next turn.
  kill(world, krillmaw, null);
  world.state.players.B.hand = [];
  resolveAll(world);
  endTurn(world, "B");
  assert.equal(world.state.turn, "A");
  assert.equal(temps().length, 0);
});

/** Mirri (A, lane 2) against Valbrand (B, lane 2) with Borvik, a tank of B, in `tankLane`. */
const pullSetup = (tankLane: 0 | 1 | 3 | 4) => {
  const { world, ua: mirri, ub: valbrand } = duel("mirri", "valbrand");
  world.state.players.A.mana = 200;
  const borvik = addUnit(world, "B", "borvik", tankLane);
  const q = () => give(world, "A", { skillId: "mirri.q", heroId: "mirri" });
  return { world, mirri, valbrand, borvik, q };
};

test("tank pull (owner, 2026-12-02): an enemy single-target skill on an ally in the next lane goes to the tank when played, once per turn", () => {
  const { world, mirri, valbrand, borvik, q } = pullSetup(1);
  playSkill(world, "A", q(), mirri.uid, [valbrand.uid]);
  assert.deepEqual(world.state.chain.at(-1)?.targetUids, [borvik.uid], "the chain shows the tank as the target");
  assert.ok(world.state.log.some((l) => l.includes("câu chiêu Chưởng Bùa về mình")));
  const castAt = world.state.log.findIndex((l) => l.includes("dùng Chưởng Bùa"));
  const pullAt = world.state.log.findIndex((l) => l.includes("câu chiêu Chưởng Bùa"));
  assert.ok(castAt >= 0 && pullAt > castAt, "the log tells the cast first, then the pull that answers it");
  resolveAll(world);
  assert.equal(valbrand.hp, valbrand.base.maxHp);
  assert.ok(borvik.hp < borvik.base.maxHp);
  // A second skill in the same turn is not pulled.
  playSkill(world, "A", q(), mirri.uid, [valbrand.uid]);
  assert.deepEqual(world.state.chain.at(-1)?.targetUids, [valbrand.uid]);
  resolveAll(world);
  // The pull is back at the start of B's own turn.
  endTurn(world, "A");
  assert.equal(world.state.turn, "B");
  assert.equal(borvik.pullUsed, undefined);
});

test("tank pull: not from a lane that is not next to the ally, not when dead or untargetable, not for area skills", () => {
  // Not adjacent (lane 4 vs lane 2).
  {
    const { world, mirri, valbrand, borvik, q } = pullSetup(4);
    playSkill(world, "A", q(), mirri.uid, [valbrand.uid]);
    assert.deepEqual(world.state.chain.at(-1)?.targetUids, [valbrand.uid]);
    assert.equal(borvik.pullUsed, undefined);
  }
  // Dead.
  {
    const { world, mirri, valbrand, borvik, q } = pullSetup(1);
    kill(world, borvik, null);
    playSkill(world, "A", q(), mirri.uid, [valbrand.uid]);
    assert.deepEqual(world.state.chain.at(-1)?.targetUids, [valbrand.uid]);
  }
  // Untargetable (the Shroud spell's status).
  {
    const { world, mirri, valbrand, borvik, q } = pullSetup(3);
    applyStatus(world, borvik, "shroud", 2);
    playSkill(world, "A", q(), mirri.uid, [valbrand.uid]);
    assert.deepEqual(world.state.chain.at(-1)?.targetUids, [valbrand.uid]);
    assert.equal(borvik.pullUsed, undefined);
  }
  // An area skill: Borvik of A casts Avalanche (all enemies) on B, whose tank Solenne stands next to Valbrand.
  {
    const { world, ua: borvikA } = duel("borvik", "valbrand");
    world.state.players.A.mana = 200;
    const solenne = addUnit(world, "B", "solenne", 1);
    playSkill(world, "A", give(world, "A", { skillId: "borvik.r", heroId: "borvik" }), borvikA.uid, []);
    assert.deepEqual(world.state.chain.at(-1)?.targetUids, []);
    assert.equal(solenne.pullUsed, undefined);
  }
  // The tank itself as the target: nothing to pull, the pull stays.
  {
    const { world, mirri, borvik, q } = pullSetup(1);
    playSkill(world, "A", q(), mirri.uid, [borvik.uid]);
    assert.deepEqual(world.state.chain.at(-1)?.targetUids, [borvik.uid]);
    assert.equal(borvik.pullUsed, undefined);
  }
});
