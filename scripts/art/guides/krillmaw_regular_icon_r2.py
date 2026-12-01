"""Exact regularity inside Krillmaw's R icon (original composition: a water column erupting from a splash crown). The crown at
the base is a fan symmetric about the column's vertical axis (owner: symmetric parts exact): below CROWN_Y the left half is
mirrored onto the right about the measured axis (column centroid), blended over a 24 px seam and faded in over 60 px above
CROWN_Y. Measures the crown's mirror mismatch before and after. Then the near-background is snapped to the flat colour.
Usage: python scripts/art/guides/krillmaw_regular_icon_r2.py <take.png> <out.png> [crown_y=700]"""
import sys

import numpy as np
from PIL import Image

src, out = sys.argv[1], sys.argv[2]
CY = int(sys.argv[3]) if len(sys.argv) > 3 else 700
a = np.asarray(Image.open(src).convert("RGB").resize((1024, 1024)), np.float32)
L = a.mean(-1)
band = L[CY:]
xs = np.arange(1024)
w = np.clip(band - np.percentile(band, 60), 0, None).sum(0)
ax = float((w * xs).sum() / w.sum())
sh = int(round(2 * ax - 1023))
mir = np.roll(a[:, ::-1], sh, axis=1)
before = float(np.abs(L[CY:] - mir.mean(-1)[CY:]).mean())
yy, xx = np.mgrid[0:1024, 0:1024]
right = np.clip((xx - ax + 12) / 24, 0, 1)  # 0 left of the seam, 1 right of it
fade = np.clip((yy - (CY - 60)) / 60, 0, 1)
k = (right * fade)[..., None]
res = a * (1 - k) + mir * k
after = float(np.abs(res.mean(-1)[CY:, :] - np.roll(res[:, ::-1], sh, axis=1).mean(-1)[CY:, :]).mean())
Image.fromarray(np.clip(res, 0, 255).astype(np.uint8)).save(out)
print(f"column axis x = {ax:.1f}; crown mirror mismatch (mean |diff| 0-255, y > {CY}): {before:.1f} -> {after:.1f}")
