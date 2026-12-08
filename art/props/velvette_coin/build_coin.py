"""velvette_coin: locked gold coin prop for Velvette (P Turn the Tables icon). Shape + gold material; Codex paints over renders.
Units cm. Coin lies in the XY plane, face toward +Z, ortho camera down -Z at 1 cm = CM_PX px (same convention as
scripts/art/prop_render.py). Disc 4.0 cm diameter, 0.35 cm thick; raised bevelled rim 0.38 wide, recessed field r 1.62;
goblet emblem (velvette_goblet lathe profile flattened into a relief silhouette) 1.7 cm tall = ~52% of the field diameter.
Run: "C:/Program Files/Blender Foundation/Blender 4.5/blender.exe" --background --python build_coin.py
Writes velvette_coin.blend, front-0.png, tilt-35.png, tilt-70.png, edge-90.png (1024 px, transparent).
Then: python make_sheet.py   (turnaround.png + icon-match.png)"""
import bpy, bmesh, math, os
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
R, T = 2.0, 0.35
RIM_IN, RIM_FLAT_IN = 1.56, 1.66     # field edge radius, start of the flat rim top
RIM_TOP, FIELD_Z, EMB = 0.175, 0.06, 0.09
EMBLEM_H = 1.75
SEG = 128
CM_PX = 200
# silhouette of the velvette_goblet lathe (scripts/art/prop_render.py), outer profile, half-width x height in goblet cm, with the
# foot sweep, stem, knop and bowl pulled wide enough to read as a coin emblem (matches the P icon)
GOBLET_OUT = [(0, 0), (4.4, 0), (4.4, 0.4), (3.2, 0.8), (2.0, 1.3), (1.3, 2.0), (1.0, 3.2), (0.9, 4.4), (1.2, 5.0), (1.6, 5.6), (1.2, 6.4),
              (0.95, 7.2), (0.9, 8.4), (1.2, 9.2), (2.0, 9.9), (3.2, 10.9), (4.4, 12.2), (5.3, 13.8), (5.8, 15.4), (5.9, 17), (5.8, 18)]


def mat():
    m = bpy.data.materials.new("gold"); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = (0.85, 0.65, 0.25, 1)
    b.inputs["Roughness"].default_value = 0.3; b.inputs["Metallic"].default_value = 0.6
    return m


def to_obj(name, bm, m, smooth=True):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); o.data.materials.append(m)
    if smooth:
        for p in me.polygons: p.use_smooth = True
        mod = o.modifiers.new("split", "EDGE_SPLIT"); mod.split_angle = math.radians(40)
    return o


def disc():
    # (r, z) profile, bottom centre -> out -> top centre; the back is flat, the face has rim + recessed field
    prof = [(0, -RIM_TOP), (1.9, -RIM_TOP), (R, -0.10), (R, 0.10), (1.9, RIM_TOP), (RIM_FLAT_IN, RIM_TOP), (RIM_IN, FIELD_Z), (0, FIELD_Z)]
    bm = bmesh.new(); rings = []
    for r, z in prof:
        if r == 0: rings.append([bm.verts.new((0, 0, z))]); continue
        rings.append([bm.verts.new((r * math.cos(2 * math.pi * i / SEG), r * math.sin(2 * math.pi * i / SEG), z)) for i in range(SEG)])
    for a, b in zip(rings, rings[1:]):
        for i in range(SEG):
            j = (i + 1) % SEG
            if len(a) == 1: bm.faces.new((a[0], b[j], b[i]))
            elif len(b) == 1: bm.faces.new((a[i], a[j], b[0]))
            else: bm.faces.new((a[i], a[j], b[j], b[i]))
    return to_obj("coin_disc", bm, MAT)


def prism(name, pts, z0, z1, bevel=0.0):
    bm = bmesh.new()
    top = [bm.verts.new((x, y, z1)) for x, y in pts]; bot = [bm.verts.new((x, y, z0)) for x, y in pts]
    bm.faces.new(top); bm.faces.new(bot[::-1]); n = len(pts)
    for i in range(n):
        j = (i + 1) % n; bm.faces.new((bot[i], bot[j], top[j], top[i]))
    o = to_obj(name, bm, MAT, smooth=False)
    if bevel:
        b = o.modifiers.new("bev", "BEVEL"); b.width = bevel; b.segments = 2; b.limit_method = "ANGLE"
    return o


def smooth(pts, it=2):
    """Chaikin corner cutting (no overshoot) so the flattened silhouette is round, not faceted; the end points stay put."""
    p = list(pts)
    for _ in range(it):
        q = [p[0]]
        for (x0, y0), (x1, y1) in zip(p, p[1:]):
            q += [(0.75 * x0 + 0.25 * x1, 0.75 * y0 + 0.25 * y1), (0.25 * x0 + 0.75 * x1, 0.25 * y0 + 0.75 * y1)]
        q.append(p[-1]); p = q
    return p


def emblem():
    s = EMBLEM_H / 18.0; cy = -EMBLEM_H / 2
    right = [(x * s, cy + y * s) for x, y in smooth(GOBLET_OUT)]
    # smooth the silhouette: resample each profile segment so the bowl reads round
    outline = right + [(-x, y) for x, y in reversed(right[1:-1])]
    # drop the duplicated (0,0)/(0,18) axis points; outline runs foot-centre -> right side up -> rim -> left side down
    outline = [(x, y) for x, y in right[1:]] + [(-x, y) for x, y in reversed(right[1:])]
    o = prism("emblem", outline, FIELD_Z - 0.01, FIELD_Z + EMB)
    # elliptical mouth: a raised lip ring around a sunken opening (reads as the bowl rim in low relief)
    rx, ry = 5.8 * s, 1.2 * s; cyc = cy + 17.3 * s; n = 64
    ring_o = [(rx * math.cos(2 * math.pi * i / n), cyc + ry * math.sin(2 * math.pi * i / n)) for i in range(n)]
    lip = prism("emblem_lip", ring_o, FIELD_Z + EMB - 0.005, FIELD_Z + EMB + 0.012, 0.006)
    ring_i = [(0.80 * rx * math.cos(2 * math.pi * i / n), cyc + 0.72 * ry * math.sin(2 * math.pi * i / n)) for i in range(n)]
    pit = prism("emblem_mouth", ring_i, FIELD_Z + EMB - 0.03, FIELD_Z + EMB + 0.016, 0.004)
    pit.data.materials.clear(); dm = bpy.data.materials.new("mouth"); dm.use_nodes = True
    b = dm.node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = (0.35, 0.2, 0.05, 1)
    b.inputs["Roughness"].default_value = 0.5; b.inputs["Metallic"].default_value = 0.6
    pit.data.materials.append(dm)
    return [o, lip, pit]


def setup():
    sc = bpy.context.scene; sc.render.engine = "CYCLES"; sc.cycles.samples = 64; sc.cycles.device = "CPU"
    sc.cycles.use_denoising = True
    sc.render.resolution_x = sc.render.resolution_y = 1024; sc.render.film_transparent = True
    sc.view_settings.view_transform = "Standard"
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); sc.collection.objects.link(cam); sc.camera = cam
    cam.data.type = "ORTHO"; cam.data.ortho_scale = 1024 / CM_PX; cam.location = (0, 0, 500); cam.data.clip_end = 2000
    w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True
    w.node_tree.nodes["Background"].inputs["Color"].default_value = (0.5, 0.5, 0.5, 1)
    w.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.6
    sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN")); sc.collection.objects.link(sun)
    sun.data.energy = 3.0; sun.rotation_euler = (math.radians(35), math.radians(-30), math.radians(20))


bpy.ops.wm.read_factory_settings(use_empty=True)
MAT = mat(); setup()
parts = [disc()] + emblem()
root = bpy.data.objects.new("coin", None); bpy.context.scene.collection.objects.link(root)
for p in parts: p.parent = root
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, "velvette_coin.blend"))
for name, ang in (("front-0", 0), ("tilt-35", 35), ("tilt-70", 70), ("edge-90", 90)):
    root.rotation_euler = (0, math.radians(ang), 0)
    bpy.context.scene.render.filepath = os.path.join(HERE, name + ".png"); bpy.ops.render.render(write_still=True)
