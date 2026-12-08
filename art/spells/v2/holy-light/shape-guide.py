import bpy, math
from mathutils import Vector
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
def mat(name, color):
    m=bpy.data.materials.new(name); m.diffuse_color=(*color,1); return m
grass=mat('hill',(0.16,0.29,0.1)); cloth=mat('allied banners',(0.82,0.74,0.43)); pole=mat('poles',(0.22,0.13,0.06))
bpy.ops.mesh.primitive_uv_sphere_add(segments=64,ring_count=32,location=(0,0,-1.35))
bpy.context.object.scale=(5,5,1.6); bpy.context.object.data.materials.append(grass)
for i in range(5):
    a=2*math.pi*i/5+0.3; x,y=1.6*math.cos(a),1.6*math.sin(a)
    bpy.ops.mesh.primitive_cylinder_add(vertices=12,radius=.025,depth=1.1,location=(x,y,.7))
    bpy.context.object.data.materials.append(pole)
    verts=[(x,y,1.23),(x+.5,y+.03,1.18),(x+.48,y+.09,.82),(x,y,.86)]
    mesh=bpy.data.meshes.new('cloth'); mesh.from_pydata(verts,[],[(0,1,2,3)]); mesh.update()
    o=bpy.data.objects.new('banner',mesh); bpy.context.collection.objects.link(o); o.data.materials.append(cloth)
bpy.ops.object.camera_add(location=(7,-11,7))
cam=bpy.context.object; cam.rotation_euler=(Vector((0,0,1.6))-cam.location).to_track_quat('-Z','Y').to_euler(); cam.data.type='ORTHO'; cam.data.ortho_scale=12
bpy.context.scene.camera=cam
bpy.ops.object.light_add(type='AREA',location=(0,-2,8)); bpy.context.object.data.energy=1600; bpy.context.object.data.shape='DISK'; bpy.context.object.data.size=7
s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.samples=16; s.world.color=(.15,.15,.15); s.render.resolution_x=1024; s.render.resolution_y=1024; s.render.resolution_percentage=100
s.render.filepath='D:/Repositories/starci-league/art/spells/v2/holy-light/shape-guide.png'
bpy.ops.render.render(write_still=True)
