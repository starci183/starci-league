"""Pattern for Brannoch's P Deep Notch, drawn exactly on top of Codex's free composition (owner workflow, docs/ART.md 0a):
the chip fan: N identical chips (one rectangle unit) at EQUAL angles springing from the mouth of the notch, each the same
distance out, replacing the sketch's free-hand chips. Writes <out>/p-pattern.png and p-pattern.json.
Usage: python scripts/art/guides/brannoch_p_pattern.py <sketch.png> <out_dir> [cut_x cut_y a0 step n L W R0]"""
import json
import math
import os
import sys

from PIL import Image, ImageDraw

src, out = sys.argv[1], sys.argv[2]
A = [float(v) for v in sys.argv[3:]] or [690, 300, 125, 30, 3, 110, 38, 120]
CUT = (A[0], A[1])  # the mouth of the cut, measured on the sketch
FAN = [math.radians(A[2] + A[3] * i) for i in range(int(A[4]))]  # equal steps (y-up angles)
CHIP_L, CHIP_W, CHIP_R0 = A[5], A[6], A[7]
im = Image.open(src).convert("RGB").resize((1024, 1024))
d = ImageDraw.Draw(im)
chips = []
for a in FAN:
    ux, uy = math.cos(a), -math.sin(a)
    c = (CUT[0] + ux * (CHIP_R0 + CHIP_L / 2), CUT[1] + uy * (CHIP_R0 + CHIP_L / 2))
    vx, vy = -uy, ux
    corners = [(c[0] + ux * sl * CHIP_L / 2 + vx * sw * CHIP_W / 2, c[1] + uy * sl * CHIP_L / 2 + vy * sw * CHIP_W / 2) for sl, sw in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    d.polygon(corners, outline=(40, 200, 100), width=3)
    chips.append(corners)
d.ellipse([CUT[0] - 6, CUT[1] - 6, CUT[0] + 6, CUT[1] + 6], outline=(220, 60, 40), width=2)
os.makedirs(out, exist_ok=True)
im.save(os.path.join(out, "p-pattern.png"))
json.dump({"canvas": [1024, 1024], "cut": CUT, "chips": chips, "fan_deg": [math.degrees(a) for a in FAN]}, open(os.path.join(out, "p-pattern.json"), "w"), indent=1)
print("fan", [round(math.degrees(a), 1) for a in FAN])
