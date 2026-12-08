# Valbrand VFX: SEALED

Date: 2026-12-05. Set: v7.2 (every slot and every corner clip from `art/valbrand/vfx/clips/v7.2/`).
Variant `valbrand-vc` (`cocos/assets/scripts/vfx/variants/valbrand-vc.ts`, marker "valbrand-vc tips v7.2"). The lead adds the
LOCKED line in `cocos/assets/scripts/vfx/variants/latest.ts`. Changing anything here needs the owner's word.

## Slots
| Slot | Force | What plays |
|---|---|---|
| Basic | LIGHT, ~0.9 W | melee, nothing flies: the `wind` smear and the `slash` / `slash2` cut lines scale in along the upper-right to lower-left diagonal through the target centre; the steel blade TIP (`tip` + its blue light `tipaura`, one shared frame) sweeps the same line with 3 light ghosts; 0.07 s hit-stop; the blue-white contact `star` (drawn under the tip), sparks, jolt. No gold burst (fx-basic has none) |
| P Steadfast | on self, ~0.9 s | own card only, once: bloom, rising blue wisps, the gold `helmframe` (x1.2, crest above the card) over the portrait with the solid `helm` at 0.15, three orbs (the empty item slots) settling in a row at the card's foot. Plays only through its own reaction (`valbrand.attackReady -> valbrand_p`), never inside a skill clip |
| Q Silencing Strike | MEDIUM | melee: the steel blade TIP appears upper-left and cuts down-right, its point stopping just past the target centre, while the two blue arcs open around the card; 0.1 s hit-stop; blue-white `flash` (drawn under the tip), sparks, two streaks; the violet `chain` snaps tight across the cut (tilted up-right like fx-q). The shared silence mark follows from match-fx after the VFX |
| E Iron Whirl | MEDIUM | melee: the back arc, then the steel blade TIP riding the ellipse point first (fainter on the back half, 3 light ghosts), the front arc drawn under the tip; the point stops left of the target centre with the blade across the card (fx-e); 0.07 s hit-stop; blue-white `flash`, sparks; then the heal motes rise on his own card |
| R Vanguard's Verdict | HEAVY | a small gold flare on his card (trigger only, nothing travels); the gold light `shaft` stands over the target; the silver-gold blade TIP (point down, no hilt, its gold aura at half strength so the silver blade reads) drops with ghosts, its point on the target centre; 0.12 s hit-stop; gold `burst` (under the tip), `wings` x1.15 opening upward, embers, 9 px jolt |

Owner rules applied in v7: VFX show only the blade TIP, never the whole sword (Q, E, R mockups repainted tip-only first; the
whole-sword mockups are in `mockup/_old/*-wholesword.png`); the new tips are fresh Codex paintings over the locked Blender sword
(`art/props/valbrand_sword`), the rear end tapering to nothing (no flat cut); the strips draw no additive white-hot copy; bursts
follow each mockup's colours (no gold burst on basic, Q, E); hits only on the opposite card; status after the VFX.

## Open items (not blocking the seal)
1. Basic: the contact star is bluer than fx-basic's white star.
2. P: the helm frame's crest is lower than fx-p's tall pointed crest (the `helmframe` piece itself; a repaint would fix it).
3. Q: the two blue arcs sit a little to the right of fx-q's pair; the centre flash is bluer than the mockup's white star.
4. E: the centre star is smaller and shorter than fx-e's; the tip is more translucent than the mockup's solid silver.
5. R: the ray fan is smaller than fx-r's, and fx-r's blue sparkle flecks around the wings are missing.

## Contents
- `clips/`: basic, basic-l1, basic-l5, p, q, q-l1, q-l5, e, e-l1, e-l5, r, r-l1, r-l5 (.mp4), each mid slot with
  `<slot>-peak-vs-mockup.jpg` and `<slot>-cutcheck.jpg`, and `<slot>-corners-contact.jpg` (lane 1, mid, lane 5)
- `src/`: `valbrand-vc.ts`, `sheetkit.ts`, `scenarios__valbrand.ts`, `latest.ts`
- `sheets/`: every `<skill>-1-spritesheet.png/.json` plus `spec.tsv` (live copies in `cocos/assets/resources/vfx/valbrand/`)
- Mockups `art/valbrand/vfx/mockup/` (Q, E, R repainted tip-only 2026-12-05). Tip pieces `pieces/solid/tip2-{steel,gold}{,-aura}.png`,
  painted by `_work/tip/paint.sh`, cut by `_work/tip/cutpair.py`. Rounds: `_work/ROUND-1.md` .. `ROUND-3.md`.

## The VFX depends on these files
- `packages/shared/src/content/heroes/valbrand.ts` (opposite-only Q/E/R, E heal, the `valbrand.attackReady` flag)
- `cocos/assets/scripts/vfx/variants/sheetkit.ts`, `vfx/registry.ts`, `vfx/reactions.ts` (`valbrand.attackReady -> valbrand_p`), `vfx/scenarios/valbrand.ts`
- `vfx/variants/latest.ts` (the LOCKED map), `screens/match-fx.ts` (plays the keys; the shared silence mark after Q), `vfx/motifs.ts`
