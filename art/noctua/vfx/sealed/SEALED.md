# Noctua VFX: SEALED

Date: 2026-12-06 (lead C, the owner's 2026-12-05 optimize round). Set: v6. Basic and P from build v6a, Q and R from v6b (v6b changed only the Q star and the R wing fold); E from v5 (`site-v5b`).
Default: `LOCKED.noctua = "noctua"` in `cocos/assets/scripts/vfx/variants/latest.ts` (file `variants/noctua.ts`). Changing anything here needs the owner's word.

## Slots
| Slot | Force | What plays |
|---|---|---|
| Basic | LIGHT | the needle-tip stab, created AFTER its sheaths/trails so it stays the bright core; a freshly painted gold star blooms on the target centre (no white hot copy) |
| P Owl Eyes | on self | halo and violet gold-rimmed wings first, then a small almond gold owl eye (~0.65 W, solid, dark pupil) last, on top |
| Q | MEDIUM | Q has no hit of its own: the stance arms the next Owl Eyes counter-stab, which plays the diagonal needle-light TIP (front third only, freshly painted, fading tail) and a big gold flare (~1.5 W) with faint violet smoke on the target centre |
| E | move | violet-gold silk threads and gold moths, the card glides; matches fx-e.png |
| R | board | two violet gold-rimmed butterfly wings with gold eye spots rise from her card, a warm gold moon over the river; the foe's fan shows the real number of spent attack cards (here 3); no moths fly to Noctua (the text only spends the cards) |

All `hot` copies are 0, and trailHot/wispHot/glowHot/swirlHot/blowHot are removed. Pieces painted fresh this round (Codex imagegen): the Q needle tip (`pieces/q/cut-needle-tip-q.png`), the solid eye, the basic and Q stars (`star-2-kit`, replacing the earlier colour-graded stars), and the new wing and moon (`r-3-kit`); old sheets backed up in `art/noctua/vfx/_work/v5/res-backup/` and `_work/v6/res-backup/`.

## Open items (not blocking the seal)
1. The eye has a 1–2 px pinkish edge from the magenta cut; it should be repainted or cut on another key.
2. Q: the diagonal trail is fainter than in fx-q.png.
3. P: the mockup's hand-card moment (two cards flying into her hand) is not drawn.

## Contents
- `clips/`: basic, p, q, e, r (.mp4), each with `<slot>-peak-vs-mockup.jpg` and `<slot>-cutcheck.jpg` (a fighter: she only hits the opposite lane, so there are no corner clips)
- `src/`: `noctua.ts`, `sheetkit.ts`, `scenarios__noctua.ts`, `latest.ts`
- `sheets/`: every `<skill>-<n>-spritesheet.png/.json` (live copies in `cocos/assets/resources/vfx/noctua/`)
- Mockups: `art/noctua/vfx/mockup/`. Rounds: `art/noctua/vfx/clips/v5`, `v6`.

## The VFX depends on these files
- `packages/shared/src/content/heroes/noctua.ts`
- `cocos/assets/scripts/vfx/variants/sheetkit.ts`, `vfx/registry.ts`, `vfx/reactions.ts`, `vfx/scenarios/noctua.ts`
- `screens/match-fx.ts`: `spentAttacksOf` (additive 2026-12-06, used only for noctua_r's `meta.count`), the `noctua_wish` hand-gain hook
- `vfx/variants/all.ts`, `vfx/variants/latest.ts` (the LOCKED map)
