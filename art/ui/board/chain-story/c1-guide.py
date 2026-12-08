import bpy, math
from mathutils import Vector
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
def mat(n,c):
 m=bpy.data.materials.new(n); m.diffuse_color=(*c,1); return m
gold=mat('frame',(0.65,0.43,0.12)); clay=mat('portrait clay',(0.35,0.39,0.48)); dark=mat('board',(0.012,0.025,0.06))
def box(loc,scale,m):
 bpy.ops.mesh.primitive_cube_add(size=1,location=loc); o=bpy.context.object;o.scale=scale;o.data.materials.append(m)
box((0,0,-0.3),(15,10,0.3),dark)
for y in [-3,3]:
 for x in [-5.6,-2.8,0,2.8,5.6]:
  box((x,y,0),(2.35,3.3,0.12),gold);box((x,y,0.09),(2.1,3.05,0.12),dark)
  bpy.ops.mesh.primitive_uv_sphere_add(segments=24,ring_count=16,location=(x,y+0.35,0.3));o=bpy.context.object;o.scale=(0.65,0.8,0.3);o.data.materials.append(clay)
  bpy.ops.mesh.primitive_uv_sphere_add(segments=24,ring_count=16,location=(x,y-0.8,0.2));o=bpy.context.object;o.scale=(0.95,0.55,0.2);o.data.materials.append(clay)
bpy.ops.object.camera_add(location=(0,0,25));cam=bpy.context.object;cam.rotation_euler=(0,0,0);cam.data.type='ORTHO';cam.data.ortho_scale=16; bpy.context.scene.camera=cam
bpy.ops.object.light_add(type='AREA',location=(0,0,15));bpy.context.object.data.energy=2300;bpy.context.object.data.shape='DISK';bpy.context.object.data.size=12
s=bpy.context.scene;s.render.engine='BLENDER_EEVEE_NEXT';s.render.resolution_x=1536;s.render.resolution_y=1024;s.render.resolution_percentage=100;s.render.filepath=r'D:\Repositories\starci-league\art\ui\board\chain-story\c1-shape-guide.png';bpy.ops.render.render(write_still=True)
