# Run in Blender 4.5. Project the painted open wing onto a jointed sail,
# bake 64 poses in a single orthographic pass. Units are atlas pixels.
import bpy, math
from mathutils import Vector as V, Matrix as M
from pathlib import Path
D=Path(__file__).resolve().parents[2]/'art/sangrath/vfx/_work'
out=D/'flight3'
out.mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene
s.render.engine='CYCLES'
s.cycles.samples=5
s.cycles.use_denoising=False
s.cycles.max_bounces=0
s.render.resolution_x=s.render.resolution_y=4096
s.render.resolution_percentage=100
s.render.film_transparent=True
s.view_settings.view_transform='Standard'
s.render.image_settings.color_mode='RGBA'
s.render.dither_intensity=0
mat=bpy.data.materials.new('Sangrath • painted leather and membrane')
mat.use_nodes=True
n=mat.node_tree.nodes
n.clear()
link=mat.node_tree.links.new
im=n.new('ShaderNodeTexImage')
im.image=bpy.data.images.load(str(out/'wing.png'))
im.image.pack()
im.interpolation='Linear'
em=n.new('ShaderNodeEmission')
link(im.outputs[0],em.inputs[0])
m=n.new('ShaderNodeMixShader')
link(im.outputs[1],m.inputs[0])
link(n.new('ShaderNodeBsdfTransparent').outputs[0],m.inputs[1])
link(em.outputs[0],m.inputs[2])
link(m.outputs[0],n.new('ShaderNodeOutputMaterial').inputs[0])
def smooth(t):
    t=min(1,max(0,t))
    return t*t*(3-2*t)
def stroke(t):
    # Staggered opening, loaded downstroke, recovery and fold.
    return smooth(t/.39)-1.46*smooth((t-.40)/.32)+.59*smooth((t-.72)/.24)
def rot(a,axis):
    return M.Rotation(math.radians(a),3,axis)
def pose(t):
    a=stroke(t+.048)
    b=stroke(t)
    c=stroke(t-.050)
    tuck=(1-smooth((t-.015)/.345))+.88*smooth((t-.74)/.255)
    drag=math.sin(math.pi*smooth((t-.4)/.36))
    # 3D rotations around root, elbow and wrist, with hand yaw
    # supplying the foreshortening on the folded wing.
    arm=rot(-3+15*tuck-21*(1-a-tuck),'Z')@rot(-18*tuck,'Y')
    fore=rot(20*tuck-22*(1-b-tuck),'Z')@rot(19*tuck,'Y')
    hand=rot(-12*tuck-7*(1-c-tuck)+10*drag,'Z')@rot(-55*tuck-15*drag,'Y')@rot(-9*tuck+14*drag,'X')
    E=V((52,17,0))
    W=V((116,73,0))
    elbow=arm@E
    wrist=elbow+fore@(W-E)
    def skin(x,y):
        # Curved membrane between the finger rays. The tips lag the wrist.
        sail=smooth((x-62)/55)*smooth((54-y)/45)
        angle=math.atan2(y-W.y,x-W.x)
        z=sail*(9+6*drag)*math.sin(4*angle)**2
        p=V((x,y,z))
        u=smooth((x-31)/39)
        v=smooth((x-65+(55-y)*.28)/63)
        mid=(arm@p).lerp(elbow+fore@(p-E),u)
        tip=wrist+hand@(p-W)
        tip.y+=sail*12*(b-c)
        return mid.lerp(tip,v)
    return skin
# A shared UV parameterization keeps every painted ridge on its bone.
verts=[];faces=[];uv=[]
for i in range(64):
    skin=pose(i/63)
    base=V((32+256*(i%8),1930-256*(i//8),0))
    start=len(verts)
    for row in range(49):
        y=104-row*4
        for col in range(57):
            x=col*4-16
            p=base+skin(x,y)*.94
            verts.append(p)
            # Project the single painted wing in its Blender guide coordinates.
            uv.append(((181+x/.20)/1254,1-(668-y/.20)/1254))
            if row and col:
                k=len(verts)-1
                faces.append((k-58,k-57,k,k-1))
me=bpy.data.meshes.new('Wing motion')
me.from_pydata(verts,[],faces)
me.update()
layer=me.uv_layers.new()
for l in me.loops:layer.data[l.index].uv=uv[l.vertex_index]
obj=bpy.data.objects.new('Registered single stroke',me)
bpy.context.collection.objects.link(obj)
obj.data.materials.append(mat)
bpy.ops.object.camera_add(location=(1024,1024,600))
s.camera=bpy.context.object
s.camera.data.type='ORTHO'
s.camera.data.ortho_scale=2048
s.camera.data.clip_end=1200
s.render.filepath=str(out/'sail.png')
bpy.ops.wm.save_as_mainfile(filepath=str(out/'sail.blend'))
bpy.ops.render.render(write_still=True)
