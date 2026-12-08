import bpy, math
from mathutils import Vector
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
def mat(n,c):
 m=bpy.data.materials.new(n);m.diffuse_color=(*c,1);return m
pink=mat('coral ivory',(.85,.48,.46));gold=mat('rose gold',(.8,.4,.15))
def mesh(n,pts,faces,m):
 me=bpy.data.meshes.new(n);me.from_pydata(pts,[],faces);me.update();o=bpy.data.objects.new(n,me);bpy.context.collection.objects.link(o);o.data.materials.append(m);return o
def tube(n,pts,r,m):
 cu=bpy.data.curves.new(n,'CURVE');cu.dimensions='3D';cu.bevel_depth=r;cu.bevel_resolution=3;s=cu.splines.new('POLY');s.points.add(len(pts)-1)
 for p,co in zip(s.points,pts):p.co=(*co,1)
 ob=bpy.data.objects.new(n,cu);bpy.context.collection.objects.link(ob);ob.data.materials.append(m)
outline=[(-.46,0,1.15),(-.8,0,.85),(-.88,0,.2),(-.66,0,-.62),(0,0,-1.28),(.66,0,-.62),(.88,0,.2),(.8,0,.85),(.46,0,1.15)]
mesh('empty cuirass',outline, [tuple(range(9))],pink)
tube('cuirass trim',outline+[outline[0]],.035,gold)
for x in [-.36,.36]:
 bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=16,location=(x,-.1,.25));o=bpy.context.object;o.scale=(.43,.22,.45);o.data.materials.append(pink)
for x,ang in [(-.85,-.28),(.85,.28)]:
 for z in [.72,.89,1.06]:
  bpy.ops.mesh.primitive_cylinder_add(vertices=48,radius=.34,depth=.18,location=(x,0,z));o=bpy.context.object;o.rotation_euler[1]=ang;o.data.materials.append(pink)
  for dz in [-.08,.08]:
   bpy.ops.mesh.primitive_torus_add(major_radius=.34,minor_radius=.025,location=(x,0,z+dz));bpy.context.object.data.materials.append(gold)
bpy.ops.mesh.primitive_cylinder_add(vertices=64,radius=.4,depth=.43,location=(0,0,1.1));bpy.context.object.data.materials.append(pink)
bpy.ops.mesh.primitive_torus_add(major_radius=.4,minor_radius=.035,location=(0,0,1.33));bpy.context.object.data.materials.append(gold)
bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=16,radius=.17,location=(.2,-.37,.65));o=bpy.context.object;o.scale=(1,.23,1);o.data.materials.append(gold)
for i in range(12):
 a=i*math.tau/12;c=Vector((.2,-.39,.65));u=Vector((math.sin(a),0,math.cos(a)));v=Vector((math.cos(a),0,-math.sin(a)));p=[c+u*.18-v*.045,c+u*.32,c+u*.18+v*.045];mesh('sun ray',p,[(0,1,2)],gold)
tube('centre lower V',[(-.53,-.1,-.35),(0,-.1,-1.23),(.53,-.1,-.35)],.035,gold)
bpy.ops.object.camera_add(location=(.15,-6,2.6));cam=bpy.context.object;cam.rotation_euler=(Vector((0,0,.1))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.type='ORTHO';cam.data.ortho_scale=3.5;bpy.context.scene.camera=cam
bpy.ops.object.light_add(type='AREA',location=(-3,-4,5));bpy.context.object.data.energy=450;bpy.context.object.data.shape='DISK';bpy.context.object.data.size=5
s=bpy.context.scene;s.render.engine='BLENDER_EEVEE_NEXT';s.world.color=(.14,.14,.14);s.render.resolution_x=768;s.render.resolution_y=768;s.render.resolution_percentage=100;s.render.image_settings.file_format='PNG';s.render.filepath='D:/Repositories/starci-league/art/solenne/vfx/mockup/p-shape-guide.png'
bpy.ops.wm.save_as_mainfile(filepath='D:/Repositories/starci-league/art/solenne/vfx/mockup/p-shape-guide.blend');bpy.ops.render.render(write_still=True)
