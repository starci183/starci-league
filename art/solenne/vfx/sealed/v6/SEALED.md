# Solenne VFX: SEALED

Date: 2026-12-05
Owner approved: "trò cứ làm theo đề xuất chốt"
Default: variant `solenne` is the default with no `?variant=` (gallery and real match) via `LOCKED` in `cocos/assets/scripts/vfx/variants/latest.ts`. Old variants stay selectable with `?variant=<id>`.
Check: `clips/default-check/` (recorded from a fresh build with NO `?variant=`; see `hit-final-vs-default.jpg`).
Changing anything below needs the owner's word.

## Slot, clip, code version, impact
| Slot | Clip | Code version | Impact kind and size |
|---|---|---|---|
| Basic | clips/basic.mp4 (from clips/v6) | v6 | Pierce 0.7 W: tip piece 0.5 W + afterimage, measured 0.63 / 0.78 / 0.82 W (L1 / mid / L5), 3 f hit-stop, gone 0.3 s after contact |
| P | clips/p.mp4 (v6) | v6 | Magic burst 1.0 W: radial starburst strip, measured 1.12 W, peak 0.11 s, gone by 0.45 s |
| Q | clips/q.mp4 (v6) | v6 | On self 1.1 W: shield 0.8 W, bloom measured 1.04 W, no hit-stop, life 0.5 s |
| E | clips/e.mp4 (v6) | v6 | Pierce 0.7 W: tip 0.5 W, measured 1.03 W (flash ~0.45 W), 3 f hit-stop, gone 0.3 s after contact |
| R | clips/r.mp4 (v6) | v6 | Row, Magic +15% = 1.15 W, centre card: column 1.0 W (travel, may pass board top), crown 1.15 W, side blooms 1.0 W, 4 f hit-stop, gone by 0.9 s |

## Files
- Clips and hit stills: `sealed/clips/` (basic, p, q, e, r; each with `-hit.png`)
- Source copies (`sealed/src/`, `/` written as `__`): variants/solenne.ts, variants/sheetkit.ts, scenarios/solenne.ts, plus `latest.ts` (the LOCKED map)
- Spritesheets and json the variant loads (not copied, listed by path):
- `cocos/assets/resources/vfx/solenne/basic-1-spritesheet.json` (2 KB)
- `cocos/assets/resources/vfx/solenne/basic-1-spritesheet.png` (501 KB)
- `cocos/assets/resources/vfx/solenne/e-1-spritesheet.json` (1 KB)
- `cocos/assets/resources/vfx/solenne/e-1-spritesheet.png` (665 KB)
- `cocos/assets/resources/vfx/solenne/p-1-spritesheet.json` (1 KB)
- `cocos/assets/resources/vfx/solenne/p-1-spritesheet.png` (699 KB)
- `cocos/assets/resources/vfx/solenne/q-1-spritesheet.json` (2 KB)
- `cocos/assets/resources/vfx/solenne/q-1-spritesheet.png` (1145 KB)
- `cocos/assets/resources/vfx/solenne/r-1-spritesheet.json` (2 KB)
- `cocos/assets/resources/vfx/solenne/r-1-spritesheet.png` (1673 KB)
- `cocos/assets/resources/vfx/solenne/r-2-spritesheet.json` (0 KB)
- `cocos/assets/resources/vfx/solenne/r-2-spritesheet.png` (410 KB)
- Mockups: `art/solenne/vfx/mockup/`, pieces `art/solenne/vfx/pieces/`, kit `art/solenne/vfx/kit/`, spec `art/solenne/vfx/spec.tsv`

Known weak (not blocking): E blade thin and pink vs mockup; Q shield about 15 units lower than the mockup.
