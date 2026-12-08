# seluna_star (locked prop, Seluna VFX lead 2026-12-04)
Seluna's faceted eight-point star, matching the star in icon `art/seluna/final/p-starlight-grace.png` (also the star of
`q-falling-star.png` and the central star of `r-constellation-wish.png`). Designed symmetric shape (gate 5).

Measured on the P icon (1024 px, star core only, ribbons and sparkles ignored; centre at (384.5, 322)):
- 4 long points up/down/left/right: tip radius R = 316-320 px (hand-traced tips: up 300, down 330, left 325, right 307; fitted 320).
- 4 short diagonal points at 45 degrees: tip radius r = 244 px (hand-traced 243-253), ratio r : R = 0.76.
- Inner valleys (16 of them, 2 per point): radius v = 146 px (0.46 R), at 26 degrees off a long axis (19 degrees off a diagonal axis).
  Half-width of a long point at its base: v sin 26 = 64 px (0.20 R); of a short point: v sin 19 = 48 px.
- Ratio long tip : short tip : valley = 1 : 0.76 : 0.46.
Build units: 1 unit = 100 px: LONG 3.20, SHORT 2.44, VALLEY 1.46 (VA = 26). Solid is a cut-gem slab: every point is a ridge
(two facets meeting along the point centre line), rim plane z = 0, centre apex z = +0.80, slab thickness 0.14 below the rim.
Face-on ortho camera, 1024 px, star centre at the image centre (icon centre maps to image centre with shift (-127, -189)).

Fit check: `art/seluna/vfx/_work/blender/star-vs-icon.jpg`, IoU of the render silhouette vs the icon star core mask = 0.87
(`star_vs_icon.py`, mask `icon_mask.py`, fit `fit_star.py` in that folder). The mask includes the glow edge, so tips look slightly
thin against it; the outline fits the icon star visually.

Files: `build.py` (rebuild: `"C:/Program Files/Blender Foundation/Blender 4.5/blender.exe" --background --python build.py -- D:/Repositories/starci-league/art/props/seluna_star`
 - pass an ABSOLUTE output folder), `front-clay.png` (face-on, 1024, transparent), `silhouette.png` (white on transparent), `turnaround.png`
(front, 3/4, side; 3 x 512), `seluna_star.blend`.
Use: reuse this prop in every Seluna piece that shows the star (P, Q, R); proof sheet via `art/seluna/vfx/_work/proof.py`.
