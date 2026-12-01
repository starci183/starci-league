"""Claude's check for Mirri's frames (adapts scripts/art/guide_check.py to any mirri_*.py guide json).

Every polyline in the json (a list of >= 3 [x, y] points under any key) is a computed contour. For each one, the mean and
worst pixel distance from its points to the nearest drawn edge of the step is measured; the frame is drawn in red (OK) or
magenta (OFF) over the dimmed step. Writes <step>-overlay.png. A polyline passes when its MEAN distance <= TOL (the worst
point is reported too: an ornate edge or a soft glow can lose a point or two without the shape being off).
Usage: python scripts/art/guides/mirri_check.py <guide.json> <step.png> [tol=8] [keys=comma,separated]"""
import json
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

guide, step = sys.argv[1], sys.argv[2]
TOL = float(sys.argv[3]) if len(sys.argv) > 3 else 8.0
ONLY = set(sys.argv[4].split(",")) if len(sys.argv) > 4 else None
g = json.load(open(guide))
size = tuple(g.get("canvas", [1024, 1024])) if isinstance(g.get("canvas"), list) else (1024, 1024)
im = Image.open(step).convert("RGB").resize(size)
edges = np.array(im.convert("L").filter(ImageFilter.GaussianBlur(1)).filter(ImageFilter.FIND_EDGES)) > 14
ys, xs = np.nonzero(edges)
pts = np.stack([xs, ys], 1).astype(np.float32)


def nearest(p, r=40):
    m = (np.abs(pts[:, 0] - p[0]) < r) & (np.abs(pts[:, 1] - p[1]) < r)
    if not m.any():
        return float(r)
    return float(np.min(np.hypot(pts[m, 0] - p[0], pts[m, 1] - p[1])))


def is_pt(v):
    return isinstance(v, list) and len(v) == 2 and all(isinstance(x, (int, float)) for x in v)


def polylines(node, path=""):
    if isinstance(node, dict):
        for k, v in node.items():
            yield from polylines(v, f"{path}.{k}" if path else k)
    elif isinstance(node, list):
        if len(node) >= 3 and all(is_pt(v) for v in node):
            yield path, node
        else:
            for i, v in enumerate(node):
                yield from polylines(v, f"{path}[{i}]")


ov = Image.blend(im, Image.new("RGB", im.size, (255, 255, 255)), 0.35)
d = ImageDraw.Draw(ov)
ok = True
for name, line in polylines(g):
    leaf = name.split(".")[-1].split("[")[0]
    if ONLY and leaf not in ONLY:
        continue
    ds = [nearest(p) for p in line]
    mean, worst = sum(ds) / len(ds), max(ds)
    good = mean <= TOL
    ok &= good
    print(f"{name}: mean {mean:.1f}px worst {worst:.1f}px {'OK' if good else 'OFF'}")
    d.line([tuple(p) for p in line], fill=(220, 30, 30) if good else (255, 0, 160), width=2)
out = step[:-4] + "-overlay.png"
ov.save(out)
print("PASS" if ok else "FAIL", out)
