# Mordrek VFX: SEALED

Date: 2026-12-06 (lead C, the owner's 2026-12-05 optimize round). Set: v11. Basic from build v11d, P/Q/E/R and the corners from v11c.
Default: `LOCKED.mordrek = "mordrek-vc"` in `cocos/assets/scripts/vfx/variants/latest.ts` (file `variants/mordrek-vc.ts`). Changing anything here needs the owner's word.

## Slots
| Slot | Force | What plays |
|---|---|---|
| Basic | LIGHT (0.9 W flash, 3-frame stop, 3 px) | only the shovel's blade TIP (~0.5 W, no haft, no hand) wrapped in green ghost-fire, leading a ~1 W green crescent smear across the target card centre, a mint flash and embers; the clip shows the basic only (no P reaction) |
| P Grave Toll | reaction only (`mordrek.souls -> mordrek_p`) | after the link: a card burns (basic only), then the soul flies from the enemy grave to Mordrek on a continuous painted tail (tail modules + underlay), never nested in a skill |
| Q Shovel Strike | MEDIUM (1.0 W) | the blade tip plunges into the target centre, two ghost-fire crescents close into the heart shape of fx-q.png; then the burn, then the heal on Mordrek |
| E Bury | MEDIUM | creation order fire -> blade -> mound -> sparks: the mound sits at the target card's feet and hides the blade's root, the tip rises to the centre in bright green skull ghost-fire; burns the number of cards the engine really burnt (`meta.count`), then the shield swirl on Mordrek |
| R Last Rites | HEAVY (1.4 W, 0.1 s stop) | the lantern lowers, the 5 card burns are part of R's own sequence, the skull spirit dives and bursts; the Soul count changes only after R, when the souls fly home |

Every piece is a fresh Codex imagegen painting (kit pages `art/mordrek/vfx/kit/{basic,q,e,r,p}-{1,2}-kit.png`: -1 solids on magenta, -2 light on black), the blade shaped on blade-only Blender renders of the locked shovel (`art/mordrek/vfx/_work/v7/guide-blade-*.png`). Nothing is cut from a mockup; no fill/mask reveals; light pieces carry at most one 0.14 additive copy (no white cores). A shield dent plays nothing; only the break plays (look.md "a dent does not").

## Open items (not blocking the seal)
1. Basic: still smaller and dimmer than fx-basic.png (LIGHT force), and it plays under the shared banner.
2. Q: the heart is slightly smaller than in the mockup, and the damage number covers the blade.
3. E: the skull fire is smaller than fx-e.png's burst.
4. Burned cards fly between the foe's deck and grave at the right screen edge, outside the board crop.

## Contents
- `clips/`: basic, p, q, q-corner, e, e-corner, r, r-corner (.mp4), each with `<slot>-peak-vs-mockup.jpg` and `<slot>-cutcheck.jpg`
- `src/`: `mordrek-vc.ts`, `sheetkit.ts`, `scenarios__mordrek.ts`, `latest.ts`
- `sheets/`: every `<skill>-<n>-spritesheet.png/.json` (live copies in `cocos/assets/resources/vfx/mordrek/`)
- Mockups: `art/mordrek/vfx/mockup/`. Rounds: `art/mordrek/vfx/clips/v7`..`v11`.

## The VFX depends on these files
- `packages/shared/src/content/heroes/mordrek.ts` (Souls, burns, Q heal, E shield)
- `cocos/assets/scripts/vfx/variants/sheetkit.ts`, `vfx/registry.ts`, `vfx/reactions.ts` (`mordrek.souls -> mordrek_p`), `vfx/scenarios/mordrek.ts`
- `screens/match-fx.ts`: `burnCountOf` (additive 2026-12-06) sets `meta.count` for mordrek_q/e/r from the foe deck size change
- `vfx/variants/all.ts`, `vfx/variants/latest.ts` (the LOCKED map)
