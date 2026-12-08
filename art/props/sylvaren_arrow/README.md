# sylvaren_arrow

Locked 3D model of Sylvaren's arrow (art/sylvaren/arrow.md). It is built by `build_sylvaren_arrow` in
scripts/art/pose.py, and every icon and VFX guide uses this exact arrow (docs/SKILL-ICONS.md rules 20c, 28).

- **Size:** 78 cm canonical. All parts scale with the arrow length.
  - Shaft: living wood, 0.9 cm thick, with two growth knots at 40% and 62% and a forked wooden nock at the tail.
  - Vine: one thin green vine winds 3.5 turns from 20% to 84% of the length, tapering to its tip, with two tiny leaves.
  - Fletching: three long slim green leaves at 120°. Each leaf is about 15.5 cm long and 2.7 cm wide. The stalk sits
    on the shaft 17 cm from the tail, and the blade sweeps back to 1.5 cm from the tail and 2.6 cm out from the shaft.
  - Head: leaf-shaped steel blade, 3.8 cm wide, with a midrib, on a short steel socket. It is 8.5 cm long including
    the socket.
- **Parts:** `_shaft`, `_knot*`, `_nock*`, `_socket`, `_head`, `_petiole*` (leaf stalks), `_fletch*`, `_vine`,
  `_vine_leaf*`.
- **Colour pass:** wood (0.62,0.46,0.30), leaf green (0.30,0.62,0.20), vine (0.22,0.48,0.14), steel
  (0.80,0.84,0.88, metallic). The glowing green edge on the head is a paint detail and is not modelled.
- **Files:**
  - `sylvaren_arrow.blend`: colour materials assigned; the clay material is kept in the file.
  - `turnaround.png`: front (profile), 3/4 left, side (end-on, zoomed so the three leaves at 120° show), 3/4 back,
    tilted 30°, top-down, plus close-ups of the head and fletching.
  - `views/`: single renders and views.json.

## Place it in a pose JSON

Any of the placements used for `arrows` works:

```json
"sylvaren_arrows": [{"tail": [-39, 0, 0], "tip": [39, 0, 0], "roll": 0}]
"arrows": [{"style": "sylvaren", "bow": "bow0", "length": 78}]
"arrows": [{"style": "sylvaren", "tail_px": [200, 600], "tip_px": [800, 300], "tail_z": 0, "tip_z": 25}]
```

- `roll` turns the fletching about the shaft, in degrees.
- For an arrow stuck in something, give the tip some depth (the shaft comes toward the viewer, rule 20c).
- The generic `arrows` part without `style` is unchanged.

## Rebuild

```
"C:/Program Files/Blender Foundation/Blender 4.5/blender.exe" --background --python scripts/art/prop_turnaround.py -- sylvaren_arrow art/props/sylvaren_arrow --samples 48 --size 720
python scripts/art/prop_sheet.py art/props/sylvaren_arrow
```
