# noctua_needle

Locked clay prop of Noctua's needle rapier (shape only; Codex paints over the renders). Shape from the Q icon `art/noctua/final/q-needle-thrust.png` and her card `card.jpg`.

- **Units (guard diameter D = 1):** blade length 12.0 D (x 1.24..13.24), base width 0.30 (= length / 40), base thickness 0.15 (diamond section), linear taper to a sharp point. Cup guard: outer diameter 1.0, depth 0.25, concave toward the point, wall 0.04. Grip 0.85 D long (r 0.07..0.085). Pommel sphere r 0.16. Total 13.2 D, point to +X.
- **Renders** (1024 x 1024, ortho, transparent, clay; each with a `-sil.png` pure white silhouette; framed by the bounding box, 92% of the frame): `full-side.png` (whole rapier, ~72 px per D); `seg-tip-0.png` (front 55% of the blade, x 7.84..13.24, no guard or hilt); `seg-long-0.png` (front 85%, x 3.04..13.24); `seg-tip-tilt.png` (front 55% turned 30 deg about the vertical axis, same scale as seg-tip-0, so the length shows as 6.6 x cos 30 = 5.7). Segments have a flat cut end at the back.
- **Files:** `noctua_needle.blend`, `build_needle.py` (imports `prop_common.py`), `make_sheet.py`, `turnaround.png`.
- **Rebuild:** `"C:/Program Files/Blender Foundation/Blender 4.5/blender.exe" --background --python art/props/noctua_needle/build_needle.py`, then in the folder `python make_sheet.py turnaround.png full-side.png seg-tip-0.png seg-long-0.png seg-tip-tilt.png`.
- **Proof:** `art/noctua/vfx/_work/geometry/proof.py`.
