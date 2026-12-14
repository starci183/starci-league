"""Cut sheet-<x>.png (3x2 grid of 512 cells on magenta) into <x>-<role>.png (trimmed, square, RGBA). Usage: python cut.py a b c"""
import sys
import numpy as np
from PIL import Image
ROLES = ['tank', 'fighter', 'assassin', 'mage', 'marksman', 'support']
MAG = np.array([255.0, 0, 255.0])
for x in sys.argv[1:]:
    px = np.asarray(Image.open(f'sheet-{x}.png').convert('RGB')).astype(np.float32)
    d = np.sqrt(((px - MAG) ** 2).sum(-1)); a = np.clip((d - 40) / 110, 0, 1)
    rgb = np.clip((px - (1 - a[..., None]) * MAG) / np.maximum(a, 1e-3)[..., None], 0, 255)
    im = np.dstack([rgb, a * 255]).astype(np.uint8)
    for i, r in enumerate(ROLES):
        cx, cy = (i % 3) * 512, (i // 3) * 512
        cell = im[cy:cy + 512, cx:cx + 512]
        ys, xs = np.where(cell[..., 3] > 20)
        c = cell[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
        s = max(c.shape[:2]) + 16; out = np.zeros((s, s, 4), np.uint8)
        oy, ox = (s - c.shape[0]) // 2, (s - c.shape[1]) // 2; out[oy:oy + c.shape[0], ox:ox + c.shape[1]] = c
        Image.fromarray(out, 'RGBA').resize((256, 256), Image.LANCZOS).save(f'{x}-{r}.png')
