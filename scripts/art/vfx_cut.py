"""Cut one painted VFX sprite piece (.claude/concepts/vfx/split.md) to RGBA, trimmed to its content, long side <= 512 (or argv[4]).
solid: painted on flat magenta #FF00FF -> alpha from the distance to magenta, colour un-mixed (full-colour objects).
light: painted on black -> alpha = brightest channel, rgb keeps the painted brightness (greyscale pieces for gradientMap / additive).
Usage: python scripts/art/vfx_cut.py <in.png> <out.png> solid|light"""
import sys
import numpy as np
from PIL import Image

src, dst, mode = sys.argv[1], sys.argv[2], sys.argv[3]
a = np.asarray(Image.open(src).convert("RGB")).astype(np.float32) / 255
if mode == "solid":
    key = np.array([1.0, 0.0, 1.0])
    d = np.sqrt(((a - key) ** 2).sum(-1)) / np.sqrt(3)
    al = np.clip((d - 0.12) / 0.28, 0, 1)
    rgb = np.where(al[..., None] > 0.02, (a - key * (1 - al[..., None])) / np.maximum(al[..., None], 1e-3), 0)
else:
    al = a.max(-1)
    al = np.clip((al - 0.03) / 0.97, 0, 1)
    rgb = a.copy()  # keep the painted brightness in rgb (gradient-map shading); alpha = brightness for additive use
rgb = np.clip(rgb, 0, 1)
if mode == "solid":  # despill: magenta fringe on semi-transparent edge pixels
    edge = al < 0.98
    lim = np.maximum(rgb[..., 1], np.minimum(rgb[..., 0], rgb[..., 2]) * 0.6)
    rgb[..., 2] = np.where(edge, np.minimum(rgb[..., 2], lim + 0.15), rgb[..., 2])
    rgb[..., 0] = np.where(edge, np.minimum(rgb[..., 0], np.maximum(rgb[..., 1], rgb[..., 2]) + 0.35), rgb[..., 0])
out = np.dstack([rgb, al])
ys, xs = np.where(al > 0.04)
pad = 12
y0, y1 = max(ys.min() - pad, 0), min(ys.max() + pad, al.shape[0])
x0, x1 = max(xs.min() - pad, 0), min(xs.max() + pad, al.shape[1])
im = Image.fromarray((out[y0:y1, x0:x1] * 255).astype(np.uint8), "RGBA")
s = (int(sys.argv[4]) if len(sys.argv) > 4 else 512) / max(im.size)  # optional 4th arg: max long side (big multi-cell pieces)
if s < 1:
    im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
im.save(dst)
print(dst, im.size)
