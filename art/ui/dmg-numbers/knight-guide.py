import bpy, math
from mathutils import Vector
from pathlib import Path

bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
def mat(name, color):
    m=bpy.data.materials.new(name); m.diffuse_color=(*color,1); return m
clay=mat('portrait clay',(0.48,0.52,0.58))
armor=mat('armor clay',(0.25,0.30,0.38))
frame=mat('card frame',(0.55,0.43,0.20))
def ell(name,loc,scale,material):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=16,location=loc)
    ob=bpy.context.object; ob.name=name; ob.scale=scale; ob.data.materials.append(material)
    for p in ob.data.polygons:p.use_smooth=True
def box(name,loc,scale,material):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc)
    ob=bpy.context.object; ob.name=name; ob.scale=scale; ob.data.materials.append(material)
    mod=ob.modifiers.new('soft edges','BEVEL'); mod.width=.07; mod.segments=3
for x in [-6,-2,2,6]:
    box('card',(x,.4,0),(2.65,.16,3.75),armor)
    for dx in [-1.34,1.34]:box('frame',(x+dx,.2,0),(.07,.12,3.86),frame)
    for z in [-1.91,1.91]:box('frame',(x,.2,z),(2.75,.12,.07),frame)
    ell('head',(x,-.10,.58),(.59,.46,.82),clay)
    ell('jaw',(x,-.14,.15),(.46,.40,.43),clay)
    ell('nose',(x,-.57,.54),(.12,.19,.25),clay)
    for dx in [-.23,.23]:
        ell('brow',(x+dx,-.49,.82),(.22,.075,.07),armor)
        ell('eye',(x+dx,-.50,.71),(.10,.045,.055),armor)
    ell('neck',(x,0,-.47),(.30,.29,.43),clay)
    ell('breastplate',(x,.02,-1.22),(.74,.40,.62),armor)
    for dx in [-.85,.85]:ell('pauldron',(x+dx,.02,-.89),(.48,.46,.34),armor)
    ell('hair cap',(x,.04,1.12),(.61,.47,.37),armor)
scene=bpy.context.scene
scene.render.engine='CYCLES'; scene.cycles.samples=16
scene.world.color=(.08,.08,.08)
bpy.ops.object.camera_add(location=(0,-23,3.0))
cam=bpy.context.object; cam.rotation_euler=(Vector((0,0,.5))-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.type='ORTHO'; cam.data.ortho_scale=17.6; scene.camera=cam
bpy.ops.object.light_add(type='AREA',location=(-3,-7,8)); bpy.context.object.data.energy=1800; bpy.context.object.data.shape='DISK'; bpy.context.object.data.size=9
scene.render.resolution_x=1920; scene.render.resolution_y=1080; scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'
scene.render.filepath=str(Path(__file__).parent/'knight-guide.png')
bpy.ops.wm.save_as_mainfile(filepath=str(Path(__file__).parent/'knight-guide.blend'))
bpy.ops.render.render(write_still=True)
