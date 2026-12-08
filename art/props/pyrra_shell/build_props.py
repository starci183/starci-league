"""Pyrra locked clay props (shape only; Codex paints over the renders). Units: card width = 1.
- pyrra_shell (Q Drum Shell, basic cannon): a short fat barrel-shaped drum shell, length 0.62, diameter 0.40, slightly bulged
  body, domed front cap, flat back with a short open lip, two raised rims (front and back) carrying 10 rivets each,
  a five-point star sticker on the side (raised 0.006). Axis = +X (points right in the side render).
- pyrra_rocket (R Grand Finale): cone nose (length 0.32), raised band, cylinder body (length 0.52, diameter 0.30) with a
  star sticker, four swept fins at the tail, short narrower nozzle. Axis = +X.
Renders per prop (1024x1024, ortho, transparent): side.png (axis to the right), up.png (axis straight up, as it flies up the
board), q34.png (three-quarter, axis up-right 45 deg tilted toward the camera). Greys: body 0.62, rims/band 0.85, star 0.95,
fins 0.45, nozzle 0.3.
Run: "C:/Program Files/Blender Foundation/Blender 4.5/blender.exe" --background --python art/props/pyrra_shell/build_props.py"""
import math
from pathlib import Path
import bpy
import bmesh
from mathutils import Vector, Euler

ROOT = Path(__file__).resolve().parent.parent


def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def mat(name, g):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (g, g, g, 1)
    b.inputs["Roughness"].default_value = 0.55
    m.diffuse_color = (g, g, g, 1)
    return m


def lathe(name, prof, m, seg=64):
    """prof: list of (x, r) along the axis X. Returns an object revolved about X."""
    bm = bmesh.new()
    rings = []
    for x, r in prof:
        ring = []
        for i in range(seg):
            a = 2 * math.pi * i / seg
            ring.append(bm.verts.new((x, r * math.cos(a), r * math.sin(a))))
        rings.append(ring)
    for k in range(len(rings) - 1):
        for i in range(seg):
            j = (i + 1) % seg
            bm.faces.new((rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i]))
    for ring in (rings[0], rings[-1]):
        if ring[0].co.length > 1e-6 and abs(ring[0].co.y) + abs(ring[0].co.z) > 1e-6:
            bm.faces.new(ring)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    ob.data.materials.append(m)
    for p in me.polygons:
        p.use_smooth = True
    return ob


def star(name, cx, r_body, size, m, thick=0.008):
    """Five-point star sticker lying on the cylinder side (facing -Y, the camera side)."""
    bm = bmesh.new()
    pts = []
    for i in range(10):
        a = math.pi / 2 + i * math.pi / 5
        rr = size if i % 2 == 0 else size * 0.42
        pts.append((cx + rr * math.cos(a), rr * math.sin(a)))
    top = [bm.verts.new((x, -(r_body + thick), z)) for x, z in pts]
    bot = [bm.verts.new((x, -(r_body - 0.01), z)) for x, z in pts]
    bm.faces.new(top)
    bm.faces.new(list(reversed(bot)))
    for i in range(10):
        j = (i + 1) % 10
        bm.faces.new((top[i], top[j], bot[j], bot[i]))
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    ob.data.materials.append(m)
    return ob


def rivets(x, r, n, m, size=0.018):
    obs = []
    for i in range(n):
        a = 2 * math.pi * i / n
        bpy.ops.mesh.primitive_uv_sphere_add(radius=size, location=(x, r * math.cos(a), r * math.sin(a)), segments=12, ring_count=8)
        o = bpy.context.active_object
        o.data.materials.append(m)
        obs.append(o)
    return obs


def build_shell():
    body, rim, st = mat("body", 0.62), mat("rim", 0.85), mat("star", 0.95)
    L, R = 0.62, 0.20
    prof = [(-L / 2, 0.0001), (-L / 2, R * 0.80), (-L / 2 + 0.01, R * 0.92)]
    for i in range(1, 20):
        t = i / 20
        prof.append((-L / 2 + t * (L - 0.06), R * (0.97 + 0.05 * math.sin(math.pi * t))))
    for i in range(0, 9):
        a = i / 8 * math.pi / 2
        prof.append((L / 2 - 0.06 + 0.10 * math.sin(a), R * 0.97 * math.cos(a) + 0.0001))
    parts = [lathe("shell_body", prof, body)]
    for x in (-L / 2 + 0.045, L / 2 - 0.085):
        parts.append(lathe("rim", [(x - 0.035, R * 1.0), (x - 0.03, R * 1.08), (x + 0.03, R * 1.08), (x + 0.035, R * 1.0)], rim))
        parts += rivets(x, R * 1.085, 10, rim)
    parts.append(star("star", -0.02, R * 1.02, 0.07, st))
    return parts


def build_rocket():
    body, rim, st, fin, noz = mat("body", 0.62), mat("band", 0.85), mat("star", 0.95), mat("fin", 0.45), mat("noz", 0.3)
    R, Lb, Ln = 0.15, 0.52, 0.32
    x0 = -Lb / 2
    parts = [lathe("rocket_body", [(x0, R * 0.85), (x0 + 0.02, R), (x0 + Lb, R)], body)]
    cone = [(x0 + Lb + Ln * t, R * (1 - t) ** 0.8 + 0.0001) for t in [i / 24 for i in range(25)]]
    parts.append(lathe("nose", cone, mat("nosemat", 0.7)))
    parts.append(lathe("band", [(x0 + Lb - 0.04, R), (x0 + Lb - 0.035, R * 1.09), (x0 + Lb + 0.02, R * 1.09), (x0 + Lb + 0.025, R)], rim))
    parts.append(lathe("band2", [(x0 + 0.02, R), (x0 + 0.025, R * 1.07), (x0 + 0.06, R * 1.07), (x0 + 0.065, R)], rim))
    parts.append(lathe("nozzle", [(x0 - 0.09, R * 0.62), (x0 - 0.09, R * 0.55), (x0 - 0.02, R * 0.72), (x0, R * 0.8)], noz))
    parts.append(star("star", 0.03, R, 0.06, st))
    for k in range(4):
        a = math.pi / 4 + k * math.pi / 2
        bm = bmesh.new()
        prof = [(x0 - 0.06, 0), (x0 + 0.16, 0), (x0 + 0.02, 0.16), (x0 - 0.08, 0.17)]
        vs = []
        for dz in (-0.012, 0.012):
            vs.append([bm.verts.new((x, R * 0.9 + y, dz)) for x, y in prof])
        bm.faces.new(vs[0]); bm.faces.new(list(reversed(vs[1])))
        for i in range(4):
            j = (i + 1) % 4
            bm.faces.new((vs[0][i], vs[0][j], vs[1][j], vs[1][i]))
        me = bpy.data.meshes.new("fin")
        bm.to_mesh(me)
        o = bpy.data.objects.new("fin", me)
        bpy.context.collection.objects.link(o)
        o.data.materials.append(fin)
        o.rotation_euler = (a, 0, 0)
        parts.append(o)
    return parts


def rig(parent_parts):
    root = bpy.data.objects.new("root", None)
    bpy.context.collection.objects.link(root)
    for p in parent_parts:
        p.parent = root
    return root


def scene_setup():
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_WORKBENCH"
    sh = sc.display.shading
    sh.light = "STUDIO"
    sh.color_type = "MATERIAL"
    sh.show_cavity = True
    sh.cavity_type = "WORLD"
    sc.render.resolution_x = sc.render.resolution_y = 1024
    sc.render.film_transparent = True
    sc.view_settings.view_transform = "Standard"
    cam = bpy.data.cameras.new("cam")
    cam.type = "ORTHO"
    cam.ortho_scale = 1.3
    co = bpy.data.objects.new("cam", cam)
    sc.collection.objects.link(co)
    co.location = (0, -5, 0)
    co.rotation_euler = (math.pi / 2, 0, 0)
    sc.camera = co
    for loc, e in (((-3, -4, 4), 3.0), ((4, -2, 1), 1.2), ((0, 3, 2), 1.0)):
        l = bpy.data.lights.new("l", "SUN")
        l.energy = e
        lo = bpy.data.objects.new("l", l)
        sc.collection.objects.link(lo)
        lo.location = loc
        lo.rotation_euler = (Vector((0, 0, 0)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    w = bpy.data.worlds.new("w")
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = (0.25, 0.25, 0.25, 1)
    sc.world = w


def render(root, out_dir, name, rot):
    root.rotation_euler = rot
    bpy.context.scene.render.filepath = str(out_dir / f"{name}.png")
    bpy.ops.render.render(write_still=True)


for prop, builder in (("pyrra_shell", build_shell), ("pyrra_rocket", build_rocket)):
    clear()
    scene_setup()
    root = rig(builder())
    out = ROOT / prop
    out.mkdir(exist_ok=True)
    render(root, out, "side", (0, 0, 0))
    render(root, out, "up", (0, -math.pi / 2, 0))
    render(root, out, "q34", Euler((0.35, -math.pi / 4, 0.25)))
    root.rotation_euler = (0, 0, 0)
    bpy.ops.wm.save_as_mainfile(filepath=str(out / f"{prop}.blend"))
