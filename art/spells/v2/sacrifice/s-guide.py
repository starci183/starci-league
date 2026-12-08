import bpy, math
from mathutils import Vector
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
def mat(n,c):
 m=bpy.data.materials.new(n); m.diffuse_color=(*c,1); return m
stone=mat('stone',(.11,.10,.15)); idol=mat('idol',(.35,.22,.47)); gold=mat('cards',(.95,.65,.18))
def cube(n,loc,scale,m,rot=(0,0,0)):
 bpy.ops.mesh.primitive_cube_add(size=1,location=loc,rotation=rot); o=bpy.context.object; o.name=n; o.dimensions=scale; bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); o.data.materials.append(m); return o
cube('altar base',(0,0,.5),(2.8,1.45,1),stone)
cube('altar slab',(0,0,1.08),(3.2,1.8,.28),stone)
bpy.ops.mesh.primitive_cone_add(vertices=8,radius1=.38,radius2=.25,depth=.7,location=(0,0,1.59)); bpy.context.object.data.materials.append(idol)
bpy.ops.mesh.primitive_uv_sphere_add(segments=12,ring_count=6,radius=.26,location=(0,0,2.06)); bpy.context.object.data.materials.append(idol)
# two separated 5:7 rectangular cards rising from the sacrifice
cube('gold card left',(-.52,0,2.77),(.62,.055,.868),gold,(math.radians(-8),math.radians(-18),math.radians(-13)))
cube('gold card right',(.58,.1,3.12),(.62,.055,.868),gold,(math.radians(9),math.radians(21),math.radians(10)))
bpy.ops.object.camera_add(location=(4,-8,4.3)); cam=bpy.context.object; cam.rotation_euler=(Vector((0,0,1.8))-cam.location).to_track_quat('-Z','Y').to_euler(); cam.data.type='ORTHO'; cam.data.ortho_scale=5.5; bpy.context.scene.camera=cam
bpy.ops.object.light_add(type='AREA',location=(0,-3,5)); bpy.context.object.data.energy=900; bpy.context.object.data.shape='DISK'; bpy.context.object.data.size=5
sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.samples=16; sc.world.color=(.08,.08,.08); sc.render.resolution_x=1024; sc.render.resolution_y=1024; sc.render.resolution_percentage=100; sc.render.image_settings.file_format='PNG'; sc.render.filepath=r'D:\Repositories\starci-league\art\spells\v2\sacrifice\s-guide.png'; bpy.ops.render.render(write_still=True)
