# cinderclaw_shell

Locked clay shape of the Magma Shell of skill E (VFX). Shape only: Codex paints over the renders (refs: fx-e.png, art/crab/final/e-magma-shell.png).

- **Size (card width = 1):** outer diameter 1.9, open centre a rounded square (superellipse, exponent 4) 1.1 across, 8 plates, each spanning 100 deg at 45 deg spacing (55 deg overlap, tail slides under the next plate's head), head height 0.11 (~12% of ring radius), tail thin and pointed, toothed and ridged outer edge. Plates alternate grey 0.66 / 0.44.
- **Renders** (1024x1024, ortho, transparent background): front-0.png (as on the board, frame 2.4 units), closing.png (radii x1.35, ring rotated -40 deg, frame 3.2 units); turnaround.png = both.
- **Files:** cinderclaw_shell.blend (front state), build_shell.py (uses ../../style-test/heroes/cinderclaw/vfx/blender/cc_common.py).
- **Rebuild:** "C:/Program Files/Blender Foundation/Blender 4.5/blender.exe" --background --python art/props/cinderclaw_shell/build_shell.py ; then python art/style-test/heroes/cinderclaw/vfx/blender/cc_sheet.py art/props/cinderclaw_shell/turnaround.png front-0.png closing.png (run in the prop folder).

**Not used:** E shell is natural rock (owner exception 2026-12-04); the shipped e-shell is painted from the mockup, not over this guide.
