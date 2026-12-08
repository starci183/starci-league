# In-match VFX reference sheets: shared rules (Codex imagegen, effort max)

Attach `match-ref.png` (the real match screen) and `board-ref.png` (its board). The VFX is drawn ON THIS BOARD, in combat,
exactly as the player sees it. One image per skill, a 2x2 grid of the same board at four moments:
top-left 1 charge (on the caster's card), top-right 2 release / travel across the board, bottom-left 3 big impact on the
target(s) with a floating damage number, bottom-right 4 afterglow fading. Keep the board, lane frames, portrait cards, HP
bars, water channel and colours of the reference; the caster replaces the bottom-left ally portrait (Krillmaw) and the
enemy row is the top row ("the enemy opposite" = top-left, Ravessa). No UI text banners added, no panel labels.

Owner 2026-11-30: the effects are GENTLE and in the same clean anime cel concept as the hero art: soft light, delicate
glints, thin streaks, moderate size; never a screen-filling blast, never heavy particles or blinding glow. The cards stay
readable under the effect.

VFX style (docs/VFX.md "Phong cách chốt"): premium stylized mobile card game, crisp painterly-clean, thin 1-pixel bright
edges, faceted material shapes with dark/mid/light tones and a hot white core, offset four-point star glints, twinkling
dust. Absolutely no circles, rings, halos or round shockwaves: every shape is made of the hero's material. Effects sit at the
real game scale (a portrait card is about 120 px wide on the board).

Spatial correctness (art/style-test/pop-rules.md): one key light from the upper-left; projectiles and beams travel on a
straight axis from the caster's card to the target's card (a bolt does not bend unless the skill says it curves); perspective
consistent with the board (things nearer the viewer larger); the impact sits ON the target card, not beside it.
After generating, inspect the image against these rules and regenerate (up to 3 tries) if any fails.
