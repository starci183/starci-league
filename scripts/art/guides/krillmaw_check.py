"""Claude's check in Krillmaw's frame loop (adapted from scripts/art/guide_check.py): overlays the computed frame on a painter's
step and measures how far the drawn edges sit from every computed line of the frame's json.
Every polyline in the json (a list of >= 3 [x, y] points, found anywhere in it) is checked; a line passes when the MEDIAN
distance from its points to the nearest drawn edge is <= TOL px (a painted soft edge or a highlight may miss a few points;
the median is what says whether the shape moved). Writes <step>-overlay.png (the step dimmed, the frame on top: red = on,
magenta = off).
Usage: python scripts/art/guides/krillmaw_check.py <guide.json> <guide.png> <step.png> [tol=10]"""
import json
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

gj, gp, step = sys.argv[1], sys.argv[2], sys.argv[3]
TOL = float(sys.argv[4]) if len(sys.argv) > 4 else 10.0
g = json.load(open(gj))
size = Image.open(gp).size
im = Image.open(step).convert("RGB").resize(size)
edges = np.array(im.convert("L").filter(ImageFilter.GaussianBlur(1)).filter(ImageFilter.FIND_EDGES)) > 18
ys, xs = np.nonzero(edges)
pts = np.stack([xs, ys], 1).astype(np.float32)


def nearest(p, r=40):
    m = (np.abs(pts[:, 0] - p[0]) < r) & (np.abs(pts[:, 1] - p[1]) < r)
    return float(r) if not m.any() else float(np.min(np.hypot(pts[m, 0] - p[0], pts[m, 1] - p[1])))


def is_pt(v):
    return isinstance(v, list) and len(v) == 2 and all(isinstance(x, (int, float)) for x in v)


lines = []


def walk(v, path):
    if isinstance(v, dict):
        for k, x in v.items():
            walk(x, f"{path}.{k}")
    elif isinstance(v, list):
        if len(v) >= 3 and all(is_pt(x) for x in v):
            lines.append((path, v))
        else:
            for i, x in enumerate(v):
                walk(x, f"{path}[{i}]")


walk(g, "")
ov = Image.blend(im, Image.new("RGB", size, (255, 255, 255)), 0.4)
d = ImageDraw.Draw(ov)
ok_n = 0
for name, line in lines:
    inside = [p for p in line if 0 <= p[0] < size[0] and 0 <= p[1] < size[1]]
    if len(inside) < 3:
        continue
    ds = sorted(nearest(p) for p in inside)
    med, worst = ds[len(ds) // 2], ds[-1]
    good = med <= TOL
    ok_n += good
    print(f"{name}: median {med:.1f}px worst {worst:.1f}px {'OK' if good else 'OFF'}")
    d.line([tuple(p) for p in line], fill=(220, 30, 30) if good else (255, 0, 160), width=2)
n = sum(1 for _, l in lines if sum(1 for p in l if 0 <= p[0] < size[0] and 0 <= p[1] < size[1]) >= 3)
out = step[:-4] + "-overlay.png"
ov.save(out)
print(f"{'PASS' if ok_n == n else 'FAIL'} {ok_n}/{n} lines on", out)
