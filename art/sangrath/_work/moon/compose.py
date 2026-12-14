import bpy,os,sys,math
from mathutils import Vector,Matrix
from pathlib import Path
out=Path(__file__).parent
art=out.parents[2]
sys.path.insert(0,str(art.parent/'scripts/art'))
import pose
def render(key,span,x=0,y=0):
 s=bpy.context.scene
 s.render.resolution_x=s.render.resolution_y=640
 s.render.resolution_percentage=100
 s.render.engine='CYCLES'
 s.cycles.samples=3
 s.cycles.use_denoising=True
 s.camera.data.ortho_scale=span
 s.camera.location=(x,y,400)
 s.render.film_transparent=True
 s.render.filepath=str(out/(key+'-clay.png'))
 bpy.ops.render.render(write_still=True)
def load(name):
 bpy.ops.wm.open_mainfile(filepath=str(art/'props'/('sangrath_'+name)/('sangrath_'+name+'.blend')))
 return bpy.data.objects['rigV']
d=load('demon')
d.rotation_euler=(0,.09,0)
bpy.data.objects['head'].rotation_euler.x=.025
render('card',66,0,63)
render('r',228,0,49)
for obj in bpy.context.scene.objects:
 if obj.get('part','').startswith('wing'):obj.hide_render=True
bpy.ops.mesh.primitive_uv_sphere_add(radius=82,location=(0,48,-22))
orb=bpy.context.active_object
orb.data.materials.append(pose.material("shell",(0.24,0.24,0.24)))
for v in orb.data.vertices: v.co.z*=.1
render('e',250,0,48)
s=load('greatsword')
for o in list(bpy.context.scene.objects):
 if o.get('part')=='socket' or o.name.startswith(('eyeball','pupil','iris','socket-')):bpy.data.objects.remove(o,do_unlink=True)
rig=bpy.data.objects['rigZ']
rig.rotation_euler=(0,0,0)
s.rotation_euler=(0,0,0)
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=1)
gem=bpy.context.active_object
gem.name='Heart drop'
for v in gem.data.vertices:
 x,y,z=v.co
 v.co=(x*(1-.56*y)*4.7,y*7.3,z*3)
gem.parent=rig
gem.location=(12,-5,2)
gem.data.materials.append(pose.material('Ruby',(.19,.19,.19)))
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Sangrath-ruby.blend'))
for o in bpy.context.scene.objects:
 if o.type=='MESH' and o!=gem:o.hide_render=True
render('p',24,12,-5)
bpy.ops.wm.open_mainfile(filepath=str(out/'Sangrath-ruby.blend'))
pose.SCENE={'size':640,'cm_px':3}
pose.build_hand({'wrist':[-19,-14,4],'body_type':'male','scale':1.38,'rot':[0,0,0],'fingers':{n:{'curl':[73,94,63]} for n in ['index','middle','ring','pinky']},'thumb':{'abd':32,'palmar':42,'roll':-60,'curl':[50,47]},'forearm':{'length':22}},'grip',{})
mat=pose.material('hand',(.48,.48,.48))
for o,g in pose.OBJS:
 o.data.materials.append(mat)
 o.parent=bpy.data.objects['rigV']
bpy.data.objects['rigV'].rotation_euler=(0,0,.78)
render('q',201,29,23)

