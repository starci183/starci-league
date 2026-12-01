"""Code correction of the R Copycat pattern (owner 2026-11-30: code only corrects the symmetric parts): the right half becomes
the EXACT left-right reflection of the left half across the seam, recoloured to Mirri's violet (hue only; value kept) when
`--violet` is given. The painted original is kept as <pass>-raw.png.
Usage: python scripts/art/guides/mirri_fix_r.py <pass.png> [--violet]"""
import os
import shutil
import sys

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mirri_compose import VIOLET_HUE, rehue  # noqa: E402

path = sys.argv[1]
raw = path[:-4] + "-raw.png"
if not os.path.exists(raw):
    shutil.copy(path, raw)
im = Image.open(raw).convert("RGB")
w, h = im.size
seam = int(round(512 / 1024 * w))
gap = max(2, int(round(8 / 1024 * w)))  # the seam pane itself is kept as painted
left = im.crop((0, 0, seam - gap, h))
mirror = left.transpose(Image.FLIP_LEFT_RIGHT)
if "--violet" in sys.argv:
    a = np.asarray(mirror.convert("RGBA")).copy()
    bg = np.array([0x24, 0x12, 0x3A])
    # keep the flat background exact: only pixels that differ from it are recoloured
    fg = np.abs(a[..., :3].astype(int) - bg).sum(-1) > 24
    vio = np.asarray(rehue(mirror.convert("RGBA"), VIOLET_HUE, 0.9))
    a[fg] = vio[fg]
    mirror = Image.fromarray(a).convert("RGB")
out = im.copy()
out.paste(mirror, (seam + gap + (w - 2 * seam), 0))
out.save(path)
print("fixed", path, "seam px", seam)
