# Malus VFX: SEALED

Sealed 2026-12-06 by lead D. Variant `malus` (cocos/assets/scripts/vfx/variants/malus.ts, tag malus-lead-v3; sheets in cocos/assets/resources/vfx/malus-lead/).
Every clip comes from lead-v3. Sealed after 3 rounds, the brief's cap.
Default: `LOCKED.malus = "malus"` in `cocos/assets/scripts/vfx/variants/latest.ts`. The old default was malus-v5. Changing anything here needs the owner's word.

## What changed in this optimize pass (owner rules 2026-12-05)
- Malus had no fx-*.png mockup set. A full-kit set was painted first, in one palette (art/malus/vfx/mockup/fx-basic, fx-p, fx-q, fx-qpollen, fx-e, fx-r).
- The kit was repainted fresh with Codex imagegen. The code-built white-hot cores are gone; the glow is painted honey and gold.
- Nothing flies from the caster any more, because the text (docs/heroes/malus.md) does not say it does. The bud blooms on the target, the apple appears on the ally, the roots grow on the target, and the tree grows where the text puts it.
- Q roots are drawn at 1.55x. They fill the target card and spill past its edges, with honey glow painted in the grooves.
- The magenta fringe is fixed. The Q and R pages were repainted on a pure blue matte and cut with art/malus/vfx/_work/cut_blue.py (blue key plus edge despill). The old pages are in _work/rejected-v2/.

## Slots
| Slot | What plays | Clip |
|---|---|---|
| Basic | a flower bud bursts on the target | clips/basic.mp4 (the still is cropped to the top row: the shared cast banner covers 5.3-6.4 s) |
| P | an apple bounces on the ally; with pollen, a thick pollen cloud, and the status text comes after it fades | clips/p.mp4, p-pollen.mp4 |
| Q | roots grip the target card, then a pollen burst on q-pollen | clips/q.mp4, q-pollen.mp4, corners |
| E | a protective dome, which breaks, and the ward-break on Kaszhra | clips/e.mp4, e-break.mp4, e-wardbreak.mp4 |
| R | the apple tree with a gold light column; the bounce replays an ally's skill tinted gold | clips/r.mp4, r-bounce.mp4, corners |

## Remaining gaps
1. In r-bounce, the gold HSL replay of Valbrand's Q keeps that hero's near-white hit core. It is the other hero's VFX recoloured by BOUNCE_HSL, not a Malus piece.
2. The roots look see-through for a moment while their painted stages crossfade during growth.
3. The R tree is taller than in fx-r.png (about 2.2 W against about 1.3 W).
4. The Q honey glow is dimmer than in fx-q.png.

## Contents
- `clips/`: each clip with <slot>-peak-vs-mockup.jpg, <slot>-cutcheck.jpg and corner contacts.
- `src/`: malus.ts, malus-common.ts, sheetkit.ts, scenarios__malus.ts, latest.ts.
- `sheets/`: copies of resources/vfx/malus-lead/.
- Handoff: art/malus/vfx/_work/handoff.md.
