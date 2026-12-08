"""kaszhra_claw: locked 3D model of Kaszhra's mantis raptorial scythe-claw (gate 5, Blender), from
art/kaszhra/vfx/mockup/q-leaf-reap-256.png (main), e-pounce-256.png and card.jpg.

Measurements (cm), claw lies in the XY plane, base knob at the origin side, face toward +Z (camera), tip toward +X curving up (+Y):
- Blade length L = 100 along X. Centre line y = 40 * t^1.7 (t = x / L), so the tip hooks up 40 cm.
- Blade is a flat leaf-like crescent: half-width w(t) = 11 * sin(pi * t^0.85)^0.8 + 5 * (1-t)^3 (about 11 at the widest, t ~ 0.45,
  5 at the base, 0 at the sharp tip). Outer (convex) edge faces down, INNER (concave) edge faces up.
- Saw teeth: 8 triangular spines on the inner edge, t = 0.24 .. 0.88, height 2 growing to 5.4 at the middle (t ~ 0.55) and
  shrinking toward the tip, each leaning toward the tip (hooked), width 0.06 of L at the base.
- Thickness 3 cm (solidify), 0.5 cm bevel on every edge. Slight spine ridge is skipped (shape only).
- Joint knob: sphere radius 7 at (-2, 0) with a short collar cylinder (r 5.5, 5 long) between knob and blade.
- Variant "crescent" (E slash): same blade, base tapered to a point (w(0) = 0), no knob.
Materials: flat grey clay (shape only). Renders: orthographic down -Z, Workbench flat light, light grey on black.
  blender --background --python claw_prop.py -- <out_dir>
  -> kaszhra_claw.blend, turnaround.png, render-q.png (knob left, tip right curving up, toothed edge up), render-basic.png
     (tilted ~20 deg, more curved view), render-slash.png (blade only, diagonal lower-left to upper-right, teeth below).
"""
import bpy, bmesh, math, sys, os
from mathutils import Vector

OUT = sys.argv[sys.argv.index("--") + 1]
os.makedirs(OUT, exist_ok=True)
L, RISE, W = 100.0, 55.0, 13.0
NT = 8
TOOTH_T = [0.20 + 0.0857 * i for i in range(8)]
TOOTH_H = [3.0, 4.6, 6.2, 7.6, 8.0, 7.0, 5.4, 3.6]
TOOTH_H_CRES = [3.0, 4.6, 6.2, 7.4, 7.4, 6.2, 4.6, 3.0]


MODE = {"crescent": False}


def centre(t):
    if MODE["crescent"]:  # symmetric arc bulging down (-Y); teeth on the concave (+Y) side
        return Vector((L * t, -22.0 * 4 * t * (1 - t)))
    return Vector((L * t, RISE * t ** 1.9))


def tangent(t):
    d = 1e-4
    return (centre(min(t + d, 1)) - centre(max(t - d, 0))).normalized()


def halfw(t, base):
    if MODE["crescent"]:
        return 11.0 * math.sin(math.pi * t) ** 0.9
    return W * math.sin(math.pi * t ** 0.85) ** 0.8 + (base * (1 - t) ** 3)


def outline(base):
    """Closed 2D outline: outer edge base->tip, then inner edge tip->base with saw teeth (spike leans toward the tip)."""
    N = 120
    DT = 0.040  # tooth half-width in t
    out = []
    for i in range(N):  # outer (below), base -> just before tip
        t = i / N
        tg = tangent(t); n = Vector((tg.y, -tg.x))
        out.append(centre(t) + n * halfw(t, base))
    out.append(centre(1.0))

    def inner(t):
        tg = tangent(t); n = Vector((-tg.y, tg.x))
        return centre(t) + n * halfw(t, base), n, tg

    for i in range(N - 1, -1, -1):  # inner, tip -> base
        t = i / N
        hit = [(tt, hh) for tt, hh in zip(TOOTH_T, TOOTH_H_CRES if MODE["crescent"] else TOOTH_H) if abs(t - tt) <= DT]
        if hit:
            tt, hh = hit[0]
            if abs(t - tt) <= 0.5 / N + 1e-9 or True:
                if getattr(outline, "_done", None) == tt:
                    continue
                outline._done = tt
                p1, _, _ = inner(min(tt + DT, 0.995))
                p0, _, _ = inner(tt - DT)
                pc, n, tg = inner(tt)
                out.extend([p1, pc + n * hh + tg * hh * 0.6, p0])
            continue
        p, _, _ = inner(t)
        out.append(p)
    outline._done = None
    return out


def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def mat(name, col):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = (*col, 1)
    b.inputs["Roughness"].default_value = 0.8
    return m


def blade(base, name):
    pts = outline(base)
    # drop any point that runs backwards (feet of neighbouring teeth can overlap near the tip): keep order, dedupe near-equal
    clean = []
    for p in pts:
        if not clean or (p - clean[-1]).length > 0.05:
            clean.append(p)
    bm = bmesh.new()
    vs = [bm.verts.new((p.x, p.y, 0)) for p in clean]
    f = bm.faces.new(vs)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    sol = o.modifiers.new("solid", "SOLIDIFY"); sol.thickness = 3.0; sol.offset = 0
    bev = o.modifiers.new("bev", "BEVEL"); bev.width = 0.5; bev.segments = 2; bev.limit_method = "ANGLE"
    return o


def knob():
    bpy.ops.mesh.primitive_uv_sphere_add(radius=7, location=(-2, 0, 0), segments=32, ring_count=16)
    k = bpy.context.object; k.name = "knob"
    bpy.ops.mesh.primitive_cylinder_add(radius=5.5, depth=5, location=(4.5, 0, 0), rotation=(0, math.pi / 2, 0))
    c = bpy.context.object; c.name = "collar"
    return [k, c]


def build(variant):
    clear()
    grey = mat("clay", (0.78, 0.78, 0.78))
    objs = []
    if variant == "claw":
        objs.append(blade(6.0, "blade")); objs += knob()
    else:
        objs.append(blade(0.0, "blade"))
    for o in objs:
        o.data.materials.append(grey)
    return objs


def setup_render(res=1024):
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_WORKBENCH"
    sh = sc.display.shading
    sh.light = "FLAT"; sh.color_type = "MATERIAL"; sh.show_cavity = False; sh.show_shadows = False
    sh.show_object_outline = False
    sc.render.resolution_x = sc.render.resolution_y = res
    sc.render.film_transparent = False
    sc.view_settings.view_transform = "Standard"
    w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = False; w.color = (0, 0, 0)
    cam = bpy.data.cameras.new("cam"); cam.type = "ORTHO"
    co = bpy.data.objects.new("cam", cam); sc.collection.objects.link(co); sc.camera = co
    co.location = (0, 0, 300); co.rotation_euler = (0, 0, 0)
    return sc, co, cam


def frame(sc, cam, objs, rot, margin=1.12):
    """Rotate the group about its centre by rot (euler rad), then fit the ortho scale to its projected bbox."""
    from mathutils import Euler
    pts = []
    for o in objs:
        o.rotation_euler = rot
    bpy.context.view_layer.update()
    for o in objs:
        for v in o.bound_box:
            pts.append(o.matrix_world @ Vector(v))
    xs = [p.x for p in pts]; ys = [p.y for p in pts]
    cx, cy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
    cam.ortho_scale = max(max(xs) - min(xs), max(ys) - min(ys)) * margin
    sc.camera.location = (cx, cy, 300)


def render(path):
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)


# ---- claw ----
objs = build("claw")
sc, co, cam = setup_render()
# pivot: rotate about the claw's own X axis for tilts; in-plane rotations about Z
frame(sc, cam, objs, (0, 0, 0)); render(os.path.join(OUT, "render-q.png"))
frame(sc, cam, objs, (math.radians(-20), 0, math.radians(-8))); render(os.path.join(OUT, "render-basic.png"))
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, "kaszhra_claw.blend"))
# turnaround: 4 angles
for i, (name, rot) in enumerate([("front", (0, 0, 0)), ("tilt20", (math.radians(-20), 0, 0)),
                                 ("tilt50", (math.radians(-50), 0, 0)), ("yaw40", (0, math.radians(40), 0))]):
    frame(sc, cam, objs, rot, 1.3); render(os.path.join(OUT, "_ta%d.png" % i))
# ---- crescent (slash) ----
MODE["crescent"] = True
objs = build("crescent")
sc, co, cam = setup_render()
frame(sc, cam, objs, (math.pi, 0, math.radians(float(os.environ.get("SLASH_ROT", "32")))))
render(os.path.join(OUT, "render-slash.png"))
