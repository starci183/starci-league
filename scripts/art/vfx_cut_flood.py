"""Cut one painted VFX piece on a flat magenta (#FF00FF) background by BORDER FLOOD, so pink/coral colours inside the piece keep their colour
(vfx_cut.py `solid` keys every pixel by its distance to magenta and washes coral/pink pieces).
Only pixels connected to the image border through near-magenta pixels become transparent; a 1-2 px feathered edge is despilled.
Everything inside the piece stays opaque with its painted colour. Output: RGBA trimmed to content, long side <= 512.
Usage: python scripts/art/vfx_cut_flood.py <in.png> <out.png> [tolerance=0.30]
  tolerance: how far from pure magenta (0..1, RGB distance / sqrt(3)) a pixel may be and still count as background."""
import sys
import numpy as np
from PIL import Image
from PIL import ImageFilter

src, dst = sys.argv[1], sys.argv[2]
tol = float(sys.argv[3]) if len(sys.argv) > 3 else 0.30
a = np.asarray(Image.open(src).convert("RGB")).astype(np.float32) / 255
key = np.array([1.0, 0.0, 1.0], np.float32)
d = np.sqrt(((a - key) ** 2).sum(-1)) / np.sqrt(3)
bg = d < tol


def grow(m):
    o = m.copy()
    o[1:] |= m[:-1]; o[:-1] |= m[1:]; o[:, 1:] |= m[:, :-1]; o[:, :-1] |= m[:, 1:]
    return o


seed = np.zeros_like(bg)
seed[0], seed[-1], seed[:, 0], seed[:, -1] = True, True, True, True
seed &= bg
while True:  # flood from the border through near-magenta pixels only
    nxt = grow(seed) & bg
    if nxt.sum() == seed.sum():
        break
    seed = nxt
bg = seed
# alpha: 0 in the flooded background, 1 inside; soften the boundary over ~2 px
al = np.asarray(Image.fromarray(((~bg) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.9))).astype(np.float32) / 255
al = np.clip((al - 0.25) / 0.5, 0, 1)
al[bg & (al < 0.5)] *= 0.0
rgb = a.copy()
# despill: on the edge band, pull the magenta cast out (limit blue/red to what green allows)
edge = ((al > 0) & (al < 1)) | (grow(grow(bg)) & ~bg)
spill = np.clip(1 - d / 0.55, 0, 1)
g = rgb[..., 1]
rgb[..., 2] = np.where(edge, np.minimum(rgb[..., 2], np.maximum(g, rgb[..., 0] * 0.8) + 0.1 * (1 - spill)), rgb[..., 2])
rgb[..., 0] = np.where(edge, np.minimum(rgb[..., 0], np.maximum(g, rgb[..., 2]) + 0.3), rgb[..., 0])
rgb = np.clip(rgb, 0, 1)
out = np.dstack([rgb, al])
ys, xs = np.where(al > 0.04)
pad = 10
y0, y1 = max(ys.min() - pad, 0), min(ys.max() + pad, al.shape[0])
x0, x1 = max(xs.min() - pad, 0), min(xs.max() + pad, al.shape[1])
im = Image.fromarray((out[y0:y1, x0:x1] * 255).astype(np.uint8), "RGBA")
s = 512 / max(im.size)
if s < 1:
    im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
im.save(dst)
print(dst, im.size)
