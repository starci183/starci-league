# Brannoch VFX: SEALED

Date: 2026-12-05
Owner approved: "trò cứ làm theo đề xuất chốt"
Default: variant `brannoch` is the default with no `?variant=` (gallery and real match) via `LOCKED` in `cocos/assets/scripts/vfx/variants/latest.ts`. Old variants stay selectable with `?variant=<id>`.
Check: `clips/default-check/` (recorded from a fresh build with NO `?variant=`; see `hit-final-vs-default.jpg`).
Changing anything below needs the owner's word.

## Slot, clip, code version, impact
| Slot | Clip | Code version | Impact kind and size |
|---|---|---|---|
| Basic | clips/basic.mp4 (from clips/v4) | v4 | Slash: smear and flash 0.9 W (g 0.66), 3 f hit-stop, life 0.35 s |
| P | clips/p.mp4 (v4) | v4 | Slash on the prey (gash 0.9 W, g 0.4, 0.35 s) + on self p-flare 1.1 W (0.5 s) |
| Q | clips/q.mp4 (v4) | v4 | Heavy: smear 1.2 W (g 0.53), flash core ~1.2 W, chips to 1.5 W, 6 f hit-stop, life 0.6 s |
| E | clips/e.mp4 (v4) | v4, chain art v3 (link sprites + leaf spear) | Pierce: hit burst ~0.7 W visible (k1 0.66), 0.04 s hit-stop, latch/hit bursts 0.3 s |
| R | clips/r.mp4 (from clips/v2) | v2 (curved r-smear slash, r-axe flash, r-crack, rocks); `lastFell` unchanged since | Heavy reference (R unchanged by the impact framework), 0.08 s hit-stop |

## Files
- Clips and hit stills: `sealed/clips/` (basic, p, q, e, r; each with `-hit.png`)
- Source copies (`sealed/src/`, `/` written as `__`): variants/brannoch.ts, variants/malus-common.ts, scenarios/brannoch.ts, plus `latest.ts` (the LOCKED map)
- Spritesheets and json the variant loads (not copied, listed by path):
- `cocos/assets/resources/vfx/brannoch/basic-1-spritesheet.json` (5 KB)
- `cocos/assets/resources/vfx/brannoch/basic-1-spritesheet.png` (163 KB)
- `cocos/assets/resources/vfx/brannoch/basic-2-spritesheet.json` (0 KB)
- `cocos/assets/resources/vfx/brannoch/basic-2-spritesheet.png` (10 KB)
- `cocos/assets/resources/vfx/brannoch/e-1-spritesheet.json` (5 KB)
- `cocos/assets/resources/vfx/brannoch/e-1-spritesheet.png` (234 KB)
- `cocos/assets/resources/vfx/brannoch/e-2-spritesheet.json` (0 KB)
- `cocos/assets/resources/vfx/brannoch/e-2-spritesheet.png` (94 KB)
- `cocos/assets/resources/vfx/brannoch/e-3-spritesheet.json` (0 KB)
- `cocos/assets/resources/vfx/brannoch/e-3-spritesheet.png` (13 KB)
- `cocos/assets/resources/vfx/brannoch/p-1-spritesheet.json` (1 KB)
- `cocos/assets/resources/vfx/brannoch/p-1-spritesheet.png` (150 KB)
- `cocos/assets/resources/vfx/brannoch/p-2-spritesheet.json` (0 KB)
- `cocos/assets/resources/vfx/brannoch/p-2-spritesheet.png` (16 KB)
- `cocos/assets/resources/vfx/brannoch/q-1-spritesheet.json` (5 KB)
- `cocos/assets/resources/vfx/brannoch/q-1-spritesheet.png` (209 KB)
- `cocos/assets/resources/vfx/brannoch/q-2-spritesheet.json` (0 KB)
- `cocos/assets/resources/vfx/brannoch/q-2-spritesheet.png` (19 KB)
- `cocos/assets/resources/vfx/brannoch/r-1-spritesheet.json` (10 KB)
- `cocos/assets/resources/vfx/brannoch/r-1-spritesheet.png` (616 KB)
- `cocos/assets/resources/vfx/brannoch/r-2-spritesheet.json` (0 KB)
- `cocos/assets/resources/vfx/brannoch/r-2-spritesheet.png` (173 KB)
- Mockups: `art/brannoch/vfx/mockup/`, pieces `art/brannoch/vfx/pieces/`, kit `art/brannoch/vfx/kit/`, spec `art/brannoch/vfx/spec.tsv`

Note: R has no v4 clip; the sealed R is the v2 clip, and the code in `variants/brannoch.ts` `lastFell` is the v2 code (the default check plays it).
