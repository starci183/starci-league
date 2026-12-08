# clasp_clamp

Locked 3D shape of Clasp's magnet clamp. ONE design for the basic attack, Q and E (refs: `art/clasp/final/q-magnet-clamp.png`,
`e-seize.png`, in-game `art/clasp/vfx/mockup/fxf-q.png`, `fxf-e.png`). Shape only: Codex paints over it.

- **Units:** the outer ring radius is 1.0 (scale freely).
- **Ring:** inner radius 0.46, so the ring is 0.54 thick radially; stone half height 0.24 (0.48 deep, rounded rectangle
  section, 0.06 corner radius). The gap opens 75 degrees (centred on +X). A shape key `gap45` narrows it to 45 degrees
  and moves nothing else (same topology: stone, bands and end plates all follow).
- **Brass:** a 0.07 wide polished band on the inner and on the outer edge, standing 0.03 proud of the stone; a 3 degree
  brass end plate closes each end face (flat, radial cut).
- **Pole (separate object `clasp_clamp_pole`, hide it for the basic attack):** a brass saddle band across the ring on the
  side opposite the gap (constant 0.38 wide), a dark-bronze shaft of radius 0.26 and 1.30 long past the ring, and three
  brass collars (radius 0.40, 0.385, 0.37; 0.17 wide; pitch 0.32).
- **Objects:** `clasp_clamp` (materials cream stone, brass; shape key `gap45`), `clasp_clamp_pole` (brass, shaft), parent
  `rig` (the views rotate the rig).
- **Colour pass:** cream stone (0.88,0.84,0.70), brass (0.75,0.50,0.15, metallic 0.55), pole shaft (0.42,0.31,0.16).
  The clay material (0.66,0.64,0.61) is kept in the file with a fake user.
- **Local axes:** ring in XY, +Z toward the camera, gap toward +X, pole toward -X.

## Views (`views/`, 1024 px, transparent background, clay and colour)

| view | pole | gap | pose |
|---|---|---|---|
| `basic-front` | hidden | 75 | gap opens right, straight on |
| `basic-tilt-a` / `basic-tilt-b` | hidden | 75 | rotated in plane +20 / -25 degrees |
| `q-front` | yes | 75 | gap up, pole down, camera 10 degrees above (top faces show) |
| `e-ring` | yes | 45 | gap up-right, pole down-left 30 degrees off vertical |
| `icon-q`, `icon-e` | yes | 75 | icon angles (mild perspective, 80 mm lens) |

Each view is framed so the visible parts fill 80% of the frame. `views/views.json` lists the rig rotations and camera.
`turnaround.png`: front, 3/4, side, top, icon Q, icon E (clay row on top, colour row below). `compare.png`: icon beside
the Blender colour render at the icon angle. `views/turn/` holds the turnaround panels.

## Rebuild

```
"C:/Program Files/Blender Foundation/Blender 4.5/blender.exe" --background --python art/clasp/vfx/_work/blender/clasp_props.py -- clamp art/props/clasp_clamp --samples 40 --size 1024
python art/clasp/vfx/_work/blender/compose.py clamp art/props/clasp_clamp
```
`--only a,b` renders just those views. The script and `compose.py` live in `art/clasp/vfx/_work/blender/`.
