"""Painterly render INSIDE Blender (owner, 2026-11-30: Codex paints wrong space and invents; the geometry must stay exact).
Re-renders one of blender_icons_match.py's scenes with: dark ivory-tinted background, emissive light that blooms,
ivory crystal, then a compositor Kuwahara filter (brush-stroke paint look) + glare. No image model: every shape is the 3D one.
Run: blender -b -P scripts/art/blender_paint.py -- <out_dir> <q|e|r|p>"""
import os, sys
import bpy
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import blender_lirien as L
import blender_icons_match as M

ARGS = sys.argv[sys.argv.index("--") + 1:]
L.OUT = M.L.OUT = ARGS[0]
key = ARGS[1]

def paint_render(name):
    sc = bpy.context.scene
    sc.world.node_tree.nodes["Background"].inputs[0].default_value = (0.03, 0.035, 0.06, 1)
    sc.world.node_tree.nodes["Background"].inputs[1].default_value = 1.0
    # ivory crystal glows softly from inside so it reads on the dark wash
    for m in bpy.data.materials:
        b = m.node_tree.nodes.get("Principled BSDF") if m.use_nodes else None
        if b and m.name.startswith(("crystal", "ice")):
            b.inputs["Emission Color"].default_value = (1.0, 0.95, 0.85, 1)
            b.inputs["Emission Strength"].default_value = 0.35
    sc.render.use_freestyle = False
    sc.use_nodes = True
    nt = sc.node_tree
    for n in list(nt.nodes):
        if n.type not in ("R_LAYERS", "COMPOSITE"):
            nt.nodes.remove(n)
    rl, comp = nt.nodes["Render Layers"], nt.nodes["Composite"]
    kw = nt.nodes.new("CompositorNodeKuwahara")
    kw.variation = "ANISOTROPIC"
    for attr, val in (("size", 9), ("uniformity", 4), ("sharpness", 0.6), ("eccentricity", 1.0)):
        if hasattr(kw, attr):
            setattr(kw, attr, val)
        elif attr in kw.inputs:
            kw.inputs[attr].default_value = val
    gl = nt.nodes.new("CompositorNodeGlare")
    gl.glare_type = "FOG_GLOW"
    gl.threshold = 0.7
    gl.size = 8
    nt.links.new(rl.outputs[0], kw.inputs[0])
    nt.links.new(kw.outputs[0], gl.inputs[0])
    nt.links.new(gl.outputs[0], comp.inputs[0])
    sc.render.filepath = os.path.join(L.OUT, name + "-paint.png")
    bpy.ops.render.render(write_still=True)

# build the scene with the same placement code, but skip its own renders
L.render_still = lambda name, extra: paint_render(name)
{"q": M.match_q, "e": M.match_e, "r": M.match_r, "p": M.match_p}[key]()
