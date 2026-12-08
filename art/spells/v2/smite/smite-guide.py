import bpy, math, random
from mathutils import Vector
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
random.seed(7)
def rock(loc, scale):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1, location=loc)
    ob=bpy.context.object
    ob.scale=scale
    ob.rotation_euler=[random.uniform(-.3,.3) for _ in range(3)]
    return ob
# Broad, hulking boulder creature, caught as its upper stones separate.
for p,s in [((0,0,2.6),(1.05,.6,.9)),((0,0,1.7),(.7,.5,.5)),
             ((-.55,0,.8),(.4,.45,.8)),((.55,0,.8),(.4,.45,.8)),
             ((-.6,-.2,.2),(.5,.6,.25)),((.6,-.2,.2),(.5,.6,.25)),
             ((-1.2,0,2.8),(.6,.55,.55)),((1.25,0,2.8),(.6,.55,.55)),
             ((-1.6,0,2.1),(.4,.45,.6)),((1.65,0,2.1),(.4,.45,.6)),
             ((-1.7,-.1,1.5),(.5,.5,.4)),((1.75,-.1,1.5),(.5,.5,.4)),
             ((.15,0,3.8),(.5,.45,.5))]: rock(p,s)
for p,s in [((-.65,0,3.65),(.3,.3,.4)),((.85,0,3.6),(.3,.3,.4)),((1.35,0,3.9),(.2,.2,.25))]:rock(p,s)
bpy.ops.mesh.primitive_plane_add(size=200)
bpy.context.object.location.z=-.1
bpy.ops.object.camera_add(location=(6,-13,6))
cam=bpy.context.object
cam.rotation_euler=(Vector((0,0,2.5))-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.type='ORTHO';cam.data.ortho_scale=8.4
bpy.context.scene.camera=cam
bpy.ops.object.light_add(type='AREA',location=(0,-2,7))
bpy.context.object.data.energy=1400;bpy.context.object.data.shape='DISK';bpy.context.object.data.size=5
scene=bpy.context.scene
scene.render.engine='CYCLES';scene.cycles.samples=16
scene.world.color=(.15,.15,.15)
scene.render.resolution_x=1024;scene.render.resolution_y=1024;scene.render.resolution_percentage=100
scene.render.filepath='D:/Repositories/starci-league/art/spells/v2/smite/smite-guide.png'
bpy.ops.wm.save_as_mainfile(filepath='D:/Repositories/starci-league/art/spells/v2/smite/smite-guide.blend')
bpy.ops.render.render(write_still=True)
