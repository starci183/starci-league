"""Claude's check in the frame loop (owner, 2026-11-30): overlays the computed frame on a painter's step and measures how far
the drawing's lines sit from every computed contour point.
Writes <step>-overlay.png (the step, dimmed, with the frame in red on top) and prints, per petal, the mean and worst pixel
distance from each frame point to the nearest drawn edge. A step passes when every petal's worst distance <= TOL px.
Usage: python scripts/art/guide_check.py <guide.json> <step.png> [tol=8]"""
import json
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

guide, step = sys.argv[1], sys.argv[2]
TOL = float(sys.argv[3]) if len(sys.argv) > 3 else 8.0
g = json.load(open(guide))
im = Image.open(step).convert("RGB").resize((1024, 1024))
# drawn edges: strong local contrast in the grey image
edges = np.array(im.convert("L").filter(ImageFilter.FIND_EDGES)) > 40
ys, xs = np.nonzero(edges)
pts = np.stack([xs, ys], 1).astype(np.float32)


def nearest(p, r=40):
    """Distance from frame point p to the nearest drawn edge pixel (searching a window of r px)."""
    m = (np.abs(pts[:, 0] - p[0]) < r) & (np.abs(pts[:, 1] - p[1]) < r)
    if not m.any():
        return float(r)
    return float(np.min(np.hypot(pts[m, 0] - p[0], pts[m, 1] - p[1])))


ov = Image.blend(im, Image.new("RGB", im.size, (255, 255, 255)), 0.35)
d = ImageDraw.Draw(ov)
ok = True
for i, pe in enumerate(g["petals"]):
    ds = [nearest(p) for p in pe["outer"] + pe["inner"]]
    worst, mean = max(ds), sum(ds) / len(ds)
    good = worst <= TOL
    ok &= good
    print(f"petal {i} {pe.get('kind', pe.get('ring',''))} {pe.get('angle_deg', 0):.0f}: mean {mean:.1f}px worst {worst:.1f}px {'OK' if good else 'OFF'}")
    for line in (pe["outer"], pe["inner"]):
        d.line([tuple(p) for p in line], fill=(220, 30, 30) if good else (255, 0, 160), width=2)
c = g["centre"]
d.ellipse([c[0] - 5, c[1] - 5, c[0] + 5, c[1] + 5], outline=(220, 30, 30), width=2)
out = step[:-4] + "-overlay.png"
ov.save(out)
print("PASS" if ok else "FAIL", out)
