"""Cut an additive aura painted in the same 1024 framing as a prop so its centre = the prop piece's centre (code draws both at the
same point, rotation and scale). Prints the aura width in W from the prop's w. Usage: python aura_cut.py <prop name> <prop w> <out.png>"""
import sys
import numpy as np
from PIL import Image

n, pw, out = sys.argv[1], float(sys.argv[2]), sys.argv[3]
p = np.asarray(Image.open(f"p-{n}.png").convert("RGB").resize((1024, 1024))).astype(np.float32) / 255
d = np.sqrt(((p - np.array([1, 0, 1])) ** 2).sum(-1)) / np.sqrt(3)
al = np.clip((d - 0.12) / 0.28, 0, 1)
ys, xs = np.where(al > 0.04)
pad = 12  # same as vfx_cut.py
x0, x1, y0, y1 = xs.min() - pad, xs.max() + pad, ys.min() - pad, ys.max() + pad
cx, cy, prop_w = (x0 + x1) / 2, (y0 + y1) / 2, x1 - x0
a = np.asarray(Image.open(f"a-{n}.png").convert("RGB").resize((1024, 1024))).astype(np.float32) / 255
aal = np.clip((a.max(-1) - 0.03) / 0.97, 0, 1)
ay, ax = np.where(aal > 0.04)
hw = int(max(cx - ax.min(), ax.max() - cx, prop_w / 2)) + 8
hh = int(max(cy - ay.min(), ay.max() - cy, (y1 - y0) / 2)) + 8
big = np.zeros((1024 + 2 * 600, 1024 + 2 * 600, 4), np.float32)
big[600:1624, 600:1624, :3] = a
big[600:1624, 600:1624, 3] = aal
X, Y = int(round(cx)) + 600, int(round(cy)) + 600
crop = big[Y - hh:Y + hh, X - hw:X + hw]
Image.fromarray((crop * 255).astype(np.uint8), "RGBA").save(out)
print(f"{n} aura w {pw * (2 * hw) / prop_w:.3f} W  ({2 * hw}x{2 * hh} px, prop {prop_w} px)")
