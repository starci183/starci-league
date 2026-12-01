"""Claude's check for Ravessa's frames (adapted from scripts/art/guide_check.py): reads `contours` from a frame json
(`{name, pts, tol}`), finds the drawn edges of a painted step, and measures, per contour, the mean and the 90th-percentile
distance from each computed point to the nearest drawn edge (the 90th percentile, so a soft glow or a cast shadow on a few
points does not fail a correct contour). Writes <step>-overlay.png: the step dimmed with every contour on top (red = OK,
magenta = OFF). A step passes when every contour's p90 <= its tol.
Usage: python scripts/art/guides/ravessa_check.py <guide.json> <step.png> [edge_threshold=40]"""
import json
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

guide, step = sys.argv[1], sys.argv[2]
THR = float(sys.argv[3]) if len(sys.argv) > 3 else 40.0
g = json.load(open(guide))
src = Image.open(step).convert("RGB")
size = tuple(g.get("size", (1024, 1024)))
im = src.resize(size)
edges = np.array(im.convert("L").filter(ImageFilter.FIND_EDGES)) > THR
ys, xs = np.nonzero(edges)
pts = np.stack([xs, ys], 1).astype(np.float32)


def nearest(p, r=40):
    m = (np.abs(pts[:, 0] - p[0]) < r) & (np.abs(pts[:, 1] - p[1]) < r)
    if not m.any():
        return float(r)
    return float(np.min(np.hypot(pts[m, 0] - p[0], pts[m, 1] - p[1])))


ov = Image.blend(im, Image.new("RGB", im.size, (255, 255, 255)), 0.35)
d = ImageDraw.Draw(ov)
ok = True
for c in g["contours"]:
    cp = [p for p in c["pts"] if 0 <= p[0] < size[0] and 0 <= p[1] < size[1]]
    if not cp:
        continue
    ds = sorted(nearest(p) for p in cp)
    p90 = ds[int(0.9 * (len(ds) - 1))]
    mean = sum(ds) / len(ds)
    good = p90 <= c.get("tol", 8)
    ok &= good
    print(f"{c['name']}: mean {mean:.1f}px p90 {p90:.1f}px worst {ds[-1]:.1f}px tol {c.get('tol', 8)} {'OK' if good else 'OFF'}")
    d.line([tuple(p) for p in cp], fill=(220, 30, 30) if good else (255, 0, 200), width=2)
out = step[:-4] + "-overlay.png"
ov.save(out)
print("PASS" if ok else "FAIL", out)
