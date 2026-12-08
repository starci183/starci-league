# Role icons modelled in Blender: gold medallion + one emblem each, rendered with transparent background.
import bpy, math, sys
from mathutils import Vector
out = sys.argv[sys.argv.index("--")+1]

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'BLENDER_EEVEE_NEXT'
    s.render.film_transparent = True
    s.render.resolution_x = s.render.resolution_y = 512
    s.view_settings.view_transform = 'Standard'
    w = bpy.data.worlds.new("w"); s.world = w; w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = (0.05, 0.06, 0.1, 1); w.node_tree.nodes["Background"].inputs[1].default_value = 0.6
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); s.collection.objects.link(cam); s.camera = cam
    cam.data.type = 'ORTHO'; cam.data.ortho_scale = 2.25; cam.location = (0, 0, 10)
    for loc, en, col in [((-3, 3, 6), 900, (1, .95, .85)), ((3, -2, 4), 300, (.7, .8, 1)), ((0, 4, 2), 400, (1, .9, .7))]:
        l = bpy.data.objects.new("l", bpy.data.lights.new("l", 'AREA')); l.data.energy = en; l.data.size = 3; l.data.color = col
        l.location = loc; l.rotation_euler = (Vector((0,0,0)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); s.collection.objects.link(l)

def mat(name, col, metal=1.0, rough=0.25, emit=None, strength=0):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*col, 1); b.inputs["Metallic"].default_value = metal; b.inputs["Roughness"].default_value = rough
    if emit: b.inputs["Emission Color"].default_value = (*emit, 1); b.inputs["Emission Strength"].default_value = strength
    return m
GOLD = lambda: mat("gold", (1.0, .72, .25), 1, .22)
STEEL = lambda: mat("steel", (.85, .88, .92), 1, .18)
WOOD = lambda: mat("wood", (.35, .18, .08), 0, .6)
NAVY = lambda: mat("navy", (.03, .06, .16), .2, .5)

def add(obj, m):
    obj.data.materials.append(m); 
    for p in obj.data.polygons: p.use_smooth = True
    return obj
def bevel(o, w=.02):
    md = o.modifiers.new("b", 'BEVEL'); md.width = w; md.segments = 3
def cube(loc, scale, m, rot=(0,0,0)):
    bpy.ops.mesh.primitive_cube_add(location=loc, rotation=rot); o = bpy.context.object; o.scale = scale; bevel(o); return add(o, m)
def cyl(loc, r, d, m, rot=(0,0,0), v=32):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=d, location=loc, rotation=rot, vertices=v); o = bpy.context.object; return add(o, m)
def sphere(loc, r, m):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=loc); return add(bpy.context.object, m)

def medallion():
    cyl((0,0,-.1), .98, .1, NAVY(), v=96)
    bpy.ops.mesh.primitive_torus_add(major_radius=1.0, minor_radius=.07, location=(0,0,0)); add(bpy.context.object, GOLD())
    g = GOLD()
    for k in range(4):
        a = k*math.pi/2; cube((1.0*math.cos(a), 1.0*math.sin(a), .05), (.08,.08,.08), g, (0,0,a+math.pi/4))

def blade(length, width, m, loc, ang, guard=True, gm=None):
    # a sword-like blade along local +Y, rotated by ang around Z
    import bmesh
    me = bpy.data.meshes.new("blade"); bm = bmesh.new()
    pts = [(-width, 0), (width, 0), (width*0.9, length*0.85), (0, length), (-width*0.9, length*0.85)]
    vs = [bm.verts.new((x, y, 0)) for x, y in pts]; f = bm.faces.new(vs)
    ext = bmesh.ops.extrude_face_region(bm, geom=[f]); 
    for v in [e for e in ext["geom"] if isinstance(e, bmesh.types.BMVert)]: v.co.z += .06
    bm.to_mesh(me); o = bpy.data.objects.new("blade", me); bpy.context.scene.collection.objects.link(o); add(o, m); bevel(o, .015)
    o.location = loc; o.rotation_euler = (0,0,ang)
    return o

def emblem(role):
    if role == "tank":
        import bmesh
        me = bpy.data.meshes.new("sh"); bm = bmesh.new()
        pts = [(-.55,.55),(.55,.55),(.55,0),(.3,-.45),(0,-.68),(-.3,-.45),(-.55,0)]
        f = bm.faces.new([bm.verts.new((x,y,0)) for x,y in pts]); ext = bmesh.ops.extrude_face_region(bm, geom=[f])
        for v in [e for e in ext["geom"] if isinstance(e, bmesh.types.BMVert)]: v.co.z += .12
        bm.to_mesh(me); o = bpy.data.objects.new("sh", me); bpy.context.scene.collection.objects.link(o); add(o, STEEL()); bevel(o, .05)
        sphere((0,.02,.16), .16, GOLD())
        bpy.ops.mesh.primitive_torus_add(major_radius=.62, minor_radius=.035, location=(0,0,.1)); t = bpy.context.object; t.scale=(0.95,1,1); bpy.context.object.hide_render=True
    elif role == "fighter":
        blade(1.0, .09, STEEL(), (.35,-.55,0), math.radians(35)); cube((.0,-.3,.08),(.22,.04,.04), GOLD(), (0,0,math.radians(35)))
        cyl((.45,-.7,.05), .045, .45, WOOD(), (math.radians(90),0,math.radians(125)))
        # axe: handle + head
        cyl((-.05,0,.05), .045, 1.5, WOOD(), (math.radians(90),0,math.radians(-35)))
        import bmesh
        me = bpy.data.meshes.new("axe"); bm = bmesh.new()
        pts=[(0,0),(.42,-.25),(.5,0),(.42,.25)]
        f = bm.faces.new([bm.verts.new((x,y,0)) for x,y in pts]); ext=bmesh.ops.extrude_face_region(bm, geom=[f])
        for v in [e for e in ext["geom"] if isinstance(e, bmesh.types.BMVert)]: v.co.z += .07
        bm.to_mesh(me); o=bpy.data.objects.new("axe",me); bpy.context.scene.collection.objects.link(o); add(o, STEEL()); bevel(o,.02)
        o.location=(-.42,.45,.06); o.rotation_euler=(0,0,math.radians(145))
    elif role == "assassin":
        blade(.95, .1, STEEL(), (.25,-.45,0), math.radians(25)); cube((.12,-.35,.08),(.2,.035,.04), GOLD(), (0,0,math.radians(25)))
        cyl((.33,-.62,.05), .045, .35, WOOD(), (math.radians(90),0,math.radians(115)))
        bpy.ops.mesh.primitive_torus_add(major_radius=.45, minor_radius=.03, location=(-.15,.1,.0)); add(bpy.context.object, mat("smoke",(.4,.1,.8),0,.5,(.6,.2,1),4)); bpy.context.object.scale=(1,.55,1)
    elif role == "mage":
        cyl((0,-.1,.05), .05, 1.4, WOOD(), (math.radians(90),0,math.radians(-30)))
        cube((.33,.5,.08),(.12,.12,.06), GOLD(), (0,0,math.radians(45)))
        sphere((.4,.62,.18), .22, mat("orb",(.2,.5,1),0,.05,(.3,.6,1),6))
    elif role == "marksman":
        bpy.ops.mesh.primitive_torus_add(major_radius=.7, minor_radius=.045, location=(.15,-.15,0), major_segments=64)
        o = bpy.context.object; add(o, WOOD()); o.rotation_euler=(0,0,math.radians(45))
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.object.mode_set(mode='OBJECT')
        # cut half of the ring away with a boolean box
        bpy.ops.mesh.primitive_cube_add(location=(-.55,.55,0)); c=bpy.context.object; c.scale=(.7,.7,.5); c.rotation_euler=(0,0,math.radians(45)); c.hide_render=True
        md=o.modifiers.new("cut",'BOOLEAN'); md.object=c; md.operation='DIFFERENCE'
        cyl((-.05,.05,.04), .012, 1.95, mat("string",(.9,.88,.8),0,.5), (math.radians(90),0,math.radians(-45)))
        cyl((.05,-.05,.07), .02, 1.3, WOOD(), (math.radians(90),0,math.radians(45)))
        blade(.18,.07, STEEL(), (.48,.48,.05), math.radians(-45))
    elif role == "support":
        import bmesh
        # chalice by spinning a profile
        prof=[(0,-.6),(.35,-.6),(.35,-.55),(.08,-.48),(.06,-.1),(.12,0),(.42,.1),(.5,.45),(.46,.48),(0,.2)]
        me=bpy.data.meshes.new("ch"); bm=bmesh.new(); vs=[bm.verts.new((x,y,0)) for x,y in prof]
        for a,b in zip(vs,vs[1:]): bm.edges.new((a,b))
        bmesh.ops.spin(bm, geom=bm.verts[:]+bm.edges[:], angle=math.radians(360), steps=48, axis=(0,1,0), cent=(0,0,0))
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); bm.to_mesh(me)
        o=bpy.data.objects.new("ch",me); bpy.context.scene.collection.objects.link(o); add(o, GOLD()); o.location=(0,-.05,0)
        sphere((0,.48,.0), .18, mat("glow",(1,.9,.5),0,.2,(1,.85,.4),8)); bpy.context.object.scale=(1.6,.5,.4)
for role in ["tank","fighter","assassin","mage","marksman","support"]:
    reset(); medallion(); emblem(role)
    bpy.context.scene.render.filepath = f"{out}/role-{role}.png"; bpy.ops.render.render(write_still=True)
