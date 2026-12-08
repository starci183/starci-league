"""Valbrand's great helm (locked prop). Shape guide only: Codex paints over it.
Source icon: art/valbrand/final/p-steadfast.png. Units cm. Z up, the face looks toward -Y, X is left/right.
Usage: blender --background --python art/props/valbrand_helm/helm.py -- <out_dir>
Writes front/three-quarter/side/back .png (1024 px, transparent, orthographic) and valbrand_helm.blend into <out_dir>.
Then run compose.py (system python + PIL) for turnaround.png and icon-match.png.
"""
import bpy, bmesh, math, sys, os
from mathutils import Matrix, Vector

# ---- measurements (cm) ----
RY = 16.0      # ridge (nose) distance in front of the centre
CX, CY = 12.0, 3.0   # face-plane corner: x half-width, y (in front of centre)
ZT = 17.0      # top of the face (brow level)
BOT = 6.0      # bottom edge height at the sides; the centre ridge goes down to 0 (V chin)
DH = 13.0      # dome height above the brow level
CREST_UP = 8.5  # crest spike above the dome top
SIDE_Y = 3.0   # where the side walls turn into the rounded back
BACK_R = 10.0  # back half-ellipse radius in Y

# TRUE angles of the three-quarter view
TQ_YAW, TQ_PITCH = 5.0, 34.0


def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def mat(name, col, rough=0.5, metal=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = (*col, 1)
    b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal
    return m


def to_obj(name, bm, m, smooth=False):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); o.data.materials.append(m)
    for p in o.data.polygons: p.use_smooth = smooth
    return o


# outline of the footprint, counter-clockwise from the ridge: ridge, right corner, right side, back ellipse, left side, left corner
def outline():
    pts = [(0, -RY), (CX, -CY), (CX, SIDE_Y)]
    for a in range(15, 180, 15):
        t = math.radians(a); pts.append((CX * math.cos(t), SIDE_Y + BACK_R * math.sin(t)))
    pts += [(-CX, SIDE_Y), (-CX, -CY)]
    return pts


OUT = outline(); N = len(OUT)


def bottom_z(i):
    """Bottom edge height of outline point i: V chin at the front planes, flat everywhere else."""
    x, y = OUT[i]
    if y < -CY - 1e-6 or (i in (0, 1, N - 1)):
        return BOT * min(1.0, abs(x) / CX)
    return BOT


def body(steel):
    """Lower body (face) as a prism with a V bottom, and the dome as stacked shrinking rings."""
    bm = bmesh.new()
    bot = [bm.verts.new((x, y, bottom_z(i))) for i, (x, y) in enumerate(OUT)]
    top = [bm.verts.new((x, y, ZT)) for (x, y) in OUT]
    for i in range(N):
        j = (i + 1) % N
        bm.faces.new((bot[i], bot[j], top[j], top[i]))
    bm.faces.new(list(reversed(bot)))
    lower = to_obj("helm_face", bm, steel, False)
    # dome
    bm = bmesh.new(); rings = []
    steps = 10
    for s in range(steps):
        th = math.radians(90.0 * s / steps)
        rings.append([bm.verts.new((x * math.cos(th), y * math.cos(th), ZT + DH * math.sin(th))) for (x, y) in OUT])
    pole = bm.verts.new((0, 0, ZT + DH))
    for a, b in zip(rings, rings[1:]):
        for i in range(N):
            j = (i + 1) % N; bm.faces.new((a[i], a[j], b[j], b[i]))
    for i in range(N):
        j = (i + 1) % N; bm.faces.new((rings[-1][i], rings[-1][j], pole))
    dome = to_obj("helm_dome", bm, steel, True)
    return [lower, dome]


def surf(theta_deg, k, lift=0.45):
    """Point on the dome surface (lifted off it): theta 0 = brow level, 90 = top; k = (fractional) outline index."""
    k = k % N; i = int(math.floor(k)); f = k - i; j = (i + 1) % N
    x = OUT[i][0] * (1 - f) + OUT[j][0] * f; y = OUT[i][1] * (1 - f) + OUT[j][1] * f
    th = math.radians(theta_deg); c = math.cos(th)
    L = math.hypot(x, y) or 1.0
    return Vector((x * c + x / L * lift, y * c + y / L * lift, ZT + DH * math.sin(th) + lift * (0.4 + 0.6 * math.sin(th))))


def bar(name, p0, p1, w, h, m, up=Vector((0, 0, 1))):
    """Rectangular bar between two points (w across, h tall relative to `up`)."""
    p0, p1 = Vector(p0), Vector(p1); a = p1 - p0; L = a.length; a.normalize()
    u = up if abs(a.dot(up)) < 0.95 else Vector((1, 0, 0))
    side = a.cross(u).normalized(); u2 = side.cross(a).normalized()
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts: v.co = Vector((v.co.x * (L + w * 0.3), v.co.y * w, v.co.z * h))
    o = to_obj(name, bm, m, False)
    M = Matrix(((a.x, side.x, u2.x, 0), (a.y, side.y, u2.y, 0), (a.z, side.z, u2.z, 0), (0, 0, 0, 1)))
    o.matrix_world = Matrix.Translation((p0 + p1) / 2) @ M
    return o


def polybar(name, pts, w, h, m, up=Vector((0, 0, 1))):
    """Chain of bars through points, welded visually by overlapping joints (flat cross-section)."""
    return [bar(f"{name}{i}", pts[i], pts[i + 1], w, h, m, up) for i in range(len(pts) - 1)]


def strip(name, path, wl, wr, thick, m, tip_first=True):
    """Flat leaf/blade bent along a path in the (y, z) plane (x = 0 centre), `path` = [(y, z)] going UP.
    wl/wr: list of (d, width) with d = distance from the tip; left (-x) and right (+x) half widths."""
    pts = [Vector((0, y, z)) for y, z in path]
    cum = [0.0]
    for i in range(1, len(pts)): cum.append(cum[-1] + (pts[i] - pts[i - 1]).length)
    Ltot = cum[-1]

    def interp(tab, d):
        for (d0, w0), (d1, w1) in zip(tab, tab[1:]):
            if d0 <= d <= d1: return w0 + (w1 - w0) * (d - d0) / max(d1 - d0, 1e-9)
        return tab[-1][1]
    bm = bmesh.new(); rows = []
    for i, p in enumerate(pts):
        t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        n = Vector((0, -t.z, t.y))   # front/outward normal for an upward path
        d = Ltot - cum[i]
        a, b = interp(wl, d), interp(wr, d)
        rows.append([bm.verts.new(p + Vector((-a, 0, 0)) + n * (thick / 2)), bm.verts.new(p + Vector((b, 0, 0)) + n * (thick / 2)),
                     bm.verts.new(p + Vector((b, 0, 0)) - n * (thick / 2)), bm.verts.new(p + Vector((-a, 0, 0)) - n * (thick / 2))])
    for r0, r1 in zip(rows, rows[1:]):
        for k in range(4):
            bm.faces.new((r0[k], r0[(k + 1) % 4], r1[(k + 1) % 4], r1[k]))
    bm.faces.new(rows[0]); bm.faces.new(list(reversed(rows[-1])))
    return to_obj(name, bm, m, False)


def tri_plate(name, a, b, c, thick, m):
    a, b, c = Vector(a), Vector(b), Vector(c)
    n = (b - a).cross(c - a).normalized()
    if n.dot((a + b + c) / 3 - Vector((0, 0, ZT))) < 0: n = -n
    bm = bmesh.new()
    t = [bm.verts.new(v + n * thick / 2) for v in (a, b, c)]; u = [bm.verts.new(v - n * thick / 2) for v in (a, b, c)]
    bm.faces.new(t); bm.faces.new(list(reversed(u)))
    for i in range(3):
        j = (i + 1) % 3; bm.faces.new((u[i], u[j], t[j], t[i]))
    return to_obj(name, bm, m, False)


def trim(gold, dark):
    parts = []
    nR = Vector((0, -1, 0))
    # centre rib down the ridge
    parts.append(bar("rib", (0, -RY - 0.35, 0.0), (0, -RY - 0.35, ZT + 0.6), 1.7, 1.5, gold, up=Vector((0, -1, 0))))
    for s in (1, -1):
        c = Vector((s * CX, -CY, ZT)); r = Vector((0, -RY, ZT))
        e = c - r; out = Vector((e.y, -e.x, 0)).normalized() * (1 if s == 1 else -1)  # outward (front) plane normal
        out = Vector((-e.y * s, e.x * s, 0)).normalized() if False else Vector((e.y, -e.x, 0)).normalized()
        if out.y > 0: out = -out
        # brow bar along the top of the face plane, and the eye slit under it
        parts.append(bar(f"brow{s}", r + out * 0.35 + Vector((0, 0, 0.2)), c + out * 0.35 + Vector((0, 0, 0.2)), 1.2, 2.4, gold))
        a = r + e * 0.14 + out * 0.12 + Vector((0, 0, -3.9)); b = r + e * 0.88 + out * 0.12 + Vector((0, 0, -3.9))
        parts.append(bar(f"slit{s}", a, b, 0.35, 0.95, dark))
        # bottom V trim along the chin edge and the vertical corner trim
        rb = Vector((0, -RY, 0.0)); cb = Vector((s * CX, -CY, BOT))
        parts.append(bar(f"chin{s}", rb + out * 0.3 + Vector((0, 0, 0.35)), cb + out * 0.3 + Vector((0, 0, 0.35)), 1.0, 1.1, gold))
        parts.append(bar(f"corner{s}", cb + out * 0.25, c + out * 0.25, 1.0, 1.0, gold, up=Vector((0, -1, 0))))
        # arching band over the dome (outer arch from the temple corner up to the crest) and the wishbone
        k = 1 if s == 1 else N - 1
        arch = [surf(th, k) for th in range(0, 91, 9)]
        parts += polybar(f"arch{s}", arch, 1.1, 0.9, gold, up=Vector((0, 0, 1)))
        wb = [surf(22 + 5 * (t / 8.0), k * (1 - t / 8.0) if s == 1 else k + (N - k) * (t / 8.0)) for t in range(9)]
        parts += polybar(f"wish{s}", wb, 1.1, 0.8, gold)
        # triangular gusset between the wishbone, the brow bar and the crest foot
        A = surf(0, (0.3 if s == 1 else N - 0.3)); B = surf(27, (0.55 if s == 1 else N - 0.55)); C = surf(0, (1 - 0.0) if False else (0.0))
        A = r + e * 0.38 + out * 0.5 + Vector((0, 0, 0.1)); B = surf(24, 0.35 if s == 1 else N - 0.35); C = r + e * 0.04 + out * 0.5 + Vector((0, 0, 0.1))
        parts.append(tri_plate(f"gusset{s}", A, B, C, 0.5, gold))
    # crest spike: hugs the dome front on the centre meridian, then rises straight above the dome top
    path = []
    for u in range(0, 11):
        th = 90 * u / 10.0; p = surf(th, 0, 0.5); path.append((p.y, p.z))
    top = ZT + DH
    path.append((0.0, top + 3.0)); path.append((0.0, top + CREST_UP))
    path = [(y, z) for (y, z) in path]
    # resample coarse path finer for a smooth bend
    wl = [(0, 0.0), (1.0, 0.45), (3.2, 0.95), (4.2, 0.8), (5.0, 1.35), (7.0, 0.95), (11.0, 0.95), (14.5, 1.6), (17.0, 2.9),
          (19.0, 1.5), (23.0, 1.0), (29.0, 0.9), (60.0, 0.9)]
    parts.append(strip("crest", path, wl, wl, 1.1, gold, True))
    # temple flares: pointed leaf at each corner, tip curling outward and up
    for s in (1, -1):
        fp = [(-0.2, ZT - 4.0), (-0.2, ZT - 1.0), (0.1, ZT + 3.0), (0.5, ZT + 7.0), (0.8, ZT + 9.5)]
        fl = strip(f"flare{s}", fp,
                   [(0, 0.0), (1.2, 0.7), (3.5, 1.5), (6.0, 1.8), (9.0, 1.5), (11.0, 0.9), (13.5, 0.5)],
                   [(0, 0.0), (1.5, 0.7), (4.0, 1.5), (7.0, 1.7), (9.5, 1.4), (11.5, 0.9), (13.5, 0.6)], 0.8, gold)
        fl.rotation_euler = (0, math.radians(8 * s), math.radians(-10 * s)); fl.location = (s * (CX - 1.5), -CY - 0.8, 0)
        # mirror the asymmetric widths so the outer edge is the convex one on both sides
        parts.append(fl)
    return parts


def build():
    steel = mat("steel", (0.78, 0.8, 0.85), 0.32, 0.55)
    gold = mat("gold", (0.9, 0.68, 0.24), 0.3, 0.7)
    dark = mat("slit", (0.02, 0.02, 0.04), 0.9, 0.0)
    parts = body(steel) + trim(gold, dark)
    return parts


def setup(size=1024, cm_px=None):
    sc = bpy.context.scene; sc.render.engine = "CYCLES"; sc.cycles.samples = 48; sc.cycles.device = "CPU"
    sc.render.resolution_x = sc.render.resolution_y = size; sc.render.film_transparent = True
    sc.view_settings.view_transform = "Standard"
    piv = bpy.data.objects.new("pivot", None); sc.collection.objects.link(piv); piv.location = (0, 0, 21)
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); sc.collection.objects.link(cam); sc.camera = cam
    cam.parent = piv; cam.location = (0, -150, 0); cam.rotation_euler = (math.radians(90), 0, 0)
    cam.data.type = "ORTHO"; cam.data.ortho_scale = 56; cam.data.clip_end = 1000
    w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True
    w.node_tree.nodes["Background"].inputs["Color"].default_value = (0.75, 0.78, 0.85, 1)
    w.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.9
    key = bpy.data.objects.new("key", bpy.data.lights.new("key", "SUN")); sc.collection.objects.link(key)
    key.data.energy = 3.2; key.rotation_euler = (math.radians(50), math.radians(10), math.radians(-35))
    fill = bpy.data.objects.new("fill", bpy.data.lights.new("fill", "SUN")); sc.collection.objects.link(fill)
    fill.data.energy = 1.2; fill.rotation_euler = (math.radians(70), math.radians(-5), math.radians(50))
    return piv


def render(piv, yaw, pitch, path):
    piv.rotation_euler = (math.radians(-pitch), 0, math.radians(yaw))
    bpy.context.scene.render.filepath = os.path.abspath(path); bpy.ops.render.render(write_still=True)


def main():
    out = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else "."
    os.makedirs(out, exist_ok=True)
    clear(); build(); piv = setup()
    render(piv, 0, 0, os.path.join(out, "front.png"))
    render(piv, TQ_YAW, TQ_PITCH, os.path.join(out, "three-quarter.png"))
    render(piv, 90, 0, os.path.join(out, "side.png"))
    render(piv, 160, 12, os.path.join(out, "back.png"))
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(os.path.join(out, "valbrand_helm.blend")))


main()
