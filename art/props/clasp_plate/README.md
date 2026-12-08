# clasp_plate

Locked 3D shapes of the two armour plates Clasp's passive (Spare Parts) snaps onto his card. Shape only: Codex paints over
them. Built by `art/clasp/vfx/_work/blender-p/build_clasp_props.py`. Design language: art/clasp/final/p-ancient-core.png
(cream-stone plates caged by brass trim around a teal crystal) and the freehand plates in art/clasp/vfx/kit/assets/kit2-solid.png.

- **Units and axes:** 1 Blender unit = 1 cm. +Y up the long axis, +X right in the front view, +Z out of the decorated face.
  The back is flat. Both plates are separate objects (empties `plate_a`, `plate_b`, parented to `clasp_plate`).
- **plate_a** (shield / pauldron): 12.0 cm wide x 12.0 cm tall including the gem mount (1:1). Pentagon-shield outline: flat
  top edges that dip to a central notch, near-straight sides that taper to a rounded point at the bottom. Gently convex front
  (bulge 0.5 cm). Depth about 1.6 cm at the rim.
  - `plate_a_body`: brass rim (8% of the width = 0.96 cm wide, raised, bevelled) and the cream stone face inset below it with a
    soft pillow dome.
  - `plate_a_mount`: small brass shield-shaped bracket sitting in the top notch.
  - `plate_a_bezel`, `plate_a_gem`: round teal gem rivet, 1.6 cm across, in a brass bezel, at the top notch.
- **plate_b** (curved horn plate): 9.0 cm wide x 12.1 cm tall (1:1.35). Crescent: broad rounded top, outer edge convex, inner
  edge concave, tapering to a point at the bottom left. Convex front (bulge 0.6 cm).
  - `plate_b_body`: cream stone, bare on the inner (left) edge.
  - `plate_b_edge`: brass edge along the outer edge and the top, about 8% of the width, tapering at both ends.
  - `plate_b_cup`, `plate_b_gem`: one small teal rivet (1.1 cm) in a brass cup near the top right.
- **Colours (guide only):** stone (0.88,0.84,0.70), brass (0.75,0.50,0.15, metallic 0.45), teal (0.10,0.75,0.70). The clay
  pass renders everything as one grey clay material (material `clay` is kept in the .blend).
- **Files:**
  - `clasp_plate.blend`: both plates (plate_b offset 14 cm to the right), colour materials assigned.
  - `turnaround.png`: front, 3/4, side, top for each plate; clay and colour rows.
  - `compare.png`: P icon, kit2-solid shield + Blender plate_a, kit2-solid claw + Blender plate_b.
  - `views/`: `<plate>-<view>-clay.png` and `-color.png`, 1024 px square, transparent background, object fills 80% of the frame
    (orthographic camera, straight on). Silhouettes are clean alpha.
    - `front`: straight on.
    - `tilt-a`: rotated in-plane +15 degrees (counter-clockwise on screen) and tipped 20 degrees with its top edge toward the
      camera (Blender euler XYZ 20,0,15), as when it snaps onto a card.
    - `icon-p`: the angle of the plates on the P icon, for the LEFT side of the icon (plate_a euler 10,-35,-20; plate_b
      euler 12,-40,-30). Mirror the PNG horizontally for the right side.
    - `turn-front`, `turn-34`, `turn-side`, `turn-top`: the turnaround views, one shared scale per plate.
    - `views.json`: euler angles, extents and ortho scale per render.

## Rebuild

```
"C:/Program Files/Blender Foundation/Blender 4.5/blender.exe" --background --python art/clasp/vfx/_work/blender-p/build_clasp_props.py -- D:/Repositories/starci-league --samples 48 --size 1024 --only plate
python art/clasp/vfx/_work/blender-p/sheet.py D:/Repositories/starci-league
```
Use an absolute repo path: Blender resolves a relative one against its own folder. `--views front,tilt-a` renders a subset;
`--icon "x,y,z;x,y,z"` overrides the icon-p angles of plate_a and plate_b.
