import bpy, math
from mathutils import Vector
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
def mat(name,c):
 m=bpy.data.materials.new(name); m.diffuse_color=(*c,1); return m
pink=mat('pearl pink blade',(0.95,0.68,0.72)); gold=mat('rose gold',(0.85,0.46,0.18))
def poly(name,coords,material):
 mesh=bpy.data.meshes.new(name);mesh.from_pydata([(x,y,0) for x,y in coords],[],[list(range(len(coords)))]);mesh.update();o=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(o);o.data.materials.append(material)
poly('short tapered blade',[(-.12,0),(-.16,.22),(0,2.5),(.16,.22),(.12,0)],pink)
poly('sun wing guard',[(-.06,.05),(-.64,.12),(-.48,.75),(-.2,.24),(.2,.24),(.48,.75),(.64,.12),(.06,.05)],gold)
poly('grip',[(-.07,-.7),(-.07,.05),(.07,.05),(.07,-.7)],gold)
for name,y,r in [('sun boss',.12,.22),('pommel',-.73,.12)]:
 bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=16,radius=r,location=(0,y,.07));bpy.context.object.name=name;bpy.context.object.data.materials.append(gold)
for i in range(12):
 a=i*math.tau/12; b=a+.15
 poly('sun ray',[(math.cos(a)*.2,.12+math.sin(a)*.2),(math.cos(b)*.34,.12+math.sin(b)*.34),(math.cos(a+.3)*.2,.12+math.sin(a+.3)*.2)],gold)
bpy.ops.object.camera_add(location=(0,.85,7));cam=bpy.context.object;cam.rotation_euler=(0,0,0);cam.data.type='ORTHO';cam.data.ortho_scale=3.9;bpy.context.scene.camera=cam
bpy.ops.object.light_add(type='AREA',location=(-2,1,5));bpy.context.object.data.energy=450;bpy.context.object.data.shape='DISK';bpy.context.object.data.size=4
s=bpy.context.scene;s.render.engine='BLENDER_EEVEE_NEXT';s.world.color=(.12,.12,.12);s.render.resolution_x=512;s.render.resolution_y=768;s.render.resolution_percentage=100;s.render.image_settings.file_format='PNG';s.render.filepath='D:/Repositories/starci-league/art/solenne/vfx/mockup/e-shape-guide.png';bpy.ops.wm.save_as_mainfile(filepath='D:/Repositories/starci-league/art/solenne/vfx/mockup/e-shape-guide.blend');bpy.ops.render.render(write_still=True)
