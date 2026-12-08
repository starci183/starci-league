# clasp_lockring

Locked 3D shape of Clasp's E skill ring (ref: `art/clasp/final/e-seize.png`). Shape only: Codex paints over it.
No pole, no handle: a thick cream stone ring with brass rims and a narrow clasp gap at the top.

## Measurements (outer radius 1.0 in Blender units = outer diameter 2.0)

| part | in radii (R = outer radius) | relative to the OUTER DIAMETER (1.00) |
|---|---|---|
| outer diameter | 2.00 | 1.000 |
| hole (inner) diameter | 1.16 (inner radius 0.58) | **0.580** |
| band width (stone + both rims) | 0.42 | 0.210 |
| brass rim width (outer and inner) | 0.07, standing 0.035 proud of the stone | 0.035 |
| depth (thickness toward the camera) | 0.36 (stone half depth 0.18, +0.035 brass each side) | 0.180 (0.25 incl. proud brass) |
| gap (centred on +Y, top) | 15 degrees, flat radial cuts, 4 degree brass end caps | |
| clasp lift | right end of the gap sits 0.12 R forward (+Z), eased in over the last 40 degrees | 0.06 |
| **card (dummy)** height | 0.8 x hole = 0.928 R | **0.464** |
| card width | 0.72 x height = 0.668 R | 0.334 |

The card is the separate object `clasp_lockring_card` (thin plane, XY, centred at the origin, z = 0), height 0.8 x hole
diameter, width/height 0.72, so the card diagonal is 0.99 x the hole (small margin). Hidden in every render except
`front-withcard`.

- **Objects:** `clasp_lockring` (cream stone + brass), `clasp_lockring_card` (plain light material), parent `rig`.
- **Colour pass:** cream stone (0.88,0.84,0.70), brass (0.75,0.50,0.15, metallic 0.55). Clay (0.66,0.64,0.61) is kept in the file.
- **Local axes:** ring in XY, +Z toward the camera, gap at +Y (top).

## Views (`views/`, 1024 px, transparent background, clay and colour, ring ~80% of the frame)

| view | pose |
|---|---|
| `front` | straight on, gap at the top |
| `front-tilt` | tipped 12 degrees, top toward the camera |
| `icon-e` | icon camera: perspective (80 mm), yaw 26, pitch 12, roll 12 degrees (left wall and top show) |
| `front-withcard` | as `front` with the card visible |

`views/views.json` lists rig rotations and camera. `turnaround.png`: front, 3/4, side, top, icon (clay row, colour row).
`compare.png`: icon beside the `icon-e` colour render.

## Rebuild

```
"C:/Program Files/Blender Foundation/Blender 4.5/blender.exe" --background --python art/clasp/vfx/_work/blender-e/lockring.py -- art/props/clasp_lockring --samples 40 --size 1024
python art/clasp/vfx/_work/blender-e/compose.py art/props/clasp_lockring
```
Options: `--ri 0.58 --depth 0.36 --gap 15 --lift 0.12`, `--only a,b`. Script and compose live in `art/clasp/vfx/_work/blender-e/`.
