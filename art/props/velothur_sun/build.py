# Velothur R sun crown (designed symmetric shape; owner gate 5): white-hot disc + ring of 12 pointed flame petals,
# alternating long/short, each petal a flattened lens tapering to a point, slight S-curl like icon r-gaze-of-the-deep.
# Renders front view (the board view) as clay + silhouette. blender --background --python build.py -- <outdir>
import bpy, bmesh, math, sys, os
out = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else "."
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
def mat(name, rgb, em=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = (*rgb, 1)
    b.inputs["Emission Color"].default_value = (*rgb, 1); b.inputs["Emission Strength"].default_value = em
    return m
core_m = mat("core", (1.0, 0.85, 0.45), 2.0); pet_m = mat("petal", (0.95, 0.45, 0.08), 0.6)
# core disc R=1
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.9, location=(0, 0, 0), segments=64, ring_count=32)
core = bpy.context.object; core.scale = (1, 1, 0.35); core.data.materials.append(core_m)
# petals: 2D lens shape extruded thin, base at r=0.85, tip at r=L
def petal(angle, L, wid, curl):
    bm = bmesh.new(); pts = []
    N = 24
    for i in range(N + 1):  # right edge base->tip
        t = i / N; r = 0.7 + (L - 0.7) * t
        w = wid * math.sin(math.pi * min(1, t * 1.15)) * (1 - t) ** 0.6
        off = curl * math.sin(math.pi * t) 
        pts.append((r, w + off))
    for i in range(N, -1, -1):
        t = i / N; r = 0.7 + (L - 0.7) * t
        w = wid * math.sin(math.pi * min(1, t * 1.15)) * (1 - t) ** 0.6
        off = curl * math.sin(math.pi * t)
        pts.append((r, -w + off))
    vs = [bm.verts.new((r * math.cos(angle) - y * math.sin(angle), r * math.sin(angle) + y * math.cos(angle), 0)) for r, y in pts[:-1]]
    f = bm.faces.new(vs)
    ex = bmesh.ops.extrude_face_region(bm, geom=[f]); 
    for v in [e for e in ex["geom"] if isinstance(e, bmesh.types.BMVert)]: v.co.z -= 0.12
    me = bpy.data.meshes.new("petal"); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new("petal", me); sc.collection.objects.link(ob); ob.data.materials.append(pet_m); ob.location.z = 0.06
for k in range(16):
    a = math.pi / 2 + k * math.tau / 16
    long = k % 2 == 0
    petal(a, 3.0 if long else 2.3, 0.42 if long else 0.32, 0.14)
# camera: front (board) view, ortho
bpy.ops.object.camera_add(location=(0, 0, 10)); cam = bpy.context.object; cam.data.type = "ORTHO"; cam.data.ortho_scale = 6.6
sc.camera = cam
bpy.ops.object.light_add(type="SUN", location=(2, -3, 6)); bpy.context.object.data.energy = 3
sc.world = bpy.data.worlds.new("w"); sc.world.color = (0, 0, 0)
sc.render.engine = "BLENDER_EEVEE_NEXT" if "BLENDER_EEVEE_NEXT" in [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items] else "BLENDER_EEVEE"
sc.render.resolution_x = sc.render.resolution_y = 1024; sc.render.film_transparent = True
sc.render.filepath = os.path.join(out, "turnaround.png"); bpy.ops.render.render(write_still=True)
# silhouette: flat white emission
for m in bpy.data.materials:
    b = m.node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = (1, 1, 1, 1); b.inputs["Emission Color"].default_value = (1, 1, 1, 1); b.inputs["Emission Strength"].default_value = 5
sc.render.filepath = os.path.join(out, "silhouette.png"); bpy.ops.render.render(write_still=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out, "velothur_sun.blend"))
