# Ravessa VFX: SEALED

Sealed 2026-12-06 by lead D. Variant `ravessa` (cocos/assets/scripts/vfx/variants/ravessa.ts, sheets in cocos/assets/resources/vfx/ravessa/).
Clips: basic, Q, E, R, dodge and the corner lanes come from round lead-v3. P comes from lead-v1; its code has not changed since.
Default: `LOCKED.ravessa = "ravessa"` in `cocos/assets/scripts/vfx/variants/latest.ts`. Changing anything here needs the owner's word.
Sealed after 3 rounds, the brief's cap. The gaps listed below are accepted.

## What changed in this optimize pass (owner rules 2026-12-05)
- The old kit was cut from the mockups. The whole kit was repainted fresh with Codex imagegen in one palette (pages in art/ravessa/vfx/kit/; the old pages are in kit/_old-r2/).
  - The pages were split with hand-placed boxes, each checked to cut only through empty space (_work/box_split.py).
- E used to draw a whole figure with a fist. Now E shows only the effect on the spot: shadow flames as separate left and right painted pieces at the card edges, with soft feet (no flat line).
- Tips only. The kunai is a painted steel tip, never a whole weapon. There are no white-hot code-built cores; the gold cores are painted.
- R: each side-lane stream is one painted curve that rises from the lotus and bends to its target. Left streams are mirrored, and the middle lane stays straight, as in the mockup. Kunai fly along the curve. R now uses two sheet pages (r-1, r-2).

## Slots
| Slot | What plays | Clip |
|---|---|---|
| Basic | steel kunai tip, flash with a small gold core on the target | clips/basic.mp4, basic-left |
| P | lead-v1 passive clip | clips/p.mp4, p-left/right |
| Q | gold-hearted jade star; the steel tip lands over the star at contact; lane 4 mirrors | clips/q.mp4, q-right |
| E | shadow flames on Ravessa's own card (left/right pieces), swap with both diagonals checked | clips/e.mp4, e-diag04, e-diag40 |
| R | lotus, curved painted streams to the targets, kunai along the curves | clips/r.mp4, r-left/right |
| Dodge | thick painted blow streak; the shadow stays on her own card | clips/dodge.mp4 |

## Remaining gaps
1. The gold heart of the Q star is smaller than in fx-q.png, and the jade rays dominate a little.
2. The gold core of the basic flash is slightly smaller than in fx-basic.png.
3. The R lotus and target stars read smaller than in fx-r.png.
4. The basic peak still shows the shared cast banner still fading (shared match-fx timing; not Ravessa's to change).

## Contents
- `clips/`: each slot's clip with <slot>-peak-vs-mockup.jpg, <slot>-cutcheck.jpg and <slot>-corners-contact.jpg.
- `src/`: ravessa.ts, sheetkit.ts, scenarios__ravessa.ts, latest.ts.
- `sheets/`: copies of cocos/assets/resources/vfx/ravessa/.
- Handoff: art/ravessa/vfx/_work/handoff.md.
