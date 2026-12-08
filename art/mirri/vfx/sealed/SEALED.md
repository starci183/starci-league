# Mirri VFX: SEALED

Date: 2026-12-05. Set: v7.2 (all five slots). The Q, E and R corner clips are from v7.1; their geometry did not change in v7.2.
Default: `LOCKED.mirri = "mirri-vc"` in `cocos/assets/scripts/vfx/variants/latest.ts` (file `variants/mirri-vc.ts`). Changing anything here needs the owner's word.

## Slots
| Slot | Force | What plays |
|---|---|---|
| Basic | LIGHT, ~0.9 W | A `burst` flare sits on her centre. A star-mote `head` with three `comet` copies flies from her centre (she is a mage, so the basic flies). The hit-stop lasts 0.07 s, then the painted `burst` strip (hot 0, so there is no second white core), sparkles and a jolt play. |
| P Wishing Glass | on self, once | The `p-mirror` opens on her card. The `p-swirl` is created AFTER the mirror, so it turns in and over the glass, and it is smaller and softer than in v6. The `p-card` slides out toward her hand with ghosts, shards and sparks. It plays only through `mirri_wish` after the Q/E link and is never nested in a skill clip (the non-P scenarios seed rng 2, so the 25% roll misses). |
| Q Hex Palm | MEDIUM | Nothing leaves her card: the skill text names no travel, so the thread was removed. A `q-flash` cast flare sits on her centre. The fresh pale-lilac `q-paw2` (q-2 page) gathers above the target with two `q-ghost2` paws and stamps down. The `q-ring` star ring, a flash strip (hot 0) and sparkles follow, with a 0.1 s hit-stop and a jolt. There is no HSL core. |
| E Mirror Feast | MEDIUM + heal | Draw order: the flare and bloom first, then the stream, then the mirror, then the vortex. The `e-mirror` (1.7 scale, close to the mockup's 1.9 W) opens on her centre. The foe is hit by an `e-burst` strip. The fresh painted `e-flow` stream (e-3 page) fades and swells in between the foe and the glass: alpha plus scale, a bright head and motes run up into the mirror, and no fill or mask is used. The pluses play only on a heal hop. |
| R Copycat (intro) | no damage | A swirl and a star gather on her card. The fresh vivid gold and violet figure-eight `r-loops` (r-3 page) swells in place around her card and the opposite foe's card (alpha plus scale, nothing thrown). `r-flare` stars bloom on the foe, then on her. The Copycat card appears at the crossing, turns 0-45-80-45-0 in place, and fades. There is no jolt, because the intro deals no damage. The copied R follows, recoloured by match-fx.ts. |

Every new piece (e-flow, r-loops, r-flare, q-paw2, q-ghost2) is a fresh Codex imagegen painting, light on pure black, in colours sampled from that skill's mockup. Prompts and runs are in `art/mirri/vfx/_work/kit7/`, and the cut pieces are in `art/mirri/vfx/pieces/kit7/`. These retired items were removed from the e-1, r-1 and q-1 pages (json entry dropped, rect cleared): the mockup layer cuts `e-stream` and `r-ribbons`, plus `r-bigstar` (box-edge contact), `q-paw`, `q-ghost` (solid pink) and `q-thread-tile`. `reveal()` and `laid()` are gone from the variant.

## Open items (not blocking the seal)
1. Basic: the engine only hits the opposite lane (Clasp), so the target differs from the mockup's diagonal shot to Kaszhra.
2. P: at the peak the violet aura still covers most of the portrait. Lighter than v6, but heavier than the mockup.
3. Q: the ghost paws above the target sit under the shared skill-name banner for most of the cast. On a white card (Borvik) the pale paw reads a little washed.
4. E: the stream is a little slimmer than the mockup's.
5. R: the mockup has a few more small sparkle stars around the loops.

## Contents
- `clips/`: basic, p, q, e and r (.mp4), each with `<slot>-peak-vs-mockup.jpg` and `<slot>-cutcheck.jpg`; also q, e and r `-corners.mp4` with `-corners-contact.jpg` (left, right, diag and top-left diag)
- `src/`: `mirri-vc.ts`, `sheetkit.ts`, `scenarios__mirri.ts`, `latest.ts`
- `sheets/`: every `<skill>-<n>-spritesheet.png/.json` (the live copies are in `cocos/assets/resources/vfx/mirri/`)
- Round log: `art/mirri/vfx/_work/rounds.md`. Mockups are in `art/mirri/vfx/mockup/`.

## The VFX depends on these files
- `packages/shared/src/content/heroes/mirri.ts` (Wishing Glass roll, E heal hop, Copycat source = opposite)
- `cocos/assets/scripts/vfx/variants/sheetkit.ts`, `malus-common.ts`, `vfx/registry.ts`, `vfx/scenarios/mirri.ts`
- `screens/match-fx.ts` (`mirri_wish` hand-gain hook, `<hero>_copy` intro, then the copied R recoloured by `COPY_HUE`)
