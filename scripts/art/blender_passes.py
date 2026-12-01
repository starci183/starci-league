"""Exports ControlNet control maps from a Blender scene (owner, 2026-11-30: AI must be locked to real 3D geometry).
For one of blender_icons_match.py's scenes (q/e/r/p) or "board": writes <out>/<name>-depth.png (white = near, black = far)
and <name>-normal.png; the line art comes from the Freestyle "-line.png" that the match script already renders
(scripts/art/controlnet_prep.py inverts it to white-on-black).
Run: blender -b -P scripts/art/blender_passes.py -- <out_dir> <q|e|r|p|board>"""
import os
import sys

import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import blender_lirien as L
import blender_icons_match as M

ARGS = sys.argv[sys.argv.index("--") + 1:]
L.OUT = M.L.OUT = ARGS[0]
key = ARGS[1]


def passes(name):
    sc = bpy.context.scene
    vl = sc.view_layers[0]
    vl.use_pass_z = True
    vl.use_pass_normal = True
    sc.render.use_freestyle = False
    # every surface writes depth and normals (the see-through ice too), so the maps hold the whole geometry
    for m in bpy.data.materials:
        m.surface_render_method = "DITHERED"
        b = m.node_tree.nodes.get("Principled BSDF") if m.use_nodes else None
        if b:
            b.inputs["Alpha"].default_value = 1.0
            b.inputs["Transmission Weight"].default_value = 0.0
    sc.use_nodes = True
    nt = sc.node_tree
    for n in list(nt.nodes):
        if n.type not in ("R_LAYERS", "COMPOSITE"):
            nt.nodes.remove(n)
    rl, comp = nt.nodes["Render Layers"], nt.nodes["Composite"]
    # depth: normalize the Z pass, invert so near = white (the convention depth ControlNets expect)
    # map only the subject's depth range (the icon scenes sit 9..12.5 m from the camera): near = white, far/background = black
    mr = nt.nodes.new("CompositorNodeMapRange")
    mr.use_clamp = True
    mr.inputs["From Min"].default_value, mr.inputs["From Max"].default_value = 9.0, 12.5
    mr.inputs["To Min"].default_value, mr.inputs["To Max"].default_value = 1.0, 0.0
    nt.links.new(rl.outputs["Depth"], mr.inputs["Value"])
    nt.links.new(mr.outputs[0], comp.inputs[0])
    sc.render.filepath = os.path.join(L.OUT, name + "-depth.png")
    bpy.ops.render.render(write_still=True)
    # normal: camera-independent world normals mapped to 0..1 colour
    mul = nt.nodes.new("CompositorNodeMixRGB")
    mul.blend_type = "MULTIPLY"
    mul.inputs[0].default_value = 1
    mul.inputs[2].default_value = (0.5, 0.5, 0.5, 1)
    add = nt.nodes.new("CompositorNodeMixRGB")
    add.blend_type = "ADD"
    add.inputs[0].default_value = 1
    add.inputs[2].default_value = (0.5, 0.5, 0.5, 1)
    nt.links.new(rl.outputs["Normal"], mul.inputs[1])
    nt.links.new(mul.outputs[0], add.inputs[1])
    nt.links.new(add.outputs[0], comp.inputs[0])
    sc.render.filepath = os.path.join(L.OUT, name + "-normal.png")
    bpy.ops.render.render(write_still=True)


L.render_still = lambda name, extra: passes(name)
if key == "board":
    L.board()
else:
    {"q": M.match_q, "e": M.match_e, "r": M.match_r, "p": M.match_p}[key]()
