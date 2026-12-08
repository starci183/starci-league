"""game_card: the shared clay prop of one match-UI card (shape only; Codex paints over the renders). Units: card width = 1.
Real proportions from cocos/assets/scripts/ui/card.ts (spec 500 x 700 px per card, k = width / 500) and the card-back image
cocos/assets/resources/skin/card/card-back.png (500 x 700): card 1.0 x 1.4 (5:7), corner radius 36/500 = 0.072, thickness 0.02.
FRONT (+Z): raised rim ring 24/500 = 0.048 wide; art window square 24..476 (0.904) with a raised bezel; title plate
x 24..476, y 490..542 (0.904 x 0.104); type line y 556..584 (thin strip); description box y 598..680 (0.904 x 0.164);
mana gem disc at (54, 54) r 42 (0.084). BACK (-Z): raised rim ring 0.056 wide, a thin inner line at inset 0.082, a ring
r 0.30 and an eight-point star (R 0.232) with a round core, centred; no hero emblem anywhere.
Run: "C:/Program Files/Blender Foundation/Blender 4.5/blender.exe" --background --python art/props/game_card/build_card.py
Writes back-0, back-tilt-15, back-persp-30, back-edge-70, front-0, front-tilt-15 .png and game_card.blend next to this script;
turnaround.png via: python make_sheet.py turnaround.png front-0.png back-0.png front-tilt-15.png back-tilt-15.png back-persp-30.png back-edge-70.png"""
import math
import sys
from pathlib import Path

import bmesh
import bpy

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import prop_common as cc  # noqa: E402

W, H, T = 1.0, 1.4, 0.02
R_OUT = 36 / 500
SLAB = 0.008                 # the core slab spans z -SLAB..+SLAB; relief rises from its faces up to the 0.010 half thickness
U = 1 / 500                  # one spec pixel in card widths


def rrect(w, h, r, n=8, cx=0.0, cy=0.0):
    """Rounded rectangle outline, CCW, 4*(n+1) points (same count for any r so rings stitch)."""
    pts = []
    for ox, oy, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for k in range(n + 1):
            a = math.radians(a0 + 90 * k / n)
            pts.append((cx + ox + r * math.cos(a), cy + oy + r * math.sin(a)))
    return pts


def circle(r, n=48, cx=0.0, cy=0.0):
    return [(cx + r * math.cos(2 * math.pi * i / n), cy + r * math.sin(2 * math.pi * i / n)) for i in range(n)]


def star(r_long, r_short, r_in, n=8):
    pts = []
    for i in range(2 * n):
        a = math.pi / 2 + math.pi * i / n
        r = (r_long if i % 4 == 0 else r_short if i % 2 == 0 else r_in)
        pts.append((r * math.cos(a), r * math.sin(a)))
    return pts


def prism(bm, outer, inner, z0, z1):
    """Solid prism of the outline `outer`, or a ring when `inner` (same point count) is given."""
    n = len(outer)
    ring = lambda pts, z: [bm.verts.new((x, y, z)) for x, y in pts]
    ot, ob = ring(outer, z1), ring(outer, z0)
    if inner is None:
        bm.faces.new(ot)
        bm.faces.new(ob[::-1])
    else:
        it, ib = ring(inner, z1), ring(inner, z0)
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((ot[i], ot[j], it[j], it[i]))
            bm.faces.new((ob[j], ob[i], ib[i], ib[j]))
            bm.faces.new((it[i], it[j], ib[j], ib[i]))
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((ob[i], ob[j], ot[j], ot[i]))


def px(x0, y0, w, h):
    """A spec rect (top-left x, y, size, on the 500 x 700 front) -> centre (cx, cy) and size in card widths."""
    return (x0 + w / 2 - 250) * U, (350 - (y0 + h / 2)) * U, w * U, h * U


def build():
    grey = cc.clay("clay", 0.55)
    dark = cc.clay("clay_panel", 0.42)
    objs = []

    def add(name, bm, mat=grey):
        objs.append(cc.make_obj(name, bm, mat))

    bm = bmesh.new()
    prism(bm, rrect(W, H, R_OUT), None, -SLAB, SLAB)
    add("slab", bm, dark)

    # ---- FRONT, +Z. z0 = slab face
    z0 = SLAB
    bm = bmesh.new()   # rim ring, 24 px wide
    prism(bm, rrect(W, H, R_OUT), rrect(W - 2 * 24 * U, H - 2 * 24 * U, R_OUT * 0.55), z0, z0 + 0.004)
    add("front_rim", bm)
    # art window bezel (square 24..476 at y 24..476): a thin raised ring so the window reads as recessed
    cx, cy, w, h = px(24, 24, 452, 452)
    bm = bmesh.new()
    prism(bm, rrect(w + 10 * U, h + 10 * U, 24 * U, cx=cx, cy=cy), rrect(w - 4 * U, h - 4 * U, 22 * U, cx=cx, cy=cy), z0, z0 + 0.0035)
    add("front_art_bezel", bm)
    # title plate raised block (24..476, 490..542)
    cx, cy, w, h = px(24, 490, 452, 52)
    bm = bmesh.new()
    prism(bm, rrect(w, h, 16 * U, cx=cx, cy=cy), None, z0, z0 + 0.003)
    add("front_title_plate", bm)
    # type line: a thin strip (556..584)
    cx, cy, w, h = px(24, 556, 452, 28)
    bm = bmesh.new()
    prism(bm, rrect(w, h, 8 * U, cx=cx, cy=cy), None, z0, z0 + 0.0015)
    add("front_type_line", bm)
    # description box: a bezel ring (598..680), the box inside stays at slab level
    cx, cy, w, h = px(24, 598, 452, 82)
    bm = bmesh.new()
    prism(bm, rrect(w + 4 * U, h + 4 * U, 16 * U, cx=cx, cy=cy), rrect(w - 6 * U, h - 6 * U, 14 * U, cx=cx, cy=cy), z0, z0 + 0.0025)
    add("front_desc_bezel", bm)
    # mana gem socket on the art window's top-left corner (54, 54, r 42)
    gx, gy = (54 - 250) * U, (350 - 54) * U
    bm = bmesh.new()
    prism(bm, circle(42 * U, 40, gx, gy), None, z0 + 0.0035, z0 + 0.0065)
    add("front_gem", bm)

    # ---- BACK, -Z. z0 = slab face (going down)
    z0 = -SLAB
    bm = bmesh.new()   # rim ring, 28 px wide
    prism(bm, rrect(W, H, R_OUT), rrect(W - 2 * 28 * U, H - 2 * 28 * U, R_OUT * 0.5), z0 - 0.004, z0)
    add("back_rim", bm)
    bm = bmesh.new()   # thin inner border line, inset 41 px
    prism(bm, rrect(W - 2 * 39 * U, H - 2 * 39 * U, 20 * U), rrect(W - 2 * 45 * U, H - 2 * 45 * U, 18 * U), z0 - 0.003, z0)
    add("back_inner_line", bm)
    bm = bmesh.new()   # ring r 150 px, 6 px wide
    prism(bm, circle(153 * U), circle(147 * U), z0 - 0.003, z0)
    add("back_ring", bm)
    bm = bmesh.new()   # eight-point star: long points 116 px, diagonals 84 px
    prism(bm, star(116 * U, 84 * U, 24 * U), None, z0 - 0.0035, z0)
    add("back_star", bm)
    bm = bmesh.new()   # round core
    prism(bm, circle(22 * U, 32), None, z0 - 0.0065, z0)
    add("back_core", bm)
    return objs


def pose(objs, rx=0, ry=0, rz=0):
    root = bpy.data.objects.get("root") or bpy.data.objects.new("root", None)
    if root.name not in bpy.context.scene.objects:
        bpy.context.scene.collection.objects.link(root)
    for o in objs:
        o.parent = root
    root.rotation_euler = (math.radians(rx), math.radians(ry), math.radians(rz))


def main():
    cc.reset()
    objs = build()
    cc.add_light_and_camera(H / 0.6)   # card height 1.4 = 60% of the 1024 frame
    views = [("front-0", 0, 0, 0), ("front-tilt-15", 0, 0, 15), ("back-0", 0, 180, 0), ("back-tilt-15", 0, 180, 15),
             ("back-persp-30", 12, 150, 0), ("back-edge-70", 12, 110, 0)]
    for name, rx, ry, rz in views:
        pose(objs, rx, ry, rz)
        cc.render(HERE / f"{name}.png")
    pose(objs)
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE / "game_card.blend"))


main()
