import bpy, math, os
from mathutils import Vector
root=os.path.dirname(os.path.abspath(__file__))
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
def mat(name,color):
 m=bpy.data.materials.new(name); m.diffuse_color=(*color,1); m.use_nodes=True
 bs=m.node_tree.nodes.get('Principled BSDF'); bs.inputs['Base Color'].default_value=(*color,1); bs.inputs['Emission Color'].default_value=(*color,1); bs.inputs['Emission Strength'].default_value=.8
 return m
gold=mat('gold',(.7,.4,.08)); dark=mat('navy',(.009,.018,.045)); red=mat('crimson',(.8,.02,.05)); blue=mat('azure',(.01,.3,1))
def box(x,y,w,h,z,m):
 bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z)); o=bpy.context.object; o.scale=(w,h,.04); o.data.materials.append(m); return o
def ring(x,y,r,z,m):
 bpy.ops.mesh.primitive_torus_add(major_radius=r,minor_radius=.045,location=(x,y,z)); bpy.context.object.data.materials.append(m)
def path(points,m,width=.045):
 c=bpy.data.curves.new('path','CURVE'); c.dimensions='3D'; c.bevel_depth=width; c.bevel_resolution=3
 p=c.splines.new('BEZIER'); p.bezier_points.add(len(points)-1)
 for a,b in zip(p.bezier_points,points): a.co=b; a.handle_left_type='AUTO'; a.handle_right_type='AUTO'
 o=bpy.data.objects.new('path',c); bpy.context.collection.objects.link(o); o.data.materials.append(m)
box(0,0,15,10,-.1,dark)
names=[None,'solenne','brannoch','sangrath',None,None,'velvette','aurelle','clasp',None]
for row,y in enumerate([2.55,-2.55]):
 for i,x in enumerate([-5.7,-3.3,-.9,1.5,3.9]):
  name=names[row*5+i]; box(x,y,2.15,3.05,0,gold); box(x,y,2,2.9,.04,dark)
  if name:
   m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree.nodes; bs=n.get('Principled BSDF'); tex=n.new('ShaderNodeTexImage'); tex.image=bpy.data.images.load(os.path.join(root,'card-'+name+'.jpg')); m.node_tree.links.new(tex.outputs['Color'],bs.inputs['Base Color']); m.node_tree.links.new(tex.outputs['Color'],bs.inputs['Emission Color']); bs.inputs['Emission Strength'].default_value=1
   bpy.ops.mesh.primitive_plane_add(size=2,location=(x,y,.09)); o=bpy.context.object; o.scale=(.97,1.42,1); o.data.materials.append(m)
for x,y,num,m in [(-.9,4.25,'1',red),(-3.3,-.75,'2',blue),(-3.3,4.25,'3',red),(6, -2.8,'1',red),(6,0,'2',blue),(6,2.8,'3',red)]:
 ring(x,y,.42,.2,m)
 bpy.ops.object.text_add(location=(x-.16,y-.23,.25)); o=bpy.context.object; o.data.body=num; o.data.size=.6; o.data.materials.append(gold)
path([(-.9,2.2,.3),(-.7,.3,.3),(.5,.5,.3),(1.5,2,.3)],red,.1)
path([(-3.3,-2,.3),(-2,-.4,.3),(-.7,.2,.3),(0,.7,.3)],blue,.1)
path([(-3.3,2,.4),(-3.3,.1,.4),(-3.3,-1.5,.4)],gold,.12)
ring(-3.3,.3,.65,.35,gold)
for y in [-2,-1.6,-1.2,-.8,.8,1.2,1.6,2]: ring(6,y,.18,.1,gold)
bpy.ops.object.camera_add(location=(0,0,20)); cam=bpy.context.object; cam.data.type='ORTHO'; cam.data.ortho_scale=15.5; bpy.context.scene.camera=cam
s=bpy.context.scene; s.render.engine='BLENDER_EEVEE_NEXT'; s.render.resolution_x=1536; s.render.resolution_y=1024; s.render.resolution_percentage=100; s.world.color=(.1,.1,.1); s.render.filepath=os.path.join(root,'p3-guide.png'); bpy.ops.wm.save_as_mainfile(filepath=os.path.join(root,'p3-guide.blend')); bpy.ops.render.render(write_still=True)
