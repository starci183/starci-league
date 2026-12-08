# Brannoch VFX: SEALED

Date: 2026-12-05. Set: v6.24 (all five slots, built and recorded from one build).
Default: `LOCKED.brannoch = "brannoch"` in `cocos/assets/scripts/vfx/variants/latest.ts` (no `?variant=`, gallery and match). Changing anything here needs the owner's word.
The earlier seal (v4 basic/P/Q/E, v2 R) is kept unchanged in `sealed/v4/`.

## Slots
| Slot | Force | What plays |
|---|---|---|
| Basic | LIGHT: 0.05 s hit-stop, shake 2 | b-tip (head only) chops through the target; thin b-trail arc inside the card, with b-trail-solid under it so it reads on red cards; b-flash; gold shards and flakes |
| P | on self (stack reaction) | jagged p-slash tear on the prey, drawn over the head, plus p-chips; then the p-flare on Brannoch's card; the stack number ticks at the flare peak; 1.5 s once-guard |
| Q | MEDIUM: 0.067 s hit-stop, 0.45 s life, shake 4 | q-tip (head only) sweeps up; a short q-trail crescent fading inside the card; dense gold q-burst left of the head, drawn UNDER the head at alpha 1.0, plus one small glint over the contact edge; gold sparks and debris; heal leaves on his card |
| E | MEDIUM: 0.067 s hit-stop | chain of link-a/link-b over an e-band from his card, fading at the root; e-spear and e-bite spray at the hook; pull; no state VFX of its own |
| R | HEAVY: 0.1 s hit-stop, 0.6 s life, jolt 8 | whole r-pillar shaft ending at the target card; thick r-smear crescent from the upper side, kept on screen; r-tip bite; r-flash, r-crack, rocks, low dust at the feet; no gold line to Brannoch |

Every piece is a fresh imagegen painting. No piece traces to a mockup layer (`_work/layers/` stays on disk, read by nothing live). Every glow and stroke piece scans clean at its box edges, and no fill reveals remain (no straight cuts). The R effect stays at least 28 px inside the screen top, and the Q spray at least 47 px inside the left edge at the corner lane.

## Open items (not blocking the seal)
1. **Q core colour.** The Q burst's core reads pale yellow rather than fully gold-white. At the peak, the off-head bands are body about (255,235,111) against fx-q (253,225,109), and core about (255,245,128) against (253,247,168): blue is about 40 low in the core. Accepted at the seal.
2. **E root and pin mapping.** The engine's `root` status maps to the shared Cấm Đánh effect, and `brannoch.pinned` maps to Khóa Chân. That mapping belongs to the coordinator's shared-effects pass; `variants/brannoch.ts` draws no state VFX for them.

## Contents
- `clips/`: basic, p, q, e, r, r-l1, r-l5 (R in the corner lanes), red-basic, red-q, red-p (.mp4, from `art/brannoch/vfx/clips/v6/`); `<slot>-peak-vs-mockup.jpg`, `<slot>-hit.png`, `<slot>-cutcheck.jpg` (plus r-l1, r-l5), `p-gash-hit.png`, `basic-red.jpg`, `q-red.jpg`, `p-red.jpg`, `q-heal.jpg`, `r-corners-contact.jpg`
- `src/`: copies of `variants/brannoch.ts`, `variants/malus-common.ts`, `scenarios/brannoch.ts` (as `scenarios__brannoch.ts`), `variants/latest.ts`
- `sheets/`: `basic-{1,2}`, `p-{1,2}`, `q-{1,2}`, `e-{1,2,3}`, `r-{1,2}` spritesheets (.png/.json; live copies: `cocos/assets/resources/vfx/brannoch/`)
- Mockups `art/brannoch/vfx/mockup/`, pieces `art/brannoch/vfx/pieces/`, kit `art/brannoch/vfx/kit/`, spec `art/brannoch/vfx/spec.tsv`, paint and cut scripts `art/brannoch/vfx/_work/trail6/`, proofs `art/brannoch/vfx/clips/v6/`

## The VFX depends on these files (a change there can change the look)
Shared content and engine (`packages/shared/src/`):
- `content/heroes/brannoch.ts`: kit, momentum prey stacks (`brannoch.prey.<uid>`, `brannoch.momentum`), E root and `brannoch.pinned`
- `content/balance.ts`: Brannoch numbers

Client (`cocos/assets/scripts/`):
- `vfx/variants/all.ts`: the `import "./brannoch";` line
- `vfx/variants/latest.ts`: the LOCKED map
- `vfx/variants/malus-common.ts`: `hash`, `hopsOf`
- `vfx/helpers.ts`, `vfx/registry.ts`, `vfx/swap.ts`, `vfx/particles.ts`, `vfx/reactions.ts`: motion helpers, key registry and stack reactions used by `variants/brannoch.ts`
- `screens/match-fx.ts`: plays the registered keys (not edited by Brannoch)
