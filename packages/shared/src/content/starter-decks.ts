import type { DeckCard } from "../engine/deck.ts";

/**
 * The 10 starter decks every player gets (owner, 2026-11-30: "ban đầu mỗi user dc xếp 10 deck, vô trận chọn 1 deck và
 * đánh"). Each is 40 cards of basic attacks, spells (content/spells.ts) and item components (content/items.ts), within the
 * deck rules (`RULES.deck`, `validateDeck`); the drafted heroes' skill cards are added in the game. Each deck plays a
 * different plan, named by its Vietnamese `theme`.
 */
export type StarterDeck = {
  /** Stable id: the server seeds it once per player and the client remembers the last one picked. */
  id: string;
  name: string;
  theme: string;
  cards: DeckCard[];
};

/** A deck written as counts: basic attacks, then spell id → copies and item component id → copies. */
type DeckRecipe = { id: string; name: string; theme: string; attacks: number; spells?: Record<string, number>; items?: Record<string, number> };

/** Expands a recipe into its 40 cards: attacks first, then spells, then items, in the order written. */
const build = (recipe: DeckRecipe): StarterDeck => {
  const cards: DeckCard[] = Array.from({ length: recipe.attacks }, (): DeckCard => ({ kind: "attack" }));
  for (const [spellId, n] of Object.entries(recipe.spells ?? {})) for (let i = 0; i < n; i++) cards.push({ kind: "spell", spellId });
  for (const [itemId, n] of Object.entries(recipe.items ?? {})) for (let i = 0; i < n; i++) cards.push({ kind: "item", itemId });
  return { id: recipe.id, name: recipe.name, theme: recipe.theme, cards };
};

const RECIPES: DeckRecipe[] = [
  {
    id: "cuong-phong",
    name: "Cuồng Phong",
    theme: "Dồn đánh thường thật nhiều, Cuồng Nộ và Tăng Tốc cho tướng chủ lực lao lên.",
    attacks: 24,
    spells: { frenzy: 3, haste: 3, exhaust: 2, root: 2 },
    items: { "long-sword": 3, "recurve-bow": 3 },
  },
  {
    id: "phep-nhanh",
    name: "Phép Nhanh",
    theme: "Giữ mana, đáp trả bằng lá Nhanh: phá phép, câm lặng, bẫy và tàng hình.",
    attacks: 14,
    spells: { counterspell: 3, silence: 3, exhaust: 3, stealth: 3, "net-trap": 3, "spike-trap": 3, barrier: 2, "true-sight": 2, "stone-form": 2, cleanse: 2 },
  },
  {
    id: "lo-ren",
    name: "Lò Rèn",
    theme: "Đủ cả 8 mảnh ghép: ghép đồ hoàn chỉnh sớm và mặc kín 3 ô cho tướng.",
    attacks: 14,
    spells: { "mana-spring": 2 },
    items: { "long-sword": 3, "oversized-rod": 3, "recurve-bow": 3, glove: 3, "chain-vest": 3, cloak: 3, "giants-belt": 3, tear: 3 },
  },
  {
    id: "thanh-quang",
    name: "Thánh Quang",
    theme: "Hồi máu, lá chắn và thánh địa: đội của bạn cứ đứng vững cho tới khi đối thủ cạn bài.",
    attacks: 14,
    spells: { heal: 3, barrier: 3, "holy-light": 3, sanctuary: 3, cleanse: 3, undying: 3, "mana-spring": 2 },
    items: { "giants-belt": 3, "chain-vest": 3 },
  },
  {
    id: "hoa-nguc",
    name: "Hỏa Ngục",
    theme: "Thiêu Đốt, Trăng Máu và Băng Giá: sát thương theo lượt, đốt đối thủ từ từ.",
    attacks: 16,
    spells: { ignite: 3, "blood-moon": 3, smite: 2, frost: 3, blind: 2, "mana-spring": 3, "spike-trap": 2 },
    items: { "oversized-rod": 3, tear: 3 },
  },
  {
    id: "phao-dai",
    name: "Pháo Đài Thép",
    theme: "Khiêu Khích, Hóa Đá và giáp dày: đỡ đòn ở tuyến trên rồi phản công.",
    attacks: 16,
    spells: { taunt: 3, "stone-form": 3, barrier: 3, undying: 2, root: 2, "net-trap": 2 },
    items: { "chain-vest": 3, cloak: 3, "giants-belt": 3 },
  },
  {
    id: "bong-dem",
    name: "Bóng Đêm",
    theme: "Ẩn Thân, Tàng Hình rồi dồn sát thương: một nhát quyết định ván đấu.",
    attacks: 20,
    spells: { shroud: 3, stealth: 3, frenzy: 3, "true-sight": 1, flash: 2, blind: 2 },
    items: { "long-sword": 3, glove: 3 },
  },
  {
    id: "bang-xich",
    name: "Băng Xích",
    theme: "Trói chân, làm mù, câm lặng: đối thủ không đánh nổi một lượt trọn vẹn.",
    attacks: 15,
    spells: { frost: 3, root: 3, "net-trap": 3, silence: 3, blind: 3, exhaust: 3, switcheroo: 2 },
    items: { cloak: 2, tear: 3 },
  },
  {
    id: "muu-si",
    name: "Mưu Sĩ",
    theme: "Tốc Biến, Đánh Tráo và Dịch Chuyển: đổi đường, rút bài, luôn đi trước một bước.",
    attacks: 15,
    spells: { flash: 3, switcheroo: 3, teleport: 3, foresight: 3, sacrifice: 2, "mana-spring": 3, counterspell: 2, "true-sight": 2 },
    items: { "recurve-bow": 2, glove: 2 },
  },
  {
    id: "can-bang",
    name: "Cân Bằng",
    theme: "Mỗi thứ một ít: đánh thường, hồi máu, khống chế và đồ. Dễ chơi cho trận đầu.",
    attacks: 18,
    spells: { heal: 2, barrier: 2, ignite: 2, exhaust: 2, silence: 1, haste: 2, frost: 2, root: 1 },
    items: { "long-sword": 2, "oversized-rod": 2, "chain-vest": 2, cloak: 2 },
  },
];

/** The 10 starter decks, in menu order. */
export const STARTER_DECKS: StarterDeck[] = RECIPES.map(build);

/** A starter deck by id. */
export const starterDeck = (id: string): StarterDeck | undefined => STARTER_DECKS.find((d) => d.id === id);
