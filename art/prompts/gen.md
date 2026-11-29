# How to generate hero and skill art

Read [../STYLE.md](../STYLE.md) first. This file is the procedure on Leonardo, and the mistakes the owner has already corrected.

## Setup

- Leonardo, Image mode, model Auto Image (it picks Seedream), 1:1, **1 generation per image** (the owner picks, we do not
  spend credits on variants).
- Image guidance:
  - card art: the four style refs `art/refs/1.webp` to `4.webp`;
  - skills: **the hero's approved card art** (for Mirri `art/mirri/v3/card.jpg`) as the character reference, so every skill
    shows the same body, fur, outfit and colors.
- Every prompt starts with which image is what, for example: `Image 1 is the CHARACTER reference: keep her exact body, fur,
  outfit and colors. Images 2-5 are ART STYLE references only.`

## The character lock

Each hero has a character lock: one block of words, copied unchanged into every prompt of that hero. Write it from the
approved card art, never from memory.

Mirri:

```
Mirri, an anthropomorphic cat girl witch: silver-grey fur with violet tiger stripes on her arms, bare furry arms with no
sleeves, humanoid hands with five furry fingers and short dark claws, cat ears, amber eyes, wide violet witch hat with mirror
shards, dark corset and violet cloak, ornate silver hand mirror
```

## Card art

Three-quarter crop from the hips up, the hero fills the card, face three-quarter to the viewer, the prop pointed at the
viewer and breaking the frame edge, background of the hero's own magic (runes, mist, sparks) darker than the hero, rim light,
the hero's palette. No frame, no border, no text.

## Skill art

- **A motif, not a painting.** Skill art is a minimalist illustrated motif: flat shapes, a bold clean outline, 1-2 flat
  colors, no fur texture, no rendered shading, like an emblem the eye reads in one glance. Prompt words: `minimalist flat
  illustration motif, simple bold shapes, thick clean outline, flat colors, no texture, no detailed rendering`.
- **Simple.** One subject, one idea: say exactly what happens and nothing else ("grabs", "drains", "copies").
- **The hand only.** A hand skill shows the hand alone, cropped at the wrist, never the whole arm.
- **Exactly the hero.** A hand is the hero's own hand as in the card art (Mirri: bare striped furry arm, no sleeve). A
  silhouette is the hero's own silhouette (Mirri: cat ears through the hat, tail), never a generic girl.
- Anime cel shading, the hero's 1-2 colors, bright core, dark corners, full bleed. No frame, no border, no text.
- Add a negative line to every skill prompt: `no animal, no real cat, no human girl, no sleeves, no other character`.

## Corrections the owner made (never repeat)

| Wrong | Right |
|---|---|
| Frame or border around the art | Full bleed, the game draws the frame |
| Painterly, many colors, complex scenes | Simple anime, 1-2 hero colors |
| Full body on the card | Three-quarter crop, hips up |
| Empty or flat background on the card | Magic background, mysterious mood |
| Q drawn as claw slashes | Mirri's Q is a simple grab (Pounce) |
| A real cat in a skill | Only Mirri's own hand or silhouette |
| Hands in violet sleeves | Mirri has bare furry arms |
| R shows a human girl with long hair | R shows Mirri's cat silhouette (ears, hat, tail) |
| Two or more variants per prompt | One generation per image |
| A whole arm in a hand skill | The hand only, cropped at the wrist |
| Detailed painted skill art (fur, shading) | Minimalist flat motif, illustrative |
