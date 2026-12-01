"""Pattern pass 0 for Krillmaw's P icon (owner workflow, docs/ART.md 0a: free parts are Codex's; patterns are Claude's exact
shapes, then Codex refines in passes). Takes Codex's free sketch and lays the exact pattern on it:
  - bilateral: the maw and mandibles become exactly mirror-symmetric (the left half mirrored about x = CX);
  - 3-fold: three IDENTICAL water arms (one tapered band along a log spiral, from its tip at radius R0 into the centre, twisting
    TWIST degrees) at exactly 0 / 120 / 240 degrees, drawn as cyan outlines with their centre lines, over a cleared disc where
    the old arms were;
  - bubbles: 6 identical-size round bubbles, 2 per arm, at the same arm parameters.
Writes <out>.png (the pass-0 image Codex refines) and <out>.json (every number).
Usage: python scripts/art/guides/krillmaw_pattern_p.py <sketch.png> <out_stem> [first_tip_deg=-93] [twist_deg=40]"""
import json
import math
import sys

import numpy as np
from PIL import Image, ImageDraw

src, stem = sys.argv[1], sys.argv[2]
TIP0 = float(sys.argv[3]) if len(sys.argv) > 3 else -93.0
TWIST = float(sys.argv[4]) if len(sys.argv) > 4 else 40.0
W = 1024
CX, CY = 512.0, 512.0
R0, R_IN = 360.0, 18.0
W_TIP, W_IN = 92.0, 10.0  # band width at the tip and at the centre
img = Image.open(src).convert("RGB").resize((W, W))
a = np.asarray(img).copy()
a[:, W // 2:] = a[:, : W // 2][:, ::-1]  # exact mirror about the centre line (CX = 512)
img = Image.fromarray(a)
d = ImageDraw.Draw(img)
CYAN, LINE = (60, 230, 255), (150, 245, 255)


def centre(u):
    """Arm centre line, u = 0 at the tip -> 1 at the centre: radius falls linearly, the angle twists faster near the centre
    (a whirlpool arm)."""
    r = R_IN + (R0 - R_IN) * (1 - u)
    th = math.radians(TWIST) * u ** 1.6
    return r, th


def arm(k):
    base = math.radians(TIP0 + 120 * k)
    left, right, mid = [], [], []
    n = 60
    for i in range(n + 1):
        u = i / n
        r, th = centre(u)
        a0 = base + th
        p = (CX + r * math.cos(a0), CY + r * math.sin(a0))
        r2, th2 = centre(min(1, u + 1e-3))
        q = (CX + r2 * math.cos(base + th2), CY + r2 * math.sin(base + th2))
        tx, ty = q[0] - p[0], q[1] - p[1]
        L = math.hypot(tx, ty) or 1
        nx, ny = -ty / L, tx / L
        w = (W_TIP + (W_IN - W_TIP) * u) / 2
        left.append((p[0] + nx * w, p[1] + ny * w))
        right.append((p[0] - nx * w, p[1] - ny * w))
        mid.append(p)
    return left, right, mid


data = {"centre": [CX, CY], "R0": R0, "R_in": R_IN, "twist_deg": TWIST, "tips_deg": [TIP0 + 120 * k for k in range(3)], "arms": [], "bubbles": []}
for k in range(3):
    left, right, mid = arm(k)
    poly = left + right[::-1]
    d.polygon(poly, fill=(205, 225, 232))
    d.line(poly + [poly[0]], fill=CYAN, width=3)
    d.line(mid, fill=LINE, width=1)
    data["arms"].append({"outline": [list(p) for p in poly[::3]], "centre_line": [list(p) for p in mid[::4]]})
    for u, rb in ((0.32, 14.0), (0.55, 10.0)):  # identical bubbles at the same arm parameters
        r, th = centre(u)
        aa = math.radians(TIP0 + 120 * k) + th + math.radians(16)
        c = (CX + r * math.cos(aa), CY + r * math.sin(aa))
        d.ellipse([c[0] - rb, c[1] - rb, c[0] + rb, c[1] + rb], outline=CYAN, width=2)
        data["bubbles"].append({"at": list(c), "r": rb})
d.line([(CX - 8, CY), (CX + 8, CY)], fill=(255, 255, 255), width=2)
d.line([(CX, CY - 8), (CX, CY + 8)], fill=(255, 255, 255), width=2)
img.save(stem + ".png")
json.dump(data, open(stem + ".json", "w"), indent=1)
print("pattern pass 0:", stem + ".png")
