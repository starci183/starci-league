"""Exact sun head on a painted, cut-out piece (board/splash): the staff head's rays rebuilt on exact equal spokes by code
(owner, 2026-11-30: symmetric parts are Claude's). Copies ONE painted long ray (RGBA, as painted, pointing at `src_deg`),
clears the painted rays (only gold pixels in the ray annulus, keeping the frame line rows, the neck and anything not gold such
as the hair bow), then lays 8 long rays at exact 45-degree steps and 8 short rays between them (tip radius ratio of
aurelle_geo.py: short/long = 9.3/13.8) around one centre, the rim and core kept as painted.
Usage: python scripts/art/guides/aurelle_sunhead.py <in.png> <out.png> cx cy rim long [src_deg=0] [keep_rows=y0:y1] [protect=x0:y0:x1:y1]"""
import json
import math
import sys

import numpy as np
from PIL import Image

src, dst = sys.argv[1], sys.argv[2]
cx, cy, rim, long_r = (float(v) for v in sys.argv[3:7])
src_deg = float(sys.argv[7]) if len(sys.argv) > 7 else 0.0
keep = [int(v) for v in sys.argv[8].split(":")] if len(sys.argv) > 8 else None
im = Image.open(src).convert("RGBA")
a = np.array(im).astype(np.float32)
N = im.size[0]
SHORT = 9.3 / 13.8
# 1 the painted ray, rotated to point right, as an RGBA strip from just inside the rim to past the tip
rot = np.array(im.rotate(-src_deg, resample=Image.BICUBIC, center=(cx, cy))).astype(np.float32)
W = int(max(10, (long_r - rim) * 0.32))
x0, x1 = int(cx + rim - 4), int(cx + long_r + 6)
strip = rot[int(cy) - W:int(cy) + W, x0:x1].copy()
v = np.linspace(-1, 1, strip.shape[0])[:, None]
strip[..., 3] *= np.clip((1 - np.abs(v)) * 4, 0, 1)  # drop neighbouring rays at the strip's sides
# 2 clear the painted rays: gold pixels in the annulus, except the neck, the frame line rows and anything not gold
yy, xx = np.mgrid[0:a.shape[0], 0:a.shape[1]]
d = np.hypot(xx - cx, yy - cy)
ang = np.degrees(np.arctan2(yy - cy, xx - cx))
r, g, b = a[..., 0], a[..., 1], a[..., 2]
gold = ((r - b > 30) & (b < 170)) | ((r < 120) & (g < 100) & (a[..., 3] > 0))  # gold metal and its dark painted edges
ann = (d > rim + 1) & (d < long_r * 1.25)
neck = (np.abs(xx - cx) < rim * 0.42) & (yy > cy)
rows = np.zeros_like(ann)
if keep:
    rows[keep[0]:keep[1] + 1, :] = True
protect = np.zeros_like(ann)
if len(sys.argv) > 9:  # a box "x0:y0:x1:y1" never cleared (e.g. the hair bow next to the head)
    bx0, by0, bx1, by1 = (int(v) for v in sys.argv[9].split(":"))
    protect[by0:by1, bx0:bx1] = True
clear = ann & ~neck & ~rows & ~protect  # everything in the ray annulus is ray (the protected box keeps neighbours)
a[clear, 3] = 0
base = Image.fromarray(a.clip(0, 255).astype(np.uint8), "RGBA")
# 3 lay the rays: 8 long at k*45 deg, 8 short between, all from the one painted ray
st = Image.fromarray(strip.clip(0, 255).astype(np.uint8), "RGBA")
spokes = []
for k in range(16):
    long = k % 2 == 0
    deg = k * 22.5
    # the strip runs from rim-4 to tip+6; a short ray's tip sits at SHORT * long_r
    sc = 1.0 if long else (SHORT * long_r - rim + 10) / (long_r - rim + 10)
    s = st.resize((max(2, int(st.size[0] * sc)), max(2, int(st.size[1] * (1 if long else 0.78)))), Image.LANCZOS)
    layer = Image.new("RGBA", base.size, (0, 0, 0, 0))
    layer.paste(s, (int(round(cx + rim - 4)), int(round(cy - s.size[1] / 2))))
    layer = layer.rotate(deg, resample=Image.BICUBIC, center=(cx, cy))
    base = Image.alpha_composite(base, layer)
    spokes.append({"deg": deg, "long": long})
# 4 the rim and core on top again (rays sit behind the rim ring)
disk = np.array(Image.open(src).convert("RGBA")).astype(np.float32)
disk[..., 3] *= np.clip((rim + 1 - d) / 2, 0, 1)
base = Image.alpha_composite(base, Image.fromarray(disk.clip(0, 255).astype(np.uint8), "RGBA"))
base.save(dst)
json.dump({"centre": [cx, cy], "rim": rim, "long_tip": long_r, "short_tip": SHORT * long_r,
           "source_ray_deg": src_deg, "spokes": spokes}, open(dst[:-4] + "-sunhead.json", "w"), indent=1)
print("sun head rebuilt", dst)
