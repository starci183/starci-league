"""Mirri R Copycat: make the bilateral parts exact. Right of the axis x=512 and outside the glass ellipse, every pixel
is the mirror image of its left twin (rim, crest, handle, comet); inside the right comet's envelope (dilated) the
mirrored ORANGE comet is recoloured to VIOLET (hue set to ~280 deg, saturation and value kept: the white core stays
white). The glass keeps its own (asymmetric) orange-to-violet swirl.
Usage: python mirri_r_symmetry.py <guide.json> <in.png> <out.png> [--comet-only]
--comet-only (for painted passes): only the right comet is replaced by the recoloured mirror of the left one; the
mirror object keeps its painted upper-left lighting."""
import json, math, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

g = json.load(open(sys.argv[1])); im = np.array(Image.open(sys.argv[2]).convert("RGB").resize((1024, 1024), Image.LANCZOS))
CX = g["axis_x"]; W = 1024
gx, gy = g["glass"]["centre"]; ga, gb = g["glass"]["ab"]
yy, xx = np.mgrid[0:W, 0:W]
inside_glass = ((xx - gx) / (ga - 4)) ** 2 + ((yy - gy) / (gb - 4)) ** 2 < 1
flip = im[:, ::-1].copy()
# flipped image is mirrored about the canvas centre (511.5); our axis is 512 -> shift by 1 px
flip = np.roll(flip, 1, axis=1)
right = xx > CX
out = im.copy()
sel = right & ~inside_glass
COMET_ONLY = '--comet-only' in sys.argv
if not COMET_ONLY:
    out[sel] = flip[sel]
# soft seam on the axis (2 px blend) outside the glass
seam = (abs(xx - CX) <= 1) & ~inside_glass
if not COMET_ONLY:
    out[seam] = ((im[seam].astype(int) + flip[seam].astype(int)) // 2).astype(np.uint8)
# recolour the right comet: envelope polygon + head circle, dilated
c = g["comet_right"]; h = c["head"]; t = c["tail"]; r = c["radius"]
ang = math.atan2(h[1] - t[1], h[0] - t[0]); nx, ny = -math.sin(ang), math.cos(ang)
m = Image.new("L", (W, W), 0); d = ImageDraw.Draw(m)
d.polygon([(h[0] + r * nx, h[1] + r * ny), tuple(t), (h[0] - r * nx, h[1] - r * ny)], fill=255)
d.ellipse([h[0] - r, h[1] - r, h[0] + r, h[1] + r], fill=255)
m = np.array(m.filter(ImageFilter.MaxFilter(31)).filter(ImageFilter.GaussianBlur(6))) / 255.0
rim_a, rim_b = g["rim"]["ab"]
outside_rim = ((xx - gx) / (rim_a + 2)) ** 2 + ((yy - gy) / (rim_b + 2)) ** 2 > 1
m = m * outside_rim
hsv = np.array(Image.fromarray(out).convert("HSV")).astype(float)
hsv_v = hsv.copy(); hsv_v[..., 0] = 280 / 360 * 255
viol = np.array(Image.fromarray(hsv_v.astype(np.uint8), "HSV").convert("RGB")).astype(float)
if COMET_ONLY:   # recolour the mirrored left comet, then blend it in over the painted right comet
    hsv_f = np.array(Image.fromarray(flip).convert("HSV")).astype(float); hsv_f[..., 0] = 280 / 360 * 255
    viol = np.array(Image.fromarray(hsv_f.astype(np.uint8), "HSV").convert("RGB")).astype(float)
out = (out * (1 - m[..., None]) + viol * m[..., None]).astype(np.uint8)
Image.fromarray(out).save(sys.argv[3]); print("saved", sys.argv[3])
