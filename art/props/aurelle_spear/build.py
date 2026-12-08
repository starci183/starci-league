"""Aurelle spear (Q Light Bind): arrow-shaped spearhead with swept barbs and a central ridge, small collar, slim shaft.
Built along +X (root x=0 .. tip x=L). Usage: blender --background --python build.py -- <out_dir>
Writes aurelle_spear.blend, render-vfx.png (+ render-vfx-mask.png, transparent), turnaround views in views/."""
import bpy, bmesh, math, sys
from mathutils import Vector
out = sys.argv[sys.argv.index('--') + 1]
SHAFT, COL, HEAD, HW, SR, CR = 3.2, 0.2, 1.25, 0.46, 0.07, 0.13
H = 0.10
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete()
def mat(n, c, r):
    m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = c; b.inputs['Roughness'].default_value = r; return m
gold = mat('gold', (0.85, 0.62, 0.2, 1), 0.35); wood = mat('wood', (0.2, 0.12, 0.08, 1), 0.7)
def cyl(n, r, x0, x1, m):
    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=r, depth=x1 - x0, location=((x0 + x1) / 2, 0, 0), rotation=(0, math.pi / 2, 0))
    o = bpy.context.object; o.name = n; o.data.materials.append(m); bpy.ops.object.shade_smooth(); return o
cyl('shaft', SR, 0, SHAFT + COL, wood); cyl('collar', CR, SHAFT, SHAFT + COL, gold)
x0 = SHAFT + COL; xt = x0 + HEAD
# outline in plane XZ (camera sees it), thickness along Y
def X(f): return x0 + f * HEAD
V = {}
bm = bmesh.new()
def v(k, x, z, y): V[k] = bm.verts.new((x, y, z))
for s, sg in (('t', 1), ('b', -1)):          # top (+y) and bottom (-y) skins
    for side, zs in (('r', 1), ('l', -1)):
        v(f'{s}{side}barb', X(0.07), zs * HW, 0)
        v(f'{s}{side}neck', X(0.0), zs * SR * 1.2, 0)
    v(f'{s}tip', xt, 0, 0)
    v(f'{s}A', X(0.52), 0, sg * H)
    v(f'{s}N', X(0.0), 0, sg * H * 0.5)
    # extra mid-edge points make the blade edge slightly convex
    for side, zs in (('r', 1), ('l', -1)):
        v(f'{s}{side}mid', X(0.5), zs * HW * 0.6, 0)
# tris
for s in ('t', 'b'):
    for side in ('r', 'l'):
        tri = [(f'{s}tip', f'{s}{side}mid', f'{s}A'), (f'{s}{side}mid', f'{s}{side}barb', f'{s}A'),
               (f'{s}{side}barb', f'{s}{side}neck', f'{s}A'), (f'{s}{side}neck', f'{s}N', f'{s}A')]
        for a, b, c in tri:
            vs = [V[a], V[b], V[c]]
            if (s == 't') == (side == 'r'): vs.reverse()
            try: bm.faces.new(vs)
            except ValueError: pass
# share edge verts between top and bottom skins
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
me = bpy.data.meshes.new('head'); bm.to_mesh(me); head = bpy.data.objects.new('spearhead', me); bpy.context.collection.objects.link(head)
head.data.materials.append(gold); bpy.context.view_layer.objects.active = head
bpy.ops.object.shade_flat()
parts = [o for o in bpy.context.scene.objects if o.type == 'MESH']
# pivot about the spear centre, orient: root bottom-left, tip top-right (45 deg) by rotating about the view axis (Y)
centre = Vector((xt / 2, 0, 0)); ROT = math.radians(-45)
for o in parts:
    o.location -= centre
    o.select_set(True)
pivot = bpy.data.objects.new('pivot', None); bpy.context.collection.objects.link(pivot)
for o in parts: o.parent = pivot
pivot.rotation_euler = (0, ROT, 0)
sc = bpy.context.scene
sc.render.engine = 'BLENDER_EEVEE_NEXT'; sc.render.image_settings.file_format = 'PNG'
sc.view_settings.view_transform = 'Standard'
w = bpy.data.worlds.new('w') if not sc.world else sc.world; sc.world = w; w.use_nodes = False; w.color = (0.5, 0.5, 0.5)
bpy.ops.object.light_add(type='SUN', rotation=(math.radians(50), math.radians(10), math.radians(-30))); bpy.context.object.data.energy = 3
bpy.ops.object.light_add(type='AREA', location=(-3, -5, 4)); bpy.context.object.data.energy = 300; bpy.context.object.data.size = 6
bpy.ops.object.camera_add(location=(0, -12, 0), rotation=(math.pi / 2, 0, 0)); cam = bpy.context.object; cam.data.type = 'ORTHO'
cam.data.ortho_scale = 4.5; sc.camera = cam
bpy.ops.wm.save_as_mainfile(filepath=f'{out}/aurelle_spear.blend')
def shot(path, res=1024, transp=False):
    sc.render.resolution_x = sc.render.resolution_y = res; sc.render.film_transparent = transp
    sc.render.filepath = path; bpy.ops.render.render(write_still=True)
shot(f'{out}/render-vfx.png'); shot(f'{out}/render-vfx-mask.png', transp=True)
# turnaround: spear lying along X at rest (rot 0) seen from front/top/end, and a 3/4 view
sc.render.film_transparent = False
views = [('side', (0, 0, 0), (math.pi / 2, 0, 0), (0, -12, 0), 5.0), ('top', (0, 0, 0), (0, 0, 0), (0, 0, 12), 5.0),
         ('three_quarter', (0, 0, 0), (math.radians(70), 0, math.radians(-35)), None, 5.0), ('head_close', (0, 0, 0), (math.pi / 2, 0, 0), (0, -12, 0), 1.8)]
import os; os.makedirs(f'{out}/views', exist_ok=True)
for name, rot, crot, cloc, scale in views:
    pivot.rotation_euler = (0, 0, 0)
    cam.data.ortho_scale = scale
    if cloc is None:
        d = 12; cam.location = (d * math.sin(math.radians(35)) * math.sin(math.radians(70)) * -1 * -1, -d * math.cos(math.radians(35)) * math.sin(math.radians(70)), d * math.cos(math.radians(70)))
        cam.rotation_euler = (math.radians(70), 0, math.radians(35))
    else:
        cam.location = cloc; cam.rotation_euler = crot
    if name == 'head_close': pivot.location = (-(xt / 2 - (x0 + HEAD * 0.4)) * -1 - 0, 0, 0); pivot.location = (-(x0 + HEAD * 0.4 - xt / 2) , 0, 0)
    else: pivot.location = (0, 0, 0)
    shot(f'{out}/views/{name}.png', 640)
