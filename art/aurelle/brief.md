# Aurelle skill icon brief

Model `gpt-image-2.5-sunburst` via `art/tools/final_icons.py`, the card `final/card.jpg` as the reference. LoL-style ability icon:
white and gold light, dark warm background, no frame, no text. One subject, the key mechanic biggest; no patterns; small bits only when
they tell the skill.

| Slot | Name | What the icon shows |
|---|---|---|
| Passive | Lumen Study | An open spellbook seen from the front, a small bright sun of light rising from its pages (she learns light) |
| Q | Light Bind | One golden ribbon of light coiling into a tight binding loop around a small dark enemy silhouette |
| E | Lucent Orb | One dazzling orb of light at the moment it bursts: blinding white core, cracks of light splitting its shell |
| R | Sunbeam | One huge column of sunlight blasting diagonally from the upper left across the square, white-hot core, gold edges |

## v2 icons (2026-11-30, docs/ART.md 0 and 6)

The owner has NOT approved new icon ideas for Aurelle, so each v2 icon keeps the ORIGINAL icon in `final/` as its composition:
same idea, layout, subject scale, frame fullness and density of effects. v2 changes only the paint (gouache quality, materials
by physics, emissive light), the background (one flat colour, #2A1E14, the effects' glow may spread over it) and the regular
parts, which Claude draws exactly (`scripts/art/guides/aurelle_pattern.py`) on Codex's sketch before Codex refines in passes
(forms -> materials -> light -> finish). Names unchanged: they fit.

| Slot | Name | Original composition kept | Exact (code) parts |
|---|---|---|---|
| P | Lumen Study | open spellbook seen from the front, a bright four-point star of light rising from its pages | the star's four arms on exact spokes; the motes on one line |
| Q | Light Bind | one golden ribbon of light sweeping up in an S and coiling tightly around a reaching hand | the coil turns: a helix of equal pitch around one straight axis |
| E | Lucent Orb | one dazzling orb of light bursting, a crown of straight light rays around it | the orb: one exact circle; the rays on exact equal spokes |
| R | Sunbeam | one huge column of sunlight blasting diagonally from the upper-left across the square | the beam: one straight axis, two straight edges |

An earlier v2 attempt with new ideas (a dart, a silhouette) was deleted on 2026-12-02 (owner: keep only `sealed/`)
and rejected: off-concept without the owner's approval.
