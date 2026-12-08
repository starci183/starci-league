"""aurelle_orb: the sun sphere of E. A UV sphere, radius 1 (unit = orb radius), smooth, 64x32. Shape only.
Run: blender --background --python build_orb.py -- <outdir>"""
import sys, math
from pathlib import Path
import bpy
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "game_card"))
from prop_common import reset, clay
from mathutils import Vector
out = Path(sys.argv[sys.argv.index("--") + 1]).resolve()
sc = reset(); sc.render.resolution_x = sc.render.resolution_y = 1024
bpy.ops.mesh.primitive_uv_sphere_add(radius=1, segments=64, ring_count=32, location=(0, 0, 0))
o = bpy.context.object; o.name = "orb"; bpy.ops.object.shade_smooth(); o.data.materials.append(clay("orb", 0.8))
ld = bpy.data.lights.new("key", "AREA"); ld.energy, ld.size = 250, 4
lo = bpy.data.objects.new("key", ld); sc.collection.objects.link(lo); lo.location = (-3, -4, 5)
lo.rotation_euler = (-lo.location).to_track_quat("-Z", "Y").to_euler()
cd = bpy.data.cameras.new("cam"); cd.type = "ORTHO"; cd.ortho_scale = 2.4
cam = bpy.data.objects.new("cam", cd); sc.collection.objects.link(cam); sc.camera = cam
cam.location = (0, -10, 0); cam.rotation_euler = (Vector((0, 0, 0)) - cam.location).to_track_quat("-Z", "Y").to_euler()
sc.render.filepath = str(out / "match.png"); bpy.ops.render.render(write_still=True)
bpy.ops.wm.save_as_mainfile(filepath=str(out / "aurelle_orb.blend"))
