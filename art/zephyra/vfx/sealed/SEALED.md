# Zephyra VFX: SEALED

Date: 2026-12-05. Set: v8.1, the full set. The E glints are larger and twinkle longer. The other slots match v7.
Default: `LOCKED.zephyra = "zephyra"` in `cocos/assets/scripts/vfx/variants/latest.ts` (file `variants/zephyra.ts`). Changing anything here needs the owner's word.

## Slots
| Slot | Force | What plays |
|---|---|---|
| Basic | LIGHT, ~0.9 W | a feather rides a gust from her card centre to the target (head + fading trail copies); on hit, the soft mint wind tail under the warm gold four-point star |
| P Tailwind | on ally | Standby: a small wind cocoon blooms on the ally. Break: `zephyra_shield_break` (wind and feathers) on the emptied card, then one feather hops on a low gust to the adjacent ally and a cocoon blooms there |
| Q Gale Burst | MEDIUM, ~1.9 x 2.3 W | a short flare on her card only (nothing travels to the ally); the ground base is drawn first, then the full painted tornado (K 1.4) rises round the ally and unwinds. The Shield number shows only after the tornado has formed |
| E Eye of the Storm | MEDIUM | a flare on her card, nothing travels; a gold glint flash; the painted wind ribbon; the flat wind ring (scale 1.2) and a taller, softer copy round the ally with the calm gold eye; about ten larger gold glints that twinkle round the ring at its peak; the number shows after the ring and the bloom |
| R Bão Lốc | team | a flare on her card; two mirrored wings open at the board centre; wind streams pour onto every ally; cocoons bloom |

The shield break plays only when a shield she gave is emptied, and it is never nested in a skill clip. Every piece is painted (`art/zephyra/vfx/`); nothing is cut from a mockup.

## Open items (not blocking the seal)
1. E: the ribbon is thinner and straighter than the mockup's.
2. `e-break.mp4` was not re-recorded in v8.1 (it shows the shared break).
3. The Q banner is shared UI and was left as is.

## Contents
- `clips/`: basic, p, q, q-break, e, e-break and r (.mp4), with `<slot>-peak-vs-mockup.jpg` and `<slot>-cutcheck.jpg`
- `src/`: `zephyra.ts`, `sheetkit.ts`, `scenarios__zephyra.ts`, `latest.ts`
- `sheets/`: every `<skill>-<n>-spritesheet.png/.json`; -1 is the light pieces and -2 the solid ones (the live copies are in `cocos/assets/resources/vfx/zephyra/`)
- Mockups are in `art/zephyra/vfx/mockup/`.

## The VFX depends on these files
- `packages/shared/src/content/heroes/zephyra.ts` (Shield, Standby, transfer)
- `cocos/assets/scripts/vfx/variants/sheetkit.ts`, `vfx/registry.ts`, `vfx/reactions.ts`, `vfx/scenarios/zephyra.ts`
- `vfx/variants/all.ts`, `vfx/variants/latest.ts` (the LOCKED map), and `screens/match-fx.ts` (findShieldBreaks, `zephyra_shield_break`)
