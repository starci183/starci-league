# lirien_pane

Locked block-out of Lirien's E (Crystal Ward) pane: the crystal wall that rises in front of the warded ally and
sends the blocked skill back. Built by `build_crystal.py` from the silhouette fit in
art/lirien/vfx/_work/geo/fit.py (pane-fit.json).

- **Shape:** one hexagonal prism with a pyramid cap. Units: hex ring radius 1.
  - Prism length 1.78. Cross-section squashed to 0.55 deep (a slab, not a column).
  - Cap height 1.18. Apex offset (-0.15, 0.19) from the axis, so the point leans a little.
- **Used angle:** XYZ Euler (8.1°, -4.9°, 157.8°), ortho camera looking along +Y with Z up. One view only: the
  in-game sprite is scaled and faded but never rotated.
- **Files:** `lirien_pane.blend`, `turnaround.png` (front, 3/4, side, tilted 30°, top-down and used angle, clay and
  colour), `views/` (single renders, `used-sil.png` silhouette, views.json with the vertices and camera).
- **Rebuild:** `blender --background --python build_crystal.py -- <pane-fit.json> <this dir> lirien_pane 1.06`
  (zoom 1.06 keeps the whole crystal inside the 185x279 sheet cell).
- **Painted piece:** Codex repaint over `views/used-clay.png` (art/lirien/vfx/_work/geo/paint/pane-1.png), cut to
  `used-sil.png` by art/lirien/vfx/_work/geo/swap_pane.py into the e-1 sheet "wall" cell.
- **Proof:** art/lirien/vfx/clips/e-geometry.jpg (IoU 0.99).
