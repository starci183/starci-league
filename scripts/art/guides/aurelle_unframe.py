"""Removes the thin gold frame line from Aurelle's board piece (owner, 2026-11-30: "bỏ luôn cái viền để tự gắn viền bằng
code"): the board PNG keeps ONLY the hero; the game draws the square itself from board.json.

Per band of the line (top, bottom, left, right; measured on board.png's alpha):
- both sides of the band transparent (nothing of the hero there) -> the band pixels become alpha 0;
- the hero touches one or both sides and the band pixel is the frame's gold (saturated orange, blue ~0) -> it is replaced
  by the hero across the band when the hero crosses it (linear blend between the two side pixels), or cleared when the
  hero only touches one side (it simply ends at the line);
- the hero painted over the line (any other colour) -> kept.
The bottom band is the body cut: the hero above it is continued down to the square's bottom edge, nothing below it.
Writes board.png (the framed original kept as board-framed.png) and board.json {"square":[x0,y0,x1,y1],"size":1024}.
Usage: python scripts/art/guides/aurelle_unframe.py"""
import json
import os
import shutil

import numpy as np
from PIL import Image

H = "D:/Repositories/starci-league/art/style-test/heroes/aurelle"
SRC = f"{H}/board-framed.png"
if not os.path.exists(SRC):
    shutil.copy(f"{H}/board.png", SRC)
a = np.asarray(Image.open(SRC).convert("RGBA")).astype(float)
out = a.copy()
# Bands (inclusive pixel ranges, antialiasing included) measured on the alpha profile in clear stretches.
TOP, BOT, LEFT, RIGHT = (239, 246), (990, 997), (129, 135), (887, 894)
SQUARE = [130, 241, 894, 996]  # outer edge of the line: x0, y0, x1 (exclusive), y1 (exclusive)


def is_gold(p):
    """The frame's gold: strong red, near-zero blue (the hero's golds and skin carry blue)."""
    return p[3] > 10 and p[2] < 40 and p[0] > 80


def fix_band(get, put, n_along, lo, hi, bottom=False):
    for i in range(n_along):
        outside, inside = get(i, lo - 1), get(i, hi + 1)
        if bottom:
            outside = np.zeros(4)  # below the cut: nothing
        o_on, i_on = outside[3] > 20, inside[3] > 20
        for k in range(lo, hi + 1):
            p = get(i, k)
            if not o_on and not i_on:
                put(i, k, np.zeros(4))
            elif is_gold(p) or p[3] < 250:
                if bottom:
                    put(i, k, inside)
                elif o_on and i_on:
                    t = (k - lo + 1) / (hi - lo + 2)
                    put(i, k, outside * (1 - t) + inside * t)
                else:  # the hero ends at the line on one side: it stops there (no stub of copied pixels)
                    put(i, k, np.zeros(4))


def hget(i, k): return a[k, i]
def hput(i, k, v): out[k, i] = v
def vget(i, k): return a[i, k]
def vput(i, k, v): out[i, k] = v


fix_band(hget, hput, 1024, *TOP)
fix_band(hget, hput, 1024, *BOT, bottom=True)
fix_band(vget, vput, 1024, *LEFT)
fix_band(vget, vput, 1024, *RIGHT)
out[SQUARE[3]:, :, 3] = 0  # nothing below the square's bottom edge (straight body cut)

img = Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), "RGBA")
img.save(f"{H}/board.png")
json.dump({"square": SQUARE, "size": 1024}, open(f"{H}/board.json", "w"), indent=1)

# Alpha check: no frame gold left on any band where the hero is absent; nothing below the cut.
A = np.asarray(img).astype(int)
left = 0
for (y0, y1) in (TOP, BOT):
    band = A[y0:y1 + 1]
    left += int(((band[:, :, 3] > 20) & (band[:, :, 2] < 40) & (band[:, :, 0] > 80)).sum())
for (x0, x1) in (LEFT, RIGHT):
    band = A[:, x0:x1 + 1]
    left += int(((band[:, :, 3] > 20) & (band[:, :, 2] < 40) & (band[:, :, 0] > 80)).sum())
rows = (A[:, :, 3] > 128).sum(1)
cols = (A[:, :, 3] > 128).sum(0)
print("gold-coloured opaque px left on the bands:", left)
print("longest opaque row/col (a frame line would be ~760):", int(rows.max()), int(cols.max()))
print("opaque below the cut:", int((A[SQUARE[3]:, :, 3] > 0).sum()))
print("square", SQUARE)
