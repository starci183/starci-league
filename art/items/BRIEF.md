# Item, support and summoner-spell icons

Same procedure as the hero icons ([../prompts/gen.md](../prompts/gen.md), corrections table binding): `gpt-image-2.5-sunburst`
via `art/tools/final_icons.py` (`IMAGE_MODEL=gpt-image-2.5-sunburst NO_STYLE=1`), an approved hero icon as the STYLE reference
only (image 1, `art/crab/final/q-flame-pipe.png`). Our own designs and names, never a Riot icon.

## Rules for every icon

One object or one effect filling the square, big clean shapes, no patterns, engraving or fine detail (shown at 40-64 px),
bright core, plain dark background of the icon's own hue fading to near-black corners, no character, no hand, no text, no
frame. Energy around the subject only where it tells the idea.

## One colour per stat (components)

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

## Combined items (art/items/combined)

36 items, one per pair of the recipe table (`CARD_RECIPES` in starci-league-2 `items.ts`), file name = item id. The main
colour is the first component's, the accent is the second's (Kiếm Dài + Nước Mắt = crimson spear with a deep blue crystal
head); a doubled component is that one colour alone. The subject shows the passive: crit = a star flash at the tip, revive =
wings, shield on low HP = a ward ring, burn = ghost flames. Prompts in `combined/prompts.json`, sheets `sheet-combined-*.jpg`.

Redraws: Găng Bảo Thạch (three fingers and a thumb: now four and a thumb), Vô Cực Kiếm (flames made it read as Cuồng Đao: now
a clean blade with only the crit star).

Many item names still carry Riot names (Rabadon, Nashor, Warmog, Sterak, Shojin, Liandry, Luden, Manamune, Morello,
Guinsoo, Hextech, Kraken). The art is our own; the names belong to the owner's rename pass.
