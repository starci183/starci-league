# clasp_gear

Locked 3D shape of the brass cog that snaps onto Clasp's card with his passive (Spare Parts). Shape only: Codex paints over
it. Built by `art/clasp/vfx/_work/blender-p/build_clasp_props.py`. Design language: the brass trim of
art/clasp/final/p-ancient-core.png and the 10-tooth gear in art/clasp/vfx/kit/assets/kit2-solid.png.

- **Units and axes:** 1 Blender unit = 1 cm. The gear lies in XY, one tooth straight up (+Y); +Z comes out of the face.
  Symmetric (10-fold). The back is flat.
- **Size:** 12.0 cm across (diameter), flat body 1.8 cm thick (15% of the
  diameter); the raised ring and gem stand 0.72 cm and 1.3 cm above the face.
- **Parts:**
  - `gear_body`: brass cog with 10 square-ish teeth (tip width about 28% of the radius, slightly narrower than the root),
    tooth depth 1.08 cm = 18% of the radius, chamfered tooth edges, a flat plateau, then a raised rounded inner ring (about
    0.72 cm high, outer radius 0.72 R, inner radius 0.485 R) and a recessed seat for the gem.
  - `gear_gem`: faceted round teal gem hub, 16 sides, kite and triangle facets, 5.5 cm across (about 46% of the diameter),
    flat shaded.
- **Colours (guide only):** brass (0.75,0.50,0.15, metallic 0.45), teal (0.10,0.75,0.70). The clay pass uses one grey clay
  material (kept in the .blend).
- **Files:**
  - `clasp_gear.blend`
  - `turnaround.png`: front, 3/4, side, top; clay and colour rows.
  - `compare.png`: kit2-solid gear crop, Blender colour front, P icon.
  - `views/`: `front-clay.png`, `front-color.png`, `tilt-a-*.png` (in-plane +15 degrees and tipped 20 degrees with the top toward
    the camera, euler XYZ 20,0,15), `turn-front|turn-34|turn-side|turn-top-*.png`, `views.json`. 1024 px square, transparent
    background, the gear fills 80% of the frame, orthographic and straight on.

## Rebuild

```
"C:/Program Files/Blender Foundation/Blender 4.5/blender.exe" --background --python art/clasp/vfx/_work/blender-p/build_clasp_props.py -- D:/Repositories/starci-league --samples 48 --size 1024 --only gear
python art/clasp/vfx/_work/blender-p/sheet.py D:/Repositories/starci-league
```
