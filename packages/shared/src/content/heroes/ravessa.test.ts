import assert from "node:assert/strict";
import { test } from "node:test";
import { dealDamage, hasStatus } from "../../engine/combat.ts";
import { chooseSummon, createGame, endTurn as endTurnRaw, pass, playSkill, chooseDraw, discardCards } from "../../engine/game.ts";
import { createHost, loadPlugin, type PluginHost, type World } from "../../engine/host.ts";
import { random } from "../../engine/rng.ts";
import type { GameState, Side, Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";
import { allPlugins } from "../index.ts";
import { SHADOW_VEIL } from "./ravessa.ts";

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

const B = BALANCE.ravessa;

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
  ua.statuses = [];
  ub.statuses = [];
  return { world, ua, ub };
};

const giveSkill = (world: World, side: Side, skillId: string, heroId: string): string => {
  const cid = `test-${world.state.nextId++}`;
  world.state.players[side].hand.push({ cid, kind: "skill", skillId, heroId });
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

const resolveChain = (world: World, first: Side): void => {
  pass(world, first === "A" ? "B" : "A");
  pass(world, first);
};

/** An rng seed whose next roll is below `chance` (`below`) or not: the next `rollCount` on it then succeeds or fails. */
const seedWhere = (chance: number, below: boolean): number => {
  for (let seed = 1; ; seed++) if (random({ rngSeed: seed } as GameState) < chance === below) return seed;
};

/** Skill ids of the Ravessa cards in a side's hand. */
const ravessaCards = (world: World, side: Side): string[] =>
  world.state.players[side].hand.flatMap((c) => (c.kind === "skill" && c.heroId === "ravessa" ? [c.skillId] : []));

const count = (ids: string[], id: string): number => ids.filter((x) => x === id).length;

/** A fresh game in its first summon step, with Ravessa still to summon for A. */
const beforeSummon = (): World => createGame(contentHost(), { seed: 7, rosters: { A: ["ravessa"], B: ["valbrand"] } });

/** Summons Ravessa for A (and Valbrand for B) with the next roll set to pass or fail the p1 chance of her R. */
const summonWithRoll = (world: World, rHits: boolean): void => {
  chooseSummon(world, "B", { heroId: "valbrand", lane: 2 });
  world.state.rngSeed = seedWhere(B.p1, rHits);
  chooseSummon(world, "A", { heroId: "ravessa", lane: 2 });
};

test("Ravessa Fallen Blades: summoned, she brings one Q and one E (no R when the p1 roll fails), created: the deck holds no skill cards", () => {
  const world = beforeSummon();
  const deck = world.state.players.A.deck.length;
  const before = ravessaCards(world, "A");
  summonWithRoll(world, false);
  const after = ravessaCards(world, "A");
  assert.equal(count(after, "ravessa.q"), count(before, "ravessa.q") + 1);
  assert.equal(count(after, "ravessa.e"), count(before, "ravessa.e") + 1);
  assert.equal(count(after, "ravessa.r"), count(before, "ravessa.r"));
  assert.equal(world.state.players.A.deck.length, deck, "created, the deck is untouched (owner, 2026-12-02)");
});

test("Ravessa Fallen Blades: with the p1 roll she also brings one R; a card of hers in the deck is taken first", () => {
  const world = beforeSummon();
  const before = ravessaCards(world, "A");
  summonWithRoll(world, true);
  const after = ravessaCards(world, "A");
  assert.equal(count(after, "ravessa.r"), count(before, "ravessa.r") + 1);

  // A Q card of hers in the deck (put back there by an effect): that one is taken, not a new one.
  const other = beforeSummon();
  const player = other.state.players.A;
  player.deck.unshift({ cid: "back-q", kind: "skill", skillId: "ravessa.q", heroId: "ravessa" });
  const deck = player.deck.length;
  summonWithRoll(other, false);
  assert.ok(player.hand.some((c) => c.cid === "back-q"));
  assert.equal(player.deck.length, deck - 1);
});

test("Ravessa Q Blade Toss: played normally it only stabs the enemy opposite (56 through 36 armor), no draw", () => {
  const { world, ua: ravessa, ub: valbrand } = duel("ravessa", "valbrand");
  const far = addUnit(world, "B", "valbrand", 4);
  const deck = world.state.players.A.deck.length;
  const hp = valbrand.hp;
  world.state.rngSeed = seedWhere(B.q3, true);
  playSkill(world, "A", giveSkill(world, "A", "ravessa.q", "ravessa"), ravessa.uid, [far.uid]);
  resolveChain(world, "A");
  // 35 + 0.55 × 76 = 76.8 → 76.8 × 100 / 136 = 56.5 → 56 on the enemy opposite, whatever enemy was named.
  assert.equal(hp - valbrand.hp, 56);
  assert.equal(far.hp, far.base.maxHp);
  assert.equal(world.state.players.A.deck.length, deck, "a normal play draws nothing");
});

test("Ravessa Q needs an enemy opposite her", () => {
  const { world } = duel("ravessa", "valbrand");
  const lonely = world.state.units[0] as Unit;
  lonely.lane = 0;
  assert.throws(() => playSkill(world, "A", giveSkill(world, "A", "ravessa.q", "ravessa"), lonely.uid), /chưa dùng được/);
});

test("Ravessa Q as a Quick answer in the opponent's turn: the stab, then her side draws q3 cards (X,Y)", () => {
  for (const hit of [true, false]) {
    const { world, ua: ravessa, ub: valbrand } = duel("ravessa", "valbrand");
    const qCard = giveSkill(world, "A", "ravessa.q", "ravessa");
    endTurn(world, "A");
    playSkill(world, "B", giveSkill(world, "B", "valbrand.q", "valbrand"), valbrand.uid, [ravessa.uid]);
    const deck = world.state.players.A.deck.length;
    const hp = valbrand.hp;
    playSkill(world, "A", qCard, ravessa.uid);
    // Her Q resolves first (last link), and its draw is the first roll of the resolution.
    world.state.rngSeed = seedWhere(B.q3 - Math.floor(B.q3), hit);
    resolveChain(world, "A");
    assert.equal(hp - valbrand.hp, 56);
    assert.equal(deck - world.state.players.A.deck.length, Math.floor(B.q3) + (hit ? 1 : 0));
  }
});

test("Ravessa E Shadow Step: a normal play swaps her with the ally and nothing else", () => {
  const { world, ua: ravessa } = duel("ravessa", "valbrand");
  assert.throws(() => playSkill(world, "A", giveSkill(world, "A", "ravessa.e", "ravessa"), ravessa.uid, [ravessa.uid]), /chưa dùng được/);
  const ally = addUnit(world, "A", "mordrek", 1);
  const mana = world.state.players.A.mana;
  playSkill(world, "A", giveSkill(world, "A", "ravessa.e", "ravessa"), ravessa.uid, [ally.uid]);
  resolveChain(world, "A");
  assert.equal(ravessa.lane, 1);
  assert.equal(ally.lane, 2);
  assert.equal(world.state.players.A.mana, mana - B.e0);
  assert.ok(!hasStatus(ravessa, SHADOW_VEIL), "no damage cut on a normal play");
});

test("Ravessa E as a Quick answer: swap, then she takes 30% less damage until the end of that turn", () => {
  const { world, ua: ravessa, ub: valbrand } = duel("ravessa", "valbrand");
  const ally = addUnit(world, "A", "mordrek", 1);
  const eCard = giveSkill(world, "A", "ravessa.e", "ravessa");
  endTurn(world, "A");
  // Any link may be answered: here Valbrand's Q aimed at Ravessa (no dodge any more: Q now lands on whoever stands opposite).
  playSkill(world, "B", giveSkill(world, "B", "valbrand.q", "valbrand"), valbrand.uid, [ravessa.uid]);
  playSkill(world, "A", eCard, ravessa.uid, [ally.uid]);
  resolveChain(world, "A");
  assert.equal(ravessa.lane, 1);
  assert.equal(ally.lane, 2);
  assert.ok(hasStatus(ravessa, SHADOW_VEIL));
  const hp = ravessa.hp;
  dealDamage(world, valbrand, ravessa, 100, "true", null);
  assert.equal(hp - ravessa.hp, Math.round(100 * (1 - B.e1)), "e1 = 30% less damage");
  endTurn(world, "B");
  assert.ok(!hasStatus(ravessa, SHADOW_VEIL), "gone at the end of the turn it was played in");
});

test("Ravessa R Emerald Lotus: refused below chain link 3; at link 3 it slashes the enemy opposite and both adjacent lanes", () => {
  const { world, ua: ravessa, ub: valbrand } = duel("ravessa", "valbrand");
  const left = addUnit(world, "B", "valbrand", 1);
  const right = addUnit(world, "B", "valbrand", 3);
  const far = addUnit(world, "B", "valbrand", 4);
  // Empty chain: link 1.
  assert.throws(() => playSkill(world, "A", giveSkill(world, "A", "ravessa.r", "ravessa"), ravessa.uid), /chưa dùng được/);
  endTurn(world, "A");
  // Valbrand's Q is link 1, her R would be link 2: refused.
  playSkill(world, "B", giveSkill(world, "B", "valbrand.q", "valbrand"), valbrand.uid, [ravessa.uid]);
  assert.throws(() => playSkill(world, "A", giveSkill(world, "A", "ravessa.r", "ravessa"), ravessa.uid), /chưa dùng được/);
  // Her Q is link 2; B passes, and her R is link 3.
  playSkill(world, "A", giveSkill(world, "A", "ravessa.q", "ravessa"), ravessa.uid);
  pass(world, "B");
  const mana = world.state.players.A.mana;
  const hp = [valbrand.hp, left.hp, right.hp, far.hp];
  playSkill(world, "A", giveSkill(world, "A", "ravessa.r", "ravessa"), ravessa.uid);
  assert.equal(world.state.chain.length, 3);
  assert.equal(world.state.players.A.mana, mana - B.r0);
  resolveChain(world, "A");
  // 40 + 0.8 × 76 = 100.8 physical → 100.8 × 100 / 136 = 74.1 → 74 each; the one opposite also took Q's 56.
  assert.equal(hp[0]! - valbrand.hp, 74 + 56);
  assert.equal(hp[1]! - left.hp, 74);
  assert.equal(hp[2]! - right.hp, 74);
  assert.equal(hp[3]! - far.hp, 0, "lane 4 is not next to her lane");
});
