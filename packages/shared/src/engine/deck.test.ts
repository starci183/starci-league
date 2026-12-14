import assert from "node:assert/strict";
import { test } from "node:test";
import { allPlugins } from "../content/index.ts";
import { STARTER_DECKS } from "../content/starter-decks.ts";
import { draftBotChoice, draftChoose, draftDone, draftTurn, draftViewFor, createDraft, HIDDEN_HERO } from "../draft.ts";
import { hiddenFor, recordingHost, redactAction, viewFor } from "../online.ts";
import { applyAction } from "../bot/action.ts";
import { legalActions } from "../bot/legal-moves.ts";
import { deckCounts, validateDeck, type DeckCard } from "./deck.ts";
import { createGame } from "./game.ts";
import { createHost, loadPlugin } from "./host.ts";
import { RULES } from "./rules.ts";

const host = createHost();
for (const plugin of allPlugins) loadPlugin(host, plugin);

const spells = (id: string, n: number): DeckCard[] => Array.from({ length: n }, () => ({ kind: "spell", spellId: id }));
/** A legal 40-card deck: 3 copies each of the first 13 spells, then 1 more spell. */
const legal = (): DeckCard[] => [...host.spells.keys()].slice(0, 14).flatMap((id, i) => spells(id, i < 13 ? 3 : 1));

test("deck rules (owner, 2026-12-02, again 2026-12-10): 40 cards of spells and item components only, at most 3 copies of a spell or item", () => {
  assert.deepEqual(RULES.deck, { size: 40, maxCopies: 3 });
  assert.equal(legal().length, 40);
  assert.deepEqual(validateDeck(host, legal()), []);
  assert.deepEqual(validateDeck(host, legal().slice(1)), ["Bộ bài phải có đúng 40 lá (đang có 39)"]);
  assert.deepEqual(validateDeck(host, [...legal().slice(4), ...spells("heal", 4)]), ["Tối đa 3 lá Hồi Máu (đang có 4)"]);
  // A basic attack (or any other kind) sent by a client is refused (owner, 2026-12-10): the Draw Phase skill pile creates them.
  const withAttack = [...legal().slice(1), { kind: "attack" } as unknown as DeckCard];
  assert.deepEqual(validateDeck(host, withAttack), ["Bộ bài chỉ chứa phép và mảnh ghép"]);
});

test("deck rules: unknown spells and items, and finished items, are refused", () => {
  const finished = [...host.items.values()].find((i) => !i.component);
  assert.ok(finished);
  const errors = validateDeck(host, [...legal().slice(3), { kind: "spell", spellId: "nope" }, { kind: "item", itemId: "nope" }, { kind: "item", itemId: finished.id }]);
  assert.deepEqual(errors, ['Không có phép "nope"', 'Không có trang bị "nope"', `${finished.name} là đồ hoàn chỉnh: bộ bài chỉ chứa mảnh ghép`]);
});

test("starter decks: 10 legal decks with distinct ids, names and card lists", () => {
  assert.equal(STARTER_DECKS.length, 10);
  for (const deck of STARTER_DECKS) assert.deepEqual(validateDeck(host, deck.cards), [], deck.id);
  assert.equal(new Set(STARTER_DECKS.map((d) => d.id)).size, 10);
  assert.equal(new Set(STARTER_DECKS.map((d) => d.name)).size, 10);
  assert.equal(new Set(STARTER_DECKS.map((d) => JSON.stringify(d.cards))).size, 10);
  for (const deck of STARTER_DECKS) assert.ok(deck.theme.length > 10, deck.id);
  // No basic attacks any more (owner, 2026-12-02); the decks play different plans: a spell-only one and an item-heavy one.
  for (const deck of STARTER_DECKS) assert.ok(deck.cards.every((c) => c.kind === "spell" || c.kind === "item"), deck.id);
  const counts = STARTER_DECKS.map((d) => deckCounts(d.cards));
  assert.ok(counts.some((c) => c.spell === 40));
  assert.ok(counts.some((c) => c.item >= 24));
});

test("createGame: each side's deck is its 40 cards, shuffled, with no skill cards (owner, 2026-12-02)", () => {
  const [a, b] = STARTER_DECKS as [(typeof STARTER_DECKS)[0], (typeof STARTER_DECKS)[0]];
  const rosters = { A: ["mirri", "lirien", "valbrand", "pyrra", "seluna"], B: ["aurelle", "velothur", "krillmaw", "rinka", "kaszhra"] };
  const world = createGame(host, { seed: 3, rosters, deck: { A: a.cards, B: b.cards } });
  for (const [side, deck] of [["A", a], ["B", b]] as const) {
    const p = world.state.players[side];
    const all = [...p.deck, ...p.hand];
    assert.equal(all.length, 40);
    assert.equal(all.filter((c) => c.kind === "skill" || c.kind === "attack").length, 0);
    assert.deepEqual(deckCounts(all as DeckCard[]), deckCounts(deck.cards));
    assert.equal(new Set(all.map((c) => c.cid)).size, all.length);
  }
});

test("online views: the foe's hand, deck and hidden summon are counts; a hidden summon action names no hero", () => {
  const rosters = { A: ["mirri", "lirien", "valbrand", "pyrra", "seluna"], B: ["aurelle", "velothur", "krillmaw", "rinka", "kaszhra"] };
  const { host: rec, record } = recordingHost(allPlugins);
  const world = createGame(rec, { seed: 5, rosters, deck: { A: STARTER_DECKS[0]!.cards, B: STARTER_DECKS[1]!.cards } });
  applyAction(world, "A", { type: "summon", heroId: "mirri", lane: 2 });
  const view = viewFor(world.state, "B");
  assert.equal(view.players.A.hand, 5);
  assert.equal(view.players.A.pendingSummon, "hidden");
  assert.equal(typeof view.players.B.deck, "number");
  assert.ok(Array.isArray(view.players.B.hand));
  assert.deepEqual(redactAction({ type: "summon", heroId: "mirri", lane: 2 }, "A", "B"), { type: "summon", heroId: HIDDEN_HERO, lane: 0 });
  assert.deepEqual(redactAction({ type: "pass" }, "A", "B"), { type: "pass" });
  // The recording host hears the events of an action once the heroes are on the board.
  applyAction(world, "B", { type: "summon", heroId: "aurelle", lane: 2 });
  assert.equal(world.state.phase, "main");
  const events = record(() => {
    const side = world.state.turn;
    if (world.state.step === "standby") applyAction(world, side, { type: "endStandby" });
    // The opening hand holds no attack card any more: the fighter's cardless attack (Valbrand is not here) or a card given.
    const attacker = world.state.units.find((u) => u.side === side)!;
    world.state.players[side].hand.push({ cid: "atk-test", kind: "attack" });
    const attack = legalActions(world, side).find((x) => x.type === "attack" && x.attackerUid === attacker.uid);
    assert.ok(attack);
    applyAction(world, side, attack);
    while (world.state.chain.length > 0) applyAction(world, world.state.priority!, { type: "pass" });
  });
  assert.ok(events.some((e) => e.type === "basicAttack"));
});

test("online draft view: the foe's face-down pick shows only its candidates; the bot drafts a whole draft", () => {
  const roleOf = (id: string): string | undefined => host.heroes.get(id)?.role;
  const draft = createDraft([...host.heroes.keys()].sort());
  let n = 0;
  const random = (): number => ((n = (n * 9301 + 49297) % 233280) / 233280);
  while (!draftDone(draft)) {
    const turn = draftTurn(draft)!;
    draftChoose(draft, turn.side, draftBotChoice(draft, turn.side, roleOf, random), random);
  }
  const real = draft.hidden.B!.heroId;
  const seen = draftViewFor(draft, "A");
  assert.equal(seen.hidden.B!.heroId, HIDDEN_HERO);
  assert.deepEqual(seen.hidden.B!.candidates, draft.hidden.B!.candidates);
  assert.ok(!seen.picks.B.includes(real));
  assert.ok(seen.picks.B.includes(HIDDEN_HERO));
  assert.deepEqual(seen.hidden.A, draft.hidden.A);
  assert.deepEqual(seen.picks.A, draft.picks.A);
  assert.equal(hiddenFor(draft.hidden, "A").B!.heroId, HIDDEN_HERO);
  assert.equal(hiddenFor(draft.hidden, "A").A!.heroId, draft.hidden.A!.heroId);
});
