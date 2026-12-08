import bpy, math
from mathutils import Vector
from pathlib import Path
out = Path(__file__).resolve().parent
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
def mat(name, color):
    m=bpy.data.materials.new(name); m.diffuse_color=(*color,1); return m
stone=mat('table clay',(0.22,0.20,0.28)); card=mat('blank card clay',(0.7,0.55,0.8)); glass=mat('sphere clay',(0.4,0.35,0.6))
def cyl(name,r,depth,loc):
    bpy.ops.mesh.primitive_cylinder_add(vertices=96,radius=r,depth=depth,location=loc)
    o=bpy.context.object; o.name=name; o.data.materials.append(stone)
    bevel=o.modifiers.new('soft rim','BEVEL'); bevel.width=.06; bevel.segments=3
cyl('round table',2.65,.25,(0,0,1.1))
cyl('table pedestal',.55,1.1,(0,0,.55))
for i,(x,z,a) in enumerate([(-.76,2.26,19),(0,2.4,0),(.76,2.26,-19)]):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,0,z))
    o=bpy.context.object; o.name='blank card '+str(i+1); o.dimensions=(1,.02,1.4)
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    o.rotation_euler[1]=math.radians(a); o.data.materials.append(card)
    b=o.modifiers.new('rounded corners','BEVEL'); b.width=.072; b.segments=6
bpy.ops.mesh.primitive_uv_sphere_add(segments=64,ring_count=32,radius=.58,location=(1.6,-.35,1.85))
bpy.context.object.data.materials.append(glass)
cyl('ball base',.43,.12,(1.6,-.35,1.29))
bpy.ops.object.camera_add(location=(4,-9,5.4))
cam=bpy.context.object; cam.rotation_euler=(Vector((0,0,1.9))-cam.location).to_track_quat('-Z','Y').to_euler(); cam.data.type='ORTHO'; cam.data.ortho_scale=8.1
scene=bpy.context.scene; scene.camera=cam
bpy.ops.object.light_add(type='AREA',location=(0,-3,6)); bpy.context.object.data.energy=1000; bpy.context.object.data.shape='DISK'; bpy.context.object.data.size=5
scene.world.color=(.12,.12,.12)
scene.render.engine='CYCLES'; scene.cycles.samples=16
scene.render.resolution_x=1024; scene.render.resolution_y=1024; scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'; scene.render.filepath=str(out/'shape-guide.png')
bpy.ops.wm.save_as_mainfile(filepath=str(out/'shape-guide.blend'))
bpy.ops.render.render(write_still=True)
