"""Cinderclaw Magma Shell (skill E), locked clay prop (shape only): 8 overlapping curved basalt plates spiralling round a
rounded-square open centre about one card (1.0 unit) wide. Plates are 0.10 thick (~12% of the ~0.8 ring radius), each a
curved wedge with a ridged, toothed outer edge, head thick and tail thin so every plate's tail slides under the next
plate's head like roof tiles. Alternating greys so each plate reads. Units: card width = 1.
Run: "C:/Program Files/Blender Foundation/Blender 4.5/blender.exe" --background --python art/props/cinderclaw_shell/build_shell.py
Writes front-0.png, closing.png and cinderclaw_shell.blend next to this script (turnaround via cc_sheet.py)."""
import math
import sys
from pathlib import Path

import bmesh
import bpy

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent.parent / "style-test/heroes/cinderclaw/vfx/blender"))
import cc_common as cc  # noqa: E402

N, SPAN = 8, 100           # plates, degrees each plate covers (spacing 45, so 55 deg overlap with the next)
HALF, EXP = 0.55, 4.0      # open centre: superellipse half-width and exponent (rounded square, 1.1 across)
R_OUT, THICK = 0.95, 0.11  # outer radius (diameter 1.9), plate head height


def r_in(a):
    c, s = abs(math.cos(a)), abs(math.sin(a))
    return HALF / (c ** EXP + s ** EXP) ** (1 / EXP)


def plate(bm, a0, spread=1.0, nu=24, nv=6):
    """One curved wedge starting at angle a0 (deg). spread scales every radius (closing view)."""
    top, bot = [], []
    for i in range(nu + 1):
        u = i / nu
        a = math.radians(a0 + SPAN * u)
        ri = r_in(a)
        ro = R_OUT - (R_OUT - ri - 0.05) * 0.92 * u ** 1.5 + 0.022 * (abs((u * 5) % 1 - 0.5) - 0.25) * (1 - u)   # tail tapers to a point curling inward
        h = THICK * (1 - 0.65 * u ** 1.5) * min(1, 0.55 + 4 * u)                  # head thick, tail thin
        rt, rb = [], []
        for j in range(nv + 1):
            v = j / nv
            r = (ri + (ro - ri) * v) * spread
            z = h * (0.4 + 0.6 * math.sin(math.pi * min(1, v * 1.15) * 0.5 + 0.0) ** 0.8 * (1 - 0.35 * v)) \
                + 0.012 * max(0, math.sin(v * math.pi * 4 - 0.6)) * (v > 0.35)    # ridges along the outer half
            x, y = r * math.cos(a), r * math.sin(a)
            rt.append(bm.verts.new((x, y, z)))
            rb.append(bm.verts.new((x, y, 0)))
        top.append(rt)
        bot.append(rb)
    for i in range(nu):
        for j in range(nv):
            bm.faces.new((top[i][j], top[i + 1][j], top[i + 1][j + 1], top[i][j + 1]))
            bm.faces.new((bot[i][j], bot[i][j + 1], bot[i + 1][j + 1], bot[i + 1][j]))
    for i in range(nu):
        bm.faces.new((top[i][0], bot[i][0], bot[i + 1][0], top[i + 1][0]))
        bm.faces.new((top[i][nv], top[i + 1][nv], bot[i + 1][nv], bot[i][nv]))
    for j in range(nv):
        bm.faces.new((top[0][j], top[0][j + 1], bot[0][j + 1], bot[0][j]))
        bm.faces.new((top[nu][j], bot[nu][j], bot[nu][j + 1], top[nu][j + 1]))


def build(spread):
    for o in list(bpy.data.objects):
        if o.type == "MESH":
            bpy.data.objects.remove(o)
    mats = [cc.clay("plate_a", 0.66), cc.clay("plate_b", 0.44)]
    objs = []
    for i in range(N):
        bm = bmesh.new()
        plate(bm, i * 360 / N, spread)
        ob = cc.make_obj(f"plate_{i}", bm, mats[i % 2], smooth=True)
        objs.append(ob)
        ob.location.z = 0.0
    return objs


def main():
    cc.reset()
    cam = cc.add_light_and_camera(2.4)
    outs = []
    for name, spread, rot, scale in (("front-0", 1.0, 0, 2.4), ("closing", 1.35, -40, 3.2)):
        objs = build(spread)
        for o in objs:
            o.rotation_euler = (0, 0, math.radians(rot))
        cam.data.ortho_scale = scale
        p = HERE / f"{name}.png"
        cc.render(p)
        outs.append(p)
    # saved scene = the front (board) state
    objs = build(1.0)
    cam.data.ortho_scale = 2.4
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE / "cinderclaw_shell.blend"))


main()
