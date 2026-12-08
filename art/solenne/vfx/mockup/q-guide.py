import bpy, math, os
from mathutils import Vector
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
def mat(n,c):
 m=bpy.data.materials.new(n); m.diffuse_color=(*c,1); return m
gold=mat('rose gold',(.85,.47,.16)); pink=mat('coral pink',(.8,.3,.34))
def disc(r,d,z,m):
 bpy.ops.mesh.primitive_cylinder_add(vertices=128,radius=r,depth=d,location=(0,0,z)); o=bpy.context.object; o.data.materials.append(m); return o
disc(1,.12,0,gold); disc(.91,.13,.02,pink)
bpy.ops.mesh.primitive_torus_add(major_radius=.96,minor_radius=.045,location=(0,0,.1)); bpy.context.object.data.materials.append(gold)
for i in range(12):
 a=i*math.tau/12
 verts=[]
 for r,t in [(.25,a-.12),(.64,a+.02),(.9,a+.22),(.61,a+.13),(.25,a+.12)]: verts.append((r*math.cos(t),r*math.sin(t),.13))
 mesh=bpy.data.meshes.new('sunray'); mesh.from_pydata(verts,[],[list(range(5))]); mesh.update(); o=bpy.data.objects.new('curved sun ray',mesh); bpy.context.collection.objects.link(o); o.data.materials.append(gold)
disc(.29,.1,.18,gold)
for i in range(4):
 a=i*math.pi/2; bpy.ops.mesh.primitive_cone_add(vertices=4,radius1=.12,radius2=0,depth=.35,location=(1.02*math.cos(a),1.02*math.sin(a),.14)); o=bpy.context.object; o.rotation_euler=Vector((math.cos(a),math.sin(a),0)).to_track_quat('Z','Y').to_euler(); o.data.materials.append(gold)
bpy.ops.object.camera_add(location=(2,-3,5)); cam=bpy.context.object; cam.rotation_euler=(-cam.location).to_track_quat('-Z','Y').to_euler(); cam.data.type='ORTHO'; cam.data.ortho_scale=2.8; bpy.context.scene.camera=cam
bpy.ops.object.light_add(type='AREA',location=(1,-3,5)); bpy.context.object.data.energy=500; bpy.context.object.data.shape='DISK'; bpy.context.object.data.size=4
s=bpy.context.scene; s.render.engine='BLENDER_EEVEE_NEXT'; s.render.resolution_x=768; s.render.resolution_y=768; s.render.resolution_percentage=100; s.render.image_settings.file_format='PNG'; s.render.film_transparent=True; s.render.filepath=os.path.join(os.path.dirname(__file__),'q-shield-guide.png'); bpy.ops.wm.save_as_mainfile(filepath=os.path.join(os.path.dirname(__file__),'q-shield-guide.blend')); bpy.ops.render.render(write_still=True)
