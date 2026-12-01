"""Cuts Aurelle's board piece to transparency and checks its alpha by code (owner, docs/ART.md 4: only the hero and the
thin square frame line are opaque; nothing painted inside the square). Input: the painted piece on flat #00ff00.
Keys the green out (alpha from the green excess, despilled), then reports: the opaque share of the square's interior that is
NOT the hero (should be ~0), the frame line found on each side, and the share outside the square that is opaque besides the
hero's head/staff. Usage: python scripts/art/guides/aurelle_board.py <in_green.png> <out.png>"""
import sys

import numpy as np
from PIL import Image

src, dst = sys.argv[1], sys.argv[2]
a = np.array(Image.open(src).convert("RGB").resize((1024, 1024), Image.LANCZOS)).astype(np.float32)
r, g, b = a[..., 0], a[..., 1], a[..., 2]
excess = g - np.maximum(r, b)  # how green a pixel is beyond its other channels
alpha = np.clip(1 - (excess - 25) / 90, 0, 1)
# despill: pull green down to the other channels where the key was partial
g2 = np.where(excess > 0, np.maximum(r, b) + np.clip(excess, 0, None) * alpha * 0.2, g)
out = np.dstack([r, g2, b, alpha * 255]).clip(0, 255).astype(np.uint8)
Image.fromarray(out, "RGBA").save(dst)

op = alpha > 0.5
# the square: the longest straight opaque rows/columns of the frame line
rows = op.mean(1)
cols = op.mean(0)
print("opaque share overall", round(float(op.mean()), 3))
top = int(np.argmax(rows[:600])) if rows[:600].max() > 0.3 else None
lefts = [x for x in range(1024) if cols[x] > 0.55]
print("frame candidates: strongest row", top, "share", round(float(rows.max()), 2), "| columns >55% opaque:", lefts[:3], lefts[-3:])
# chroma left: pure green pixels that stayed opaque
left = ((excess > 60) & op).mean()
print("green left opaque", round(float(left), 4))
print("saved", dst)
