# velvette_coin
Locked gold coin of Velvette's P (Turn the Tables), icon `art/velvette/final/p-turn-the-tables.png`. Shape + gold only; Codex paints over the renders.

- **Disc:** 4.0 cm diameter, 0.35 cm thick, flat plain back.
- **Rim:** raised, bevelled outer edge (r 2.0, bevel 0.1 cm), flat top 0.175 cm above the mid-plane, 0.34 cm wide (r 1.66..1.9 flat, inner slope to r 1.56).
- **Field:** recessed, r 1.56 (3.12 cm across), floor 0.06 cm above the mid-plane (0.115 cm below the rim top).
- **Emblem:** the velvette_goblet lathe silhouette (`scripts/art/prop_render.py`, wide bowl, knopped stem, round foot) flattened into a
  low relief 0.09 cm high, 1.75 cm tall = 56% of the field diameter, bowl 1.1 cm wide, foot 0.9 cm; an elliptical mouth (lip + sunken opening) on the bowl.
- **Material:** gold like the goblet, base (0.85, 0.65, 0.25), metallic 0.6, rough 0.3.
- **Camera:** orthographic down -Z, 1 cm = 200 px, 1024 px, transparent (same convention as prop_render.py). Coin face toward +Z.
- **Renders:** `front-0.png` (face on), `tilt-35.png`, `tilt-70.png` (rotated about the vertical axis), `edge-90.png` (edge on); `turnaround.png` = the four; `icon-match.png` = icon | front-0.
- **Re-render:** `"C:/Program Files/Blender Foundation/Blender 4.5/blender.exe" --background --python build_coin.py`, then `python make_sheet.py`. Model: `velvette_coin.blend`.
