import type { PluginHost } from "./host.ts";
import { RULES } from "./rules.ts";

/**
 * One card of a deck, before the game gives it an id: a spell or an item component (owner, 2026-12-02: no basic attacks;
 * owner, 2026-12-10: still none, the short 2026-12-09 "attacks in the deck" change is reverted). Hero skill cards and basic
 * attacks are not deck cards: the automatic Draw Phase skill pile creates them (`drawSkillPile`). Finished items are made
 * in play (`combineItems`), never put in a deck.
 */
export type DeckCard = { kind: "spell"; spellId: string } | { kind: "item"; itemId: string };

/** The key a deck card counts copies under: one key per spell id and per item id. */
const copyKey = (card: DeckCard): string | null => (card.kind === "spell" ? `spell:${card.spellId}` : card.kind === "item" ? `item:${card.itemId}` : null);

/** The player-facing name of a deck card, for error messages. */
const cardName = (host: PluginHost, card: DeckCard): string =>
  card.kind === "spell" ? (host.spells.get(card.spellId)?.name ?? card.spellId) : (host.items.get(card.itemId)?.name ?? card.itemId);

/**
 * Checks a deck against the deck rules (`RULES.deck`): exactly 40 cards, spells and item components only, at most 3 copies
 * of any one spell or item, and every spell and item known to the host. Returns every broken rule as a Vietnamese message;
 * an empty list means the deck is legal.
 */
export const validateDeck = (host: PluginHost, cards: readonly DeckCard[]): string[] => {
  const errors: string[] = [];
  const { size, maxCopies } = RULES.deck;
  if (cards.length !== size) errors.push(`Bộ bài phải có đúng ${size} lá (đang có ${cards.length})`);
  const copies = new Map<string, { card: DeckCard; count: number }>();
  for (const card of cards) {
    if (card.kind === "spell" && !host.spells.has(card.spellId)) errors.push(`Không có phép "${card.spellId}"`);
    if (card.kind === "item") {
      const item = host.items.get(card.itemId);
      if (!item) errors.push(`Không có trang bị "${card.itemId}"`);
      else if (!item.component) errors.push(`${item.name} là đồ hoàn chỉnh: bộ bài chỉ chứa mảnh ghép`);
    }
    // A deck sent by a client is not trusted to match the type: a basic attack (owner, 2026-12-10), a skill card or anything
    // else is refused.
    if (card.kind !== "spell" && card.kind !== "item") errors.push("Bộ bài chỉ chứa phép và mảnh ghép");
    const key = copyKey(card);
    if (!key) continue;
    const entry = copies.get(key) ?? { card, count: 0 };
    entry.count++;
    copies.set(key, entry);
  }
  for (const { card, count } of copies.values()) {
    if (count > maxCopies) errors.push(`Tối đa ${maxCopies} lá ${cardName(host, card)} (đang có ${count})`);
  }
  return [...new Set(errors)];
};

/** How many cards of each kind a deck holds (the deck-pick screen shows these). */
export const deckCounts = (cards: readonly DeckCard[]): { spell: number; item: number } => ({
  spell: cards.filter((c) => c.kind === "spell").length,
  item: cards.filter((c) => c.kind === "item").length,
});
