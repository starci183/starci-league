"""Mirri board: remove the square's frame line (owner: the frame is attached by code), keep only Mirri.

Usage: python mirri_board_unframe.py <in.png> <out.png> <board.json>
The frame bands are found by position (measured square) and removed by colour: gold/brown frame pixels
(red > green > blue, blue well below green) or very dark frame edge pixels inside the band. Hero pixels in the
band (purple hat/cape, silver mirror, pale fur) are kept. Everything below the square's inner bottom is cleared,
so the body is cut on a straight line at the square bottom. Alpha is normalised (>=200 -> 255, <=8 -> 0).
"""
import json, sys
import numpy as np
from PIL import Image

SQUARE = [158, 307, 865, 1008]  # x0, y0, x1, y1 (outer edge of the old frame line), measured on board.png
BAND = 16                       # frame line thickness incl. its soft edge
PROTECT = [(140, 300, 345, 700), (780, 430, 890, 570)]  # mirror, casting hand (x0, y0, x1, y1)
CUT_Y = 997                     # first row of the old bottom line: the body ends here

src, dst, js = sys.argv[1:4]
im = np.array(Image.open(src).convert('RGBA')).astype(int)
r, g, b, a = im[..., 0], im[..., 1], im[..., 2], im[..., 3]
H, W = a.shape
yy, xx = np.mgrid[0:H, 0:W]
x0, y0, x1, y1 = SQUARE[0] - 2, SQUARE[1] - 2, SQUARE[2] + 2, SQUARE[3]  # 2 px pad for the line's soft outer edge
band = np.zeros_like(a, bool)
inside_y = (yy >= y0) & (yy < y1)
band |= inside_y & (xx >= x0) & (xx < x0 + BAND)          # left line
band |= inside_y & (xx >= x1 - BAND) & (xx < x1)          # right line
band |= (yy >= y0) & (yy < y0 + BAND) & (xx >= x0) & (xx < x1)  # top line
gold = (r >= g) & (g > b) & (b < 0.62 * g + 6)
dark = (r + g + b) < 150
# where the hero passes OVER the line (opaque on both sides of the band), keep that stretch untouched
covered = np.zeros_like(band)
o = a > 128
for x in range(x0, x1):           # top line: check above and below
    if o[y0 - 3, x] and o[y0 + BAND + 2, x]:
        covered[y0:y0 + BAND, x] = True
for y in range(y0, y1):           # left/right lines: check outside and inside
    if o[y, x0 - 3] and o[y, x0 + BAND + 2]:
        covered[y, x0:x0 + BAND] = True
    if o[y, x1 - BAND - 3] and o[y, x1 + 2]:
        covered[y, x1 - BAND:x1] = True
# band pixels far from any hero pixel outside the band are frame leftovers (soft edges, faint line)
from PIL import ImageFilter
hero = Image.fromarray(((a > 128) & ~band).astype(np.uint8) * 255).filter(ImageFilter.MaxFilter(9))
near_hero = np.array(hero) > 0
strong_gold = gold & ((r - b) > 45)   # the gold line itself, also where it shows through gaps in the mirror's openwork
# items that sit ON the line (mirror rim at the left edge, casting fingertips at the right edge): only the gold line goes
protect = np.zeros_like(band)
for px0, py0, px1, py1 in PROTECT:
    protect[py0:py1, px0:px1] = True
covered |= protect
frame = band & ((~covered & ((gold | dark) | ~near_hero)) | (covered & strong_gold))
im[frame, 3] = 0
# thin remnants of the line (1-4 px wide, e.g. its dark edge beside the mirror and fingertips): a morphological opening
# of the opaque mask removes anything thinner than 5 px; only applied inside the bands
op = Image.fromarray((im[..., 3] > 0).astype(np.uint8) * 255).filter(ImageFilter.MinFilter(5)).filter(ImageFilter.MaxFilter(5))
thin = band & (im[..., 3] > 0) & (np.array(op) == 0)
im[thin, 3] = 0
im[yy >= CUT_Y, 3] = 0
# also clear any thin leftovers outside the square below the cut and the band halo of alpha<40
a = im[..., 3]
a[band & ~covered & (a < 40)] = 0
a[a <= 8] = 0
a[a >= 200] = 255
im[..., 3] = a
Image.fromarray(im.astype(np.uint8), 'RGBA').save(dst)
json.dump({"square": SQUARE, "size": 1024, "bodyCutY": CUT_Y,
           "note": "square = the hero slot the frame is attached to by code; board.png holds only Mirri"},
          open(js, 'w'), indent=1)
print('cleared frame px', int(frame.sum()))
