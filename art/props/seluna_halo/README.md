# seluna_halo (locked prop, Seluna VFX lead 2026-12-04)
The thin golden halo behind the central star of icon `art/seluna/final/r-constellation-wish.png` (designed symmetric shape, gate 5).
Measured on the R icon (star long tip R about 140 px there; build units: R = 3.20 u, so 1 icon px = 0.0229 u):
- Outer ring: radius 128 px = 0.91 R (2.93 u), thickness about 3 px (0.07 u).
- Inner ring: concentric, radius 98 px = 0.70 R (2.24 u), thickness about 2 px (0.05 u). The icon rings are slightly elliptical
  (outer 134 wide x 119 high); the prop uses the mean circle.
- Four small faint diamond marks on the diagonals between the two rings (radius 2.59 u, half-length 0.19 u, half-width 0.05 u). No beads.
- Flat slabs 0.06 u thick at z = -0.2 (behind the star, which spans z -0.14 .. +0.8).
Files: `build.py` (rebuild: `blender --background --python build.py -- <ABSOLUTE outdir> [<combined png>]`; imports `../seluna_star/build.py`),
`front-clay.png`, `silhouette.png`, `turnaround.png`, `seluna_halo.blend`. Combined star-in-front-of-halo render:
`art/seluna/vfx/_work/blender/star-halo.png`.
