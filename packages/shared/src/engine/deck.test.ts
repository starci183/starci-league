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

const skillCopiesTotal = RULES.skillCopies.Q + RULES.skillCopies.E + RULES.skillCopies.R;

const host = createHost();
for (const plugin of allPlugins) loadPlugin(host, plugin);

const attacks = (n: number): DeckCard[] => Array.from({ length: n }, () => ({ kind: "attack" }));
const spells = (id: string, n: number): DeckCard[] => Array.from({ length: n }, () => ({ kind: "spell", spellId: id }));

test("deck rules: 40 cards, at most 3 copies of a spell or item, at least 12 basic attacks", () => {
  assert.deepEqual(RULES.deck, { size: 40, maxCopies: 3, minAttacks: 12 });
  assert.deepEqual(validateDeck(host, attacks(40)), []);
  assert.deepEqual(validateDeck(host, attacks(39)), ["Bộ bài phải có đúng 40 lá (đang có 39)"]);
  assert.deepEqual(validateDeck(host, [...attacks(36), ...spells("heal", 4)]), ["Tối đa 3 lá Hồi Máu (đang có 4)"]);
  const fewAttacks = [...attacks(11), ...["heal", "flash", "ignite", "exhaust", "barrier", "cleanse", "smite", "teleport", "stealth", "shroud"].flatMap((id) => spells(id, 3)).slice(0, 29)];
  assert.equal(fewAttacks.length, 40);
  assert.deepEqual(validateDeck(host, fewAttacks), ["Cần ít nhất 12 lá Đánh thường (đang có 11)"]);
});

test("deck rules: unknown spells and items, and finished items, are refused", () => {
  const finished = [...host.items.values()].find((i) => !i.component);
  assert.ok(finished);
  const errors = validateDeck(host, [...attacks(37), { kind: "spell", spellId: "nope" }, { kind: "item", itemId: "nope" }, { kind: "item", itemId: finished.id }]);
  assert.deepEqual(errors, ['Không có phép "nope"', 'Không có trang bị "nope"', `${finished.name} là đồ hoàn chỉnh: bộ bài chỉ chứa mảnh ghép`]);
});

test("starter decks: 10 legal decks with distinct ids, names and card lists", () => {
  assert.equal(STARTER_DECKS.length, 10);
  for (const deck of STARTER_DECKS) assert.deepEqual(validateDeck(host, deck.cards), [], deck.id);
  assert.equal(new Set(STARTER_DECKS.map((d) => d.id)).size, 10);
  assert.equal(new Set(STARTER_DECKS.map((d) => d.name)).size, 10);
  assert.equal(new Set(STARTER_DECKS.map((d) => JSON.stringify(d.cards))).size, 10);
  for (const deck of STARTER_DECKS) assert.ok(deck.theme.length > 10, deck.id);
  // The decks play different plans: an attack-heavy one, a spell-heavy one and an item-heavy one at least.
  const counts = STARTER_DECKS.map((d) => deckCounts(d.cards));
  assert.ok(counts.some((c) => c.attack >= 24));
  assert.ok(counts.some((c) => c.spell >= 26));
  assert.ok(counts.some((c) => c.item >= 24));
});

test("createGame: each side's deck is its 40 cards plus its roster's skill cards, shuffled", () => {
  const [a, b] = STARTER_DECKS as [(typeof STARTER_DECKS)[0], (typeof STARTER_DECKS)[0]];
  const rosters = { A: ["mirri", "lirien", "valbrand", "pyrra", "seluna"], B: ["aurelle", "velothur", "krillmaw", "rinka", "kaszhra"] };
  const world = createGame(host, { seed: 3, rosters, deck: { A: a.cards, B: b.cards } });
  for (const [side, deck] of [["A", a], ["B", b]] as const) {
    const p = world.state.players[side];
    const all = [...p.deck, ...p.hand];
    assert.equal(all.length, 40 + skillCopiesTotal * 5);
    const nonSkill = all.filter((c) => c.kind !== "skill");
    assert.deepEqual(deckCounts(nonSkill as DeckCard[]), deckCounts(deck.cards));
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
    const attack = legalActions(world, side).find((x) => x.type === "attack");
    assert.ok(attack, "an opening hand of 5 from a 24-attack deck holds an attack");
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
