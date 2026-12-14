import bpy, math
from mathutils import Vector
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
def mat(name, color):
 m=bpy.data.materials.new(name); m.diffuse_color=(*color,1); return m
slate=mat('slate',(.055,.065,.09)); gold=mat('gold',(.9,.58,.12)); white=mat('ivory',(.85,.84,.9)); steel=mat('steel',(.3,.38,.4)); pink=mat('rose',(.8,.2,.4)); dark=mat('dark',(.09,.07,.13))
def mesh(name, pts, depth, material):
 n=len(pts); verts=[(x,y,z) for z in [-depth/2,depth/2] for x,y in pts]
 faces=[tuple(range(n-1,-1,-1)),tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
 me=bpy.data.meshes.new(name); me.from_pydata(verts,[],faces); me.update(); ob=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(ob); ob.data.materials.append(material)
 bevel=ob.modifiers.new('soft edges','BEVEL'); bevel.width=.06; bevel.segments=3
 ob.modifiers.new('normals','WEIGHTED_NORMAL'); return ob
def tube(name, pts, radius, material):
 cu=bpy.data.curves.new(name,'CURVE'); cu.dimensions='3D'; cu.bevel_depth=radius; cu.bevel_resolution=4
 sp=cu.splines.new('POLY'); sp.points.add(len(pts)-1)
 for p,co in zip(sp.points,pts): p.co=(*co,1)
 ob=bpy.data.objects.new(name,cu); bpy.context.collection.objects.link(ob); ob.data.materials.append(material); return ob
def ring(cx,cy,rx,ry,r,material,start=0,end=2*math.pi,z=.25):
 return tube('ring',[(cx+rx*math.cos(t),cy+ry*math.sin(t),z) for t in [start+(end-start)*i/100 for i in range(101)]],r,material)
for cy in [2,-2]:
 for cx in [-4,0,4]:
  bpy.ops.mesh.primitive_cylinder_add(vertices=96,radius=1.96,depth=.08,location=(cx,cy,-.3)); bpy.context.object.data.materials.append(slate)
# five stars orbit a dizzy spiral
for i in range(5):
 a=math.pi/2+i*2*math.pi/5; cx=-4+1.18*math.cos(a); cy=2+.93*math.sin(a)
 pts=[(cx+(.32 if j%2==0 else .14)*math.cos(math.pi/2+j*math.pi/5),cy+(.32 if j%2==0 else .14)*math.sin(math.pi/2+j*math.pi/5)) for j in range(10)]
 mesh('star',pts,.18,gold)
tube('dizzy swirl',[(-4+(.06+.045*t)*math.cos(t),2+(.06+.035*t)*math.sin(t),.2) for t in [i*.1 for i in range(130)]],.07,gold)
# bubble and three dots
pts=[(1.34*math.cos(t),2+.9*math.sin(t)) for t in [i*2*math.pi/64 for i in range(64)]]
mesh('bubble',pts,.3,white); mesh('tail',[(-.8,1.4),(-1, .8),(-.2,1.2)],.3,white)
for x in [-.55,0,.55]:
 bpy.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=8,radius=.12,location=(x,2,.24)); bpy.context.object.data.materials.append(dark)
# iron cuff, open lower shackle links
ring(4,2.45,.9,.67,.2,steel)
for i in range(3): ring(4+(.08 if i%2 else 0),1.7-i*.48,.24 if i%2==0 else .12,.34,.09,steel,end=5.45 if i==2 else 2*math.pi,z=.3+i*.1)
# eye, closed lid only, smoke painted later
tube('closed eye',[(-4+1.25*t,-2-.42*(1-t*t),.2) for t in [-1+i*.02 for i in range(101)]],.10,white)
for x in [-.8,0,.8]: tube('lash',[(-4+x,-2-.42*(1-(x/1.25)**2),.2),(-4+x*1.13,-2-.75,.2)],.06,white)
# heart and arrow
pts=[]
for i in range(128):
 t=2*math.pi*i/128; pts.append((16*math.sin(t)**3/14,-2+(13*math.cos(t)-5*math.cos(2*t)-2*math.cos(3*t)-math.cos(4*t))/14))
mesh('heart',pts,.48,pink)
tube('arrow shaft',[(-1.45,-2.9,.4),(1.45,-1.1,.4)],.055,gold)
mesh('arrow head',[(1.5,-1.07),(.96,-1.18),(1.31,-1.71)],.14,gold)
mesh('arrow fletching',[(-1.38,-2.87),(-1.5,-2.4),(-1.04,-2.48),(-.97,-2.64)],.12,gold)
# natural ice left as freeform placeholder
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1,radius=1.2,location=(4,-2,.2)); bpy.context.object.scale=(.8,1.1,.6); bpy.context.object.data.materials.append(white)
bpy.ops.object.camera_add(location=(0,0,20)); cam=bpy.context.object; cam.data.type='ORTHO'; cam.data.ortho_scale=12; bpy.context.scene.camera=cam
scene=bpy.context.scene; scene.render.engine='CYCLES'; scene.cycles.samples=16
scene.world.color=(.15,.15,.15)
bpy.ops.object.light_add(type='AREA',location=(-4,7,10)); bpy.context.object.data.energy=1800; bpy.context.object.data.shape='DISK'; bpy.context.object.data.size=8
scene.render.resolution_x=1536; scene.render.resolution_y=1024; scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'; scene.render.filepath='D:/Repositories/starci-league/art/status-icons/v3/_w-C/shape-guide.png'
bpy.ops.wm.save_as_mainfile(filepath='D:/Repositories/starci-league/art/status-icons/v3/_w-C/shape-guide.blend')
bpy.ops.render.render(write_still=True)
