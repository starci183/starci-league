import bpy, math
from mathutils import Vector
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
def bar(a,b,r=.065):
    d=Vector(b)-Vector(a)
    bpy.ops.mesh.primitive_cylinder_add(vertices=16,radius=r,depth=d.length,location=(Vector(a)+Vector(b))/2)
    bpy.context.object.rotation_euler=d.to_track_quat('Z','Y').to_euler()
def box(loc,scale):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc); bpy.context.object.scale=scale
    bevel=bpy.context.object.modifiers.new('soft edges','BEVEL'); bevel.width=.05; bevel.segments=3
box((0,0,-.9),(1.3,.8,.18)); box((0,0,.9),(1.5,.9,.18))
for x in [-.55,.55]:
    for y in [-.3,.3]: bar((x,y,-.9),(x,y,.9))
pts=[(-.48,0,1),(-.48,0,1.5),(0,0,1.8),(.48,0,1.5),(.48,0,1)]
for a,b in zip(pts,pts[1:]): bar(a,b,.055)
# Door hinged on right, swung outward: front plane is negative Y.
hinge=Vector((.55,-.3,0)); direction=Vector((.7,-.7,0))
for z in [-.8,.8]: bar(hinge+Vector((0,0,z)),hinge+direction+Vector((0,0,z)),.04)
bar(hinge+direction+Vector((0,0,-.8)),hinge+direction+Vector((0,0,.8)),.04)
bpy.ops.object.camera_add(location=(3,-7,3)); cam=bpy.context.object
cam.rotation_euler=(Vector((.15,0,.35))-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.type='ORTHO'; cam.data.ortho_scale=4.5; bpy.context.scene.camera=cam
bpy.ops.object.light_add(type='AREA',location=(-3,-4,6)); bpy.context.object.data.energy=500; bpy.context.object.data.shape='DISK'; bpy.context.object.data.size=5
scene=bpy.context.scene; scene.render.engine='CYCLES'; scene.cycles.samples=24
scene.world.color=(.12,.12,.12); scene.render.resolution_x=512; scene.render.resolution_y=512; scene.render.resolution_percentage=100
scene.render.filepath='D:/Repositories/starci-league/art/mordrek/vfx/mockup/r3-shape-guide.png'
bpy.ops.wm.save_as_mainfile(filepath='D:/Repositories/starci-league/art/mordrek/vfx/mockup/r3-shape-guide.blend')
bpy.ops.render.render(write_still=True)
