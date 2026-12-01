"""Exact regularity for Krillmaw's E fan (owner: repeated parts identical, equal angles). From a painted take (flat #10293A
background): the middle rod (its painted pixels in a wedge around its axis, beyond R0 px from the split point S) is the unit; the
upper and lower rods are erased to the flat background and replaced by the unit rotated by exactly +STEP and -STEP degrees about
S. The middle rod's axis is measured (PCA of its water pixels); STEP defaults to the mean of the painted gaps.
Usage: krillmaw_regular_e.py <take.png> <out.png> <Sx> <Sy> <mid_deg_guess> [step_deg] [r0=70]"""
import math
import sys

import numpy as np
from PIL import Image, ImageFilter

src, out = sys.argv[1], sys.argv[2]
SX, SY, GUESS = float(sys.argv[3]), float(sys.argv[4]), float(sys.argv[5])
STEP = float(sys.argv[6]) if len(sys.argv) > 6 and sys.argv[6] != "-" else None
R0 = float(sys.argv[7]) if len(sys.argv) > 7 else 70
W = 1024
bg = np.array([0x10, 0x29, 0x3A], np.float32)
a = np.asarray(Image.open(src).convert("RGB").resize((W, W), Image.LANCZOS), np.float32)
yy, xx = np.mgrid[:W, :W]
rad = np.hypot(xx - SX, yy - SY)
ang = np.degrees(np.arctan2(SY - yy, xx - SX))
fg = np.abs(a - bg).max(-1) > 18  # anything that is not the flat background


def axis(lo, hi):
    sel = fg & (ang > lo) & (ang < hi) & (rad > R0 + 50) & (rad < 420)
    P = np.stack([xx[sel], yy[sel]], 1).astype(float)
    w = np.abs(a[sel] - bg).max(-1)
    c = (P * w[:, None]).sum(0) / w.sum()
    _, _, vt = np.linalg.svd((P - c) * np.sqrt(w)[:, None], full_matrices=False)
    d = vt[0] if vt[0][0] > 0 else -vt[0]
    return math.degrees(math.atan2(-d[1], d[0])), c, d


# S = the least-squares meeting point of the three painted rod axes (iterated from the guess)
for it in range(4):
    rad = np.hypot(xx - SX, yy - SY)
    ang = np.degrees(np.arctan2(SY - yy, xx - SX))
    mid, cm, dm = axis(GUESS - 7, GUESS + 7)
    up, cu, du = axis(mid + 9, mid + 28)
    lo, cl, dl = axis(mid - 28, mid - 9)
    A = np.zeros((2, 2)); B = np.zeros(2)
    for c, d in ((cm, dm), (cu, du), (cl, dl)):
        nrm = np.array([-d[1], d[0]]); A += np.outer(nrm, nrm); B += nrm * (nrm @ c)
    SX, SY = np.linalg.solve(A, B)
    GUESS = mid
print(f"split point S = ({SX:.1f}, {SY:.1f})")
rad = np.hypot(xx - SX, yy - SY)
ang = np.degrees(np.arctan2(SY - yy, xx - SX))
step = STEP if STEP else ((up - mid) + (mid - lo)) / 2
print(f"painted rod axes: {lo:.1f} / {mid:.1f} / {up:.1f} deg (gaps {mid - lo:.1f}, {up - mid:.1f}); exact step {step:.2f}")
half = step / 2
# the junction (rad < R1) stays as painted; beyond it the copies take over, faded in over 30 px
R1 = R0 + 60
ramp = np.clip((rad - R1) / 30, 0, 1)
unit = (ang > mid - half) & (ang < mid + half) & (rad > R1)
water = (a[..., 2] > a[..., 0] + 25) & fg  # cyan water; the coral pincers are never erased
water = np.asarray(Image.fromarray((water * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(7)), np.float32) > 127
others = water & ((ang >= mid + half) & (ang < mid + step + 25) | (ang <= mid - half) & (ang > mid - step - 25))
res = a.copy()
res = np.where(others[..., None], res * (1 - ramp[..., None]) + bg * ramp[..., None], res)
ua = np.asarray(Image.fromarray((((ang > mid - half) & (ang < mid + half)) * water * ramp * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1)), np.float32) / 255
im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
um = Image.fromarray((ua * 255).astype(np.uint8))
for s in (step, -step):
    rot = np.asarray(im.rotate(s, resample=Image.BICUBIC, center=(SX, SY)), np.float32)
    rm = np.asarray(um.rotate(s, resample=Image.BICUBIC, center=(SX, SY)), np.float32)[..., None] / 255
    res = res * (1 - rm) + rot * rm
res[np.abs(res - bg).max(-1) < 14] = bg
Image.fromarray(np.clip(res, 0, 255).astype(np.uint8)).save(out)
# check
b = np.asarray(Image.open(out).convert("RGB"), np.float32)
fg2 = np.abs(b - bg).max(-1) > 18
fga = fg2 & (rad > R0 + 50) & (rad < 600)
for name, lo_, hi_ in (("lower", mid - step - 7, mid - step + 7), ("middle", mid - 7, mid + 7), ("upper", mid + step - 7, mid + step + 7)):
    sel = fga & (ang > lo_) & (ang < hi_)
    print(f"  {name}: px {int(sel.sum())}, reach {rad[sel].max():.0f} px")
