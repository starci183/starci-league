import type { DeckCard } from "../engine/deck.ts";

/**
 * The 10 starter decks every player gets (owner, 2026-11-30: "ban đầu mỗi user dc xếp 10 deck, vô trận chọn 1 deck và
 * đánh"). Each is 40 cards of spells (content/spells.ts) and item components (content/items.ts), within the deck rules
 * (`RULES.deck`, `validateDeck`); skill cards and basic attacks come from the Draw Phase skill pile in the game (owner,
 * 2026-12-02: the decks lost their basic attacks and were refilled with spells and items of the same plan; owner,
 * 2026-12-10: the short 2026-12-09 return of attacks to the decks is reverted, these are the 12-02 lists again). Each deck
 * plays a different plan, named by its Vietnamese `theme`.
 */
export type StarterDeck = {
  /** Stable id: the server seeds it once per player and the client remembers the last one picked. */
  id: string;
  name: string;
  theme: string;
  cards: DeckCard[];
};

/** A deck written as counts: spell id → copies and item component id → copies. */
type DeckRecipe = { id: string; name: string; theme: string; spells?: Record<string, number>; items?: Record<string, number> };

/** Expands a recipe into its 40 cards: spells first, then items, in the order written. */
const build = (recipe: DeckRecipe): StarterDeck => {
  const cards: DeckCard[] = [];
  for (const [spellId, n] of Object.entries(recipe.spells ?? {})) for (let i = 0; i < n; i++) cards.push({ kind: "spell", spellId });
  for (const [itemId, n] of Object.entries(recipe.items ?? {})) for (let i = 0; i < n; i++) cards.push({ kind: "item", itemId });
  return { id: recipe.id, name: recipe.name, theme: recipe.theme, cards };
};

const RECIPES: DeckRecipe[] = [
  {
    id: "cuong-phong",
    name: "Cuồng Phong",
    theme: "Cuồng Nộ, Liên Kích và đồ công: mỗi lá Đánh thường rút được thành một đòn thật đau cho tướng chủ lực.",
    spells: { frenzy: 3, haste: 3, exhaust: 3, root: 3, smite: 3, "blood-moon": 3, flash: 3, ignite: 3, blind: 2, "true-sight": 2 },
    items: { "long-sword": 3, "recurve-bow": 3, glove: 3, "giants-belt": 3 },
  },
  {
    id: "phep-nhanh",
    name: "Phép Nhanh",
    theme: "Giữ bài, đáp trả bằng lá Nhanh: phá phép, câm lặng, bẫy và tàng hình.",
    spells: {
      counterspell: 3,
      silence: 3,
      exhaust: 3,
      stealth: 3,
      "net-trap": 3,
      "spike-trap": 3,
      barrier: 3,
      "true-sight": 3,
      "stone-form": 3,
      cleanse: 3,
      flash: 3,
      "mana-spring": 3,
      foresight: 3,
      undying: 1,
    },
  },
  {
    id: "lo-ren",
    name: "Lò Rèn",
    theme: "Đủ cả 8 mảnh ghép: ghép đồ hoàn chỉnh sớm và mặc kín 3 ô cho tướng.",
    spells: { "mana-spring": 3, foresight: 3, haste: 3, barrier: 3, heal: 2, frenzy: 2 },
    items: { "long-sword": 3, "oversized-rod": 3, "recurve-bow": 3, glove: 3, "chain-vest": 3, cloak: 3, "giants-belt": 3, tear: 3 },
  },
  {
    id: "thanh-quang",
    name: "Thánh Quang",
    theme: "Hồi máu, lá chắn và thánh địa: đội của bạn cứ đứng vững cho tới khi đối thủ cạn bài.",
    spells: { heal: 3, barrier: 3, "holy-light": 3, sanctuary: 3, cleanse: 3, undying: 3, "mana-spring": 3, "stone-form": 3, "net-trap": 2, taunt: 2 },
    items: { "giants-belt": 3, "chain-vest": 3, cloak: 3, tear: 3 },
  },
  {
    id: "hoa-nguc",
    name: "Hỏa Ngục",
    theme: "Thiêu Đốt, Trăng Máu và Băng Giá: sát thương theo lượt, đốt đối thủ từ từ.",
    spells: { ignite: 3, "blood-moon": 3, smite: 3, frost: 3, blind: 3, "mana-spring": 3, "spike-trap": 3, exhaust: 3, silence: 3, root: 3, foresight: 2 },
    items: { "oversized-rod": 3, tear: 3, glove: 2 },
  },
  {
    id: "phao-dai",
    name: "Pháo Đài Thép",
    theme: "Khiêu Khích, Hóa Đá và giáp dày: đỡ đòn ở tuyến trên rồi phản công.",
    spells: { taunt: 3, "stone-form": 3, barrier: 3, undying: 3, root: 3, "net-trap": 3, heal: 3, sanctuary: 3, cleanse: 3, exhaust: 3, "spike-trap": 1 },
    items: { "chain-vest": 3, cloak: 3, "giants-belt": 3 },
  },
  {
    id: "bong-dem",
    name: "Bóng Đêm",
    theme: "Ẩn Thân, Tàng Hình rồi dồn sát thương: một nhát quyết định ván đấu.",
    spells: { shroud: 3, stealth: 3, frenzy: 3, "true-sight": 3, flash: 3, blind: 3, smite: 3, haste: 3, switcheroo: 3, teleport: 2 },
    items: { "long-sword": 3, glove: 3, "recurve-bow": 3, cloak: 2 },
  },
  {
    id: "bang-xich",
    name: "Băng Xích",
    theme: "Trói chân, làm mù, câm lặng: đối thủ không đánh nổi một lượt trọn vẹn.",
    spells: { frost: 3, root: 3, "net-trap": 3, silence: 3, blind: 3, exhaust: 3, switcheroo: 3, counterspell: 3, "spike-trap": 3, teleport: 3, "mana-spring": 1 },
    items: { cloak: 3, tear: 3, "oversized-rod": 3 },
  },
  {
    id: "muu-si",
    name: "Mưu Sĩ",
    theme: "Hoán Vị, Đánh Tráo và Hồi Sinh: đổi đường, rút bài, luôn đi trước một bước.",
    spells: { flash: 3, switcheroo: 3, teleport: 3, foresight: 3, sacrifice: 3, "mana-spring": 3, counterspell: 3, "true-sight": 3, stealth: 3, silence: 3 },
    items: { "recurve-bow": 3, glove: 3, tear: 3, "oversized-rod": 1 },
  },
  {
    id: "can-bang",
    name: "Cân Bằng",
    theme: "Mỗi thứ một ít: hồi máu, khống chế, sát thương và đồ. Dễ chơi cho trận đầu.",
    spells: { heal: 3, barrier: 3, ignite: 3, exhaust: 3, silence: 2, haste: 3, frost: 3, root: 2, flash: 2, cleanse: 2 },
    items: { "long-sword": 2, "oversized-rod": 2, "chain-vest": 2, cloak: 2, "recurve-bow": 2, "giants-belt": 2, tear: 2 },
  },
];

/** The 10 starter decks, in menu order. */
export const STARTER_DECKS: StarterDeck[] = RECIPES.map(build);

/** A starter deck by id. */
export const starterDeck = (id: string): StarterDeck | undefined => STARTER_DECKS.find((d) => d.id === id);
