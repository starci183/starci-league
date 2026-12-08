# Pyrra VFX: SEALED

Date: 2026-12-05. Set: v11 (basic, basic-cannon, R and R-rattler from v9; P and E from v10; Q rattler and Q Drum Shell from v11).
Default: `LOCKED.pyrra = "pyrra-lead"` in `cocos/assets/scripts/vfx/variants/latest.ts` (file `variants/pyrra.ts`). Changing anything here needs the owner's word.

## Slots
| Slot | Force | What plays |
|---|---|---|
| Basic (Rattler) | LIGHT, ~0.9 W | teal bolt from her card centre, `basic/mflash` muzzle flash created after the bolt (covers the root); teal hit strip, sparks |
| Basic (Drum Cannon) | LIGHT, ~0.9 W | lobbed shell, `q/boom2` orange starburst (stage driven by time, peak at 35%), splash arcs to the `pyrra.splash` hops with small booms |
| P Frenzy | on self, once per action | orange + teal wisps swirl ~2 W round her card, `p/core` burst with the bubble-gum pop; only on real Frenzy gains (skill clips start with full-HP enemies) |
| Q Rattle Burst | MEDIUM | a steady column: 7 lanes of thin teal dashes (~0.22 W, 0.3 W gap) streaming from her card to the target, `q/muzzle` on her card each volley, teal hit starbursts |
| Q Drum Shell | MEDIUM, ~1.3 W | shell, `q/boom2` boom, 6 `q/tendril*` flame tendrils radiating to the neighbours, `q/tipblast` at the side tips, splash booms |
| E Double Barrel | Quick, reflect | tiled teal laser (whole beam fades in, soft glow head runs to the shooter), round `e/bubble` + cap on her card created after the tiles, burst on the shooter |
| R Grand Finale | HEAVY, ~2.3-2.5 W | rocket with exhaust (exhaust under the body) rises from her centre and dives; `r/mush2` fire mushroom starts on touch, rocket fades over its first 0.1 s; shock ring, embers; Drum Cannon form: boom on every other enemy |

All hot additive copies <= 0.2 (no white push). Every new piece in v8-v11 is a fresh imagegen painting (`art/pyrra/vfx/kit8/`); nothing is cut from a mockup.

## Open items (not blocking the seal)
1. Q rattler: the mockup's column is wider and curved with orange wisps round Pyrra and stacked flashes on the target.
2. Q Drum Shell: the mockup's tip blasts are brighter and its tendrils thicker flame whips.
3. The Q cannon banner reads "Loose Cannon" (engine card name, not VFX).

## Contents
- `clips/`: basic, basic-cannon, p, q, q-cannon, q-cannon-corner, e, r, r-rattler, r-corner (.mp4) with `<slot>-peak-vs-mockup.jpg` and `<slot>-cutcheck.jpg` (from `art/pyrra/vfx/clips/v11/`)
- `src/`: `pyrra.ts`, `sheetkit.ts`, `scenarios__pyrra.ts`, `latest.ts`
- `sheets/`: every `<skill>-<n>-spritesheet.png/.json` (live copies: `cocos/assets/resources/vfx/pyrra/`)
- Mockups `art/pyrra/vfx/mockup/`, kits `art/pyrra/vfx/kit/` + `kit8/`, pieces `art/pyrra/vfx/pieces/`, spec `art/pyrra/vfx/spec.tsv`

## The VFX depends on these files
- `packages/shared/src/content/heroes/pyrra.ts` (gun form, `pyrra.frenzy` stacks, splash hops), `content/balance.ts`
- `cocos/assets/scripts/vfx/variants/sheetkit.ts`, `malus-common.ts`, `vfx/registry.ts`, `vfx/reactions.ts`, `vfx/scenarios/pyrra.ts`
- `vfx/variants/all.ts` (`import "./pyrra";`), `vfx/variants/latest.ts` (LOCKED map), `screens/match-fx.ts` (plays the keys)
