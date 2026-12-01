"""Zooms one of Lirien's v2 icons and its frame together (coordinator review, 2026-11-30: weak at 64 px, the subject must fill
70-85% of the square). A uniform zoom about a point is exactly a longer focal length of the same camera, so every computed
line stays true: the frame's points are transformed by the same affine map, the guide png is redrawn by scaling, and the
painted icon is resampled into <k>-zoom.png for Codex's repaint pass (flat background, stronger emissive cores).
The subject box is the frame's json["check"] points; the zoom makes its larger side FILL of the canvas, centred.
Writes <k>-zoom.png, <k>-zoom-guide.png, <k>-zoom-guide.json. Usage: python lirien_icon_zoom.py <icons_dir> <k> [fill=0.8]"""
import json
import os
import sys

from PIL import Image

D, k = sys.argv[1], sys.argv[2]
FILL = float(sys.argv[3]) if len(sys.argv) > 3 else 0.8
W = 1024
g = json.load(open(os.path.join(D, f"{k}-guide.json")))
pts = [p for line in g["check"].values() for p in line]
x0, y0 = min(p[0] for p in pts), min(p[1] for p in pts)
x1, y1 = max(p[0] for p in pts), max(p[1] for p in pts)
s = FILL * W / max(x1 - x0, y1 - y0)
cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
T = lambda p: [round(W / 2 + (p[0] - cx) * s, 1), round(W / 2 + (p[1] - cy) * s, 1)]


def zoom(im):
    # the source box that maps onto the full canvas
    box = (cx - W / 2 / s, cy - W / 2 / s, cx + W / 2 / s, cy + W / 2 / s)
    return im.transform((W, W), Image.EXTENT, box, Image.BICUBIC, fillcolor=(43, 37, 64))


zoom(Image.open(os.path.join(D, f"{k}.png")).convert("RGB")).save(os.path.join(D, f"{k}-zoom.png"))
zoom(Image.open(os.path.join(D, f"{k}-guide.png")).convert("RGB")).save(os.path.join(D, f"{k}-zoom-guide.png"))
out = dict(g)
out["zoom"] = {"scale": s, "about": [cx, cy], "fill": FILL}
out["check"] = {n: [T(p) for p in line] for n, line in g["check"].items()}
json.dump(out, open(os.path.join(D, f"{k}-zoom-guide.json"), "w"), indent=1)
print(k, "zoom x%.2f about (%.0f, %.0f)" % (s, cx, cy))
