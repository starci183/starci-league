"""Owner (2026-11-30, "bỏ luôn cái viền để tự gắn viền bằng code"): board.png holds ONLY the hero: no fill, no frame line, alpha 0
everywhere else; the body is still cut by a straight line at the square's bottom edge; the square goes to board.json for the code
that draws the frame. Input: the finished board with the code-drawn 5 px line (krillmaw_board_alpha.py / _fringe.py).
Usage: krillmaw_board_noframe.py <in.png> <out.png> <out.json> x0 y0 x1 y1"""
import json
import sys

import numpy as np
from PIL import Image

src, out, oj = sys.argv[1:4]
x0, y0, x1, y1 = map(int, sys.argv[4:8])
a = np.array(Image.open(src).convert("RGBA"))
rgb = a[..., :3].astype(int)
line = np.zeros(a.shape[:2], bool)
line[y0:y0 + 5, x0:x1 + 1] = line[y1 - 4:y1 + 1, x0:x1 + 1] = True
line[y0:y1 + 1, x0:x0 + 5] = line[y0:y1 + 1, x1 - 4:x1 + 1] = True
gold = np.zeros_like(line)
for col in ((176, 132, 52), (236, 200, 120)):
    gold |= (np.abs(rgb - col).sum(-1) == 0)
frame_px = line & gold
a[frame_px, 3] = 0
# bottom edge: the line was drawn over the hero there; the hero continues to the cut (repeat its last row under the line)
a[y1 - 9:y1 + 1, x0:x1 + 1] = a[y1 - 10, x0:x1 + 1][None]  # the painted line darkened the last rows
a[y1 + 1:, :, 3] = 0  # nothing below the square's bottom edge
# leftover thin residue of the painted line along the top and side edges: a pixel in the edge band is kept only when the hero
# continues across the band (opaque 12 px outside OR inside it), i.e. a stalk, antenna or prop crossing the edge
al = a[..., 3]
B, D = 8, 12
for y in range(y0 - B, y0 + B + 1):  # top
    keep = (al[y0 - B - D] > 0) | (al[y0 + B + D] > 0)
    keep = np.convolve(keep.astype(int), np.ones(9, int), "same") > 0
    al[y, ~keep] = 0
for x in list(range(x0 - B, x0 + B + 1)) + list(range(x1 - B, x1 + B + 1)):  # sides
    xo, xi = (x0 - B - D, x0 + B + D) if x < (x0 + x1) // 2 else (x1 + B + D, x1 - B - D)
    keep = (al[:, xo] > 0) | (al[:, xi] > 0)
    keep = np.convolve(keep.astype(int), np.ones(9, int), "same") > 0
    keep[: y0 - B] = True  # above the square: not the line
    al[~keep, x] = 0
# thin slivers (<= 3 px thick across the edge) left by the old line: gone (the hero's parts are thicker)
for _ in range(2):
    o = al.copy()
    for y in range(y0 - B, y0 + B + 1):
        thin = (o[y - 3] == 0) & (o[y + 3] == 0)
        al[y, thin] = 0
    for x in list(range(x0 - B, x0 + B + 1)) + list(range(x1 - B, x1 + B + 1)):
        thin = (o[:, x - 3] == 0) & (o[:, x + 3] == 0)
        thin[: y0 - B] = False
        al[thin, x] = 0
# bottom rows: keep only columns where the hero comes down to the cut (opaque 12 px above it)
col_ok = np.convolve((al[y1 - 16] > 0).astype(int), np.ones(5, int), "same") > 0
al[y1 - 8:y1 + 1, ~col_ok] = 0
a[..., 3] = al
a[a[..., 3] == 0, :3] = 0
Image.fromarray(a).save(out)
json.dump({"square": [x0, y0, x1, y1], "size": a.shape[1], "note": "frame line drawn by code on this square; the hero is cut at y1"},
          open(oj, "w"), indent=1)
al = a[..., 3]
left = line & gold & (al > 0)
print(f"frame px removed {int(frame_px.sum())}, gold line px left {int(left.sum())}; opaque px {int((al > 0).sum())}; "
      f"lowest opaque row {int(np.nonzero(al.max(1))[0].max())}")
