# Item, support and summoner-spell icons

Same procedure as the hero icons ([../prompts/gen.md](../prompts/gen.md), corrections table binding): `gpt-image-2.5-sunburst`
via `art/tools/final_icons.py` (`IMAGE_MODEL=gpt-image-2.5-sunburst NO_STYLE=1`), an approved hero icon as the STYLE reference
only (image 1, `art/crab/final/q-flame-pipe.png`). Our own designs and names, never a Riot icon.

## Rules for every icon

One object or one effect filling the square, big clean shapes, no patterns, engraving or fine detail (shown at 40-64 px),
bright core, plain dark background of the icon's own hue fading to near-black corners, no character, no hand, no text, no
frame. Energy around the subject only where it tells the idea.

## Colour rule (owner 2026-12-03, final): a themed 32-colour palette

Each item has its own colour picked for its material and theme from a 32-colour palette (gold, silver, ivory, bronze, obsidian, ice blue, jade, rose ...); 12 colours are shared by two items. Table with hex: `art/style-test/items/pal32.tsv`. The rainbow rule below is RETIRED.

## Old colour rule (retired): the 7 rainbow colours, ONE colour per item

Red (AD), orange (crit), yellow (attack speed), green (health), blue (mana, magic resist), indigo (armour), violet (AP). A combined item takes the colour of its FIRST component in the recipe. Table: `art/style-test/items/colours.tsv`.

Exact key colour per family (owner 2026-12-03, `art/style-test/items/hex.tsv`): red #E8202A, orange #FF7A1A, yellow #FFD83A (lemon-gold, not amber), green #34C759 (emerald, not yellow-green), blue #1E8BFF, indigo #3D2FD0, violet #B03BE8. Metal trim stays pale white-gold or silver so it does not shift the hue. `art/style-test/items/huecheck.py` measures each icon's hue; more than 12 degrees off is a redo.

## One colour per stat (components, older rule)

A combined item later mixes the colours of its two components, so the colour tells the recipe.

| Component | Stat | Subject | Colour |
|---|---|---|---|
| Kiếm Dài | AD | one straight longsword, point up-right | crimson red |
| Gậy Quá Khổ | AP | an oversized rod with a big orb head | violet |
| Cung Gỗ | attack speed | a wooden recurve bow, drawn string | golden yellow |
| Găng Tay | crit | one leather fighting glove | fiery orange |
| Giáp Lưới | armour | a chain vest, a few big links only | steel silver |
| Áo Choàng | magic resist | a hooded cloak, empty hood | teal |
| Đai Khổng Lồ | health | a huge belt with a big buckle | emerald green |
| Nước Mắt | mana | a single glowing teardrop | deep blue |

## Support cards (art/items/support)

| Card | Subject | Colour |
|---|---|---|
| Đánh thường | one white slash arc with an impact spark | white-gold |
| Vàng | one thick gold coin, plain face | gold |
| Rút Bài | one card flying up off a small deck, plain back | warm white with blue |

## Summoner spells (art/spells)

| Spell | What it does | Subject | Colour |
|---|---|---|---|
| Hồi Máu | heal one ally | a heart of healing light, rising sparkles | green |
| Tốc Biến | two allies swap lanes | two light streaks crossing as they swap | electric cyan |
| Thiêu Đốt | burn over 2 turns, grievous wounds | one fierce flame | orange-red |
| Kiệt Sức | enemy deals 40% less damage | a blade crumbling into ash | ash grey-brown |
| Lá Chắn | shield one ally | a round dome of light | gold |
| Thanh Tẩy | remove every debuff | a chain breaking in pure light | white-silver |
| Trừng Phạt | true damage to a summoned token | a thunderbolt striking down | violet |
| Dịch Chuyển | dead ally returns at once | a ring portal with a pillar of light | magenta |

## Files

`prompts.json` (here and in `art/spells/`) holds the exact subject prompt of each kept image as `[out_dir, slot, prompt]`; every
prompt was wrapped in the shared prefix (image 1 is a style reference only) and suffix (the rules above). Each slot has a
1024 px `<slot>.png` and a `<slot>-256.png`. `sheet-*.jpg` are the contact sheets shown to the owner.

Redraws so far: Giáp Lưới (first try was a dense ring pattern: now about a dozen big rings), Vàng (plain coin: now a glint and
rays), Tốc Biến (one S streak did not say "swap": now two orbs on two opposite arrows), Kiệt Sức (dark, off-style: now bold cel
with a glowing crack), Lá Chắn (bare dome: now a hit splashing off it).

## Combined items (art/items/combined), second pass

36 items, one per pair of the recipe table (`CARD_RECIPES` in starci-league-2 `items.ts`), file name = item id.

The owner rejected the first pass (glow and flames wrapping every weapon, a whole row in one colour, Kiếm Tử Thần and Vô Cực
Kiếm alike) and kept the two that read as solid objects: Mặt Nạ and Quỷ Thư. The second pass follows them and League item icons:

| Wrong (first pass) | Right (owner, 2026-11-29) |
|---|---|
| Neon glow, flames or aura wrapping the object | One solid object in real materials (steel, gold, leather, bone, gem), effects small |
| Near-black background | A rich painted gradient of the item's colour with a soft light swash |
| Colour fixed by the recipe, so a whole row is red | Every item its own colour, the set varied |
| Plain shapes, two swords that look the same | Legendary ornament readable at icon size (trims, inlaid gems, skull, wing, thorn motifs) and a distinct silhouette per item. The "no patterns" rule is for skill icons, not items |
| Small object in empty space | The object huge, close-up, cropped by the edges, on a diagonal |

Script: `combined/run_items.py <jobs.json>` (style references: the two approved first-pass icons, `*-v1.png`). Prompts in
`combined/prompts.json`, sheets `sheet-combined-*.jpg`.

Many item names still carry Riot names (Rabadon, Nashor, Warmog, Sterak, Shojin, Liandry, Luden, Manamune, Morello,
Guinsoo, Hextech, Kraken). The art is our own; the names belong to the owner's rename pass.

## Third pass: the hero set's look (owner, 2026-11-29)

Compared side by side with the hero skill icons, the second pass was a different concept: bright coloured backgrounds, lit like
a product shot, gritty painted metal, gold everywhere. The owner had every item and the 8 components moved to the hero look:

| Wrong (second pass) | Right |
|---|---|
| A bright coloured background filling the frame | Dark background, near-black corners, a soft glow of the item's hue only behind it |
| Lit from outside like a product shot | Lit by its own glow and a rim light, the gem or edge the brightest spot (Clasp's passive icon is the bridge) |
| Painterly metal with scratches | Smooth anime cel shading, clean line, big shapes; ornament kept, big and simple |
| Components drawn as glow and flames (first pass) | Solid objects like the items, simpler: a few trims or one small gem |

Colour audit before the final pass: the names win (Áo Choàng **Bạc** is silver cloth with a teal glow, not teal cloth; Đao Tím
violet, Bùa Xanh blue, Tim Băng ice, Áo Choàng Lửa fire, Khăn Giải Thuật silver). Giáp Lưới is neutral steel grey, never blue
(blue is Nước Mắt's). Blue was on eight items, so Vọng Âm Luden moved to magenta and Lời Thề Hiệp Sĩ to silver and gold;
Bùa Xanh keeps the blue. Giáp Máu Warmog was green like Giáp Gai and the owner could not tell them apart: it is now blood red, a rounded plate with dome pauldrons and a ruby core, no spikes; Giáp Gai keeps green and the thorns. Two items of one kind (armour, sword) must differ in both colour and silhouette.

Scripts: `combined/to_hero_look.py` (design reference = the item itself, style = Clasp passive + Crab Q),
`components/run_components.py` (style = three converted items). Prompts: `combined/prompts-hero-look.json`,
`components/prompts.json`.
Same fix for Nanh Nashor (green like Diệt Khổng Lồ: now violet) and Bùa Xanh (a round blue swirl like Nước Mắt: now a tall blue flame on a silver talisman).
