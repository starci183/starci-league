# Blender (shape only)

Blender gives SHAPE: pose, rotation, size, layout in the frame. Codex paints everything else. Never paste Blender pixels
into an art. Blender: `C:/Program Files/Blender Foundation/Blender 4.5/blender.exe --background --python <script> -- <args>`.

| Script | Use |
|---|---|
| `scripts/art/pose.py` | Mannequin hands, female/male bodies, bear body, kunai, longbow, Sylvaren's arrow, Borvik's shield, domes, bracers, set by joint angles from a pose JSON; renders clay + colour-per-limb guides at the icon camera. Example poses: `art/style-test/heroes/ravessa/v9/hands/*.json`. Read the docstring first. |
| `scripts/art/prop_render.py` | Locked props: brannoch_axe, valbrand_sword, velvette_goblet (scene JSON with grip position and rotation). |
| `scripts/art/prop_turnaround.py`, `prop_sheet.py` | Turnaround renders + sheet for a locked prop. |
| `scripts/art/hand_pose.py`, `blender_lirien.py`, `blender_icons_match.py` | Older one-off scenes; use as examples only. |

Locked props (one object = one design): `art/props/<prop>/` with `README.md` (measurements), `turnaround.png`, `.blend`:
borvik_shield, brannoch_axe, sylvaren_arrow, valbrand_sword, velvette_goblet. A new recurring prop gets a folder here
before any icon shows it.

Flow: pose JSON -> render guide -> owner OKs the guide -> attach it to the Codex run ("shape guide: follow exactly,
shape only"). Prefer hands and half bodies; full bodies only when the action needs legs; no scenery.
