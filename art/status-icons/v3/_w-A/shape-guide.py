import bpy, math
from mathutils import Vector
from pathlib import Path
root=Path(__file__).parent
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
def mat(name,c):
 m=bpy.data.materials.new(name); m.diffuse_color=(*c,1); return m
gold=mat('gold',(1,.6,.08)); white=mat('white',(.85,.85,.9)); dark=mat('dark',(.06,.05,.1)); steel=mat('iron',(.3,.39,.4)); pink=mat('pink',(1,.25,.48))
def poly(name,pts,z,material):
 mesh=bpy.data.meshes.new(name); mesh.from_pydata([(x,y,z) for x,y in pts],[],[list(range(len(pts)))]); mesh.update()
 ob=bpy.data.objects.new(name,mesh); bpy.context.collection.objects.link(ob); ob.data.materials.append(material); return ob
def line(name,pts,r,material):
 c=bpy.data.curves.new(name,'CURVE'); c.dimensions='3D'; c.bevel_depth=r; c.bevel_resolution=4
 s=c.splines.new('POLY'); s.points.add(len(pts)-1)
 for p,v in zip(s.points,pts): p.co=(*v,1)
 o=bpy.data.objects.new(name,c); bpy.context.collection.objects.link(o); o.data.materials.append(material); return o
def disc(name,x,y,rx,ry,z,material):
 return poly(name,[(x+rx*math.cos(t*math.tau/80),y+ry*math.sin(t*math.tau/80)) for t in range(80)],z,material)
# Five substantial five-point stars in orbit, upper left.
for i in range(5):
 a=math.tau*i/5+.3; x=-4+1.1*math.cos(a); y=2+.8*math.sin(a)
 poly('star',[(x+(.34 if k%2==0 else .15)*math.cos(math.pi/2+k*math.pi/5),y+(.34 if k%2==0 else .15)*math.sin(math.pi/2+k*math.pi/5)) for k in range(10)],.15,gold)
line('dizzy spiral',[(-4+(.02+.009*t)*math.cos(t*.12),2+(.02+.006*t)*math.sin(t*.12),.1) for t in range(100)],.045,gold)
# Bubble with three dark dots.
disc('bubble',0,2.1,1.25,.9,.1,white)
poly('bubble tail',[(-.75,1.7),(-.9,.95),(-.15,1.4)],.11,white)
for x in [-.5,0,.5]: disc('dot',x,2.1,.11,.11,.13,dark)
# Thick cylindrical cuff, open front-facing cylinder and short hanging chain.
verts=[]; faces=[]
for j,z in enumerate([-.3,.3]):
 for r in [.72,1.05]:
  for i in range(64):
   a=i*math.tau/64; verts.append((4+r*math.cos(a),2.35+.6*r*math.sin(a),z))
for i in range(64):
 n=(i+1)%64
 for a,b in [(0,64),(128,192),(0,128),(64,192)]: faces.append((a+i,a+n,b+n,b+i))
me=bpy.data.meshes.new('cuff'); me.from_pydata(verts,[],faces); me.update(); ob=bpy.data.objects.new('cuff',me); bpy.context.collection.objects.link(ob); me.materials.append(steel)
for i in range(3):
 y=1.45-i*.47
 line('chain',[(4+(.17 if i%2==0 else .1)*math.cos(t*math.tau/40),y+.29*math.sin(t*math.tau/40),.3) for t in range(41 if i<2 else 31)],.075,steel)
# Closed eyelid; smoke is free painted.
line('closed eyelid',[(-4+1.25*t/60,-1.9-.36*(1-(t/60)**2),.1) for t in range(-60,61)],.075,white)
for x in [-4.8,-4.4,-4,-3.6,-3.2]: line('lash',[(x,-2.15,.1),(x-.08,-2.42,.1)],.045,white)
# Heart and straight small golden arrow.
pts=[]
for i in range(160):
 t=i*math.tau/160; pts.append((16*math.sin(t)**3/13,-1.95+(13*math.cos(t)-5*math.cos(2*t)-2*math.cos(3*t)-math.cos(4*t))/13))
poly('heart',pts,.15,pink)
line('arrow shaft',[(-1.35,-2.85,.3),(1.35,-1.2,.3)],.055,gold)
poly('arrowhead',[(1.5,-1.1),(1.0,-1.2),(1.3,-1.65)],.31,gold)
for k in [0,.2]: poly('fletching',[(-1.35+k,-2.85+k*.61),(-1.65+k,-2.8+k*.61),(-1.65+k,-2.45+k*.61),(-1.3+k,-2.6+k*.61)],.31,gold)
# Ice is naturally irregular; no rigid geometry required.
bpy.ops.object.camera_add(location=(0,0,20)); cam=bpy.context.object; cam.data.type='ORTHO'; cam.data.ortho_scale=12; bpy.context.scene.camera=cam
scene=bpy.context.scene; scene.render.engine='BLENDER_WORKBENCH'; scene.display.shading.light='STUDIO'; scene.display.shading.color_type='MATERIAL'; scene.display.shading.show_shadows=True
scene.world.color=(.03,.03,.03); scene.render.resolution_x=1536; scene.render.resolution_y=1024; scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'; scene.render.filepath=str(root/'shape-guide.png'); bpy.ops.wm.save_as_mainfile(filepath=str(root/'shape-guide.blend')); bpy.ops.render.render(write_still=True)

