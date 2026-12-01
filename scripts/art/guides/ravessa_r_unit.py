"""Ravessa's R Emerald Lotus, the ONE petal unit (owner, 2026-11-30: a radial piece is exactly regular: Codex paints ONE
unit, code places the exact rotated copies). The unit is the lotus petal of scripts/art/guides/ravessa_r.py seen straight
from above, chord horizontal: root (the lotus centre) at the left, tip at the right, the outer arc bowed 0.34 of the chord
UP (the petal's left side), the inner arc bowed 0.07 DOWN. ravessa_r_compose.py maps this image onto each petal of the
3D frame (rotation on the plane, cupping lift, perspective), so all petals are the same painting.
Writes <out>/r-unit-guide.png (1024 x 512) and r-unit-guide.json.
Usage: python scripts/art/guides/ravessa_r_unit.py <out_dir>"""
import os
import sys

from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(__file__))
import ravessa_frame as F  # noqa: E402

OUT = sys.argv[1]
UW, UH = 1024, 512
X0, X1, BASE = 62, 962, 330  # root, tip, chord line (px)
SAG_OUT, SAG_IN = 0.34, -0.07  # the petal() sags of ravessa_r.py
L = X1 - X0


def arc(sag, n=60):
    return [(X0 + L * i / n, BASE - 4 * sag * L * (i / n) * (1 - i / n)) for i in range(n + 1)]


img = Image.new("RGB", (UW, UH), (0, 0, 0))
d = ImageDraw.Draw(img)
up, lo = arc(SAG_OUT), arc(SAG_IN)
d.line(up, fill=(255, 255, 255), width=3)
d.line(lo, fill=(255, 255, 255), width=3)
F.dashed(d, (X0, BASE), (X1, BASE), fill=F.AXIS, width=1, n=60)
d.text((X0, UH - 30), "root (lotus centre)", fill=(150, 150, 150))
d.text((X1 - 60, UH - 30), "tip", fill=(150, 150, 150))
os.makedirs(OUT, exist_ok=True)
img.save(os.path.join(OUT, "r-unit-guide.png"))
F.save(img, {"piece": "ravessa R lotus petal unit", "size": [UW, UH], "root": (X0, BASE), "tip": (X1, BASE), "chord_px": L,
             "sag_outer": SAG_OUT, "sag_inner": SAG_IN, "background": "#000000",
             "contours": [{"name": "petal", "pts": F.dense(up + lo[::-1], 14), "tol": 10}]}, OUT, "r-unit")
