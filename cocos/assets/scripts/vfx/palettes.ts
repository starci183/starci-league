// One palette per hero (replaces the old game's heroMap.gen.ts). Colours come from the "Art" section of docs/heroes/<id>.md
// and from the approved art in art/<id>/final/ (Cinderclaw: art/crab/final/), sampled from the card and the skill icons.
// Where the doc and the approved art disagree, the art wins (Zephyra: the doc says sky blue, the art is jade green).
// A form (Pyrra's two guns, Sangrath's demon form) has its own palette: paletteOf(hero, form).
import type { Palette } from "./types";

export const HERO_IDS = [
  "aurelle", "borvik", "clasp", "cinderclaw", "kaszhra", "krillmaw", "lirien", "malus", "mirri", "mordrek",
  "noctua", "pyrra", "ravessa", "rinka", "sangrath", "seluna", "solenne", "valbrand", "velothur", "zephyra", "brannoch", "tiffany",
  "sylvaren", "orrund", "velvette",
] as const;
export type HeroId = (typeof HERO_IDS)[number];

export const PALETTES: Record<HeroId, Palette> = {
  // white and gold: academy uniform, holy light
  aurelle: { core: 0xfffbea, main: 0xf5cf6a, deep: 0x7a4e1a, accent: 0xfff1c2, dust: [0xfff1c2, 0xf5cf6a, 0xffffff] },
  // ice blue, white, fur brown: glacier shield
  borvik: { core: 0xf0faff, main: 0x7fbff2, deep: 0x1e3c70, accent: 0xd8eeff, dust: [0xd8eeff, 0x99c5f5, 0xffffff] },
  // tin bronze, pale stone, turquoise core light
  clasp: { core: 0xeafffd, main: 0x4fd6cf, deep: 0x0c4f56, accent: 0xd2b48c, dust: [0xd7c3b1, 0x6fdbd8, 0xffffff] },
  // black basalt, lava orange, copper
  cinderclaw: { core: 0xfff1c0, main: 0xf07a24, deep: 0x5a1a10, accent: 0xffc24a, dust: [0xffc24a, 0xd67630, 0x8a5a4a] },
  // mantis green and cream
  kaszhra: { core: 0xfbffe6, main: 0x8cc63f, deep: 0x1f3d14, accent: 0xe4ec9a, dust: [0xe4ec9a, 0xa6be57, 0xffffff] },
  // turquoise water, coral, copper
  krillmaw: { core: 0xeafcff, main: 0x2fb4e8, deep: 0x0a3550, accent: 0xff8a6a, dust: [0xd9f1f3, 0x7adaf8, 0xffffff] },
  // crystal blue, silver, white: the reference look of the game
  lirien: { core: 0xf4faff, main: 0xa8c6f0, deep: 0x2a3f70, accent: 0xdfe9ff, dust: [0xcfe1f7, 0xa5bbe1, 0xffffff] },
  // leaf green with a golden glow, bark brown, blossom pink (apple red only on the apple itself)
  malus: { core: 0xfff8d8, main: 0x7cc043, deep: 0x4a3620, accent: 0xffb7cf, dust: [0xf2d873, 0xffb7cf, 0x9fd36a] },
  // violet and lilac: mirror magic
  mirri: { core: 0xf6ecff, main: 0xa45cf0, deep: 0x2b1146, accent: 0xe0c8ff, dust: [0xe5cae1, 0xc29dc9, 0xffffff] },
  // ghost green, moss grey, earth brown
  mordrek: { core: 0xe8fff9, main: 0x4eb5a7, deep: 0x0b2a28, accent: 0xafe8d8, dust: [0xafcec5, 0x4eb5a7, 0x8a7a6a] },
  // warm lantern gold, silver-lilac moth wings
  noctua: { core: 0xfff6e0, main: 0xf2b94a, deep: 0x2b2638, accent: 0xd8cfe8, dust: [0xffe3a0, 0xd8cfe8, 0xffffff] },
  // orange (Drum Cannon) + turquoise (Rattler), charcoal; each gun form has its own palette below
  pyrra: { core: 0xfff2d8, main: 0xff8a2a, deep: 0x1c2e30, accent: 0x3fd8c8, dust: [0xf2c088, 0x79aba6, 0xffffff] },
  // jade teal and silver
  ravessa: { core: 0xeefffa, main: 0x2fbf9a, deep: 0x0a2d24, accent: 0xd6dde0, dust: [0xded2c7, 0x7acaa2, 0xffffff] },
  // Sylvaren: greenwood leaf green, living-wood brown, sunlight gold (no art yet: from docs/heroes/sylvaren.md).
  sylvaren: { core: 0xf4ffe6, main: 0x5fb04a, deep: 0x1c3a1a, accent: 0xe8c860, dust: [0x9fd47a, 0x8a6a3e, 0xffffff] },
  // Orrund: sandstone, moss green, amber-gold glow (approved art art/orrund/final).
  // Velvette: tavern crimson, gold, claret wine (approved art art/velvette/final).
  velvette: { core: 0xfff0c0, main: 0xc8203a, deep: 0x3a0a14, accent: 0xffc84c, dust: [0xffc84c, 0xc8203a, 0xffe9b0] },
  orrund: { core: 0xfff0c0, main: 0xffb02e, deep: 0x5a2a08, accent: 0xffe39a, dust: [0xe8c890, 0xffb02e, 0x8dae3a] },
  // Tiffany: turquoise and silver-white, as her approved art.
  tiffany: { core: 0xf0fffd, main: 0x2fd8c8, deep: 0x0a3b44, accent: 0xc6d6e8, dust: [0x8ff0e6, 0xe8f6ff, 0xffffff] },
  // Brannoch: forest green and ochre, red sap-blood accent.
  brannoch: { core: 0xfff3d6, main: 0x3f8a3a, deep: 0x16281a, accent: 0xd0402a, dust: [0xc8913a, 0x6fa84a, 0xe0603a] },
  // vermilion, white, gold: fox fire
  rinka: { core: 0xfff3ec, main: 0xe8402e, deep: 0x5a0806, accent: 0xffd36a, dust: [0xf2bead, 0xffd36a, 0xffffff] },
  // crimson and black: living blood
  sangrath: { core: 0xffe2dc, main: 0xc4161c, deep: 0x2b0101, accent: 0xff6a5a, dust: [0xe19a94, 0xbc3734, 0x7d0204] },
  // pale violet, gold, white: starlight
  seluna: { core: 0xfffaf0, main: 0xc89ae0, deep: 0x2a1640, accent: 0xffe3a0, dust: [0xf7d7cd, 0xd8a2b3, 0xffffff] },
  // dawn rose-orange, rose gold, white
  solenne: { core: 0xfff4ea, main: 0xf08a6a, deep: 0x5a221a, accent: 0xffc9a0, dust: [0xf6c8a6, 0xeaa785, 0xffffff] },
  // royal blue, silver, gold
  valbrand: { core: 0xf2f6ff, main: 0x3f6fe0, deep: 0x0a1847, accent: 0xe8c46a, dust: [0xeae8d7, 0x908999, 0xe8c46a] },
  // navy and glowing orange: abyss fire
  velothur: { core: 0xfff4c8, main: 0xff8c1a, deep: 0x141828, accent: 0xffcf55, dust: [0xfacb53, 0xd7762e, 0xffffff] },
  // jade green, white feathers, gold: wind
  zephyra: { core: 0xf6fff0, main: 0x7fcf9a, deep: 0x16382a, accent: 0xf3e29a, dust: [0xf3f3cb, 0xb4cea2, 0xffffff] },
};

/** Palettes of a hero's named forms (ctx.meta.form). */
export const FORM_PALETTES: Record<string, Palette> = {
  "pyrra.cannon": { core: 0xfff0d0, main: 0xff8a2a, deep: 0x6c2a10, accent: 0xffc070, dust: [0xf2c088, 0xff8a2a, 0xffffff] },
  "pyrra.rattler": { core: 0xe8fffc, main: 0x2fd6c6, deep: 0x06393f, accent: 0x9ff5ea, dust: [0x9ff5ea, 0x79aba6, 0xffffff] },
  "sangrath.demon": { core: 0xffd0c8, main: 0x9f0d12, deep: 0x120000, accent: 0xff3a2a, dust: [0xbc3734, 0x7d0204, 0x2b0101] },
};

/** A neutral palette for an unknown hero (a hero added before its palette). */
export const NEUTRAL: Palette = { core: 0xffffff, main: 0xcfd8ec, deep: 0x2a3348, accent: 0xeef2ff };

/** The palette of a hero, or of one of its forms when `form` names one. */
export const paletteOf = (hero: string, form?: string): Palette =>
  (form ? FORM_PALETTES[`${hero}.${form}`] : undefined) ?? PALETTES[hero as HeroId] ?? NEUTRAL;
