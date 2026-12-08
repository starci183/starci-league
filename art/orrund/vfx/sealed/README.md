# Orrund VFX: SEALED

Date: 2026-12-05. Owner: "orrund chốt r". Set: v13 (basic, P, P-end, Q, E, E-expire v13; R v12 boulders, clip recorded in v13).
basic v14: hand only (owner 2026-12-05). b-fist repainted fresh with Codex imagegen (kit/b-fist2-kit, piece pieces/b-fist.png; the old forearm piece kept as pieces/b-fist-v9-forearm.png): the clenched fist alone, no wrist or forearm, back dissolving into chips; same size (~0.49 W), timing, hit core and LIGHT tier. `clips/basic.mp4` + `clips/basic-hit.jpg` from `clips/v14/` (corners: basic-left, basic-right, basic-swap there).
Default: `LOCKED.orrund = "orrund"` in `cocos/assets/scripts/vfx/variants/latest.ts` (no `?variant=`, gallery and match). Changing anything here needs the owner's word.

## Contents
- `clips/`: basic, p, p-end, q, e, e-expire, r (.mp4, from `art/orrund/vfx/clips/v13/`), `e-wall-break.jpg`, `r-peak.png` (from clips/v12)
- `src/`: copies of `variants/orrund.ts`, `scenarios/orrund.ts` (as `scenarios__orrund.ts`), `variants/sheetkit.ts`, `variants/malus-common.ts`, `variants/latest.ts`
- `sheets/`: `{basic,p,q,e,r}-1-spritesheet.{png,json}` (live copies: `cocos/assets/resources/vfx/orrund/`)
- Mockups `art/orrund/vfx/mockup/`, pieces `art/orrund/vfx/pieces/`, kit `art/orrund/vfx/kit/`, spec `art/orrund/vfx/spec.tsv`, handoff `art/orrund/vfx/_work/handoff.md`

## The VFX depends on these files (a change there can change the look)
Shared content and engine (`packages/shared/src/`):
- `content/heroes/orrund.ts` and `orrund.test.ts`: kit, `orrund.wall` status, end reasons (break/expire)
- `content/balance.ts`: Orrund numbers (p1, p2, q2, e1, e2, r2)
- `content/marks.ts`
- `content/spells.ts`: the taunted status
- `content/index.ts`: hero and status registry
- `engine/host.ts`, `engine/game.ts`, `engine/events.ts`: `statusRemoved { target, id, reason }` event (break | expire | consume | dispel | death | removed)

Client (`cocos/assets/scripts/`):
- `screens/match-fx.ts`: reason-keyed `<status id . -> _>_<reason>` end hook (`orrund_wall_break`, `orrund_wall_expire`), icon removed after the end VFX
- `screens/match.ts`: status icons above the cards
- `vfx/variants/latest.ts`: the LOCKED map
