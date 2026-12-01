"""Pattern for Brannoch's Q Felling Arc, drawn exactly on top of Codex's free composition (owner workflow, docs/ART.md 0a):
the swing arc is ONE ellipse (a horizontal circle at shoulder height seen in perspective). Points measured on Codex's sketch
are fitted with a least-squares ellipse through the middle of the cutting edge. The edge is vertical, so the surface it sweeps
lies between the toe's circle and the heel's circle: the same ellipse shifted up and down by half the edge height (EDGE_H px).
The trail runs from the edge (where it leads) back round the front over SWEEP degrees, its height tapering to its tail. Writes <out>/q-pattern.png (the sketch with the exact crescent drawn in) and q-pattern.json.
Usage: python scripts/art/guides/brannoch_q_arc.py <sketch.png> <out_dir>"""
import json
import math
import os
import sys

import numpy as np
from PIL import Image, ImageDraw

src, out = sys.argv[1], sys.argv[2]
# measured on q-v3-sketch.png (1024 px): back arc, left end, front arc, right end at the edge
PTS = [(115, 420), (150, 360), (580, 220), (730, 220), (840, 270), (180, 480), (380, 525), (500, 525), (680, 480), (840, 405), (893, 330)]
x = np.array([p[0] for p in PTS], float)
y = np.array([p[1] for p in PTS], float)
# general conic a x^2 + b xy + c y^2 + d x + e y = 1
A = np.stack([x * x, x * y, y * y, x, y], 1)
a, b, c, d, e = np.linalg.lstsq(A, np.ones_like(x), rcond=None)[0]
# centre, axes, rotation
M = np.array([[a, b / 2], [b / 2, c]])
cx, cy = np.linalg.solve(2 * M, [-d, -e])
f0 = 1 + (a * cx * cx + b * cx * cy + c * cy * cy + d * cx + e * cy) - 2 * (a * cx * cx + b * cx * cy + c * cy * cy) + (a * cx * cx + b * cx * cy + c * cy * cy)
# value of the quadratic form at the centre gives the scale
k = 1 - (d * cx + e * cy) / 2
w, V = np.linalg.eigh(M)
rx, ry = math.sqrt(k / w[0]), math.sqrt(k / w[1])
rot = math.atan2(V[1, 0], V[0, 0])
if rx < ry:
    rx, ry, rot = ry, rx, rot + math.pi / 2


def ell(t, s=1.0):
    px, py = rx * s * math.cos(t), ry * s * math.sin(t)
    return (cx + px * math.cos(rot) - py * math.sin(rot), cy + px * math.sin(rot) + py * math.cos(rot))


res = [min(math.hypot(px - q[0], py - q[1]) for q in [ell(t) for t in np.linspace(0, 2 * math.pi, 720)]) for px, py in PTS]
# the parameter of the cutting edge (nearest ellipse point to the measured edge point)
ts = np.linspace(0, 2 * math.pi, 1440)
t_edge = float(ts[int(np.argmin([math.hypot(ell(t)[0] - 893, ell(t)[1] - 330) for t in ts]))])
# the front of the ellipse is the lower half on screen: decide the direction from the edge that goes through the front
front_dir = 1 if ell(t_edge + 0.3)[1] > ell(t_edge - 0.3)[1] else -1
SWEEP, EDGE_H = 200.0, 100.0
im = Image.open(src).convert("RGB").resize((1024, 1024))
d = ImageDraw.Draw(im)
outer, inner = [], []
n = 120
for i in range(n + 1):
    u = i / n
    t = t_edge + front_dir * math.radians(SWEEP) * u
    half = EDGE_H / 2 * (1 - u) ** 0.8  # the full edge height at the edge, tapering to the tail
    mx, my = ell(t)
    outer.append((mx, my - half))
    inner.append((mx, my + half))
d.polygon(outer + inner[::-1], outline=(30, 150, 90), fill=None)
d.line(outer, fill=(30, 150, 90), width=4)
d.line(inner, fill=(30, 150, 90), width=3)
full = [ell(t) for t in np.linspace(0, 2 * math.pi, 241)]
d.line(full, fill=(220, 60, 40), width=1)
d.ellipse([cx - 5, cy - 5, cx + 5, cy + 5], outline=(220, 60, 40), width=2)
os.makedirs(out, exist_ok=True)
im.save(os.path.join(out, "q-pattern.png"))
json.dump({"canvas": [1024, 1024], "ellipse": {"cx": cx, "cy": cy, "rx": rx, "ry": ry, "rot_deg": math.degrees(rot)}, "t_edge": t_edge,
           "fit_residual_px": res, "trail_outer": outer[::4], "trail_inner": inner[::4], "ellipse_pts": full[::4]},
          open(os.path.join(out, "q-pattern.json"), "w"), indent=1, default=float)
print(f"ellipse c=({cx:.0f},{cy:.0f}) rx={rx:.0f} ry={ry:.0f} rot={math.degrees(rot):.1f}; fit residual max {max(res):.1f}px mean {sum(res)/len(res):.1f}px")
