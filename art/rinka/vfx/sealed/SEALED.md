# Rinka VFX: SEALED

Date: 2026-12-05. Set: v8.2. Q, Q corner and E are from v8.2. Basic, P, R and the E, R corners are from v8.1.
Default: `LOCKED.rinka = "rinka"` in `cocos/assets/scripts/vfx/variants/latest.ts` (file `variants/rinka.ts`). Changing anything here needs the owner's word.

## Slots
| Slot | Force | What plays |
|---|---|---|
| Basic | LIGHT, ~0.9 W | a small `bburst` flare on her centre; a fox-fire `head` flies from her centre with ghosts and `streak` copies; on hit, a `bburst` strip, embers and a jolt; one head per damage hop |
| P Hồ Ly Lướt | on self, ~0.6 s | solid duo pieces from the p-3 sheet, with dark crimson rims, so they read on any card: a `psdash` fox-tail streak across her card, a `pscurl` bloom and 4 petals. It plays only through its own reaction (`rinka.foxDash -> rinka_p`) and is never nested in a skill clip |
| Q | MEDIUM | no fan or weapon (the fan lives only in the icon); a `fanburst` cast on her centre; one crimson ribbon from the q-3 sheet unfurls piece by piece along an S-curve to the target; on hit, a `qslash`, a `fanburst`, petals and a jolt |
| E | swap | the effect swaps the cards itself (the `ring` rides her lifted card); an `eflare` flashes on her new centre; the `twin` flies to the opposite foe; the thick `evortex3` crimson swirl turns inside the foe's card, with the `eribbon` rising into it |
| R | HEAVY | an `rflare` cast; a `bud` flies with the `rtrail` ribbon (the ribbon is created before the head); a 0.12 s hit-stop; the crimson `lotus2` blooms on the target (glow <= 0.2, not whitened) with 12 petals; the damage and the charm icon show at full bloom |

Every piece is a fresh imagegen painting from the kit (`art/rinka/vfx/kit/`), in the palette of the mockups. Nothing is cut from a mockup, and the UI state shows only after the VFX.

## Open items (not blocking the seal)
1. Q: the ribbon seams show, and the top swirl sits low.
2. E: the spiral is shorter than the mockup's.
3. P: the red is heavy.
4. R: the lotus is slightly smaller than the mockup's.
5. The P skill icon is still the old Tinh Hoa icon.

## Contents
- `clips/`: basic, p, q, q-corner, e, e-corner, r and r-corner (.mp4), each with `<slot>-peak-vs-mockup.jpg` and `<slot>-cutcheck.jpg`
- `src/`: `rinka.ts`, `sheetkit.ts`, `scenarios__rinka.ts`, `latest.ts`
- `sheets/`: every `<skill>-<n>-spritesheet.png/.json` (the live copies are in `cocos/assets/resources/vfx/rinka/`)
- Mockups are in `art/rinka/vfx/mockup/`; the old P mockup is kept as `_old-fx-p-essence.png`. Kit: `art/rinka/vfx/kit/`.

## The VFX depends on these files
- `packages/shared/src/content/heroes/rinka.ts` (Fox Dash status, E swap, R charm and pull)
- `cocos/assets/scripts/vfx/variants/sheetkit.ts`, `vfx/registry.ts`, `vfx/reactions.ts` (`rinka.foxDash -> rinka_p`), `vfx/scenarios/rinka.ts`
- `vfx/variants/all.ts`, `vfx/variants/latest.ts` (the LOCKED map), and `screens/match-fx.ts` (plays the keys and the shared card moves)
