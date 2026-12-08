# Solenne VFX: SEALED (v16 kit)

Date: 2026-12-05. Set: the owner-approved kit mockups `art/style-test/solenne-kit/` (basic2, p, q, e2, r; copies in `mockup/fx-kit-*.png`).
Basic and P from v16d, Q and E from v16g, R from v16h (lotus repainted). The earlier v6 seal is kept in `v6/`.
Default: `LOCKED.solenne = "solenne"` in `cocos/assets/scripts/vfx/variants/latest.ts` (no `?variant=`, gallery and match). Changing anything here needs the owner's word.

## Slots
| Slot | Clips | Look |
|---|---|---|
| Basic | basic, basic-l1, basic-l5 (v16d) | b-blade2 tip 1.3 W in from 0.7 W along its line, b-flash2 1.4 W, LIGHT |
| P | p, p-l1, p-l5 (v16d) | p-feather ring 1.6 W round the stunned card (the proc burst), then the shared stun mark, then the icon |
| Q | q, q-l1, q-l5 (v16g) | q-crescent3 ∪ shield rim 1.65 W, horns up, chops down; belly lands 0.3 W under the card centre (HP bar); two painted copies drawn in front of the q-feather burst (2.0 W); 6-frame hit-stop, 8 px jolt |
| E | e, e-l1, e-l5 (v16g) | three e-spear tips (left, centre, right) in sequence, drawn IN FRONT of the e-coral bloom (3.0 W); e-sunrise2 half-sun over Solenne; numbers beside the card |
| R | r, r-b (v16h) | r-shaft2 beam per card holding through the bloom; lotus of light r-lotus-k1..k5 (bud, opening, full bloom, petals flying, fading), repainted fresh with imagegen on ONE kit page `kit/assets/paint-r-lotus-kit.png` in the kit r.png palette (cream and peach, coral edges), cut with one shared box by `_work/cut-lotus-kit.py`; 0.9 W tall (~1.25 W wide), base at the HP bar; two waves |

Stun order everywhere: the proc burst (P ring, or Q's impact), then the shared stun VFX (apply 0.25 s, then circling stars), then the icon.

## Contents
- `clips/`: the mp4s above plus `*-vs-mockup.jpg` stills (clip frame beside its kit mockup), `basic-p-proc.jpg`, `p-stun-apply.jpg`
- `src/`: `variants/solenne.ts`, `variants/sheetkit.ts`, `variants/latest.ts`, `vfx/motifs.ts` (STATUS_APPLY, hasApply), `scenarios/solenne.ts`
- `sheets/`: `{basic,p,q,e,r}-*-spritesheet.{png,json}` (live copies: `cocos/assets/resources/vfx/solenne/`)
- Kit pieces and rows `art/solenne/vfx/kit/` (`sheet-spec.tsv`), handoff `art/solenne/vfx/_work/handoff.md`

## The VFX depends on
- `cocos/assets/scripts/screens/match-fx.ts`: status beats wait for the stun apply moment (`pending`, `marked`); `STATUS_BEATS` has solenne_r, solenne_e, basic_solenne; `SIDE_NUMBERS` solenne_e (`SIDE_DX = 125`). Not copied: the Orrund lead's uncommitted diff lives in the same file.
- `cocos/assets/scripts/vfx/motifs.ts`: the shared stun VFX.

Known gaps (not blocking): Q's crescent is a little less bright than the mockup; E's tips are slimmer than the mockup's gold rays; R's beams read more coral than the mockup's cream (the lotus is repainted; the beam piece r-shaft2 is not).
