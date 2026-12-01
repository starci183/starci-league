"""Exact regularity for Krillmaw's P finish, v3 (owner: symmetric parts by code; 3 identical spiral currents).
v2 copied the json band and cut the painted curls; v3 takes the PAINTED arm 0 itself:
  1. regions: each arm k owns the pixels within REACH px of its json outline (nearest arm wins);
  2. bilateral: outside every arm region the maw/mandibles/eyes become the exact mirror of the left half;
  3. unit = arm-coloured pixels (cyan/white water, krill, bubbles on it) in region 0, soft alpha; the arm-coloured pixels of
     arms 1 and 2 are erased (diffusion fill from the surrounding maw) and the unit is pasted rotated by exactly 120/240 deg;
  4. near-flat background snapped to #10293A. Measures rotation and mirror mismatch.
Usage: krillmaw_regular_p3.py <p-pass0.json> <take.png> <out.png> [reach=45]"""
import json
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

gj, take, out = sys.argv[1], sys.argv[2], sys.argv[3]
REACH = int(sys.argv[4]) if len(sys.argv) > 4 else 45
W = 1024
g = json.load(open(gj))
C = tuple(g["centre"])
a = np.asarray(Image.open(take).convert("RGB").resize((W, W), Image.LANCZOS), np.float32)
L = lambda m: Image.fromarray((np.clip(m, 0, 1) * 255).astype(np.uint8))  # noqa: E731
F = lambda im: np.asarray(im, np.float32) / 255  # noqa: E731


def outline(k):
    m = Image.new("L", (W, W), 0)
    ImageDraw.Draw(m).polygon([tuple(p) for p in g["arms"][k]["outline"]], fill=255)
    return m


# 1 regions by growing each outline ring by ring (nearest wins)
own = np.full((W, W), -1, np.int8)
cur = [F(outline(k)) > 0.5 for k in range(3)]
for k in range(3):
    own[cur[k] & (own < 0)] = k
for _ in range(REACH // 3):
    cur = [F(L(c).filter(ImageFilter.MaxFilter(7))) > 0.5 for c in cur]
    for k in range(3):
        own[cur[k] & (own < 0)] = k
region = [own == k for k in range(3)]
anyreg = own >= 0
# 2 bilateral outside the arm regions
cx = int(round(C[0]))
sh = 2 * cx - (W - 1)
mir = np.roll(a[:, ::-1], sh, axis=1)
rmir = np.roll(anyreg[:, ::-1], sh, axis=1)
xs = np.arange(W)[None, :]
use = (xs > cx) & ~anyreg & ~rmir
use_f = np.where(xs >= cx - 1, F(L(use).filter(ImageFilter.GaussianBlur(1.5))), 0)
canvas = a * (1 - use_f[..., None]) + mir * use_f[..., None]
mirror_before = float(np.abs(a - mir).mean(-1)[use].mean())
# 3 arm-coloured pixels: water (blue > red clearly) or near-white highlights inside a region
r, gg, b = canvas[..., 0], canvas[..., 1], canvas[..., 2]
water = np.clip((b - r - 25) / 70, 0, 1) * np.clip((gg - r) / 50, 0, 1)
white = np.clip((np.minimum(np.minimum(r, gg), b) - 170) / 50, 0, 1) * (b >= r - 10)
# white counts only on/next to water (the krill and foam on an arm), never the teeth or mandible highlights
white *= F(L(water > 0.35).filter(ImageFilter.MaxFilter(9)))
armc = np.maximum(water, white)
armc = F(L(armc).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(1.2)))
unit_a = armc * region[0]
# erase arms 1 and 2: diffusion fill of their pixels from the surroundings
hole = (armc > 0.05) & (region[1] | region[2])
hole = F(L(hole).filter(ImageFilter.MaxFilter(5))) > 0.5
fill = canvas.copy()
known = ~hole
fill[hole] = 0
acc_w = known.astype(np.float32)
for rad in (2, 4, 8, 16, 32, 48):
    num = np.stack([F(L(fill[..., c] / 255 * acc_w).filter(ImageFilter.BoxBlur(rad))) * 255 for c in range(3)], -1)
    den = F(L(acc_w).filter(ImageFilter.BoxBlur(rad)))[..., None]
    est = num / np.maximum(den, 1e-3)
    newly = hole & (acc_w < 0.5) & (den[..., 0] > 0.02)
    fill[newly] = est[newly]
    acc_w = np.where(newly, 1.0, acc_w)
canvas = np.where(hole[..., None], fill, canvas)
# paste the unit at 120 and 240 degrees (sign chosen by matching the json outlines)
m0 = outline(0)
iou = lambda x, y: (x & y).sum() / max(1, (x | y).sum())  # noqa: E731
sign = max((1, -1), key=lambda s: iou(F(m0.rotate(s * 120, center=C)) > 0.5, F(outline(1)) > 0.5))
src = Image.fromarray(np.clip(a * 0 + canvas, 0, 255).astype(np.uint8))
ua = L(unit_a)
for k in (1, 2):
    ang = sign * 120 * k
    rot = np.asarray(src.rotate(ang, resample=Image.BICUBIC, center=C), np.float32)
    ra = F(ua.rotate(ang, resample=Image.BICUBIC, center=C))[..., None]
    canvas = canvas * (1 - ra) + rot * ra
# 4 flat background
bg = np.array([0x10, 0x29, 0x3A], np.float32)
canvas[np.abs(canvas - bg).max(-1) < 16] = bg
res = np.clip(canvas, 0, 255).astype(np.uint8)
Image.fromarray(res).save(out)
# the erased old-arm pixels the pasted copies do not cover: the patches a Codex texture pass may repaint (saved as <out>-patch.png)
cover = np.zeros((W, W), np.float32)
for k in (1, 2):
    cover = np.maximum(cover, F(ua.rotate(sign * 120 * k, resample=Image.BICUBIC, center=C)))
patch = hole & (cover < 0.5)
L(F(L(patch).filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(3)))).save(out[:-4] + "-patch.png")
print("uncovered patch px", int(patch.sum()))
R = Image.fromarray(res)
rr = res.astype(np.float32)
sel = unit_a > 0.5
for k in (1, 2):
    back = np.asarray(R.rotate(-sign * 120 * k, resample=Image.BICUBIC, center=C), np.float32)
    print(f"arm {k} rotated back onto arm 0: mean|diff| {np.abs(back - rr)[sel].mean():.2f} (0-255, bicubic resampling only)")
mr = np.roll(rr[:, ::-1], sh, axis=1)
print(f"maw mirror mismatch outside arm regions: {mirror_before:.2f} -> {np.abs(rr - mr).mean(-1)[use].mean():.2f}; "
      f"erased old-arm px {int(hole.sum())}")
print("wrote", out)
