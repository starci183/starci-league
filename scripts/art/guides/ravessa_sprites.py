"""Frames of Ravessa's VFX sprite sheets (docs/ART.md section 1 item 3: painted PNG sprites performed by code). Every sprite
is constructed in its own cell, pointing RIGHT (0 degrees) along the cell's centre line, so the code only rotates it:
- solid sheet (painted on flat magenta #FF00FF, keyed out to alpha): kunai (the weapon sheet's front view, exact
  proportions), leaf-blade (passive; a vesica of two equal arcs, steel edge band), smoke (E afterimage wisp, head right).
- light sheet (painted on pure black, used additively): petal (R; the SAME crescent as the lotus frame's petal, two arcs
  meeting at both ends), slash (a thin crescent cut), trail (a tapered streak, bright head right), glow (a soft round bloom
  with a 4-point star), strike (the enemy's pale thrust, tip right).
Cells are 1536 x 1024 sheets on a 3 x 2 / 4 x 2 grid; the json lists every cell box, its centre line and the contour.
Usage: python scripts/art/guides/ravessa_sprites.py <out_dir>"""
import math
import os
import sys

from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(__file__))
import ravessa_frame as F  # noqa: E402

OUT = sys.argv[1]
SW, SH = 1536, 1024
MAG = (255, 0, 255)


def vesica(cx, cy, length, half_w, n=24):
    pts = []
    for side in (1, -1):
        for i in range(n + 1):
            s = i / n
            pts.append((cx + (0.5 - s) * length, cy + side * half_w * math.sin(math.pi * s)))
    return pts[: n + 1], pts[n + 1:]


def crescent(x0, x1, cy, bow_out, bow_in, n=32):
    """Two arcs from (x0, cy) to (x1, cy), bulging up by bow_out and bow_in: the petal/slash shape, pointing right."""
    o = [(x0 + (x1 - x0) * i / n, cy - bow_out * math.sin(math.pi * i / n)) for i in range(n + 1)]
    q = [(x0 + (x1 - x0) * i / n, cy - bow_in * math.sin(math.pi * i / n)) for i in range(n + 1)]
    return o, q


def cell_box(d, box, name, col):
    d.rectangle(box, outline=col, width=1)
    cy = (box[1] + box[3]) / 2
    F.dashed(d, (box[0] + 6, cy), (box[2] - 6, cy), fill=F.AXIS, width=1, n=40)
    d.text((box[0] + 8, box[1] + 6), name + "  (points right ->)", fill=col)


def solid_sheet():
    img = Image.new("RGB", (SW, SH), MAG)
    d = ImageDraw.Draw(img)
    cells, contours = {}, []
    # kunai: one wide row, 1400 px long, front view (flat, blade facing us), tip right
    box = (40, 40, 1496, 400)
    cell_box(d, box, "kunai", (255, 255, 255))
    L, cx, cy = 1300.0, 768, 220
    tip = cx + L / 2

    def Q(s, w):
        return (tip - s * L, cy - w * L)

    blade = [Q(0, 0), Q(F.K_WIDE, F.K_WIDE_W), Q(F.K_BASE, F.K_BASE_W), Q(F.K_BASE, -F.K_BASE_W), Q(F.K_WIDE, -F.K_WIDE_W), Q(0, 0)]
    d.line(blade, fill=(0, 0, 0), width=3)
    d.line([Q(0, 0), Q(F.K_WIDE, 0), Q(F.K_BASE, 0)], fill=(0, 0, 0), width=1)
    d.line([Q(F.K_WIDE, F.K_WIDE_W), Q(F.K_WIDE, 0), Q(F.K_WIDE, -F.K_WIDE_W)], fill=(0, 0, 0), width=1)
    for s0, s1, r in (F.K_COLLAR1, F.K_GRIP, F.K_COLLAR2):
        d.rectangle([Q(s1, r)[0], Q(s1, r)[1], Q(s0, -r)[0], Q(s0, -r)[1]], outline=(0, 0, 0), width=2)
    rc = Q(F.K_RING_C, 0)
    for rr in (F.K_RING_R, F.K_RING_IN):
        d.ellipse([rc[0] - rr * L, rc[1] - rr * L, rc[0] + rr * L, rc[1] + rr * L], outline=(0, 0, 0), width=2)
    cells["kunai"] = {"box": box, "tip": Q(0, 0), "pommel": Q(F.K_RING_C + F.K_RING_R, 0), "length_px": L}
    contours.append({"name": "kunai blade", "pts": F.dense(blade, 14), "tol": 8})
    # leaf-blade: a vesica 640 x 2*150, stem stub on the left, steel edge band 14 px inside the outline
    box = (40, 440, 760, 984)
    cell_box(d, box, "leaf-blade", (255, 255, 255))
    a, b = vesica(400, 712, 620, 150)
    d.line(a, fill=(0, 0, 0), width=3)
    d.line(b, fill=(0, 0, 0), width=3)
    a2, b2 = vesica(400, 712, 590, 134)
    d.line(a2, fill=(60, 60, 60), width=1)
    d.line(b2, fill=(60, 60, 60), width=1)
    d.line([(90, 712), (60, 712)], fill=(0, 0, 0), width=4)
    d.line([(90, 712), (710, 712)], fill=(60, 60, 60), width=1)
    cells["leaf"] = {"box": box, "tip": (710, 712), "stem": (60, 712)}
    contours.append({"name": "leaf outline", "pts": F.dense(a + b[::-1], 14), "tol": 8})
    # smoke: a wisp of shadow, head (dense) right, tail (thin, frayed) left, inside an ellipse envelope
    box = (800, 440, 1496, 984)
    cell_box(d, box, "smoke wisp", (255, 255, 255))
    env = [(1148 + 320 * math.cos(u), 712 + 200 * math.sin(u) * (0.35 + 0.65 * (1 + math.cos(u)) / 2)) for u in [i / 48 * 2 * math.pi for i in range(49)]]
    d.line(env, fill=(0, 0, 0), width=2)
    cells["smoke"] = {"box": box, "head": (1468, 712)}
    return img, {"cells": cells, "contours": contours, "background": "#FF00FF"}


def light_sheet():
    img = Image.new("RGB", (SW, SH), (0, 0, 0))
    d = ImageDraw.Draw(img)
    cells, contours = {}, []
    W_ = (200, 200, 200)
    # petal: the lotus petal crescent (outer bow 0.42, inner bow 0.18 of its length), 700 px long
    box = (40, 40, 760, 480)
    cell_box(d, box, "petal (R)", W_)
    o, q = crescent(60, 740, 380, 0.42 * 680 * 0.5, 0.18 * 680 * 0.5)
    d.line(o, fill=(255, 255, 255), width=3)
    d.line(q, fill=(255, 255, 255), width=3)
    cells["petal"] = {"box": box, "tip": (740, 380), "root": (60, 380)}
    contours.append({"name": "petal", "pts": F.dense(o, 14) + F.dense(q, 14), "tol": 10})
    # slash: thin crescent cut, 700 px, bow 120 / 96
    box = (800, 40, 1496, 480)
    cell_box(d, box, "slash", W_)
    o, q = crescent(820, 1476, 360, 120, 96)
    d.line(o, fill=(255, 255, 255), width=3)
    d.line(q, fill=(255, 255, 255), width=3)
    cells["slash"] = {"box": box, "ends": [(820, 360), (1476, 360)]}
    contours.append({"name": "slash", "pts": F.dense(o, 14) + F.dense(q, 14), "tol": 10})
    # trail: tapered streak, head (60 px tall) right, fading to a point left
    box = (40, 520, 760, 740)
    cell_box(d, box, "trail", W_)
    tr = [(60, 630), (740, 600), (740, 660), (60, 630)]
    d.line(tr, fill=(255, 255, 255), width=2)
    cells["trail"] = {"box": box, "head": (740, 630)}
    # strike: the enemy's pale thrust (a long thin spear of light), tip right
    box = (40, 780, 760, 984)
    cell_box(d, box, "strike (enemy, pale gold)", W_)
    st = [(60, 870), (700, 870), (740, 882), (700, 894), (60, 894)]
    d.line(st, fill=(255, 255, 255), width=2)
    cells["strike"] = {"box": box, "tip": (740, 882)}
    # glow: soft round bloom r 200 with a thin 4-point star; centre of the cell
    box = (800, 520, 1496, 984)
    cell_box(d, box, "glow + 4-point star", W_)
    c = (1148, 752)
    d.ellipse([c[0] - 200, c[1] - 200, c[0] + 200, c[1] + 200], outline=(120, 120, 120), width=1)
    for ang in (0, math.pi / 2):
        d.line([(c[0] - 210 * math.cos(ang), c[1] - 210 * math.sin(ang)), (c[0] + 210 * math.cos(ang), c[1] + 210 * math.sin(ang))], fill=(255, 255, 255), width=1)
    cells["glow"] = {"box": box, "centre": c, "radius": 200}
    return img, {"cells": cells, "contours": contours, "background": "#000000"}


for name, fn in (("sprites-solid", solid_sheet), ("sprites-light", light_sheet)):
    img, data = fn()
    data.update(piece=f"ravessa vfx {name}", size=[SW, SH])
    F.save(img, data, OUT, name)
