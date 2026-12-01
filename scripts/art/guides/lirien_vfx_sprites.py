"""Claude's frame for Lirien's painted VFX sprites (docs/ART.md 1 item 3 + 7; owner: hybrid = painted PNG sprites performed
by code). One 1536x1024 sheet, 3x2 cells of 512x512, every piece pointing RIGHT (0 degrees), side view, light from the
upper-left, painted on pure black so the cutter (lirien_vfx_cut.py) can lift it to a transparent PNG:
  shard       - the Q shard: elongated hexagonal bipyramid, long axis horizontal (ivory crystal, normal blend)
  greatshard  - the R shard: the same crystal, broader and heavier (normal blend)
  prism       - the P mark: an upright hexagonal prism lying on its side, pointed ends (normal blend)
  pane        - the E ward: a hexagonal crystal plate seen face-on, long axis horizontal, six equal facets (normal blend)
  impact      - the hit: six identical ivory splinters on 60-degree spokes around a hot core (additive; hexagonal like P)
  trail       - the wake: a thin streak, bright head at the right, tapering to nothing at the left (additive)
Writes <out>/sprites-guide.png + .json (cells, outlines). Usage: python scripts/art/guides/lirien_vfx_sprites.py <out_dir>"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lirien_geo import ACC, ACC2, FONT, GUIDE, INK, dashed, light_arrow, new, r2, save  # noqa: E402

OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)
W, H, C = 1536, 1024, 512
img, d = new(W, H)
data = {"canvas": [W, H], "cell": C, "cells": {}, "check": {}}


def cell(name, col, row):
    x0, y0 = col * C, row * C
    d.rectangle([x0, y0, x0 + C - 1, y0 + C - 1], outline=GUIDE, width=1)
    d.text((x0 + 10, y0 + C - 26), name, fill=INK, font=FONT)
    data["cells"][name] = [x0, y0, x0 + C, y0 + C]
    return (x0 + C / 2, y0 + C / 2)


def bipyramid_side(c, length, half_w, band=(0.32, 0.5)):
    """Side view of a hexagonal bipyramid pointing right: outline + the facet lines (two prism edges show)."""
    x0, x1 = c[0] - length / 2, c[0] + length / 2
    xa, xb = x0 + band[0] * length, x0 + band[1] * length
    out = [(x0, c[1]), (xa, c[1] - half_w), (xb, c[1] - half_w), (x1, c[1]), (xb, c[1] + half_w), (xa, c[1] + half_w), (x0, c[1])]
    d.line(out, fill=ACC2, width=3)
    for yo in (-half_w * 0.5, half_w * 0.5):  # the two near prism edges (cos 60 of the radius)
        d.line([(x0, c[1]), (xa, c[1] + yo), (xb, c[1] + yo), (x1, c[1])], fill=ACC2, width=1)
    dashed(d, (x0 - 20, c[1]), (x1 + 30, c[1]), ACC, 1, 8, 6, arrow=True)
    return out


def dense(poly, step=8):
    pts = []
    for a, b in zip(poly, poly[1:]):
        n = max(1, int(math.dist(a, b) / step))
        pts += [r2((a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n)) for i in range(n)]
    return pts


c = cell("shard", 0, 0)
data["check"]["shard"] = dense(bipyramid_side(c, 400, 62))
c = cell("greatshard", 1, 0)
data["check"]["greatshard"] = dense(bipyramid_side(c, 430, 105, band=(0.3, 0.55)))
c = cell("prism", 2, 0)
# prism: hexagonal column lying along x, pointed ends: outline + the two visible long edges
L, R_, cap = 380, 82, 70
x0, x1 = c[0] - L / 2, c[0] + L / 2
out = [(x0, c[1]), (x0 + cap, c[1] - R_), (x1 - cap, c[1] - R_), (x1, c[1]), (x1 - cap, c[1] + R_), (x0 + cap, c[1] + R_), (x0, c[1])]
d.line(out, fill=ACC2, width=3)
for yo in (-R_ * 0.5, R_ * 0.5):
    d.line([(x0, c[1]), (x0 + cap, c[1] + yo), (x1 - cap, c[1] + yo), (x1, c[1])], fill=ACC2, width=1)
dashed(d, (x0 - 20, c[1]), (x1 + 30, c[1]), ACC, 1, 8, 6, arrow=True)
data["check"]["prism"] = dense(out)
c = cell("pane", 0, 1)
# pane: elongated hexagon face-on (long axis horizontal), six facets from the centre at the six vertices
hx, hy = 210, 150
hexp = [(c[0] + hx, c[1]), (c[0] + hx * 0.55, c[1] - hy), (c[0] - hx * 0.55, c[1] - hy), (c[0] - hx, c[1]), (c[0] - hx * 0.55, c[1] + hy), (c[0] + hx * 0.55, c[1] + hy)]
d.line(hexp + [hexp[0]], fill=ACC2, width=3)
for p in hexp:
    d.line([c, p], fill=ACC2, width=1)
inner = [(c[0] + (p[0] - c[0]) * 0.8, c[1] + (p[1] - c[1]) * 0.8) for p in hexp]
d.line(inner + [inner[0]], fill=ACC2, width=1)
data["check"]["pane"] = dense(hexp + [hexp[0]])
c = cell("impact", 1, 1)
# impact: six identical splinters on 60-degree spokes (Lirien's hexagonal language; coordinator review 2026-11-30)
for k in range(6):
    a = k * math.pi / 3
    tip = (c[0] + 200 * math.cos(a), c[1] + 200 * math.sin(a))
    sideA = (c[0] + 70 * math.cos(a) + 16 * math.cos(a + math.pi / 2), c[1] + 70 * math.sin(a) + 16 * math.sin(a + math.pi / 2))
    sideB = (c[0] + 70 * math.cos(a) - 16 * math.cos(a + math.pi / 2), c[1] + 70 * math.sin(a) - 16 * math.sin(a + math.pi / 2))
    base = (c[0] + 30 * math.cos(a), c[1] + 30 * math.sin(a))
    d.line([base, sideA, tip, sideB, base], fill=ACC2, width=2)
d.ellipse([c[0] - 30, c[1] - 30, c[0] + 30, c[1] + 30], outline=ACC, width=2)
d.text((c[0] - 22, c[1] - 8), "core", fill=ACC, font=FONT)
c = cell("trail", 2, 1)
# trail: taper from nothing (left) to the head (right), head height 40
pts = [(c[0] - 220, c[1]), (c[0] + 200, c[1] - 20), (c[0] + 230, c[1]), (c[0] + 200, c[1] + 20), (c[0] - 220, c[1])]
d.line(pts, fill=ACC, width=2)
dashed(d, (c[0] - 240, c[1]), (c[0] + 245, c[1]), ACC, 1, 8, 6, arrow=True)
light_arrow(d, 20, 30)
d.text((W - 480, 8), "every piece points RIGHT; paint on pure black", fill=INK, font=FONT)
save(img, data, os.path.join(OUT, "sprites-guide.png"))
