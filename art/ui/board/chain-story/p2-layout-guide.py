import bpy, math
from pathlib import Path
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
root=Path(r'D:/Repositories/starci-league/art/ui/board/chain-story')
def mat(name,color):
 m=bpy.data.materials.new(name); m.diffuse_color=(*color,1); return m
gold=mat('gold',(0.65,0.4,0.08)); dark=mat('slot',(0.015,0.025,0.055))
def box(x,y,w,h,z,material):
 bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z)); o=bpy.context.object; o.scale=(w,h,.05);o.data.materials.append(material)
for y in [2.4,-2.4]:
 for i in range(5):
  x=-6+i*2.65
  box(x,y,2.3,3.4,0,gold);box(x,y,2.13,3.23,.06,dark)
heroes=[('solenne',1,2.4),('brannoch',2,2.4),('sangrath',3,2.4),('velvette',1,-2.4),('aurelle',2,-2.4),('clasp',3,-2.4)]
for name,i,y in heroes:
 m=bpy.data.materials.new(name);m.use_nodes=True;n=m.node_tree.nodes;n.clear();t=n.new('ShaderNodeTexImage');t.image=bpy.data.images.load(str(root/('card-'+name+'.jpg')));e=n.new('ShaderNodeEmission');out=n.new('ShaderNodeOutputMaterial');m.node_tree.links.new(t.outputs['Color'],e.inputs['Color']);m.node_tree.links.new(e.outputs[0],out.inputs[0]);
 box(-6+i*2.65,y,2.08,3.15,.12,m)
# Flicked card solid shape.
box(-2.0,-1.35,.48,.7,.6,gold)
for x,y in [(7.4,-1.6),(7.4,1.0),( -0.7,4.3),(-3.35,-.4)]:
 bpy.ops.mesh.primitive_torus_add(major_radius=.43,minor_radius=.07,location=(x,y,.6));bpy.context.object.data.materials.append(gold)
bpy.ops.object.camera_add(location=(0,0,22));cam=bpy.context.object;cam.data.type='ORTHO';cam.data.ortho_scale=19; bpy.context.scene.camera=cam
bpy.ops.object.light_add(type='AREA',location=(0,0,10));bpy.context.object.data.energy=2000;bpy.context.object.data.shape='DISK';bpy.context.object.data.size=15
s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.samples=8;s.world.color=(.07,.07,.07);s.render.resolution_x=1536;s.render.resolution_y=1024;s.render.resolution_percentage=100;s.render.filepath=str(root/'p2-layout-guide.png');bpy.ops.wm.save_as_mainfile(filepath=str(root/'p2-layout-guide.blend'));bpy.ops.render.render(write_still=True)
