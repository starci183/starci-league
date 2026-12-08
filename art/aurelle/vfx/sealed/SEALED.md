# Aurelle VFX: SEALED

Sealed 2026-12-06 by lead D, as variant `aurelle`. The code is in cocos/assets/scripts/vfx/variants/aurelle.ts and the sheets are in cocos/assets/resources/vfx/aurelle-lead/.
Clips: basic, P, Q and R (with their corners) come from lead-v2 (tag aurelle-lead-v2c). E and its corners come from lead-v3 (tag aurelle-lead-v3e). Lead-v3 changed only the E code (burst 1.5x, trail 1.1x).
Default: `LOCKED.aurelle = "aurelle"` in `cocos/assets/scripts/vfx/variants/latest.ts`. Changing anything here needs the owner's word.

## What changed in this optimize pass (owner rules 2026-12-05)
- Every piece was repainted fresh with Codex imagegen in one palette. The kit pages are in art/aurelle/vfx/kit/leadD/; the round-1 pages are in _r1/. The old pieces had been cut from mockups.
- Q shows only the spear HEAD, about 0.4 W, on a thick light ribbon. The whole spear stuck in the card is gone, and so is the white additive copy.
- The nested passive is gone. P (book) no longer plays inside Aurelle's own Q/E/R. P plays only when an ally's link paid the mana.
- R: a new mockup (mockup/fx-r.png; the old one is _old-fx-r.png). A sunbeam falls diagonally from the sky onto the target. It never starts at her card.
- No white-hot cores. The brightness is painted gold.

## Slots
| Slot | Force | What plays | Clip |
|---|---|---|---|
| Basic | LIGHT | gold dart to the opposite card, tall starburst on the card | clips/basic.mp4, basic-left/right/diag |
| P | passive | gold book at the foot of her card, faint fan, two light curls outside the card edges | clips/p.mp4 |
| Q | bind | thick ribbon from her card, small spear head, wraps the target, gold rays | clips/q.mp4, q-left/right/diag |
| E | MEDIUM | orb with bead trail flies to the target, the star bursts large on the card, orb on top | clips/e.mp4, e-left/right/diag |
| R | HEAVY | thick sunbeam falling from the sky, sun burst and ring on the card | clips/r.mp4, r-left/right/diag |

## Remaining gaps
1. The shared cast banner is still fading over the river during the basic and P hits (shared match-fx timing; it never covers the hit).
2. P: the book is a bit wider than in the mockup (~1.2 W vs ~1.1 W), and the curls are shorter than the mockup's tall arcs.
3. E: the bead trail is thinner and dimmer than the glowing trail in fx-e.png.
4. The e-1 and r-1 pages were split with _work/lead-v1/split_cc.py, because their rows overlap.

## Contents
- `clips/`: each slot's clip with <slot>-peak-vs-mockup.jpg and <slot>-cutcheck.jpg, plus corner contacts.
- `src/`: aurelle.ts, sheetkit.ts, scenarios__aurelle.ts, latest.ts.
- `sheets/`: copies of resources/vfx/aurelle-lead/.
- Handoff: art/aurelle/vfx/_work/handoff.md.
