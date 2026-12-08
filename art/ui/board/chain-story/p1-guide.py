import bpy, os, math
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
root=r'D:\Repositories\starci-league\art\ui\board\chain-story'
def mat(n,c):
 m=bpy.data.materials.new(n); m.diffuse_color=(*c,1); return m
gold=mat('frame',(.65,.42,.1)); dark=mat('slot',(.015,.025,.05))
def cube(n,x,y,w,h,z,m):
 bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z)); o=bpy.context.object; o.name=n; o.scale=(w,h,.07); o.data.materials.append(m)
for row,y in [('enemy',2.25),('ours',-2.25)]:
 for i,x in enumerate([-5,-2.5,0,2.5,5]):
  cube('gold',x,y,2.2,3.3,0,gold); cube('slot',x,y,2.05,3.15,.1,dark)
  names=['','solenne','brannoch','sangrath',''] if row=='enemy' else ['','velvette','aurelle','clasp','']
  if names[i]:
   m=bpy.data.materials.new(names[i]); m.use_nodes=True; ns=m.node_tree.nodes; ns.clear(); out=ns.new('ShaderNodeOutputMaterial'); em=ns.new('ShaderNodeEmission'); tex=ns.new('ShaderNodeTexImage'); tex.image=bpy.data.images.load(os.path.join(root,'card-'+names[i]+'.jpg')); m.node_tree.links.new(tex.outputs['Color'],em.inputs['Color']); m.node_tree.links.new(em.outputs[0],out.inputs[0]);
   bpy.ops.mesh.primitive_plane_add(size=2,location=(x,y,.2)); p=bpy.context.object; p.scale=(1,1.52,1); p.data.materials.append(m)
bpy.ops.mesh.primitive_torus_add(major_radius=.45,minor_radius=.07,location=(0,4.18,.4)); bpy.context.object.data.materials.append(gold)
bpy.ops.mesh.primitive_torus_add(major_radius=.55,minor_radius=.07,location=(7,-2.3,.4)); bpy.context.object.data.materials.append(gold)
sc=bpy.context.scene; sc.render.engine='BLENDER_WORKBENCH'; sc.display.shading.light='STUDIO'; sc.display.shading.color_type='MATERIAL'; sc.world=bpy.data.worlds.new('World'); sc.world.color=(.015,.02,.04)
cam=bpy.data.objects.new('Camera',bpy.data.cameras.new('Camera')); sc.collection.objects.link(cam); cam.location=(.6,0,20); cam.data.type='ORTHO'; cam.data.ortho_scale=17; sc.camera=cam
sc.render.resolution_x=1536; sc.render.resolution_y=1024; sc.render.resolution_percentage=100; sc.render.image_settings.file_format='PNG'; sc.render.filepath=os.path.join(root,'p1-layout-guide.png'); bpy.ops.render.render(write_still=True)

