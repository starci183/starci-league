# noctua_wing

Locked clay prop of Noctua's moth wings (shape only; Codex paints over the renders). Shape from her card, the P icon (owl-eye spot) and the R mockup `art/noctua/vfx/mockup/fx-r.png`. ONE LEFT-side pair: root at x = 0 (right edge of the view), tips toward -X. The right partner is the same mesh with x -> -x (scaleX -1).

- **Units (forewing radius R = 1):** forewing = broad rounded fan from the root, angles -28..+72 deg from -X, 5 scallops on the outer/trailing edge, z 0.016..0.044. Hindwing = smaller lobe below, angles -88..-10 deg, radius 0.66, 4 scallops, z -0.020..0.020, overlapped by the forewing. Whole pair is about 1.0 wide x 1.5 tall.
- **Eye spot:** on the forewing, 0.58 R from the root along 26 deg: raised ring r 0.118..0.150, gap, inner disc r 0.088 (64-segment circles, concentric, an exact circle in the flat front view). Veins: 0.008 wide, 0.006 high, radiating from the root, interrupted at the eye ring.
- **Moth:** pair scaled 0.5 about a slim body (thorax + tapered abdomen + head sphere) with two feathery antennae (spine + paired barbs).
- **Renders** (1024 x 1024, ortho, transparent, clay, each with `-sil.png`; framed by bounding box at 92%): `left-0.png` (flat front), `left-open-tilt.png` (tips swung 25 deg back about the root edge, same scale as left-0), `pair-0.png` (left + mirrored right at the root), `moth-0.png` (flat), `moth-30.png` (pitch 20 deg top back + yaw 30 deg about the body axis).
- **Files:** `noctua_wing.blend`, `build_wing.py` (imports `prop_common.py`), `make_sheet.py`, `turnaround.png`.
- **Rebuild:** `"C:/Program Files/Blender Foundation/Blender 4.5/blender.exe" --background --python art/props/noctua_wing/build_wing.py`, then in the folder `python make_sheet.py turnaround.png left-0.png left-open-tilt.png pair-0.png moth-0.png moth-30.png`.
- **Proof:** `art/noctua/vfx/_work/geometry/proof.py`.
