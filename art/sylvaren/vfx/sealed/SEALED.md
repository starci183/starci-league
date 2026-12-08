# Sylvaren VFX: SEALED

Date: 2026-12-06. Set: v7 (round 3 of the optimize pass, build marker `opt-r3`). Variant `sylvaren`
(`cocos/assets/scripts/vfx/variants/sylvaren.ts`). The lead adds the LOCKED line in `latest.ts`; changing anything here needs the owner's word.

## Slots
| Slot | Force | What plays |
|---|---|---|
| Basic | LIGHT | a small lime `flare` on his centre; the painted `tip-basic` (steel head + short shaft dissolving into wind, never the whole arrow) flies a bent path from his centre with `streak` and `aura-trail` copies (created before the tip); on contact a lime-yellow `flare` glint (~0.7 W) and a 2 px jolt; the mark icon after it |
| P Seedling Arrows (mark wave) | MEDIUM, on the slot | `glow`, the `tip-p` drops into the card centre, P's OWN `pburst` (4 painted stages, sprouting leaf crown, new 2026-12-06) with the `bloom` laurel and `aura-rise`, leaves; the number after `pburst` ends. No piece of another slot (rburst and the basic flare are gone) |
| P, R form (`sylvaren_mark_r`) | MEDIUM | three `tip-r` drop onto the card, R's `rburst`, leaves; the number after the burst |
| Q Thornshot | MEDIUM | `flare` gather, `tip-q` (thorn-wrapped head) flies a high bent path trailed by `streak`, `aura-trail`, `vine`, leaves, twigs; 4-frame hit-stop; `qburst` ~1.3 W plus a lime `flare`, wind puff, twigs; the mark icon after the burst |
| E Leafstep | dodge + trap | a wide leaf burst on his card (dodge), the `swirl` rides the shared lane swap; DURING the swap the hunter's `snare` (repainted whole, soft margins) springs on the attacker's slot with the open then tight noose rings (`ring-open`, `ring-tight`, repainted), `aura-rise`, `rune`, leaves; it ends before the attacker's redirected blow plays, and the mark icon (below the card) shows last |
| R Verdant Volley | HEAVY, row | a long lime `flare` + puff on his centre (root of the rays), one painted ray per lane (`rarc-d0/d1/d2`), three `tip-r` per lane ride it (only the lead one sheds wind); on each target R's own `rburst` ~1.2 W + lime `flare` + leaves + jolt; marks after each burst |

Every strip runs with `hot: 0` (no additive white-hot twin). Painted fresh with Codex imagegen 2026-12-06: `kit/tips-1-kit.png`
(4 arrow tips), `kit/e-3-kit.png` (snare, open noose, tight noose), `kit/light-2-kit.png` (flare with a lime-yellow core
(253,253,163), `pburst` 4 stages). Replaced pieces kept in `pieces/_old-2026-12-05/`. Every new piece has 0 opaque px on its box edges.

## Open items (not blocking the seal)
1. R: the rays are thin single lines; the mockup shows a thick fountain of streams rising from his card.
2. Q: no bright leaf-rune at the burst centre and a fainter vine trail than the mockup.
3. P: the laurel crown sits a little lower and smaller than the mockup's.
4. Basic/Q/R/P show only the arrow TIP (owner rule), so arrows are shorter than the mockups' whole arrows.
5. E: the trap springs while his card is still swapping (so it ends before the redirected blow and the icon); the mockup paints it after the swap.
6. `heroes/sylvaren.ts` still imports `sylvaren-v1`; the default comes from `latest.ts` (`sylvaren: "sylvaren"`).

## Contents
- `clips/`: basic, p, p-r, q, e, r and corners basic-l1/l5, q-l1/l5, e-l1/l5, r-l1/l5 (.mp4, full 1280x720 page), each slot with
  `<slot>-peak-vs-mockup.jpg` and `<slot>-cutcheck.jpg` (board framing = the mockups'), basic/q/e/r `-corners-contact.jpg`
- `src/`: `sylvaren.ts`, `sheetkit.ts` (unchanged shared file), `scenarios__sylvaren.ts`, `latest.ts`
- `sheets/`: `basic|p|q|e|r-1-spritesheet.png/.json` (live copies in `cocos/assets/resources/vfx/sylvaren/`, packed from `../spec.tsv` by `_work/pack2.py`)
- Mockups: `art/sylvaren/vfx/mockup/`. Rounds: `_work/ROUND-1.md` (v5), `ROUND-2.md` (v6), `ROUND-3.md` (v7).
