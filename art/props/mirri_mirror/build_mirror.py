"""mirri_mirror: Mirri's hand mirror, the one shared prop (shape only; Codex paints over the renders).
Built from art/mirri/brief.md + scripts/art/guides/mirri_common.py (units: glass semi-axis a = 0.46):
  glass = TRUE ellipse 0.46 x 0.72 (semi-axes); carved silver band out to the outer rim TRUE ellipse 0.57 x 0.83;
  crest ornament on the axis above the rim (amethyst kite between two mirrored volutes); straight turned handle 0.95 long
  (rim bottom y -0.83 to the knob tip y -1.78) with three collars (neck -0.86, middle -1.25, end -1.72) and a small
  pointed amethyst knob. Knob, neck, glass centre and crest sit on ONE straight axis (x = 0) in every view.
Run: "C:/Program Files/Blender Foundation/Blender 4.5/blender.exe" --background --python art/props/mirri_mirror/build_mirror.py
Writes views/<name>.png (transparent, clay) and mirri_mirror.blend next to this script. make_views.py turns them into the plain-background renders."""
import math
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "game_card"))
import prop_common as cc  # noqa: E402  (shared helpers: clay material, light, ortho camera, render; not edited)

GA, GB = 0.46, 0.72            # glass ellipse semi-axes
RA, RB = 0.57, 0.83            # outer rim ellipse semi-axes
NECK = -RB
HANDLE = 0.95
KNOB = NECK - HANDLE           # -1.78, tip of the knob
CREST_Y = RB + 0.09            # crest finial station (mirri_common CREST)
TOP = CREST_Y + 0.12           # highest point of the crest ornament
OY = (TOP + KNOB) / 2          # the whole model is shifted so its middle sits at the origin (pivot for the in-plane tilt)
ZG = 0.0                       # glass plane
BACK = -0.035                  # back face of the frame


def P(x, y, z):
    return (x, y - OY, z)


def ell(s, t, z):
    """Point on the band ellipse family: s = 0 glass edge, 1 outer rim; t = angle."""
    a, b = GA + s * (RA - GA), GB + s * (RB - GB)
    return P(a * math.cos(t), b * math.sin(t), z)


def band(N=192):
    """The silver band: a closed profile swept around the ellipse family (outer outline = the true rim ellipse)."""
    prof = [(0.0, 0.010), (0.05, 0.026), (0.12, 0.034), (0.30, 0.030), (0.70, 0.030), (0.86, 0.040), (0.95, 0.046),
            (1.0, 0.030), (1.0, BACK), (0.0, BACK)]
    bm = bmesh.new()
    rows = []
    for i in range(N):
        t = 2 * math.pi * i / N
        rows.append([bm.verts.new(ell(s, t, z)) for s, z in prof])
    m = len(prof)
    for i in range(N):
        for j in range(m):
            a, b = rows[i][j], rows[i][(j + 1) % m]
            c, d = rows[(i + 1) % N][(j + 1) % m], rows[(i + 1) % N][j]
            bm.faces.new((a, b, c, d))
    return bm


def glass(N=192):
    bm = bmesh.new()
    ring = [bm.verts.new(P(GA * math.cos(2 * math.pi * i / N), GB * math.sin(2 * math.pi * i / N), ZG - 0.002)) for i in range(N)]
    back = [bm.verts.new(P(GA * math.cos(2 * math.pi * i / N), GB * math.sin(2 * math.pi * i / N), BACK + 0.004)) for i in range(N)]
    bm.faces.new(ring)
    bm.faces.new(back[::-1])
    for i in range(N):
        bm.faces.new((ring[i], ring[(i + 1) % N], back[(i + 1) % N], back[i]))
    return bm


def tube(bm, pts, r, n=8, rt=None):
    """Round tube along a polyline (radius r, optional radius taper rt at the end), capped ends."""
    pts = [Vector(p) for p in pts]
    rings = []
    for k, p in enumerate(pts):
        a = pts[max(k - 1, 0)]
        b = pts[min(k + 1, len(pts) - 1)]
        tg = (b - a).normalized()
        ref = Vector((0, 0, 1)) if abs(tg.z) < 0.9 else Vector((1, 0, 0))
        u = tg.cross(ref).normalized()
        v = tg.cross(u).normalized()
        rr = r * (1 - (1 - (rt if rt is not None else 1)) * k / max(len(pts) - 1, 1))
        rings.append([bm.verts.new(p + (u * math.cos(2 * math.pi * q / n) + v * math.sin(2 * math.pi * q / n)) * rr) for q in range(n)])
    for k in range(len(rings) - 1):
        for q in range(n):
            bm.faces.new((rings[k][q], rings[k][(q + 1) % n], rings[k + 1][(q + 1) % n], rings[k + 1][q]))
    bm.faces.new(rings[0][::-1])
    bm.faces.new(rings[-1])


def mirror_x(pts):
    return [(-x, y, z) for x, y, z in pts]


def volute(s, t0, turns=1.25, r0=0.046, dirn=1, steps=30):
    """A carved C-scroll curl lying on the band: spiral in the (tangent, normal) plane at the band point (s, t0)."""
    a, b = GA + s * (RA - GA), GB + s * (RB - GB)
    cx, cy = a * math.cos(t0), b * math.sin(t0)
    tx, ty = -a * math.sin(t0), b * math.cos(t0)
    tl = math.hypot(tx, ty)
    tx, ty = tx / tl, ty / tl
    nx, ny = ty, -tx                      # outward-ish normal
    pts = []
    for k in range(steps + 1):
        f = k / steps
        th = dirn * 2 * math.pi * turns * f
        rr = r0 * (1 - 0.82 * f)
        u, v = rr * math.cos(th) - r0 * 0.0, rr * math.sin(th)
        pts.append(P(cx + tx * u + nx * v, cy + ty * u + ny * v, 0.034 + 0.010))
    return pts


def ornament():
    """Carved relief on the band: a ring of beads on the inner lip and 8 mirrored volute curls (4 per side)."""
    bm = bmesh.new()
    # beads along the middle of the band, symmetric about x = 0 (even count, angle set mirrored)
    n = 40
    for i in range(n):
        t = math.pi / 2 + (i + 0.5) * 2 * math.pi / n
        a, b = GA + 0.5 * (RA - GA), GB + 0.5 * (RB - GB)
        c = P(a * math.cos(t), b * math.sin(t), 0.040)
        tg = Vector((-a * math.sin(t), b * math.cos(t), 0)).normalized()
        big = i % 2 == 0
        sph = bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=6, radius=1.0)
        sc = (0.020, 0.009, 0.012) if big else (0.013, 0.006, 0.009)
        ang = math.atan2(tg.y, tg.x)
        mat = (__import__("mathutils").Matrix.Translation(c) @ __import__("mathutils").Matrix.Rotation(ang, 4, "Z")
               @ __import__("mathutils").Matrix.Diagonal((sc[0], sc[1], sc[2], 1)))
        bmesh.ops.transform(bm, matrix=mat, verts=sph["verts"])
    # volute curls: right side placed at angles (from the +x axis), mirrored to the left in x
    for t0, dirn in ((math.radians(8), 1), (math.radians(40), -1), (math.radians(75), 1), (math.radians(-35), -1),
                     (math.radians(-70), 1), (math.radians(-110), -1)):
        pts = volute(0.52, t0, dirn=dirn)
        tube(bm, pts, 0.0115, 8, rt=0.55)
        tube(bm, mirror_x(pts), 0.0115, 8, rt=0.55)
    return bm


def lathe(profile, seg=48, ysh=0.0):
    """Surface of revolution about the axis x = 0 from (r, y) points, top to bottom; closed at both ends."""
    bm = bmesh.new()
    rings = []
    for r, y in profile:
        rings.append([bm.verts.new(P(r * math.cos(2 * math.pi * q / seg), y + ysh, r * math.sin(2 * math.pi * q / seg))) for q in range(seg)])
    for k in range(len(rings) - 1):
        for q in range(seg):
            bm.faces.new((rings[k][q], rings[k][(q + 1) % seg], rings[k + 1][(q + 1) % seg], rings[k + 1][q]))
    bm.faces.new(rings[0][::-1])
    bm.faces.new(rings[-1])
    return bm


def handle():
    """Straight turned handle: neck collar, baluster, middle collar, baluster, end collar (the knob is its own gem)."""
    pr = [(0.055, NECK + 0.03),
          (0.062, NECK - 0.012), (0.098, NECK - 0.020), (0.108, NECK - 0.032), (0.098, NECK - 0.045), (0.062, NECK - 0.053),
          (0.056, NECK - 0.09), (0.068, NECK - 0.17), (0.074, NECK - 0.26), (0.066, NECK - 0.34), (0.056, NECK - 0.385),
          (0.062, NECK - 0.402), (0.088, NECK - 0.410), (0.096, NECK - 0.42), (0.088, NECK - 0.430), (0.062, NECK - 0.438),
          (0.056, NECK - 0.47), (0.064, NECK - 0.55), (0.066, NECK - 0.64), (0.058, NECK - 0.72), (0.050, NECK - 0.79),
          (0.058, NECK - 0.835), (0.088, NECK - 0.842), (0.096, NECK - 0.853), (0.088, NECK - 0.864), (0.060, NECK - 0.872),
          (0.050, NECK - 0.885)]
    pr = [(r * 1.28, y) for r, y in pr]   # icons show a stouter handle than mirri_common's 0.042 shaft
    return lathe(pr)


def knob():
    """Small pointed amethyst knob, 6 facets, from the end collar to the tip at y = KNOB."""
    pr = [(0.06, NECK - 0.885), (0.074, NECK - 0.905), (0.064, NECK - 0.925), (0.032, NECK - 0.945), (0.0, KNOB)]
    return lathe(pr, seg=6)


def kite(cx, cy, cz, w, h, d):
    """Faceted amethyst kite (bipyramid with 4 side points), centred at (cx, cy, cz)."""
    bm = bmesh.new()
    top = bm.verts.new(P(cx, cy + h * 0.5, cz))
    bot = bm.verts.new(P(cx, cy - h * 0.5, cz))
    mid_y = cy + h * 0.1
    ring = [bm.verts.new(P(cx + w * 0.5, mid_y, cz)), bm.verts.new(P(cx, mid_y, cz + d)), bm.verts.new(P(cx - w * 0.5, mid_y, cz)),
            bm.verts.new(P(cx, mid_y, cz - d * 0.3))]
    for i in range(4):
        bm.faces.new((top, ring[i], ring[(i + 1) % 4]))
        bm.faces.new((bot, ring[(i + 1) % 4], ring[i]))
    return bm


def crest():
    """Crest ornament on the axis above the rim: seat, amethyst kite, two mirrored volute curls."""
    seat = bmesh.new()
    sph = bmesh.ops.create_uvsphere(seat, u_segments=20, v_segments=10, radius=1.0)
    bmesh.ops.transform(seat, matrix=__import__("mathutils").Matrix.Translation(P(0, RB + 0.065, 0.040))
                        @ __import__("mathutils").Matrix.Diagonal((0.078, 0.115, 0.026, 1)), verts=sph["verts"])
    curls = bmesh.new()
    for sgn in (1, -1):
        pts = []
        for k in range(31):
            f = k / 30
            th = -math.pi * 0.15 + 2 * math.pi * 1.3 * f
            rr = 0.068 * (1 - 0.8 * f)
            pts.append(P(sgn * (0.085 + rr * (1 - math.cos(th)) * 0.9 + 0.0), RB + 0.030 + 0.062 + rr * math.sin(th), 0.050))
        tube(curls, pts, 0.013, 8, rt=0.6)
    gem = kite(0, RB + 0.070, 0.062, 0.072, 0.150, 0.026)
    return seat, curls, gem


def build():
    grey, glassm, gemm = cc.clay("silver", 0.60), cc.clay("glass", 0.86), cc.clay("amethyst", 0.30)
    objs = []

    def add(name, bm, mat, smooth=True):
        objs.append(cc.make_obj(name, bm, mat, smooth=smooth))

    add("band", band(), grey)
    add("glass", glass(), glassm, smooth=False)
    add("ornament", ornament(), grey)
    add("handle", handle(), grey)
    add("knob", knob(), gemm, smooth=False)
    seat, curls, gem = crest()
    add("crest_seat", seat, grey)
    add("crest_curls", curls, grey)
    add("crest_gem", gem, gemm, smooth=False)
    # one small amethyst boss on the neck collar's front, on the axis (the icons show a gem at the neck)
    add("neck_gem", kite(0, NECK - 0.040, 0.128, 0.050, 0.100, 0.020), gemm, smooth=False)
    return objs


def pose(objs, yaw=0, roll=0, pitch=0):
    root = bpy.data.objects.get("root") or bpy.data.objects.new("root", None)
    if root.name not in bpy.context.scene.objects:
        bpy.context.scene.collection.objects.link(root)
    for o in objs:
        o.parent = root
    root.rotation_mode = "ZXY"
    root.rotation_euler = (math.radians(pitch), math.radians(yaw), math.radians(roll))   # order Z(roll) X(pitch) Y(yaw)
    root.rotation_mode = "XYZ"


def main():
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    out = Path(args[0]) if args else HERE / "views"
    out.mkdir(parents=True, exist_ok=True)
    cc.reset()
    objs = build()
    cc.add_light_and_camera(3.4)         # model height 2.77 = 81% of the 1024 frame
    root = bpy.data.objects.new("root", None)
    bpy.context.scene.collection.objects.link(root)
    for o in objs:
        o.parent = root
    # name, yaw (about the vertical axis), roll (in plane, counter-clockwise), pitch
    views = [("front-0", 0, 0, 0), ("tilt-20", 0, 20, 0), ("yaw-35", 35, 0, 0), ("yaw-35-tilt-20", 35, 20, 0),
             ("side-90", 90, 0, 0), ("back-180", 180, 0, 0)]
    for name, yaw, roll, pitch in views:
        root.rotation_euler = (math.radians(pitch), math.radians(yaw), math.radians(roll))
        # the object's own order is irrelevant for single-axis views; yaw-35-tilt-20 = yaw about the mirror's own axis, then roll
        if yaw and roll:
            from mathutils import Euler, Matrix
            root.rotation_euler = (Matrix.Rotation(math.radians(roll), 3, "Z") @ Matrix.Rotation(math.radians(yaw), 3, "Y")).to_euler()
        cc.render(out / f"{name}.png")
    root.rotation_euler = (0, 0, 0)
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE / "mirri_mirror.blend"))


main()
