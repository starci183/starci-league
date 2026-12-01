"""Lirien built in real 3D with Blender (owner, 2026-11-30): the sketch must come from real geometry.

Run headless:  blender -b -P scripts/art/blender_lirien.py -- <out_dir> <part>
  part = board | splash | icon-q | icon-e | icon-r | icon-p | anim-q | anim-e | anim-r | anim-p | all
Stills render twice: "<name>-line.png" (Freestyle construction lines on flat ivory, the Pass-1 sketch) and
"<name>-lit.png" (lit, ivory crystal). Each still writes "<name>.json": exact projected guides (vanishing points, horizon,
the sceptre axis, flight paths) that scripts/art/guides.py draws on top. Animations render to "<name>/####.png".

The figure is a skin-modifier mannequin (joint graph + radii, subdivided): smooth organic body, posed by joint positions.
Lirien's crystal is IVORY WHITE. One sun from the upper-left front.
"""
import json
import math
import os
import sys

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUT = ARGS[0] if ARGS else os.path.abspath("lirien-blender")
PART = ARGS[1] if len(ARGS) > 1 else "all"
os.makedirs(OUT, exist_ok=True)

IVORY = (0.96, 0.93, 0.84, 1)
IVORY_DARK = (0.80, 0.74, 0.60, 1)
GOLD = (0.78, 0.60, 0.25, 1)
SUN_DIR = Vector((0.55, 0.45, -0.70)).normalized()  # light travels from upper-left front toward the scene


# ------------------------------------------------------------------ scene ----
def reset(res=(1024, 1024), engine="BLENDER_EEVEE_NEXT"):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = engine
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.render.film_transparent = False
    sc.world = bpy.data.worlds.new("w")
    sc.world.use_nodes = True
    sc.world.node_tree.nodes["Background"].inputs[0].default_value = (0.97, 0.96, 0.93, 1)
    sc.world.node_tree.nodes["Background"].inputs[1].default_value = 0.6
    sc.view_settings.view_transform = "Standard"
    sun_data = bpy.data.lights.new("sun", "SUN")
    sun_data.energy = 3.2
    sun = bpy.data.objects.new("sun", sun_data)
    sun.rotation_euler = SUN_DIR.to_track_quat("-Z", "Y").to_euler()
    sc.collection.objects.link(sun)
    return sc


def mat(name, color, transmission=0.0, rough=0.5, emit=None, strength=0.0, alpha=1.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = color
    b.inputs["Roughness"].default_value = rough
    b.inputs["Transmission Weight"].default_value = transmission
    if emit:
        b.inputs["Emission Color"].default_value = emit
        b.inputs["Emission Strength"].default_value = strength
    if alpha < 1:
        b.inputs["Alpha"].default_value = alpha
    return m


def link(obj, material=None):
    bpy.context.scene.collection.objects.link(obj)
    if material:
        obj.data.materials.append(material)
    return obj


def mesh_obj(name, verts, faces, material=None):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    me.update()
    return link(bpy.data.objects.new(name, me), material)


def frame(axis):
    a = Vector(axis).normalized()
    ref = Vector((0, 0, 1)) if abs(a.z) < 0.9 else Vector((1, 0, 0))
    u = a.cross(ref).normalized()
    return a, u, a.cross(u)


def shard(name, centre, axis, length, radius, sides=6, mid=0.55, twist=0.3, material=None):
    """A crystal: an n-gon belt with two tips along the axis."""
    a, u, v = frame(axis)
    c = Vector(centre)
    tip1, tip2 = c + a * length * (1 - mid), c - a * length * mid
    belt = [c + u * radius * math.cos(twist + i * 2 * math.pi / sides) + v * radius * math.sin(twist + i * 2 * math.pi / sides) for i in range(sides)]
    faces = []
    for i in range(sides):
        j = (i + 1) % sides
        faces += [(0, 2 + i, 2 + j), (1, 2 + j, 2 + i)]
    return mesh_obj(name, [tip1, tip2] + belt, faces, material)


def prism(name, centre, axis, length, radius, sides=6, cap=0.28, twist=0.0, material=None):
    a, u, v = frame(axis)
    c, h = Vector(centre), length / 2
    ring = lambda off: [c + a * off + u * radius * math.cos(twist + i * 2 * math.pi / sides) + v * radius * math.sin(twist + i * 2 * math.pi / sides) for i in range(sides)]
    verts = [c + a * h, c - a * h] + ring(h * (1 - cap)) + ring(-h * (1 - cap))
    faces = []
    for i in range(sides):
        j = (i + 1) % sides
        faces += [(0, 2 + i, 2 + j), (1, 2 + sides + j, 2 + sides + i), (2 + i, 2 + sides + i, 2 + sides + j, 2 + j)]
    return mesh_obj(name, verts, faces, material)


def hull_ice(name, centre, size, n=36, seed=1, material=None, squash=(1, 1, 1), box=False):
    """A jagged ice chunk: the convex hull of random points in an ellipsoid -> big uneven flat facets (not a regular prism)."""
    import bmesh
    import random
    rnd = random.Random(seed)
    bm = bmesh.new()
    for _ in range(n):
        while True:
            v = Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-1, 1)))
            if box or v.length <= 1:
                break
        bm.verts.new(Vector(centre) + Vector((v.x * size[0] * squash[0], v.y * size[1] * squash[1], v.z * size[2] * squash[2])))
    bmesh.ops.convex_hull(bm, input=bm.verts)
    bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(8), verts=bm.verts, edges=bm.edges)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    return link(bpy.data.objects.new(name, me), material)


def fractured_ice(name, centre, size, cells=40, seed=1, material=None, hull_points=16, box=False):
    """A crystal wall cracked into many sharp cells (Cell Fracture): the jagged faceted ice of Lirien's ward."""
    import addon_utils
    import random
    addon_utils.enable("bl_ext.user_default.cell_fracture", default_set=True)
    wall = hull_ice(name, centre, size, hull_points, seed, material, box=box)
    rnd = random.Random(seed + 100)
    pts = [Vector(centre) + Vector((rnd.uniform(-1, 1) * size[0], rnd.uniform(-1, 1) * size[1], rnd.uniform(-1, 1) * size[2])) * 0.9 for _ in range(cells)]
    cloud = mesh_obj(name + "_pts", pts, [])
    cloud.parent = wall
    bpy.ops.object.select_all(action="DESELECT")
    wall.select_set(True)
    bpy.context.view_layer.objects.active = wall
    bpy.ops.object.add_fracture_cell_objects(source={"VERT_CHILD"}, source_limit=cells, source_noise=0.0, margin=0.004,
                                             use_smooth_faces=False, use_sharp_edges=True, recursion=0, collection_name="")
    shards = [o for o in bpy.context.scene.objects if o.name.startswith(name + "_cell")]
    bpy.data.objects.remove(cloud)
    bpy.data.objects.remove(wall)
    for o in shards:
        if material and not o.data.materials:
            o.data.materials.append(material)
    return shards


def faceted_mass(name, outline, depth_of, step=150, jitter=0.35, relief=0.55, seed=3, material=None):
    """A low-poly crystal mass filling a screen outline: Delaunay triangles over the outline (and an interior grid),
    each vertex pushed forward/back so every big triangle is a facet facing its own way (Lirien's E crystal).
    `outline`: [(sx, sy)] screen px of the 1024 icon; `depth_of(sx, sy, d)` -> world point."""
    import random
    from mathutils.geometry import delaunay_2d_cdt
    rnd = random.Random(seed)
    pts = [Vector((x, y)) for x, y in outline]
    xs, ys = [p.x for p in pts], [p.y for p in pts]

    def inside(x, y):
        c = False
        for i in range(len(pts)):
            a, b = pts[i], pts[i - 1]
            if (a.y > y) != (b.y > y) and x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x:
                c = not c
        return c

    for gy in range(int(min(ys)), int(max(ys)) + 1, step):
        for gx in range(int(min(xs)), int(max(xs)) + 1, step):
            x, y = gx + rnd.uniform(-1, 1) * step * jitter, gy + rnd.uniform(-1, 1) * step * jitter
            if inside(x, y):
                pts.append(Vector((x, y)))
    n_out = len(outline)
    edges = [(i, (i + 1) % n_out) for i in range(n_out)]
    verts2, _, faces, *_ = delaunay_2d_cdt(pts, edges, [], 2, 1e-4)
    verts3 = []
    for i, v in enumerate(verts2):
        on_edge = i < n_out
        verts3.append(depth_of(v.x, v.y, 0.0 if on_edge else rnd.uniform(-relief, relief * 0.4)))
    return mesh_obj(name, verts3, [tuple(f) for f in faces], material)


def mpfb_human(base, height, gender=0.0, pose=None, material=None, see_through=False):
    """A real anatomical body from MPFB2 (MakeHuman), scaled to `height`, feet at `base`. `pose`: {bone: (x, y, z) degrees}."""
    import addon_utils
    addon_utils.enable("bl_ext.user_default.mpfb", default_set=True)
    from bl_ext.user_default.mpfb.services.humanservice import HumanService
    from bl_ext.user_default.mpfb.services.targetservice import TargetService
    macro = TargetService.get_default_macro_info_dict()
    macro.update({"gender": gender, "age": 0.45, "muscle": 0.45, "weight": 0.4, "proportions": 0.85, "height": 0.6, "cupsize": 0.55})
    macro["race"] = {"asian": 0.7, "caucasian": 0.3, "african": 0.0}
    h = HumanService.create_human(macro_detail_dict=macro)
    rig = HumanService.add_builtin_rig(h, "default")
    k = height / max(h.dimensions.z, 1e-6)
    rig.scale = (k, k, k)
    rig.location = base
    if pose:
        bpy.context.view_layer.objects.active = rig
        for bone, deg in pose.items():
            pb = rig.pose.bones.get(bone)
            if pb:
                pb.rotation_mode = "XYZ"
                pb.rotation_euler = tuple(math.radians(v) for v in deg)
    if material:
        h.data.materials.clear()
        h.data.materials.append(material)
    if see_through:
        col = bpy.data.collections.get("see_through") or bpy.data.collections.new("see_through")
        if col.name not in bpy.context.scene.collection.children:
            bpy.context.scene.collection.children.link(col)
        for o in (h, rig):
            for c in list(o.users_collection):
                c.objects.unlink(o)
            col.objects.link(o)
    sub = h.modifiers.new("sub", "SUBSURF")
    sub.levels = sub.render_levels = 1
    bpy.context.view_layer.update()
    return h, rig


def bone_world(rig, bone, tail=False):
    pb = rig.pose.bones[bone]
    return rig.matrix_world @ (pb.tail if tail else pb.head)


def queen_dress(h, rig, material, crystal, see_through=False):
    """Lirien's flared gown (from the hips to the floor) and crystal crown, fitted to an MPFB body via its bones."""
    hips = (bone_world(rig, "pelvis.L") + bone_world(rig, "pelvis.R")) / 2
    feet = (bone_world(rig, "foot.L") + bone_world(rig, "foot.R")) / 2
    head_top = bone_world(rig, "head", tail=True)
    height = (head_top - feet).length
    top_z, bot_z = hips.z + height * 0.05, feet.z
    bpy.ops.mesh.primitive_cone_add(vertices=48, radius1=height * 0.33, radius2=height * 0.11, depth=top_z - bot_z,
                                    location=(hips.x, hips.y, (top_z + bot_z) / 2), end_fill_type="NOTHING")
    gown = bpy.context.active_object
    gown.data.materials.append(material)
    bpy.ops.object.shade_smooth()
    made = [gown]
    for i, (dx, hh) in enumerate([(-0.5, 0.5), (-0.25, 0.75), (0.0, 1.0), (0.25, 0.75), (0.5, 0.5)]):
        c = head_top + Vector((dx * height * 0.05, 0, height * 0.035 * hh))
        made.append(shard(f"crown{i}", c, (dx * 0.3, 0, 1), height * 0.06 * hh, height * 0.008, 4, 0.3, i, crystal))
    if see_through:
        col = bpy.data.collections["see_through"]
        for o in made:
            for c in list(o.users_collection):
                c.objects.unlink(o)
            col.objects.link(o)
    return made


def rod(name, a, b, r, material=None):
    a, b = Vector(a), Vector(b)
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=(b - a).length, location=(a + b) / 2, vertices=16)
    o = bpy.context.active_object
    o.name = name
    o.rotation_euler = (b - a).to_track_quat("Z", "Y").to_euler()
    if material:
        o.data.materials.append(material)
    return o


def sphere(name, c, r, material=None, scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=c, segments=32, ring_count=16)
    o = bpy.context.active_object
    o.name = name
    o.scale = scale
    bpy.ops.object.shade_smooth()
    if material:
        o.data.materials.append(material)
    return o


def skin_figure(name, joints, bones, radii, material=None, root=0):
    """A smooth mannequin: joint graph with per-joint radii, skin modifier + subdivision."""
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(j) for j in joints], bones, [])
    me.update()
    o = link(bpy.data.objects.new(name, me), material)
    o.modifiers.new("skin", "SKIN")
    for i, r in enumerate(radii):
        sv = me.skin_vertices[0].data[i]
        sv.radius = (r, r) if isinstance(r, (int, float)) else r
        sv.use_root = i == root
    sub = o.modifiers.new("sub", "SUBSURF")
    sub.levels = sub.render_levels = 2
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    bpy.ops.object.shade_smooth()
    return o


# ------------------------------------------------------------------ Lirien ----
def lirien(base=(0, 0, 0), s=1.0, sceptre=True, cut_z=None, crown=True):
    """Lirien posed as on her card: right arm raised with the sceptre, left hand on the hip, flared gown, crystal crown.
    Returns the sceptre axis ends (world) for the guides."""
    B = Vector(base)
    P = lambda x, y, z: B + Vector((x, y, z)) * s
    body = mat("ivory", IVORY, rough=0.6)
    crystal = mat("crystal", (1.0, 0.97, 0.9, 1), transmission=0.55, rough=0.12)
    J = [P(0, 0, 1.02), P(0, 0, 1.22), P(0, 0.01, 1.40), P(0, 0.01, 1.53),  # pelvis, waist, chest, neck
         P(-0.19, 0, 1.46), P(-0.36, -0.06, 1.62), P(-0.40, -0.12, 1.86),  # right shoulder, elbow, wrist (raised)
         P(0.19, 0, 1.46), P(0.33, 0.02, 1.25), P(0.18, -0.05, 1.07)]      # left shoulder, elbow, wrist (on hip)
    bones = [(0, 1), (1, 2), (2, 3), (2, 4), (4, 5), (5, 6), (2, 7), (7, 8), (8, 9)]
    R = [0.13, 0.10, 0.13, 0.05, 0.055, 0.042, 0.035, 0.055, 0.042, 0.035]
    skin_figure("lirien_body", J, bones, R, body)
    sphere("lirien_head", P(0.0, -0.005, 1.68), 0.105 * s, body, (0.92, 1.0, 1.12))
    # face construction: a nose wedge pointing at the viewer side (-y), an eye-line ring and a centre-line ring on the head
    shard("nose", P(0.0, -0.105, 1.665), (0, -1, -0.35), 0.06 * s, 0.018 * s, 4, 0.5, 0.0, body)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.1 * s, minor_radius=0.003 * s, location=P(0, -0.005, 1.695))
    bpy.context.active_object.scale = (0.95, 1.02, 1)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.11 * s, minor_radius=0.003 * s, location=P(0, -0.005, 1.68), rotation=(0, math.pi / 2, 0))
    for w in (J[6], J[9]):
        sphere("hand", w, 0.042 * s, body, (1, 0.8, 1.2))
    # gown: a flared cone from the waist down (cut at cut_z when the board piece needs it)
    bottom = max(0.0, (cut_z - B.z) / s) if cut_z is not None else 0.0
    bpy.ops.mesh.primitive_cone_add(vertices=48, radius1=0.62 * s * (1 - bottom / 1.15 * 0.55), radius2=0.14 * s, depth=(1.15 - bottom) * s,
                                    location=P(0, 0.02, bottom + (1.15 - bottom) / 2), end_fill_type="NOTHING")
    gown = bpy.context.active_object
    gown.data.materials.append(body)
    bpy.ops.object.shade_smooth()
    # hair: a soft long mass down the back
    sphere("hair", P(0, 0.10, 1.50), 0.16 * s, body, (1.15, 0.5, 1.45))
    if crown:
        for i, (dx, h) in enumerate([(-0.08, 0.10), (-0.04, 0.15), (0.0, 0.20), (0.04, 0.15), (0.08, 0.10)]):
            shard(f"crown{i}", P(dx, -0.02, 1.80 + h / 2), (dx * 0.6, 0, 1), h * s, 0.018 * s, 4, 0.3, i, crystal)
    ends = None
    if sceptre:
        ax = Vector((-0.22, -0.10, 1.0)).normalized()
        hand = J[6]
        top, butt = hand + ax * 0.75 * s, hand - ax * 0.95 * s
        rod("sceptre", butt, top, 0.014 * s, mat("silver", (0.85, 0.85, 0.88, 1), rough=0.25))
        shard("sceptre_head", top + ax * 0.12 * s, ax, 0.30 * s, 0.05 * s, 6, 0.35, 0.2, crystal)
        ends = (butt - ax * 0.1 * s, top + ax * 0.32 * s)
    return ends


def soldier(name, base, s, mat_body):
    B = Vector(base)
    P = lambda x, y, z: B + Vector((x, y, z)) * s
    J = [P(0, 0, 0.95), P(0, 0, 1.25), P(0, 0, 1.45), P(-0.18, 0, 1.42), P(-0.3, -0.1, 1.2), P(-0.25, -0.25, 1.05),
         P(0.18, 0, 1.42), P(0.3, -0.05, 1.18), P(0.28, -0.2, 1.0), P(-0.1, 0, 0.5), P(-0.12, 0, 0.0), P(0.1, 0, 0.5), P(0.14, 0, 0.0)]
    bones = [(0, 1), (1, 2), (2, 3), (3, 4), (4, 5), (2, 6), (6, 7), (7, 8), (0, 9), (9, 10), (0, 11), (11, 12)]
    R = [0.14, 0.13, 0.06, 0.07, 0.05, 0.04, 0.07, 0.05, 0.04, 0.07, 0.05, 0.07, 0.05]
    skin_figure(name, J, bones, R, mat_body)
    sphere(name + "_helm", P(0, 0, 1.62), 0.12 * s, mat_body, (1, 1, 1.1))
    rod(name + "_spear", P(-0.27, -0.25, 0.2), P(-0.2, -0.3, 2.3), 0.012 * s, mat_body)


# ------------------------------------------------------------------ camera + render ----
def camera(loc, look, lens=50, ortho=None):
    cam_data = bpy.data.cameras.new("cam")
    cam_data.lens = lens
    if ortho:
        cam_data.type = "ORTHO"
        cam_data.ortho_scale = ortho
    cam = bpy.data.objects.new("cam", cam_data)
    cam.location = loc
    cam.rotation_euler = (Vector(look) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.collection.objects.link(cam)
    bpy.context.scene.camera = cam
    return cam


def project(p):
    sc = bpy.context.scene
    bpy.context.view_layer.update()
    v = world_to_camera_view(sc, sc.camera, Vector(p))
    return [v.x * sc.render.resolution_x, (1 - v.y) * sc.render.resolution_y]


def vanishing(direction):
    cam = bpy.context.scene.camera
    far = cam.location + Vector(direction).normalized() * 1e5
    v = world_to_camera_view(bpy.context.scene, cam, far)
    if v.z <= 0:
        return None
    return project(far)


def guides(name, extra):
    data = {"vp_x": vanishing((1, 0, 0)), "vp_x_neg": vanishing((-1, 0, 0)), "vp_depth": vanishing((0, 1, 0)), **extra}
    with open(os.path.join(OUT, name + ".json"), "w") as fh:
        json.dump(data, fh)


def render_still(name, guide_extra):
    sc = bpy.context.scene
    guides(name, guide_extra)
    # lit pass
    sc.render.use_freestyle = False
    sc.render.filepath = os.path.join(OUT, name + "-lit.png")
    bpy.ops.render.render(write_still=True)
    # line pass: Freestyle lines over flat light shading
    sc.render.use_freestyle = True
    sc.render.line_thickness_mode = "ABSOLUTE"
    sc.render.line_thickness = 1.4
    ls = sc.view_layers[0].freestyle_settings.linesets
    if not ls:
        sc.view_layers[0].freestyle_settings.linesets.new("lines")
    lset = sc.view_layers[0].freestyle_settings.linesets[0]
    lset.select_by_visibility = True
    lset.select_crease = lset.select_silhouette = lset.select_border = True
    sc.view_layers[0].freestyle_settings.crease_angle = math.radians(165)  # facet edges of low-poly crystal count as creases
    if lset.linestyle is None:
        lset.linestyle = bpy.data.linestyles.new("ink")
    lset.linestyle.color = (0.24, 0.21, 0.17)
    inside = bpy.data.collections.get("see_through")
    fs = sc.view_layers[0].freestyle_settings
    if inside and len(fs.linesets) < 2:
        # what is seen through the crystal: its lines are drawn even where the ice hides it, in a lighter ink
        l2 = fs.linesets.new("inside")
        l2.select_by_visibility = False
        l2.select_by_collection = True
        l2.collection = inside
        l2.select_silhouette = l2.select_border = l2.select_crease = True
        l2.linestyle = bpy.data.linestyles.new("inside_ink")
        l2.linestyle.color = (0.35, 0.45, 0.6)
    for m in bpy.data.materials:
        b = m.node_tree.nodes.get("Principled BSDF") if m.use_nodes else None
        if b:
            b.inputs["Transmission Weight"].default_value = 0.0
            b.inputs["Emission Strength"].default_value = 0.0
            b.inputs["Roughness"].default_value = 1.0
            b.inputs["Base Color"].default_value = (0.95, 0.93, 0.88, 1)
    sc.render.filepath = os.path.join(OUT, name + "-line.png")
    bpy.ops.render.render(write_still=True)


# ------------------------------------------------------------------ pieces ----
def board():
    reset()
    # the frontal square card behind her; her body is cut at its bottom edge, crown and sceptre rise above its top
    sq_bottom, sq_top, half = 0.62, 1.58, 0.52
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 0.35, (sq_bottom + sq_top) / 2), rotation=(math.pi / 2, 0, 0))
    card = bpy.context.active_object
    card.scale = (half * 2, sq_top - sq_bottom, 1)
    card.data.materials.append(mat("card", (0.16, 0.17, 0.24, 1), rough=0.9))
    for a, b in [((-half, sq_bottom), (half, sq_bottom)), ((half, sq_bottom), (half, sq_top)), ((half, sq_top), (-half, sq_top)), ((-half, sq_top), (-half, sq_bottom))]:
        rod("frame", (a[0], 0.34, a[1]), (b[0], 0.34, b[1]), 0.012, mat("gold", GOLD, rough=0.3))
    ends = lirien(cut_z=sq_bottom)
    # camera at the height of the cut: the gown's cut ring collapses onto one straight line, the square's bottom edge
    camera((0.25, -3.8, sq_bottom), (0, 0, 1.3), lens=55)
    render_still("board", {"axis": [project(ends[0]), project(ends[1])], "cut": [project((-half, 0.35, sq_bottom)), project((half, 0.35, sq_bottom))]})


def splash():
    reset()
    ends = lirien()
    camera((0.35, -1.15, 1.6), (0.0, 0, 1.64), lens=50)
    render_still("splash", {"axis": [project(ends[0]), project(ends[1])]})


def icon_q():
    reset()
    crystal = mat("crystal", (1.0, 0.97, 0.9, 1), transmission=0.55, rough=0.12)
    a, b = Vector((-2.6, 1.5, -1.3)), Vector((2.4, -3.0, 1.5))  # near lower-left -> far upper-right, ONE straight path
    axis = (b - a).normalized()
    for k, f in enumerate((0.2, 0.48, 0.74)):
        shard(f"q{k}", a + (b - a) * f, axis, 1.7, 0.3, 6, 0.55, 0.2 + k, crystal)
    camera((0.4, -9.0, 0.6), (0, 0, 0.2), lens=50)
    render_still("icon-q", {"paths": [[project(a), project(b)]]})


def icon_e():
    reset()
    crystal = mat("crystal", (1.0, 0.97, 0.9, 1), transmission=0.6, rough=0.1)
    prism("ward", (1.6, 0, 0.2), (0.05, 0.05, 1), 4.2, 1.1, 6, 0.3, 0.4, crystal)
    lirien((1.7, 0.3, -1.65), 0.75, sceptre=False)
    hit = Vector((0.6, -0.4, 0.4))
    src, out = Vector((-3.2, -0.5, 2.6)), Vector((-3.2, -0.6, -1.9))
    rod("beam_in", src, hit, 0.05, mat("violet", (0.7, 0.45, 0.95, 1), emit=(0.75, 0.5, 1, 1), strength=8))
    rod("beam_out", hit, out, 0.05, mat("ivorylight", IVORY, emit=(1, 0.95, 0.85, 1), strength=8))
    camera((0.4, -9.0, 0.6), (0, 0, 0.2), lens=50)
    render_still("icon-e", {"paths": [[project(src), project(hit)], [project(hit), project(out)]]})


def icon_r():
    reset()
    crystal = mat("crystal", (1.0, 0.97, 0.9, 1), transmission=0.55, rough=0.12)
    fall = Vector((0.55, 0.25, -1)).normalized()  # parallel falls converge to one vanishing point
    camera((0.4, -9.0, 0.6), (0, 0, 0.2), lens=50)
    paths = []
    for k, (x, y) in enumerate([(-2.6, -1.2), (-1.4, 0.6), (-0.4, -0.7), (0.6, 1.8), (-2.0, 2.2)]):
        top = Vector((x - 1.0, y, 2.8))
        shard(f"spear{k}", top + fall * 1.3, fall, 2.4, 0.18, 6, 0.6, k, crystal)
        paths.append([project(top), project(top + fall * 3.8)])
    armour = mat("armour", (0.55, 0.57, 0.62, 1), rough=0.35)
    for k, (x, y, s) in enumerate([(1.2, -1.0, 0.55), (2.2, -0.2, 0.5), (1.7, 1.2, 0.42), (2.9, 0.8, 0.4)]):
        soldier(f"sol{k}", (x, y, -1.05), s * 1.6, armour)
    render_still("icon-r", {"paths": paths, "vp_fall": vanishing(fall)})


def icon_p():
    reset()
    crystal = mat("crystal", (1.0, 0.97, 0.9, 1), transmission=0.55, rough=0.1)
    prism("prism", (0, 0, 0), (0.35, 0.1, 1), 3.6, 0.9, 6, 0.28, 0.5, crystal)
    for k, (x, z) in enumerate([(-2.2, 1.3), (2.1, 1.0), (-2.0, -1.3), (2.3, -1.6)]):
        shard(f"flake{k}", (x, -0.4, z), (0.3, 0, 1), 0.5, 0.12, 4, 0.5, k, crystal)
    camera((0.4, -9.0, 0.6), (0, 0, 0.2), lens=50)
    render_still("icon-p", {"paths": [[project((-0.9, -0.9, 0.55)), project((0.9, -0.9, -0.35))]]})


# ------------------------------------------------------------------ animations ----
LANE_X = [(i - 2) * 1.8 for i in range(5)]
FOE_Z, ALLY_Z = 1.2, -1.2


def anim_scene(frames):
    sc = reset((960, 540))
    sc.frame_start, sc.frame_end = 1, frames
    sc.render.fps = 30
    sc.world.node_tree.nodes["Background"].inputs[0].default_value = (0.05, 0.06, 0.10, 1)
    slot = mat("slot", (0.20, 0.22, 0.30, 1), rough=0.8)
    for x in LANE_X:
        for z in (FOE_Z, ALLY_Z):
            bpy.ops.mesh.primitive_cube_add(size=1, location=(x, 0.05, z))
            o = bpy.context.active_object
            o.scale = (1.2, 0.05, 1.5)
            o.data.materials.append(slot)
    camera((0, -12, 0), (0, 0, 0), ortho=11.5)
    # bloom for emissive light (compositor glare)
    sc.use_nodes = True
    nt = sc.node_tree
    rl, comp = nt.nodes["Render Layers"], nt.nodes["Composite"]
    gl = nt.nodes.new("CompositorNodeGlare")
    gl.glare_type = "FOG_GLOW"
    gl.threshold = 0.8
    gl.size = 7
    nt.links.new(rl.outputs[0], gl.inputs[0])
    nt.links.new(gl.outputs[0], comp.inputs[0])
    return sc


def key(o, f, loc=None, scale=None, hide=None):
    if loc is not None:
        o.location = loc
        o.keyframe_insert("location", frame=f)
    if scale is not None:
        o.scale = (scale,) * 3 if isinstance(scale, (int, float)) else scale
        o.keyframe_insert("scale", frame=f)
    if hide is not None:
        o.hide_render = hide
        o.keyframe_insert("hide_render", frame=f)


def burst(name, at, f0, crystal, n=8, r=0.9):
    """Impact: a flash and splinters flying out, both fading by scale."""
    flash = sphere(name + "_flash", at, 0.35, mat("flash", IVORY, emit=(1, 0.95, 0.85, 1), strength=12))
    key(flash, 1, scale=0.001)
    key(flash, f0, scale=0.001)
    key(flash, f0 + 3, scale=1.0)
    key(flash, f0 + 14, scale=0.001)
    for k in range(n):
        ang = k * 2 * math.pi / n + 0.2
        d = Vector((math.cos(ang), -0.2, math.sin(ang)))
        sp = shard(f"{name}_sp{k}", at, d, 0.35, 0.06, 4, 0.5, k, crystal)
        key(sp, 1, loc=at, scale=0.001)
        key(sp, f0, loc=at, scale=0.001)
        key(sp, f0 + 1, loc=at, scale=1)
        key(sp, f0 + 16, loc=Vector(at) + d * r, scale=0.001)


def fly_shard(name, src, dst, f_form, f_go, f_hit, crystal, length=0.9, radius=0.14):
    axis = (Vector(dst) - Vector(src)).normalized()
    sh = shard(name, (0, 0, 0), axis, length, radius, 6, 0.55, 0.3, crystal)
    trail = rod(name + "_trail", (0, 0, 0), -axis * 1.6, 0.05, mat("trail", IVORY, emit=(1, 0.96, 0.88, 1), strength=6))
    trail.parent = sh
    key(sh, 1, loc=src, scale=0.001)
    key(sh, f_form, loc=src, scale=0.001)
    key(sh, f_go, loc=src, scale=1)
    key(sh, f_hit, loc=dst, scale=1)
    key(sh, f_hit + 1, loc=dst, scale=0.001)
    for fc in sh.animation_data.action.fcurves:
        for kp in fc.keyframe_points:
            kp.interpolation = "QUAD"
    return sh


def anim_q():
    sc = anim_scene(90)
    crystal = mat("crystal", (1.0, 0.97, 0.9, 1), transmission=0.5, rough=0.1, emit=(1, 0.96, 0.88, 1), strength=0.6)
    src_card, dst = Vector((LANE_X[0], -0.3, ALLY_Z)), Vector((LANE_X[0], -0.3, FOE_Z))
    for i in range(3):
        hover = src_card + Vector((-0.6 + i * 0.6, 0, 1.3))
        f_go = 28 + i * 8
        fly_shard(f"q{i}", hover, dst, 4 + i * 3, f_go, f_go + 9, crystal)
        burst(f"qb{i}", dst + Vector((-0.3 + i * 0.3, 0, 0)), f_go + 9, crystal)


def anim_e():
    sc = anim_scene(90)
    crystal = mat("crystal", (1.0, 0.97, 0.9, 1), transmission=0.5, rough=0.1, emit=(1, 0.96, 0.88, 1), strength=0.5)
    ally, enemy = Vector((LANE_X[2], -0.3, ALLY_Z)), Vector((LANE_X[2], -0.3, FOE_Z))
    ward_c = ally + Vector((0, -0.2, 1.1))
    for k in range(5):
        p = prism(f"ward{k}", ward_c + Vector((-0.9 + k * 0.45, 0, 0)), (0, 0, 1), 0.9 + 0.5 * (1 - abs(k - 2) / 2), 0.2, 6, 0.3, k, crystal)
        key(p, 1, scale=(1, 1, 0.001))
        key(p, 6 + k * 2, scale=(1, 1, 0.001))
        key(p, 18 + k * 2, scale=(1, 1, 1))
    beam_in = rod("beam_in", (0, 0, 0), (0, 0, -1), 0.06, mat("violet", (0.7, 0.45, 0.95, 1), emit=(0.75, 0.5, 1, 1), strength=10))
    beam_in.location = enemy
    key(beam_in, 1, scale=(1, 1, 0.001))
    key(beam_in, 26, scale=(1, 1, 0.001))
    key(beam_in, 36, scale=(1, 1, (enemy - ward_c).length))
    key(beam_in, 52, scale=(1, 1, 0.001))
    beam_out = rod("beam_out", (0, 0, 0), (0, 0, 1), 0.07, mat("ivorylight", IVORY, emit=(1, 0.95, 0.85, 1), strength=10))
    beam_out.location = ward_c
    key(beam_out, 1, scale=(1, 1, 0.001))
    key(beam_out, 44, scale=(1, 1, 0.001))
    key(beam_out, 54, scale=(1, 1, (enemy - ward_c).length))
    key(beam_out, 70, scale=(1, 1, 0.001))
    burst("eb", enemy, 54, crystal)


def anim_r():
    sc = anim_scene(105)
    crystal = mat("crystal", (1.0, 0.97, 0.9, 1), transmission=0.5, rough=0.1, emit=(1, 0.96, 0.88, 1), strength=0.6)
    for i, x in enumerate(LANE_X):
        top, dst = Vector((x, -0.3, FOE_Z + 3.0)), Vector((x, -0.3, FOE_Z + 0.2))
        f_go = 34 + i * 4
        fly_shard(f"r{i}", top, dst, 6 + i * 3, f_go, f_go + 10, crystal, 1.4, 0.2)
        burst(f"rb{i}", dst, f_go + 10, crystal)


def anim_p():
    sc = anim_scene(90)
    crystal = mat("crystal", (1.0, 0.97, 0.9, 1), transmission=0.5, rough=0.1, emit=(1, 0.96, 0.88, 1), strength=0.6)
    tgt = Vector((LANE_X[0], -0.3, FOE_Z))
    fly_shard("p1", tgt + Vector((0, 0, -2.0)), tgt, 2, 6, 16, crystal)
    pr = prism("lodged", tgt + Vector((0.45, -0.2, 0.5)), (0.3, 0, 1), 0.55, 0.12, 6, 0.3, 0.3, crystal)
    key(pr, 1, scale=0.001)
    key(pr, 16, scale=0.001)
    key(pr, 22, scale=1)
    key(pr, 48, scale=1)
    key(pr, 50, scale=1.6)
    key(pr, 52, scale=0.001)
    fly_shard("p2", tgt + Vector((0, 0, -2.0)), tgt, 30, 36, 48, crystal)
    burst("pb", tgt + Vector((0.45, -0.2, 0.5)), 50, crystal, 10, 1.2)


def render_anim(name, fn):
    fn()
    sc = bpy.context.scene
    sc.render.filepath = os.path.join(OUT, name, "")
    sc.render.image_settings.file_format = "PNG"
    bpy.ops.render.render(animation=True)


STILLS = {"board": board, "splash": splash, "icon-q": icon_q, "icon-e": icon_e, "icon-r": icon_r, "icon-p": icon_p}
ANIMS = {"anim-q": anim_q, "anim-e": anim_e, "anim-r": anim_r, "anim-p": anim_p}

if __name__ == "__main__":
    for name, fn in STILLS.items():
        if PART in (name, "all", "stills"):
            fn()
    for name, fn in ANIMS.items():
        if PART in (name, "all", "anims"):
            render_anim(name, fn)
    print("DONE", OUT)
