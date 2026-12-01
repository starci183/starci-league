"""Exact regularity inside Krillmaw's freely composed P icon (owner, 2026-11-30: Codex composes freely; code corrects only the
symmetric parts afterwards and measures them).
P = a maw between two mirrored mandibles (bilateral symmetry) drinking a vortex of three identical water arms (3-fold).
  1 the water (aqua, bright) is separated from the maw by colour;
  2 the maw + mandibles layer becomes exactly mirror-symmetric about the vertical line through the vortex centre (the left
    half, water filled from its non-water surroundings, mirrored);
  3 the water layer becomes exactly 3-fold: ONE 120-degree sector of it (centred on `--sector` degrees) is placed at
    0 / 120 / 240 degrees with 10-degree cross-fades whose weights sum to 1;
  4 the flat background colour is kept outside the subject.
Prints the measured asymmetry before and after. Usage:
python scripts/art/guides/krillmaw_regular_icon_p.py <take.png> <out.png> [sector_deg=210] [bg_hex=10293A]"""
import math
import sys

import numpy as np
from PIL import Image, ImageFilter

take, out = sys.argv[1], sys.argv[2]
SECTOR = float(sys.argv[3]) if len(sys.argv) > 3 else 210.0
HEX = sys.argv[4] if len(sys.argv) > 4 else "10293A"
W = 1024
a = np.asarray(Image.open(take).convert("RGB").resize((W, W)), np.float32)
r, g, b = a[..., 0], a[..., 1], a[..., 2]
lum = 0.3 * r + 0.59 * g + 0.11 * b
# 1 vortex centre: centroid of the hottest pixels near the middle
yy, xx = np.mgrid[0:W, 0:W]
hot = (lum > np.percentile(lum[256:768, 256:768], 99.5)) & (abs(xx - W / 2) < 260) & (abs(yy - W / 2) < 260)
cx, cy = float(xx[hot].mean()), float(yy[hot].mean())
water = np.clip(((b - r) - 10) / 50, 0, 1)
water = np.maximum(water, np.clip((lum - 200) / 40, 0, 1) * (np.hypot(xx - cx, yy - cy) < 200))
water = np.asarray(Image.fromarray((water * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2)), np.float32) / 255


def fill(img, hole, iters=40):
    """Fill hole pixels from their non-hole neighbourhood (repeated normalised blur)."""
    known = 1 - hole
    acc = img * known[..., None]
    k = known.copy()
    for i in range(iters):
        rad = 2 + i
        bl = lambda x: np.asarray(Image.fromarray(np.clip(x, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(rad)), np.float32)  # noqa: E731
        num = np.stack([bl(acc[..., c]) for c in range(3)], -1)
        den = bl(k * 255) / 255
        est = num / np.maximum(den[..., None], 1e-3)
        upd = (k < 0.99) & (den > 0.05)
        acc[upd] = est[upd] * 1.0
        k = np.where(upd, 1.0, k)
    return acc


hole = (water > 0.15).astype(np.float32)
base = fill(a, hole)
# 2 exact mirror about x = cx: the left half is kept, the right half is its mirror
shift = int(round(2 * cx - (W - 1)))
mir = np.roll(base[:, ::-1], shift, axis=1)
sym = np.where((xx < cx)[..., None], base, mir)
seam = np.clip(1 - abs(xx - cx) / 3, 0, 1)[..., None]
sym = sym * (1 - seam) + (0.5 * (base + mir)) * seam
# 3 the water: one sector placed 3 times
ang = (np.degrees(np.arctan2(yy - cy, xx - cx)) + 360) % 360


def weight(th, centre):
    d = abs(((th - centre + 180) % 360) - 180)
    return np.clip((70 - d) / 20, 0, 1)


premul = a * water[..., None]
wsec = weight(ang, SECTOR)
P = np.zeros_like(a)
A = np.zeros((W, W), np.float32)
for k in range(3):
    rot = -k * 120  # PIL rotates counter-clockwise on screen
    Pi = np.stack([np.asarray(Image.fromarray(np.clip(premul[..., c] * wsec, 0, 255).astype(np.uint8)).rotate(rot, Image.BICUBIC, center=(cx, cy)), np.float32) for c in range(3)], -1)
    Ai = np.asarray(Image.fromarray((water * wsec * 255).astype(np.uint8)).rotate(rot, Image.BICUBIC, center=(cx, cy)), np.float32) / 255
    P += Pi
    A += Ai
A = np.clip(A, 0, 1)
res = sym * (1 - A[..., None]) + P
Image.fromarray(np.clip(res, 0, 255).astype(np.uint8)).save(out)


def asym(img):
    L = 0.3 * img[..., 0] + 0.59 * img[..., 1] + 0.11 * img[..., 2]
    m = np.roll(L[:, ::-1], shift, axis=1)
    keep = (1 - A) > 0.9
    bil = float(abs(L - m)[keep].mean())
    rots = [np.asarray(Image.fromarray(np.clip(L * A, 0, 255).astype(np.uint8)).rotate(k * 120, Image.BICUBIC, center=(cx, cy)), np.float32) for k in (1, 2)]
    tri = float(np.mean([abs(rr - L * A)[A > 0.5].mean() for rr in rots]))
    return bil, tri


b0, t0 = asym(a)
b1, t1 = asym(res)
print(f"vortex centre ({cx:.0f}, {cy:.0f}); mirror mismatch {b0:.1f} -> {b1:.1f}; 3-fold water mismatch {t0:.1f} -> {t1:.1f} (mean |diff| 0-255)")
print("wrote", out)
