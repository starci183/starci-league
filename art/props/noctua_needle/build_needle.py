"""noctua_needle: the locked clay prop of Noctua's needle rapier (shape only; Codex paints over the renders). Shape from the Q
icon art/noctua/final/q-needle-thrust.png and her card art/noctua/final/card.jpg: a very thin straight blade, a round cup guard,
a short grip, a small round pommel. Units: guard diameter D = 1. Axis = +X (pommel at the left, point to +X).
  guard: cup disc, outer diameter 1.0, depth 0.25 (concave toward the point), wall 0.04
  blade: length 12.0 D (from the cup floor x 1.24 to the point x 13.24), base width 0.30 (= length / 40), base thickness 0.15,
         linear taper to a sharp point, diamond (rhombus) cross-section
  grip:  0.85 D long (x 0.35..1.20), radius 0.07..0.085; pommel: sphere r 0.16 at x 0.20
Run: "C:/Program Files/Blender Foundation/Blender 4.5/blender.exe" --background --python art/props/noctua_needle/build_needle.py
Writes full-side, seg-tip-0, seg-long-0, seg-tip-tilt (+ -sil.png each) and noctua_needle.blend next to this script;
then in the prop folder: python make_sheet.py turnaround.png full-side.png seg-tip-0.png seg-long-0.png seg-tip-tilt.png"""
import math
import sys
from pathlib import Path

import bmesh
import bpy

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import prop_common as cc  # noqa: E402

BLADE_X0, BLADE_LEN = 1.24, 12.0
BASE_W, BASE_T = BLADE_LEN / 40, 0.15


def blade(bm, s0):
    """Diamond-section blade from fraction s0 of its length (flat cut) to the point."""
    secs = []
    for k in range(25):
        s = s0 + (1 - s0) * k / 24
        w, t = BASE_W * (1 - s) / 2, BASE_T * (1 - s) / 2
        x = BLADE_X0 + BLADE_LEN * s
        secs.append([bm.verts.new(p) for p in ((x, w, 0), (x, 0, t), (x, -w, 0), (x, 0, -t))] if k < 24 else [bm.verts.new((x, 0, 0))])
    for a, b in zip(secs[:-1], secs[1:]):
        for i in range(4):
            j = (i + 1) % 4
            if len(b) == 1:
                bm.faces.new((a[i], a[j], b[0]))
            else:
                bm.faces.new((a[i], a[j], b[j], b[i]))
    bm.faces.new(secs[0][::-1])   # cut end cap (only matters for segments)


def guard(bm):
    out, inn = [], []
    for k in range(13):
        r = 0.5 * k / 12
        out.append((1.20 + 0.25 * (r / 0.5) ** 2, r))
        inn.append((1.24 + 0.25 * (r / 0.5) ** 2, r))
    cc.lathe(bm, out + inn[::-1], 56)


def build():
    steel = cc.clay("clay", 0.6)
    ob = {}
    for name, s0 in (("blade", 0.0), ("seg_long", 0.15), ("seg_tip", 0.45)):
        bm = bmesh.new()
        blade(bm, s0)
        ob[name] = cc.make_obj(name, bm, steel)
    bm = bmesh.new()
    guard(bm)
    ob["guard"] = cc.make_obj("guard", bm, steel, smooth=True)
    bm = bmesh.new()   # grip + pommel as one lathe
    prof = [(0.04, 0)] + [(0.20 - 0.16 * math.cos(math.pi * k / 16), 0.16 * math.sin(math.pi * k / 16)) for k in range(1, 12)]
    prof += [(0.33, 0.07), (0.35, 0.07), (0.78, 0.085), (1.20, 0.075), (1.22, 0.0)]
    cc.lathe(bm, prof, 32)
    ob["grip"] = cc.make_obj("grip", bm, steel, smooth=True)
    return ob


def show(ob, names):
    for k, o in ob.items():
        o.hide_render = k not in names
        o.hide_viewport = k not in names


def pose(ob, names, cx, yaw=0):
    root = bpy.data.objects.get("root") or bpy.data.objects.new("root", None)
    if root.name not in bpy.context.scene.objects:
        bpy.context.scene.collection.objects.link(root)
    for o in ob.values():
        o.parent = root
        o.location = (-cx, 0, 0)
    root.rotation_euler = (0, math.radians(yaw), 0)


def main():
    cc.reset()
    ob = build()
    cc.add_light_and_camera(15)
    x_tip = BLADE_X0 + BLADE_LEN
    full_mid = (0.04 + x_tip) / 2
    show(ob, ("blade", "guard", "grip"))
    pose(ob, None, full_mid)
    cc.shoot(HERE / "full-side.png")
    for name, key, s0, yaw in (("seg-tip-0", "seg_tip", 0.45, 0), ("seg-long-0", "seg_long", 0.15, 0), ("seg-tip-tilt", "seg_tip", 0.45, 30)):
        mid = BLADE_X0 + BLADE_LEN * (s0 + 1) / 2
        show(ob, (key,))
        pose(ob, None, mid, yaw)
        if yaw:
            # same scale as seg-tip-0 so the foreshortening is visible
            sc = 6.6 / 0.92
            cc.shoot(HERE / f"{name}.png", scale=sc)
        else:
            cc.shoot(HERE / f"{name}.png")
    show(ob, ("blade", "guard", "grip"))
    pose(ob, None, full_mid)
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE / "noctua_needle.blend"))


main()
