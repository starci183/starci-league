"""Draws the exact construction guides that blender_lirien.py computed (vanishing points, horizon, axes, flight paths)
over each "<name>-line.png", writing "<name>-sketch.png". Usage: python scripts/art/guides.py <out_dir>"""
import json
import math
import os
import sys

from PIL import Image, ImageDraw, ImageFont

OUT = sys.argv[1]
ACCENT = (200, 140, 40)
GUIDE = (170, 160, 140)
INK = (60, 54, 44)
FONT = ImageFont.truetype("C:/Windows/Fonts/arial.ttf", 14)


def dashed(d, a, b, col, w=2, dash=12, gap=8, arrow=False):
    L = math.dist(a, b)
    if L < 1:
        return
    ux, uy = (b[0] - a[0]) / L, (b[1] - a[1]) / L
    t = 0
    while t < L:
        e = min(t + dash, L)
        d.line([(a[0] + ux * t, a[1] + uy * t), (a[0] + ux * e, a[1] + uy * e)], fill=col, width=w)
        t = e + gap
    if arrow:
        s = 14
        d.polygon([b, (b[0] - ux * s - uy * s * 0.5, b[1] - uy * s + ux * s * 0.5), (b[0] - ux * s + uy * s * 0.5, b[1] - uy * s - ux * s * 0.5)], fill=col)


for f in sorted(os.listdir(OUT)):
    if not f.endswith(".json"):
        continue
    name = f[:-5]
    line = os.path.join(OUT, name + "-line.png")
    if not os.path.exists(line):
        continue
    g = json.load(open(os.path.join(OUT, f)))
    im = Image.open(line).convert("RGBA")
    W, H = im.size
    ov = Image.new("RGBA", im.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)
    vps = [v for v in (g.get("vp_x"), g.get("vp_x_neg"), g.get("vp_depth")) if v]
    horizontal = [v for v in vps if -5 * H < v[1] < 6 * H]
    if horizontal:
        y = horizontal[-1][1]
        d.line([(0, y), (W, y)], fill=GUIDE + (200,), width=1)
        d.text((8, y - 18), "horizon (from the camera)", fill=GUIDE, font=FONT)
    for key in ("vp_depth", "vp_x", "vp_x_neg", "vp_fall"):
        v = g.get(key)
        if not v:
            continue
        for k in range(11):
            for ty in (0, H):
                d.line([tuple(v), (k * W / 10, ty)], fill=GUIDE + (70,), width=1)
        if -W < v[0] < 2 * W and -H < v[1] < 2 * H:
            d.line([(v[0] - 9, v[1]), (v[0] + 9, v[1])], fill=INK, width=2)
            d.line([(v[0], v[1] - 9), (v[0], v[1] + 9)], fill=INK, width=2)
            d.text((v[0] + 8, v[1] + 4), "VP " + key.replace("vp_", ""), fill=INK, font=FONT)
    if g.get("axis"):
        a, b = g["axis"]
        dashed(d, a, b, ACCENT + (255,), 2)
        d.text((b[0] + 6, b[1]), "prop axis: one straight line through the hand", fill=ACCENT, font=FONT)
    for a, b in g.get("paths", []):
        dashed(d, a, b, ACCENT + (255,), 2, arrow=True)
    if g.get("cut"):
        a, b = g["cut"]
        d.line([tuple(a), tuple(b)], fill=ACCENT + (255,), width=3)
        d.text((b[0] + 6, b[1] - 8), "cut = square bottom", fill=ACCENT, font=FONT)
    # light arrow (the sun comes from the upper-left front)
    d.line([(30, 30), (80, 80)], fill=INK, width=3)
    d.polygon([(88, 88), (72, 82), (82, 72)], fill=INK)
    d.text((24, 8), "L", fill=INK, font=FONT)
    Image.alpha_composite(im, ov).convert("RGB").save(os.path.join(OUT, name + "-sketch.png"))
    print("sketch", name)
