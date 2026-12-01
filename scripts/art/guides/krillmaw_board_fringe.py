"""Board finish (owner, docs/ART.md 4): after krillmaw_board_alpha.py, clear the faint dark/red fringe left around the code-drawn
frame line, zero the colour of fully transparent pixels (no teal bleeding under filtering), snap the hero's near-opaque body to
alpha 255, then measure. Usage: python scripts/art/guides/krillmaw_board_fringe.py <in.png> <out.png> x0 x1 y0 y1"""
import sys

import numpy as np
from PIL import Image

src, out = sys.argv[1], sys.argv[2]
x0, x1, y0, y1 = map(int, sys.argv[3:7])
a = np.array(Image.open(src).convert("RGBA")).astype(np.int32)
r, g, b, al = a[..., 0], a[..., 1], a[..., 2], a[..., 3]
lum = 0.3 * r + 0.59 * g + 0.11 * b
H, W = al.shape
line = np.zeros((H, W), bool)
line[y0:y0 + 5, x0:x1 + 1] = line[y1 - 4:y1 + 1, x0:x1 + 1] = True
line[y0:y1 + 1, x0:x0 + 5] = line[y0:y1 + 1, x1 - 4:x1 + 1] = True
ring = np.zeros((H, W), bool)
ring[max(0, y0 - 6):y1 + 7, max(0, x0 - 6):x1 + 7] = True
ring[y0 + 11:y1 - 10, x0 + 11:x1 - 10] = False
ring &= ~line
hero = (al > 200) & (r > 110) & (r > b + 50) & (lum > 70)  # coral chitin / brass crossing the frame
clear = ring & ~hero & ((al < 200) | (lum < 90))
print("fringe px cleared:", int(clear.sum()), "of", int((ring & (al > 0)).sum()), "non-zero ring px")
al[clear] = 0
al[(al >= 245)] = 255
a[al == 0, :3] = 0
a[..., 3] = al
Image.fromarray(a.astype(np.uint8)).save(out)
# measure
inside = np.zeros((H, W), bool); inside[y0 + 5:y1 - 4, x0 + 5:x1 - 4] = True
outside = ~np.pad(np.ones((y1 - y0 + 1, x1 - x0 + 1), bool), ((y0, H - y1 - 1), (x0, W - x1 - 1)))
dark_fill = inside & (al > 20) & (b >= r - 6) & (lum < 110)
print(f"line opaque {100 * (al[line] == 255).mean():.1f}%  ring stray alpha>0 non-hero {int((ring & (al > 0) & ~hero).sum())}  "
      f"interior transparent {100 * (al[inside] == 0).mean():.1f}%  dark-teal fill px left {int(dark_fill.sum())}  "
      f"alpha=0 px with colour {int(((al == 0) & (a[..., :3].sum(-1) > 0)).sum())}")
