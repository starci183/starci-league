# solenne_shield
Locked 3D model (Solenne VFX lead, 2026-12-04, checklist gate 5). Built by `art/solenne/vfx/_work/props/solenne_props.py`
(measurements in its docstring); `views/solenne_shield.blend`, `views/*-color.png` / `*-clay.png` (front, 45, side, tilted), `turnaround.png`
(icon and card beside the renders). References: `art/solenne/final/q-sunrise-bash.png` (shield), `e-dawn-riposte.png` (sword), `card.jpg`.
Every Solenne VFX piece showing this object is painted by Codex over a render of this model at the needed angle:
`blender --background --python art/solenne/vfx/_work/props/solenne_props.py -- --piece solenne_shield <rx> <ry> <rz> <out.png> [clay] [grip_cm]`.
To be folded into scripts/art/prop_render.py by whoever owns that script.
