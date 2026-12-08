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
borvik_shield, brannoch_axe, cinderclaw_shell, game_card (shared by every card-zone VFX), lirien_pane, lirien_prism,
mordrek_card, mordrek_lantern, mordrek_shovel, mordrek_skull, ravessa_kunai, sylvaren_arrow, sylvaren_snare,
valbrand_sword, velvette_goblet. A new recurring prop gets a folder here before any icon or VFX shows it; reuse a locked
one (e.g. `game_card`) instead of making a second.

Flow: pose JSON -> render guide -> owner OKs the guide -> attach it to the Codex run ("shape guide: follow exactly,
shape only"). Prefer hands and half bodies; full bodies only when the action needs legs; no scenery.


## Mandatory for VFX too, with proof (owner 2026-12-04)
- "mấy cái vfx có tuân thủ blender hình học k?" (Mordrek's shovel didn't match the icon), then "chiêu nào hình học chưa
  qua blender sửa gấp": every body part and every made object in ANY slot (basic, P, Q, E, R) goes through Blender before
  Codex paints: one locked prop matching the icon and card, rendered at the angle the piece needs.
- "giờ cái gì cũng phải có bằng chứng hình học": the proof sheet `<slot>-geometry.jpg` = three tiles side by side,
  Icon | Blender render (same angle) | painted VFX piece, with the Blender silhouette drawn as a cyan outline over the
  painted piece. No proof sheet = not sent. Example: `art/vfx-posters/_work/geometry-proof/geometry-proof.png`.
- EXCEPTION ("tinh thể tùy cái mới đối xứng chứ??? ... tinh thể không cần blender, những vật thể ngẫu nhiên thì khỏi"):
  crystals, ice, rocks, debris, shards, clods, leaves, petals, feathers and other naturally irregular shapes skip Blender
  and the proof, and are never forced symmetric. Only bodies, made objects and designed symmetric shapes need it.
\n