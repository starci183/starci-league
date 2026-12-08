"""Shared helpers for the shared VFX shape props (game_card): clay material, soft light, ortho camera, render,
and a PIL contact sheet. Shape only: Codex paints over the renders. Imported by art/props/game_card/build_card.py."""
import math
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.samples = 48
    sc.cycles.use_denoising = True
    sc.render.resolution_x = sc.render.resolution_y = 1024
    sc.render.film_transparent = True
    sc.view_settings.view_transform = "Standard"
    w = bpy.data.worlds.new("w")
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = (0.8, 0.8, 0.8, 1)
    w.node_tree.nodes["Background"].inputs[1].default_value = 0.45
    sc.world = w
    return sc


def clay(name, grey):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (grey, grey, grey, 1)
    b.inputs["Roughness"].default_value = 0.85
    return m


def add_light_and_camera(scale):
    ld = bpy.data.lights.new("key", "AREA")
    ld.energy, ld.size = 420, 3
    lo = bpy.data.objects.new("key", ld)
    bpy.context.scene.collection.objects.link(lo)
    lo.location = (-5.0, 4.0, 1.8)
    lo.rotation_euler = (math.radians(-35), math.radians(-30), 0)
    lo.rotation_euler = (Vector((0, 0, 0)) - lo.location).to_track_quat("-Z", "Y").to_euler()
    cd = bpy.data.cameras.new("cam")
    cd.type, cd.ortho_scale = "ORTHO", scale
    co = bpy.data.objects.new("cam", cd)
    bpy.context.scene.collection.objects.link(co)
    co.location = (0, 0, 10)
    bpy.context.scene.camera = co
    return co


def make_obj(name, bm, mat, smooth=False):
    me = bpy.data.meshes.new(name)
    bm.normal_update()
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    ob.data.materials.append(mat)
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
        mod = ob.modifiers.new("split", "EDGE_SPLIT")
        mod.split_angle = math.radians(35)
    return ob


def render(path):
    bpy.context.scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)


# ---- added for the Noctua props -------------------------------------------------------------------------------
def lathe(bm, profile, n=40, axis="x"):
    """Revolve an open profile [(t, r), ...] (first and last r == 0 = poles) around the X (or Y) axis."""
    def pt(t, r, a):
        c, s = r * math.cos(a), r * math.sin(a)
        return (t, c, s) if axis == "x" else (c, t, s)
    rings = []
    for t, r in profile:
        if r < 1e-9:
            rings.append([bm.verts.new(pt(t, 0, 0))])
        else:
            rings.append([bm.verts.new(pt(t, r, 2 * math.pi * i / n)) for i in range(n)])
    for a, b in zip(rings[:-1], rings[1:]):
        for i in range(n):
            j = (i + 1) % n
            if len(a) == 1 and len(b) == 1:
                continue
            if len(a) == 1:
                bm.faces.new((a[0], b[j], b[i]))
            elif len(b) == 1:
                bm.faces.new((a[i], a[j], b[0]))
            else:
                bm.faces.new((a[i], a[j], b[j], b[i]))


def glow(name):
    """Pure white emission, for the silhouette pass."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    for nd in list(nt.nodes):
        nt.nodes.remove(nd)
    e = nt.nodes.new("ShaderNodeEmission")
    e.inputs["Color"].default_value = (1, 1, 1, 1)
    o = nt.nodes.new("ShaderNodeOutputMaterial")
    nt.links.new(e.outputs[0], o.inputs[0])
    return m


def bbox_xy():
    """World bounding box (xmin, xmax, ymin, ymax) of every renderable mesh."""
    bpy.context.view_layer.update()
    xs, ys = [], []
    for ob in bpy.context.scene.objects:
        if ob.type == "MESH" and not ob.hide_render:
            for v in ob.data.vertices:
                w = ob.matrix_world @ v.co
                xs.append(w.x)
                ys.append(w.y)
    return min(xs), max(xs), min(ys), max(ys)


def shoot(path, fill=0.92, scale=None):
    """Frame the visible meshes (centre of their bbox, ortho scale = longest side / fill unless `scale`), render the clay
    image to `path` and a pure-white silhouette to `<path stem>-sil.png`. Returns the ortho scale used."""
    sc = bpy.context.scene
    cam = sc.camera
    x0, x1, y0, y1 = bbox_xy()
    cam.location = ((x0 + x1) / 2, (y0 + y1) / 2, 10)
    cam.data.ortho_scale = scale or max(x1 - x0, y1 - y0) / fill
    render(path)
    # silhouette pass: white emission, black world, no denoise
    saved = {ob.name: list(ob.data.materials) for ob in sc.objects if ob.type == "MESH"}
    wm = glow("sil")
    for ob in sc.objects:
        if ob.type == "MESH":
            ob.data.materials.clear()
            ob.data.materials.append(wm)
    bg = sc.world.node_tree.nodes["Background"]
    old = bg.inputs[1].default_value
    bg.inputs[1].default_value = 0
    for o in sc.objects:
        if o.type == "LIGHT":
            o.hide_render = True
    sc.cycles.use_denoising = False
    render(Path(path).with_name(Path(path).stem + "-sil.png"))
    sc.cycles.use_denoising = True
    bg.inputs[1].default_value = old
    for o in sc.objects:
        if o.type == "LIGHT":
            o.hide_render = False
    for ob in sc.objects:
        if ob.type == "MESH":
            ob.data.materials.clear()
            for m in saved[ob.name]:
                ob.data.materials.append(m)
    return cam.data.ortho_scale
