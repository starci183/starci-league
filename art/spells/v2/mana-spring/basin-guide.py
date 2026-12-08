import bpy, math
from mathutils import Vector
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
def mat(name,color):
 m=bpy.data.materials.new(name); m.diffuse_color=(*color,1); return m
stone=mat('stone',(.24,.29,.35)); water=mat('water',(.05,.5,.9))
bpy.ops.mesh.primitive_cylinder_add(vertices=96,radius=1.5,depth=.5,location=(0,0,.25))
bpy.context.object.data.materials.append(stone)
bpy.ops.mesh.primitive_torus_add(major_segments=96,minor_segments=24,location=(0,0,.52),major_radius=1.4,minor_radius=.16)
bpy.context.object.data.materials.append(stone)
bpy.ops.mesh.primitive_cylinder_add(vertices=96,radius=1.26,depth=.02,location=(0,0,.53))
bpy.context.object.data.materials.append(water)
bpy.ops.object.camera_add(location=(4,-7,5))
cam=bpy.context.object; cam.rotation_euler=(Vector((0,0,1.1))-cam.location).to_track_quat('-Z','Y').to_euler(); cam.data.type='ORTHO'; cam.data.ortho_scale=6.4
scene=bpy.context.scene; scene.camera=cam
bpy.ops.object.light_add(type='AREA',location=(1,-3,6)); bpy.context.object.data.energy=1100; bpy.context.object.data.shape='DISK'; bpy.context.object.data.size=5
scene.world.color=(.09,.09,.09)
scene.render.engine='CYCLES'; scene.cycles.samples=16
scene.render.resolution_x=1024; scene.render.resolution_y=1024; scene.render.resolution_percentage=100
scene.render.filepath='D:/Repositories/starci-league/art/spells/v2/mana-spring/basin-guide.png'
bpy.ops.render.render(write_still=True)
