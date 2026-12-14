import bpy, math
from mathutils import Vector
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
def mat(n,c):
 m=bpy.data.materials.new(n); m.diffuse_color=(*c,1); return m
steel=mat('clay steel',(0.23,.30,.31)); gold=mat('trim',(.7,.59,.29))
def tube(n,pts,r,material):
 c=bpy.data.curves.new(n,'CURVE'); c.dimensions='3D'; c.bevel_depth=r; c.bevel_resolution=4
 s=c.splines.new('POLY'); s.points.add(len(pts)-1)
 for p,co in zip(s.points,pts): p.co=(*co,1)
 o=bpy.data.objects.new(n,c); bpy.context.collection.objects.link(o); o.data.materials.append(material); return o
# Broad open cylindrical band in XY, height Z; slight frontal opening.
verts=[]; faces=[]; N=100
for i in range(N+1):
 a=math.radians(-50+310*i/N)
 for r,z in [(1.04,.40),(1.04,1.14),(.86,.40),(.86,1.14)]: verts.append((r*math.cos(a),r*math.sin(a),z))
for i in range(N):
 for u,v in [(0,1),(2,3),(0,2),(1,3)]: faces.append((4*i+u,4*(i+1)+u,4*(i+1)+v,4*i+v))
for i in [0,N]: faces.append(tuple(4*i+j for j in [0,1,3,2]))
mesh=bpy.data.meshes.new('cuff'); mesh.from_pydata(verts,[],faces); mesh.update(); o=bpy.data.objects.new('cuff',mesh); bpy.context.collection.objects.link(o); o.data.materials.append(steel)
b=o.modifiers.new('soft bevel','BEVEL'); b.width=.055; b.segments=3; o.modifiers.new('normals','WEIGHTED_NORMAL')
for z in [.47,1.07]: tube('gold edge',[(1.055*math.cos(math.radians(-50+310*i/N)),1.055*math.sin(math.radians(-50+310*i/N)),z) for i in range(N+1)],.021,gold)
# Four identical oval forged links, alternating planes; last has a visible gap.
for k in range(4):
 pts=[]
 start=.48 if k==3 else 0; end=2*math.pi-.48 if k==3 else 2*math.pi
 for i in range(101):
  a=start+(end-start)*i/100; x=.23*math.sin(a); z=.39*math.cos(a)-.04-.57*k
  ang=math.radians(20 if k%2==0 else 100)
  pts.append((.12+x*math.cos(ang),-.94+x*math.sin(ang),z))
 tube('link '+str(k+1),pts,.072,steel)
bpy.ops.object.camera_add(location=(4,-7,4.4)); cam=bpy.context.object; target=Vector((0,0,-.36)); cam.rotation_euler=(target-cam.location).to_track_quat('-Z','Y').to_euler(); cam.data.type='ORTHO'; cam.data.ortho_scale=4.7; bpy.context.scene.camera=cam
for loc,power,size in [((1,-4,6),900,5),((-4,-2,2),700,4)]:
 bpy.ops.object.light_add(type='AREA',location=loc); bpy.context.object.data.energy=power; bpy.context.object.data.shape='DISK'; bpy.context.object.data.size=size
s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.samples=24; s.world.color=(.045,.045,.045); s.render.resolution_x=1024; s.render.resolution_y=1024; s.render.resolution_percentage=100; s.render.filepath=r'D:\Repositories\starci-league\art\status-icons\v3\_w-root-1\shackle-guide.png'; bpy.ops.wm.save_as_mainfile(filepath=r'D:\Repositories\starci-league\art\status-icons\v3\_w-root-1\shackle-guide.blend'); bpy.ops.render.render(write_still=True)
