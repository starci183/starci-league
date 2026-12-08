# lirien_prism

Locked block-out of Lirien's P (Prism Shatter) gem: the mark that appears once on a card the passive procs on.
Built by `build_crystal.py` from the silhouette fit in art/lirien/vfx/_work/geo/fit.py (prism-fit.json).

- **Shape:** a hexagonal bipyramid. Units: hex ring radius 1. Upper apex 1.37 above the ring, lower apex 1.51 below
  (2.88 tall, 2.0 across: a long diamond).
- **Used angle:** XYZ Euler (-9.9°, 176.9°, 194.8°), ortho camera looking along +Y with Z up. The sprite is never
  rotated in game.
- **Files:** `lirien_prism.blend`, `turnaround.png`, `views/` (single renders, `used-sil.png`, views.json).
- **Rebuild:** `blender --background --python build_crystal.py -- <prism-fit.json> <this dir> lirien_prism`.
- **Proof:** art/lirien/vfx/clips/p-geometry.jpg (painted gem vs Blender outline, IoU 0.94).
