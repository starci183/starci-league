# Blender shape guide for the board icons (role x6, damage type x2): shape only, Codex paints over it.
# Run: "C:/Program Files/Blender Foundation/Blender 4.5/blender.exe" --background --python guide.py
import bpy, math, os
from mathutils import Vector
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
def mat(n, c):
    m = bpy.data.materials.new(n); m.diffuse_color = (*c, 1); return m
gold = mat('gold', (.8, .51, .12)); dark = mat('navy', (.025, .045, .09)); red = mat('orb', (.7, .025, .045))
pale = mat('steel', (.65, .8, .88)); wood = mat('wood', (.45, .28, .12)); skin = mat('skin', (.85, .7, .55)); gem = mat('gem', (.3, .6, 1))
def poly(pts, ma, z=.14):
    me = bpy.data.meshes.new('p'); me.from_pydata([(x, y, z) for x, y in pts], [], [list(range(len(pts)))]); me.update()
    o = bpy.data.objects.new('p', me); bpy.context.collection.objects.link(o); o.data.materials.append(ma)
def disc(x, y, r, ma, z=0):
    bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=r, depth=.12, location=(x, y, z)); bpy.context.object.data.materials.append(ma)
def line(a, b, w, ma, z=.16):
    v = Vector((b[0] - a[0], b[1] - a[1], 0)); mid = Vector(((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z))
    bpy.ops.mesh.primitive_cube_add(size=1, location=mid); o = bpy.context.object; o.dimensions = (w, v.length, .08)
    o.rotation_euler[2] = -math.atan2(v.x, v.y); o.data.materials.append(ma)
def rot(x, y, ang, p): return (x + p[0] * math.cos(ang) - p[1] * math.sin(ang), y + p[0] * math.sin(ang) + p[1] * math.cos(ang))
def sword(x, y, ang, s=1.0):
    t = lambda p: rot(x, y, ang, (p[0] * s, p[1] * s))
    poly([t(p) for p in [(-.1, -.3), (.1, -.3), (.1, .45), (0, .7), (-.1, .45)]], pale)
    line(t((-.3, -.3)), t((.3, -.3)), .09 * s, gold); line(t((0, -.65)), t((0, -.3)), .12 * s, gold)
C = [(-4.5, 1.6), (-1.5, 1.6), (1.5, 1.6), (4.5, 1.6), (-4.5, -1.6), (-1.5, -1.6), (1.5, -1.6), (4.5, -1.6)]
for x, y in C: disc(x, y, 1.05, gold); disc(x, y, .94, dark, .02)
# 1 tank: heater shield
x, y = C[0]; poly([(x - .55, y + .6), (x + .55, y + .6), (x + .5, y - .1), (x, y - .7), (x - .5, y - .1)], pale)
# 2 fighter: crossed swords
x, y = C[1]; sword(x, y, -.6); sword(x, y, .6)
# 3 assassin: one dagger point down, slight tilt
x, y = C[2]; sword(x, y, math.pi + .35, .85)
# 4 marksman: bow arc + string + arrow
x, y = C[3]
for i in range(16):
    a = -1.2 + 2.4 * i / 15; b = -1.2 + 2.4 * (i + 1) / 15
    line((x - .25 + .55 * math.cos(a), y + .7 * math.sin(a)), (x - .25 + .55 * math.cos(b), y + .7 * math.sin(b)), .08, wood)
line((x - .05, y - .65), (x - .05, y + .65), .03, pale); line((x - .6, y), (x + .6, y), .05, pale)
poly([(x + .6, y + .1), (x + .78, y), (x + .6, y - .1)], pale)
# 5 mage: staff, gem on top
x, y = C[4]; line((x - .35, y - .7), (x + .25, y + .45), .09, wood); bpy.ops.mesh.primitive_uv_sphere_add(radius=.2, location=(x + .32, y + .58, .3)); bpy.context.object.data.materials.append(gem)
# 6 support: open palm (palm + five fingers), upright
x, y = C[5]; poly([(x - .32, y - .55), (x + .32, y - .55), (x + .36, y + .1), (x - .36, y + .1)], skin)
for i, (dx, l) in enumerate([(-.27, .42), (-.09, .55), (.09, .58), (.27, .5)]): line((x + dx, y + .1), (x + dx, y + .1 + l), .15, skin)
line((x - .34, y - .2), (x - .62, y + .2), .15, skin)
# 7 physical: one upright sword
x, y = C[6]; sword(x, y, -.75, 1.05)
# 8 magic: red orb
x, y = C[7]; bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=.6, location=(x, y, .3)); bpy.context.object.data.materials.append(red)
sc = bpy.context.scene; sc.render.engine = 'BLENDER_WORKBENCH'; sc.display.shading.light = 'STUDIO'; sc.display.shading.color_type = 'MATERIAL'; sc.world.color = (.05, .05, .05)
bpy.ops.object.camera_add(location=(0, 0, 15)); sc.camera = bpy.context.object; sc.camera.data.type = 'ORTHO'; sc.camera.data.ortho_scale = 12.4
sc.render.resolution_x = 1536; sc.render.resolution_y = 1024; sc.render.resolution_percentage = 100
d = os.path.dirname(os.path.abspath(__file__)); sc.render.filepath = os.path.join(d, 'guide.png')
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(d, 'guide.blend')); bpy.ops.render.render(write_still=True)
