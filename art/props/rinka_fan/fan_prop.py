"""rinka_fan: locked 3D model of Rinka's folding paper fan (gate 5, Blender), from art/rinka/final/q-fan-gust.png and card.jpg.

Measurements (cm): pivot at the origin, the fan opens upward around +Y in the XY plane, face toward +Z (camera).
- 17 sticks (2 thick guard sticks + 15 ribs), length R = 30. Ribs 0.9 wide, 0.25 thick, dark lacquered bamboo (#2a1410).
- Paper leaf from r = 11 to r = 29.5, pleated: 16 panels, each a valley-mountain fold (fold depth 0.9 cm), crimson paper
  (#c8142a) with a lighter blush stripe on every second panel (#f0506a), like the icon's radiating stripes.
- Thin gold rim along the outer edge (r 29.5..30) and a gold rivet (r 1.1) at the pivot.
- Spread: 150 deg fully open (icon / card); the script also renders 30, 75 and 110 deg for the opening stages.
Renders (orthographic down -Z, transparent, flat colour per part so the silhouette is exact):
  blender --background --python fan_prop.py -- <out_dir>
  -> fan-<spread>-<tilt>.png for spread in 30,75,110,150 and tilt in 0 (face-on) and 35 (leaning back, 3/4),
     fan-150-0-mask.png (white silhouette), turnaround.png sheet is made by the caller.
"""
import bpy, bmesh, math, sys, os
from mathutils import Euler

OUT = sys.argv[sys.argv.index("--") + 1]
os.makedirs(OUT, exist_ok=True)
R, R0, RIM = 30.0, 11.0, 29.5
N_PANEL = 16


def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def mat(name, col, rough=0.55, metal=0.0, emit=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = (*col, 1)
    b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal
    return m


def link(name, bm, m):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); o.data.materials.append(m)
    return o


def box(bm, cx, cy, w, h, d, ang, z=0.0):
    """A thin box centred on (cx, cy), long axis along angle ang (radians from +X)."""
    ca, sa = math.cos(ang), math.sin(ang)
    vs = []
    for dz in (-d / 2, d / 2):
        for (u, v) in ((-h / 2, -w / 2), (h / 2, -w / 2), (h / 2, w / 2), (-h / 2, w / 2)):
            vs.append(bm.verts.new((cx + u * ca - v * sa, cy + u * sa + v * ca, z + dz)))
    f = [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)]
    for q in f:
        bm.faces.new([vs[i] for i in q])


def build(spread_deg):
    clear()
    sp = math.radians(spread_deg)
    a0 = math.pi / 2 - sp / 2  # right guard angle
    dark = mat("rib", (0.16, 0.07, 0.05), 0.35)
    gold = mat("gold", (0.95, 0.70, 0.25), 0.3, 0.9)
    red = mat("paper", (0.78, 0.05, 0.12), 0.7)
    blush = mat("blush", (0.94, 0.32, 0.40), 0.7)
    # sticks
    bm = bmesh.new()
    n_st = N_PANEL + 1
    for i in range(n_st):
        a = a0 + sp * i / (n_st - 1)
        guard = i in (0, n_st - 1)
        L = R if guard else R0 + 2.0
        box(bm, math.cos(a) * L / 2, math.sin(a) * L / 2, 1.4 if guard else 0.9, L, 0.35 if guard else 0.25, a, z=0.6 if guard else -0.2)
    link("sticks", bm, dark)
    # paper leaf: pleated panels (valley at panel edges, mountain at panel middle)
    for side, m in ((0, red), (1, blush)):
        bm = bmesh.new()
        for p in range(N_PANEL):
            if (p % 2) != side:
                continue
            aL = a0 + sp * p / N_PANEL; aR = a0 + sp * (p + 1) / N_PANEL; aM = (aL + aR) / 2
            pts = []
            for (a, z) in ((aL, 0.0), (aM, 0.9), (aR, 0.0)):
                pts.append([(math.cos(a) * r, math.sin(a) * r, z) for r in (R0, RIM)])
            for (inner, outer), (inner2, outer2) in zip(pts, pts[1:]):
                vs = [bm.verts.new(v) for v in (inner, outer, outer2, inner2)]
                bm.faces.new(vs)
        link(f"paper{side}", bm, m)
    # gold rim band along the outer edge, and the rivet
    bm = bmesh.new(); seg = 64
    ring = []
    for i in range(seg + 1):
        a = a0 + sp * i / seg
        ring.append((bm.verts.new((math.cos(a) * RIM, math.sin(a) * RIM, 0.5)), bm.verts.new((math.cos(a) * R, math.sin(a) * R, 0.5))))
    for (a1, b1), (a2, b2) in zip(ring, ring[1:]):
        bm.faces.new((a1, b1, b2, a2))
    link("rim", bm, gold)
    bpy.ops.mesh.primitive_cylinder_add(radius=1.1, depth=1.2, location=(0, 0, 0.8))
    bpy.context.object.data.materials.append(gold)


def render(path, tilt, mask=False):
    sc = bpy.context.scene
    root = bpy.data.objects.new("root", None); sc.collection.objects.link(root)
    for o in list(sc.objects):
        if o is not root and o.parent is None and o.type == "MESH":
            o.parent = root
    root.rotation_euler = Euler((math.radians(-tilt), 0, 0))
    root.location = (0, -12, 0)
    cam = bpy.data.cameras.new("cam"); cam.type = "ORTHO"; cam.ortho_scale = 70
    co = bpy.data.objects.new("cam", cam); sc.collection.objects.link(co); co.location = (0, 0, 100); sc.camera = co
    for loc, e in (((30, 40, 80), 3.0), ((-40, -10, 60), 1.2)):
        L = bpy.data.lights.new("sun", "SUN"); L.energy = e
        lo = bpy.data.objects.new("sun", L); sc.collection.objects.link(lo); lo.location = loc
        lo.rotation_euler = Euler((math.radians(25), math.radians(15 if loc[0] > 0 else -20), 0))
    sc.render.engine = "BLENDER_EEVEE_NEXT" if "BLENDER_EEVEE_NEXT" in [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items] else "BLENDER_EEVEE"
    sc.render.resolution_x = sc.render.resolution_y = 1024
    sc.render.film_transparent = True
    sc.world = bpy.data.worlds.new("w"); sc.world.color = (0.25, 0.25, 0.25)
    if mask:
        w = mat("white", (1, 1, 1));
        for o in sc.objects:
            if o.type == "MESH":
                o.data.materials.clear(); o.data.materials.append(w)
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)


for spread in (30, 75, 110, 150):
    for tilt in (0, 35):
        build(spread); render(os.path.join(OUT, f"fan-{spread}-{tilt}.png"), tilt)
build(150); bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, "rinka_fan.blend"))
render(os.path.join(OUT, "fan-150-0-mask.png"), 0, mask=True)
print("FAN DONE")
