import bpy
from pathlib import Path
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
p=Path(r'D:/Repositories/starci-league/art/ui/board/chain-story')
for i,name in enumerate(['aurelle','velvette','clasp','brannoch','solenne','sangrath']):
 m=bpy.data.materials.new(name);m.use_nodes=True;n=m.node_tree.nodes;n.clear();t=n.new('ShaderNodeTexImage');t.image=bpy.data.images.load(str(p/('card-'+name+'.jpg')));e=n.new('ShaderNodeEmission');o=n.new('ShaderNodeOutputMaterial');m.node_tree.links.new(t.outputs['Color'],e.inputs['Color']);m.node_tree.links.new(e.outputs[0],o.inputs[0]);bpy.ops.mesh.primitive_plane_add(size=2,location=((i%3-1)*2,(.5-i//3)*2,0));bpy.context.object.data.materials.append(m)
bpy.ops.object.camera_add(location=(0,0,10));c=bpy.context.object;c.data.type='ORTHO';c.data.ortho_scale=6;s=bpy.context.scene;s.camera=c;s.render.engine='CYCLES';s.cycles.samples=1;s.render.resolution_x=1536;s.render.resolution_y=1024;s.render.resolution_percentage=100;s.render.filepath=str(p/'p2-hero-references.png');bpy.ops.render.render(write_still=True)
