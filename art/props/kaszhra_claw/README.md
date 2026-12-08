# kaszhra_claw
Locked 3D model v2 (Kaszhra VFX gate 5, 2026-12-05; v1 fat-leaf version kept as *-v1 files): `claw_prop.py` (measurements in its docstring), `kaszhra_claw.blend`.
Reference: `art/kaszhra/vfx/mockup/q-leaf-reap-256.png` (one big curved mantis scythe-claw), `e-pounce-256.png`, `card.jpg`:
slender strongly hooked sickle (bends ~110 deg, width ~1/5 of length), 9 sharp saw teeth on the inner concave edge, long sharp
hook tip, a short warm-brown band at the base with a short green limb stub above it (no arm). `turnaround.png` = face-on, tilt 20, tilt 50, yaw 40.
Shape guides for Codex: `render-q.png` (base upper left, hook sweeping right and curling up, teeth on the inner edge; band = darker grey), `render-basic.png` (smaller tilt, 20 deg view tilt),
`render-slash.png` (blade only, no band, diagonal; a copy flipped on X crosses it).
Render: `blender --background --python claw_prop.py -- <abs out_dir>`.
