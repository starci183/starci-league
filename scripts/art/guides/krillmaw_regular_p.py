"""Exact regularity for Krillmaw's P icon (owner, 2026-11-30: every radial/bilateral piece is exactly regular; Codex paints
ONE unit and code places the exact rotated/mirrored copies). From a painted take it keeps ONE spiral current (arm 0, with its
motes) and ONE mandible (the left), then builds the icon on the flat hero background: arm 0 rotated by exactly 0/120/240
degrees about the maw centre, the maw, the left mandible and its exact mirror about the vertical centre line.
The painted pixels of the water arm are moved as light over the old background (min-filter estimate), so the arm keeps its
glow and transparency on the new flat colour.
Usage: python scripts/art/guides/krillmaw_regular_p.py <guide.json> <take.png> <out.png> [bg_hex=10293A]"""
import json
import math
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

gj, take, out = sys.argv[1], sys.argv[2], sys.argv[3]
BG = sys.argv[4] if len(sys.argv) > 4 else "10293A"
bg = np.array([int(BG[i:i + 2], 16) for i in (0, 2, 4)], np.float32)
g = json.load(open(gj))
C = g["centre"]
W = 1024
img = Image.open(take).convert("RGB").resize((W, W))
a = np.asarray(img, np.float32)
# the old background, without thin bright water: a per-channel min filter, then smoothed
old = np.stack([np.asarray(Image.fromarray(a[..., k].astype(np.uint8)).filter(ImageFilter.MinFilter(31)).filter(ImageFilter.GaussianBlur(20)), np.float32) for k in range(3)], -1)
light = np.clip(a - old, 0, 255)


def mask(draw_fn, feather=4):
    m = Image.new("L", (W, W), 0)
    draw_fn(ImageDraw.Draw(m))
    return np.asarray(m.filter(ImageFilter.GaussianBlur(feather)), np.float32) / 255


# 1 arm 0: a band along its computed spiral plus its motes (outside the maw)
arm = g["spirals"][0]["pts"]
motes = [m for m in g["motes"] if m["spiral"] == 0]
arm_m = mask(lambda d: (d.line([tuple(p) for p in arm], fill=255, width=58),
                        [d.ellipse([m["at"][0] - m["r"] - 14, m["at"][1] - m["r"] - 14, m["at"][0] + m["r"] + 14, m["at"][1] + m["r"] + 14], fill=255) for m in motes]))
rx, ry = g["maw"]["opening"]["rx"], g["maw"]["opening"]["ry"]
maw_m = mask(lambda d: d.ellipse([C[0] - rx - 16, C[1] - ry - 16, C[0] + rx + 16, C[1] + ry + 16], fill=255))
mand = g["maw"]["mandible_left"]
mand_m = mask(lambda d: d.polygon([tuple(p) for p in mand], fill=255), 3)
mand_m = np.asarray(Image.fromarray((mand_m * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(25)), np.float32) / 255
arm_m = arm_m * (1 - maw_m) * (1 - mand_m)

canvas = np.tile(bg, (W, W, 1))
unit = Image.fromarray(np.clip(light * arm_m[..., None], 0, 255).astype(np.uint8))
for k in range(3):  # exact copies at 0 / 120 / 240 degrees about the maw centre (PIL rotates counter-clockwise on screen)
    rot = np.asarray(unit.rotate(k * 120, resample=Image.BICUBIC, center=tuple(C)), np.float32)
    canvas = canvas + rot
# the maw (painted, opaque), then the left mandible and its exact mirror
canvas = canvas * (1 - maw_m[..., None]) + a * maw_m[..., None]
mand_rgba = a * mand_m[..., None]
mirror = lambda x: x[:, ::-1] if abs(C[0] - W / 2) < 1 else np.roll(x[:, ::-1], int(round(2 * C[0] - (W - 1))), axis=1)  # noqa: E731
for col, m in ((a, mand_m), (mirror(a), mirror(mand_m))):
    canvas = canvas * (1 - m[..., None]) + col * m[..., None]
Image.fromarray(np.clip(canvas, 0, 255).astype(np.uint8)).save(out)

# measure: the 3 arms must match each other after rotation (mean abs difference of their light, 0..255)
res = np.asarray(Image.open(out).convert("L"), np.float32)
outer = 1 - maw_m - np.clip(mand_m + mirror(mand_m), 0, 1)
r0 = res * outer
diffs = []
for k in (1, 2):
    rk = np.asarray(Image.fromarray(r0.astype(np.uint8)).rotate(-k * 120, resample=Image.BICUBIC, center=tuple(C)), np.float32)
    band = arm_m > 0.5
    diffs.append(float(np.abs(rk[band] - r0[band]).mean()))
mirr = float(np.abs(res * mand_m - mirror(res) * mand_m)[mand_m > 0.5].mean())
print(f"arm rotation mismatch (mean |diff|, 0-255): 120deg {diffs[0]:.2f}, 240deg {diffs[1]:.2f}; mandible mirror mismatch {mirr:.2f}")
print("wrote", out)
