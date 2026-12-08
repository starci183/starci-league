import bpy, math, random
from mathutils import Vector
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
def mat(n,c):
 m=bpy.data.materials.new(n); m.diffuse_color=(*c,1); return m
polemat=mat('pole',(.22,.16,.11)); cloth=mat('banner',(.35,.09,.06)); tent=mat('tent',(.23,.21,.18)); stone=mat('stone',(.22,.22,.23)); ground=mat('ground',(.07,.065,.06))
def rod(a,b,r,m):
 d=Vector(b)-Vector(a); bpy.ops.mesh.primitive_cylinder_add(vertices=16,radius=r,depth=d.length,location=(Vector(a)+Vector(b))/2); o=bpy.context.object; o.rotation_euler=d.to_track_quat('Z','Y').to_euler(); o.data.materials.append(m)
def mesh(n,v,f,m):
 me=bpy.data.meshes.new(n); me.from_pydata(v,[],f); ob=bpy.data.objects.new(n,me); bpy.context.collection.objects.link(ob); ob.data.materials.append(m)
rod((0,0,0),(.6,0,4.4),.055,polemat)
mesh('abandoned hanging banner',[(.56,-.015,4.15),(-1.03,-.015,4.03),(-.94,-.08,2.55),(-.4,.05,2.72),(.35,-.015,2.59)],[(0,1,2,3,4)],cloth)
mesh('collapsed tent',[(-2.6,1.1,0),(-.9,1.1,0),(-2.2,2.6,0),(-.7,2.6,0),(-1.7,1.7,.8)],[(0,1,4),(0,4,2),(2,4,3),(1,3,4)],tent)
random.seed(4)
for i in range(11):
 t=i*2*math.pi/11; bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1,radius=.19,location=(math.cos(t)*.9,math.sin(t)*.65-.12,.12)); o=bpy.context.object; o.scale=(1.3,.8,.7); o.data.materials.append(stone)
bpy.ops.mesh.primitive_plane_add(size=200); bpy.context.object.data.materials.append(ground)
bpy.ops.object.camera_add(location=(7,-12,7)); cam=bpy.context.object; cam.rotation_euler=(Vector((-.1,.4,1.9))-cam.location).to_track_quat('-Z','Y').to_euler(); cam.data.type='ORTHO'; cam.data.ortho_scale=6.5; bpy.context.scene.camera=cam
bpy.ops.object.light_add(type='AREA',location=(0,-3,6)); bpy.context.object.data.energy=900; bpy.context.object.data.shape='DISK'; bpy.context.object.data.size=6
sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.samples=16; sc.world.color=(.12,.12,.12); sc.render.resolution_x=1024; sc.render.resolution_y=1024; sc.render.resolution_percentage=100; sc.render.filepath=r'D:/Repositories/starci-league/art/spells/v2/ignite/scene-guide.png'; bpy.ops.wm.save_as_mainfile(filepath=r'D:/Repositories/starci-league/art/spells/v2/ignite/scene-guide.blend'); bpy.ops.render.render(write_still=True)
