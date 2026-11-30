import type { PluginHost } from "./host.ts";
import { RULES } from "./rules.ts";

/**
 * One card of a deck, before the game gives it an id: a basic attack, a spell, or an item component. Hero skill cards
 * are not deck cards: they come from the drafted roster (`RULES.skillCopies`). Finished items are made in play
 * (`combineItems`), never put in a deck.
 */
export type DeckCard = { kind: "attack" } | { kind: "spell"; spellId: string } | { kind: "item"; itemId: string };

/** The key a deck card counts copies under: one key per spell id and per item id. */
const copyKey = (card: DeckCard): string | null => (card.kind === "spell" ? `spell:${card.spellId}` : card.kind === "item" ? `item:${card.itemId}` : null);

/** The player-facing name of a deck card, for error messages. */
const cardName = (host: PluginHost, card: DeckCard): string =>
  card.kind === "attack" ? "Đánh thường" : card.kind === "spell" ? (host.spells.get(card.spellId)?.name ?? card.spellId) : (host.items.get(card.itemId)?.name ?? card.itemId);

/**
 * Checks a deck against the deck rules (`RULES.deck`): exactly 40 cards, at most 3 copies of any one spell or item, at
 * least 12 basic attacks, and every spell and item known to the host (items: components only). Returns every broken rule
 * as a Vietnamese message; an empty list means the deck is legal.
 */
export const validateDeck = (host: PluginHost, cards: readonly DeckCard[]): string[] => {
  const errors: string[] = [];
  const { size, maxCopies, minAttacks } = RULES.deck;
  if (cards.length !== size) errors.push(`Bộ bài phải có đúng ${size} lá (đang có ${cards.length})`);
  const attacks = cards.filter((c) => c.kind === "attack").length;
  if (attacks < minAttacks) errors.push(`Cần ít nhất ${minAttacks} lá Đánh thường (đang có ${attacks})`);
  const copies = new Map<string, { card: DeckCard; count: number }>();
  for (const card of cards) {
    if (card.kind === "spell" && !host.spells.has(card.spellId)) errors.push(`Không có phép "${card.spellId}"`);
    if (card.kind === "item") {
      const item = host.items.get(card.itemId);
      if (!item) errors.push(`Không có trang bị "${card.itemId}"`);
      else if (!item.component) errors.push(`${item.name} là đồ hoàn chỉnh: bộ bài chỉ chứa mảnh ghép`);
    }
    if (card.kind !== "attack" && card.kind !== "spell" && card.kind !== "item") errors.push("Bộ bài chỉ chứa Đánh thường, phép và mảnh ghép");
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
export const deckCounts = (cards: readonly DeckCard[]): { attack: number; spell: number; item: number } => ({
  attack: cards.filter((c) => c.kind === "attack").length,
  spell: cards.filter((c) => c.kind === "spell").length,
  item: cards.filter((c) => c.kind === "item").length,
});
