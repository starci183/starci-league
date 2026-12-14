import bpy, math
from mathutils import Vector
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
def mat(name,c):
 m=bpy.data.materials.new(name); m.diffuse_color=(*c,1); return m
gold=mat('gold',(1,.65,.08)); white=mat('white',(.9,.9,1)); steel=mat('steel',(.32,.4,.43)); pink=mat('pink',(.95,.15,.4)); dark=mat('dark',(.08,.04,.1))
def poly(name,pts,material,z=0):
 mesh=bpy.data.meshes.new(name); mesh.from_pydata([(x,y,z) for x,y in pts],[],[list(range(len(pts)))]); mesh.update()
 ob=bpy.data.objects.new(name,mesh); bpy.context.collection.objects.link(ob); ob.data.materials.append(material); return ob
def line(name,pts,r,material):
 c=bpy.data.curves.new(name,'CURVE'); c.dimensions='3D'; c.bevel_depth=r; c.bevel_resolution=3
 s=c.splines.new('POLY'); s.points.add(len(pts)-1)
 for p,v in zip(s.points,pts): p.co=(*v,1)
 o=bpy.data.objects.new(name,c); bpy.context.collection.objects.link(o); o.data.materials.append(material)
def ring(x,y,rx,ry,r,material):
 line('ring',[(x+rx*math.cos(t*math.tau/96),y+ry*math.sin(t*math.tau/96),0) for t in range(97)],r,material)
for i in range(5):
 a=i*math.tau/5+math.pi/2; x=-2+ .59*math.cos(a); y=1+.48*math.sin(a)
 poly('star',[(x+(.2 if j%2==0 else .09)*math.cos(math.pi/2+j*math.pi/5),y+(.2 if j%2==0 else .09)*math.sin(math.pi/2+j*math.pi/5)) for j in range(10)],gold)
line('dizzy', [(-2+.37*(1-t/100)*math.cos(t*.11),1+.28*(1-t/100)*math.sin(t*.11),0) for t in range(100)],.045,gold)
pts=[]
for cx,cy,a in [(.5,1.3,0),(-.5,1.3,90),(-.5,.9,180),(.5,.9,270)]:
 for i in range(13):
  t=math.radians(a+i*90/12); pts.append((cx+.18*math.cos(t),cy+.18*math.sin(t)))
poly('bubble',pts,white); poly('tail',[(-.3,.8),(-.48,.57),(.05,.8)],white)
for x in [-.28,0,.28]: ring(x,1.1,.035,.035,.025,dark)
ring(2,1.15,.48,.35,.16,steel)
for i in range(3): ring(2.15+(i%2)*.08,.72-i*.24,.11,.17,.045,steel)
line('closed eye',[(-2.6+i*.012,-.94-.23*math.sin(i*math.pi/100),0) for i in range(101)],.055,white)
for x in [-2.4,-2,-1.6]: line('lash',[(x,-1.13,0),(x-.05,-1.3,0)],.035,white)
poly('heart',[(.043*16*math.sin(t*math.tau/100)**3,-1+.043*(13*math.cos(t*math.tau/100)-5*math.cos(2*t*math.tau/100)-2*math.cos(3*t*math.tau/100)-math.cos(4*t*math.tau/100))) for t in range(100)],pink)
line('arrow',[(-.65,-1.5,.08),(.65,-.5,.08)],.035,gold)
poly('arrowhead',[(.65,-.5),(.36,-.55),(.61,-.79)],gold,.08)
poly('ice',[(1.4,-1.5),(1.35,-.9),(1.65,-.4),(1.9,-.7),(2.15,-.3),(2.55,-.8),(2.65,-1.4),(2.2,-1.65)],white)
bpy.ops.object.camera_add(location=(0,0,10)); cam=bpy.context.object; cam.data.type='ORTHO'; cam.data.ortho_scale=6; bpy.context.scene.camera=cam
scene=bpy.context.scene; scene.render.engine='BLENDER_WORKBENCH'; scene.display.shading.light='STUDIO'; scene.display.shading.color_type='MATERIAL'; scene.display.shading.background_type='WORLD'; scene.world.color=(.035,.015,.02)
scene.render.resolution_x=1536; scene.render.resolution_y=1024; scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'; scene.render.filepath=__file__.replace('guide.py','guide.png'); bpy.ops.render.render(write_still=True)
