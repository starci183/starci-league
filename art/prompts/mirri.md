# Mirri: Leonardo prompts

Style reference: `art/refs/1.webp` to `4.webp` (Image Guidance, style reference, strength mid).
Model: a stylized illustration model (Lucid Origin or Phoenix), 1:1 for icons, 16:9 or 4:5 for the splash.

## Splash (direction A: bipedal cat witch)

```
Fantasy card game champion splash art, anthropomorphic bipedal cat witch named Mirri, slender agile body, long tail,
silver-grey fur with violet tips, amber glowing eyes, confident smirk, three-quarter face view looking at the viewer,
wide-brimmed witch hat with the cat ears poking through, night-violet cloak stitched with small mirror shards,
holding a large ornate silver-framed hand mirror like a shield and weapon, the mirror surface glowing and showing a ghostly
reflection of a spell, other paw with crystal glass claws, dynamic leaning casting pose, light radiating from the mirror,
painterly semi-realistic anime illustration, soft rim light, detailed costume, clean silhouette, dark gradient background
with glittering glass particles, high detail
```

Negative: `text, watermark, logo, extra limbs, extra fingers, human face, blurry, cropped head`

## Skill icons (one shared frame: silver mirror bevel, square, centered symbol, painterly, dark violet background)

| Slot | Name | Prompt core |
|---|---|---|
| Passive | Afterimage | `a cat claw slash followed by a translucent glowing ghost copy of the same slash, silver and violet afterimage trail` |
| Q | Glass Claw | `three sharp crystal glass claw marks tearing through the air, shards flying, single target` |
| E | Mirror Feast | `an ornate hand mirror drawing a stream of red life energy from the front into itself, hungry glow` |
| R | Copycat | `a cracked silver mirror with a foreign glowing spell emblem trapped inside, cat eye reflected in the glass` |

All four are drawn in one 1024x1024 image and cut into four 256x256 icons (`art/tools/split-grid.py`), so the frame and palette match:

```
2x2 grid of four square game ability icons, equal cells separated by thin straight black gutters, same silver mirror bevel
frame and dark violet background in every cell, painterly hand-painted fantasy style, centered bold readable symbols, no text.
Top left: <Passive core>. Top right: <Q core>. Bottom left: <E core>. Bottom right: <R core>.
```

A single icon redrawn alone is wrapped as:

```
Square game ability icon, <core>, centered bold readable symbol, painterly hand-painted fantasy style, silver mirror bevel
border, dark violet background, high contrast, no text
```
