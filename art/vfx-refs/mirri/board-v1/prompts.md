# Mirri: VFX reference sheets (ChatGPT image gen, web app, no API)

One image per skill: a 16:9 storyboard the VFX code follows (`cocos/assets/scripts/vfx/heroes/mirri.ts`). Rules from docs/VFX.md
"Phong cách chốt": thin 1 px light lines, no geometric circles or rings, faceted material with 2–3 tones, a bright core, offset
4-point star glints, four phases (charge → tension → release → big impact → slow afterglow). Mirri's material: silver mirror
glass shards and violet arcane light (palette: violet main, silver secondary, amber accent = her eyes).

Reference images (attach both): `../match-ref.png` is a real screenshot of the match screen, `../board-ref.png` the board
crop. The VFX must be drawn ON THIS BOARD, in combat, exactly as the player sees it.

Shared prefix for every prompt:

```
In-game combat VFX keyframes for a 2D fantasy card battler. Use the attached board image as the exact background: keep its
layout, lane frames, hero portrait cards, HP bars, water channel and colours; replace the bottom-left ally portrait
(Krillmaw) with Mirri, a silver-grey cat witch with a wide violet hat and an ornate silver hand mirror, and keep the other
portraits. The enemy row is the top row; "the enemy opposite" is the top-left portrait (Ravessa). Make a 2x2 grid of the
same board at four moments: top-left 1 charge (on Mirri's card), top-right 2 release / travel across the board, bottom-left
3 big impact on the target card (with a floating damage number), bottom-right 4 afterglow fading. VFX style: premium
stylized mobile card game, crisp painterly-clean, thin 1-pixel bright edges, faceted silver mirror-glass shards with dark,
mid and light tones and a hot white core, violet arcane light, small amber accent, offset four-point star glints and
twinkling dust. Absolutely no circles, rings, halos or round shockwaves: every shape is made of mirror glass and violet
light. Effects sit over the cards and lanes at the real game scale (a portrait card is about 120 px wide in the board).
```

## Per skill (appended after the shared prefix)

- **passive-afterimage.png:** Passive "Afterimage". After Mirri finishes a Q or E, a translucent silver-violet afterimage of
  that spell peels off her mirror, and the damage it dealt is stored as glowing mirror shards orbiting her (Mirror stacks);
  her next Q/E releases 25% of the stored amount as extra shard burst onto the first enemy. Panels: 1 spell ends, 2 ghost copy
  peels into the mirror, 3 shards gather and orbit her slot, 4 next cast: stored shards fire with the spell, 5 shards spent,
  glints fade.
- **q-hex-palm.png:** Q "Hex Palm", single enemy anywhere, magic damage. Mirri thrusts her striped cat paw; a violet hex
  sigil of glass facets forms on the palm, fires as a fan of thin crystal glass claw shards that home onto one target, impact
  is cracked-glass shatter (no ring), afterglow of drifting glass dust.
- **e-mirror-feast.png:** E "Mirror Feast", the enemy directly opposite, magic damage + heals Mirri 40% of it. Her ornate
  silver hand mirror tilts toward the target, the target's reflection appears in the glass, mirror bites (glass jaws of shards
  snap shut on the target), a stream of red-violet life motes flows back into the mirror and onto Mirri (heal glints).
- **r-copycat.png:** R "Copycat", Quick (an answer on the chain): Mirri copies the ultimate of the enemy opposite and casts
  it as her own. Panels: 1 enemy's ultimate emblem glows (show it as a fiery orange foreign spell glyph), 2 her mirror
  flashes amber cat-eye and catches the reflection, 3 the glyph is pulled into the mirror and recolored violet-silver
  (copy), 4 she unleashes the copied ultimate back as a huge violet glass-and-fire burst, 5 mirror cracks heal, afterglow.
