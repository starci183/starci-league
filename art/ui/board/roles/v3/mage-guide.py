import bpy, math
from mathutils import Vector
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
def mat(n,c):
 m=bpy.data.materials.new(n); m.diffuse_color=(*c,1); return m
gold=mat('gold',(0.62,0.40,0.12)); blue=mat('orb',(0.35,0.64,0.83))
def ball(n,p,s,m):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=48,ring_count=24,location=p); o=bpy.context.object; o.name=n; o.scale=s; o.data.materials.append(m); bpy.ops.object.shade_smooth(); return o
def rod(n,pts,r,m):
 c=bpy.data.curves.new(n,'CURVE'); c.dimensions='3D'; c.bevel_depth=r; c.bevel_resolution=4; s=c.splines.new('BEZIER'); s.bezier_points.add(len(pts)-1)
 for b,p in zip(s.bezier_points,pts): b.co=p; b.handle_left_type='AUTO'; b.handle_right_type='AUTO'
 o=bpy.data.objects.new(n,c); bpy.context.collection.objects.link(o); o.data.materials.append(m)
ball('single crystal orb',(0,0,0.65),(1.05,1.05,1.05),blue)
rod('short staff',[(0,0,-1.7),(0,0,-0.8),(0,0,-0.4)],.16,gold)
ball('cradle base',(0,0,-0.45),(.43,.43,.20),gold)
for a in [0,math.pi/2,math.pi,3*math.pi/2]:
 pts=[]
 for radius,z in [(.24,-.46),(.65,-.24),(.98,.16),(1.02,.48)]: pts.append((radius*math.cos(a),radius*math.sin(a),z))
 rod('gold claw',pts,.09,gold)
bpy.ops.object.camera_add(location=(3,-8,2.5)); cam=bpy.context.object; cam.rotation_euler=(Vector((0,0,0))-cam.location).to_track_quat('-Z','Y').to_euler(); cam.data.type='ORTHO'; cam.data.ortho_scale=4.6; bpy.context.scene.camera=cam
bpy.ops.object.light_add(type='AREA',location=(-3,-4,6)); bpy.context.object.data.energy=900; bpy.context.object.data.shape='DISK'; bpy.context.object.data.size=5
sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.samples=24; sc.world.color=(.12,.12,.12); sc.render.resolution_x=1024; sc.render.resolution_y=1024; sc.render.resolution_percentage=100; sc.render.filepath='D:/Repositories/starci-league/art/ui/board/roles/v3/g-mage.png'; bpy.ops.wm.save_as_mainfile(filepath='D:/Repositories/starci-league/art/ui/board/roles/v3/mage-guide.blend'); bpy.ops.render.render(write_still=True)
