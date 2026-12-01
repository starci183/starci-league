"""Claude's overlay check for Lirien's frames (adapted from scripts/art/guide_check.py): the frame json carries
json["check"] = {part: [[x, y], ...]} (computed contours); for every part, the mean and worst distance from its frame
points to the nearest drawn edge of the painter's step. Writes <step>-overlay.png (the step dimmed, the frame contours on top:
red = within tolerance, magenta = off). A part passes when 85% of its points are within TOL px (a painted contour may
soften a few points of a facet edge; the bulk of the outline must sit on the computed line).
Usage: python scripts/art/guides/lirien_check.py <guide.json> <step.png> [tol=12]"""
import json
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

guide, step = sys.argv[1], sys.argv[2]
TOL = float(sys.argv[3]) if len(sys.argv) > 3 else 12.0
g = json.load(open(guide))
src = Image.open(step).convert("RGB")
# the frame's own canvas size (the json points are in it)
size = tuple(g.get("canvas", (1024, 1024)))
im = src.resize(size)
grey = im.convert("L").filter(ImageFilter.GaussianBlur(1.2))
edges = np.array(grey.filter(ImageFilter.FIND_EDGES)) > 14
ys, xs = np.nonzero(edges)
pts = np.stack([xs, ys], 1).astype(np.float32)


def nearest(p, r=60):
    m = (np.abs(pts[:, 0] - p[0]) < r) & (np.abs(pts[:, 1] - p[1]) < r)
    if not m.any():
        return float(r)
    return float(np.min(np.hypot(pts[m, 0] - p[0], pts[m, 1] - p[1])))


ov = Image.blend(im, Image.new("RGB", im.size, (255, 255, 255)), 0.35)
d = ImageDraw.Draw(ov)
ok = True
for name, line in g["check"].items():
    ds = [nearest(p) for p in line]
    inside = sum(1 for x in ds if x <= TOL) / max(1, len(ds))
    good = inside >= 0.85
    ok &= good
    print(f"{name}: mean {sum(ds) / len(ds):.1f}px p85 {sorted(ds)[int(0.85 * (len(ds) - 1))]:.1f}px within {inside * 100:.0f}% {'OK' if good else 'OFF'}")
    d.line([tuple(p) for p in line], fill=(220, 30, 30) if good else (255, 0, 160), width=2)
out = step[:-4] + "-overlay.png"
ov.save(out)
print("PASS" if ok else "FAIL", out)
