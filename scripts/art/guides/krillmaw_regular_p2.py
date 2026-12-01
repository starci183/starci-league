"""Exact regularity for Krillmaw's P finish (the maw design of icons/p-loop, owner: symmetric parts by code, 3 identical spiral
currents). From a painted finish take (any size) and the pattern json (p-pass0.json):
  1. bilateral: the maw/mandibles/eyes outside the arm bands become the exact mirror of the left half (x = centre x);
  2. 3-fold: arm 0 (its band from the json outline, dilated GLOW px for its glow, feathered) is copied rotated onto arms 1 and 2
     about the centre (the sign is chosen by matching the json outlines), so the three currents are pixel-identical;
  3. the flat background snapped to #10293A outside the subject.
Measures: arm rotation mismatch and maw mirror mismatch (mean |diff| 0-255). Usage: krillmaw_regular_p2.py <json> <take> <out> [glow=16]"""
import json
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

gj, take, out = sys.argv[1], sys.argv[2], sys.argv[3]
GLOW = int(sys.argv[4]) if len(sys.argv) > 4 else 16
W = 1024
g = json.load(open(gj))
C = tuple(g["centre"])
a = np.asarray(Image.open(take).convert("RGB").resize((W, W), Image.LANCZOS), np.float32)


def poly_mask(pts, grow, feather):
    m = Image.new("L", (W, W), 0)
    ImageDraw.Draw(m).polygon([tuple(p) for p in pts], fill=255)
    if grow:
        m = m.filter(ImageFilter.MaxFilter(2 * grow + 1))
    return m.filter(ImageFilter.GaussianBlur(feather))


arms = [poly_mask(arm["outline"], GLOW, 5) for arm in g["arms"]]
hard = [np.asarray(poly_mask(arm["outline"], 0, 0), np.float32) / 255 > 0.5 for arm in g["arms"]]
# rotation sign: rotate arm 0's outline mask and keep the sign that lands on arm 1
def iou(x, y):
    return (x & y).sum() / max(1, (x | y).sum())
m0 = Image.fromarray((hard[0] * 255).astype(np.uint8))
sign = max((1, -1), key=lambda s: iou(np.asarray(m0.rotate(s * 120, center=C)) > 127, hard[1]))
print("rotation sign", sign, "outline IoU after rotation:",
      [round(iou(np.asarray(m0.rotate(sign * 120 * k, center=C)) > 127, hard[k]), 3) for k in (1, 2)])
band_any = np.clip(sum(np.asarray(m, np.float32) / 255 for m in arms), 0, 1)
# 1 bilateral maw: right half := mirror of left half wherever neither side is under an arm band
cx = int(round(C[0]))
mir = np.roll(a[:, ::-1], 2 * cx - (W - 1), axis=1)
bmir = np.roll(band_any[:, ::-1], 2 * cx - (W - 1), axis=1)
xs = np.arange(W)[None, :]
use = (xs > cx) & (band_any < 0.02) & (bmir < 0.02)
use_f = np.asarray(Image.fromarray((use * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2)), np.float32) / 255
use_f = np.where(xs > cx - 2, use_f, 0)
canvas = a * (1 - use_f[..., None]) + mir * use_f[..., None]
maw_mirror_before = float(np.abs(a - mir)[use].mean())
# 2 three identical arms: arm 0's pixels (with what is behind it) rotated onto arms 1 and 2
unit = Image.fromarray(np.clip(canvas, 0, 255).astype(np.uint8))
m0f = arms[0]
for k in (1, 2):
    rot = np.asarray(unit.rotate(sign * 120 * k, resample=Image.BICUBIC, center=C), np.float32)
    rm = np.asarray(m0f.rotate(sign * 120 * k, resample=Image.BICUBIC, center=C), np.float32)[..., None] / 255
    canvas = canvas * (1 - rm) + rot * rm
# 3 flat background
bg = np.array([0x10, 0x29, 0x3A], np.float32)
d = np.abs(canvas - bg).max(-1)
canvas[d < 16] = bg
res = np.clip(canvas, 0, 255).astype(np.uint8)
Image.fromarray(res).save(out)
# measure
R = Image.fromarray(res)
r = res.astype(np.float32)
for k in (1, 2):
    rk = np.asarray(R.rotate(sign * 120 * k, resample=Image.BICUBIC, center=C), np.float32)
    print(f"arm 0 vs arm {k} after rotation, mean|diff| {np.abs(rk - r)[hard[k]].mean():.2f}")
mr = np.roll(r[:, ::-1], 2 * cx - (W - 1), axis=1)
print(f"maw mirror mismatch outside arm bands: before {maw_mirror_before:.2f} -> after {np.abs(r - mr)[use].mean():.2f}")
print("wrote", out)
