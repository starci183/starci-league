import bpy, math, os
from mathutils import Vector
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
def mat(name,c):
 m=bpy.data.materials.new(name); m.diffuse_color=(*c,1); return m
gold=mat('gold',(0.8,.51,.12)); dark=mat('navy',(.025,.045,.09)); red=mat('orb',(.7,.025,.045)); pale=mat('steel',(.65,.8,.88))
def poly(name,pts,ma,z=.12):
 mesh=bpy.data.meshes.new(name); mesh.from_pydata([(x,y,z) for x,y in pts],[],[list(range(len(pts)))]); mesh.update(); o=bpy.data.objects.new(name,mesh); bpy.context.collection.objects.link(o); o.data.materials.append(ma)
def disc(x,y,r,ma):
 bpy.ops.mesh.primitive_cylinder_add(vertices=64,radius=r,depth=.12,location=(x,y,0)); bpy.context.object.data.materials.append(ma)
def line(a,b,w,ma):
 v=Vector((b[0]-a[0],b[1]-a[1],0)); mid=Vector(((a[0]+b[0])/2,(a[1]+b[1])/2,.14)); bpy.ops.mesh.primitive_cube_add(size=1,location=mid); o=bpy.context.object; o.dimensions=(w,v.length,.08); o.rotation_euler[2]=-math.atan2(v.x,v.y); o.data.materials.append(ma)
def sword(x,y,ang):
 pts=[(-.10,-.5),(.10,-.5),(.10,.35),(0,.65),(-.10,.35)]
 def t(p): return (x+p[0]*math.cos(ang)-p[1]*math.sin(ang),y+p[0]*math.sin(ang)+p[1]*math.cos(ang))
 poly('blade',[t(p) for p in pts],pale); line(t((-.3,-.28)),t((.3,-.28)),.09,gold); line(t((0,-.65)),t((0,-.28)),.12,gold)
for x in [-4.5,-1.5,1.5,4.5]: disc(x,1.6,1.05,gold); disc(x,1.6,.94,dark)
poly('shield',[(-5.08,2.15),(-3.92,2.15),(-4.02,1.45),(-4.5,.9),(-4.98,1.45)],pale)
sword(-1.5,1.6,-.6); sword(-1.5,1.6,.6)
for i in range(16):
 a=-1.2+2.4*i/15; b=-1.2+2.4*(i+1)/15; line((1.25+.55*math.cos(a),1.6+.7*math.sin(a)),(1.25+.55*math.cos(b),1.6+.7*math.sin(b)),.07,gold)
line((1.45,.95),(1.45,2.25),.035,pale); line((.95,1.6),(2.15,1.6),.05,pale)
bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=16,radius=.6,location=(4.5,1.6,.3)); bpy.context.object.data.materials.append(red)
for i in range(6):
 x=-2.1+i*.84; y=-1.65+(.25-abs(i-2.5)*.12); a=(i-2.5)*-.11
 pts=[(-.62,-.9),(.62,-.9),(.62,.9),(-.62,.9)]
 poly('card',[(x+u*math.cos(a)-v*math.sin(a),y+u*math.sin(a)+v*math.cos(a)) for u,v in pts],gold,z=.1+i*.02)
scene=bpy.context.scene; scene.render.engine='BLENDER_WORKBENCH'; scene.display.shading.light='STUDIO'; scene.display.shading.color_type='MATERIAL'; scene.world.color=(.05,.05,.05)
bpy.ops.object.camera_add(location=(0,0,15)); scene.camera=bpy.context.object; scene.camera.data.type='ORTHO'; scene.camera.data.ortho_scale=13
scene.render.resolution_x=1536; scene.render.resolution_y=768; scene.render.resolution_percentage=100
scene.render.filepath=os.path.join(os.path.dirname(__file__),'board-icons-guide.png'); bpy.ops.wm.save_as_mainfile(filepath=os.path.join(os.path.dirname(__file__),'board-icons-guide.blend')); bpy.ops.render.render(write_still=True)
