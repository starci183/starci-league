"""Measures Krillmaw's E water fan: water mask (cyan, bright); the rods' common origin O is found by search (from the right O
each rod crosses every circle at the same angle); then on circles of radius RADII around O the three runs give each rod's angle
and width. Prints origin, angles, gaps and widths. Usage: krillmaw_measure_e.py <icon.png>"""
import math
import sys

import numpy as np
from PIL import Image

a = np.asarray(Image.open(sys.argv[1]).convert("RGB").resize((1024, 1024), Image.LANCZOS), np.float32)
r, g, b = a[..., 0], a[..., 1], a[..., 2]
water = (b > r + 60) & (g > r + 40) & (b > 110)
RADII = (150, 210, 270, 330)
TH = np.radians(np.arange(-30, 100, 0.25))  # screen angle, up = +


def runs(O, rad):
    xs = (O[0] + rad * np.cos(TH)).round().astype(int)
    ys = (O[1] - rad * np.sin(TH)).round().astype(int)
    ok = (xs >= 0) & (xs < 1024) & (ys >= 0) & (ys < 1024)
    v = np.zeros(len(TH), bool)
    v[ok] = water[ys[ok], xs[ok]]
    out, i = [], 0
    while i < len(v):
        if v[i]:
            j = i
            while j < len(v) and v[j]:
                j += 1
            out.append((math.degrees((TH[i] + TH[j - 1]) / 2), math.radians(math.degrees(TH[j - 1] - TH[i])) * rad))
            i = j
        else:
            i += 1
    return [o for o in out if o[1] > 6]


best = None
for ox in range(300, 760, 8):
    for oy in range(300, 760, 8):
        R = [runs((ox, oy), rr) for rr in RADII]
        if any(len(x) != 3 for x in R):
            continue
        ang = np.array([[o[0] for o in x] for x in R])
        cost = ang.std(0).sum()
        if best is None or cost < best[0]:
            best = (cost, (ox, oy), ang, np.array([[o[1] for o in x] for x in R]))
if best is None:
    print("no origin with 3 separate rods on all circles")
    sys.exit()
cost, O, ang, wid = best
m = ang.mean(0)
print(f"origin {O}, angle spread across radii {cost:.2f} deg; rod angles {m.round(1)}, gaps {np.diff(m).round(1)}; "
      f"widths at r={RADII}: " + "; ".join(str(w.round(0)) for w in wid.T))
