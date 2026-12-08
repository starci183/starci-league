# Sangrath VFX: SEALED

Date: 2026-12-05. Set: v3.4 (basic, Q, E, E-break v3.1 code as recorded in v3.2; P + p-match v3.2; R v3.4; R-expire, R-consume v3.2).
Default: `LOCKED.sangrath = "sangrath"` in `cocos/assets/scripts/vfx/variants/latest.ts` (no `?variant=`, gallery and match). Changing anything here needs the owner's word.

R v3.4: the demon (r-demon2) at kx 1.5 / ky 1.4, centre `at(A, 764, 695)`: wingspan ~97% of fx-r.png, horns and wing tips below the top-row HP bars, tail ends inside the board.

## Contents
- `clips/`: basic, p, p-match (P firing in a real match after the basic), q, e, ebreak, r, r-expire, r-consume, corners-basic, corners-q (.mp4, from `art/sangrath/vfx/clips/v3.4/`), and `<slot>-peak-vs-mockup.jpg` + `<slot>-cutcheck.jpg` per slot
- `src/`: copies of `variants/sangrath.ts`, `scenarios/sangrath.ts` (as `scenarios__sangrath.ts`), `variants/latest.ts`
- `sheets/`: `basic-{1,2,3}`, `p-1`, `q-{1,2}`, `e-1`, `ebreak-1`, `r-{1,3,4}` spritesheets (.png/.json; live copies: `cocos/assets/resources/vfx/sangrath/`)
- Mockups `art/sangrath/vfx/mockup/`, pieces `art/sangrath/vfx/pieces/`, kit `art/sangrath/vfx/kit/`, spec `art/sangrath/vfx/spec.tsv`, work `art/sangrath/vfx/_work/`

## Open items (not blocking the seal)
1. **E shield, §8 key.** The shield break still plays under the old key `sangrath_shield_break`. It moves to the reason-keyed end hook (`<status id>_break`) when the shared §8 state work lands in `match-fx.ts`; re-check `ebreak.mp4` then.
2. **AFTER_LINK edit in shared `screens/match-fx.ts`** (authorized by the coordinator, 2026-12-05): an additive opt-in map `AFTER_LINK = { basic_sangrath: "sangrath_blood_price" }` plus 2 lines that play the passive's beat once AFTER the caster's link VFX (never nested). Removing or reformatting it stops P (Blood Price) from showing in real matches.

## The VFX depends on these files (a change there can change the look)
Shared content and engine (`packages/shared/src/`):
- `content/heroes/sangrath.ts` and `sangrath.test.ts`: kit, `sangrath.demon` status (preventDeath passes reason `consume`), `sangrath.e` shield
- `content/balance.ts`: Sangrath numbers
- `engine/host.ts`, `engine/game.ts`, `engine/events.ts`: `statusRemoved { target, id, reason }` (expire | consume | break ...)

Client (`cocos/assets/scripts/`):
- `screens/match-fx.ts`: `AFTER_LINK` (P after basic), reason-keyed end hook (`sangrath_demon_expire`, `sangrath_demon_consume`)
- `vfx/variants/latest.ts`: the LOCKED map
- `vfx/helpers.ts`, `vfx/registry.ts`, `vfx/swap.ts`, `vfx/particles.ts`: motion helpers and key registry used by `variants/sangrath.ts`
