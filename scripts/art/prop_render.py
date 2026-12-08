"""Locked 3D props for skill-icon guides (owner rule 2026-12-02: a recurring weapon or prop comes from ONE Blender model so
it is right from every angle). Standalone so it can run beside scripts/art/pose.py while that file is being extended by
another lane; each prop here is meant to be folded into pose.py as a part later, with the same measurements.

Props (cm, built along +Y with the grip/base at the origin, the flat face toward +Z):
- brannoch_axe: art/brannoch/final/axe-master.png. Straight round ash handle 72 cm, a bearded steel head on its top:
  straight top edge, long cutting edge, concave beard sweeping back to the eye.
- valbrand_sword: art/valbrand/final/card.jpg. Straight double-edged longsword, 100 cm blade, gold crossguard bar
  with flared ends, blue gem disc at the cross, leather grip, round gold pommel.
- velvette_goblet: a gold wine goblet: wide bowl, knopped stem, round foot (18 cm tall).

Camera: orthographic down -Z like pose.py: 1 cm = cm_px pixels, pixel (u, v) = world ((u - W/2)/cm_px, (W/2 - v)/cm_px).

Scene JSON: {"size":1024,"cm_px":8,"instances":[{"prop":"brannoch_axe","grip_px":[u,v],"z":0,"rot":[rx,ry,rz],
             "scale":1.0,"name":"current"}], "separate": true}
  rot is an XYZ Euler in degrees applied to the prop frame (rz turns it in the image plane, counter-clockwise).
  separate: also writes <out>-<name>.png per instance (transparent), so ghosts can be composed in 2D.
Usage: blender --background --python scripts/art/prop_render.py -- <scene.json> <out.png>
       blender --background --python scripts/art/prop_render.py -- --turnaround <prop> <out.png>
"""
import bpy, bmesh, json, math, sys, os
from mathutils import Matrix, Vector, Euler


def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def mat(name, col, rough=0.6, metal=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = (*col, 1)
    b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal
    return m


def obj_from_bm(name, bm, m):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); o.data.materials.append(m)
    for p in o.data.polygons: p.use_smooth = True
    return o


def lathe(name, profile, m, seg=40):
    """profile: [(radius, y)] bottom to top, revolved about +Y."""
    bm = bmesh.new(); rings = []
    for r, y in profile:
        ring = [bm.verts.new((r * math.cos(2 * math.pi * i / seg), y, r * math.sin(2 * math.pi * i / seg))) for i in range(seg)]
        rings.append(ring)
    for a, b in zip(rings, rings[1:]):
        for i in range(seg):
            bm.faces.new((a[i], a[(i + 1) % seg], b[(i + 1) % seg], b[i]))
    bm.faces.new(list(reversed(rings[0]))); bm.faces.new(rings[-1])
    return obj_from_bm(name, bm, m)


def slab(name, outline, thick_back, thick_edge, edge_idx, m):
    """Flat plate in XY from an outline polygon; vertices listed in edge_idx are thinned to thick_edge (a bevelled edge)."""
    bm = bmesh.new(); n = len(outline); top, bot = [], []
    for i, (x, y) in enumerate(outline):
        t = (thick_edge if i in edge_idx else thick_back) / 2
        top.append(bm.verts.new((x, y, t))); bot.append(bm.verts.new((x, y, -t)))
    bm.faces.new(top); bm.faces.new(list(reversed(bot)))
    for i in range(n):
        j = (i + 1) % n; bm.faces.new((bot[i], bot[j], top[j], top[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = obj_from_bm(name, bm, m)
    for p in o.data.polygons: p.use_smooth = False
    return o


def build_brannoch_axe(tag):
    wood = mat("wood", (0.55, 0.42, 0.3)); steel = mat("steel", (0.7, 0.72, 0.75), 0.35, 0.3)
    parts = [lathe(f"{tag}_handle", [(1.9, 0), (2.2, 2), (1.8, 4), (1.6, 30), (1.7, 60), (2.0, 72), (0.01, 72.2)], wood)]
    head = [(-2.6, 73.5), (6, 75), (27, 69), (24, 57), (20, 47), (17, 48), (11, 55), (6, 61), (4, 64), (-2.6, 64)]
    parts.append(slab(f"{tag}_head", head, 3.2, 0.35, {2, 3, 4}, steel))
    return parts


def build_valbrand_sword(tag):
    steel = mat("steel", (0.8, 0.82, 0.86), 0.3, 0.4); gold = mat("gold", (0.85, 0.65, 0.25), 0.35, 0.5)
    leather = mat("leather", (0.3, 0.22, 0.18)); gem = mat("gem", (0.2, 0.35, 0.9), 0.2)
    p = [lathe(f"{tag}_pommel", [(0.01, -4.5), (2.4, -3.2), (2.6, -2.2), (1.4, -0.5), (1.3, 0)], gold),
         lathe(f"{tag}_grip", [(1.3, 0), (1.5, 1), (1.4, 9), (1.5, 18), (1.3, 19)], leather)]
    guard = [(-14, 19), (-15.5, 21.5), (-12, 21), (-4, 21.5), (4, 21.5), (12, 21), (15.5, 21.5), (14, 19), (4, 19.5), (-4, 19.5)]
    p.append(slab(f"{tag}_guard", guard, 3.0, 3.0, set(), gold))
    gd = lathe(f"{tag}_gem", [(0.01, -0.9), (2.0, -0.5), (2.0, 0.5), (0.01, 0.9)], gem)
    gd.rotation_euler = (math.radians(90), 0, 0); gd.location = (0, 20.5, 1.7); p.append(gd)
    blade = [(-2.6, 21.5), (2.6, 21.5), (2.3, 110), (0, 121.5), (-2.3, 110)]
    p.append(slab(f"{tag}_blade", blade, 0.9, 0.15, {1, 2, 4, 0}, steel))
    return p


def build_velvette_goblet(tag):
    gold = mat("gold", (0.85, 0.65, 0.25), 0.3, 0.6)
    prof = [(0.01, 0), (4.0, 0.1), (4.2, 0.6), (1.2, 1.4), (0.8, 4), (1.6, 5.5), (0.8, 7), (0.9, 9), (2.5, 10.2), (4.8, 12.5),
            (5.6, 15.5), (5.5, 18), (5.2, 18), (5.2, 15.6), (4.5, 12.8), (0.01, 11)]
    return [lathe(f"{tag}_goblet", prof, gold, 48)]


PROPS = {"brannoch_axe": build_brannoch_axe, "valbrand_sword": build_valbrand_sword, "velvette_goblet": build_velvette_goblet}


def place(parts, loc, rot, scale):
    e = Euler([math.radians(a) for a in rot], "XYZ").to_matrix().to_4x4()
    M = Matrix.Translation(loc) @ e @ Matrix.Scale(scale, 4)
    for o in parts:
        o.matrix_world = M @ o.matrix_world


def setup(size, cm_px):
    sc = bpy.context.scene; sc.render.engine = "CYCLES"; sc.cycles.samples = 32; sc.cycles.device = "CPU"
    sc.render.resolution_x = sc.render.resolution_y = size; sc.render.film_transparent = True
    sc.view_settings.view_transform = "Standard"
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); sc.collection.objects.link(cam); sc.camera = cam
    cam.data.type = "ORTHO"; cam.data.ortho_scale = size / cm_px; cam.location = (0, 0, 500); cam.data.clip_end = 2000
    w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True
    w.node_tree.nodes["Background"].inputs["Color"].default_value = (0.5, 0.5, 0.5, 1)
    w.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.6
    sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN")); sc.collection.objects.link(sun)
    sun.data.energy = 3.0; sun.rotation_euler = (math.radians(35), math.radians(-30), math.radians(20))


def render(path):
    bpy.context.scene.render.filepath = os.path.abspath(path); bpy.ops.render.render(write_still=True)


def main():
    argv = sys.argv[sys.argv.index("--") + 1:]
    clear()
    if argv[0] == "--turnaround":
        prop, out = argv[1], argv[2]
        setup(512, 512 / 140); views = [(0, 0, 0), (0, 45, 0), (0, 90, 0), (-60, 0, 0)]
        tmp = []
        for i, r in enumerate(views):
            for o in list(bpy.data.objects):
                if o.type == "MESH": bpy.data.objects.remove(o)
            parts = PROPS[prop](prop); place(parts, Vector((0, -60, 0)), r, 1.0)
            p = out.replace(".png", f"-v{i}.png"); render(p); tmp.append(p)
        from_imgs = tmp
        try:
            import numpy  # noqa: F401
        except ImportError:
            pass
        print("TURNAROUND", from_imgs)
        return
    scene = json.load(open(argv[0])); out = argv[1]
    size, cm_px = scene.get("size", 1024), scene["cm_px"]; setup(size, cm_px)
    groups = []
    for k, inst in enumerate(scene["instances"]):
        u, v = inst["grip_px"]; loc = Vector(((u - size / 2) / cm_px, (size / 2 - v) / cm_px, inst.get("z", 0)))
        parts = PROPS[inst["prop"]](f"{inst['prop']}_{k}"); place(parts, loc, inst.get("rot", [0, 0, 0]), inst.get("scale", 1))
        groups.append((inst.get("name", str(k)), parts))
    render(out)
    if scene.get("separate"):
        for name, parts in groups:
            for n2, p2 in groups:
                for o in p2: o.hide_render = (n2 != name)
            render(out.replace(".png", f"-{name}.png"))


main()
