# Tiffany VFX: SEALED

Date: 2026-12-06. Set: v5.3.2. Basic, P and E are from v5.2 (they passed review). Q, R and the Q/E/R corner clips are from v5.3.2, after three rounds (v5.3, v5.3.1, v5.3.2).
Default: `LOCKED.tiffany = "tiffany"` in `cocos/assets/scripts/vfx/variants/latest.ts` (file `variants/tiffany.ts`). Changing anything here needs the owner's word.

## Slots
| Slot | Force | What plays |
|---|---|---|
| Basic | LIGHT | a small note (3 painted variants) flies from her centre with a painted trail and bursts on the target |
| P Fan Love | once, after the action | nothing travels; the ribbon heart blooms ON the healed ally, with a teal plus and teal bits rising. In Q and R it now plays strictly AFTER the skill's own VFX has ended (not nested) |
| Q Encore Note | MEDIUM | v5.3: ONE long painted S-ribbon (`q-3 qlong`, fresh imagegen) grows from her centre toward foe 1, revealed by scale + alpha, never by a fill or mask. A mirrored twin and a second copy braid two strands, and the note head rides the tip. The axis leans at most 50 deg from the launch direction; on far diagonals the note finishes the last stretch from the ribbon tip. On the hit, the repainted `qflare` blooms (1.6 W: white-hot core, teal halo and loops, sampled from fx-q.png; it replaces the amber flare) and the ribbon stays whole through the hit, then fades. The bounce carries the same ribbon on to foe 2 |
| E Healing Ballad | MEDIUM | from the board centre, ellipse rings and the e-3 wave ring with orbiting notes sweep over the enemy row; a burst lands on each foe |
| R Grand Concert | HEAVY each foe | ring, crown and beamed note rise from the river. v5.3: two corner spotlights throw WIDE cones (`r-5 widecone`, fresh imagegen, uniform scale so a longer reach is a wider fan), each sweeping its own side. 60 notes rain on an even grid over the whole enemy half (golden-ratio timing, 0.26-0.34 W, additive teal), so they no longer bunch in the left corner. A burst lands on each foe |

## Open items (not blocking the seal)
1. Q: the flare's loops are smaller and fainter than the mockup's big swirling burst. The mockup ends the ribbon in a large note above the second foe; live, the bounce ribbon runs flat along the enemy row.
2. Q: the skill-name banner covers the middle of the ribbon for its first frames (shared UI).
3. R: the mockup has a cyan swirl ring around each foe card; live, each foe gets the round burst. The notes are still a little sparser than in the mockup.
4. Fan Love (P) still plays at the end of the Q and R clips, because the action heals. It now runs after the skill, not inside it.

## Contents
- `clips/`: basic, p, e and swap-q-v5.2 from v5.2; q, r and the q/e/r corners a0/a4 from v5.3.2, with `q-` and `r-corners-contact.jpg`. Each slot has `<slot>-peak-vs-mockup.jpg` and `<slot>-cutcheck.jpg`
- `src/`: `tiffany.ts`, `tiffany-vc.ts`, `sheetkit.ts`, `scenarios__tiffany.ts`, `latest.ts`
- `sheets/`: every `<skill>-<n>-spritesheet.png/.json`, including the new `q-3` (qlong, qflare) and `r-5` (widecone)
- Kit paintings: `art/tiffany/vfx/_work/kit5/` (q-3-t1 ribbon, q-4-t1 repainted flare, r-5-t1 cone); packer: `art/tiffany/vfx/_work/kit53/pack53.py`; pieces: `art/tiffany/vfx/pieces/kit53/`

## The VFX depends on these files
- `cocos/assets/scripts/vfx/variants/sheetkit.ts`, `vfx/registry.ts`, `vfx/swap.ts` (boardCardAt), `vfx/scenarios/tiffany.ts`
- `vfx/variants/all.ts`, `vfx/variants/latest.ts` (the LOCKED map), and `screens/match-fx.ts`
