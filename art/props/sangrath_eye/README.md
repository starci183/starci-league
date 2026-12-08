# sangrath_eye
Locked 3D model (shape guide, clay only): script `art/sangrath/vfx/_work/blender/eye.py` (+ `bl_common.py`), `sangrath_eye.blend`.
Reference: `art/sangrath/final/p-blood-price.png` (the demon eye with the horn-like bone spikes). Units ~cm, front view down -Z.
- Almond opening 2.2 wide x 1.0 high (2.2:1), heavy upper lid (1.0 high) and lower lid (0.8 high) overlapping the eyeball, lids 0.68 thick.
- Glossy eyeball r 0.95 set 0.55 behind the lid plane, raised iris disc r 0.46, vertical slit pupil 0.1 x 0.86.
- 5 bone spikes: two sweeping out of the outer (+X) corner, two sweeping up from the brow, one from the inner corner; total width 4.2 (lids alone 3.1).
- Lids are parameterised by openness: `eye-front.png` (open), `eye-half.png` (0.5), `eye-closed.png` (0), same framing (1024x1024, 198 px/unit, eye centre at the frame centre).
`turnaround.png` = front, 3/4, side. Guides in `art/sangrath/vfx/_work/blender/`: `eye-front.png`, `eye-front-mask.png`.
