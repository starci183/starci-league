"""Composes Ravessa's R Emerald Lotus icon from ONE painted petal unit (owner, 2026-11-30: radial pieces exactly regular).
Reads the 3D frame numbers of ravessa_r.py (<loop>/r-guide.json: camera elevation, distance, focal, centre, lift) and the
unit painting (<unit.png>, painted on black by Codex on r-unit-guide.png: root left at (62, 330), tip right at (962, 330)).
Every unit pixel (s along the chord, y across it) is placed on the lotus plane for each of the 3 outer petals (radius 1,
spokes at exactly 120 degrees) and the 3 inner ones (radius 0.55, turned 60 degrees), lifted by the same cupping
z = LIFT * r^1.6, projected by the same camera and splatted additively (it is light) over the flat icon colour, inner petals
dimmer. A soft isotropic bloom of the petal light and the heart glow (glow.png, exactly regular) finish it.
Usage: python scripts/art/guides/ravessa_r_compose.py <r-guide.json> <unit.png> <glow.png> <out.png> [bg_hex=0A3A28]"""
import json
import math
import sys

import numpy as np
from PIL import Image, ImageFilter

guide, unit_p, glow_p, out = sys.argv[1:5]
BG = sys.argv[5] if len(sys.argv) > 5 else "0A3A28"
g = json.load(open(guide))
cam = g["camera"]
W = 1024
ELEV, DIST = math.radians(cam["elev_deg"]), cam["dist"]
Fp, (CX, CY), LIFT = cam["focal_px"], cam["centre_px"], cam["lift"]
EYE = np.array([0.0, -DIST * math.cos(ELEV), DIST * math.sin(ELEV)])
FWD = -EYE / np.linalg.norm(EYE)
RIGHT = np.cross(FWD, [0, 0, 1.0])
RIGHT /= np.linalg.norm(RIGHT)
UPV = np.cross(RIGHT, FWD)
X0, X1, BASE = 62, 962, 330
L = X1 - X0

unit = np.asarray(Image.open(unit_p).convert("RGB").resize((1024, 512)), np.float32)
# sample the unit densely: every pixel of the band that holds the petal, 2x supersampled
ys, xs = np.mgrid[0:512:0.5, X0:X1:0.5]
col = unit[ys.astype(int), xs.astype(int)]
keep = col.max(axis=2) > 6
xs, ys, col = xs[keep], ys[keep], col[keep]
s = (xs - X0) / L  # 0 root .. 1 tip
yoff = (BASE - ys) / L  # across the chord, in chord lengths, + = the petal's left (outer arc side)

acc = np.zeros((W, W, 3), np.float32)


def splat(radius, angle, gain):
    t = np.array([radius * math.cos(angle), radius * math.sin(angle)])
    n = np.array([-t[1], t[0]])  # left normal, length = chord
    px = s * t[0] + yoff * n[0]
    py = s * t[1] + yoff * n[1]
    pz = LIFT * np.hypot(px, py) ** 1.6
    P = np.stack([px, py, pz], 1) - EYE
    z = P @ FWD
    u = CX + Fp * (P @ RIGHT) / z
    v = CY - Fp * (P @ UPV) / z
    iu, iv = np.round(u).astype(int), np.round(v).astype(int)
    m = (iu >= 0) & (iu < W) & (iv >= 0) & (iv < W)
    layer = np.zeros((W, W, 3), np.float32)
    cnt = np.zeros((W, W), np.float32)
    np.add.at(layer, (iv[m], iu[m]), col[m])
    np.add.at(cnt, (iv[m], iu[m]), 1)
    layer = layer / np.maximum(cnt, 1)[..., None]
    # close any 1 px holes of the forward splat
    filled = np.asarray(Image.fromarray(np.clip(layer, 0, 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(3)), np.float32)
    layer = np.where(cnt[..., None] > 0, layer, filled * 0.98)
    return layer * gain


base = math.radians(100)
for i in range(3):  # outer petals first, inner on top (additive, order does not change the sum)
    acc += splat(1.0, base + i * 2 * math.pi / 3, 1.0)
for i in range(3):
    acc += splat(0.55, base + math.pi / 3 + i * 2 * math.pi / 3, 0.8)
bloom = np.asarray(Image.fromarray(np.clip(acc, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(18)), np.float32)
glow = Image.open(glow_p).convert("RGBA").resize((260, 260))
gl = np.zeros((W, W, 3), np.float32)
ga = np.asarray(glow, np.float32)
cx, cy = int(round(CX)), int(round(CY))
gl[cy - 130:cy + 130, cx - 130:cx + 130] = ga[..., :3] * ga[..., 3:4] / 255
bg = np.array([int(BG[i:i + 2], 16) for i in (0, 2, 4)], np.float32)
img = bg + acc + 0.55 * bloom + 0.9 * gl
Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).save(out)
print("lotus", out)
