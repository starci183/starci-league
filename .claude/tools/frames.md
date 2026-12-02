# Frames: exact geometry by code (vector)

For anything the eye judges as exactly round, straight, symmetric or converging (a round shield, a dome, rings, card
5:7 rectangles, crossing chains, rays from one centre, perspective lines), Claude builds the geometry by code (PIL /
SVG-like drawing) before painting:

- `<slot>-frame.png` (guide lines only) + `<slot>-frame.json` (centre, radii, convergence point, part positions).
- Examples: `scripts/art/guides/aurelle_geo.py`, `aurelle_radial.py`, `aurelle_pattern.py`; `scripts/art/guides.py`
  (vanishing points, horizon, axes, flight paths from a Blender scene).
- Attach the frame to the Codex run: "the outline follows the frame exactly; guide lines are construction only".
- After painting, overlay the frame (`scripts/art/drift_check.py` writes the overlay when `<slot>-frame.png` sits beside
  the icon). Drifted -> paint again fresh, never an edit chain.
- Only true patterns and symmetric objects get a frame; natural forms stay free.
