"""Frames of Malus's VFX sprite sheets for the three candidate VFX sets (owner, 2026-12-02: V1 orchard gouache, V2 living
growth, V3 seasons light). Every sprite is constructed in its own cell; directional pieces point RIGHT (0 degrees) along the
cell's dashed centre line, upright pieces (dome, tree, apple) stand on the cell's base line. The code only moves, rotates,
scales, fades and reveals them (docs/VFX.md, docs/ART.md section 7).
- solid sheets are painted on flat magenta #FF00FF (keyed to alpha by malus_vfx_cut.py),
- light sheets on pure black #000000 (alpha = brightness, drawn additively).
Writes <out>/<sheet>-guide.png and <out>/sheets.json (every cell box and name).
Usage: python scripts/art/guides/malus_vfx_sheets.py <out_dir>"""
import json
import math
import os
import sys

from PIL import Image, ImageDraw

OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)
SW, SH = 1536, 1024

# sheet -> (background kind, [(name, box, shape hint)])
# shape hints: "dir" = a directional piece (tip right), "up" = upright on the base line, "round" = radial,
#              "dome" = a true half circle on the base line, "strip" = a long tapered strip, thick end left.
SHEETS = {
    "light": ("light", [
        ("glow", (0, 0, 512, 512), "round"),
        ("trail", (512, 0, 1024, 512), "dir"),
        ("seed", (1024, 0, 1536, 512), "dir"),
        ("burst", (0, 512, 512, 1024), "round"),
        ("leafglow", (512, 512, 1024, 1024), "dir"),
        ("pollen", (1024, 512, 1536, 1024), "dir"),
    ]),
    "a": ("solid", [
        ("apple", (0, 0, 512, 512), "up"),
        ("pest", (512, 0, 1024, 512), "dir"),
        ("leaf", (1024, 0, 1536, 512), "dir"),
        ("petal", (0, 512, 512, 1024), "dir"),
        ("blossom", (512, 512, 1024, 1024), "round"),
        ("lash", (1024, 512, 1536, 1024), "dir"),
    ]),
    "b": ("solid", [
        ("root", (0, 0, 512, 512), "dir"),
        ("rootburst", (512, 0, 1024, 512), "dir"),
        ("coil", (1024, 0, 1536, 512), "dir"),
        ("dome", (0, 512, 1024, 1024), "dome"),
        ("tree", (1024, 512, 1536, 1024), "up"),
    ]),
    "v2": ("solid", [
        ("vine", (0, 0, 1536, 256), "strip"),
        ("rootstrip", (0, 256, 1536, 512), "strip"),
        ("unfurl", (0, 512, 384, 1024), "dir"),
        ("bud", (384, 512, 768, 1024), "dir"),
        ("bloom", (768, 512, 1152, 1024), "round"),
        ("tree", (1152, 512, 1536, 1024), "up"),
    ]),
    # greyscale pieces (owner 2026-12-02 upgrade): painted in values only on black, coloured in game by a gradient map
    # (vfx/fx/gradient.ts, ramps from art/malus/style.json); "tile" strips repeat seamlessly left to right (UV-scrolling trails).
    "grey": ("light", [
        ("flowsap", (0, 0, 1536, 256), "tile"),
        ("flowfibre", (0, 256, 1536, 512), "tile"),
        ("petalg", (0, 512, 256, 1024), "dir"),
        ("mote", (256, 512, 512, 1024), "round"),
        ("wisp", (512, 512, 768, 1024), "dir"),
        ("spark", (768, 512, 1024, 1024), "round"),
        ("glowg", (1024, 512, 1280, 1024), "round"),
        ("streakg", (1280, 512, 1536, 1024), "dir"),
    ]),
    "v3": ("light", [
        ("petal", (0, 0, 384, 512), "dir"),
        ("blossom", (384, 0, 768, 512), "round"),
        ("beam", (768, 0, 1152, 512), "dir"),
        ("root", (1152, 0, 1536, 512), "dir"),
        ("dome", (0, 512, 1024, 1024), "dome"),
        ("tree", (1024, 512, 1536, 1024), "up"),
    ]),
}


def dashed(d, a, b, fill, n=30):
    for i in range(n):
        if i % 2:
            continue
        t0, t1 = i / n, (i + 1) / n
        d.line([(a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0), (a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1)], fill=fill, width=1)


def draw(sheet, kind, cells):
    bg = (255, 0, 255) if kind == "solid" else (0, 0, 0)
    guide = (40, 40, 40) if kind == "solid" else (110, 110, 110)
    img = Image.new("RGB", (SW, SH), bg)
    d = ImageDraw.Draw(img)
    for name, (x0, y0, x1, y1), hint in cells:
        d.rectangle((x0 + 2, y0 + 2, x1 - 3, y1 - 3), outline=guide, width=1)
        w, h = x1 - x0, y1 - y0
        cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
        m = 0.12 * min(w, h)
        if hint in ("dir", "strip"):
            dashed(d, (x0 + 10, cy), (x1 - 10, cy), guide, 40)
            d.polygon([(x1 - 14, cy), (x1 - 30, cy - 8), (x1 - 30, cy + 8)], outline=guide)
            # the envelope: a soft taper from the left end to the tip
            hw = (h / 2 - m) * (0.45 if hint == "strip" else 0.7)
            top = [(x0 + m + (w - 2 * m) * s, cy - hw * math.sin(math.pi * min(1, 0.15 + s) ) * (1 - 0.6 * s)) for s in [i / 20 for i in range(21)]]
            bot = [(p[0], 2 * cy - p[1]) for p in top]
            d.line(top, fill=guide, width=1)
            d.line(bot, fill=guide, width=1)
        elif hint == "tile":
            dashed(d, (x0 + 10, cy), (x1 - 10, cy), guide, 60)
            d.line([(x0 + 4, cy - h * 0.3), (x0 + 4, cy + h * 0.3)], fill=guide)
            d.line([(x1 - 5, cy - h * 0.3), (x1 - 5, cy + h * 0.3)], fill=guide)
        elif hint == "round":
            r = min(w, h) / 2 - m
            d.ellipse((cx - r, cy - r, cx + r, cy + r), outline=guide, width=1)
            d.line([(cx - 10, cy), (cx + 10, cy)], fill=guide)
            d.line([(cx, cy - 10), (cx, cy + 10)], fill=guide)
        elif hint == "dome":
            r = min(w / 2, h) - 2 * m
            base = y1 - m
            d.line([(cx - r - 20, base), (cx + r + 20, base)], fill=guide, width=1)
            d.arc((cx - r, base - r, cx + r, base + r), 180, 360, fill=guide, width=1)
        elif hint == "up":
            base = y1 - m
            d.line([(x0 + m, base), (x1 - m, base)], fill=guide, width=1)
            dashed(d, (cx, base), (cx, y0 + m), guide, 30)
            d.polygon([(cx, y0 + m - 4), (cx - 8, y0 + m + 12), (cx + 8, y0 + m + 12)], outline=guide)
        label = f"{name}  ({'tileable: the right edge continues into the left edge' if hint == 'tile' else 'points right ->' if hint in ('dir', 'strip') else 'stands on the base line' if hint in ('up', 'dome') else 'centred'})"
        d.text((x0 + 10, y0 + 8), label, fill=guide)
    img.save(os.path.join(OUT, f"{sheet}-guide.png"))


for sheet, (kind, cells) in SHEETS.items():
    draw(sheet, kind, cells)
json.dump({s: {"kind": k, "cells": [{"name": n, "box": b, "hint": h} for n, b, h in c]} for s, (k, c) in SHEETS.items()},
          open(os.path.join(OUT, "sheets.json"), "w"), indent=1)
print("ok", list(SHEETS))
