# Seluna VFX: SEALED

Date: 2026-12-06. Set: v5.4.2. Basic, P, Q and E are from v5.3 (they passed review). R is from v5.4.2, after three rounds on the per-ally columns (v5.4, v5.4.1, v5.4.2).
Default: `LOCKED.seluna = "seluna"` in `cocos/assets/scripts/vfx/variants/latest.ts` (file `variants/seluna.ts`). Changing anything here needs the owner's word.

## Slots
| Slot | Force | What plays |
|---|---|---|
| Basic | LIGHT | star head with ghosts and trail copies, flying centre to centre; hit strip, 3-frame hit-stop, 2 px jolt, sparks |
| P | on self | once: her card lights up; on the lowest ally a star settles from just above it, with a ring, a bloom and motes rising. Nothing travels |
| Q | heal | a star falls straight DOWN onto the ally, with a vertical tail and puffs, then a bloom strip and splashes. No hit-stop, no shake |
| E | Quick heal | only on the ally card: a hand fades in above it (palm down), light pours from the palm, and a cradle ring loops once |
| R | row heal | a halo and a big star on the BOARD centre; the thread reaches a small star above every ally; a lilac-gold column pours from each small star over its card (v5.4.2: 1.3 W wide, alpha 0.8, a narrow hot core 0.22, held through the heal beat); a soft bloom (0.18) and sparks land on each card |

R in v5.4.x changed only numbers (size, alpha, timing) on the same painted `column` and `bloom` pieces. There was no colour grading and no new code-drawn shapes.

## Open items (not blocking the seal)
1. R: the mockup lights each card with a warm gold frame-glow while the portrait stays crisp. Live, the light pours mostly over the name and the top of the card, and the violet wisps still leave a faint lilac haze on the portraits. A painted "card-frame glow" piece would close this gap.
2. R: the river ribbon is thicker and more saturated violet than in the mockup.
3. E: the palm star reads warm rather than a clear white star (from the v4 handoff); it passed review in v5.3.

## Contents
- `clips/`: basic, p, q (+ q-c0 corner), e (+ e-c0 corner) from v5.3; r from v5.4.2. Each has `<slot>-peak-vs-mockup.jpg` and `<slot>-cutcheck.jpg`
- `src/`: `seluna.ts`, `seluna-vc.ts`, `sheetkit.ts`, `scenarios__seluna.ts`, `latest.ts`
- `sheets/`: every `<skill>-<n>-spritesheet.png/.json` (the live copies are in `cocos/assets/resources/vfx/seluna/`)
- Mockups: `art/seluna/vfx/mockup/`. Round clips: `art/seluna/vfx/clips/v5.4`, `v5.4.1`, `v5.4.2`.

## The VFX depends on these files
- `cocos/assets/scripts/vfx/variants/sheetkit.ts`, `vfx/registry.ts`, `vfx/reactions.ts` (`seluna.passive`, `seluna.standby`), `vfx/scenarios/seluna.ts`
- `vfx/variants/all.ts`, `vfx/variants/latest.ts` (the LOCKED map), and `screens/match-fx.ts`
