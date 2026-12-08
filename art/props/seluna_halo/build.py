# Seluna halo: the thin ornate golden double ring behind the central star of icon art/seluna/final/r-constellation-wish.png
# (designed symmetric shape; owner gate 5). Measured on the icon (star long tip R = 140 px = 3.20 units here, so 1 px = 0.0229 u):
# outer ring r = 128 px (0.91 R), ~3 px thick; inner ring r = 98 px (0.70 R), ~2 px thick; 4 small diamond marks on the
# diagonals between the rings (r = 113 px, 0.12 u half-length). No beads. Both rings sit behind the star, flat, same centre.
# Face-on ortho render, 100 px = 1 unit, centred. Also renders star-halo.png (the star prop in front of the halo, icon proportions).
# Rebuild: "C:/Program Files/Blender Foundation/Blender 4.5/blender.exe" --background --python build.py -- <outdir> [<combined png path>]
import bpy, bmesh, math, sys, os, importlib.util
here = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("star_build", os.path.join(here, "..", "seluna_star", "build.py"))
S = importlib.util.module_from_spec(spec); spec.loader.exec_module(S)
args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [here]
out = args[0]; combined = args[1] if len(args) > 1 else None
U = 0.0229                                              # units per icon px
OUTER_R, OUTER_T = 2.93, 0.07
INNER_R, INNER_T = 2.24, 0.05
MARK_R, MARK_L, MARK_W = 2.59, 0.12 * 1.6, 0.05         # diamond marks on the diagonals (centre radius, half-length, half-width)
DEPTH = 0.06                                            # slab thickness; halo sits at z = -0.2 (behind the star)
def ring(r, t, name, z=-0.2, seg=128):
    bm = bmesh.new(); o = [], []
    lo = [bm.verts.new((( r - t / 2) * math.cos(a), (r - t / 2) * math.sin(a), z)) for a in [i * math.tau / seg for i in range(seg)]]
    hi = [bm.verts.new((( r + t / 2) * math.cos(a), (r + t / 2) * math.sin(a), z)) for a in [i * math.tau / seg for i in range(seg)]]
    lo2 = [bm.verts.new((v.co.x, v.co.y, z - DEPTH)) for v in lo]; hi2 = [bm.verts.new((v.co.x, v.co.y, z - DEPTH)) for v in hi]
    for i in range(seg):
        j = (i + 1) % seg
        bm.faces.new((lo[i], hi[i], hi[j], lo[j])); bm.faces.new((lo2[j], hi2[j], hi2[i], lo2[i]))
        bm.faces.new((hi[i], hi2[i], hi2[j], hi[j])); bm.faces.new((lo[j], lo2[j], lo2[i], lo[i]))
    return finish(bm, name)
def mark(a, name, z=-0.2):
    c = (MARK_R * math.cos(a), MARK_R * math.sin(a)); u = (math.cos(a), math.sin(a)); v = (-u[1], u[0])
    pts = [(c[0] + u[0] * MARK_L, c[1] + u[1] * MARK_L), (c[0] + v[0] * MARK_W, c[1] + v[1] * MARK_W), (c[0] - u[0] * MARK_L, c[1] - u[1] * MARK_L), (c[0] - v[0] * MARK_W, c[1] - v[1] * MARK_W)]
    bm = bmesh.new(); t = [bm.verts.new((x, y, z)) for x, y in pts]; b = [bm.verts.new((x, y, z - DEPTH)) for x, y in pts]
    bm.faces.new(t)
    for i in range(4): j = (i + 1) % 4; bm.faces.new((t[j], t[i], b[i], b[j]))
    bm.faces.new(b[::-1]); return finish(bm, name)
def finish(bm, name):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); return ob
def halo_objects():
    obs = [ring(OUTER_R, OUTER_T, "outer"), ring(INNER_R, INNER_T, "inner")]
    obs += [mark(math.radians(45 + 90 * k), f"mark{k}") for k in range(4)]
    return obs
def lights():
    bpy.ops.object.light_add(type="SUN", location=(-3, 4, 8), rotation=[math.radians(35), 0, math.radians(-30)]); bpy.context.object.data.energy = 1.7
    bpy.ops.object.light_add(type="SUN", location=(4, -3, 6), rotation=[math.radians(-30), 0, math.radians(120)]); bpy.context.object.data.energy = 0.6
bpy.ops.wm.read_factory_settings(use_empty=True); sc = S.setup_scene()
halo_m = S.mat("halo_clay", (0.62, 0.55, 0.42)); halo = halo_objects()
for o in halo: o.data.materials.append(halo_m)
lights(); cam = S.camera(sc, (0, 0, 10), (0, 0, 0))
S.render(sc, os.path.join(out, "front-clay.png"))
sc.render.resolution_x = sc.render.resolution_y = 512; cam.data.ortho_scale = 8.0
S.render(sc, os.path.join(out, "_t0.png"))
cam.location = (4.5, -4.5, 8.0); cam.rotation_euler = (math.radians(38), 0, math.radians(45)); S.render(sc, os.path.join(out, "_t1.png"))
cam.location = (10, 0, 0.0); cam.rotation_euler = (math.radians(90), 0, math.radians(90)); S.render(sc, os.path.join(out, "_t2.png"))
S.sheet([os.path.join(out, f"_t{i}.png") for i in range(3)], os.path.join(out, "turnaround.png"), 512)
for i in range(3): os.remove(os.path.join(out, f"_t{i}.png"))
# combined: star in front of the halo, clay, face-on
star = S.build_star(); star.data.materials.append(S.mat("clay", (0.72, 0.70, 0.66)))
sc.render.resolution_x = sc.render.resolution_y = 1024; cam.data.ortho_scale = 10.24; cam.location = (0, 0, 10); cam.rotation_euler = (0, 0, 0)
S.render(sc, combined or os.path.join(out, "star-halo.png"))
bpy.data.objects.remove(star)
# silhouette: halo only, flat white
for o in halo: o.data.materials.clear(); o.data.materials.append(S.mat("white", (1, 1, 1), 5.0))
for o in list(bpy.data.objects):
    if o.type == "LIGHT": bpy.data.objects.remove(o)
sc.world.node_tree.nodes["Background"].inputs[1].default_value = 0.0
S.render(sc, os.path.join(out, "silhouette.png"))
for o in halo: o.data.materials.clear(); o.data.materials.append(halo_m)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out, "seluna_halo.blend"))
