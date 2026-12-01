import assert from "node:assert/strict";
import { test } from "node:test";
import { allPlugins } from "../content/index.ts";
import { STARTER_DECKS } from "../content/starter-decks.ts";
import { actingSides, applyAction, canAct, chooseAction, legalActions, type Action, type BotLevel } from "../bot/index.ts";
import { kill } from "./combat.ts";
import { attack, chooseDraw, chooseSummon, createGame, discardCards, endTurn, type DrawChoice } from "./game.ts";
import { createHost, loadPlugin, type PluginHost, type World } from "./host.ts";
import { RULES } from "./rules.ts";
import type { Side, Unit } from "./types.ts";

// The Draw Phase choice (owner, 2026-12-02): every turn but a side's first waits for `chooseDraw`: a skill card of an own
// living hero (Q 40% / E 40% / R 20%) plus a basic attack, or 2 cards from the deck. Hand limit 6.

const contentHost = (): PluginHost => {
  const host = createHost();
  for (const plugin of allPlugins) loadPlugin(host, plugin);
  return host;
};

/** A duel Valbrand (A) vs Lirien (B, a mage), both summoned; then A's and B's first turns end, so B's second turn waits. */
const atDraw = (seed = 7): { world: World; valbrand: Unit; lirien: Unit } => {
  const world = createGame(contentHost(), { seed, rosters: { A: ["valbrand"], B: ["lirien"] } });
  chooseSummon(world, "A", { heroId: "valbrand", lane: 2 });
  chooseSummon(world, "B", { heroId: "lirien", lane: 2 });
  const [valbrand, lirien] = world.state.units as [Unit, Unit];
  // Round 1: A then B (first turns: no wait). Round 2 opens with B, its second turn.
  endTurn(world, "A");
  assert.equal(world.state.step, "main", "a side's first turn does not wait in the Draw Phase");
  endTurn(world, "B");
  return { world, valbrand, lirien };
};

const lasting = (world: World, side: Side) => world.state.players[side].hand.filter((c) => !(c.kind === "skill" && c.temp));

test("the Draw Phase waits for the side's choice, except on its first turn; nothing else may be done there", () => {
  const { world, valbrand, lirien } = atDraw();
  const b = world.state.players.B;
  assert.equal(world.state.turn, "B");
  assert.equal(world.state.step, "draw");
  assert.equal(b.turnsTaken, 1, "the turn has not started its bookkeeping yet");
  const mana = b.mana;
  assert.equal(canAct(world, "B"), true);
  assert.equal(canAct(world, "A"), false);
  // Only the draw choices are legal: the deck and one skill choice per own living hero.
  const legal = legalActions(world, "B");
  assert.deepEqual(legal, [
    { type: "chooseDraw", choice: { kind: "deck" } },
    { type: "chooseDraw", choice: { kind: "skill", heroId: "lirien" } },
  ]);
  assert.deepEqual(legalActions(world, "A"), []);
  // Main moves and the other side are refused.
  assert.throws(() => endTurn(world, "B"), /Không phải Main Phase của bạn/);
  b.hand.push({ cid: "atk-x", kind: "attack" });
  assert.throws(() => attack(world, "B", lirien.uid, valbrand.uid, "atk-x"), /Không phải Main Phase của bạn/);
  b.hand.pop();
  assert.throws(() => chooseDraw(world, "A", { kind: "deck" }), /Chưa tới lượt của bạn/);
  assert.throws(() => chooseDraw(world, "B", { kind: "nope" } as unknown as DrawChoice), /Chọn rút chiêu/);
  assert.equal(b.mana, mana);
  // The choice: then the turn goes on as before (mana, the mage's temporary card, Standby, Main).
  chooseDraw(world, "B", { kind: "deck" });
  assert.equal(b.mana, mana + RULES.mana.regen);
  assert.equal(b.turnsTaken, 2);
  assert.equal(world.state.step, "main");
  assert.ok(b.hand.some((c) => c.kind === "skill" && c.temp && c.heroId === "lirien"), "Lirien (mage) still gets her temporary card");
  assert.throws(() => chooseDraw(world, "B", { kind: "deck" }), /Không phải Draw Phase của bạn/);
});

test("deck choice: draws RULES.deckDraw (2) cards from the deck; an empty deck on the draw loses", () => {
  const { world } = atDraw();
  const b = world.state.players.B;
  const [deck, hand] = [b.deck.length, lasting(world, "B").length];
  applyAction(world, "B", { type: "chooseDraw", choice: { kind: "deck" } });
  assert.equal(RULES.deckDraw, 2);
  assert.equal(b.deck.length, deck - 2);
  assert.equal(lasting(world, "B").length, hand + 2);

  const short = atDraw().world;
  short.state.players.B.deck = short.state.players.B.deck.slice(0, 1);
  chooseDraw(short, "B", { kind: "deck" });
  assert.equal(short.state.winner, "A");
  assert.equal(short.state.phase, "over");
});

test("skill choice: 1 lasting skill card of that own living hero plus 1 lasting basic attack, both created; the errors", () => {
  const { world, valbrand, lirien } = atDraw();
  const b = world.state.players.B;
  // Refused choices change nothing.
  assert.throws(() => chooseDraw(world, "B", { kind: "skill", heroId: "valbrand" }), /Tướng này không phải của bạn/);
  assert.throws(() => chooseDraw(world, "B", { kind: "skill", heroId: "mirri" }), /Tướng này không có trên sân/);
  kill(world, lirien, null);
  assert.throws(() => chooseDraw(world, "B", { kind: "skill", heroId: "lirien" }), /Tướng đang chờ hồi sinh/);
  assert.equal(world.state.step, "draw");
  lirien.respawnRound = null;
  lirien.hp = lirien.base.maxHp;
  const [deck, hand] = [b.deck.length, [...lasting(world, "B")]];
  chooseDraw(world, "B", { kind: "skill", heroId: "lirien" });
  const added = lasting(world, "B").filter((c) => !hand.includes(c));
  assert.equal(added.length, 2);
  const skill = added.find((c) => c.kind === "skill");
  assert.ok(skill && skill.kind === "skill" && skill.heroId === "lirien" && !skill.temp && ["lirien.q", "lirien.e", "lirien.r"].includes(skill.skillId));
  assert.ok(added.some((c) => c.kind === "attack"));
  assert.equal(b.deck.length, deck, "nothing comes from the deck");
  assert.equal(world.state.step, "main");
  assert.ok(valbrand);
});

test("skill choice odds: Q 40%, E 40%, R 20% (RULES.skillDrawOdds), seeded", () => {
  assert.deepEqual(RULES.skillDrawOdds, { Q: 0.4, E: 0.4, R: 0.2 });
  const counts: Record<string, number> = { "lirien.q": 0, "lirien.e": 0, "lirien.r": 0 };
  const runs = 600;
  for (let seed = 1; seed <= runs; seed++) {
    const { world } = atDraw();
    world.state.rngSeed = seed * 7919;
    const before = new Set(world.state.players.B.hand);
    chooseDraw(world, "B", { kind: "skill", heroId: "lirien" });
    const card = world.state.players.B.hand.find((c) => !before.has(c) && c.kind === "skill" && !c.temp);
    assert.ok(card && card.kind === "skill");
    counts[card.skillId] = (counts[card.skillId] ?? 0) + 1;
  }
  const share = (id: string) => (counts[id] ?? 0) / runs;
  assert.ok(Math.abs(share("lirien.q") - 0.4) < 0.07, JSON.stringify(counts));
  assert.ok(Math.abs(share("lirien.e") - 0.4) < 0.07, JSON.stringify(counts));
  assert.ok(Math.abs(share("lirien.r") - 0.2) < 0.06, JSON.stringify(counts));
  // The same seed gives the same card.
  const roll = (): string => {
    const { world } = atDraw();
    world.state.rngSeed = 12345;
    chooseDraw(world, "B", { kind: "skill", heroId: "lirien" });
    const card = world.state.players.B.hand.filter((c) => c.kind === "skill" && !c.temp).at(-1);
    return card?.kind === "skill" ? card.skillId : "";
  };
  assert.equal(roll(), roll());
});

test("hand limit 6: above 6 lasting cards the End Phase discards; the mage's temporary card never counts, is never discarded, and vanishes at the end of the opponent's next turn", () => {
  assert.equal(RULES.handLimit, 6);
  const { world } = atDraw();
  const b = world.state.players.B;
  chooseDraw(world, "B", { kind: "deck" });
  const temp = b.hand.find((c) => c.kind === "skill" && c.temp && c.heroId === "lirien");
  assert.ok(temp && temp.kind === "skill" && temp.tempUntil === "A");
  // Exactly 6 lasting cards plus the temporary one: no discard.
  b.hand = [...Array.from({ length: 6 }, (_, i) => ({ cid: `b-${i}`, kind: "attack" as const })), temp];
  endTurn(world, "B");
  assert.equal(world.state.pendingDiscard, null);
  assert.ok(b.hand.includes(temp), "it lasts through the opponent's turn");
  // A's turn (its second): the temporary card of B is still there until A's turn ends.
  assert.equal(world.state.turn, "A");
  chooseDraw(world, "A", { kind: "deck" });
  assert.ok(b.hand.includes(temp));
  endTurn(world, "A");
  const pending = world.state.pendingDiscard as { side: Side; count: number } | null;
  if (pending) discardCards(world, pending.side, lasting(world, pending.side).slice(0, pending.count).map((c) => c.cid));
  assert.ok(!b.hand.includes(temp), "gone at the end of the opponent's next turn");
  // 7 lasting cards and a temporary one: discard exactly 1; the temporary card cannot be picked.
  while ((world.state.turn as Side) !== "B" || world.state.step !== "main") {
    if (world.state.step === "draw") chooseDraw(world, world.state.turn, { kind: "deck" });
    else endTurn(world, world.state.turn);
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
  assert.equal(lasting(world, "B").length, 6);
});

test("bot: picks the skill choice for a hero with few skill cards, else the deck; with starter decks it plays whole games to the end", () => {
  const { world } = atDraw();
  const b = world.state.players.B;
  b.hand = b.hand.filter((c) => c.kind !== "skill");
  assert.deepEqual(chooseAction(world, "B", "normal"), { type: "chooseDraw", choice: { kind: "skill", heroId: "lirien" } });
  for (let i = 0; i < 3; i++) b.hand.push({ cid: `s-${i}`, kind: "skill", skillId: "lirien.q", heroId: "lirien" });
  assert.deepEqual(chooseAction(world, "B", "easy"), { type: "chooseDraw", choice: { kind: "deck" } });
  // An almost empty deck: never the deck choice while a hero can take the skill choice.
  b.deck = b.deck.slice(0, 1);
  assert.deepEqual(chooseAction(world, "B", "hard"), { type: "chooseDraw", choice: { kind: "skill", heroId: "lirien" } });

  // Whole games with real decks (spells and items only) and drafted rosters: they end, and the draw choice is used both ways.
  const host = contentHost();
  const heroes = [...host.heroes.keys()].sort();
  const seen = { skill: 0, deck: 0 };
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
        if (action.type === "chooseDraw") seen[action.choice.kind]++;
        applyAction(game, side, action);
        moves++;
      }
    }
    assert.ok(game.state.winner, `seed ${seed}: the game ended (${moves} moves)`);
  }
  assert.ok(seen.skill > 0 && seen.deck > 0, JSON.stringify(seen));
});
