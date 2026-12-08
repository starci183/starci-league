# Cinderclaw VFX: SEALED

Date: 2026-12-05. Set: v3 (label "lead E r3"); every clip is from v3.
Default: `LOCKED.cinderclaw = "cinderclaw-vc"` in `cocos/assets/scripts/vfx/variants/latest.ts` (file `variants/cinderclaw-vc.ts`). The lead adds the LOCKED line. Changing anything here needs the owner's word.

## Slots
| Slot | Force | What plays |
|---|---|---|
| Basic | LIGHT, ~0.9 W | a `flare` on his centre; a painted `fireball` flies with a `streak` and ghosts; on hit, a `hitburst` strip (normal blend, never whitened), embers and a jolt |
| P Scrap Shell | card zone | in the Draw Phase a grave Q/E card lifts out of the Mộ, the basalt `shell` closes round it, and it flies with a `trail` and embers into the Tay. It plays from `cinderclaw_shell` when a new hand card has `shell: true` |
| Q Flame Pipe | MEDIUM | a `muzzle` on him; 1 card is forged (`forge` strip + card) and sinks into the Mộ first; then 3 `jet` flame columns erupt on the targets (no travel from the caster), with a second normal copy for density, a `bloom` and embers |
| E Magma Shell | self shell | 1 card forged into the Mộ; the `half` closes into the basalt `shell` round his card (+15 %), a soft `ring`; the shield number shows after the close. Break (`cinderclaw_shield_break`): a `crack`, 6 `plate` pieces fly, then a magma `burst` on the breaker (`cinderclaw.burn`, only after a break). A dent has no VFX |
| R Eruption | HEAVY | 3 cards forged into the Mộ; a `mound` volcano rises from the river centre, a `column` erupts, two lava `arc` fountains fall from the column top onto all 5 enemy cards, a `splash` crown on each, `rock` and `drop` debris, a 6-frame hit-stop |

Every piece is a fresh Codex imagegen painting (`art/cinderclaw/vfx/kit/`, split into `art/cinderclaw/vfx/pieces/`); light-cut pieces are unpremultiplied and drawn with normal blend, so the hue stays true. Nothing is cut from a mockup.

## Open items (not blocking the seal)
1. P: the card is smaller and faster than in the mockup; the flight to the Tay is short.
2. E break: the magma burst on the breaker is small next to the shatter.
3. R: the volcano and the splash crowns are still a bit smaller than the mockup's.
4. Q: the jets are slightly lower than the mockup's.

## Contents
- `clips/`: basic, p, q, e, ebreak, r and basic-corner, q-corner, e-corner, r-corner (.mp4), each with `<slot>-peak-vs-mockup.jpg` and `<slot>-cutcheck.jpg`
- `src/`: `cinderclaw-vc.ts`, `sheetkit.ts`, `scenarios__cinderclaw.ts`, `latest.ts`
- `sheets/`: every `<skill>-1-spritesheet.png/.json` (the live copies are in `cocos/assets/resources/vfx/cinderclaw/`)
- Mockups are in `art/cinderclaw/vfx/mockup/` (new fx-p, fx-q; the old ones kept as `_old-fx-p.png`, `_old-fx-q.png`). Spec: `art/cinderclaw/vfx/spec.tsv`. Rounds: `art/cinderclaw/vfx/_work/ROUND-1..3.md`.

## The VFX depends on these files
- `cocos/assets/scripts/vfx/variants/sheetkit.ts`, `vfx/registry.ts`, `vfx/reactions.ts` (`cinderclaw.burn`), `vfx/scenarios/cinderclaw.ts` (P scenario with `draw`)
- Additive shared edits for P: `vfx/sim.ts` (`ScenarioDef.draw`), `net/scenario-match.ts` (Draw Phase choice before the chains), `screens/match-fx.ts` (plays `<hero>_shell` for a new `shell` hand card), `screens/match.ts` (`shellTaken` triggers playChangeFx)
- `vfx/variants/all.ts`, `vfx/variants/latest.ts` (the LOCKED map)
