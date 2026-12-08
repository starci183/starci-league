# Lirien VFX: SEALED

Date: 2026-12-06 (lead C, the owner's 2026-12-05 optimize round). Set: v7. Basic, E, E-corner and E-shards are from v6; P, Q, Q-corner and R are from v7 (build `site-v7a`, needle `lirien-v7kit`).
Default: `LOCKED.lirien = "lirien-vc"` in `cocos/assets/scripts/vfx/variants/latest.ts` (file `variants/lirien-vc.ts`). Changing anything here needs the owner's word.

## Slots
| Slot | Force | What plays |
|---|---|---|
| Basic | LIGHT, ~1.0 W flash | a violet crystal-lightning bolt (3 painted zig-zag strokes, crossfaded) from her centre down to the target, then a violet flash on the card |
| P Prism Shatter | on the target | a swirl gathers, then a big prism gem forms and shatters, once, only when the target already carries Prisms; it plays after the skill that triggered it (reaction `lirien.passive -> lirien_pbeat` fires only the damage beats, so the gem never nests in E) |
| Q Shard Bolt | MEDIUM | shards are SHOT ("Số mảnh Q bắn") from her centre: a constant-width violet light band opens toward the target and 3 big crystal shards (~0.9 W) fly along it with fading copies, each with a violet burst on the target |
| E Crystal Ward | per returned shard | no copied skill (the text forbids it): the big crystal ward forms on the protected unit, a beam opens to the enemy caster, one shard per returned hit flies down it, each with a violet burst on that card |
| R Shardfall | HEAVY, board | a crystal pillar/comet drops from the top edge into the river centre and sprays shards; a shard falls on EACH of the 5 enemy cards with its own 1.7 W star burst, all within 0.08 s of the climax; the centre burst is kept small (2.2 W) so the cards are the focal points |

Every piece is a fresh Codex imagegen painting from the kit pages in `art/lirien/vfx/kit/` (basic-1..3, q-1..3, e-1..3, p-1..2, r-1..4), on black for light and on green for solids (a magenta key ate the violet). Nothing is cut or layer-separated from a mockup; the old mockup-derived kit is in `art/lirien/vfx/_work/old-kit/`. No fill/mask reveals: strokes reveal by scale and alpha. No white additive cores.

## Open items (not blocking the seal)
1. Basic plays under the shared "ĐÁNH THƯỜNG" banner the whole time (shared UI).
2. Q: in the mockup lanes the target is straight below, so the shards stack vertically; the band carries fewer and smaller shards than fx-q.png.
3. E: the glow around the crystal and its face flash are weaker than fx-e.png.
4. R: the falling pillar is shorter and fainter than fx-r.png; the banner covers part of the centre burst.
5. P: the gem is a little smaller than fx-p.png.

## Contents
- `clips/`: basic, p, q, q-corner, e, e-corner, e-shards, r (.mp4), each with `<slot>-peak-vs-mockup.jpg` and `<slot>-cutcheck.jpg`
- `src/`: `lirien-vc.ts`, `sheetkit.ts`, `scenarios__lirien.ts`, `latest.ts`
- `sheets/`: every `<skill>-<n>-spritesheet.png/.json` (live copies in `cocos/assets/resources/vfx/lirien/`)
- Mockups: `art/lirien/vfx/mockup/`. Work scripts: `art/lirien/vfx/_work/v2/`. All rounds: `art/lirien/vfx/clips/v4`, `v6`, `v7`.

## The VFX depends on these files
- `packages/shared/src/content/heroes/lirien.ts` (Prism stacks, E shard return, R per-mark damage)
- `cocos/assets/scripts/vfx/variants/sheetkit.ts`, `variants/malus-common.ts` (preload), `vfx/registry.ts`, `vfx/reactions.ts`, `vfx/scenarios/lirien.ts`
- `vfx/variants/all.ts`, `vfx/variants/latest.ts` (the LOCKED map), and `screens/match-fx.ts`
