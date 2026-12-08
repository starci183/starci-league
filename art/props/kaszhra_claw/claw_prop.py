"""kaszhra_claw v2: locked 3D model of Kaszhra's mantis raptorial scythe-claw (gate 5, Blender), from
art/kaszhra/vfx/mockup/q-leaf-reap-256.png (main), e-pounce-256.png (arms) and card.jpg. (v1 = claw_prop_v1.py, a fat leaf: replaced.)

Measurements (cm). Claw lies in the XY plane, face toward +Z (camera). Blade arc length L = 100 measured along the centre line.
- Centre line: circular-ish arc whose heading turns 105 deg from base to tip (heading(t) = h0 + 105 deg * t^1.25, so the last third
  hooks harder), h0 = -52 deg: the blade leaves the base going down-right, bends through the belly and curls UP into a sharp hook.
  The concave (inner) side faces up/left-up.
- Slender: half-width w(t) = 9.5 * sin(pi * t^0.8)^0.9 + 5 * (1-t)^3 -> full width ~19 at the widest (t ~ 0.42) = about 1/5 of L;
  5 half-width at the base; 0 at a long sharp tip.
- Teeth: 9 triangular spines on the INNER (concave) edge, t = 0.19 .. 0.86 (spacing 0.0838), tooth half-base 0.036 L, height
  4 / 6 / 8 / 9.5 / 10 / 9 / 7.5 / 5.5 / 3.5 (largest at t ~ 0.52), each leaning toward the tip (0.6 x height).
- Thickness 3 (solidify) with 0.5 bevel.
- Base band: a short warm-brown collar, cylinder r 8.5, length 7, axis along the blade at t = 0.045, wrapped round the blade
  (dark grey in the guide render), plus a short green limb stub (r 6, length 13) behind it, ending flat (painted as cut off softly).
- Variant "crescent" (E slash v3, blade only, set_slim_slash): circular arc bending 76 deg (chord horizontal, concave side up), arc
  length 100 (chord ~ 78), half-width 6.4 * sin(pi t) -> width ~ 1/6 of the chord at the middle, both ends taper to long sharp points,
  17 fine even teeth t = 0.09 .. 0.90 (spacing 0.0508, height ~1.6 tapering to the ends, about 1/4 of v3), smooth clean arc, no band, no stub. (v2 = fat half-moon, claw_prop_v2.py.)
Materials: flat clay grey (blade 0.9, band/stub colour-coded 0.9 / 0.42 so Codex can tell them apart). Orthographic down -Z.
  blender --background --python claw_prop.py -- <abs out_dir>
  -> kaszhra_claw.blend, turnaround.png, render-q.png (chord -25 deg, base upper left, hook curling up at the right),
     render-basic.png (chord -12 deg + 20 deg view tilt), render-slash.png (blade only, diagonal; a copy flipped on X crosses it).
"""
import bpy, bmesh, math, sys, os
from mathutils import Vector

OUT = sys.argv[sys.argv.index("--") + 1]
os.makedirs(OUT, exist_ok=True)
L, W = 100.0, 8.2
H0, TURN = math.radians(-45), math.radians(112)
TOOTH_T = [0.19 + 0.0838 * i for i in range(9)]
TOOTH_H = [4.0, 6.0, 8.0, 9.5, 10.0, 9.0, 7.5, 5.5, 3.5]
MODE = {"crescent": False}

# centre line table by arc length
_N = 1000
EXP = 1.25
_pts = []


def heading(t):
    return H0 + TURN * t ** EXP


def build_table():
    _pts[:] = [Vector((0.0, 0.0))]
    for i in range(_N):
        h = heading((i + 0.5) / _N)
        _pts.append(_pts[-1] + Vector((math.cos(h), math.sin(h))) * (L / _N))


build_table()


def set_slim_slash():
    """v3 E slash: gentle 76 deg circular arc, chord horizontal, concave side up, slim (width ~1/7 chord), 9 teeth."""
    global H0, TURN, EXP, W, TOOTH_T, TOOTH_H
    H0, TURN, EXP, W = math.radians(-38), math.radians(76), 1.0, 6.4
    TOOTH_T = [0.09 + 0.0508 * i for i in range(17)]  # v4: fine regular serration (v3 had 9 big teeth: claw_prop_v3.py)
    TOOTH_H = [1.6 * math.sin(math.pi * (0.09 + 0.0508 * i)) ** 0.6 for i in range(17)]
    MODE["crescent"] = True
    build_table()


def centre(t):
    t = min(max(t, 0.0), 1.0)
    f = t * _N; i = min(int(f), _N - 1); u = f - i
    return _pts[i] * (1 - u) + _pts[i + 1] * u


def tangent(t):
    t = min(max(t, 0.0), 1.0)
    h = heading(t)
    return Vector((math.cos(h), math.sin(h)))


def halfw(t, base):
    if MODE["crescent"]:
        return W * math.sin(math.pi * t) ** 1.0
    return W * math.sin(math.pi * t ** 0.8) ** 1.15 + base * (1 - t) ** 3


def outline(base):
    N = 160
    DT = 0.040 if not MODE["crescent"] else 0.0235
    out = []
    for i in range(N):  # outer (convex, below), base -> just before tip
        t = i / N
        tg = tangent(t); n = Vector((tg.y, -tg.x))
        out.append(centre(t) + n * halfw(t, base))
    out.append(centre(1.0))

    def inner(t):
        tg = tangent(t); n = Vector((-tg.y, tg.x))
        return centre(t) + n * halfw(t, base), n, tg

    done = None
    for i in range(N - 1, -1, -1):  # inner, tip -> base
        t = i / N
        hit = [(tt, hh) for tt, hh in zip(TOOTH_T, TOOTH_H) if abs(t - tt) <= DT]
        if hit:
            tt, hh = hit[0]
            if done == tt:
                continue
            done = tt
            p1, _, _ = inner(tt + DT)
            p0, _, _ = inner(tt - DT)
            pc, n, tg = inner(tt)
            out.extend([p1, pc + n * hh + tg * hh * 0.6, p0])
            continue
        out.append(inner(t)[0])
    return out


def mat(name, g):
    m = bpy.data.materials.new(name); m.use_nodes = True
    m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (g, g, g, 1)
    m.diffuse_color = (g, g, g, 1)
    return m


def blade(base, name):
    clean = []
    for p in outline(base):
        if not clean or (p - clean[-1]).length > 0.05:
            clean.append(p)
    bm = bmesh.new()
    bm.faces.new([bm.verts.new((p.x, p.y, 0)) for p in clean])
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    sol = o.modifiers.new("solid", "SOLIDIFY"); sol.thickness = 3.0; sol.offset = 0
    bev = o.modifiers.new("bev", "BEVEL"); bev.width = 0.5; bev.segments = 2; bev.limit_method = "ANGLE"
    return o


def cyl(name, r, depth, along_t, back=0.0):
    """Cylinder with its axis along the blade tangent, centred at centre(along_t) shifted back along -tangent."""
    tg = tangent(along_t); c = centre(along_t) - tg * back
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=depth, location=(c.x, c.y, 0), vertices=48,
                                        rotation=(0, math.pi / 2, math.atan2(tg.y, tg.x)))
    o = bpy.context.object; o.name = name
    return o


def build(variant):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    light, dark = mat("clay", 0.9), mat("band", 0.42)
    objs = []
    if variant == "claw":
        b = blade(5.0, "blade"); b.data.materials.append(light); objs.append(b)
        stub = cyl("stub", 6.0, 13.0, 0.0, back=4.0); stub.data.materials.append(light)
        band = cyl("band", 8.5, 7.0, 0.045); band.data.materials.append(dark)
        objs += [stub, band]
    else:
        b = blade(0.0, "blade"); b.data.materials.append(light); objs.append(b)
    return objs


def setup_render(res=1024):
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_WORKBENCH"
    sh = sc.display.shading
    sh.light = "FLAT"; sh.color_type = "MATERIAL"; sh.show_cavity = False; sh.show_shadows = False
    sh.show_object_outline = False
    sc.render.resolution_x = sc.render.resolution_y = res
    sc.view_settings.view_transform = "Standard"
    w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = False; w.color = (0, 0, 0)
    cam = bpy.data.cameras.new("cam"); cam.type = "ORTHO"
    co = bpy.data.objects.new("cam", cam); sc.collection.objects.link(co); sc.camera = co
    co.location = (0, 0, 300)
    return sc, co, cam


def frame(sc, cam, objs, rot, margin=1.12):
    """Rotate the whole claw about the world origin by rot, then fit the ortho scale to the projected bbox."""
    pivot = bpy.data.objects.new("pivot", None); sc.collection.objects.link(pivot)
    for o in objs:
        o.parent = pivot
    pivot.rotation_euler = rot
    bpy.context.view_layer.update()
    pts = [o.matrix_world @ Vector(v) for o in objs for v in o.bound_box]
    xs = [p.x for p in pts]; ys = [p.y for p in pts]
    cam.ortho_scale = max(max(xs) - min(xs), max(ys) - min(ys)) * margin
    sc.camera.location = ((min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2, 300)
    return pivot


def render(path):
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)


R = math.radians
objs = build("claw"); sc, co, cam = setup_render()
pv = frame(sc, cam, objs, (0, 0, R(-12))); render(os.path.join(OUT, "render-q.png"))
pv.rotation_euler = (R(-20), 0, R(-4)); bpy.context.view_layer.update()
frame_pts = [o.matrix_world @ Vector(v) for o in objs for v in o.bound_box]
xs = [p.x for p in frame_pts]; ys = [p.y for p in frame_pts]
cam.ortho_scale = max(max(xs) - min(xs), max(ys) - min(ys)) * 1.12
co.location = ((min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2, 300)
render(os.path.join(OUT, "render-basic.png"))
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, "kaszhra_claw.blend"))
for i, rot in enumerate([(0, 0, R(-12)), (R(-20), 0, R(-4)), (R(-50), 0, R(-12)), (0, R(40), R(-12))]):
    pv.rotation_euler = rot; bpy.context.view_layer.update()
    pts = [o.matrix_world @ Vector(v) for o in objs for v in o.bound_box]
    xs = [p.x for p in pts]; ys = [p.y for p in pts]
    cam.ortho_scale = max(max(xs) - min(xs), max(ys) - min(ys)) * 1.3
    co.location = ((min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2, 300)
    render(os.path.join(OUT, "_ta%d.png" % i))
set_slim_slash(); objs = build("crescent"); sc, co, cam = setup_render()
frame(sc, cam, objs, (0, 0, 0))
render(os.path.join(OUT, "render-slash.png"))
