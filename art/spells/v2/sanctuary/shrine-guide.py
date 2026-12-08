import bpy, math
from mathutils import Vector
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
def cube(name,loc,scale):
 bpy.ops.mesh.primitive_cube_add(size=1,location=loc); o=bpy.context.object; o.name=name; o.scale=scale; return o
cube('plinth',(0,0,.18),(2.5,1.9,.36))
cube('step',(0,-.65,.07),(2.9,1.6,.14))
for x in [-.92,.92]:
 for y in [-.6,.6]:
  bpy.ops.mesh.primitive_cylinder_add(vertices=32,radius=.15,depth=1.8,location=(x,y,1.23))
  cube('capital',(x,y,2.13),(.4,.4,.16))
cube('lintel',(0,0,2.28),(2.5,1.9,.26))
verts=[(-1.35,-1,2.4),(1.35,-1,2.4),(0,-1,3),(-1.35,1,2.4),(1.35,1,2.4),(0,1,3)]
mesh=bpy.data.meshes.new('roof'); mesh.from_pydata(verts,[],[(0,1,2),(3,5,4),(0,3,4,1),(0,2,5,3),(1,4,5,2)]); mesh.update(); o=bpy.data.objects.new('pediment',mesh); bpy.context.collection.objects.link(o)
bpy.ops.mesh.primitive_uv_sphere_add(segments=48,ring_count=24,location=(0,0,-1.1)); bpy.context.object.scale=(5,4,1.5)
bpy.ops.object.camera_add(location=(6,-11,6)); cam=bpy.context.object; cam.rotation_euler=(Vector((0,0,1))-cam.location).to_track_quat('-Z','Y').to_euler(); cam.data.type='ORTHO'; cam.data.ortho_scale=9; bpy.context.scene.camera=cam
bpy.ops.object.light_add(type='AREA',location=(1,-4,7)); bpy.context.object.data.energy=1400; bpy.context.object.data.shape='DISK'; bpy.context.object.data.size=6
sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.samples=16; sc.world.color=(.12,.12,.12); sc.render.resolution_x=1024; sc.render.resolution_y=1024; sc.render.resolution_percentage=100; sc.render.filepath=r'D:/Repositories/starci-league/art/spells/v2/sanctuary/shrine-guide.png'; bpy.ops.wm.save_as_mainfile(filepath=r'D:/Repositories/starci-league/art/spells/v2/sanctuary/shrine-guide.blend'); bpy.ops.render.render(write_still=True)
