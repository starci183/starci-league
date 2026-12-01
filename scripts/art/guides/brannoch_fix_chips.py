"""Code correction of a chip fan inside a FORMS pass (pass 1 = flat value masses), owner workflow docs/ART.md 0a: Codex's
free-hand chips are erased (pixels of the chip colour inside REGION become the flat background) and ONE chip unit, in the
colour Codex used, is placed at each exact pattern rectangle (identical units at equal angles). Later passes refine them.
Usage: python scripts/art/guides/brannoch_fix_chips.py <pattern.json> <pass1.png> <out.png> x0 y0 x1 y1 [x0 y0 x1 y1 ...]"""
import json
import sys

import numpy as np
from PIL import Image, ImageDraw

pj, src, dst = sys.argv[1], sys.argv[2], sys.argv[3]
boxes = [list(map(int, sys.argv[i:i + 4])) for i in range(4, len(sys.argv), 4)]  # one or more erase boxes x0 y0 x1 y1
x0, y0, x1, y1 = boxes[0]
g = json.load(open(pj))
im = Image.open(src).convert("RGB").resize((1024, 1024))
a = np.array(im).astype(int)
BG = a[8, 1015].copy()  # the flat background as painted (sampled at a corner)
reg = a[y0:y1, x0:x1]
# the chip colour: the most common clearly-non-background colour in the region
far = np.linalg.norm(reg - BG, axis=2) > 60
cols = reg[far]
chip = np.median(cols, axis=0).astype(int) if len(cols) else np.array([235, 215, 160])
# erase everything that is not flat background inside the boxes (the boxes hold only the old chips)
n_erased = 0
for bx0, by0, bx1, by1 in boxes:
    sub = a[by0:by1, bx0:bx1]
    mask = np.linalg.norm(sub - BG, axis=2) > 6
    sub[mask] = BG
    n_erased += int(mask.sum())
out = Image.fromarray(a.astype(np.uint8))
d = ImageDraw.Draw(out)
for corners in g["chips"]:
    d.polygon([tuple(p) for p in corners], fill=tuple(int(c) for c in chip))
out.save(dst)
print("chip colour", chip.tolist(), "erased px", n_erased)
