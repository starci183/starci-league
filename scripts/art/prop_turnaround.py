"""Turnaround renders and .blend for a fixed prop (docs/SKILL-ICONS.md rules 20c and 28): the prop is built by the same
builders scripts/art/pose.py uses in every pose, so the turnaround IS the design every icon is posed from.

Usage: "C:/Program Files/Blender Foundation/Blender 4.5/blender.exe" --background --python scripts/art/prop_turnaround.py
       -- <borvik_shield|sylvaren_arrow> <out_dir> [--samples 32] [--size 640]
Writes <out_dir>/views/<view>-clay.png and -color.png for every view, <out_dir>/<prop>.blend (colour materials assigned,
the clay material kept in the file), and <out_dir>/views/views.json. scripts/art/prop_sheet.py lays out the sheet.
"""
import importlib.util
import json
import math
import sys
from pathlib import Path

import bpy
from mathutils import Matrix, Vector

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("pose_lib", HERE / "pose.py")
pose = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pose)

# Each view: camera azimuth about the vertical Y axis (0 = in front, on +Z), elevation; ortho frame size (cm) per prop,
# with "zoom" overriding it for a view (the arrow's end-on side view would otherwise be a dot).
VIEWS = [("front", 0, 0), ("three_quarter_left", -45, 0), ("side", 90, 0), ("three_quarter_back", 135, 0),
         ("tilted_30", 30, 30), ("top_down", 0, 90)]
PROPS = {
    # shield standing upright, decorated face to +Z, medallion side to +X (image right in the front view)
    "borvik_shield": dict(scale=205, extra=[("icon_match", -38, 8, -24)]),
    # arrow lying along +X (tip to image right in the front view), fletching roll 0
    "sylvaren_arrow": dict(scale=88, zoom={"side": 14}, extra=[("detail_head", 0, 0, 0, 30, (31, 0, 0)),
                                            ("detail_fletch", -30, 15, 0, 30, (-30, 0, 0))]),
}


def build(prop):
    pose.SCENE.clear()
    pose.SCENE.update(size=640, cm_px=1)
    if prop == "borvik_shield":
        pose.build_shield({"centre": [0, 0, 0], "rot": [0, 0, 0], "height": 180}, "borvik_shield")
    else:
        pose.build_sylvaren_arrow("sylvaren_arrow", Vector((-39, 0, 0)), Vector((39, 0, 0)), {})


def look(cam, target, az, el, roll=0.0, dist=600):
    a, e = math.radians(az), math.radians(el)
    pos = target + Vector((math.sin(a) * math.cos(e), math.sin(e), math.cos(a) * math.cos(e))) * dist
    fwd = (target - pos).normalized()
    up_ref = Vector((0, 1, 0)) if abs(fwd.y) < .99 else Vector((0, 0, -1))   # top-down: front face at image bottom
    right = fwd.cross(up_ref).normalized()
    up = right.cross(fwd)
    m = Matrix((right, up, -fwd)).transposed().to_4x4()
    cam.matrix_world = Matrix.Translation(pos) @ m @ Matrix.Rotation(math.radians(roll), 4, "Z")
    return right, up, fwd


def main():
    argv = sys.argv[sys.argv.index("--") + 1:]
    prop, out = argv[0], Path(argv[1]).resolve()
    samples = int(argv[argv.index("--samples") + 1]) if "--samples" in argv else 32
    size = int(argv[argv.index("--size") + 1]) if "--size" in argv else 640
    views_dir = out / "views"
    views_dir.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.render.resolution_x = sc.render.resolution_y = size
    sc.render.film_transparent = True
    sc.view_settings.view_transform = "Standard"
    world = bpy.data.worlds.new("w")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0.22, 0.22, 0.22, 1)
    sc.world = world
    build(prop)
    col = bpy.data.collections.new(prop)
    sc.collection.children.link(col)
    for ob, _ in pose.OBJS:
        sc.collection.objects.unlink(ob)
        col.objects.link(ob)
    clay = pose.material("clay", (0.66, 0.64, 0.61))
    mats = {g: pose.material(prop + "_" + g, c) for g, c in pose.FINGER_COL.items()
            if any(g == gg for _, gg in pose.OBJS)}
    for g, (metal, rough) in pose.FINISH.items():
        if g in mats:
            b = mats[g].node_tree.nodes["Principled BSDF"]
            b.inputs["Metallic"].default_value, b.inputs["Roughness"].default_value = metal, rough
    clay.use_fake_user = True
    for ob, _ in pose.OBJS:
        ob.data.materials.append(clay)

    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    cam.data.type = "ORTHO"
    cam.data.clip_end = 2000
    sc.collection.objects.link(cam)
    sc.camera = cam
    lights = []
    for name, energy, sz in (("key", 9.0e5, 140), ("fill", 1.5e5, 220), ("rim", 2.5e5, 90)):
        lt = bpy.data.objects.new(name, bpy.data.lights.new(name, "AREA"))
        lt.data.energy, lt.data.size = energy, sz
        sc.collection.objects.link(lt)
        lights.append(lt)

    spec_ = PROPS[prop]
    views = [(v[0], v[1], v[2], 0, spec_.get("zoom", {}).get(v[0], spec_["scale"]), (0, 0, 0)) for v in VIEWS]
    for e in spec_["extra"]:
        views.append((e[0], e[1], e[2], e[3], e[4] if len(e) > 4 else spec_["scale"], e[5] if len(e) > 5 else (0, 0, 0)))
    record = []
    for name, az, el, roll, scale, target in views:
        target = Vector(target)
        cam.data.ortho_scale = scale
        right, up, fwd = look(cam, target, az, el, roll)
        # lights travel with the camera: key upper-left in front, fill lower-right, rim from behind
        for lt, off in zip(lights, ((-0.8, 0.9, -1.0), (0.9, -0.4, -0.9), (0.6, 0.8, 1.2))):
            lt.location = target + (right * off[0] + up * off[1] + fwd * off[2]) * 300
            lt.rotation_euler = (target - lt.location).to_track_quat("-Z", "Y").to_euler()
        for passname in ("clay", "color"):
            for ob, g in pose.OBJS:
                ob.data.materials[0] = clay if passname == "clay" else mats[g]
            sc.render.filepath = str(views_dir / f"{name}-{passname}.png")
            bpy.ops.render.render(write_still=True)
        record.append(dict(view=name, azimuth=az, elevation=el, roll=roll, ortho_scale_cm=scale, target=list(target)))
        print("turnaround:", prop, name)
    (views_dir / "views.json").write_text(json.dumps(dict(prop=prop, size=size, views=record,
                                                          geometry=pose.GEOMETRY), indent=1), encoding="utf-8")
    # keep the colour materials on the parts in the saved file; reset to the front view
    for ob, g in pose.OBJS:
        ob.data.materials[0] = mats[g]
    cam.data.ortho_scale = spec_["scale"]
    look(cam, Vector((0, 0, 0)), 0, 0)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(out / f"{prop}.blend"), compress=True)
    print("turnaround: saved", out / f"{prop}.blend")


main()
