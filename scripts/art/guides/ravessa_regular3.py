"""Code correction of a radial icon (owner, 2026-11-30: Codex composes freely; code only makes the symmetric parts exactly
regular afterwards). For a 3-fold piece seen in gentle perspective (Ravessa's R lotus + its spinning aura): the plane is
unwarped to a top view by the measured ellipse (centre cx, cy and axis ratio k = ry/rx, i.e. y about the centre / k), ONE
chosen 120-degree wedge (centred on the angle `keep_deg`, the best-drawn petal) is copied at exactly +120 and +240 degrees
(seams feathered over `feather_deg`), and the result is warped back. Pixels outside radius `r_max` keep the original.
Usage: python scripts/art/guides/ravessa_regular3.py <in.png> <out.png> cx cy k keep_deg r_max [feather_deg=10]"""
import math
import sys

import numpy as np
from PIL import Image

src, out = sys.argv[1], sys.argv[2]
cx, cy, k, keep, rmax = (float(v) for v in sys.argv[3:8])
fe = math.radians(float(sys.argv[8]) if len(sys.argv) > 8 else 10.0)
im = np.asarray(Image.open(src).convert("RGB"), np.float32)
H, W = im.shape[:2]
ys, xs = np.mgrid[0:H, 0:W].astype(np.float32)
# top-view coordinates of every output pixel
u, v = xs - cx, (ys - cy) / k
r = np.hypot(u, v)
a = np.arctan2(v, u)
keep_r = math.radians(keep)


def sample(ang):
    """Colour of the source at top-view polar (r, ang), warped back to the image."""
    sx = cx + r * np.cos(ang)
    sy = cy + r * np.sin(ang) * k
    x0 = np.clip(sx, 0, W - 1.001)
    y0 = np.clip(sy, 0, H - 1.001)
    xi, yi = x0.astype(int), y0.astype(int)
    fx, fy = (x0 - xi)[..., None], (y0 - yi)[..., None]
    return (im[yi, xi] * (1 - fx) * (1 - fy) + im[yi, xi + 1] * fx * (1 - fy) + im[yi + 1, xi] * (1 - fx) * fy + im[yi + 1, xi + 1] * fx * fy)


# angle of each pixel relative to the kept wedge's centre, folded into (-60, 60] degrees -> the same source wedge
rel = (a - keep_r + math.pi) % (2 * math.pi) - math.pi
third = 2 * math.pi / 3
fold = (rel + third / 2) % third - third / 2  # position inside its own wedge
base = sample(keep_r + fold)
# feather the seams: near a wedge edge, mix with the copy from the neighbouring side of the kept wedge
edge = third / 2 - np.abs(fold)
w = np.clip(edge / fe, 0, 1)[..., None]
other = sample(keep_r + fold - np.sign(fold) * third)
reg = base * (0.5 + 0.5 * w) + other * (0.5 - 0.5 * w)
inside = (r <= rmax)[..., None]
res = np.where(inside, reg, im)
Image.fromarray(np.clip(res, 0, 255).astype(np.uint8)).save(out)
print("regular x3", out)
