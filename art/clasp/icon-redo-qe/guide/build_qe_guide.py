"""Clasp Q (Magnet Grab) and E (Overload Clamp) icon shape guides, from the locked props art/props/clasp_clamp and
art/props/game_card. Shape only: Codex paints over them.
  q: a fan of face-down enemy cards (lower left); ONE card ripped out of the fan flies up-right toward a small open
     magnet clamp (gap facing the card, pole away). The attraction is the point: the clamp stays open and small.
  e: the clamp ring head-on, its jaws snapped shut at the top on one face-up skill card that sits locked inside the
     ring (pole hidden). Round "O" silhouette around an upright card, a different shape from Q.
Run: blender --background --python build_qe_guide.py -- <repo> <q|e> <view a|b|c> [samples]
Writes <slot>-guide-<view>-{color,clay,alpha}.png next to this script."""
import bpy, sys, math, os
from mathutils import Vector, Euler
argv = sys.argv[sys.argv.index("--") + 1:]
R, SLOT, VIEW = argv[0], argv[1], argv[2]
SAMPLES = int(argv[3]) if len(argv) > 3 else 40
OUT = os.path.join(R, "art/clasp/icon-redo-qe/guide")
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

def load(blend, names):
    with bpy.data.libraries.load(blend, link=False) as (src, dst):
        dst.objects = [n for n in src.objects if n in names]
    for o in dst.objects:
        o.parent = None
    return {o.name: o for o in dst.objects}

def mat(name, col, metal=0.0, rough=0.5, emit=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*col, 1); b.inputs["Metallic"].default_value = metal; b.inputs["Roughness"].default_value = rough
    if emit:
        b.inputs["Emission Color"].default_value = (*col, 1); b.inputs["Emission Strength"].default_value = emit
    return m
BRASS = mat("brass", (.75, .5, .15), .55, .35); BACK = mat("cardback", (.05, .22, .22), 0, .5)
FACE = mat("cardface", (.55, 1.0, .92), 0, .4, 1.2); STONE = mat("stone", (.88, .84, .70))

CARD = load(os.path.join(R, "art/props/game_card/game_card.blend"),
            ["slab", "back_core", "back_inner_line", "back_rim", "back_ring", "back_star",
             "front_art_bezel", "front_desc_bezel", "front_gem", "front_rim", "front_title_plate", "front_type_line"])
for n, o in CARD.items():
    o.data = o.data.copy(); o.data.materials.clear()
    o.data.materials.append(BRASS if n != "slab" else (FACE if SLOT == "e" else BACK))
CL = load(os.path.join(R, "art/props/clasp_clamp/clasp_clamp.blend"), ["clasp_clamp", "clasp_clamp_pole"])
for o in CL.values():
    for i, m in enumerate(o.data.materials):
        o.data.materials[i] = {"cream": STONE, "brass": BRASS}.get(m.name, mat("shaft", (.42, .31, .16), .4, .5))

def card(loc, rot_deg, s=1.0, face_up=False, tag=""):
    e = bpy.data.objects.new("card" + tag, None); sc.collection.objects.link(e)
    for n, p in CARD.items():
        if (n.startswith("front") and not face_up) or (n.startswith("back") and face_up):
            continue
        c = p.copy(); sc.collection.objects.link(c); c.parent = e
    r = [math.radians(a) for a in rot_deg]
    if not face_up:
        r[1] += math.pi          # show the back (-Z) to the camera
    e.location = Vector(loc); e.rotation_euler = Euler(r, 'ZXY'); e.scale = (s,) * 3
    return e

def clamp(loc, rot_deg, s, gap=0.0, pole=True):
    rig = bpy.data.objects.new("rig", None); sc.collection.objects.link(rig)
    for n, o in CL.items():
        sc.collection.objects.link(o); o.parent = rig
        if n == "clasp_clamp_pole" and not pole:
            o.hide_render = True
    kb = CL["clasp_clamp"].data.shape_keys.key_blocks["gap45"]; kb.slider_max = 3; kb.value = gap
    rig.location = Vector(loc); rig.rotation_euler = Euler([math.radians(a) for a in rot_deg]); rig.scale = (s,) * 3
    return rig

if SLOT == "q":
    px, py = -0.55, -2.05                       # fan pivot (below the frame, lower left)
    for i, a in enumerate([34, 17, 0, -17, -34]):
        if i == 3:
            continue                            # this one was ripped out of the fan
        ang = math.radians(a)
        card((px - 1.25 * math.sin(ang), py + 1.25 * math.cos(ang), .015 * i), (0, 0, a), .9, tag=f"f{i}")
    # the ripped card, mid-flight toward the magnet, tilted by the pull
    card((0.25, 0.45, .4), (-22, 20, -38), .85, tag="ripped")
    # small open magnet clamp, top right, gap facing the card, pole away (up-right, off frame)
    clamp((1.1, 1.3, .2), (0, 0, 225), .55, gap=0.0, pole=True)
    CAMS = {"a": ((0, 0, 0), (0.0, 0.05), 3.9), "b": ((-10, 12, 0), (0.0, 0.1), 3.9), "c": ((8, -10, 0), (0.0, 0.05), 4.0)}
else:
    clamp((0, 0, 0), (0, 0, 90), 1.0, gap=1.9, pole=False)     # gap at top, jaws nearly shut
    # the skill card locked in the ring: top tipped back under the shut jaws, bottom over the front of the ring
    card((0, -0.04, 0.0), (0, 0, -6), .8, face_up=True, tag="victim")
    bpy.data.objects["cardvictim"].rotation_euler = Euler((math.radians(-38), 0, math.radians(-6)), 'ZXY')
    CAMS = {"a": ((-8, 0, 0), (0, 0.0), 2.45), "b": ((-10, -14, 0), (0, 0.0), 2.5), "c": ((-6, 12, -8), (0, 0.0), 2.5), "d": ((-24, -34, -10), (0, 0.0), 2.45)}

rot, ctr, osc = CAMS[VIEW]
cam = bpy.data.cameras.new("cam"); cam.type = 'ORTHO'; cam.ortho_scale = osc
co = bpy.data.objects.new("cam", cam); sc.collection.objects.link(co); sc.camera = co
co.rotation_euler = Euler([math.radians(v) for v in rot])
co.location = Vector((*ctr, 0)) + co.rotation_euler.to_matrix() @ Vector((0, 0, 20))
for n, loc, en in [("key", (-6, 8, 9), 900), ("fill", (8, -3, 8), 300), ("rim", (3, 6, -6), 500)]:
    l = bpy.data.lights.new(n, 'AREA'); l.energy = en; l.size = 5
    lo = bpy.data.objects.new(n, l); sc.collection.objects.link(lo); lo.location = loc
    lo.rotation_euler = (Vector((0, 0, 0)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True
w.node_tree.nodes["Background"].inputs[0].default_value = (.02, .03, .03, 1)
sc.render.engine = 'CYCLES'; sc.cycles.samples = SAMPLES; sc.cycles.use_denoising = True
sc.render.resolution_x = sc.render.resolution_y = 1024; sc.view_settings.view_transform = 'Standard'
f = lambda k: os.path.join(OUT, f"{SLOT}-guide-{VIEW}-{k}.png")
sc.render.filepath = f("color"); bpy.ops.render.render(write_still=True)
bpy.context.view_layer.material_override = mat("clay", (.8, .8, .8), 0, .6)
sc.render.filepath = f("clay"); bpy.ops.render.render(write_still=True)
bpy.context.view_layer.material_override = None
sc.render.film_transparent = True; sc.cycles.samples = 4
sc.render.filepath = f("alpha"); bpy.ops.render.render(write_still=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, f"{SLOT}-guide.blend"))
