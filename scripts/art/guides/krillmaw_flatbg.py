"""Owner rule 2026-11-30 (docs/ART.md section 6): every skill icon of a hero sits on ONE flat solid colour, the same on all
four; only the subject's own glow may sit over it. This moves a painted take onto the flat colour:
  - opaque parts (given as polygons, from the frame json or a mask image) are copied as painted;
  - everything else (water, glow, light) is moved as LIGHT: its painted value minus the old background, added to the flat
    colour, so transparent water and glows keep their look while the old wash, texture and vignette are gone.
The old background is estimated with a large per-channel min filter (thin and mid-size bright things are not background).
Usage: python scripts/art/guides/krillmaw_flatbg.py <take.png> <out.png> <bg_hex> [opaque_mask.png]"""
import sys

import numpy as np
from PIL import Image, ImageFilter

take, out, hexc = sys.argv[1], sys.argv[2], sys.argv[3]
bg = np.array([int(hexc[i:i + 2], 16) for i in (0, 2, 4)], np.float32)
img = Image.open(take).convert("RGB").resize((1024, 1024))
a = np.asarray(img, np.float32)
old = np.stack([np.asarray(Image.fromarray(a[..., k].astype(np.uint8)).filter(ImageFilter.MinFilter(61)).filter(ImageFilter.GaussianBlur(40)), np.float32)
                for k in range(3)], -1)
res = bg + np.clip(a - old, 0, 255)
if len(sys.argv) > 4:
    m = np.asarray(Image.open(sys.argv[4]).convert("L").resize((1024, 1024)).filter(ImageFilter.GaussianBlur(1.5)), np.float32)[..., None] / 255
    res = res * (1 - m) + a * m
Image.fromarray(np.clip(res, 0, 255).astype(np.uint8)).save(out)
# measure: the border of the result must be the flat colour
edge = np.concatenate([res[:8].reshape(-1, 3), res[-8:].reshape(-1, 3), res[:, :8].reshape(-1, 3), res[:, -8:].reshape(-1, 3)])
print(f"border mean |diff| from #{hexc}: {np.abs(edge - bg).mean():.2f}; wrote {out}")
