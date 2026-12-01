"""Frames for Mirri's painted UNITS (owner 2026-11-30: every radial/bilateral piece is exactly regular: Codex paints ONE unit,
code places exact rotated/mirrored copies). hex-wedge: one 60-degree sector of the hex sigil (outer hexagon edge from the
90-degree vertex to the 150-degree vertex, the inner hexagon (turned 30 degrees) inside that sector, the spoke on 90 degrees).
ray: one ray pointing right from the centre (for the crack burst and the four-point spark).
Usage: python scripts/art/guides/mirri_units.py <out_dir>"""
import json
import math
import os
import sys

from PIL import Image, ImageDraw

OUT = sys.argv[1]
W, C, R1, R2 = 1024, 512, 440, 275
img = Image.new("RGB", (W, W), (0, 0, 0))
d = ImageDraw.Draw(img)
v = lambda r, a: (C + r * math.cos(math.radians(a)), C - r * math.sin(math.radians(a)))
d.line([v(R1, 90 + 60 * i) for i in range(7)], fill=(60, 50, 70), width=1)
d.line([v(R2, 120 + 60 * i) for i in range(7)], fill=(60, 50, 70), width=1)
for a in (90, 150):
    d.line([v(0, 0), v(520, a)], fill=(200, 120, 30), width=1)  # sector bounds
d.line([v(R1, 90), v(R1, 150)], fill=(170, 90, 255), width=3)  # the outer edge in the sector
d.line([v(R2 * math.cos(math.radians(30)) / math.cos(math.radians(0)), 90), v(R2, 120), v(R2 * math.cos(math.radians(30)), 150)], fill=(170, 90, 255), width=2)
d.line([v(0, 0), v(R1, 90)], fill=(170, 90, 255), width=2)  # the spoke
img.save(os.path.join(OUT, "hex-wedge-guide.png"))
json.dump({"centre": [C, C], "R_outer": R1, "R_inner": R2, "sector_deg": [90, 150], "note": "outer vertices at 90+60k, inner at 120+60k"},
          open(os.path.join(OUT, "hex-wedge-guide.json"), "w"), indent=1)
print("ok")
