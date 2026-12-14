import assert from "node:assert/strict";
import { passOpening } from "../../test/opening.ts";
import { test } from "node:test";
import { allPlugins } from "../content/index.ts";
import { STARTER_DECKS } from "../content/starter-decks.ts";
import { actingSides, applyAction, chooseAction, legalActions, type Action, type BotLevel } from "../bot/index.ts";
import { kill } from "./combat.ts";
import { chooseSummon, createGame, discardCards, drawSkillPile, endTurn } from "./game.ts";
import { createHost, loadPlugin, type PluginHost, type World } from "./host.ts";
import { RULES } from "./rules.ts";
import { isTempCard, type Card, type Side, type Unit } from "./types.ts";

// The automatic Draw Phase (owner, 2026-12-10): every turn but a side's first, no choice: 1 card from the deck plus 1 card of
// the skill pile (50% a lasting skill card of one own living hero, slot Q 40% / E 40% / R 20%; 50% a lasting basic attack).
// Decks hold no basic attacks. Hand limit 6.

const contentHost = (): PluginHost => {
  const host = createHost();
  for (const plugin of allPlugins) loadPlugin(host, plugin);
  return host;
};

/** A duel Valbrand (A) vs Lirien (B, a mage), both summoned; A's first turn ended, so B is in its first turn (round 1). */
const atFirstTurns = (seed = 7): { world: World; valbrand: Unit; lirien: Unit } => {
  const world = createGame(contentHost(), { seed, rosters: { A: ["valbrand"], B: ["lirien"] } });
  chooseSummon(world, "A", { heroId: "valbrand", lane: 2 });
  chooseSummon(world, "B", { heroId: "lirien", lane: 2 });
  const [valbrand, lirien] = world.state.units as [Unit, Unit];
  passOpening(world);
  endTurn(world, "A");
  return { world, valbrand, lirien };
};

const lasting = (world: World, side: Side): Card[] => world.state.players[side].hand.filter((c) => !isTempCard(c));

test("first turn: no draw; every later turn draws on its own, with no waiting step and no draw move", () => {
  const { world } = atFirstTurns();
  const b = world.state.players.B;
  // B's first turn (round 1): the opening hand only, nothing drawn.
  assert.equal(world.state.turn, "B");
  assert.equal(world.state.step, "main", "a side's first turn does not wait in the Draw Phase");
  assert.equal(lasting(world, "B").length, RULES.startHand);
  assert.equal(b.deck.length, 80 - RULES.startHand);
  const mana = b.mana;
  // Round 2 opens with B, its second turn: the draw happens on its own and the turn is in its Main Phase at once.
  endTurn(world, "B");
  assert.equal(world.state.turn, "B");
  assert.equal(world.state.step, "main");
  assert.equal(b.turnsTaken, 2);
  assert.equal(b.mana, mana + RULES.mana.regen);
  assert.ok(b.hand.some((c) => c.kind === "skill" && c.temp && c.heroId === "lirien"), "Lirien (mage) still gets her temporary card");
  assert.ok(legalActions(world, "B").some((a) => a.type === "endTurn"), "Main moves are legal at once");
});

test("automatic draw: exactly 1 deck card (RULES.deckDraw) and 1 skill-pile card (a lasting skill card of Lirien or a basic attack)", () => {
  assert.equal(RULES.deckDraw, 1);
  for (let seed = 1; seed <= 40; seed++) {
    const { world } = atFirstTurns(seed);
    const b = world.state.players.B;
    const [deck, hand] = [b.deck.length, [...lasting(world, "B")]];
    const top = b.deck[0];
    endTurn(world, "B");
    const added = lasting(world, "B").filter((c) => !hand.includes(c));
    assert.equal(b.deck.length, deck - 1, "one card from the deck");
    assert.equal(added.length, 2, "the deck card and the skill-pile card");
    assert.ok(added.includes(top as Card), "the deck card is the top of the deck");
    const pile = added.filter((c) => c !== top);
    assert.equal(pile.length, 1);
    const card = pile[0] as Card;
    assert.ok(card.kind === "attack" || (card.kind === "skill" && card.heroId === "lirien" && !card.temp), JSON.stringify(card));
  }
});

test("skill pile: 50/50 skill card or basic attack (RULES.skillPileSkillChance), slot odds Q 40% / E 40% / R 20%, seeded", () => {
  assert.equal(RULES.skillPileSkillChance, 0.5);
  assert.deepEqual(RULES.skillDrawOdds, { Q: 0.4, E: 0.4, R: 0.2 });
  const counts: Record<string, number> = { attack: 0, "lirien.q": 0, "lirien.e": 0, "lirien.r": 0 };
  const runs = 2000;
  const { world } = atFirstTurns();
  const b = world.state.players.B;
  for (let seed = 1; seed <= runs; seed++) {
    world.state.rngSeed = seed * 7919;
    b.hand = [];
    const got = drawSkillPile(world, "B");
    assert.equal(b.hand.length, 1);
    const card = b.hand[0] as Card;
    assert.equal(got, card.kind === "skill" ? "lirien" : null);
    const key = card.kind === "skill" ? card.skillId : card.kind;
    counts[key] = (counts[key] ?? 0) + 1;
  }
  const skills = runs - (counts.attack ?? 0);
  assert.ok(Math.abs((counts.attack ?? 0) / runs - 0.5) < 0.05, JSON.stringify(counts));
  assert.ok(Math.abs((counts["lirien.q"] ?? 0) / skills - 0.4) < 0.07, JSON.stringify(counts));
  assert.ok(Math.abs((counts["lirien.e"] ?? 0) / skills - 0.4) < 0.07, JSON.stringify(counts));
  assert.ok(Math.abs((counts["lirien.r"] ?? 0) / skills - 0.2) < 0.06, JSON.stringify(counts));
  // The same seed gives the same card.
  const roll = (): string => {
    world.state.rngSeed = 12345;
    b.hand = [];
    drawSkillPile(world, "B");
    const card = b.hand[0];
    return card?.kind === "skill" ? card.skillId : (card?.kind ?? "");
  };
  assert.equal(roll(), roll());
});

test("skill pile over whole turns: roughly half skill cards over many seeds", () => {
  let skill = 0;
  const runs = 300;
  for (let seed = 1; seed <= runs; seed++) {
    const { world } = atFirstTurns(seed);
    const before = new Set(world.state.players.B.hand);
    endTurn(world, "B");
    if (world.state.players.B.hand.some((c) => !before.has(c) && c.kind === "skill" && !c.temp)) skill++;
  }
  assert.ok(Math.abs(skill / runs - 0.5) < 0.08, `${skill} / ${runs}`);
});

test("skill pile: the hero is picked among own living heroes; none living = always the basic attack", () => {
  const world = createGame(contentHost(), { seed: 5, rosters: { A: ["valbrand", "pyrra"], B: ["lirien"] } });
  chooseSummon(world, "A", { heroId: "valbrand", lane: 2 });
  chooseSummon(world, "B", { heroId: "lirien", lane: 2 });
  const a = world.state.players.A;
  const valbrand = world.state.units.find((u) => u.heroId === "valbrand") as Unit;
  // One own hero (Valbrand): every skill card is his, never the foe's.
  const heroes = new Set<string>();
  for (let i = 0; i < 200; i++) {
    const got = drawSkillPile(world, "A");
    if (got) heroes.add(got);
  }
  assert.deepEqual([...heroes], ["valbrand"]);
  assert.ok(a.hand.every((c) => c.kind !== "skill" || c.heroId === "valbrand"));
  // Dead (waiting to respawn): no hero with a card slot, so the pile always gives the basic attack.
  kill(world, valbrand, null);
  a.hand = [];
  for (let i = 0; i < 50; i++) assert.equal(drawSkillPile(world, "A"), null);
  assert.equal(a.hand.length, 50);
  assert.ok(a.hand.every((c) => c.kind === "attack" && !isTempCard(c)));
});

test("an empty deck on the automatic draw still loses", () => {
  const { world } = atFirstTurns();
  world.state.players.B.deck = [];
  endTurn(world, "B");
  assert.equal(world.state.winner, "A");
  assert.equal(world.state.phase, "over");
  // One card left: the draw takes it and the game goes on.
  const other = atFirstTurns().world;
  other.state.players.B.deck = other.state.players.B.deck.slice(0, 1);
  endTurn(other, "B");
  assert.equal(other.state.winner, null);
  assert.equal(other.state.players.B.deck.length, 0);
});

test("hand limit 6: above 6 lasting cards the End Phase discards; the mage's temporary card never counts, is never discarded, and vanishes at the end of the opponent's next turn", () => {
  assert.equal(RULES.handLimit, 6);
  const { world } = atFirstTurns();
  const b = world.state.players.B;
  endTurn(world, "B");
  const temp = b.hand.find((c) => c.kind === "skill" && c.temp && c.heroId === "lirien");
  assert.ok(temp && temp.kind === "skill" && temp.tempUntil === "A");
  // Exactly 6 lasting cards plus the temporary one: no discard.
  b.hand = [...Array.from({ length: 6 }, (_, i) => ({ cid: `b-${i}`, kind: "attack" as const })), temp];
  endTurn(world, "B");
  assert.equal(world.state.pendingDiscard, null);
  assert.ok(b.hand.includes(temp), "it lasts through the opponent's turn");
  // A's turn (its second): the temporary card of B is still there until A's turn ends.
  assert.equal(world.state.turn, "A");
  assert.ok(b.hand.includes(temp));
  passOpening(world);
  endTurn(world, "A");
  const pending = world.state.pendingDiscard as { side: Side; count: number } | null;
  if (pending) discardCards(world, pending.side, lasting(world, pending.side).slice(0, pending.count).map((c) => c.cid));
  assert.ok(!b.hand.includes(temp), "gone at the end of the opponent's next turn");
  // 7 lasting cards and a temporary one: discard exactly 1; the temporary card cannot be picked.
  while ((world.state.turn as Side) !== "B" || world.state.step !== "main") {
    passOpening(world);
    if ((world.state.turn as Side) === "B" && world.state.step === "main") break;
    endTurn(world, world.state.turn);
    const p = world.state.pendingDiscard as { side: Side; count: number } | null;
    if (p) discardCards(world, p.side, lasting(world, p.side).slice(0, p.count).map((c) => c.cid));
  }
  const fresh = b.hand.find((c) => c.kind === "skill" && c.temp);
  assert.ok(fresh, "a new temporary card this turn");
  b.hand = [...Array.from({ length: 7 }, (_, i) => ({ cid: `c-${i}`, kind: "attack" as const })), fresh];
  endTurn(world, "B");
  assert.deepEqual(world.state.pendingDiscard, { side: "B", count: 1 });
  assert.throws(() => endTurn(world, "B"), /Phải bỏ 1 lá trên tay xuống Mộ trước khi hết lượt \(tối đa 6 lá\)/);
  assert.throws(() => discardCards(world, "B", [fresh.cid]), /Lá tạm/);
  discardCards(world, "B", ["c-0"]);
  assert.ok(b.hand.includes(fresh));
  // 6 of the 7 kept (B may already have drawn again: when the next round opens with B its Draw Phase runs at once).
  assert.equal(b.hand.filter((c) => c.cid.startsWith("c-")).length, 6);
});

test("bot: with starter decks (no basic attacks) it plays whole games to the end; attacks come from the skill pile", () => {
  const host = contentHost();
  const heroes = [...host.heroes.keys()].sort();
  for (const deck of STARTER_DECKS) assert.ok(deck.cards.every((c) => c.kind === "spell" || c.kind === "item"), deck.id);
  let attacks = 0;
  for (const [seed, level] of [[1, "normal"], [2, "easy"], [3, "normal"]] as [number, BotLevel][]) {
    const rosters = { A: heroes.slice(seed, seed + 5), B: heroes.slice(seed + 5, seed + 10) };
    const decks = { A: STARTER_DECKS[seed % 10]!.cards, B: STARTER_DECKS[(seed + 3) % 10]!.cards };
    const game = createGame(host, { seed, rosters, deck: decks });
    let moves = 0;
    while (!game.state.winner && moves < 6000) {
      const sides = actingSides(game);
      assert.ok(sides.length > 0, "someone may always act until the game is over");
      for (const side of sides) {
        const action = chooseAction(game, side, level) as Action;
        assert.ok(action, "the bot always finds a move");
        if (action.type === "attack" && action.cardId) attacks++;
        applyAction(game, side, action);
        moves++;
      }
    }
    assert.ok(game.state.winner, `seed ${seed}: the game ended (${moves} moves)`);
  }
  assert.ok(attacks > 0, "basic-attack cards reach the hands");
});
