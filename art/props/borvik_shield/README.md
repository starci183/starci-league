# borvik_shield

Locked 3D model of Borvik's shield (art/borvik/shield.md, refs art/borvik/shield-ref.jpg). It is built by
`build_shield` in scripts/art/pose.py. Every pose that has a `shields` entry uses this exact geometry, so the shield
looks the same from any angle (docs/SKILL-ICONS.md rules 20c, 28).

- **Size:** 180 cm tall x 100 cm wide (1.8:1). That is 0.75 of the 240 cm standing bear. The ice is 6 cm thick at the
  rim and about 13.5 cm at the centre (domed front, flatter back). The medallion is 46 cm across with a 37 cm dark blue
  disc and a 32 cm compass star. Its centre sits 13 cm right of the slab centre and 2 cm up.
- **Parts:**
  - `_ice`: faceted slab with an irregular outline, tapered ends and no rim.
  - `_bar_*`: four bronze arms of the X, 8.4 cm wide, fixed by riveted `_node_*` knots at the medallion.
  - `_knuckle_*` and `_claw_*`: at each arm end a faceted knuckle splits into two hooked claws. One claw runs out to
    the rim and one is short.
  - `_medallion_rim/_disc/_star/_dot*`, `_rim_rivet*`.
  - `_grip` and its brackets on the back.
- **Colour pass:** ice (0.55,0.78,0.95), bronze (0.72,0.47,0.22, slightly metallic), dark blue (0.05,0.12,0.34).
  The clay pass renders everything as clay.
- **Files:**
  - `borvik_shield.blend`: colour materials assigned; the clay material is kept in the file.
  - `turnaround.png`: front, 3/4 left, side, 3/4 back, tilted 30°, top-down, plus the E-icon angle; clay and colour.
  - `compare.png`: card crop and E icon beside the Blender front and E-icon-angle renders.
  - `views/`: single renders and views.json (cameras and geometry).

## Place it in a pose JSON

```json
"shields": [{"name": "borvik-shield", "centre": [40, 90, 67], "rot": [0, 8, -3], "height": 180,
             "held_by": {"body": "borvik", "side": "left"}}]
```

- `centre` is the slab centre in world cm.
- Local axes: +Y runs up the long axis, +X points to the medallion side (image right in a front view), and +Z comes
  out of the decorated face.
- `rot` is an XYZ Euler in degrees.
- `width` defaults to height/1.8. Rescaling keeps the medallion round.
- `held_by` puts that bear paw on the back grip at local (-4, 4, -11.5) cm, solved with fixed-length arm IK.
- To hold it in the left hand with the face toward the viewer, as on the card, keep +Z toward the camera.
- `<out>-geometry.json` exports the outline, the medallion centre, the claw tips and the grip in world cm, for overlay checks.

## Rebuild

```
"C:/Program Files/Blender Foundation/Blender 4.5/blender.exe" --background --python scripts/art/prop_turnaround.py -- borvik_shield art/props/borvik_shield --samples 48 --size 720
python scripts/art/prop_sheet.py art/props/borvik_shield
```
