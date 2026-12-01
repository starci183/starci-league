import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveSkill } from "../../engine/cast.ts";
import { kill, mitigate, swapLanes } from "../../engine/combat.ts";
import { attack, chooseSummon, createGame, endTurn as endTurnRaw, pass, playSkill, skillCost, chooseDraw, discardCards } from "../../engine/game.ts";
import { createHost, getSkill, loadPlugin, type PluginHost, type World } from "../../engine/host.ts";
import { RULES } from "../../engine/rules.ts";
import type { Side, Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";
import { allPlugins } from "../index.ts";
import { SEEDLING_ARROW } from "./sylvaren.ts";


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
  for (const plugin of allPlugins) loadPlugin(host, plugin);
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
    marks(world).map((m) => [m.side, m.lane, m.amount, m.type, m.skillId]),
    [["A", 2, amount, "physical", SEEDLING_ARROW]],
    "a public mark on B's slot of lane 2, its damage fixed now",
  );
  endTurn(world, "A");
  assert.equal(world.state.turn, "B");
  assert.equal(lirien.hp, lirien.base.maxHp, "the enemy's Standby does not detonate it");
  toNextTurnOf(world, "A");
  assert.equal(lirien.base.maxHp - lirien.hp, physical(lirien, amount), "detonated in A's next Standby");
  assert.equal(marks(world).length, 0, "the mark is removed");
});

test("Thornshot places one mark of (q1 + q2 × AD) × p1; marks on one slot stack and all detonate together", () => {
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

test("the slot decides: moving out of it dodges, whoever stands there takes it, and an empty slot fizzles", () => {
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
  assert.equal(marks(world).length, 0, "the mark on the empty slot fizzled and is gone too");
});

test("Verdant Volley marks the three enemy slots in front of him, empty ones too; at an edge lane only two", () => {
  const { world, ua: sylvaren, ub: lirien } = duel("sylvaren", "lirien");
  const mirri = addUnit(world, "B", "mirri", 3);
  resolveSkill(world, sylvaren, "sylvaren.r", "own", []);
  const r = (B.r1 + B.r2 * B.stats.ad) * B.p1;
  assert.deepEqual(marks(world).map((m) => [m.lane, m.amount]), [[1, r], [2, r], [3, r]]);
  assert.equal(lirien.hp, lirien.base.maxHp);
  toNextTurnOf(world, "A");
  assert.equal(lirien.base.maxHp - lirien.hp, physical(lirien, r));
  assert.equal(mirri.base.maxHp - mirri.hp, physical(mirri, r));

  const edge = addUnit(world, "A", "sylvaren", 0);
  world.state.slotMarks = [];
  resolveSkill(world, edge, "sylvaren.r", "own", []);
  assert.deepEqual(marks(world).map((m) => m.lane), [0, 1], "lane 0: its own slot and lane 1");
  const far = addUnit(world, "A", "sylvaren", 4);
  world.state.slotMarks = [];
  resolveSkill(world, far, "sylvaren.r", "own", []);
  assert.deepEqual(marks(world).map((m) => m.lane), [3, 4], "lane 4: lane 3 and its own slot");
});

test("Leafstep: an enemy basic attack on Sylvaren is pushed onto another ally for 60% of its damage", () => {
  const { world, ua: sylvaren, ub: mirri } = duel("sylvaren", "mirri");
  const lirien = addUnit(world, "A", "lirien", 1);
  const leafstep = getSkill(world.host, "sylvaren.e");
  endTurn(world, "A");
  attack(world, "B", mirri.uid, sylvaren.uid, giveAttack(world, "B"));
  assert.equal(skillCost(world, leafstep, sylvaren, [sylvaren]), null, "not onto himself");
  assert.equal(skillCost(world, leafstep, sylvaren, [lirien]), B.e0);
  playSkill(world, "A", giveSkill(world, "A", "sylvaren.e", "sylvaren"), sylvaren.uid, [lirien.uid]);
  resolveChain(world, "A");
  assert.equal(sylvaren.hp, sylvaren.base.maxHp, "Sylvaren is not hit");
  // Mirri is a mage: her basic attack is 100% × 62 magic, × e1 on Lirien.
  const expected = Math.round(mitigate(lirien, 62 * B.e1, "magic"));
  assert.equal(lirien.base.maxHp - lirien.hp, expected);
});

test("Leafstep is only playable when an enemy link aims at Sylvaren", () => {
  const { world, ua: sylvaren, ub: mirri } = duel("sylvaren", "mirri");
  const lirien = addUnit(world, "A", "lirien", 1);
  const leafstep = getSkill(world.host, "sylvaren.e");
  assert.equal(skillCost(world, leafstep, sylvaren, [lirien]), null, "nothing on the chain");
  endTurn(world, "A");
  attack(world, "B", mirri.uid, sylvaren.uid, giveAttack(world, "B"));
  world.state.chain[0]!.targetUids = [lirien.uid]; // the attack now aims at Lirien, not at him
  assert.equal(skillCost(world, leafstep, sylvaren, [lirien]), null);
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
});
