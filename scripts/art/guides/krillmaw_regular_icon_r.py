"""Exact regularity inside Krillmaw's R icon (owner, 2026-11-30: code corrects the symmetric parts of a free composition and
measures them; repeated parts = ONE painted unit placed by code).
  1 the canister + fins silhouette is made exactly mirror-symmetric about its measured vertical axis (pixels outside the mirrored
    silhouette are cleared to the flat background, pixels missing from it are filled from their mirror), shading kept;
  2 the bubble column: the painted bubbles are erased and ONE painted bubble (the unit) is placed N times on the exact vertical
    axis, growing as it rises (pressure drops: r grows linearly from R_LOW to R_HIGH), evenly spaced.
Usage: python scripts/art/guides/krillmaw_regular_icon_r.py <take.png> <out.png> <unit_box x0,y0,x1,y1> <fin_top_y> [hex=10293A]"""
import sys

import numpy as np
from PIL import Image

take, out = sys.argv[1], sys.argv[2]
UB = [int(v) for v in sys.argv[3].split(",")]
FIN_TOP = int(sys.argv[4])
HEX = sys.argv[5] if len(sys.argv) > 5 else "10293A"
bg = np.array([int(HEX[i:i + 2], 16) for i in (0, 2, 4)], np.float32)
a = np.asarray(Image.open(take).convert("RGB").resize((1024, 1024)), np.float32).copy()
m = np.abs(a - bg).max(-1) > 40
# axis: median of row mid-points over the body
mids = [(np.nonzero(m[y])[0].min() + np.nonzero(m[y])[0].max()) / 2 for y in range(FIN_TOP + 60, 860, 10) if m[y].any()]
ax = float(np.median(mids))
sh = int(round(2 * ax - 1023))
mirror = lambda x: np.roll(x[:, ::-1], sh, axis=1)  # noqa: E731
iou0 = (m & mirror(m)).sum() / (m | mirror(m)).sum()
# the bubble unit (before erasing)
unit = a[UB[1]:UB[3], UB[0]:UB[2]].copy()
um = np.clip((np.abs(unit - bg).max(-1) - 12) / 30, 0, 1)
# 1 symmetric silhouette below the fin top
GLOW_Y = 780  # below this the soft nose glow: left as painted (a threshold would cut rings into it)
body = np.zeros_like(m)
body[FIN_TOP:GLOW_Y] = m[FIN_TOP:GLOW_Y]
mb = mirror(body)
a[body & ~mb] = bg  # outside the mirrored silhouette: cleared
fill = mb & ~body
a[fill] = mirror(a)[fill]
# 2 the bubble column
CLEAR_Y = FIN_TOP + 44  # the old lowest bubble sits on the nozzle between the fins
a[:FIN_TOP] = bg
a[FIN_TOP:CLEAR_Y, int(ax) - 40:int(ax) + 41] = bg
N, R_LOW, R_HIGH = 5, 9.0, 20.0
y = CLEAR_Y - 6.0
ur = (UB[2] - UB[0]) / 2
placed = []
for k in range(N):
    r = R_LOW + (R_HIGH - R_LOW) * k / (N - 1)
    y -= r
    s = r / ur
    size = max(2, int(round((UB[2] - UB[0]) * s)))
    ui = np.asarray(Image.fromarray(unit.astype(np.uint8)).resize((size, size), Image.LANCZOS), np.float32)
    mi = np.asarray(Image.fromarray((um * 255).astype(np.uint8)).resize((size, size), Image.LANCZOS), np.float32)[..., None] / 255
    x0, y0 = int(round(ax - size / 2)), int(round(y - size / 2))
    reg = a[y0:y0 + size, x0:x0 + size]
    a[y0:y0 + size, x0:x0 + size] = reg * (1 - mi) + ui * mi
    placed.append((round(ax, 1), round(y, 1), round(r, 1)))
    y -= r + 10
res = np.clip(a, 0, 255).astype(np.uint8)
Image.fromarray(res).save(out)
m2 = np.abs(res.astype(np.float32) - bg).max(-1) > 40
b2 = np.zeros_like(m2)
b2[CLEAR_Y:GLOW_Y] = m2[CLEAR_Y:GLOW_Y]
iou1 = (b2 & mirror(b2)).sum() / (b2 | mirror(b2)).sum()
print(f"axis x={ax:.1f}; silhouette mirror IoU {iou0:.3f} -> {iou1:.3f}; bubbles (x, y, r) bottom to top: {placed}")
