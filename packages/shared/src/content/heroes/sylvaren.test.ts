import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveSkill } from "../../engine/cast.ts";
import { applyStatus, detonateSlotMarks, hasStatus, kill, mitigate, placeSlotMark, removeStatus, swapLanes } from "../../engine/combat.ts";
import type { GameEvent } from "../../engine/events.ts";
import { attack, chooseSummon, createGame, endTurn as endTurnRaw, pass, playSkill, skillCost, chooseDraw, discardCards } from "../../engine/game.ts";
import { createHost, getSkill, loadPlugin, type PluginHost, type World } from "../../engine/host.ts";
import { RULES } from "../../engine/rules.ts";
import type { Side, Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";
import { basePlugin } from "../base.ts";
import { spellsPlugin } from "../spells.ts";
import { PINNED, pinned } from "./brannoch.ts";
import { lirien } from "./lirien.ts";
import { mirri } from "./mirri.ts";
import { SEEDLING_ARROW, sylvaren } from "./sylvaren.ts";


/**
 * Ends a side's turn (discarding its first lasting cards when the End Phase asks for it, hand limit 6); when the next turn
 * waits in its Draw Phase (owner, 2026-12-02), takes the `deck` choice so the turn goes on as the old "draw 1" did (also for a
 * turn still waiting there, after a summon round).
 */
const endTurn = (world: World, side: Side): void => {
  if (world.state.step === "draw" && world.state.turn === side) chooseDraw(world, side, { kind: "deck" });
  endTurnRaw(world, side);
  const pending = world.state.pendingDiscard;
  if (pending?.side === side) {
    const lasting = world.state.players[side].hand.filter((c) => !(c.kind === "skill" && c.temp));
    discardCards(world, side, lasting.slice(0, pending.count).map((c) => c.cid));
  }
  if (world.state.step === "draw" && !world.state.winner) chooseDraw(world, world.state.turn, { kind: "deck" });
};

const B = BALANCE.sylvaren;

const contentHost = (): PluginHost => {
  const host = createHost();
  loadPlugin(host, basePlugin);
  loadPlugin(host, spellsPlugin);
  loadPlugin(host, { id: "sylvaren-test-heroes", heroes: [sylvaren, lirien, mirri], statuses: [pinned] });
  return host;
};

/** A game where A summons `a` and B summons `b` into the middle lane, now in A's main phase. */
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

const giveAttack = (world: World, side: Side): string => {
  const cid = `atk-${world.state.nextId++}`;
  world.state.players[side].hand.push({ cid, kind: "attack" });
  return cid;
};

const giveSkill = (world: World, side: Side, skillId: string, heroId: string): string => {
  const cid = `skill-${world.state.nextId++}`;
  world.state.players[side].hand.push({ cid, kind: "skill", skillId, heroId });
  return cid;
};

/** Both sides pass on the open chain (the opponent of `first` first), so it resolves. */
const resolveChain = (world: World, first: Side): void => {
  pass(world, first === "A" ? "B" : "A");
  pass(world, first);
};

const basicAttack = (world: World, attacker: Unit, target: Unit): void => {
  attack(world, attacker.side, attacker.uid, target.uid, giveAttack(world, attacker.side));
  resolveChain(world, attacker.side);
};

/** Ends turns until `side`'s next turn has started (its Standby, where its slot marks detonate). */
const toNextTurnOf = (world: World, side: Side): void => {
  do endTurn(world, world.state.turn);
  while (world.state.turn !== side);
};

/** Physical damage a mark of `amount` deals to `target` (no shield, no hooks). */
const physical = (target: Unit, amount: number): number => Math.round(mitigate(target, amount, "physical"));

const marks = (world: World) => world.state.slotMarks ?? [];

test("Seedling Arrows: a basic attack deals nothing now, leaves a mark on the target's slot, and it detonates at his side's next Standby", () => {
  const { world, ua: sylvaren, ub: lirien } = duel("sylvaren", "lirien");
  basicAttack(world, sylvaren, lirien);
  assert.equal(lirien.hp, lirien.base.maxHp, "no damage when the arrow is shot");
  const amount = B.stats.ad * RULES.roleAttack.marksman * B.p1;
  assert.deepEqual(
    marks(world).map((m) => [m.side, m.lane, m.amount, m.type, m.skillId, m.source]),
    [["A", 2, amount, "physical", SEEDLING_ARROW, "passive"]],
    "a public mark on B's slot of lane 2, its damage fixed now",
  );
  endTurn(world, "A");
  assert.equal(world.state.turn, "B");
  assert.equal(lirien.hp, lirien.base.maxHp, "the enemy's Standby does not detonate it");
  toNextTurnOf(world, "A");
  assert.equal(lirien.base.maxHp - lirien.hp, physical(lirien, amount), "detonated in A's next Standby");
  assert.equal(marks(world).length, 0, "the mark is removed");
});

test("Thornshot places one mark of (q1 + q2 × AD) × p1; Q and passive detonate separately", () => {
  const { world, ua: sylvaren, ub: lirien } = duel("sylvaren", "lirien");
  playSkill(world, "A", giveSkill(world, "A", "sylvaren.q", "sylvaren"), sylvaren.uid, [lirien.uid]);
  resolveChain(world, "A");
  const q = (B.q1 + B.q2 * B.stats.ad) * B.p1;
  assert.equal(lirien.hp, lirien.base.maxHp);
  assert.deepEqual(marks(world).map((m) => [m.lane, m.amount, m.skillId]), [[2, q, "sylvaren.q"]], "one mark for Q");
  basicAttack(world, sylvaren, lirien);
  assert.equal(marks(world).length, 2, "the basic attack stacks a second mark on the same slot");
  toNextTurnOf(world, "A");
  const basic = B.stats.ad * RULES.roleAttack.marksman * B.p1;
  assert.equal(lirien.base.maxHp - lirien.hp, physical(lirien, q) + physical(lirien, basic));
  assert.equal(marks(world).length, 0);
});

test("the slot decides: moving out dodges, whoever stands there takes it, and a downed occupant fizzles", () => {
  const { world, ua: sylvaren, ub: lirien } = duel("sylvaren", "lirien");
  const mirri = addUnit(world, "B", "mirri", 3);
  resolveSkill(world, sylvaren, "sylvaren.q", "own", [lirien]);
  resolveSkill(world, sylvaren, "sylvaren.q", "own", [mirri]);
  assert.deepEqual(marks(world).map((m) => m.lane), [2, 3]);
  endTurn(world, "A");
  swapLanes(world, lirien, mirri); // Lirien steps into lane 3, Mirri into lane 2: each takes the other's mark.
  kill(world, mirri, null); // ...and Mirri dies: slot 2 now holds no living hero.
  toNextTurnOf(world, "A");
  const q = (B.q1 + B.q2 * B.stats.ad) * B.p1;
  assert.equal(lirien.base.maxHp - lirien.hp, physical(lirien, q), "Lirien took only the mark of the slot she stood in");
  assert.equal(marks(world).length, 0, "the mark on the downed occupant's slot fizzled and is gone too");
});

test("Verdant Volley plants three R marks without Root or lane lock, then detonates at next Standby; edges cover two", () => {
  const { world, ua: sylvaren, ub: lirien } = duel("sylvaren", "lirien");
  const left = addUnit(world, "B", "mirri", 1);
  const mirri = addUnit(world, "B", "mirri", 3);
  const outside = addUnit(world, "B", "mirri", 4);
  resolveSkill(world, sylvaren, "sylvaren.r", "own", []);
  const r = (B.r1 + B.r2 * B.stats.ad) * B.p1;
  assert.deepEqual(marks(world).map((m) => [m.lane, m.amount, m.source]), [[1, r, "R"], [2, r, "R"], [3, r, "R"]]);
  assert.equal(lirien.hp, lirien.base.maxHp);
  for (const target of [left, lirien, mirri]) {
    assert.equal(target.hp, target.base.maxHp, "the volley deals no immediate damage");
    assert.deepEqual(target.statuses, [], "the volley applies no control effects");
  }
  assert.equal(outside.statuses.length, 0);
  endTurn(world, "A");
  assert.equal(marks(world).length, 3, "the enemy's Standby does not detonate the volley");
  assert.equal(swapLanes(world, mirri, outside), true, "an enemy may leave the marked slot without cleansing");
  basicAttack(world, lirien, sylvaren);
  const events = observe(world, sylvaren);
  toNextTurnOf(world, "A");
  assert.deepEqual(events.filter((e) => e.type === "slotMarkDetonated").map((e) => [e.lane, e.markSource, e.amount]),
    [[1, "R", r], [2, "R", r], [3, "R", r]]);
  assert.equal(left.base.maxHp - left.hp, physical(left, r));
  assert.equal(lirien.base.maxHp - lirien.hp, physical(lirien, r));
  assert.equal(mirri.hp, mirri.base.maxHp, "moving out dodges the R mark");
  assert.equal(outside.base.maxHp - outside.hp, physical(outside, r), "the new occupant takes the R wave");
  for (const target of [left, lirien, mirri]) {
    assert.equal(hasStatus(target, "root"), false);
    assert.equal(hasStatus(target, PINNED), false);
  }
  assert.equal(marks(world).length, 0);

  const edge = addUnit(world, "A", "sylvaren", 0);
  world.state.slotMarks = [];
  resolveSkill(world, edge, "sylvaren.r", "own", []);
  assert.deepEqual(marks(world).map((m) => m.lane), [0, 1], "lane 0: its own slot and lane 1");
  const far = addUnit(world, "A", "sylvaren", 4);
  world.state.slotMarks = [];
  resolveSkill(world, far, "sylvaren.r", "own", []);
  assert.deepEqual(marks(world).map((m) => m.lane), [3, 4], "lane 4: lane 3 and its own slot");
});

test("Leafstep dashes into its chosen ally's lane, the ally takes 60% damage in the old lane, and traps the attacker's slot", () => {
  const { world, ua: sylvaren, ub: mirri } = duel("sylvaren", "mirri");
  const lirien = addUnit(world, "A", "lirien", 1);
  const leafstep = getSkill(world.host, "sylvaren.e");
  endTurn(world, "A");
  attack(world, "B", mirri.uid, sylvaren.uid, giveAttack(world, "B"));
  assert.equal(skillCost(world, leafstep, sylvaren, [sylvaren]), null, "not onto himself");
  assert.equal(skillCost(world, leafstep, sylvaren, [lirien]), B.e0);
  const movement = observe(world, sylvaren);
  playSkill(world, "A", giveSkill(world, "A", "sylvaren.e", "sylvaren"), sylvaren.uid, [lirien.uid]);
  resolveChain(world, "A");
  assert.equal(sylvaren.lane, 1);
  assert.equal(lirien.lane, 2);
  assert.deepEqual(movement.filter((e) => e.type === "unitMoved").map((e) => [e.unit.uid, e.from, e.to]),
    [[sylvaren.uid, 2, 1], [lirien.uid, 1, 2]]);
  assert.equal(sylvaren.hp, sylvaren.base.maxHp, "Sylvaren is not hit");
  // Mirri is a mage: her basic attack is 100% × 62 magic, × e1 on Lirien.
  const expected = Math.round(mitigate(lirien, 62 * B.e1, "magic"));
  assert.equal(lirien.base.maxHp - lirien.hp, expected);
  const amount = B.stats.ad * RULES.roleAttack.marksman * B.p1;
  assert.deepEqual(marks(world).map((m) => [m.ownerUid, m.side, m.lane, m.amount, m.type, m.skillId, m.source]),
    [[sylvaren.uid, "A", mirri.lane, amount, "physical", SEEDLING_ARROW, "passive"]]);
  assert.equal(mirri.hp, mirri.base.maxHp, "the trap deals no immediate damage");
  assert.ok([sylvaren, lirien, mirri].every((unit) => !hasStatus(unit, "root") && !hasStatus(unit, PINNED)),
    "the dash and trap apply neither Root nor lane lock");
  const events = observe(world, sylvaren);
  toNextTurnOf(world, "A");
  assert.deepEqual(slotWaves(events).map((e) => [e.markSource, e.amount, e.target]), [["passive", amount, mirri]]);
  assert.equal(mirri.base.maxHp - mirri.hp, physical(mirri, amount));
  assert.equal(marks(world).length, 0);
});

test("Leafstep answers a single-target skill with a trap on the caster's slot that joins the passive wave", () => {
  const { world, ua: sylvaren } = duel("sylvaren", "mirri");
  const attacker = addUnit(world, "B", "mirri", 4);
  const ally = addUnit(world, "A", "lirien", 1);
  attacker.hp = attacker.base.maxHp = 5000;
  sylvaren.base.ad += 20;
  resolveSkill(world, sylvaren, "sylvaren.q", "own", [attacker]);
  basicAttack(world, sylvaren, attacker);
  endTurn(world, "A");
  playSkill(world, "B", giveSkill(world, "B", "mirri.q", "mirri"), attacker.uid, [sylvaren.uid]);
  playSkill(world, "A", giveSkill(world, "A", "sylvaren.e", "sylvaren"), sylvaren.uid, [ally.uid]);
  resolveChain(world, "A");
  const amount = sylvaren.base.ad * RULES.roleAttack.marksman * B.p1;
  assert.deepEqual([sylvaren.lane, ally.lane, attacker.lane], [1, 2, 4]);
  assert.equal(sylvaren.hp, sylvaren.base.maxHp);
  assert.ok(ally.hp < ally.base.maxHp, "the ally still receives the redirected skill");
  assert.deepEqual(marks(world).map((m) => [m.lane, m.source, m.skillId]),
    [[4, "Q", "sylvaren.q"], [4, "passive", SEEDLING_ARROW], [4, "passive", SEEDLING_ARROW]]);
  assert.equal(marks(world).at(-1)?.amount, amount, "the trap uses Sylvaren's current passive-arrow damage");
  const events = observe(world, sylvaren);
  toNextTurnOf(world, "A");
  const waves = events.filter((e) => e.type === "slotMarkDetonated");
  const q = (B.q1 + B.q2 * sylvaren.base.ad) * B.p1;
  assert.deepEqual(waves.map((e) => [e.lane, e.markSource, e.amount]), [[4, "passive", amount * 2], [4, "Q", q]]);
  assert.deepEqual(hitsOn(events, attacker).map((e) => e.amount), [physical(attacker, amount * 2), physical(attacker, q)]);
  assert.equal(marks(world).length, 0);
});

test("Leafstep is only playable when an enemy link aims at Sylvaren", () => {
  const { world, ua: sylvaren, ub: mirri } = duel("sylvaren", "mirri");
  const lirien = addUnit(world, "A", "lirien", 1);
  const leafstep = getSkill(world.host, "sylvaren.e");
  assert.equal(skillCost(world, leafstep, sylvaren, [lirien]), null, "nothing on the chain");
  resolveSkill(world, sylvaren, "sylvaren.e", "own", [lirien]);
  assert.equal(marks(world).length, 0, "without an answered enemy link there is no slot to trap");
  assert.deepEqual([sylvaren.lane, lirien.lane], [2, 1], "no dash without an answered link");
  endTurn(world, "A");
  attack(world, "B", mirri.uid, sylvaren.uid, giveAttack(world, "B"));
  world.state.chain[0]!.targetUids = [lirien.uid]; // the attack now aims at Lirien, not at him
  assert.equal(skillCost(world, leafstep, sylvaren, [lirien]), null);
});

for (const locked of ["caster", "ally"] as const) test(`Leafstep refuses a lane-locked ${locked} and rechecks the dash at resolution`, () => {
  const { world, ua: archer, ub: attacker } = duel("sylvaren", "mirri");
  const ally = addUnit(world, "A", "lirien", 1);
  endTurn(world, "A");
  attack(world, "B", attacker.uid, archer.uid, giveAttack(world, "B"));
  const target = locked === "caster" ? archer : ally;
  applyStatus(world, target, PINNED, 1);
  assert.equal(skillCost(world, getSkill(world.host, "sylvaren.e"), archer, [ally]), null);
  removeStatus(world, target, PINNED);
  playSkill(world, "A", giveSkill(world, "A", "sylvaren.e", "sylvaren"), archer.uid, [ally.uid]);
  applyStatus(world, target, PINNED, 1);
  resolveChain(world, "A");
  assert.deepEqual([archer.lane, ally.lane], [2, 1]);
  assert.equal(ally.hp, ally.base.maxHp);
  assert.ok(archer.hp < archer.base.maxHp, "the failed dash leaves the original hit intact");
  assert.equal(marks(world).length, 0);
});

test("Verdant Volley respects partial dodge and recycled casts retain marks without control", () => {
  const { world, ua: archer, ub: target } = duel("sylvaren", "lirien");
  const dodged = addUnit(world, "B", "mirri", 1);
  const adjacent = addUnit(world, "B", "mirri", 3);
  resolveSkill(world, archer, "sylvaren.r", "own", [target, adjacent], [], 1, { fixedTargets: true });
  assert.deepEqual(marks(world).map((m) => m.lane), [2, 3]);
  assert.equal(dodged.statuses.length, 0);
  for (const unit of [target, adjacent]) {
    assert.deepEqual(unit.statuses, [], "an ordinary volley applies no control effects");
  }
  world.state.slotMarks = [];
  resolveSkill(world, archer, "sylvaren.r", "recycled", []);
  assert.deepEqual(marks(world).map((m) => m.lane), [1, 2, 3]);
  assert.ok([dodged, target, adjacent].every((unit) => !hasStatus(unit, "root") && !hasStatus(unit, PINNED)));
});

test("Q and E stay within 10% at the standard 140 true-damage / 32 armor benchmark", () => {
  const { world, ua: archer, ub: attacker } = duel("sylvaren", "mirri");
  const ally = addUnit(world, "A", "lirien", 1);
  attacker.base.armor = 32;
  resolveSkill(world, archer, "sylvaren.q", "own", [attacker]);
  detonateSlotMarks(world, "A");
  const q = attacker.base.maxHp - attacker.hp;
  attacker.hp = attacker.base.maxHp;
  world.host.skills.set("test.benchmark", {
    id: "test.benchmark", slot: "Q", name: "Benchmark", speed: "normal", cost: 0,
    target: { kind: "oneEnemy" }, resolve: (ctx) => { for (const target of ctx.targets) ctx.deal(target, 140, "true"); },
  });
  endTurn(world, "A");
  playSkill(world, "B", giveSkill(world, "B", "test.benchmark", "mirri"), attacker.uid, [archer.uid]);
  playSkill(world, "A", giveSkill(world, "A", "sylvaren.e", "sylvaren"), archer.uid, [ally.uid]);
  resolveChain(world, "A");
  detonateSlotMarks(world, "A");
  const e = 140 - (ally.base.maxHp - ally.hp) + attacker.base.maxHp - attacker.hp;
  assert.equal(B.q0, B.e0);
  assert.equal(q, 178);
  assert.equal(e, 177);
  assert.ok(Math.abs(q - e) / Math.max(q, e) <= 0.1);
});

test("his marks still detonate after Sylvaren has died", () => {
  const { world, ua: sylvaren, ub: lirien } = duel("sylvaren", "lirien");
  resolveSkill(world, sylvaren, "sylvaren.q", "own", [lirien]);
  kill(world, sylvaren, null);
  toNextTurnOf(world, "A");
  assert.equal(lirien.base.maxHp - lirien.hp, physical(lirien, (B.q1 + B.q2 * B.stats.ad) * B.p1));
});

test("a copy places its own mark: Mirri's copied Thornshot reads her adaptive power and deals magic", () => {
  const { world, ua: mirri, ub: lirien } = duel("mirri", "lirien");
  resolveSkill(world, mirri, "sylvaren.q", "copied", [lirien]);
  assert.deepEqual(marks(world).map((m) => [m.side, m.ownerUid, m.amount, m.type]), [["A", mirri.uid, B.q1 + B.q2 * 62, "magic"]]);
  assert.equal(marks(world)[0]?.source, "Q");
});

const observe = (world: World, carrier: Unit): GameEvent[] => {
  const events: GameEvent[] = [];
  const id = "test.wave-observer";
  world.host.statuses.set(id, { id, name: id, onEvent: (_world, _carrier, event) => events.push(event) });
  carrier.statuses.push({ id, turns: 99 });
  return events;
};

/** Plant in mixed order to prove source order rather than insertion order; Q also keeps its cast scale. */
const plantStacks = (world: World, sylvaren: Unit, target: Unit): number[] => {
  resolveSkill(world, sylvaren, "sylvaren.r", "own", []);
  resolveSkill(world, sylvaren, "sylvaren.q", "own", [target]);
  basicAttack(world, sylvaren, target);
  resolveSkill(world, sylvaren, "sylvaren.r", "own", []);
  resolveSkill(world, sylvaren, "sylvaren.q", "own", [target], [], 0.5);
  basicAttack(world, sylvaren, target);
  return [
    2 * B.stats.ad * RULES.roleAttack.marksman * B.p1,
    (B.q1 + B.q2 * B.stats.ad) * B.p1 * 1.5,
    2 * (B.r1 + B.r2 * B.stats.ad) * B.p1,
  ];
};

const slotWaves = (events: GameEvent[]) => events.filter((e) => e.type === "slotMarkDetonated").filter((e) => e.lane === 2);
const hitsOn = (events: GameEvent[], target: Unit) => events.filter((e) => e.type === "damageDealt").filter((e) => e.target === target);

test("three sources on one slot sum into three separate hits in passive -> Q -> R order", () => {
  const { world, ua: sylvaren, ub: target } = duel("sylvaren", "lirien");
  target.hp = target.base.maxHp = 5000;
  const sums = plantStacks(world, sylvaren, target);
  const events = observe(world, sylvaren);
  const beforeHits: number[] = [];
  world.host.statuses.set("test.wave-hit", {
    id: "test.wave-hit", name: "test.wave-hit",
    beforeHitTaken: (_world, _carrier, hit) => { beforeHits.push(hit.amount); },
  });
  target.statuses.push({ id: "test.wave-hit", turns: 99 });
  toNextTurnOf(world, "A");
  assert.deepEqual(beforeHits, sums, "one hit-hook invocation per summed stack");
  assert.deepEqual(hitsOn(events, target).map((e) => [e.skillId, e.amount]),
    [SEEDLING_ARROW, "sylvaren.q", "sylvaren.r"].map((id, i) => [id, physical(target, sums[i] ?? 0)]));
  assert.deepEqual(slotWaves(events).map((e) => [e.markSource, e.amount, e.source, e.target, e.damageType, e.side]),
    ["passive", "Q", "R"].map((source, i) => [source, sums[i], sylvaren, target, "physical", "A"]));
  assert.equal(marks(world).length, 0);
});

for (const shield of [100, 300]) test(`a ${shield} Shield is consumed only as far as it goes across ordered waves`, () => {
  const { world, ua: sylvaren, ub: target } = duel("sylvaren", "lirien");
  target.hp = target.base.maxHp = 5000;
  const sums = plantStacks(world, sylvaren, target);
  target.shield = shield;
  const events = observe(world, sylvaren);
  toNextTurnOf(world, "A");
  const [p = 0, q = 0, r = 0] = sums.map((amount) => physical(target, amount));
  const expected = [Math.max(0, p - shield), q - Math.max(0, shield - p), r];
  assert.deepEqual(hitsOn(events, target).map((e) => e.amount), expected);
  assert.deepEqual(slotWaves(events).map((e) => e.damageDealt), expected);
  assert.equal(target.shield, 0);
  assert.equal(target.base.maxHp - target.hp, expected.reduce((total, amount) => total + amount, 0));
});

test("moving freely after a volley lets a replacement take all three slot waves", () => {
  const { world, ua: sylvaren, ub: target } = duel("sylvaren", "lirien");
  const replacement = addUnit(world, "B", "mirri", 4);
  replacement.hp = replacement.base.maxHp = 5000;
  const sums = plantStacks(world, sylvaren, target);
  endTurn(world, "A");
  assert.equal(swapLanes(world, target, replacement), true);
  const events = observe(world, sylvaren);
  toNextTurnOf(world, "A");
  assert.equal(target.hp, target.base.maxHp, "the original target dodges all waves by moving");
  assert.deepEqual(slotWaves(events).map((e) => e.target), [replacement, replacement, replacement]);
  assert.deepEqual(hitsOn(events, replacement).map((e) => e.amount), sums.map((amount) => physical(replacement, amount)));
});

test("a downed occupant makes all three source waves fizzle and removes the marks", () => {
  const { world, ua: sylvaren, ub: target } = duel("sylvaren", "lirien");
  plantStacks(world, sylvaren, target);
  kill(world, target, null);
  const events = observe(world, sylvaren);
  toNextTurnOf(world, "A");
  assert.deepEqual(slotWaves(events).map((e) => [e.markSource, e.target, e.damageDealt]),
    [["passive", null, 0], ["Q", null, 0], ["R", null, 0]]);
  assert.equal(hitsOn(events, target).length, 0);
  assert.equal(marks(world).length, 0);
});

test("a lethal first wave leaves the downed occupant in place and later waves fizzle", () => {
  const { world, ua: sylvaren, ub: target } = duel("sylvaren", "lirien");
  plantStacks(world, sylvaren, target);
  target.hp = 1;
  const events = observe(world, sylvaren);
  toNextTurnOf(world, "A");
  assert.deepEqual(slotWaves(events).map((e) => [e.markSource, e.target?.uid ?? null, e.damageDealt]),
    [["passive", target.uid, 1], ["Q", null, 0], ["R", null, 0]]);
  assert.equal(hitsOn(events, target).length, 1);
});

test("damage reactions can swap occupants between source waves", () => {
  const { world, ua: sylvaren, ub: target } = duel("sylvaren", "lirien");
  const replacement = addUnit(world, "B", "mirri", 4);
  target.hp = target.base.maxHp = replacement.hp = replacement.base.maxHp = 5000;
  plantStacks(world, sylvaren, target);
  const events = observe(world, sylvaren);
  const id = "test.wave-swap";
  world.host.statuses.set(id, { id, name: id, onEvent: (w, carrier, event) => {
    if (event.type === "damageDealt" && event.target === carrier) swapLanes(w, carrier, replacement);
  } });
  target.statuses.push({ id, turns: 99 });
  toNextTurnOf(world, "A");
  assert.deepEqual(slotWaves(events).map((e) => e.target), [target, replacement, replacement]);
});

test("untagged slot marks keep separate hits; tagged stacks retain owner and damage type", () => {
  const { world, ua: sylvaren, ub: target } = duel("sylvaren", "lirien");
  const borrower = addUnit(world, "A", "mirri", 4);
  target.hp = target.base.maxHp = 5000;
  placeSlotMark(world, sylvaren, 2, 10, "physical", "legacy");
  placeSlotMark(world, sylvaren, 2, 20, "physical", "legacy");
  resolveSkill(world, sylvaren, "sylvaren.q", "own", [target]);
  resolveSkill(world, borrower, "sylvaren.q", "copied", [target], [], 1.2);
  const events = observe(world, sylvaren);
  detonateSlotMarks(world, "B");
  assert.equal(marks(world).length, 4, "the other side's Standby leaves the marks alone");
  detonateSlotMarks(world, "A");
  assert.deepEqual(slotWaves(events).map((e) => [e.source?.uid, e.markSource, e.damageType, e.amount]), [
    [sylvaren.uid, "Q", "physical", (B.q1 + B.q2 * B.stats.ad) * B.p1],
    [borrower.uid, "Q", "magic", (B.q1 + B.q2 * 62) * 1.2],
    [sylvaren.uid, null, "physical", 10], [sylvaren.uid, null, "physical", 20],
  ]);
  assert.equal(hitsOn(events, target).length, 4);
});

test("Khoá theo tướng: Leafstep explicitly moves only the hit it answers; a link below stays locked on Sylvaren", () => {
  // Owner 2026-12-05: two enemy "opposite" links aimed at Sylvaren; Leafstep answers the top one. The answered link is redirected
  // onto the ally who slides into his old lane (at e1); the link below keeps Sylvaren, locked at cast, and hits him in his new lane.
  const { world, ua: sylvaren, ub: mirri } = duel("sylvaren", "mirri");
  const lirien = addUnit(world, "A", "lirien", 1);
  world.host.skills.set("test.front", {
    id: "test.front", slot: "Q", name: "Front", speed: "quick", cost: 0, target: { kind: "opposite" },
    resolve: (ctx) => { for (const target of ctx.targets) ctx.deal(target, 40, "true"); },
  });
  endTurn(world, "A");
  playSkill(world, "B", giveSkill(world, "B", "test.front", "mirri"), mirri.uid);
  pass(world, "A");
  playSkill(world, "B", giveSkill(world, "B", "test.front", "mirri"), mirri.uid);
  assert.deepEqual(world.state.chain.map((link) => link.targetUids), [[sylvaren.uid], [sylvaren.uid]], "both links lock Sylvaren at cast");
  playSkill(world, "A", giveSkill(world, "A", "sylvaren.e", "sylvaren"), sylvaren.uid, [lirien.uid]);
  resolveChain(world, "A");
  assert.deepEqual([sylvaren.lane, lirien.lane], [1, 2]);
  assert.equal(lirien.base.maxHp - lirien.hp, Math.round(40 * B.e1), "the answered link is moved onto the ally, reduced");
  assert.equal(sylvaren.base.maxHp - sylvaren.hp, 40, "the link below follows Sylvaren to his new lane");
});
