import bpy, math, os
from mathutils import Vector
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
def mat(name,color):
    m=bpy.data.materials.new(name); m.diffuse_color=(*color,1); return m
steel=mat('steel',(0.32,0.39,0.44)); earth=mat('earth',(0.10,0.075,0.045))
for i in range(11):
    a=2*math.pi*i/11
    x,y=1.6*math.cos(a),1.6*math.sin(a)
    h=1.25+0.3*math.sin(i*2.1)
    bpy.ops.mesh.primitive_cone_add(vertices=4,radius1=0.24,radius2=0,depth=h,location=(x,y,h/2))
    o=bpy.context.object; o.data.materials.append(steel); o.rotation_euler[2]=a+0.3
bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-0.05))
bpy.context.object.data.materials.append(earth)
bpy.ops.object.camera_add(location=(5,-8,6.5))
cam=bpy.context.object; cam.rotation_euler=(Vector((0,0,0.4))-cam.location).to_track_quat('-Z','Y').to_euler(); cam.data.type='ORTHO'; cam.data.ortho_scale=7.8
bpy.context.scene.camera=cam
bpy.ops.object.light_add(type='AREA',location=(0,-1,5)); bpy.context.object.data.energy=1600; bpy.context.object.data.shape='DISK'; bpy.context.object.data.size=5
s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.samples=24
s.world.color=(0.15,0.15,0.15)
s.render.resolution_x=1024; s.render.resolution_y=1024; s.render.resolution_percentage=100
s.render.filepath=os.path.join(os.path.dirname(__file__),'spike-guide.png')
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(os.path.dirname(__file__),'spike-guide.blend'))
bpy.ops.render.render(write_still=True)
