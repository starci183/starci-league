"""Owner rule for board.png (docs/ART.md 4, 2026-11-30): keep the thin square frame line, nothing painted inside the square:
transparent behind the hero; only the hero + the frame line opaque. Checked by code.
Finds the square (the frame's outer box: the opaque rectangle below the figure's top), keeps a band of FRAME px along its four
edges, and clears every interior pixel that belongs to the painted fill (dark, blue-leaning: the hero is coral, cream, brass and
white, all warm or bright). Then measures: alpha outside the square and figure = 0, interior fill = 0, frame band opaque.
Usage: python scripts/art/guides/krillmaw_board_alpha.py <board_take.png> <out.png> [frame_px=10]"""
import sys

import numpy as np
from PIL import Image, ImageFilter

src, out = sys.argv[1], sys.argv[2]
FRAME = int(sys.argv[3]) if len(sys.argv) > 3 else 10
im = Image.open(src).convert("RGBA").resize((1024, 1024), Image.LANCZOS)
a = np.asarray(im, np.float32).copy()
A = a[..., 3] > 200
H, W = A.shape
# the square: its painted gold frame line (rows / columns that are mostly gold)
r, g, b = a[..., 0], a[..., 1], a[..., 2]
gold = (r > 120) & (g > 0.55 * r) & (g < 0.85 * r) & (b < 0.6 * r) & A
cols = np.nonzero(gold.sum(0) > 0.5 * gold.sum(0).max())[0]
rows = np.nonzero(gold.sum(1) > 0.4 * gold.sum(1).max())[0]
x0, x1, y0, y1 = cols.min(), cols.max(), rows.min(), rows.max()
lum = 0.3 * r + 0.59 * g + 0.11 * b
fill = (b >= r - 6) & (lum < 110)  # the dark sea-blue fill
fill = np.asarray(Image.fromarray((fill * 255).astype(np.uint8)).filter(ImageFilter.MedianFilter(5)), np.float32) / 255 > 0.5
inside = np.zeros_like(A)
inside[y0 + FRAME:y1 - FRAME + 1, x0 + FRAME:x1 - FRAME + 1] = True
clear = inside & fill
# dark parts of the hero (the pupils) are not fill: a fill pixel with bright eye-white within R px on all four sides (left,
# right, up, down) is enclosed by an eye and stays opaque
R = 60
bright = lum > 185
def seen(dy, dx):
    acc = np.zeros_like(bright)
    for k in range(1, R + 1):
        acc |= np.roll(bright, (dy * k, dx * k), axis=(0, 1))
    return acc
enclosed = seen(0, 1) & seen(0, -1) & seen(1, 0) & seen(-1, 0)
# ...and its neighbourhood is mostly bright (an eye), not a gap between orange stalks
enclosed &= np.asarray(Image.fromarray((bright * 255).astype(np.uint8)).filter(ImageFilter.BoxBlur(30)), np.float32) / 255 > 0.15
enclosed = np.asarray(Image.fromarray((enclosed * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(15))) > 0
kept = int((clear & enclosed).sum())
clear = clear & ~enclosed
print("dark hero pixels kept opaque:", kept)
# the dark rim the fill leaves along the hero's edges: dark bluish pixels within 4 px of a cleared pixel go too
near = np.asarray(Image.fromarray((clear * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(9))) > 0
clear |= inside & near & (lum < 85) & (b >= r - 25)
alpha = a[..., 3].copy()
alpha[clear] = 0
# soften the cut edge by one pixel
soft = np.asarray(Image.fromarray(alpha.astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.7)), np.float32)
alpha = np.where(inside, np.minimum(alpha, soft + 40), alpha)
a[..., 3] = alpha
# the frame line, redrawn crisp by code (the painted one had the dark fill and an orange fringe along it): the band is cleared
# except the hero's own chitin crossing it, then a 5 px dark-gold line with a 1 px light inner edge is drawn on the outer box
bandm = np.zeros_like(A)
bandm[y0:y1 + 1, x0:x1 + 1] = True
bandm[y0 + FRAME:y1 - FRAME + 1, x0 + FRAME:x1 - FRAME + 1] = False
hero_px = (r > 120) & (g < 0.6 * r) & (r > b + 50)  # coral chitin (gold has g/r ~ 0.7)
a[..., 3] = np.where(bandm & ~hero_px, 0, a[..., 3])
GOLD, LIGHT = (176, 132, 52), (236, 200, 120)
hero_any = A & (r > b + 30) & ~gold  # the hero passes in front of the top and side lines; the bottom line cuts him
line = np.zeros(A.shape, np.int8)
for t in range(5):
    for (ya, yb, xa, xb) in ((y0 + t, y0 + t, x0 + t, x1 - t), (y1 - t, y1 - t, x0 + t, x1 - t), (y0 + t, y1 - t, x0 + t, x0 + t), (y0 + t, y1 - t, x1 - t, x1 - t)):
        line[ya:yb + 1, xa:xb + 1] = 2 if t == 4 else 1
draw = (line > 0) & (~hero_any | (np.arange(A.shape[0])[:, None] > y1 - 5))
for v, col in ((1, GOLD), (2, LIGHT)):
    sel = draw & (line == v)
    a[sel, :3] = col
    a[sel, 3] = 255
alpha = a[..., 3]
Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(out)
band = np.zeros_like(A)
band[y0:y1 + 1, x0:x1 + 1] = True
band[y0 + FRAME:y1 - FRAME + 1, x0 + FRAME:x1 - FRAME + 1] = False
inner_fill_left = (inside & fill & (alpha > 20)).mean() / max(1e-9, inside.mean())
print(f"square x {x0}-{x1} y {y0}-{y1} (bottom edge y={y1}); frame band opaque {(alpha[band] > 200).mean() * 100:.1f}%; "
      f"interior transparent {(alpha[inside] < 20).mean() * 100:.1f}% (fill left {inner_fill_left * 100:.2f}%); "
      f"outside the square transparent where not figure: {(alpha[~band & ~inside] < 20).mean() * 100:.1f}%")
