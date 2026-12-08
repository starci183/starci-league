import bpy, math
from mathutils import Vector
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
def mat(n,c):
 m=bpy.data.materials.new(n); m.diffuse_color=(*c,1); return m
cream=mat('stone',(.86,.83,.70)); brass=mat('brass',(.65,.40,.12))
def plate(n,scale,z,material):
 verts=[(-.55,.55,z),(.55,.55,z),(.45,-.25,z),(0,-.65,z),(-.45,-.25,z)]
 mesh=bpy.data.meshes.new(n); mesh.from_pydata([(x*scale,y*scale,zz) for x,y,zz in verts],[],[(0,1,2,3,4)]); mesh.update()
 o=bpy.data.objects.new(n,mesh); bpy.context.collection.objects.link(o); o.data.materials.append(material); sol=o.modifiers.new('thickness','SOLIDIFY'); sol.thickness=.12; bevel=o.modifiers.new('bevel','BEVEL'); bevel.width=.055; bevel.segments=3
plate('trim',1,0,brass); plate('armour',.83,.10,cream)
bpy.ops.mesh.primitive_torus_add(major_radius=.25,minor_radius=.065,location=(.58,-.25,.16)); bpy.context.object.data.materials.append(brass)
for i in range(10):
 a=i*math.tau/10; bpy.ops.mesh.primitive_cube_add(size=1,location=(.58+.30*math.cos(a),-.25+.30*math.sin(a),.16)); o=bpy.context.object; o.scale=(.13,.1,.10); o.rotation_euler.z=a; o.data.materials.append(brass)
bpy.ops.object.camera_add(location=(0,-1.6,7)); cam=bpy.context.object; cam.rotation_euler=(Vector((.15,0,0))-cam.location).to_track_quat('-Z','Y').to_euler(); cam.data.type='ORTHO'; cam.data.ortho_scale=2.1; bpy.context.scene.camera=cam
bpy.ops.object.light_add(type='AREA',location=(-3,-2,5)); bpy.context.object.data.energy=450; bpy.context.object.data.size=4
s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.samples=16; s.world.color=(.10,.10,.10); s.render.resolution_x=512; s.render.resolution_y=512; s.render.resolution_percentage=100; s.render.filepath=r'D:/Repositories/starci-league/art/clasp/vfx/mockup/spare-parts-shape-guide.png'; bpy.ops.render.render(write_still=True)
