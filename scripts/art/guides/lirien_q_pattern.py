"""Lirien Q Shard Bolt: the PATTERN, drawn by Claude with exact maths (owner, 2026-11-30: "bắn ra 3 tia tam giác 3 góc,
1 vuông góc 2 cạnh và 1 đi chéo"). From the lower-left corner three IDENTICAL ivory crystal shards fly out: one along the
bottom edge (0 deg), one up the left edge (90 deg, perpendicular to it) and one on the 45-degree diagonal between them,
like the two legs and the bisector of a right angle. Each shard is the same faceted bipyramid (one shape, rotated), with a
straight light trail behind it and a burst at the origin. Everything fills the square with a margin (no tip cut).
Writes <out>/q-pattern.png (value pattern on the flat icon colour) and q-pattern.json.
Usage: python scripts/art/guides/lirien_q_pattern.py <out_dir>"""
import json
import math
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = sys.argv[1]
W = 1024
BG = (43, 37, 64)  # Lirien's flat icon colour #2B2540
O = np.array([112.0, 912.0])  # the corner the shards leave from (screen px, y down)
TIP = 830.0  # distance from the origin to every tip
LEN, HALF = 380.0, 84.0  # shard length and half width (identical for all three)
IVORY, IVORY_SHADE, IVORY_DEEP, EDGE = (252, 244, 228), (222, 208, 190), (180, 164, 160), (255, 252, 240)


def rot(v, a):
    c, s = math.cos(a), math.sin(a)
    return np.array([c * v[0] - s * v[1], s * v[0] + c * v[1]])


def shard(angle):
    """One faceted bipyramid shard pointing along `angle` (screen, 0 = right, positive = up), tip at TIP from O.
    Returns the outline and its facet polygons; the same local shape is rotated for every shard."""
    a = -angle  # screen y grows downward
    tip = np.array([TIP, 0.0])
    tail = np.array([TIP - LEN, 0.0])
    belt = TIP - LEN * 0.62
    up, dn = np.array([belt, -HALF]), np.array([belt, HALF])
    mid_up, mid_dn = np.array([belt + 18, -HALF * 0.35]), np.array([belt - 14, HALF * 0.3])
    P = lambda p: O + rot(p, a)
    facets = [
        ([tip, up, mid_up], IVORY),            # lit upper-front facet (light from the upper-left)
        ([tip, mid_up, mid_dn], EDGE),         # the bright ridge plane
        ([tip, mid_dn, dn], IVORY_SHADE),
        ([tail, up, mid_up, mid_dn], IVORY_SHADE),
        ([tail, mid_dn, dn], IVORY_DEEP),
    ]
    outline = [P(tip), P(up), P(tail), P(dn)]
    return outline, [([P(p) for p in poly], col) for poly, col in facets], P(tail)


img = Image.new("RGB", (W, W), BG)
glow = Image.new("RGB", (W, W), (0, 0, 0))
d, g = ImageDraw.Draw(img), ImageDraw.Draw(glow)
data = {"bg": BG, "origin": O.tolist(), "petals": []}
for k, ang in enumerate((0.0, math.pi / 4, math.pi / 2)):
    outline, facets, tail = shard(ang)
    # straight light trail from the origin to the shard's tail, widening toward the shard
    dvec = (tail - O) / np.linalg.norm(tail - O)
    n = np.array([-dvec[1], dvec[0]])
    trail = [O + n * 4, tail + n * 26, tail - n * 26, O - n * 4]
    g.polygon([tuple(p) for p in trail], fill=(170, 150, 200))
    d.polygon([tuple(p) for p in trail], fill=(118, 104, 150))
    d.line([tuple(O), tuple(tail)], fill=(250, 240, 230), width=5)
    for poly, col in facets:
        d.polygon([tuple(p) for p in poly], fill=col)
    d.line([tuple(p) for p in outline + [outline[0]]], fill=(255, 255, 250), width=3)
    g.polygon([tuple(p) for p in outline], fill=(230, 215, 200))
    data["petals"].append({"kind": "shard", "angle_deg": math.degrees(ang), "outer": [p.tolist() for p in outline], "inner": [O.tolist(), tail.tolist()]})
# burst at the origin (the sceptre's discharge)
g.ellipse([O[0] - 110, O[1] - 110, O[0] + 110, O[1] + 110], fill=(255, 235, 210))
d.ellipse([O[0] - 26, O[1] - 26, O[0] + 26, O[1] + 26], fill=(255, 252, 244))
lit = np.asarray(glow.filter(ImageFilter.GaussianBlur(26)), dtype="int16") * 0.55
img = Image.fromarray(np.clip(np.asarray(img, dtype="int16") + lit, 0, 255).astype("uint8"))
data["centre"] = O.tolist()
os.makedirs(OUT, exist_ok=True)
img.save(os.path.join(OUT, "q-pattern.png"))
json.dump(data, open(os.path.join(OUT, "q-pattern.json"), "w"), indent=1)
print("pattern", OUT)
