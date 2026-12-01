"""Bilateral symmetry for Brannoch's R Last Fell (the original icon: one cut of light splits the figure into two MIRRORED
halves). mirror: the left half (x < AXIS) is reflected onto the right half exactly. measure: the share of edge pixels on the
left half that have a mirrored edge pixel within TOL on the right (a symmetric form scores near 100%).
Usage: python scripts/art/guides/brannoch_mirror.py mirror <in.png> <out.png> [axis=512]
       python scripts/art/guides/brannoch_mirror.py measure <in.png> [axis=512] [tol=6]"""
import sys

import numpy as np
from PIL import Image, ImageFilter

mode, src = sys.argv[1], sys.argv[2]
im = Image.open(src).convert("RGB").resize((1024, 1024))
if mode == "mirror":
    axis = int(sys.argv[4]) if len(sys.argv) > 4 else 512
    a = np.array(im)
    left = a[:, :axis]
    right = left[:, ::-1]
    w = min(right.shape[1], 1024 - axis)
    a[:, axis:axis + w] = right[:, :w]
    Image.fromarray(a).save(sys.argv[3])
    print("mirrored about x =", axis)
else:
    axis = int(sys.argv[3]) if len(sys.argv) > 3 else 512
    tol = int(sys.argv[4]) if len(sys.argv) > 4 else 6
    e = np.array(im.convert("L").filter(ImageFilter.FIND_EDGES)) > 40
    near = np.array(Image.fromarray((e * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(2 * tol + 1))) > 0
    ys, xs = np.nonzero(e[:, : axis - 4])
    mx = 2 * axis - 1 - xs
    ok = (mx < 1024) & near[ys, np.clip(mx, 0, 1023)]
    print(f"symmetry: {ok.mean() * 100:.0f}% of left edge pixels mirrored on the right within {tol}px")
