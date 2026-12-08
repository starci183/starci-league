"""noctua_wing: the locked clay prop of Noctua's moth wings (shape only; Codex paints over the renders). Shape from her card
(art/noctua/final/card.jpg), the P icon (owl-eye spot) and the R mockup (art/noctua/vfx/mockup/fx-r.png).
ONE LEFT-side pair: root at x = 0 (right edge of the view), tips toward -X; the partner is the same mesh with x -> -x.
Units: forewing radius R = 1 (root to the farthest edge).
  forewing: broad rounded fan, polar from the root, angles -28..+72 deg from -X, R 1.0, 5 scallops on the trailing edge, z 0.016..0.044
  hindwing: smaller lobe below, angles -88..-10 deg, R 0.66, 4 scallops, z -0.020..0.020, overlapped by the forewing
  eye spot: on the forewing at 0.58 R from the root along 26 deg: raised ring r 0.118..0.150, gap, inner disc r 0.088, true circles (64 segments)
  veins: 0.008 wide, 0.006 high, radiating from the root on both wings, interrupted at the eye spot
  moth: the pair scaled 0.5 about a slim body (thorax + tapered abdomen + head) with two feathery antennae
Run: "C:/Program Files/Blender Foundation/Blender 4.5/blender.exe" --background --python art/props/noctua_wing/build_wing.py
Writes left-0, left-open-tilt, pair-0, moth-0, moth-30 (+ -sil.png each) and noctua_wing.blend next to this script;
then: python make_sheet.py turnaround.png left-0.png left-open-tilt.png pair-0.png moth-0.png moth-30.png"""
import math
import sys
from pathlib import Path

import bmesh
import bpy

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import prop_common as cc  # noqa: E402

D = math.radians
EYE_R, EYE_DIR, EYE_C = 0.58, 26.0, None


def lobe(pa, pb, R, skew, p, k, s0, amp):
    """Polar outline r(phi) of one wing lobe (phi in degrees from -X toward +Y); r = 0 at both ends (the root)."""
    def raw(phi):
        u = (phi - pa) / (pb - pa)
        u = min(max(u, 0.0), 1.0)
        r = math.sin(math.pi * u) ** p * (1 + skew * (0.5 - u))
        if u > s0:   # scallops: round bulges with a notch between
            v = (u - s0) / (1 - s0)
            fade = math.sin(math.pi * min(v * 4, 1) / 2) * math.cos(math.pi * max(v - 0.85, 0) / 0.15 / 2) if v < 1 else 0
            r *= 1 - amp * (1 - abs(math.sin(math.pi * k * v))) * fade
        return r
    peak = max(raw(pa + (pb - pa) * i / 400) for i in range(401))
    return lambda phi: R * raw(phi) / peak


FORE = (-28.0, 72.0)
HIND = (-88.0, -10.0)
fore_r = lobe(*FORE, 1.0, 0.25, 0.42, 5, 0.40, 0.085)
hind_r = lobe(*HIND, 0.66, -0.15, 0.45, 4, 0.40, 0.09)


def outline(rf, ph, n=180):
    """CCW polygon, root first, then around the lobe (x negative = toward -X)."""
    pts = [(0.0, 0.0)]
    for i in range(1, n):
        phi = ph[0] + (ph[1] - ph[0]) * i / n
        r = rf(phi)
        pts.append((-r * math.cos(D(phi)), r * math.sin(D(phi))))
    return pts


def poly_solid(bm, pts, z0, z1):
    n = len(pts)
    top = [bm.verts.new((x, y, z1)) for x, y in pts]
    bot = [bm.verts.new((x, y, z0)) for x, y in pts]
    for i in range(1, n - 1):   # fan from point 0 (the root; the outlines are star-shaped from it, circles are convex)
        bm.faces.new((top[0], top[i], top[i + 1]))
        bm.faces.new((bot[0], bot[i + 1], bot[i]))
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((bot[i], bot[j], top[j], top[i]))


def strip(bm, p0, p1, w, z0, z1):
    dx, dy = p1[0] - p0[0], p1[1] - p0[1]
    L = math.hypot(dx, dy)
    nx, ny = -dy / L * w / 2, dx / L * w / 2
    q = [(p0[0] + nx, p0[1] + ny), (p1[0] + nx, p1[1] + ny), (p1[0] - nx, p1[1] - ny), (p0[0] - nx, p0[1] - ny)]
    bm_poly(bm, q, z0, z1)


def bm_poly(bm, q, z0, z1):
    top = [bm.verts.new((x, y, z1)) for x, y in q]
    bot = [bm.verts.new((x, y, z0)) for x, y in q]
    bm.faces.new(top)
    bm.faces.new(bot[::-1])
    for i in range(len(q)):
        j = (i + 1) % len(q)
        bm.faces.new((bot[i], bot[j], top[j], top[i]))


def circle(r, cx, cy, n=64):
    return [(cx + r * math.cos(2 * math.pi * i / n), cy + r * math.sin(2 * math.pi * i / n)) for i in range(n)]


def ring(bm, ro, ri, cx, cy, z0, z1, n=64):
    cc_prism(bm, circle(ro, cx, cy, n), circle(ri, cx, cy, n), z0, z1)


def cc_prism(bm, outer, inner, z0, z1):
    n = len(outer)
    rg = lambda pts, z: [bm.verts.new((x, y, z)) for x, y in pts]
    ot, ob, it, ib = rg(outer, z1), rg(outer, z0), rg(inner, z1), rg(inner, z0)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((ot[i], ot[j], it[j], it[i]))
        bm.faces.new((ob[j], ob[i], ib[i], ib[j]))
        bm.faces.new((it[i], it[j], ib[j], ib[i]))
        bm.faces.new((ob[i], ob[j], ot[j], ot[i]))


def veins(bm, rf, ph, angles, z0, z1, hole=None, w=0.008):
    for a in angles:
        rmax = rf(a) * 0.90
        d = (-math.cos(D(a)), math.sin(D(a)))
        segs = [(0.03, rmax)]
        if hole:   # cut the vein where it crosses the eye-spot circle (cx, cy, r)
            cx, cy, hr = hole
            b = d[0] * cx + d[1] * cy
            c = cx * cx + cy * cy - hr * hr
            disc = b * b - c
            if disc > 0:
                t0, t1 = b - math.sqrt(disc), b + math.sqrt(disc)
                segs = [(0.03, min(t0, rmax)), (max(t1, 0.03), rmax)] if t1 < rmax else [(0.03, min(t0, rmax))]
                segs = [s for s in segs if s[1] - s[0] > 0.02]
        for t0, t1 in segs:
            strip(bm, (d[0] * t0, d[1] * t0), (d[0] * t1, d[1] * t1), w, z0, z1)


def wing_objects(prefix, mats, sx=1.0, k=1.0, ox=0.0, oy=0.0, vein_on=True, eye_on=True):
    """Meshes of one wing pair; every x is multiplied by sx, everything scaled by k and moved by (ox, oy)."""
    out = []
    ex, ey = -EYE_R * math.cos(D(EYE_DIR)), EYE_R * math.sin(D(EYE_DIR))

    def fin(name, bm, mat, smooth=False):
        for v in bm.verts:
            v.co.x = v.co.x * sx * k + ox
            v.co.y = v.co.y * k + oy
            v.co.z = v.co.z * k
        o = cc.make_obj(prefix + name, bm, mat, smooth)
        out.append(o)

    bm = bmesh.new()
    poly_solid(bm, outline(hind_r, HIND), -0.020, 0.020)
    fin("hind", bm, mats["wing"])
    bm = bmesh.new()
    poly_solid(bm, outline(fore_r, FORE), 0.016, 0.044)
    fin("fore", bm, mats["wing"])
    if vein_on:
        bm = bmesh.new()
        veins(bm, hind_r, HIND, [-84 + 12 * i for i in range(6)], 0.018, 0.026)
        fin("hind_veins", bm, mats["vein"])
        bm = bmesh.new()
        veins(bm, fore_r, FORE, [-24 + 12 * i for i in range(9)], 0.042, 0.050, hole=(ex, ey, 0.17))
        fin("fore_veins", bm, mats["vein"])
    if eye_on:
        bm = bmesh.new()
        ring(bm, 0.150, 0.118, ex, ey, 0.042, 0.054)
        fin("eye_ring", bm, mats["vein"])
        bm = bmesh.new()
        poly_solid(bm, circle(0.088, ex, ey), 0.042, 0.051)
        fin("eye_disc", bm, mats["vein"])
    return out


def body_objects(mats):
    out = []
    bm = bmesh.new()
    prof = [(0.17, 0.0)]
    for i in range(1, 9):   # head sphere r 0.045 at y 0.17
        a = math.pi * i / 8
        prof.append((0.17 + 0.045 * math.cos(a) * -1 * -1, 0.045 * math.sin(a)))
    prof = [(0.215, 0.0), (0.205, 0.022), (0.185, 0.038), (0.16, 0.043), (0.14, 0.03), (0.125, 0.045), (0.07, 0.062), (0.0, 0.062),
            (-0.1, 0.055), (-0.25, 0.04), (-0.4, 0.024), (-0.5, 0.01), (-0.54, 0.0)]
    cc.lathe(bm, prof, 24, axis="y")
    for v in bm.verts:
        v.co.z += 0.014
    out.append(cc.make_obj("body", bm, mats["wing"], smooth=True))
    return out


def antennae(mats):
    """Two feathery antennae: a curved spine with paired barbs."""
    out = []
    bm = bmesh.new()
    for sx in (1, -1):
        pts = []
        for i in range(13):
            t = i / 12
            pts.append((sx * (0.02 + 0.20 * t ** 1.4), 0.205 + 0.34 * t - 0.05 * t * t))
        for a, b in zip(pts[:-1], pts[1:]):
            strip(bm, a, b, 0.010, 0.006, 0.022)
        for i in range(2, 13):
            a, b = pts[i - 1], pts[i]
            ang = math.atan2(b[1] - a[1], b[0] - a[0])
            ln = 0.07 * (1 - 0.6 * i / 12)
            for side in (1, -1):
                aa = ang + side * D(52)
                strip(bm, pts[i], (pts[i][0] + ln * math.cos(aa), pts[i][1] + ln * math.sin(aa)), 0.006, 0.008, 0.020)
    out.append(cc.make_obj("antennae", bm, mats["vein"]))
    return out


def pose(objs, rx=0, ry=0, rz=0):
    root = bpy.data.objects.get("root") or bpy.data.objects.new("root", None)
    if root.name not in bpy.context.scene.objects:
        bpy.context.scene.collection.objects.link(root)
    for o in objs:
        o.parent = root
    root.rotation_euler = (D(rx), D(ry), D(rz))


def only(groups, name):
    for g, objs in groups.items():
        for o in objs:
            o.hide_render = g != name
            o.hide_viewport = g != name


def main():
    cc.reset()
    mats = {"wing": cc.clay("clay", 0.58), "vein": cc.clay("clay_relief", 0.45)}
    groups = {
        "left": wing_objects("L_", mats),
        "pair": wing_objects("PL_", mats, 1) + wing_objects("PR_", mats, -1),
        "moth": wing_objects("ML_", mats, 1, 0.5, -0.035) + wing_objects("MR_", mats, -1, 0.5, 0.035) + body_objects(mats) + antennae(mats),
    }
    cc.add_light_and_camera(2)
    allobjs = [o for g in groups.values() for o in g]
    pose(allobjs)
    only(groups, "left")
    s_left = cc.shoot(HERE / "left-0.png")
    pose(allobjs, 0, -25, 0)   # swing the tips away from the camera about the root edge (open, 25 deg back)
    cc.shoot(HERE / "left-open-tilt.png", scale=s_left)
    pose(allobjs)
    only(groups, "pair")
    cc.shoot(HERE / "pair-0.png")
    only(groups, "moth")
    cc.shoot(HERE / "moth-0.png")
    pose(allobjs, -20, 30, 0)
    cc.shoot(HERE / "moth-30.png")
    pose(allobjs)
    only(groups, "left")
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE / "noctua_wing.blend"))


main()
