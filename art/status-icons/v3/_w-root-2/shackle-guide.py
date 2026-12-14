import bpy, math
from mathutils import Vector
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
mat=bpy.data.materials.new('steel clay'); mat.diffuse_color=(.38,.48,.46,1)
def ring(name,cx,rx,ry,tube,tilt=0):
    verts=[]; faces=[]; N=96; M=12
    for i in range(N):
        a=2*math.pi*i/N
        for j in range(M):
            b=2*math.pi*j/M
            x=(rx+tube*math.cos(b))*math.cos(a)
            y=(ry+tube*math.cos(b))*math.sin(a)
            z=tube*math.sin(b)
            yt=y*math.cos(tilt)-z*math.sin(tilt); zt=y*math.sin(tilt)+z*math.cos(tilt)
            x+=cx
            angle=math.radians(36)
            verts.append((x*math.cos(angle)-yt*math.sin(angle),x*math.sin(angle)+yt*math.cos(angle),zt))
    for i in range(N):
        for j in range(M):
            faces.append((i*M+j,((i+1)%N)*M+j,((i+1)%N)*M+(j+1)%M,i*M+(j+1)%M))
    mesh=bpy.data.meshes.new(name);mesh.from_pydata(verts,[],faces);mesh.update()
    ob=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(ob);ob.data.materials.append(mat)
    for p in mesh.polygons:p.use_smooth=True
ring('Cuff left',-2.15,.72,.85,.20,.22)
ring('Cuff right',2.15,.72,.85,.20,-.22)
for i in range(3): ring('Forged oval link '+str(i),-.8+i*.8,.52,.29,.085,math.radians(25 if i%2==0 else 110))
bpy.ops.object.camera_add(location=(0,-3.6,11)); cam=bpy.context.object;cam.rotation_euler=(Vector((0,0,0))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.type='ORTHO';cam.data.ortho_scale=7.6;bpy.context.scene.camera=cam
bpy.ops.object.light_add(type='AREA',location=(-3,-4,7));bpy.context.object.data.energy=1600;bpy.context.object.data.shape='DISK';bpy.context.object.data.size=5
scene=bpy.context.scene;scene.render.engine='CYCLES';scene.cycles.samples=24
scene.world.color=(.025,.025,.025);scene.render.resolution_x=1024;scene.render.resolution_y=1024;scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG';scene.render.filepath='D:/Repositories/starci-league/art/status-icons/v3/_w-root-2/shackle-guide.png'
bpy.ops.wm.save_as_mainfile(filepath='D:/Repositories/starci-league/art/status-icons/v3/_w-root-2/shackle-guide.blend');bpy.ops.render.render(write_still=True)
