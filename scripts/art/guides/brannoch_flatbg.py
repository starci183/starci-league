"""Measures and enforces the owner's flat icon background (docs/ART.md 6: ONE flat colour per hero; Brannoch #1F3326).
Pixels connected to the border whose colour is within TOL of the target are set to the exact target; the subject's own glow
(brighter than TOL) is left alone. Prints the share of the border band that is exactly flat before and after.
Usage: python scripts/art/guides/brannoch_flatbg.py <in.png> <out.png> [tol=38]"""
import sys
from collections import deque

import numpy as np
from PIL import Image

TARGET = np.array([0x1F, 0x33, 0x26], float)
src, dst = sys.argv[1], sys.argv[2]
TOL = float(sys.argv[3]) if len(sys.argv) > 3 else 38.0
im = np.array(Image.open(src).convert("RGB").resize((1024, 1024), Image.LANCZOS)).astype(float)
H, W, _ = im.shape
close = np.linalg.norm(im - TARGET, axis=2) <= TOL
band = np.zeros((H, W), bool)
band[:24], band[-24:], band[:, :24], band[:, -24:] = True, True, True, True
before = float((np.linalg.norm(im - TARGET, axis=2)[band] <= 3).mean())
# flood fill from the border through near-target pixels
seen = np.zeros((H, W), bool)
q = deque()
for y in range(H):
    for x in (0, W - 1):
        if close[y, x] and not seen[y, x]:
            seen[y, x] = True
            q.append((y, x))
for x in range(W):
    for y in (0, H - 1):
        if close[y, x] and not seen[y, x]:
            seen[y, x] = True
            q.append((y, x))
while q:
    y, x = q.popleft()
    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        ny, nx = y + dy, x + dx
        if 0 <= ny < H and 0 <= nx < W and close[ny, nx] and not seen[ny, nx]:
            seen[ny, nx] = True
            q.append((ny, nx))
out = im.copy()
out[seen] = TARGET
after = float((np.linalg.norm(out - TARGET, axis=2)[band] <= 3).mean())
Image.fromarray(out.astype(np.uint8)).save(dst)
print(f"background flat in border band: before {before * 100:.0f}% after {after * 100:.0f}%; pixels set {seen.mean() * 100:.0f}%")
