"""Split a light kit (black bg) into its rows (horizontal empty bands), key each row as light (alpha = brightness) and save
cut-<name>.png per row. Usage: python rows.py <kit.png> name1,name2,...  (top to bottom; '-' skips a row)"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image
src = Path(sys.argv[1]); names = sys.argv[2].split(",")
px = np.asarray(Image.open(src).convert("RGB")).astype(np.float32)
a = np.clip((px.max(2) - 12) / 243, 0, 1)
row = (a > 0.04).sum(1) > 2
bands, y = [], 0
while y < len(row):
    if row[y]:
        s = y
        while y < len(row) and row[y]: y += 1
        bands.append([s, y])
    y += 1
merged = []
for b in bands:
    if merged and b[0] - merged[-1][1] < 14: merged[-1][1] = b[1]
    else: merged.append(b)
merged = [b for b in merged if b[1] - b[0] > 20]
print("rows", merged)
rgb = np.clip(px / np.maximum(a[..., None], 1e-3), 0, 255)
out = np.dstack([rgb, a * 255]).astype(np.uint8)
for (y0, y1), n in zip(merged, names):
    if n == "-": continue
    sub = a[y0:y1]; xs = np.where((sub > 0.04).any(0))[0]
    Image.fromarray(out[y0:y1, xs.min():xs.max() + 1], "RGBA").save(src.with_name(f"cut-{n}.png"))
    print(n, xs.min(), y0, xs.max() + 1, y1)
