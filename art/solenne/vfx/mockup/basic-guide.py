import bpy, math
from mathutils import Vector
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
def mat(n,c):
 m=bpy.data.materials.new(n); m.diffuse_color=(*c,1); return m
steel=mat('pink white steel',(0.94,0.82,0.82)); gold=mat('rose gold',(0.95,0.57,0.25))
def mesh(n,v,f,m):
 me=bpy.data.meshes.new(n); me.from_pydata(v,[],f); me.update(); o=bpy.data.objects.new(n,me); bpy.context.collection.objects.link(o); o.data.materials.append(m); return o
# Raised centre ridge, tapered short sword blade and four-point solar guard.
mesh('blade',[(-.19,0,0),(.19,0,0),(-.14,1.65,0),(.14,1.65,0),(0,2.3,0),(0,0,.10),(0,1.65,.07)],[(0,2,6,5),(5,6,3,1),(2,4,6),(6,4,3),(0,1,3,4,2)],steel)
mesh('four pointed guard',[(-.66,-.14,0),(-.23,.04,0),(-.12,.63,0),(.08,.14,0),(.65,-.14,0),(.20,-.23,0),(.12,-.52,0),(-.12,-.25,0),(0,-.10,.14)],[(i,(i+1)%8,8) for i in range(8)],gold)
bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=16,location=(0,-.10,.12),scale=(.17,.17,.09)); bpy.context.object.data.materials.append(gold)
bpy.ops.mesh.primitive_cylinder_add(vertices=24,radius=.075,depth=.5,location=(0,-.46,0),rotation=(math.pi/2,0,0)); bpy.context.object.data.materials.append(gold)
for o in list(bpy.context.scene.objects):
 o.rotation_euler.z=math.radians(-35)
 o.location=Vector((math.cos(math.radians(-35))*o.location.x-math.sin(math.radians(-35))*o.location.y, math.sin(math.radians(-35))*o.location.x+math.cos(math.radians(-35))*o.location.y,o.location.z))
bpy.ops.object.camera_add(location=(0,0.8,8)); cam=bpy.context.object; cam.rotation_euler=(0,0,0); cam.data.type='ORTHO'; cam.data.ortho_scale=4.3; bpy.context.scene.camera=cam
bpy.ops.object.light_add(type='AREA',location=(-3,1,5)); bpy.context.object.data.energy=500; bpy.context.object.data.shape='DISK'; bpy.context.object.data.size=5
s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.samples=16; s.render.resolution_x=512; s.render.resolution_y=512; s.render.resolution_percentage=100; s.world.color=(.08,.08,.08); s.render.filepath='D:/Repositories/starci-league/art/solenne/vfx/mockup/basic-guide.png'; bpy.ops.wm.save_as_mainfile(filepath='D:/Repositories/starci-league/art/solenne/vfx/mockup/basic-guide.blend'); bpy.ops.render.render(write_still=True)
