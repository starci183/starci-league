import bpy, math
from mathutils import Vector
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
def mat(n,c):
 m=bpy.data.materials.new(n); m.diffuse_color=(*c,1); return m
gold=mat('gold',(1,.64,.05)); red=mat('red',(.7,.04,.02)); steel=mat('steel',(.35,.4,.48)); violet=mat('violet',(.3,.22,.38))
def tube(points,r,ma):
 c=bpy.data.curves.new('curve','CURVE'); c.dimensions='3D'; c.bevel_depth=r; c.bevel_resolution=4
 s=c.splines.new('POLY'); s.points.add(len(points)-1)
 for p,v in zip(s.points,points): p.co=(*v,1)
 o=bpy.data.objects.new('shape',c); bpy.context.collection.objects.link(o); o.data.materials.append(ma)
def ring(x,z,r,ma): tube([(x+r*math.cos(t*math.tau/96),0,z+r*math.sin(t*math.tau/96)) for t in range(97)],.045,ma)
def bar(x,z,sx,sz,ma):
 bpy.ops.mesh.primitive_cube_add(size=1,location=(x,0,z)); o=bpy.context.object; o.scale=(sx,.16,sz); o.data.materials.append(ma)
# sheet positions: 5 columns and 3 rows, matching final requested layout
xs=[-6,-3,0,3,6]; zs=[3.4,0,-3.4]
# sanctuary circle and cross
ring(3,3.4,.83,gold); bar(3,3.4,.12,.9,gold); bar(3,3.55,.65,.12,gold)
# curved flaring horn, bare instrument
verts=[]; faces=[]
for i in range(25):
 t=i/24; x=5.15+1.6*t; z=3.75-.8*math.sin(t*1.7); rad=.09+.36*t*t
 for j in range(32):
  a=j*math.tau/32; verts.append((x,rad*math.cos(a),z+rad*math.sin(a)))
for i in range(24):
 for j in range(32): a=i*32+j; b=i*32+(j+1)%32; faces.append((a,b,b+32,a+32))
me=bpy.data.meshes.new('horn'); me.from_pydata(verts,[],faces); ob=bpy.data.objects.new('horn',me); bpy.context.collection.objects.link(ob); ob.data.materials.append(red)
for t in [.1,.8,1]:
 x=5.15+1.6*t; z=3.75-.8*math.sin(t*1.7); rad=.09+.36*t*t
 tube([(x,rad*math.cos(j*math.tau/64),z+rad*math.sin(j*math.tau/64)) for j in range(65)],.04,gold)
# angular steel plate
v=[(2.3,0,.8),(3.7,0,.8),(3.65,0,-.4),(3,0,-.9),(2.35,0,-.4),(3,-.28,.2)]
me=bpy.data.meshes.new('plate'); me.from_pydata(v,[],[(0,1,5),(1,2,5),(2,3,5),(3,4,5),(4,0,5)]); o=bpy.data.objects.new('plate',me); bpy.context.collection.objects.link(o); o.data.materials.append(steel)
# empty hourglass, slightly tilted droop
x=-3; z=-3.4
for dz in [-.85,.85]: bar(x,z+dz,1.4,.16,violet)
for dx in [-.57,.57]: tube([(x+dx,0,z-.8),(x+dx*.85,0,z+.8)],.06,violet)
tube([(x-.43,0,z+.7),(x-.35,0,z+.3),(x+.04,0,z),(x-.35,0,z-.3),(x-.43,0,z-.7)],.04,steel)
tube([(x+.43,0,z+.7),(x+.35,0,z+.3),(x+.04,0,z),(x+.35,0,z-.3),(x+.43,0,z-.7)],.04,steel)
# target ring
ring(0,-3.4,.8,red)
for a in [0,math.pi/2,math.pi,3*math.pi/2]: tube([(.64*math.cos(a),0,-3.4+.64*math.sin(a)),(1.0*math.cos(a),0,-3.4+1.0*math.sin(a))],.045,red)
bpy.ops.object.camera_add(location=(0,-25,0)); cam=bpy.context.object; cam.rotation_euler=(math.pi/2,0,0); cam.data.type='ORTHO'; cam.data.ortho_scale=16; bpy.context.scene.camera=cam
bpy.ops.object.light_add(type='AREA',location=(-3,-8,8)); bpy.context.object.data.energy=1800; bpy.context.object.data.shape='DISK'; bpy.context.object.data.size=8
s=bpy.context.scene; s.render.engine='BLENDER_EEVEE_NEXT'; s.world.color=(.3,.3,.3); s.render.resolution_x=1536; s.render.resolution_y=1024; s.render.resolution_percentage=100; s.render.image_settings.file_format='PNG'; s.render.filepath='D:/Repositories/starci-league/art/ui/board/icons/_run-status/shape-guide.png'; bpy.ops.render.render(write_still=True)
