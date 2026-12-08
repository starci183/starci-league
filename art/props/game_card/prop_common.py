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
