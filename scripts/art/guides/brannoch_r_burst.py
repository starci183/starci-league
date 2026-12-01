"""Exact radial burst at the base of Brannoch's R (owner: bursts are exactly regular): rays from the foot of the cut of
light at EQUAL angles over the upper half-plane, lengths alternating long/short, symmetric about the beam. Drawn in green on
the previous pass as the pattern of the next pass. Writes <out>/r-burst.png and r-burst.json.
Usage: python scripts/art/guides/brannoch_r_burst.py <prev_pass.png> <out_dir> [cx=512 cy=935 n=13 long=300 short=170]"""
import json
import math
import os
import sys

from PIL import Image, ImageDraw

src, out = sys.argv[1], sys.argv[2]
A = [float(v) for v in sys.argv[3:]] or [512, 935, 13, 300, 170]
cx, cy, n, L1, L2 = A[0], A[1], int(A[2]), A[3], A[4]
im = Image.open(src).convert("RGB").resize((1024, 1024))
d = ImageDraw.Draw(im)
rays = []
for i in range(n):
    a = math.pi * i / (n - 1)  # 0..180 degrees, equal steps
    L = L1 if i % 2 == 0 else L2
    tip = (cx + L * math.cos(a), cy - L * math.sin(a))
    w = 14 if i % 2 == 0 else 9
    base_l = (cx + w * math.cos(a + math.pi / 2), cy - w * math.sin(a + math.pi / 2))
    base_r = (cx + w * math.cos(a - math.pi / 2), cy - w * math.sin(a - math.pi / 2))
    d.polygon([base_l, tip, base_r], outline=(40, 220, 110), width=3)
    rays.append({"angle_deg": math.degrees(a), "len": L, "tip": tip, "base": [base_l, base_r]})
os.makedirs(out, exist_ok=True)
im.save(os.path.join(out, "r-burst.png"))
json.dump({"canvas": [1024, 1024], "centre": [cx, cy], "rays": rays}, open(os.path.join(out, "r-burst.json"), "w"), indent=1)
print("rays", n, "step", 180 / (n - 1), "deg")
