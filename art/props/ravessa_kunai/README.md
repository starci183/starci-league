# ravessa_kunai
Locked 3D model (owner rule 2026-12-04: every kunai in Ravessa's VFX comes from ONE prop). Source: `pose.py build_kunai`
(`scripts/art/pose.py`), built from `art/style-test/heroes/ravessa/common/kunai.png`; the skill icons (q-blade-toss, r-emerald-lotus,
p-fallen-blades) were made with the same builder. One kunai, steel material (`"steel": true`), straight axis, tip up.
pose.py cannot save a .blend: regenerate with
`"C:/Program Files/Blender Foundation/Blender 4.5/blender.exe" --background --python scripts/art/pose.py -- pose-0.json render-0.png`
(pose-0 front, pose-45 three-quarter, pose-90 side; only `roll` differs; 1024 px, 37.5 px/cm). `turnaround.png` = the three.

Measurements (front, tip up, in render px at 37.5 px/cm; total 857 px = 22.9 cm tip to ring end):
- blade 471 px (12.6 cm), faceted four-sided leaf, widest 150 px (4.0 cm) at 71% of the blade from the tip, tapering to the collar (48 px)
- silver collar at the blade/grip joint
- teal-green wrapped grip 270 px (7.2 cm), 48-52 px (1.3 cm) wide
- silver ring 114 px (3.0 cm) tall, about 56 px wide (front view), thin 6 px band
- ratio blade : grip : ring = 4.1 : 2.4 : 1.0 (471 : 270 : 114)
