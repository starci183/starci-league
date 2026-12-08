import bpy, math, sys
from pathlib import Path
from mathutils import Vector
root=Path(r'D:/Repositories/starci-league')
bpy.ops.wm.read_factory_settings(use_empty=True)
ns={'__file__':str(root/'art/props/game_card/build_card.py')}
exec((root/'art/props/game_card/build_card.py').read_text().rsplit('\nmain()',1)[0],ns)
for y in [2,-1.8]:
 for i,x in enumerate([-5.5,-3.2,-.9,1.4,3.7]):
  obs=ns['build']()
  for o in obs:
   o.location=Vector((x,y,0)); o.scale=(1.7,1.7,1.7)
# flying captured card
for o in ns['build']():
 o.location=(3.1,-4.3,1); o.scale=(1.1,1.1,1.1); o.rotation_euler.z=-.3
# exact round chain medallions, order bottom to top
for y in [-3,-1,1,3]:
 bpy.ops.mesh.primitive_torus_add(major_radius=.55,minor_radius=.09,location=(6,y,.3))
 for yy in [y+.7,y+1]:
  if y<3:
   bpy.ops.mesh.primitive_torus_add(major_radius=.18,minor_radius=.045,location=(6,yy,.3)); bpy.context.object.scale.y=1.5
# locked axe shape striking rightwards from Brannoch into Sangrath
p={}
exec((root/'scripts/art/prop_render.py').read_text().rsplit('\nmain()',1)[0],p)
p['place'](p['build_brannoch_axe']('axe'),Vector((-.9,2,2)),[0,0,-70],.037)
# Clasp mechanical claw at bottom edge: palm, wrist, segmented fingers
for pos,scale in [((3.7,-5.5,1),(.4,.6,.2)),((3.7,-4.9,1),(.48,.4,.25))]:
 bpy.ops.mesh.primitive_cube_add(size=1,location=pos); bpy.context.object.scale=scale
for dx in [-.34,-.12,.12,.34]:
 for j in range(3):
  bpy.ops.mesh.primitive_uv_sphere_add(segments=12,ring_count=8,radius=1,location=(3.7+dx,-4.65+j*.18,1+j*.08)); bpy.context.object.scale=(.09,.16,.09)
sc=bpy.context.scene
sc.render.engine='BLENDER_EEVEE_NEXT'; sc.render.resolution_x=1536; sc.render.resolution_y=1024; sc.render.resolution_percentage=100
sc.world=bpy.data.worlds.new('World'); sc.world.color=(.1,.1,.1)
bpy.ops.object.camera_add(location=(0,0,30)); sc.camera=bpy.context.object; sc.camera.data.type='ORTHO'; sc.camera.data.ortho_scale=16.5
bpy.ops.object.light_add(type='AREA',location=(0,0,12)); bpy.context.object.data.energy=2200; bpy.context.object.data.shape='DISK'; bpy.context.object.data.size=12
sc.render.filepath=str(Path.cwd()/'p5-guide.png'); bpy.ops.render.render(write_still=True)
