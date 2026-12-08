# Borvik VFX: SEALED

Date: 2026-12-06. Set: v2.4 (`cocos/assets/scripts/vfx/variants/borvik-vc.ts`, label "(v2.4, fresh kits)").
Basic, Q break, R and the basic/R corners are from v2.4. P, Q, E and the Q/E corners are from v2.2 (their code has not changed since).
Default: `LOCKED.borvik = "borvik-vc"` in `cocos/assets/scripts/vfx/variants/latest.ts`. The lead adds the LOCKED line; this seal does not touch latest.ts.

## Slots
| Slot | Force | What plays |
|---|---|---|
| Basic | LIGHT, ~0.9 W | the `brim` crescent shield edge chops down onto the target centre (smear + 2 ghosts); a soft `qflare` halo, a `bburst` frost strip, `bchip` ice chips and `bmote` motes; the rim is redrawn on top; 0.05 s hit-stop, jolt; damage after |
| P Song Giáp | on self | a `parc` frost-lightning ring around Borvik's card, two `pclasp` bronze clasps lock the lower corners, two `pplate` plates the upper corners; the stacks show after; `pmote` motes |
| Q Tường Băng | MEDIUM, no travel | a small `qflare` cast on Borvik; on each shielded ally a `qmist` frost strip at the feet, the tall `qwall` crystal wall rises with overshoot, `qlean` spikes at both sides; the shield shows once the wall stands; a dent plays nothing |
| Q break | on the ally | the wall flashes back, shatters: `qburst` frost strip, 10 big `qchunk` shards, 3 `qspike` shards, the wall fades out growing (key `borvik_shield_break`) |
| E Đứng Sau Tôi | self | edge only: `eglow` behind, the `erim` inverted arch rises at Borvik's feet with overshoot, `esplash` strip, `echip` chips; no whole shield |
| R Pháo Đài Băng | whole row, a scene | `rspire` crystal pillars with bronze bands rise in the gaps and both ends (centre outward) with `rchip` chips; 3 `qmist` strips along the row feet; the `rdome` frost dome rises over the row; 7 `rglint` twinkles; mirrored for the top row |
| Carry (share / redirect / fortress) | ally to Borvik | a `pwisp` flies on a low arc from the protected ally to Borvik, `pmote` motes, then the state |

No white flash and no white-hot additive core anywhere. Every piece is a fresh Codex imagegen kit (`art/borvik/vfx/kit/`, split by `_work/layouts/*.json`, packed from `spec.tsv`).

## Open items (not blocking the seal)
1. Carry reaction (`borvik_share`, `borvik_redirect`, `borvik_fortress`) is never seen in a clip: in the P-share scenario the tank pull sends the hit straight to Borvik, and in the R-carry clip no wisp shows. The keys probably never fire (the share events carry the attacker's skillId). Needs a look in `screens/match-fx.ts` / reactions (shared, not touched).
2. `match-fx` `findShieldBreaks` counts a hit as a break when `e.amount > 0 || left <= 0`, so a dent that also hits HP plays the break (seen with a 40 shield taking 15). Shared code, not touched.
3. Basic: the halo around the target is smaller than the mockup's.
4. A shared white cast highlight on Borvik's card plays on Q (not from this variant).
5. R: the dome is a bit more transparent than the mockup's.

## Contents
- `clips/`: basic, p, q, qbreak, e, r (.mp4), each with `<slot>-peak-vs-mockup.jpg` and `<slot>-cutcheck.jpg`; `basic`, `q`, `e`, `r` with `<slot>-corners-contact.jpg` and `c-<slot>-left/right.mp4`
- `src/`: `borvik-vc.ts`, `sheetkit.ts`, `scenarios__borvik.ts`, `latest.ts`
- `sheets/`: `basic|p|q|e|r-1-spritesheet.png/.json` (live copies in `cocos/assets/resources/vfx/borvik/`)
- Mockups: `art/borvik/vfx/mockup/` (old ones in `mockup/_old/`). Rounds: `art/borvik/vfx/_work/ROUND-1..3.md`.

## The VFX depends on these files
- `packages/shared/src/content/heroes/borvik.ts` (Twin Armor stacks, Q shield, E redirect, R fortress)
- `cocos/assets/scripts/vfx/variants/sheetkit.ts`, `vfx/registry.ts`, `vfx/reactions.ts`, `vfx/scenarios/borvik.ts`
- `vfx/variants/all.ts`, `vfx/variants/latest.ts`, and `screens/match-fx.ts` (plays the keys, finds shield breaks)
