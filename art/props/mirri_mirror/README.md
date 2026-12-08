# mirri_mirror

Locked clay prop of Mirri's hand mirror, the one shared prop of her kit (P, E, the card). Shape only; Codex paints over the
renders. Built from `art/mirri/brief.md` and `scripts/art/guides/mirri_common.py`, then adjusted to the icons
(`art/mirri/final/passive-mirror.png`, `e-mirror-feast.png`).

- **Units:** glass semi-axis a = 0.46 (as `mirri_common.py`). 1 unit = 301 px in the 1024 renders (ortho scale 3.4, whole mirror 82% of the frame height).
- **Glass:** a TRUE ellipse, semi-axes 0.46 x 0.72 (full 0.92 x 1.44), flat at z = 0.
- **Silver band:** carved scroll band between the glass and the outer rim, a TRUE ellipse, semi-axes 0.57 x 0.83 (full 1.14 x 1.66; measured 1.142 wide in the render). Relief up to 0.046 above the glass plane, back face at z = -0.035. Carved parts: 40 beads on the band mid line and 6 mirrored volute curls per side (12 total), all symmetric about x = 0.
- **Crest:** one seat (0.156 x 0.23, relief 0.026) on the axis above the rim at y = 0.895, an amethyst kite (0.072 x 0.150) on it, two mirrored volute curls beside it; top of the crest at y = 1.03.
- **Handle:** straight, turned, 0.95 long: from the rim bottom (y = -0.83) to the knob tip (y = -1.78). Three collars: neck y = -0.86 (r 0.138), middle y = -1.25 (r 0.123), end y = -1.72 (r 0.123); balusters between them (r 0.07 to 0.095); a small 6-facet pointed amethyst knob below the end collar; a small amethyst kite on the neck collar.
- **One axis:** knob tip, neck, glass centre and crest all sit on x = 0 (measured on the render: the handle centre at 511.5 px and the crest centre at 511.5 px, 1024 px wide; left-right mirror IoU 0.9996).
- **Adjusted to the icons (differs from `mirri_common.py`):** the icons show a stouter handle and a bigger crest gem than mirri_common's 0.042 shaft and 0.09 crest, so the handle radii are x1.28 (shaft 0.07 to 0.095, collars 0.123 to 0.138) and the crest seat and gem are enlarged. Glass, rim ellipse, handle length and collar stations are exactly mirri_common's. Not modelled: the icon's scalloped outer rim (kept a true ellipse on purpose) and the handle's pointed flare (P icon), which varies with the icon's 3D turn.
- **Materials (clay):** silver 0.60 grey, glass 0.86, amethyst 0.30, so the parts read in the guide.
- **Renders** (1024 x 1024, ortho, clay grey on a plain grey ground): `front-0.png` (upright, straight on), `tilt-20.png` (rotated 20 deg in plane, counter-clockwise, top to the left like the E and P icons), `yaw-35.png` (35 deg about the vertical axis), `yaw-35-tilt-20.png`, `side-90.png`, `back-180.png`; each with a flat silhouette `<name>-sil.png` (black on white); `turnaround.png` = all six, clay row over silhouette row. Transparent originals: `views/`.
- **Files:** `mirri_mirror.blend`, `build_mirror.py` (imports `../game_card/prop_common.py`), `make_views.py`.
- **Rebuild:** `"C:/Program Files/Blender Foundation/Blender 4.5/blender.exe" --background --python art/props/mirri_mirror/build_mirror.py`, then `python art/props/mirri_mirror/make_views.py`.
