"""Clasp P (Spare Parts) icon shape guide.
Close-up of Clasp's left shoulder and chest: an open brass ribcage with the teal core inside, and a pauldron built from
layered copies of the locked props art/props/clasp_plate (plate_a, plate_b) and art/props/clasp_gear, one fresh plate
+ gear hovering just off the stack (clicking in). Shape only: Codex paints over it.
Run: blender --background --python build_p_guide.py -- <repo> [samples]
Writes p-guide-clay.png, p-guide-color.png, p-guide-silhouette.png next to this script."""
import bpy, sys, math, os
from mathutils import Vector, Euler
argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
R = argv[0] if argv else "D:/Repositories/starci-league"
SAMPLES = int(argv[1]) if len(argv) > 1 else 48
OUT = os.path.join(R, "art/clasp/icon-p-redo/guide")

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

def append(blend, names):
    with bpy.data.libraries.load(blend, link=False) as (src, dst):
        dst.objects = [n for n in src.objects if n in names]
    for o in dst.objects:
        o.parent = None
    return {o.name: o for o in dst.objects}

PA = append(os.path.join(R, "art/props/clasp_plate/clasp_plate.blend"),
            ["plate_a_body", "plate_a_mount", "plate_a_bezel", "plate_a_gem", "plate_b_body", "plate_b_edge", "plate_b_cup", "plate_b_gem"])
GE = append(os.path.join(R, "art/props/clasp_gear/clasp_gear.blend"), ["gear_body", "gear_gem"])
MAT = {m.name: m for m in bpy.data.materials}

def instance(parts, loc, rot_deg, scale=1.0, tag=""):
    """Place a copy of a prop (list of mesh objects that share one origin) under a new empty."""
    e = bpy.data.objects.new("grp" + tag, None); sc.collection.objects.link(e)
    for p in parts:
        c = p.copy(); c.data = p.data; sc.collection.objects.link(c); c.parent = e
        c.location = p.location.copy(); c.rotation_euler = (0, 0, 0)
    e.location = Vector(loc); e.rotation_euler = Euler([math.radians(a) for a in rot_deg]); e.scale = (scale,) * 3
    return e

A = [PA[n] for n in ("plate_a_body", "plate_a_mount", "plate_a_bezel", "plate_a_gem")]
B = [PA[n] for n in ("plate_b_body", "plate_b_edge", "plate_b_cup", "plate_b_gem")]
G = [GE["gear_body"], GE["gear_gem"]]

def mat(name, col, metal=0.0, rough=0.5, emit=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*col, 1); b.inputs["Metallic"].default_value = metal; b.inputs["Roughness"].default_value = rough
    if emit:
        b.inputs["Emission Color"].default_value = (*col, 1); b.inputs["Emission Strength"].default_value = emit
    return m
brass = MAT.get("clasp_brass") or mat("clasp_brass", (.75, .5, .15), .45, .35)
stone = MAT.get("clasp_stone") or mat("clasp_stone", (.88, .84, .70))
core = mat("core", (.10, .85, .78), 0, .3, 6.0)

def add(obj, m):
    obj.data.materials.clear(); obj.data.materials.append(m); return obj

# ---- body: pale stone chest and shoulder masses (all in cm; screen X right, Y up, +Z toward camera)
def blob(loc, sc_, m, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=1, location=loc)
    o = bpy.context.object; o.scale = sc_; o.rotation_euler = [math.radians(a) for a in rot]
    bpy.ops.object.shade_smooth(); return add(o, m)
blob((7, -8, -9), (12, 21, 8), stone, (0, 0, -6))         # tall narrow chest (Clasp is lanky, not round)
blob((-12, 9, -4), (9.5, 9, 8.5), stone)                  # shoulder ball
blob((-1, 16, -6), (11, 4.5, 6), stone, (0, 0, -12))      # collarbone ridge joining shoulder and chest
# open ribcage: brass ribs grow from the spine and curve forward around the teal core, tips pointing in, front left open
CX, CY = 8.0, -10.0
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=1, location=(CX, CY, 0.0))
o = bpy.context.object; o.scale = (5.5, 9, 4.5); add(o, core)
bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=1.4, depth=30, location=(CX, CY + 1, -5.5))
bpy.context.object.rotation_euler = (math.radians(90), 0, 0); add(bpy.context.object, brass)
def rib(pts, r0, r1, name):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 1.0; cu.bevel_resolution = 4
    cu.use_fill_caps = True
    sp = cu.splines.new('NURBS'); sp.points.add(len(pts) - 1); sp.use_endpoint_u = True; sp.order_u = 3
    for i, p in enumerate(pts):
        t = i / (len(pts) - 1); sp.points[i].co = (*p, 1); sp.points[i].radius = r0 + (r1 - r0) * t
    ob = bpy.data.objects.new(name, cu); sc.collection.objects.link(ob); ob.data.materials.append(brass); return ob
for i, (dy, w) in enumerate([(7, 8.5), (3, 9.5), (-1, 10), (-5, 9.5), (-9, 8)]):
    y = CY + dy
    for sd in (-1, 1):
        rib([(CX + sd * 2, y + 1.2, -5.5), (CX + sd * w, y + .6, -3), (CX + sd * (w + 1), y - .3, 2.5),
             (CX + sd * (w * .55), y - 1.4, 6.0), (CX + sd * 3.2, y - 2.2, 6.5)], 1.05, .35, f"rib{i}{sd}")

# ---- shoulder pauldron: plate_a layers stepping down-left over the shoulder ball, newest on top; gears in the seams
layers = [((-4, 17, 6.0), (-20, 10, -25), 1.30),
          ((-9, 12, 7.5), (-10, 14, -32), 1.35),
          ((-14, 6.5, 8.5), (0, 18, -38), 1.40),
          ((-18.5, 0.5, 9.0), (8, 22, -44), 1.40)]
for i, (l, r, s_) in enumerate(layers):
    instance(A, l, r, s_, f"pl{i}")
instance(G, (0, 8, 10.0), (0, 0, 10), .75, "g1")
instance(G, (-8, 0, 11.5), (0, 0, 0), .55, "g2")
for (x, y) in [(-1, 21), (-7, 15.5), (-12, 10), (-17, 4)]:
    bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=.75, depth=1.0, location=(x, y, 12.5)); add(bpy.context.object, brass)

# ---- the fresh plate clicking in: one layer up the stack, lifted off it with a small gap, plus a small gear arriving
instance(A, (6, 22, 18.0), (-35, 0, -14), 1.28, "fresh")
instance(G, (15.5, 13.5, 16.0), (-15, 20, 0), .45, "freshgear")

# ---- camera, light, world
cam = bpy.data.cameras.new("cam"); cam.type = 'ORTHO'; cam.ortho_scale = 56
co = bpy.data.objects.new("cam", cam); sc.collection.objects.link(co); sc.camera = co
CAMS = {"a": ((-8, -12, 0), (-3, 2), 56), "b": ((-4, -22, 4), (-1, 7), 52), "c": ((10, -18, -6), (0, 5), 58)}
VIEW = argv[2] if len(argv) > 2 else "a"
rot, ctr, osc = CAMS[VIEW]; cam.ortho_scale = osc
co.rotation_euler = Euler([math.radians(v) for v in rot])
co.location = Vector((*ctr, 0)) + co.rotation_euler.to_matrix() @ Vector((0, 0, 80))
for n, loc, en in [("key", (-40, 50, 60), 9000), ("fill", (50, -20, 50), 3000), ("rim", (0, 30, -40), 6000)]:
    l = bpy.data.lights.new(n, 'AREA'); l.energy = en; l.size = 30
    lo = bpy.data.objects.new(n, l); sc.collection.objects.link(lo); lo.location = loc
    lo.rotation_euler = (Vector((0, 0, 0)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True
w.node_tree.nodes["Background"].inputs[0].default_value = (.02, .03, .03, 1)
sc.render.engine = 'CYCLES'; sc.cycles.samples = SAMPLES; sc.cycles.use_denoising = True
sc.render.resolution_x = sc.render.resolution_y = 1024; sc.render.film_transparent = False
sc.view_settings.view_transform = 'Standard'

sc.render.filepath = os.path.join(OUT, f"p-guide-{VIEW}-color.png"); bpy.ops.render.render(write_still=True)
clay = mat("clay", (.8, .8, .8), 0, .6)
bpy.context.view_layer.material_override = clay
sc.render.filepath = os.path.join(OUT, f"p-guide-{VIEW}-clay.png"); bpy.ops.render.render(write_still=True)
bpy.context.view_layer.material_override = None
sc.render.film_transparent = True; sc.cycles.samples = 4
sc.render.filepath = os.path.join(OUT, f"p-guide-{VIEW}-alpha.png"); bpy.ops.render.render(write_still=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, "p-guide.blend"))
