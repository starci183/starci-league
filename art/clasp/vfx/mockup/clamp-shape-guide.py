import bpy, math
from mathutils import Vector
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
def mat(name,c):
 m=bpy.data.materials.new(name); m.diffuse_color=(*c,1); return m
gold=mat('brass',(0.7,0.43,0.12)); cream=mat('cream stone',(0.88,0.84,0.67))
def arc(name,r0,r1,z0,z1,material):
 verts=[]; faces=[]; n=48
 for i in range(n+1):
  a=math.radians(40+280*i/n)
  for r,z in [(r0,z0),(r1,z0),(r1,z1),(r0,z1)]: verts.append((r*math.sin(a),r*math.cos(a),z))
 for i in range(n):
  for j in range(4): faces.append((i*4+j,i*4+(j+1)%4,(i+1)*4+(j+1)%4,(i+1)*4+j))
 faces.extend([(3,2,1,0),(n*4,n*4+1,n*4+2,n*4+3)])
 mesh=bpy.data.meshes.new(name); mesh.from_pydata(verts,[],faces); mesh.update(); ob=bpy.data.objects.new(name,mesh); bpy.context.collection.objects.link(ob); ob.data.materials.append(material)
 bevel=ob.modifiers.new('soft bevel','BEVEL'); bevel.width=.055; bevel.segments=3; ob.modifiers.new('normals','WEIGHTED_NORMAL')
arc('brass rim',.6,1.02,-.15,.15,gold); arc('cream face',.65,.97,.15,.2,cream)
bpy.ops.object.camera_add(location=(0,-2.4,7)); cam=bpy.context.object; cam.rotation_euler=(Vector((0,0,0))-cam.location).to_track_quat('-Z','Y').to_euler(); cam.data.type='ORTHO'; cam.data.ortho_scale=2.7; bpy.context.scene.camera=cam
bpy.ops.object.light_add(type='AREA',location=(-3,0,5)); bpy.context.object.data.energy=450; bpy.context.object.data.shape='DISK'; bpy.context.object.data.size=4
s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.samples=16; s.world.color=(.12,.12,.12); s.render.resolution_x=512; s.render.resolution_y=512; s.render.resolution_percentage=100; s.render.filepath=r'D:/Repositories/starci-league/art/clasp/vfx/mockup/clamp-shape-guide.png'; bpy.ops.render.render(write_still=True)
