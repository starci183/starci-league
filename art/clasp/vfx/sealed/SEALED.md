# Clasp VFX: SEALED

Date: 2026-12-06. Set: v9 (variant `clasp-vc`, label marker `clasp-r3`). All slots and corners are from `clips/v9`.
Default: the lead adds `LOCKED.clasp = "clasp-vc"` to `cocos/assets/scripts/vfx/variants/latest.ts` (not edited by this worker). Changing anything here needs the owner's word.

## Slots
| Slot | Force | What plays |
|---|---|---|
| Basic | LIGHT, ~1 W | the C clamp (0.7 W) closes on the target; one teal `hit-burst` swirl (~1 W) blooms on the card centre (hot 0.25); a soft `aura2` swell |
| P | on self | the fresh-painted oval `p-glow` halo hugs Clasp's card (no box edge); armour plate + gear + flung parts snap on; a thin streak flies to the hand |
| Q | MEDIUM | text order: STEAL first (the stolen card arcs along the right side into her hand), then the head-only `magnet` (new paint, no collar stub) bites the target with `grab-burst` and `q-bloom`, then the damage number |
| E | counter | text order: NEGATE (the countered card's real face at centre, the `ring` slams shut, the X burns, the card shrinks into the ring), then STEAL (flyCard grave -> hand), then the stun proc on the negated caster (jolt + `zap` strip), then match-fx's shared stun stars and the icon |
| R | HEAVY | emblem + fresh `r-rings` shock rings at board centre; ONE bolt per foe (no stacked additive copies, no white core); an `r-burst` on each foe card; damage shows 0.06 s after each bolt starts; then the hand static and the discards |

flyCard (Q, E): one trail per afterimage (6, fading), no doubled or hot trail.
Every light piece the code uses is a fresh imagegen painting (`p-glow`, `q-bloom`, `e-aura`, `r-rings` on black; `magnet` head + `magnet-aura` over a Blender guide in `kit/geo`). The unused layer-sep rows (p-bands, beam, stream, ring-clamp, e-tether, e-tether2, r-forks) are dropped from `kit/sheet-spec.tsv`; their old cuts are kept in `kit/assets/_old-layersep/`.
Mockups: the swapped fx-q/fx-e were fixed. The old set is in `mockup/_old/` (README there); fx-p/fx-e/fx-r = the old fxf set, fx-q and fx-basic painted fresh.

## Open items (not blocking the seal)
1. The foe hand anchor (shared `types.ts` / match screen) sits half off-screen, so Q's stolen card starts at the edge.
2. R: the `r-burst` cores are near-white violet (old kit strip). Repaint it fresh to match the mockup.
3. R: the emblem sits higher than in the mockup.
4. E: the countered card uses the 0.72 size factor; the mockup flies the card to hand in the same frame, the clip plays it beat by beat.
5. Q: the `magnet-aura` arcs are thin, and the comet trail is thinner than the mockup's light band.
6. The Q/E/R scenarios also play Aurelle's passive reaction (scenario noise, not Clasp's VFX).

## Contents
- `clips/`: basic, p, q, e and r (.mp4) + corners basic-l1/l5, q-l1/l5, e-l1/l5; `<slot>-peak-vs-mockup.jpg`, `<slot>-cutcheck.jpg`, `basic|q|e-corners-contact.jpg`
- `src/`: `clasp-vc.ts`, `sheet-kit.ts`, `scenarios__clasp.ts`, `latest.ts` (as it was, before the LOCKED line)
- `sheets/`: basic/p/q/e/r `-1-spritesheet.png/.json` (the live copies are in `cocos/assets/resources/vfx/clasp-vc/`)
- Mockups: `art/clasp/vfx/mockup/`. Kit: `art/clasp/vfx/kit/` (spec `sheet-spec.tsv`, packer `scripts/art/vfx_pack.py`). Round notes: `art/clasp/vfx/_work/ROUND-1..3.md`.

## The VFX depends on these files
- `packages/shared/src/content/heroes/clasp.ts` (Q steal + damage, E negate + steal + stun, R)
- `cocos/assets/scripts/vfx/variants/sheet-kit.ts`, `vfx/registry.ts`, `vfx/scenarios/clasp.ts`
- `vfx/variants/all.ts`, `vfx/variants/latest.ts`, and `screens/match-fx.ts` (`meta.negated`, `meta.attacker`, the shared stun after the link)
