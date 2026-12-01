"""Ravessa R Emerald Lotus: the PATTERN, drawn by Claude with exact maths (owner, 2026-11-30: "R phải vẽ claude để chốt hoa
văn"; "R phải như bông sen nở rộ"). Codex only paints over it, in passes.
A lotus in full bloom, built in 3D and projected: 3 rings of 8 identical pointed petals (outer ring open and low, middle
ring turned half a step and higher, inner ring almost upright around a glowing seed-pod core), seen from 3/4 above so it
reads as a cup. Every petal of a ring is the SAME shape rotated by exactly 45 degrees; the rims are blade-edged (Ravessa's
slash). A spinning aura of 2 rings x 12 identical streaks lies on the ground plane. Everything is fitted inside the square
with a margin so no tip is cut.
Writes <out>/r-pattern.png (value pattern on the flat icon colour), r-pattern-lines.png and r-pattern.json.
Usage: python scripts/art/guides/ravessa_r_pattern.py <out_dir>"""
import json
import math
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = sys.argv[1]
W, MARGIN = 1024, 60
BG = (10, 58, 40)  # Ravessa's flat icon colour
ELEV, DIST, F = math.radians(38), 6.0, 1500.0

CAM = np.array([0.0, -DIST * math.cos(ELEV), DIST * math.sin(ELEV)])
FWD = -CAM / np.linalg.norm(CAM)
RIGHT = np.array([1.0, 0.0, 0.0])
UP = np.cross(RIGHT, FWD)
UP = UP if UP[2] > 0 else -UP


def proj(p):
    v = np.asarray(p) - CAM
    z = v @ FWD
    return (F * (v @ RIGHT) / z, -F * (v @ UP) / z), z


# rings: (count, angular offset, base radius, length, half width, tilt above the ground, colours body / shade)
RINGS = [
    ("outer", 8, 0.0, 0.30, 1.00, 0.30, math.radians(22), (28, 150, 82), (16, 104, 58)),
    ("middle", 8, math.pi / 8, 0.22, 0.86, 0.27, math.radians(48), (40, 182, 100), (24, 128, 72)),
    ("inner", 8, 0.0, 0.14, 0.62, 0.21, math.radians(72), (70, 214, 128), (40, 160, 95)),
]


def petal_outline(base_r, length, half_w, tilt, angle, n=28):
    """One pointed lotus petal: broad in the lower third, pointed tip, slightly cupped; returns (left, right) 3D edges."""
    d = np.array([math.cos(angle), math.sin(angle), 0.0])
    perp = np.array([-math.sin(angle), math.cos(angle), 0.0])
    axis = d * math.cos(tilt) + np.array([0, 0, 1.0]) * math.sin(tilt)
    left, right = [], []
    for i in range(n + 1):
        t = i / n
        w = half_w * (math.sin(math.pi * t) ** 0.85) * (1 - 0.35 * t)  # broad low, pointed tip
        lift = 0.10 * half_w * math.sin(math.pi * t)  # cupping: the rims rise a little toward the viewer side
        c = d * base_r + axis * (length * t)
        left.append(c + perp * w + np.array([0, 0, lift]))
        right.append(c - perp * w + np.array([0, 0, lift]))
    return left, right


polys = []  # (depth, kind, body pts, shade pts, rim pts)
for kind, count, off, base_r, length, half_w, tilt, col, shade in RINGS:
    for k in range(count):
        a = math.pi / 2 + off + k * 2 * math.pi / count
        left, right = petal_outline(base_r, length, half_w, tilt, a)
        mid = [(l + r) / 2 for l, r in zip(left, right)]
        L = [proj(p)[0] for p in left]
        R = [proj(p)[0] for p in right]
        M = [proj(p)[0] for p in mid]
        depth = float(np.mean([proj(p)[1] for p in left + right]))
        polys.append((depth, kind, col, shade, L, R, M, a))
aura = []
for ring_r, width in ((1.22, 10), (1.32, 7)):
    for k in range(12):
        a0 = math.pi / 2 + k * 2 * math.pi / 12
        aura.append((ring_r, width, [proj((ring_r * math.cos(a0 + math.radians(18) * j / 20), ring_r * math.sin(a0 + math.radians(18) * j / 20), 0.0))[0] for j in range(21)]))
core = [proj((0.16 * math.cos(t), 0.16 * math.sin(t), 0.16))[0] for t in np.linspace(0, 2 * math.pi, 48)]

# fit inside the square with a margin
pts = [p for d_, *_ , L, R, M, a in [(x[0], x[1], x[2], x[3], x[4], x[5], x[6], x[7]) for x in polys] for p in L + R] + [p for *_, q in aura for p in q]
xs, ys = [p[0] for p in pts], [p[1] for p in pts]
s = (W - 2 * MARGIN) / max(max(xs) - min(xs), max(ys) - min(ys))
ox, oy = W / 2 - s * (max(xs) + min(xs)) / 2, W / 2 - s * (max(ys) + min(ys)) / 2


def T(q):
    return [(ox + s * x, oy + s * y) for x, y in q]


img = Image.new("RGB", (W, W), BG)
glow = Image.new("RGB", (W, W), (0, 0, 0))
lines = Image.new("RGB", (W, W), (244, 239, 230))
d, g, dl = ImageDraw.Draw(img), ImageDraw.Draw(glow), ImageDraw.Draw(lines)
data = {"bg": BG, "petals": [], "aura": []}
for ring_r, width, q in aura:  # behind everything
    q = T(q)
    for j in range(len(q) - 1):
        t = j / (len(q) - 1)
        d.line([q[j], q[j + 1]], fill=(int(40 + 120 * t), int(150 + 90 * t), int(90 + 60 * t)), width=max(1, int(width * (0.3 + 0.7 * t))))
    dl.line(q, fill=(200, 140, 40), width=2)
    data["aura"].append({"ring": ring_r, "pts": q[::4]})
for depth, kind, col, shade, L, R, M, a in sorted(polys, key=lambda x: -x[0]):  # far to near (painter's order)
    L, R, M = T(L), T(R), T(M)
    d.polygon(L + R[::-1], fill=col)
    d.polygon(M + R[::-1], fill=shade)  # one half in shade: the petal's fold
    d.line(L + R[::-1] + [L[0]], fill=(225, 255, 235), width=3)  # blade-edged rim
    g.polygon(L + R[::-1], fill=(20, 110, 55))
    g.line(L, fill=(160, 255, 200), width=8)
    dl.polygon(L + R[::-1], outline=(30, 140, 90), width=2)
    data["petals"].append({"kind": kind, "angle_deg": math.degrees(a) % 360, "outer": L[::4], "inner": R[::4]})
C = T(core)
d.polygon(C, fill=(235, 255, 225))
g.polygon(C, fill=(200, 255, 220))
cx, cy = float(np.mean([p[0] for p in C])), float(np.mean([p[1] for p in C]))
g.ellipse([cx - 90, cy - 90, cx + 90, cy + 90], fill=(120, 230, 160))
data["centre"] = (cx, cy)
lit = np.asarray(glow.filter(ImageFilter.GaussianBlur(30)), dtype="int16") * 0.5
img = Image.fromarray(np.clip(np.asarray(img, dtype="int16") + lit, 0, 255).astype("uint8"))
os.makedirs(OUT, exist_ok=True)
img.save(os.path.join(OUT, "r-pattern.png"))
lines.save(os.path.join(OUT, "r-pattern-lines.png"))
json.dump(data, open(os.path.join(OUT, "r-pattern.json"), "w"), indent=1)
print("pattern", OUT, "petals", len(polys))
