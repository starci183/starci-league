"""Lirien's 4 CURRENT skill icons rebuilt in real 3D so the construction sketch matches them (owner, 2026-11-30:
"y chang như bộ skills hiện tại"). Every piece is placed by its position in the current icon (screen pixels of the
1024 px icon) and a depth: a camera ray through that pixel gives the 3D point, so the render lands on the same spot while
perspective, axes and light are real. Ivory crystal.

Run: blender -b -P scripts/art/blender_icons_match.py -- <out_dir> [q|e|r|p|all]
Writes <out>/match-<k>-line.png, match-<k>-lit.png, match-<k>.json (guides for scripts/art/guides.py).
"""
import math
import os
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import blender_lirien as L  # noqa: E402  (scene, materials, solids, render helpers)

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
L.OUT = ARGS[0] if ARGS else L.OUT
PART = ARGS[1] if len(ARGS) > 1 else "all"
CAM = Vector((0, -10, 0))
TAN = 18 / 50  # half sensor / lens of a 50 mm lens on a 36 mm sensor


def at(sx, sy, depth=10.0):
    """The 3D point that projects to pixel (sx, sy) of a 1024 px square render, `depth` in front of the camera."""
    nx, ny = (sx / 1024 - 0.5) * 2, (0.5 - sy / 1024) * 2
    return CAM + Vector((nx * depth * TAN, depth, ny * depth * TAN))


def crystal_between(name, a, b, da, db, width_px, mat, sides=6, mid=0.55, twist=0.3):
    """A shard from screen point a (tail) to b (tip) at depths da, db; its belt is `width_px` wide on screen."""
    pa, pb = at(*a, da), at(*b, db)
    c = pa + (pb - pa) * mid
    radius = width_px / 1024 * 2 * ((da + db) / 2) * TAN / 2
    return L.shard(name, c, pb - pa, (pb - pa).length, radius, sides, 1 - mid, twist, mat)


def setup():
    L.reset()
    L.camera(tuple(CAM), tuple(CAM + Vector((0, 1, 0))), lens=50)
    return L.mat("crystal", (1.0, 0.97, 0.9, 1), transmission=0.55, rough=0.12)


def match_q():
    m = setup()
    big = [((370, 476), (860, 76)), ((500, 636), (960, 256)), ((490, 880), (956, 496))]
    paths = []
    for i, (a, b) in enumerate(big):
        crystal_between(f"big{i}", a, b, 9.6, 10.4, 230, m, 6, 0.5, 0.2 + i)
        paths.append([L.project(at(*(a[0] - (b[0] - a[0]) * 0.8, a[1] - (b[1] - a[1]) * 0.8), 9.0)), L.project(at(*b, 10.4))])
    small = [(230, 350), (220, 524), (180, 724), (340, 816), (470, 256), (390, 286), (520, 472), (636, 126), (794, 264),
             (848, 492), (552, 704), (850, 740), (680, 836), (504, 944), (370, 644)]
    d = Vector((490, -400)).normalized()
    for i, (x, y) in enumerate(small):
        crystal_between(f"s{i}", (x - d.x * 34, y - d.y * 34), (x + d.x * 34, y + d.y * 34), 12, 12, 26, m, 4, 0.5, i)
    L.render_still("match-q", {"paths": paths})


def match_e():
    m = setup()
    ice = L.mat("ice", (1.0, 0.97, 0.9, 1), transmission=0.7, rough=0.08, alpha=0.45)
    ice.surface_render_method = "BLENDED"
    # the crystal: ONE big low-poly mass with the outline of the current icon (left edge diagonal through the hit point,
    # widening down to the bottom, filling the right side); big triangle facets each facing its own way
    outline = [(770, -20), (1060, -20), (1060, 1060), (400, 1060), (470, 900), (548, 720), (596, 516), (640, 330), (705, 130)]
    L.faceted_mass("crystal_mass", outline, lambda x, y, d: at(x, y, 10.8 + d), 190, 0.35, 1.6, 7, ice)
    # Lirien inside the crystal: a real MPFB2 body, arms lowered, seen through the ice
    feet = at(830, 1090, 11.9)
    head_px = 520
    body, rig = L.mpfb_human((feet.x, feet.y, feet.z), 1.15 * (head_px / 1024 * 2 * 11.6 * TAN), 0.0,
                 {"upperarm01.L": (0, 0, -18), "upperarm01.R": (0, 0, 18), "lowerarm01.L": (0, 0, -10), "lowerarm01.R": (0, 0, 10)}, L.mat("ivory", L.IVORY, rough=0.6), see_through=True)
    L.queen_dress(body, rig, L.mat("ivory", L.IVORY, rough=0.6), L.mat("crystal", (1.0, 0.97, 0.9, 1), transmission=0.55, rough=0.12), see_through=True)
    hit = at(596, 516, 10.0)
    src, out = at(6, 80, 10.0), at(6, 980, 10.0)
    L.rod("beam_in", src, hit, 0.06, L.mat("violet", (0.7, 0.45, 0.95, 1), emit=(0.75, 0.5, 1, 1), strength=8))
    L.rod("beam_out", hit, out, 0.06, L.mat("ivorylight", L.IVORY, emit=(1, 0.95, 0.85, 1), strength=8))
    L.render_still("match-e", {"paths": [[L.project(src), L.project(hit)], [L.project(hit), L.project(out)]]})


def match_r():
    m = setup()
    focus = Vector((740, 780))
    sources = [(40, 40, 330), (130, 20, 260), (230, 40, 300), (20, 250, 280), (80, 330, 240), (420, 160, 260),
               (20, 450, 300), (150, 470, 240), (330, 300, 250), (480, 380, 220), (560, 400, 200), (640, 380, 180),
               (700, 420, 150), (840, 380, 140), (920, 520, 120), (300, 700, 220), (260, 880, 200), (520, 560, 200)]
    paths = []
    for i, (x, y, ln) in enumerate(sources):
        d = (focus - Vector((x, y))).normalized()
        tip = (x + d.x * ln, y + d.y * ln)
        depth = 10.5 + (i % 4) * 0.6
        crystal_between(f"sp{i}", (x, y), tip, depth, depth, max(24, ln * 0.18), m, 6, 0.6, i)
        if i % 4 == 0:
            paths.append([L.project(at(x, y, depth)), L.project(at(*(focus.x - d.x * 60, focus.y - d.y * 60), depth))])
    armour = L.mat("armour", (0.55, 0.57, 0.62, 1), rough=0.35)
    for i, (x, y, h) in enumerate([(600, 1000, 300), (720, 950, 200), (860, 1000, 310), (950, 950, 200)]):
        foot = at(x, y, 10.2)
        L.soldier(f"sol{i}", (foot.x, foot.y, foot.z), (h / 1024 * 2 * 10.2 * TAN) / 1.75, armour)
    L.render_still("match-r", {"paths": paths})


def match_p():
    m = setup()
    a, b = at(386, 876, 10.0), at(676, 116, 10.0)
    L.prism("prism", (a + b) / 2, b - a, (b - a).length, 330 / 1024 * 2 * 10 * TAN / 2, 6, 0.3, 0.5, m)
    for i, (x, y) in enumerate([(786, 176), (820, 436), (732, 706), (276, 376), (210, 596), (248, 806)]):
        crystal_between(f"f{i}", (x - 22, y + 34), (x + 22, y - 34), 10, 10, 26, m, 4, 0.5, i)
    crack = [L.project(at(330, 560, 9.5)), L.project(at(760, 520, 9.5))]
    L.render_still("match-p", {"paths": [[L.project(a), L.project(b)]], "axis": crack})


if __name__ == "__main__":
    for k, fn in {"q": match_q, "e": match_e, "r": match_r, "p": match_p}.items():
        if PART in (k, "all"):
            fn()
    print("DONE")
