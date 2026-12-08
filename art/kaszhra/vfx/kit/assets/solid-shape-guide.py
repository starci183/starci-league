import bpy, math
from mathutils import Vector
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
def mat(name, rgb):
    m=bpy.data.materials.new(name); m.diffuse_color=(*rgb,1); return m
leaf=mat('clay leaf',(0.48,0.58,0.25)); ivory=mat('clay serrations',(0.8,0.8,0.64)); brown=mat('joint',(0.32,0.23,0.12))
def blade(x,y,w,h):
    n=40; verts=[]
    for i in range(n+1):
        t=i/n; cx=x+w*t; cy=y-h*math.sin(math.pi*t)
        thick=h*0.50*math.sin(math.pi*t)**0.7
        verts.extend([(cx,cy-thick,0),(cx,cy+thick,0.08)])
    faces=[(2*i,2*i+1,2*i+3,2*i+2) for i in range(n)]
    mesh=bpy.data.meshes.new('curved leaf claw'); mesh.from_pydata(verts,[],faces); mesh.update()
    obj=bpy.data.objects.new('whole claw',mesh); bpy.context.collection.objects.link(obj); obj.data.materials.append(leaf)
    sol=obj.modifiers.new('thickness','SOLIDIFY'); sol.thickness=7
    for j in range(8):
        t=(j+1)/10; cx=x+w*t; cy=y-h*math.sin(math.pi*t)+h*.50*math.sin(math.pi*t)**.7
        v=[(cx-10,cy,2),(cx+13,cy-1,2),(cx+20,cy+22*math.sin(math.pi*t),2)]
        me=bpy.data.meshes.new('tooth'); me.from_pydata(v,[],[(0,1,2)]); me.update(); ob=bpy.data.objects.new('inner serration',me); bpy.context.collection.objects.link(ob); ob.data.materials.append(ivory)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24,ring_count=12,radius=w*.045,location=(x,y,3)); bpy.context.object.data.materials.append(brown)
blade(120,860,360,96)
blade(720,855,170,63)
bpy.ops.object.camera_add(location=(768,512,2000))
cam=bpy.context.object; cam.rotation_euler=(0,0,0); cam.data.clip_end=5000; cam.data.type='ORTHO'; cam.data.ortho_scale=1536; bpy.context.scene.camera=cam
scene=bpy.context.scene; scene.render.engine='BLENDER_WORKBENCH'; scene.display.shading.light='STUDIO'; scene.display.shading.color_type='MATERIAL'; scene.display.shading.background_type='WORLD'; scene.world.color=(.12,.12,.12)
scene.render.resolution_x=1536; scene.render.resolution_y=1024; scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'; scene.render.filepath='D:/Repositories/starci-league/art/kaszhra/vfx/kit/assets/solid-shape-guide.png'
bpy.ops.render.render(write_still=True)

