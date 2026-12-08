# Build Lirien's crystal prop from a silhouette fit (art/lirien/vfx/_work/geo/fit.py) and render proof views.
# blender --background --python build_crystal.py -- <fit.json> <outdir> <name>
# kind "pane": hexagonal prism (ring radius 1, cross-section squashed by k, length L) with a pyramid cap c, apex offset (ax, ay)
# kind "prism": hexagonal bipyramid, apex up u, apex down d (ring radius 1)
# blender ... -- <fit.json> <outdir> <name> [zoom]
# Units: ring radius = 1. The "used" camera reproduces the painted piece's angle: ortho, looking along +Y, Z up.
import bpy, bmesh, sys, json, math, os
from mathutils import Matrix, Vector
argv = sys.argv[sys.argv.index("--") + 1:]
fit, out, name = json.load(open(argv[0])), argv[1], argv[2]
ZOOM = float(argv[3]) if len(argv) > 3 else 1.0  # >1 frames the used view looser (piece stays the same px size)
os.makedirs(os.path.join(out, "views"), exist_ok=True)
kind, x, W, H = fit["kind"], fit["x"], fit["W"], fit["H"]
n = 5 if kind == "pane" else 2
p, (rx, ry, rz), s, ox, oy = x[:n], x[n:n+3], x[n+3], x[n+4], x[n+5]
ring = [(math.cos(i * math.pi / 3), math.sin(i * math.pi / 3)) for i in range(6)]
if kind == "pane":
    L, c, k, ax, ay = p
    V = [(a, b * k, 0) for a, b in ring] + [(a, b * k, L) for a, b in ring] + [(ax, ay, L + c)]
else:
    u, d = p
    V = [(a, b, 0) for a, b in ring] + [(0, 0, u), (0, 0, -d)]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
me = bpy.data.meshes.new(name); bm = bmesh.new()
for v in V: bm.verts.new(v)
bmesh.ops.convex_hull(bm, input=bm.verts)
bm.to_mesh(me); bm.free()
ob = bpy.data.objects.new(name, me); sc.collection.objects.link(ob)
def R(a, b, cc):
    return Matrix.Rotation(cc, 3, "Z") @ Matrix.Rotation(b, 3, "Y") @ Matrix.Rotation(a, 3, "X")
USED = R(rx, ry, rz)
# materials: crystal colour (pale blue body, violet edge glow) and clay
col = bpy.data.materials.new("crystal"); col.use_nodes = True
bs = col.node_tree.nodes["Principled BSDF"]
bs.inputs["Base Color"].default_value = (0.62, 0.78, 1.0, 1); bs.inputs["Roughness"].default_value = 0.15
bs.inputs["Emission Color"].default_value = (0.55, 0.45, 1.0, 1); bs.inputs["Emission Strength"].default_value = 0.35
clay = bpy.data.materials.new("clay"); clay.use_nodes = True
clay.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.7, 0.68, 0.64, 1)
flat = bpy.data.materials.new("silhouette"); flat.use_nodes = True
nt = flat.node_tree; nt.nodes.clear()
em = nt.nodes.new("ShaderNodeEmission"); em.inputs["Color"].default_value = (1, 1, 1, 1)
mo = nt.nodes.new("ShaderNodeOutputMaterial"); nt.links.new(em.outputs[0], mo.inputs[0])
me.materials.append(col)
# light + world
sc.world = bpy.data.worlds.new("w"); sc.world.color = (0.03, 0.03, 0.05)
for loc, e in (((4, -6, 6), 900), ((-5, -3, 2), 300), ((0, 6, 4), 400)):
    ld = bpy.data.lights.new("l", "AREA"); ld.energy = e; ld.size = 4
    lo = bpy.data.objects.new("l", ld); lo.location = loc; sc.collection.objects.link(lo)
    lo.rotation_euler = (Vector((0, 0, 0)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
cd = bpy.data.cameras.new("cam"); cd.type = "ORTHO"
cam = bpy.data.objects.new("cam", cd); sc.collection.objects.link(cam); sc.camera = cam
sc.render.engine = "BLENDER_EEVEE_NEXT" if "BLENDER_EEVEE_NEXT" in [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items] else "BLENDER_EEVEE"
sc.render.film_transparent = True; sc.render.image_settings.file_format = "PNG"; sc.render.image_settings.color_mode = "RGBA"
def shoot(path, rot, mat, res, view):
    ob.matrix_world = rot.to_4x4(); me.materials[0] = mat
    sc.render.resolution_x, sc.render.resolution_y = res
    if view == "used":  # pixel (px, py) <-> X = (px - ox)/s, Z = -(py - oy)/s, at SS x the piece size
        cam.rotation_euler = (math.pi / 2, 0, 0)
        cam.location = ((W / 2 - ox) / s, -20, -(H / 2 - oy) / s); cd.ortho_scale = max(W, H) / s * ZOOM
    else:  # frame the whole crystal from a direction (yaw, pitch in degrees)
        yaw, pitch = view
        d = Vector((math.sin(math.radians(yaw)) * math.cos(math.radians(pitch)), -math.cos(math.radians(yaw)) * math.cos(math.radians(pitch)), math.sin(math.radians(pitch))))
        cen = sum((ob.matrix_world @ v.co for v in me.vertices), Vector()) / len(me.vertices)
        cam.location = cen + d * 20; cam.rotation_euler = (-d).to_track_quat("-Z", "Z" if abs(pitch) < 80 else "Y").to_euler()
        ext = max((ob.matrix_world @ v.co - cen).length for v in me.vertices); cd.ortho_scale = ext * 2.3
    sc.render.filepath = path; bpy.ops.render.render(write_still=True)
SS = 4
ID = Matrix.Identity(3)
views = {"front": (0, 0), "three_quarter": (40, 0), "side": (90, 0), "tilted_30": (30, 30), "top_down": (0, 89.9)}
for vn, v in views.items():
    for mn, m in (("clay", clay), ("color", col)):
        shoot(os.path.join(out, "views", f"{vn}-{mn}.png"), ID, m, (512, 512), v)
for mn, m in (("clay", clay), ("color", col), ("sil", flat)):
    shoot(os.path.join(out, "views", f"used-{mn}.png"), USED, m, (W * SS, H * SS), "used")
ob.matrix_world = USED.to_4x4(); me.materials[0] = col
json.dump({"kind": kind, "params": p, "rot_xyz_rad": [rx, ry, rz], "used_camera": {"ortho_scale": max(W, H) / s * ZOOM, "zoom": ZOOM, "px_per_unit": s, "piece_px": [W, H], "offset_px": [ox, oy], "supersample": SS},
           "verts": [list(v) for v in V], "fit_iou": fit["iou"]}, open(os.path.join(out, "views", "views.json"), "w"), indent=1)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out, f"{name}.blend"))
print("BUILT", name)
