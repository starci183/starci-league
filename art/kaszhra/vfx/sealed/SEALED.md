# Kaszhra VFX: SEALED

Date: 2026-12-06 (lead C, the owner's 2026-12-05 optimize round). Set: v3. Q and Q-corner are from v3 (build `site-v3b`); basic, P, E, E-corner and R are from v2 (builds v2b–v2d).
Default: `LOCKED.kaszhra = "kaszhra-vc"` in `cocos/assets/scripts/vfx/variants/latest.ts` (file `variants/kaszhra-vc.ts`). Changing anything here needs the owner's word.

## Slots
| Slot | Force | What plays |
|---|---|---|
| Basic | LIGHT (3-frame stop, 2 px, ~4 leaves) | only the TIP of the leaf scythe (`tip-s`, 0.5 W, freshly painted; no stem, no brass wrap) leads a "/" smear and strikes the target card centre; no white additive copy |
| P Isolated Prey | on self | the leaf-tendril piece, its additive copy lowered to 0.14 |
| Q Leaf Reap | MEDIUM (4 frames, 4 px, ~8 leaves) | only the big scythe tip (`tip`, ~0.9 W) makes a short swing ON the target card (smear 0.95 W), tip landing ~0.3 W past the centre like fx-q.png; a freshly painted 4-stage lime-yellow burst (`burst`, core #E0E8A0, no white) with leaf sparks; it never crosses the neighbour card |
| E Pounce | as before | the big X; its crossing point sits on the real target centre in every lane (corner fix) |
| R Leaf Veil | self | the leaf swirl like fx-r.png; the card stays at full opacity during the VFX, and the Stealth overlay/icon appears only after it ends |

The blade-tip pieces were painted fresh with Codex imagegen (`art/kaszhra/vfx/kit/v2/tips-solid-kit.png`, `tips-light-kit.png`, `burst-light-kit.png`), shaped on a crop of the Blender guide renders in `art/props/kaszhra_claw` (never of old art). The old whole-claw sheets are kept in `art/kaszhra/vfx/_work/sheets-v1/`. The extra mockup fx-e2.png is retired as `mockup/_old-fx-e2.png`.

## Open items (not blocking the seal)
1. Basic and Q: the blade tips and contact flashes are a little smaller than in the mockups (kept to the force sizes).
2. After R, Kaszhra's own dodge effect (`veilDodge`) dips her card to 50% once, at the moment the Stealth overlay appears.

## Contents
- `clips/`: basic, p, q, q-corner, e, e-corner, r (.mp4), each with `<slot>-peak-vs-mockup.jpg` and `<slot>-cutcheck.jpg`
- `src/`: `kaszhra-vc.ts`, `sheet-kit.ts`, `scenarios__kaszhra.ts`, `latest.ts`
- `sheets/`: every `<skill>-<n>-spritesheet.png/.json` (live copies in `cocos/assets/resources/vfx/kaszhra/`)
- Mockups: `art/kaszhra/vfx/mockup/`. Rounds: `art/kaszhra/vfx/clips/v2`, `v3`.

## The VFX depends on these files
- `packages/shared/src/content/heroes/kaszhra.ts`
- `cocos/assets/scripts/vfx/variants/sheet-kit.ts`, `variants/malus-common.ts`, `vfx/helpers.ts`, `vfx/registry.ts` (dodge hook), `vfx/swap.ts`, `vfx/scenarios/kaszhra.ts`
- `vfx/variants/all.ts`, `vfx/variants/latest.ts` (the LOCKED map), and `screens/match-fx.ts`
