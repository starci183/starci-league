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

d=load("demon")
d.rotation_euler=(.19,-.47,-.14)
d.location=(0,7,0)
bpy.data.objects["head"].rotation_euler=(.16,.18,.14)
for o in list(bpy.context.scene.objects):
 part=o.get("part","")
 if part.startswith('arm'):o.hide_render=True
 if part.startswith('wing') and o.parent==d:
  o.matrix_basis=Matrix.Rotation(-.35 if part.endswith("R") else -.2,4,'Z') @ o.matrix_basis
pose.SCENE={'size':640,'cm_px':3}
pose.build_body({'root':[0,0,0],'body_type':'male','pelvis':{'yaw':12},'chest':{'up':[82,11],'yaw':-27},
'arms':{'left':{'wrist':[40,4,28],'elbow_pole':[70,10,0],'hand':{'rot':[0,8,197],'fingers':{n:{'curl':[74,93,61]} for n in ['index','middle','ring','pinky']}}},'right':{'upper':[225,23],'fore':[145,48],'hand':{'rot':[14,12,40]}}},
'legs':{'left':{'thigh':[295,49],'shin':[252,-8],'foot':[12,38]},'right':{'thigh':[248,-30],'shin':[245,-18],'foot':[175,11]}}},'hero',{})
mat=pose.material("clay",(.49,.49,.5))
for o,g in pose.OBJS:
 o.data.materials.append(mat)
 if g=='head':o.hide_render=True
with bpy.data.libraries.load(str(out/'Sangrath-ruby.blend'),link=False) as (src,dst):
 dst.objects=[n for n in src.objects if n not in ('cam','key','fill')]
for o in dst.objects:
 if o:
  bpy.context.scene.collection.objects.link(o)
  if o.name.startswith('rigV'):
   o.rotation_euler=(0,-.25,3.58)
   o.scale=(.86,.86,.86)
   o.location=(28,-22,35)
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Sangrath-pose.blend'))
render('pose',224,-6,7)
