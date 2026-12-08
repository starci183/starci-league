# Krillmaw VFX: SEALED

Date: 2026-12-06 (lead C, the owner's 2026-12-05 optimize round). Set: v5. E, E-corner and P are from v5 (build `krillmaw-v5c`); basic, Q, R and the basic/Q/R corners are from v4 (build `site-v4a`).
Default: `LOCKED.krillmaw = "krillmaw"` in `cocos/assets/scripts/vfx/variants/latest.ts` (file `variants/krillmaw.ts`). Changing anything here needs the owner's word.

## Slots
| Slot | Force | What plays |
|---|---|---|
| Basic | LIGHT | a water bubble shot from her centre with ghosts, then a sea-green splash on the target; no additive twin |
| P | on self | a thick blue water vortex with a sea-green core (~1.3 W) spins on her card, streams twist in and are gulped (fx-p.png) |
| Q | MEDIUM | the lobbed acid glob, then an acid-green burst with orange sparks like fx-q.png (~1.1 W) |
| E | per target | a big twisted water column shoots from her centre to the main target and blooms a water crown, then splits into arcs to each enemy, each landing with a splash. The engine folds the splash hits into the armed basic after E, so that basic draws the column and arcs; the splash reaction fires only the beats |
| R | HEAVY | the geyser rises from the river under the target, up to the board's top edge like fx-r.png (scaled uniformly, never stretched) |

The cores stay cyan/green like the mockups: every `strip()` call passes `hot: 0`, and `flier()` gets the new optional `hotK` parameter (`sheetkit.ts`, additive, default 1 for the other heroes) set to 0, so no additive "white-hot" twin is drawn. No piece was colour-graded. New fresh kit pages this round: the E torrent (column stages, stream arcs, head, landing crowns) and the P vortex, packed into the existing e-1 and p-1 sheets (`art/krillmaw/vfx/_work/kit5.sh`).

## Open items (not blocking the seal)
1. The E arcs are a little flatter than in fx-e.png.
2. Basic: the bubble is smaller than in the mockup.
3. Q: the burst is slightly smaller than in the mockup (~1.1 W vs ~1.3 W).

## Contents
- `clips/`: basic, basic-corner, p, q, q-corner, e, e-corner, r, r-corner (.mp4), each with `<slot>-peak-vs-mockup.jpg` and `<slot>-cutcheck.jpg`
- `src/`: `krillmaw.ts`, `sheetkit.ts`, `scenarios__krillmaw.ts`, `latest.ts`
- `sheets/`: every `<skill>-<n>-spritesheet.png/.json` (live copies in `cocos/assets/resources/vfx/krillmaw/`)
- Mockups: `art/krillmaw/vfx/mockup/`. Rounds: `art/krillmaw/vfx/clips/v4`, `v5`.

## The VFX depends on these files
- `packages/shared/src/content/heroes/krillmaw.ts`
- `cocos/assets/scripts/vfx/variants/sheetkit.ts` (`flier` `hotK`), `vfx/registry.ts`, `vfx/reactions.ts`, `vfx/scenarios/krillmaw.ts`
- `vfx/variants/all.ts`, `vfx/variants/latest.ts` (the LOCKED map), and `screens/match-fx.ts`
