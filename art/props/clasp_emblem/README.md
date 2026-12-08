# clasp_emblem

Locked 3D shape of the emblem in Clasp's R ultimate (refs: `art/clasp/vfx/mockup/fxf-r.png` for the build,
`art/clasp/final/r-pulse-shutdown.png` for the angle and the drill/arrow parts). Shape only: Codex paints over it.

- **Units:** drill height 1.10 (point at the origin before the prop is re-centred); whole prop about 3.0 wide by 2.1 tall.
- **Parts (all symmetric about the vertical axis except the spiral flute):**
  - `emblem_drill`: tapered cone, radius 0.42 at the top, point DOWN, 12 facets, teal; a spiral brass flute of 3.3 turns.
  - `emblem_collar`: brass collar (radius 0.50, 0.28 tall) with a 0.56 flange, a 0.095 neck rising to the tip, and two
    shoulder plates beside the collar where the side blades sit.
  - `emblem_tip`: spear/arrow head, 0.8 wide and 0.58 tall, cream stone body with a brass rim and a triangular window,
    swallow-tail base; `emblem_gem` is the flat teal gem in the window.
  - `emblem_horn_R` / `emblem_horn_L` (names kept): SIDE BLADES since 2026-12-05 (coordinator: match the R icon, blades not
    horns). A flat kite fin each side of the collar, outline (0.50,0.92) (0.74,1.02) (0.84,1.86) (0.56,1.34), mirrored for L,
    0.12 thick, brass rim round a cream stone face. The old crescent-horn views are kept in `_horns-v1/`.
- **Colour pass:** cream stone (0.88,0.84,0.70), brass (0.75,0.50,0.15, metallic 0.55), drill teal (0.10,0.75,0.70).
  Clay material (0.66,0.64,0.61) kept in the file with a fake user.
- **Local axes:** +Y up, +Z toward the camera; the prop is offset so tilts pivot about its middle.

## Views (`views/`, 1024 px, transparent background, clay and colour)

| view | pose |
|---|---|
| `front` | straight on, like fxf-r |
| `front-tilt15` | top tilted 15 degrees toward the camera |
| `icon-r` | icon angle: straight on, camera 14 degrees above, mild perspective |

Each view is framed so the prop fills 80% of the frame. `turnaround.png`: front, 3/4, side, top, icon R (clay row on top,
colour below). `compare.png`: R icon top half beside the Blender colour render. `views/views.json` has the camera data.

## Rebuild

```
"C:/Program Files/Blender Foundation/Blender 4.5/blender.exe" --background --python art/clasp/vfx/_work/blender/clasp_props.py -- emblem art/props/clasp_emblem --samples 40 --size 1024
python art/clasp/vfx/_work/blender/compose.py emblem art/props/clasp_emblem
```
