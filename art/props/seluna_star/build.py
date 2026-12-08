# Seluna eight-point star (designed symmetric shape; owner gate 5), matching the star in icon art/seluna/final/p-starlight-grace.png
# (also q-falling-star and the central star of r-constellation-wish). Faceted cut-gem solid: 4 long points (up/down/left/right),
# 4 short diagonal points; every point is a RIDGE (two facets meeting along the point's centre line, raised centre apex).
# Face-on ortho render (the VFX board is a flat 2D view): 100 px = 1 unit, star centre at the image centre.
# Rebuild: "C:/Program Files/Blender Foundation/Blender 4.5/blender.exe" --background --python build.py -- <outdir>
import bpy, bmesh, math, sys, os
out = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else os.path.dirname(os.path.abspath(__file__))
PX = 100.0                       # image px per Blender unit
LONG, SHORT, VALLEY = 3.20, 2.44, 1.46   # tip radius (long), tip radius (diagonal), inner valley radius (units)
VA = 26.0                        # valley angle off a long axis, degrees (valley between a long and a short point)
HEIGHT, THICK = 0.80, 0.14       # apex height above the rim plane, slab thickness below it
def build_star(name="seluna_star"):
    bm = bmesh.new(); ring = []
    for k in range(8):
        a = k * math.pi / 4; tip = LONG if k % 2 == 0 else SHORT
        va = a + math.radians(VA if k % 2 == 0 else 45 - VA)   # valley after this tip, clockwise
        ring.append((tip * math.sin(a), tip * math.cos(a)))      # clockwise from the up tip: x right, y up
        ring.append((VALLEY * math.sin(va), VALLEY * math.cos(va)))
    n = len(ring)
    top = [bm.verts.new((x, y, 0)) for x, y in ring]; bot = [bm.verts.new((x, y, -THICK)) for x, y in ring]
    apex = bm.verts.new((0, 0, HEIGHT))
    for i in range(n):                                           # facets: apex, point i, point i+1 (clockwise seen from +Z -> reverse)
        bm.faces.new((apex, top[(i + 1) % n], top[i]))
        bm.faces.new((top[i], top[(i + 1) % n], bot[(i + 1) % n], bot[i]))
    bm.faces.new(bot)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    for p in me.polygons: p.use_smooth = False
    return ob
def mat(name, rgb, em=0.0, rough=0.7):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*rgb, 1); b.inputs["Roughness"].default_value = rough
    b.inputs["Emission Color"].default_value = (*rgb, 1); b.inputs["Emission Strength"].default_value = em
    return m
def setup_scene(res=1024):
    sc = bpy.context.scene
    ids = [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items]
    sc.render.engine = "BLENDER_EEVEE_NEXT" if "BLENDER_EEVEE_NEXT" in ids else "BLENDER_EEVEE"
    sc.render.resolution_x = sc.render.resolution_y = res; sc.render.film_transparent = True
    sc.view_settings.view_transform = "Standard"
    sc.world = bpy.data.worlds.new("w"); sc.world.use_nodes = True
    bg = sc.world.node_tree.nodes["Background"]; bg.inputs[0].default_value = (0.5, 0.5, 0.5, 1); bg.inputs[1].default_value = 0.35
    return sc
def camera(sc, loc, rot_deg, scale=10.24):
    bpy.ops.object.camera_add(location=loc, rotation=[math.radians(a) for a in rot_deg])
    cam = bpy.context.object; cam.data.type = "ORTHO"; cam.data.ortho_scale = scale; sc.camera = cam; return cam
def render(sc, path): sc.render.filepath = path; bpy.ops.render.render(write_still=True)
def sheet(paths, dest, res):
    import numpy as np
    imgs = []
    for p in paths:
        im = bpy.data.images.load(p); a = np.empty(res * res * 4, dtype="f"); im.pixels.foreach_get(a); imgs.append(a.reshape(res, res, 4))
    s = np.concatenate(imgs, axis=1); out_im = bpy.data.images.new("sheet", s.shape[1], s.shape[0], alpha=True)
    out_im.pixels.foreach_set(s.ravel()); out_im.filepath_raw = dest; out_im.file_format = "PNG"; out_im.save()
if __name__ == "__main__":
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = setup_scene()
    ob = build_star(); ob.data.materials.append(mat("clay", (0.72, 0.70, 0.66)))
    bpy.ops.object.light_add(type="SUN", location=(-3, 4, 8), rotation=[math.radians(35), 0, math.radians(-30)]); bpy.context.object.data.energy = 1.7
    bpy.ops.object.light_add(type="SUN", location=(4, -3, 6), rotation=[math.radians(-30), 0, math.radians(120)]); bpy.context.object.data.energy = 0.6
    cam = camera(sc, (0, 0, 10), (0, 0, 0))
    render(sc, os.path.join(out, "front-clay.png"))                       # the VFX angle: face-on, clay, 1024 on transparent
    sc.render.resolution_x = sc.render.resolution_y = 512; cam.data.ortho_scale = 8.0   # turnaround tiles (front, 3/4, side)
    render(sc, os.path.join(out, "_t0.png"))
    cam.location = (4.5, -4.5, 8.0); cam.rotation_euler = (math.radians(38), 0, math.radians(45)); render(sc, os.path.join(out, "_t1.png"))
    cam.location = (10, 0, 0.0); cam.rotation_euler = (math.radians(90), 0, math.radians(90)); render(sc, os.path.join(out, "_t2.png"))
    sheet([os.path.join(out, f"_t{i}.png") for i in range(3)], os.path.join(out, "turnaround.png"), 512)
    for i in range(3): os.remove(os.path.join(out, f"_t{i}.png"))
    # silhouette: flat white emission, face-on
    sc.render.resolution_x = sc.render.resolution_y = 1024; cam.data.ortho_scale = 10.24; cam.location = (0, 0, 10); cam.rotation_euler = (0, 0, 0)
    ob.data.materials.clear(); ob.data.materials.append(mat("white", (1, 1, 1), 5.0)); sc.world.node_tree.nodes["Background"].inputs[1].default_value = 0.0
    for o in list(bpy.data.objects):
        if o.type == "LIGHT": bpy.data.objects.remove(o)
    render(sc, os.path.join(out, "silhouette.png"))
    # restore the clay material before saving the .blend
    ob.data.materials.clear(); ob.data.materials.append(bpy.data.materials["clay"])
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out, "seluna_star.blend"))
