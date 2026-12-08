# Blender: Sylvaren's hunter's snare (icon E "Leafstep"): a living-wood sapling rooted at the left, bent over in an arch,
# a cord from its tip down to a forked trigger peg, and a rope noose ring lying on the ground. Shape only (Codex paints).
# Run: blender --background --python build_snare.py -- <outdir>
import bpy, math, sys, os
from mathutils import Vector
out = sys.argv[sys.argv.index("--") + 1]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
def mat(name, rgb, emit=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = (*rgb, 1); b.inputs["Roughness"].default_value = 0.7
    if emit: b.inputs["Emission Color"].default_value = (*rgb, 1); b.inputs["Emission Strength"].default_value = emit
    return m
WOOD = mat("wood", (0.55, 0.38, 0.22)); ROPE = mat("rope", (0.62, 0.85, 0.25), 1.5); LEAF = mat("leaf", (0.30, 0.62, 0.20)); CLAY = mat("clay", (0.7, 0.7, 0.7))
def tube(name, pts, r0, r1, m, res=12):
    cu = bpy.data.curves.new(name, "CURVE"); cu.dimensions = "3D"; cu.bevel_depth = 1; cu.bevel_resolution = 4; cu.use_fill_caps = True
    sp = cu.splines.new("NURBS"); sp.points.add(len(pts) - 1); sp.use_endpoint_u = True; sp.order_u = 4
    for i, p in enumerate(pts):
        sp.points[i].co = (*p, 1); sp.points[i].radius = r0 + (r1 - r0) * i / (len(pts) - 1)
    ob = bpy.data.objects.new(name, cu); sc.collection.objects.link(ob); ob.data.materials.append(m); return ob
# sapling: rooted at (-30,0,0), rises, arches over to tip at (22, 0, 30) (units cm)
arch = [(-30, 0, 0), (-31, 0, 14), (-26, 0, 30), (-14, 0, 40), (2, 0, 42), (14, 0, 38), (22, 0, 30)]
tube("sapling", arch, 2.2, 0.6, WOOD)
for a in (-50, 20, 160):  # roots
    r = math.radians(a); tube(f"root{a}", [(-30, 0, 1), (-30 + 6 * math.cos(r), 6 * math.sin(r), -0.5), (-30 + 11 * math.cos(r), 11 * math.sin(r), -1)], 1.4, 0.3, WOOD)
# leaves along the arch
for i, t in enumerate((0.25, 0.4, 0.55, 0.7, 0.85)):
    k = int(t * (len(arch) - 1)); p = Vector(arch[k]).lerp(Vector(arch[min(k + 1, len(arch) - 1)]), t * (len(arch) - 1) - k)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=1, location=p + Vector((0, 0, 3)), segments=12, ring_count=8)
    lf = bpy.context.active_object; lf.scale = (1.2, 0.35, 3.0); lf.rotation_euler = (math.radians(20 * (-1) ** i), math.radians(25 * (-1) ** i), 0); lf.data.materials.append(LEAF)
# cord from tip down to the trigger
tube("cord", [(22, 0, 30), (22.3, 0, 20), (22.5, 0, 10), (22.5, 0, 4)], 0.35, 0.35, ROPE)
# trigger peg (forked stick) at (22,0,0)
tube("peg", [(22, 0, -1), (22, 0, 3), (22, 0, 7)], 0.9, 0.7, WOOD)
tube("pegbar", [(19, 0, 5), (22.5, 0, 4.5), (26, 0, 4)], 0.6, 0.6, WOOD)
# noose ring on the ground, centred under the arch, a loop of rope (torus) + the running end to the peg
bpy.ops.mesh.primitive_torus_add(major_radius=24, minor_radius=0.6, location=(0, 0, 0.6), major_segments=96, minor_segments=10)
ring = bpy.context.active_object; ring.data.materials.append(ROPE)
tube("run", [(14, -20, 0.6), (18, -8, 1.5), (21, -1, 4)], 0.45, 0.4, ROPE)
# ground disc (shadow catcher only)
bpy.ops.mesh.primitive_plane_add(size=200, location=(0, 0, -1)); g = bpy.context.active_object; g.is_shadow_catcher = True
# light + camera (3/4 high like the icon)
bpy.ops.object.light_add(type="SUN", location=(0, 0, 100)); bpy.context.active_object.rotation_euler = (math.radians(40), 0, math.radians(30)); bpy.context.active_object.data.energy = 3
sc.render.engine = "CYCLES"; sc.cycles.samples = 32; sc.render.film_transparent = True; sc.render.resolution_x = sc.render.resolution_y = 768
sc.world = bpy.data.worlds.new("w"); sc.world.color = (0.3, 0.3, 0.3)
def cam(name, loc):
    bpy.ops.object.camera_add(location=loc); c = bpy.context.active_object; sc.camera = c
    d = Vector((-3, 0, 14)) - c.location; c.rotation_euler = d.to_track_quat("-Z", "Y").to_euler(); c.data.lens = 50
    for m, tag in ((None, "color"), (CLAY, "clay")):
        for ob in sc.objects:
            if ob.type in ("MESH", "CURVE") and not ob.is_shadow_catcher:
                if m: ob.data.materials.clear(); ob.data.materials.append(m)
        sc.render.filepath = os.path.join(out, f"{name}-{tag}.png"); bpy.ops.render.render(write_still=True)
cam("icon", (10, -150, 70))     # 3/4 from the front, ~25 deg down, like the icon
cam("side", (0, -170, 18))      # side-on, like the board view
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out, "sylvaren_snare.blend"))
