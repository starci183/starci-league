# Velothur VFX: SEALED

Date: 2026-12-06 (lead D). Set: leadD v4/v5 of variant `velothur-vc` (basic, E from v4; P, Q, R + corners from v5).
Default: `LOCKED.velothur = "velothur-vc"` in `cocos/assets/scripts/vfx/variants/latest.ts`. Changing anything here needs the owner's word.

## What changed in this optimize pass (owner rules 2026-12-05)
- No white-hot additive copies: `strip()` and `tiles()` no longer draw a second "hot" copy of each piece (it bleached the amber). The painted amber cores are the brightest part.
- Draw order: the R sun (glow, crown, core) is created AFTER the rays, so it covers their roots; the basic bolt is created after its ghosts.
- Tiled paths stay inside their route: the R ray tile was 5.7 W long on a ~2 W route, so rays overshot past the target and behind the sun; the Q beam poked above Lirien. Each tile now lies inside [0, len] (a route shorter than one tile gets one tile shortened to fit).

## Slots
| Slot | Force | What plays | Clip |
|---|---|---|---|
| Basic | LIGHT | flare on his centre, the flame bolt (head + ghosts + leaf shedding) flies up and bends to the target, burst + leaves on the card | clips/basic.mp4 |
| P Unravel | on target | plays once per bursting card: ribbon ring tightens, core burst and flakes (scene reuses the Q chain, so the Q beam plays first) | clips/p.mp4 |
| Q Splitting Ray | MEDIUM | thick tiled beam centre -> first target, burst, thin rays fork to the split targets; beam now ends ON the target | clips/q.mp4, q-diag.mp4 |
| E Abyss Rift | MEDIUM | nothing flies: crack + flame crown on each target, a smaller second pulse | clips/e.mp4 |
| R Gaze of the Deep | whole board | the sun at the BOARD centre (over the ray roots), one short ray per real hit in turn, star + diamonds on each card | clips/r.mp4, r-left.mp4, r-right.mp4 |

Every clip has `<slot>-peak-vs-mockup.jpg` and `<slot>-cutcheck.jpg`. Mockups: `art/velothur/vfx/mockup/`.

## Remaining gaps (not blocking)
1. R: rays play one per hit in sequence (VFX never invents hits), so the mockup's simultaneous 5-ray fan never shows in one frame.
2. P: the P clip opens with the Q beam (its scene is the Q chain); the engine emits no spread event, so the ember to the next carrier shows only when a chain burst does.
3. Basic burst is smaller than the mockup's tall flame plume.
4. Pieces are the 2026-12-04 kit (painted fresh then, not cut from mockups); not repainted in this pass.

## Contents
- `clips/`, `src/` (velothur-vc.ts, malus-common.ts, sheetkit.ts, scenarios__velothur.ts, latest.ts), `sheets/` (live copies in `cocos/assets/resources/vfx/velothur/`).
