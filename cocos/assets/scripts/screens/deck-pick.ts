// The deck-pick screen before the draft (owner, 2026-11-30: "mỗi user dc xếp 10 deck, vô trận chọn 1 deck"): the player's
// decks as tiles (name, theme, how many spells and item components; no basic attacks: owner 2026-12-10, the Draw Phase skill pile gives them), the card list of the deck under the
// pointer in the panel below, a tap picks the deck. Local play shows the 10 starter decks; online play shows the decks
// the server keeps for the guest (the same 10 at first). Rules of a deck: shared/engine/deck.ts.
import { Node } from "cc";
import type { DeckCard, PluginHost } from "../shared/engine/index";
import { deckCounts } from "../shared/engine/index";
import { C, alpha, button, clear, image, onTap, rect, skin, text } from "../ui/kit";

/** A deck as the screen shows it (a starter deck, or a deck the server lists). */
export type PickableDeck = { id: string; name: string; theme: string; cards: DeckCard[] };

/** The cards of a deck grouped by card, most copies first: "3× Cuồng Nộ". */
const cardList = (host: PluginHost, cards: DeckCard[]): string[] => {
  const groups = new Map<string, { label: string; count: number; order: number }>();
  for (const card of cards) {
    const key = card.kind === "spell" ? `s:${card.spellId}` : `i:${card.itemId}`;
    const label =
      card.kind === "spell"
        ? `Phép ${host.spells.get(card.spellId)?.name ?? card.spellId}${host.spells.get(card.spellId)?.speed === "quick" ? " (Nhanh)" : ""}`
        : `Mảnh ${host.items.get(card.itemId)?.name ?? card.itemId}`;
    const entry = groups.get(key) ?? { label, count: 0, order: card.kind === "spell" ? 1 : 2 };
    entry.count++;
    groups.set(key, entry);
  }
  return [...groups.values()].sort((a, b) => a.order - b.order || b.count - a.count).map((g) => `${g.count}× ${g.label}`);
};

/** Art of the deck's most-played spells and items, for the tile (at most four). */
const deckIcons = (cards: DeckCard[]): string[] => {
  const counts = new Map<string, number>();
  for (const card of cards) {
    const id = card.kind === "spell" ? card.spellId : card.itemId;
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([id]) => `art/cards/${id}`);
};

/**
 * Builds the deck-pick screen under `root`: `title` names who picks ("Chọn bộ bài", "Người chơi B chọn bộ bài"),
 * `selected` marks the deck picked last time. Calls `onPick` with the tapped deck, `onBack` from the Menu button.
 */
export const buildDeckPick = (
  root: Node,
  host: PluginHost,
  decks: PickableDeck[],
  onPick: (deck: PickableDeck) => void,
  onBack: () => void,
  title = "Chọn bộ bài",
  selected: string | null = null,
): void => {
  let hovered: PickableDeck | null = decks.find((d) => d.id === selected) ?? decks[0] ?? null;
  let done = false;
  clear(root);
  rect(root, 1920, 1080, 0, 0, C.bg);
  image(root, "bg/menu", 1920, 1080, 0, 0);
  rect(root, 1920, 1080, 0, 0, alpha(C.bg, 170));
  text(root, title, 0, 490, { size: 54, title: true, color: C.gold });
  image(root, "skin/ornament/divider", 640, 40, 0, 445);
  text(root, "40 lá: phép (không tốn mana) và mảnh ghép · lá chiêu và Đánh thường đến từ lượt rút", 0, 410, { size: 22, color: C.muted });
  button(root, "Menu", 140, 50, 850, 505, () => ((done = true), onBack()), "ghost");

  const detail = new Node("deck-detail");
  root.addChild(detail);
  const drawDetail = (): void => {
    clear(detail);
    skin(detail, "panel", 1760, 250, 0, -400, 0.35);
    if (!hovered) return;
    text(detail, `${hovered.name} · 40 lá`, -540, -305, { size: 28, title: true, color: C.gold, align: "left", width: 600 });
    const lines = cardList(host, hovered.cards);
    // Four columns of the grouped card list.
    const perColumn = Math.ceil(lines.length / 4);
    for (let col = 0; col < 4; col++) {
      const chunk = lines.slice(col * perColumn, (col + 1) * perColumn);
      chunk.forEach((line, row) => text(detail, line, -620 + col * 420, -350 - row * 28, { size: 19, color: C.text, align: "left", width: 400 }));
    }
  };

  decks.forEach((deck, i) => {
    const x = ((i % 5) - 2) * 350;
    const y = 220 - Math.floor(i / 5) * 320;
    const frame = deck.id === selected ? "slot-gold" : "slot-steel";
    const tile = skin(root, frame, 330, 300, x, y, 0.35);
    rect(tile, 306, 276, 0, 0, alpha(C.panel, 230), undefined, 10);
    text(tile, deck.name, 0, 112, { size: 30, title: true, color: C.gold, width: 300 });
    text(tile, deck.theme, 0, 52, { size: 17, color: C.text, width: 290 });
    deckIcons(deck.cards).forEach((path, k, all) => image(tile, path, 58, 58, (k - (all.length - 1) / 2) * 66, -30));
    const n = deckCounts(deck.cards);
    rect(tile, 300, 34, 0, -100, alpha(C.dark, 200), undefined, 6);
    text(tile, `Phép ${n.spell} · Mảnh ${n.item}`, 0, -100, { size: 18, title: true, color: C.teal });
    tile.on(Node.EventType.MOUSE_ENTER, () => {
      hovered = deck;
      drawDetail();
    });
    onTap(tile, () => {
      if (done) return;
      done = true;
      onPick(deck);
    });
  });
  drawDetail();
  // Handle for testing in the browser console: `__deckPick.pick("lo-ren")`.
  (globalThis as Record<string, unknown>).__deckPick = {
    decks: decks.map((d) => d.id),
    pick: (id: string) => {
      const deck = decks.find((d) => d.id === id);
      if (!deck || done) return false;
      done = true;
      onPick(deck);
      return true;
    },
  };
};
