import bpy, math
from mathutils import Vector
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
def mat(name,c):
 m=bpy.data.materials.new(name); m.diffuse_color=(*c,1); return m
steel=mat('clay steel',(0.22,0.31,0.29)); dark=mat('keyhole',(0.008,0.012,0.01))
def tube(name,pts,r,material):
 c=bpy.data.curves.new(name,'CURVE'); c.dimensions='3D'; c.bevel_depth=r; c.bevel_resolution=4
 s=c.splines.new('POLY'); s.points.add(len(pts)-1)
 for p,co in zip(s.points,pts): p.co=(*co,1)
 o=bpy.data.objects.new(name,c); bpy.context.collection.objects.link(o); o.data.materials.append(material); return o
# broad closed cuff, tilted elliptical perspective supplied by camera
for z in [-0.28,0.28]:
 tube('cuff rim',[(0.85*math.cos(t),0.66*math.sin(t),z) for t in [i*2*math.pi/128 for i in range(129)]],.09,steel)
verts=[]; faces=[]
for z in [-.28,.28]:
 for i in range(128):
  t=i*2*math.pi/128; verts.append((.85*math.cos(t),.66*math.sin(t),z))
for i in range(128): faces.append((i,(i+1)%128,(i+1)%128+128,i+128))
mesh=bpy.data.meshes.new('band'); mesh.from_pydata(verts,[],faces); o=bpy.data.objects.new('closed iron band',mesh); bpy.context.collection.objects.link(o); o.data.materials.append(steel)
bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=16,location=(0,-.69,0)); o=bpy.context.object; o.scale=(.29,.10,.29); o.data.materials.append(steel)
bpy.ops.mesh.primitive_uv_sphere_add(segments=24,ring_count=12,location=(0,-.795,0)); o=bpy.context.object; o.scale=(.075,.015,.075); o.data.materials.append(dark)
# a graceful C-shaped chain behind the closed cuff
for i in range(9):
 a=math.radians(-32+i*29); center=Vector((1.28*math.cos(a),.42,1.24*math.sin(a)+.15))
 tangent=Vector((-math.sin(a),0,math.cos(a))); across=Vector((math.cos(a),0,math.sin(a))) if i%2==0 else Vector((0,1,0))
 pts=[center+tangent*(.29*math.cos(t))+across*(.15*math.sin(t)) for t in [j*2*math.pi/64 for j in range(65)]]
 tube('forged oval link',pts,.055,steel)
world=bpy.context.scene.world; world.color=(.018,.018,.018)
bpy.ops.object.camera_add(location=(3,-7,4)); cam=bpy.context.object; cam.rotation_euler=(Vector((0,0,.2))-cam.location).to_track_quat('-Z','Y').to_euler(); cam.data.type='ORTHO'; cam.data.ortho_scale=4.2; bpy.context.scene.camera=cam
for pos,power,size in [((-3,-4,6),1100,5),((4,1,3),800,3)]:
 bpy.ops.object.light_add(type='AREA',location=pos); o=bpy.context.object; o.data.energy=power; o.data.shape='DISK'; o.data.size=size; o.rotation_euler=(-o.location).to_track_quat('-Z','Y').to_euler()
s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.samples=24; s.render.resolution_x=1024; s.render.resolution_y=1024; s.render.resolution_percentage=100; s.render.filepath='D:/Repositories/starci-league/art/status-icons/v3/_w-root-3/guide.png'; bpy.ops.wm.save_as_mainfile(filepath='D:/Repositories/starci-league/art/status-icons/v3/_w-root-3/guide.blend'); bpy.ops.render.render(write_still=True)
