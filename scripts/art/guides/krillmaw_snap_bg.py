"""Snaps an icon's near-background pixels to the exact flat hero colour (owner rule: ONE flat solid background) and measures the
margin (no part of the subject within MARGIN px of the frame). Usage: krillmaw_snap_bg.py <in.png> <out.png> [hex=10293A] [tol=14]"""
import sys

import numpy as np
from PIL import Image

src, out = sys.argv[1], sys.argv[2]
hexc = sys.argv[3] if len(sys.argv) > 3 else "10293A"
tol = float(sys.argv[4]) if len(sys.argv) > 4 else 14
bg = np.array([int(hexc[i:i + 2], 16) for i in (0, 2, 4)], np.float32)
a = np.asarray(Image.open(src).convert("RGB").resize((1024, 1024)), np.float32)
d = np.abs(a - bg).max(-1)
w = np.clip((d - tol) / tol, 0, 1)[..., None]  # 0 = background, 1 = subject, soft between
res = bg * (1 - w) + a * w
Image.fromarray(np.clip(res, 0, 255).astype(np.uint8)).save(out)
ys, xs = np.nonzero(d > 3 * tol)
print(f"subject box x {xs.min()}-{xs.max()} y {ys.min()}-{ys.max()}; margins L{xs.min()} R{1023 - xs.max()} T{ys.min()} B{1023 - ys.max()}; "
      f"background pixels exact: {(w[..., 0] == 0).mean() * 100:.0f}%")
