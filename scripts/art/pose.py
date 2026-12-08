"""Pose guide (docs/SKILL-ICONS.md rule 28): everything with 3D form (hands, a whole body, weapons) is blocked out here in
Blender by numbers, rendered as a clean clay guide, and only then painted over by Codex (owner, 2026-12-02: "thầy bảo trò
vẽ phác tay ở local để đưa codex vẽ"). Hands and poses painted from photos and text alone kept coming out deformed.

Parts (all optional, any number):
- hands: adult female mannequin hand (cm, built as a right hand and mirrored for a left): rounded palm, four fingers with
  three phalanges, a thumb with metacarpal plus two phalanges and a thenar mass, a sphere at every joint, nails, wrist and
  a tapered forearm. Every joint angle comes from the pose file.
- kunai: Ravessa's kunai built from the measured proportions of art/style-test/heroes/ravessa/common/kunai.png (ring
  pommel, wrapped green grip, silver collar, faceted four-sided leaf blade, all on ONE straight axis), placed by its ring
  centre and tip in pixels, or held by a hand ("holds_kunai" on a hand entry).
- bodies: adult female mannequin (168 cm: pelvis, waist, ribcage, breasts, neck, head with nose and jaw, clavicles,
  arms, legs, feet), every bone set by angles; its hands are full mannequin hands.

Camera: orthographic, looking down -Z, so the image is the XY plane: 1 cm = `cm_px` pixels, pixel (u, v) = world
((u - W/2) / cm_px, (W/2 - v) / cm_px); +Z comes toward the viewer. Flat painted objects the hand holds (cards, a lotus)
are RGBA layers given as `occluders` at a depth z: they render as holdouts, so where an object is in front of a finger the
finger is cut away, and the guide composite (base image + this render) layers hand and object correctly.

Angles. Hand frame at rot = [0, 0, 0]: fingers point up the image (+Y), the back of the hand faces the viewer (+Z); for a
right hand the thumb is then on the image left; `rot` is an XYZ Euler in degrees applied to that frame. Finger curl is
flexion toward the palm, spread is toward the thumb. Body bones use image-plane angles: a direction [az, tilt] points at
az degrees counter-clockwise from image right (y up) and tilts `tilt` degrees toward the viewer; a torso part (pelvis,
chest, head) takes {"up": [az, tilt], "yaw": deg}: yaw 0 faces the viewer, -90 faces image left, +90 image right.

Pose file (JSON):
{
  "size": 1024, "cm_px": 30, "samples": 48, "steel": false,   # steel: metallic kunai lit by reflection-only soft boxes
  "occluders": [{"image": "deck.png", "z": 0.0, "slope": [0, 0], "pivot_px": [u, v]}],   # paths relative to the pose
                                                            # file; slope = dz per cm right / up, z holds at pivot_px
  "hands": [{
    "side": "left" | "right", "wrist_px": [u, v], "wrist_z": 0, "rot": [rx, ry, rz], "scale": 1.0,
    "aim": {"fingers": [x, y, z], "palm": [x, y, z]},      # optional instead of rot: world directions (y up, z to viewer)
    "fingers": {"index": {"spread": 4, "curl": [mcp, pip, dip], "twist": 0}, "middle": ..., "ring": ..., "pinky": ...},
    "thumb": {"abd": 40, "palmar": 35, "roll": -60, "curl": [mcp, ip]},
    "forearm": {"flex": 0, "dev": 0, "length": 26},       # wrist angles: forearm direction relative to the hand; false = none
    "holds_kunai": {"flip": false, "slide": 0, "length": 21.7, "roll": 0}   # optional: a kunai through the fist
  }],
  "kunai": [{"ring_px": [u, v], "tip_px": [u, v], "ring_z": 0, "dz": 0, "roll": 0}],   # dz: tip depth minus ring depth, cm
  "bodies": [{
    "root_px": [u, v], "root_z": 0,                         # hip centre
    "pelvis": {"up": [az, tilt], "yaw": 0}, "chest": {...}, "head": {...}, "neck": [az, tilt],
    "arms": {"left": {"upper": [az, tilt], "fore": [az, tilt], "hand": {<hand entry without wrist_px>}}, "right": ...},
    "legs": {"left": {"thigh": [az, tilt], "shin": [az, tilt], "foot": [az, tilt]}, "right": ...}
  }]
}

Any part (hand, kunai, body) may carry "holdout": true: it then hides what is behind it but renders transparent, which
gives lock masks after painting (e.g. the kunai with the fist as holdout = exactly the kunai pixels the fist leaves visible).

Usage: "C:/Program Files/Blender Foundation/Blender 4.5/blender.exe" --background --python scripts/art/pose.py --
       <pose.json> <out.png> [--color] [--no-render]
Writes <out.png> (clay) and, with --color, <out>-color.png (one colour per finger and per limb, so the painter cannot
merge two fingers or two limbs), plus <out>-joints.json with every joint's pixel position and depth for checks.

Optional shape-only extensions (legacy files and the female defaults are unchanged):
- body_type: "male" on a body/hand: 178 cm adult proportions, 40 cm shoulder span, narrower pelvis, larger hands.
  body_type: "bear" adds a heavy 240 cm bear with round ears, short muzzle and five-digit paws.
  shields: [{name,centre,rot,height:180,width:height/1.8,held_by:{body,side}}] builds Borvik's shield, the one fixed
  design of art/borvik/shield.md (art/props/borvik_shield): a faceted ice slab with an irregular tapered outline, two
  bronze bars in an X with claw-forked ends and riveted knuckles, a compass medallion right of centre (local +X), a
  handle on the back. centre = middle of the slab, local +Y = long axis, +Z = decorated face; rot = XYZ Euler, degrees.
  held_by places the body's paw on the shield's rear grip using fixed-length arm IK.
  A bear arm may set bracer:true: brass bracer on the forearm, leather straps above it and on the upper arm (card).
- domes: [{centre,radius:200,segments:14,half:"back"|null,edge_radius:1.5}]: faceted ice dome drawn as facet edges.
  Bodies accept root in world cm; arms can use wrist + elbow_pole for fixed-length two-bone IK instead of angles.
  Male torso uses bevelled V-shaped chest/abdomen/pelvis blocks. Legs also accept ankle + knee_pole IK;
  planted:true adds flat soles (foot must point horizontally), without adding a ground plane.
- longbows: [{name, grip:[x,y,z], up, shot, length:170, draw:46, rest_height:5, rest_side:0}]. Draw is extra nock
  displacement behind the braced string, in cm. Reflected limbs keep their arc length; the tip/nock/tip POLY
  string keeps its length as the limbs bend. A zero draw produces one straight tip-to-tip string.
- arrows: [{tail:[x,y,z], tip:[x,y,z]}], or tail_px/tip_px with tail_z/tip_z, or {bow:name,length:78}.
  All use the same shaft, leaf head, three vanes, forked nock and optional vine (vine:false removes it).
  style:"sylvaren" (or the list sylvaren_arrows, same placement keys) builds Sylvaren's fixed arrow instead
  (art/sylvaren/arrow.md, art/props/sylvaren_arrow): living-wood shaft, twisting vine, three leaf fletchings, steel leaf
  head; roll turns the fletching about the shaft.
  buried_fraction omits the buried end from rendering while retaining its full axis in the geometry export.
- trajectories: [{points:[start, midpoint, end], radius:.25, dotted:false, arrow:{t:.8,length:78}}].
  A quadratic passes through all three 3D points; the arrow TIP lies at t and its shaft follows the analytic tangent.
- tiles: [{centre:[x,y,z], size:65, thickness:2, normal:[0,1,0], right:[1,0,0]}]: square world-space boards.
- impacts: [{centre:[x,y,z],radius:8,tube_radius:.3,disc:false}]: small horizontal impact rings or earth discs.
- lines: [{points:[[x,y,z],...],radius:.3,group:"attack"}]; sprouts: [{root,height}]; cloaks: [{vertices,faces}].
- trunks: [{name,centre,height,radius,lean:[x,y,z]}]: irregular closed living-wood sections, with longitudinal
  shape ridges, no material or ground. vines: [{name,points,radius,tip_radius}]: tapered paths with capped ends.
  Vines may set conform_to:<body name>, axis_start, axis_end to keep their tube outside evaluated body geometry;
  taper_power (default 8) keeps the binding thick until its tip. Clearance is exported for inspection.
- A body may use extent:"waist_up" (no pelvis or legs) and group:"enemy" for diagnostic silhouette colour.
- camera: {type:"PERSP",fov:40,position:[x,y,z],look_at:[x,y,z]} (type ORTHO and ortho_scale also supported).
  With this option pixel placement uses camera-plane depth in cm; world placement is preferred for depth scenes.
  Projection exports use the actual camera. Without camera, original XY/+Z pixel semantics remain unchanged.
- Generic soldier gear (shape only, no design): swords: [{name, grip:[x,y,z] | held_by:{body,side}, dir:[x,y,z],
  length:80, flat:[x,y,z]}]: a plain arming sword (pommel, 15 cm grip, straight crossguard, flat tapered blade along dir;
  flat = the blade's flat-face normal hint). held_by puts the grip centre in the fist (wrist + 8 cm along the forearm).
  spears: same keys plus length:200 shaft through the grip (grip_at:0.35 of the shaft from its butt) and a leaf head.
  round_shields: [{name, centre:[x,y,z] | held_by:{body,side}, normal:[x,y,z], radius:30, up:[0,1,0]}]: a slightly domed
  round wooden shield with a boss; held_by straps it on the forearm (normal made square to the forearm, centre = mid
  forearm + slide:3 cm toward the fist + offset:6 cm along normal).
  A body may set helmet:true: a plain open-faced cap helmet with a nasal bar over the skull.
Exports also include world joints and geometry endpoints in <out>-geometry.json for numerical contact checks.
Diagnostic colours identify parts, never prescribe painted material, light, skin, or aura.
--no-render constructs the scene and exports joint/geometry JSON only, for quick geometry checks.
"""
import json
import math
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
from bpy_extras.object_utils import world_to_camera_view

# ---------------------------------------------------------------- anatomy (right hand, cm; x radial = -X)
MCP = {"index": (-2.65, 9.0, 0.1), "middle": (-0.88, 9.3, 0.15), "ring": (0.88, 9.0, 0.1), "pinky": (2.55, 8.15, 0.0)}
LEN = {"index": (3.9, 2.3, 1.9), "middle": (4.3, 2.7, 2.0), "ring": (4.0, 2.6, 1.95), "pinky": (3.2, 1.95, 1.75)}
RAD = {"index": (0.84, 0.76, 0.69, 0.61), "middle": (0.86, 0.79, 0.71, 0.63), "ring": (0.81, 0.74, 0.67, 0.6),
       "pinky": (0.72, 0.65, 0.59, 0.53)}
SPREAD = {"index": 4, "middle": 0, "ring": -4, "pinky": -10}
THUMB_CMC = (-2.3, 2.1, -0.7)
THUMB_LEN = (4.3, 3.0, 2.5)
THUMB_RAD = (1.25, 0.95, 0.86, 0.74, 0.66)
FINGER_COL = {"thumb": (0.85, 0.18, 0.15), "index": (0.95, 0.55, 0.12), "middle": (0.95, 0.88, 0.2),
              "ring": (0.15, 0.7, 0.85), "pinky": (0.75, 0.25, 0.8), "palm": (0.62, 0.6, 0.57), "arm": (0.48, 0.47, 0.45),
              "torso": (0.62, 0.6, 0.57), "head": (0.9, 0.75, 0.6), "arm_l": (0.3, 0.45, 0.9), "arm_r": (0.9, 0.35, 0.55),
              "leg_l": (0.35, 0.75, 0.4), "leg_r": (0.85, 0.6, 0.25)}
FINGER_COL.update(bow=(0.52, 0.36, 0.78), string=(0.95, 0.8, 0.3), shaft=(0.85, 0.68, 0.35),
                  arrowhead=(0.45, 0.8, 0.9), vane0=(0.35, 0.75, 0.45), vane1=(0.85, 0.5, 0.3),
                  vane2=(0.5, 0.45, 0.85), trajectory=(0.3, 0.65, 0.8), tile=(0.36, 0.46, 0.54),
                  sprout=(0.55, 0.8, 0.35), cloak=(0.32, 0.55, 0.48), attack=(0.85, 0.4, 0.35))
FINGER_COL.update(blade=(0.80, 0.84, 0.90), hilt=(0.40, 0.28, 0.18), round_shield=(0.62, 0.42, 0.24),
                  boss=(0.55, 0.58, 0.62), helmet=(0.38, 0.42, 0.50))                                       # soldier gear
FINGER_COL.update(trunk=(0.48, 0.39, 0.30), vine=(0.42, 0.72, 0.35), enemy=(0.17, 0.20, 0.25))
FINGER_COL.update(ice=(0.55, 0.78, 0.95), brass=(0.72, 0.47, 0.22), compass=(0.05, 0.12, 0.34))   # Borvik's shield
FINGER_COL.update(wood=(0.62, 0.46, 0.30), arrow_leaf=(0.30, 0.62, 0.20), steel=(0.80, 0.84, 0.88),
                  arrow_vine=(0.22, 0.48, 0.14), strap=(0.36, 0.22, 0.12))                                                   # Sylvaren's arrow
# colour-pass finish (metallic, roughness) for the prop materials; everything else stays matte
FINISH = {"ice": (0.0, 0.3), "brass": (0.55, 0.38), "compass": (0.0, 0.45), "steel": (0.75, 0.25),
          "arrow_leaf": (0.0, 0.55), "wood": (0.0, 0.7)}
FIXED = {"nail": ((0.82, 0.8, 0.78), 0.4), "k_blade": ((0.86, 0.87, 0.9), 0.3), "k_metal": ((0.78, 0.79, 0.82), 0.35),
         "k_grip": ((0.05, 0.42, 0.26), 0.6)}   # same in both passes

R = math.radians
OBJS = []  # (object, group) for the colour pass
HOLD = set()  # names of objects rendered as holdouts (a part marked "holdout": true; used to render lock masks)


def mark_hold(start, entry):
    if entry.get("holdout"):
        HOLD.update(ob.name for ob, _ in OBJS[start:])


def rx(a):
    return Matrix.Rotation(R(a), 4, "X")


def ry(a):
    return Matrix.Rotation(R(a), 4, "Y")


def rz(a):
    return Matrix.Rotation(R(a), 4, "Z")


def link(name, bm, matrix, group):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    ob = bpy.data.objects.new(name, me)
    ob.matrix_world = matrix
    bpy.context.scene.collection.objects.link(ob)
    OBJS.append((ob, group))
    return ob


def tube(name, length, r0, r1, matrix, group, flat=0.88, seg=32, rings=6):
    """Tapered elliptic tube along local +Y from 0 to length; radius r0 -> r1, depth (Z) scaled by flat."""
    bm = bmesh.new()
    loops = []
    for i in range(rings + 1):
        t = i / rings
        r = r0 + (r1 - r0) * t
        loops.append([bm.verts.new((r * math.cos(2 * math.pi * k / seg), length * t,
                                    flat * r * math.sin(2 * math.pi * k / seg))) for k in range(seg)])
    for a, b in zip(loops, loops[1:]):
        for k in range(seg):
            bm.faces.new((a[k], a[(k + 1) % seg], b[(k + 1) % seg], b[k]))
    bm.faces.new(list(reversed(loops[0])))
    bm.faces.new(loops[-1])
    bm.normal_update()
    return link(name, bm, matrix, group)


def ellipsoid(name, sx, sy, sz, matrix, group):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=32, v_segments=16, radius=1.0)
    bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    return link(name, bm, matrix, group)


def palm(name, matrix, group):
    """Rounded palm block: narrower and thicker at the wrist, wide and slanted at the knuckles."""
    bm = bmesh.new()
    pts = [(-2.7, 0.5, 1.0), (2.6, 0.5, 1.0), (2.6, 0.5, -1.2), (-2.7, 0.5, -1.2),          # wrist end
           (-3.45, 9.0, 0.85), (3.25, 8.15, 0.85), (3.25, 8.15, -1.05), (-3.45, 9.0, -1.05)]       # knuckle end
    v = [bm.verts.new(p) for p in pts]
    for f in [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)]:
        bm.faces.new([v[i] for i in f])
    bm.normal_update()
    ob = link(name, bm, matrix, group)
    b = ob.modifiers.new("bevel", "BEVEL")
    b.width, b.segments = 1.0, 6
    s = ob.modifiers.new("sub", "SUBSURF")
    s.levels = s.render_levels = 1
    return ob


def px2w(uv, z=0.0):
    cm_px, size = SCENE["cm_px"], SCENE["size"]
    if SCENE.get("camera"):
        cam = bpy.context.scene.camera
        # Pixel coordinates are on the camera's local plane at positive distance z.
        depth = z or (cam.location - Vector(SCENE["camera"].get("look_at", [0, 0, 0]))).length
        half = depth * math.tan(cam.data.angle / 2) if cam.data.type == "PERSP" else cam.data.ortho_scale / 2
        return cam.matrix_world @ Vector(((2 * uv[0] / size - 1) * half,
                                          (1 - 2 * uv[1] / size) * half, -depth))
    return Vector(((uv[0] - size / 2) / cm_px, (size / 2 - uv[1]) / cm_px, z))


def w2px(p):
    cm_px, size = SCENE["cm_px"], SCENE["size"]
    if SCENE.get("camera"):
        v = world_to_camera_view(bpy.context.scene, bpy.context.scene.camera, p)
        return [round(v.x * size, 2), round((1 - v.y) * size, 2), round(v.z, 3)]
    return [round(p.x * cm_px + size / 2, 1), round(size / 2 - p.y * cm_px, 1), round(p.z, 2)]


def build_hand(h, tag, joints, origin=None):
    side = h.get("side", "right")
    if origin is None:
        origin = Vector(h["wrist"]) if "wrist" in h else px2w(h["wrist_px"], h.get("wrist_z", 0.0))
    if "aim" in h:   # fingers direction and palm normal as world vectors (easier to set than Euler angles)
        yv = Vector(h["aim"]["fingers"]).normalized()
        zv = -Vector(h["aim"]["palm"])
        zv = (zv - zv.dot(yv) * yv).normalized()
        rot = Matrix.Translation(origin) @ Matrix((yv.cross(zv), yv, zv)).transposed().to_4x4()
    else:
        rot = Matrix.Translation(origin) @ rz(h["rot"][2]) @ ry(h["rot"][1]) @ rx(h["rot"][0])
    sc = h.get("scale", 1.0)
    mirror = Matrix.Diagonal((-sc if side == "left" else sc, sc, sc, 1.0))
    base = rot @ mirror
    if h.get("body_type") == "male":
        base = base @ Matrix.Diagonal((1.16, 1.07, 1.18, 1.0))
    elif h.get("body_type") == "bear":
        base = base @ Matrix.Diagonal((1.50, .82, 2.0, 1.0))
    pts = {"wrist": base @ Vector((0, 0, 0))}

    palm(f"{tag}_palm", base, "palm")
    ellipsoid(f"{tag}_wrist", 2.45, 1.4, 1.5, base @ Matrix.Translation((0, 0.5, -0.1)), "arm")
    fa = h.get("forearm", {})
    if fa is not False:
        arm_m = base @ rx(fa.get("flex", 0)) @ rz(fa.get("dev", 0)) @ rz(180) @ Matrix.Translation((0, -0.3, -0.1))
        tube(f"{tag}_arm", fa.get("length", 26), 2.4, 3.0, arm_m, "arm", flat=0.66)

    for name in ("index", "middle", "ring", "pinky"):
        f = h.get("fingers", {}).get(name, {})
        curl = f.get("curl", [0, 0, 0])
        m = base @ Matrix.Translation(MCP[name]) @ rz(SPREAD[name] + f.get("spread", 0)) @ ry(f.get("twist", 0))
        rads = RAD[name]
        for k in range(3):
            m = m @ rx(-curl[k])
            ellipsoid(f"{tag}_{name}_j{k}", rads[k] * 1.04, rads[k] * 1.04, rads[k] * 0.95, m, name)
            pts[f"{name}_{k}"] = m @ Vector((0, 0, 0))
            tube(f"{tag}_{name}_p{k}", LEN[name][k], rads[k], rads[k + 1], m, name)
            m = m @ Matrix.Translation((0, LEN[name][k], 0))
        ellipsoid(f"{tag}_{name}_tip", rads[3], rads[3] * 1.05, rads[3] * 0.88, m, name)
        ellipsoid(f"{tag}_{name}_nail", rads[3] * 0.72, rads[3] * 1.25, 0.12,
                  m @ Matrix.Translation((0, -0.55, rads[3] * 0.78)) @ rx(-6), "nail")
        pts[f"{name}_tip"] = m @ Vector((0, rads[3], 0))

    t = h.get("thumb", {})
    m = (base @ Matrix.Translation(THUMB_CMC) @ rz(t.get("abd", 40)) @ rx(-t.get("palmar", 35))
         @ ry(t.get("roll", -60)))
    curl = [0] + list(t.get("curl", [10, 15]))
    for k in range(3):
        m = m @ rx(-curl[k])
        if k:
            ellipsoid(f"{tag}_thumb_j{k}", THUMB_RAD[k] * 1.05, THUMB_RAD[k] * 1.05, THUMB_RAD[k] * 0.95, m, "thumb")
        pts[f"thumb_{k}"] = m @ Vector((0, 0, 0))
        tube(f"{tag}_thumb_p{k}", THUMB_LEN[k], THUMB_RAD[k], THUMB_RAD[k + 1], m, "thumb", flat=0.8 if k == 0 else 0.86)
        m = m @ Matrix.Translation((0, THUMB_LEN[k], 0))
    ellipsoid(f"{tag}_thumb_tip", THUMB_RAD[4], THUMB_RAD[4] * 1.05, THUMB_RAD[4] * 0.85, m, "thumb")
    ellipsoid(f"{tag}_thumb_nail", THUMB_RAD[4] * 0.78, THUMB_RAD[4] * 1.3, 0.13,
              m @ Matrix.Translation((0, -0.65, THUMB_RAD[4] * 0.76)) @ rx(-6), "nail")
    pts["thumb_tip"] = m @ Vector((0, THUMB_RAD[4], 0))
    # thenar mass and thumb web: the flesh that ties the thumb metacarpal to the palm and the index knuckle
    a, b = pts["thumb_0"], pts["thumb_1"]
    web = base @ Vector((MCP["index"][0] + 0.2, MCP["index"][1] - 1.6, -0.35))
    for nm, p0, p1, rr in (("thenar", a, b, 1.45), ("web", b, web, 0.75)):
        d = p1 - p0
        q = d.to_track_quat("Y", "Z").to_matrix().to_4x4()
        mid = Matrix.Translation((p0 + p1) / 2) @ q
        ellipsoid(f"{tag}_{nm}", rr * sc, d.length / 2 + rr * 0.3 * sc, rr * 0.8 * sc, mid, "palm" if nm == "web" else "thumb")
    hk = h.get("holds_kunai")
    if hk:
        # the grip lies across the palm at the finger roots, oblique like a real power grip (fitted on the Q fist)
        d = (base.to_3x3() @ Vector(GRIP_DIR)).normalized() * (-1 if hk.get("flip") else 1)
        c = base @ Vector(GRIP_CENTRE) + d * hk.get("slide", 0)
        length = hk.get("length", 21.7) * sc
        u = length / K_LEN
        ring = c - d * (K_GRIP_MID * u)
        build_kunai(f"{tag}_kunai", ring, ring + d * length, hk.get("roll", 0))
        pts["kunai_ring"], pts["kunai_tip"] = ring, ring + d * length
    joints[tag] = {k: w2px(p) for k, p in pts.items()}
    WORLD_JOINTS[tag] = {k: list(p) for k, p in pts.items()}


# ---------------------------------------------------------------- kunai (units = pixels of common/kunai.png, tip up)
K_RING_Y, K_TIP_Y = 880, 86                      # ring centre and tip rows
K_LEN = K_RING_Y - K_TIP_Y                       # 794 units ring centre -> tip
K_GRIP_MID = K_RING_Y - (570 + 822) / 2          # ring centre -> middle of the grip
BLADE = [(86, 0), (150, 15), (200, 27), (300, 50), (400, 72), (430, 78), (450, 70), (500, 52), (540, 36), (556, 30)]
GRIP_DIR = (-0.906, 0.423, 0.0)                  # hand-local grip axis toward the blade (thumb side)
GRIP_CENTRE = (-0.66, 8.6, -2.3)                 # hand-local middle of the grip inside the fist


def build_kunai(tag, ring, tip, roll=0.0):
    axis = tip - ring
    s = axis.length / K_LEN
    y = axis.normalized()
    x = y.cross(Vector((0, 0, 1)))
    if x.length < 1e-4:
        x = Vector((1, 0, 0))
    x.normalize()
    z = x.cross(y)
    m = Matrix.Translation(ring) @ Matrix((x, y, z)).transposed().to_4x4() @ ry(roll) @ Matrix.Scale(s, 4)
    # faceted four-sided leaf blade: diamond sections (half-width w, half-depth 0.22 w) lofted from the collar to the tip
    bm = bmesh.new()
    secs = []
    for row, w in reversed(BLADE):
        yy = K_RING_Y - row
        if w == 0:
            secs.append([bm.verts.new((0, yy, 0))])
        else:
            d = 0.22 * w
            secs.append([bm.verts.new(p) for p in ((w, yy, 0), (0, yy, d), (-w, yy, 0), (0, yy, -d))])
    bm.faces.new(list(reversed(secs[0])))
    for a, b in zip(secs, secs[1:]):
        for k in range(4):
            if len(b) == 1:
                bm.faces.new((a[k], a[(k + 1) % 4], b[0]))
            else:
                bm.faces.new((a[k], a[(k + 1) % 4], b[(k + 1) % 4], b[k]))
    bm.normal_update()
    ob = link(f"{tag}_blade", bm, m, "k_blade")
    for p in ob.data.polygons:
        p.use_smooth = False
    if SCENE.get("steel"):   # a hair-thin bevel on the ridge and edges catches the sharp specular line of real steel
        bv = ob.modifiers.new("bevel", "BEVEL")
        bv.width, bv.segments, bv.limit_method = 6.0, 3, "ANGLE"
        bv.harden_normals = False
    tube(f"{tag}_collar", 14, 27, 27, m @ Matrix.Translation((0, K_RING_Y - 570, 0)), "k_metal", flat=1.0)
    tube(f"{tag}_grip", 252, 23, 23, m @ Matrix.Translation((0, K_RING_Y - 822, 0)), "k_grip", flat=1.0)
    for i in range(9):   # the wrap: raised bands along the grip
        tube(f"{tag}_wrap{i}", 9, 24.5, 24.5, m @ Matrix.Translation((0, K_RING_Y - 815 + i * 28, 0)), "k_grip", flat=1.0)
    # ring pommel: a torus in the blade's flat plane, major radius 50, tube radius 6.5
    bm = bmesh.new()
    n1, n2, R0, r0 = 48, 12, 50.0, 6.5
    grid = [[bm.verts.new(((R0 + r0 * math.cos(b)) * math.cos(a), (R0 + r0 * math.cos(b)) * math.sin(a), r0 * math.sin(b)))
             for b in (2 * math.pi * j / n2 for j in range(n2))] for a in (2 * math.pi * i / n1 for i in range(n1))]
    for i in range(n1):
        for j in range(n2):
            bm.faces.new((grid[i][j], grid[(i + 1) % n1][j], grid[(i + 1) % n1][(j + 1) % n2], grid[i][(j + 1) % n2]))
    bm.normal_update()
    link(f"{tag}_ring", bm, m, "k_metal")


# ---------------------------------------------------------------- body (adult female, 168 cm)
def bdir(a):
    az, tilt = R(a[0]), R(a[1] if len(a) > 1 else 0)
    return Vector((math.cos(tilt) * math.cos(az), math.cos(tilt) * math.sin(az), math.sin(tilt)))


def bframe(f):
    yv = bdir(f.get("up", [90, 0]))
    zw = Vector((0, 0, 1))
    z0 = zw - zw.dot(yv) * yv
    if z0.length < 1e-4:
        z0 = Vector((1, 0, 0)) - Vector((1, 0, 0)).dot(yv) * yv
    z0.normalize()
    x0 = yv.cross(z0)
    a = R(f.get("yaw", 0))
    zv = math.cos(a) * z0 + math.sin(a) * x0
    xv = yv.cross(zv)
    return Matrix((xv, yv, zv)).transposed()


def seg(name, p0, p1, r0, r1, group, flat=0.92):
    d = p1 - p0
    q = d.to_track_quat("Y", "Z").to_matrix().to_4x4()
    tube(name, d.length, r0, r1, Matrix.Translation(p0) @ q, group, flat=flat)


def blob(name, centre, frame3, radii, group):
    ellipsoid(name, *radii, Matrix.Translation(centre) @ frame3.to_4x4(), group)


def torso_block(name, origin, frame, sections):
    """Loft chamfered rectangular sections (height, half width, half depth).

    Broad planar chest/back, tapered flanks, and a small edge bevel: never a sphere.
    Sections share one frame so the chest stays flat even in a twisting pose.
    """
    vertices = []
    for y, w, d in sections:
        for x, z in ((-w * .78, d), (w * .78, d), (w, d * .65), (w, -d * .65),
                     (w * .78, -d), (-w * .78, -d), (-w, -d * .65), (-w, d * .65)):
            vertices.append(origin + frame @ Vector((x, y, z)))
    faces = [tuple(reversed(range(8))), tuple(range(len(vertices) - 8, len(vertices)))]
    for row in range(len(sections) - 1):
        for k in range(8):
            faces.append((row * 8 + k, row * 8 + (k + 1) % 8,
                          (row + 1) * 8 + (k + 1) % 8, (row + 1) * 8 + k))
    ob = mesh_part(name, vertices, faces, "torso")
    bevel = ob.modifiers.new("soft_anatomical_edges", "BEVEL")
    bevel.width, bevel.segments = .9, 3
    return ob


def build_body(b, tag, joints):
    if b.get("body_type") == "bear":
        return build_bear(b, tag, joints)
    root = Vector(b["root"]) if "root" in b else px2w(b["root_px"], b.get("root_z", 0.0))
    male = b.get("body_type") == "male"
    waist_up = b.get("extent") == "waist_up"
    P, C, H = bframe(b.get("pelvis", {})), bframe(b.get("chest", {})), bframe(b.get("head", {}))
    pts = {"root": root}
    waist = root + P.col[1] * 10
    neck = waist + C.col[1] * (39 if male else 36)
    if male:
        if not waist_up:
            torso_block(f"{tag}_pelvis", root, P, [(-9, 9, 6.5), (-2, 13, 8), (8, 11, 7.5)])
        torso_block(f"{tag}_abdomen", waist, C, [(0 if waist_up else -4, 10.5, 7.4), (5, 10.8, 7.7), (13, 12.5, 8.4)])
        torso_block(f"{tag}_ribs", waist, C, [(10, 12, 8.2), (24, 18.3, 9),
                                               (33, 19, 8.5), (38, 10, 7)])
    else:
        if not waist_up:
            blob(f"{tag}_pelvis", root + P.col[1] * 1.5, P, (16.5, 11, 11), "torso")
        blob(f"{tag}_waist", waist, C, (11.5, 11, 9.0), "torso")
        blob(f"{tag}_ribs", waist + C.col[1] * 19, C, (14, 15.5, 10.5), "torso")
    for sx in (() if male else (-1, 1)):
        blob(f"{tag}_breast{sx}", waist + C @ Vector((sx * 7.8, 15.5, 7.5)), C, (6.0, 5.8, 5.4), "torso")
    ntop = neck + bdir(b.get("neck", [90, 0])) * 10
    seg(f"{tag}_neck", neck, ntop, 5.0, 4.6, "head")
    hc = ntop + H.col[1] * 10.5
    blob(f"{tag}_skull", hc, H, (8, 11.5, 9.5), "head")
    blob(f"{tag}_jaw", hc + H @ Vector((0, -6.5, 3.2)), H, (6.0, 4.5, 6.0), "head")
    blob(f"{tag}_nose", hc + H @ Vector((0, -1.0, 9.3)), H, (1.2, 2.2, 1.6), "head")
    if b.get("helmet"):
        build_helmet(f"{tag}_helmet", hc, H)
    pts.update(neck=neck, head=hc)
    if b.get("elf_ears"):
        for sx in (-1, 1):
            leaf(f"{tag}_ear{sx}", hc + H @ Vector((sx * 6, -1, 0)),
                 hc + H @ Vector((sx * 16, 5, -1)), 2.5, "head", normal=H.col[2])
    for side, sx in (("left", 1), ("right", -1)):
        a = b.get("arms", {}).get(side)
        g = "arm_l" if side == "left" else "arm_r"
        sh = neck + C @ Vector((sx * (20 if male else 16.5), -3, -1))
        seg(f"{tag}_clav_{side}", neck, sh, 2.2, 2.2, "torso")
        ellipsoid(f"{tag}_sh_{side}", 5.2, 5.2, 5.0, Matrix.Translation(sh), g)
        pts[f"shoulder_{side}"] = sh
        if a:
            upper_len, fore_len = (31, 26) if male else (29, 24)
            if "wrist" in a:
                wr = Vector(a["wrist"])
                el = solve_elbow(sh, wr, Vector(a["elbow_pole"]), upper_len, fore_len)
            else:
                el = sh + bdir(a["upper"]) * upper_len
                wr = el + bdir(a["fore"]) * fore_len
            seg(f"{tag}_upper_{side}", sh, el, 4.6, 3.7, g)
            ellipsoid(f"{tag}_el_{side}", 3.8, 3.8, 3.6, Matrix.Translation(el), g)
            seg(f"{tag}_fore_{side}", el, wr, 3.7, 2.5, g, flat=0.75)
            pts[f"elbow_{side}"], pts[f"wrist_{side}"] = el, wr
            if a.get("hand"):
                hd = dict(a["hand"], side=side, forearm=False)
                hd.setdefault("scale", 1.0 if male else 0.95)
                hd.setdefault("body_type", b.get("body_type", "female"))
                build_hand(hd, f"{tag}_hand_{side}", joints, origin=wr)
        l = None if waist_up else b.get("legs", {}).get(side)
        g = "leg_l" if side == "left" else "leg_r"
        hip = root + P @ Vector((sx * (8 if male else 9), -3, 0))
        pts[f"hip_{side}"] = hip
        if l:
            if "ankle" in l:
                an = Vector(l["ankle"])
                kn = solve_elbow(hip, an, Vector(l["knee_pole"]), 46 if male else 43, 45 if male else 41)
            else:
                kn = hip + bdir(l["thigh"]) * (46 if male else 43)
                an = kn + bdir(l["shin"]) * (45 if male else 41)
            ellipsoid(f"{tag}_hip_{side}", 6.5, 6.5, 6.5, Matrix.Translation(hip), g)
            seg(f"{tag}_thigh_{side}", hip, kn, 8.0, 5.0, g)
            ellipsoid(f"{tag}_knee_{side}", 5.2, 5.2, 5.0, Matrix.Translation(kn), g)
            seg(f"{tag}_shin_{side}", kn, an, 4.9, 3.0, g)
            seg(f"{tag}_calf_{side}", kn + (an - kn) * 0.12, kn + (an - kn) * 0.55, 5.4, 4.6, g)
            ellipsoid(f"{tag}_ankle_{side}", 3.3, 3.3, 3.3, Matrix.Translation(an), g)
            toe = an + bdir(l.get("foot", [0, 0])) * 20
            if l.get("planted"):
                # Flat soles share the ankle's ground height, with toes on that same plane.
                forward = (toe - an).normalized()
                if abs(forward.y) > 1e-5:
                    raise ValueError("A planted foot needs a horizontal foot direction")
                across = Vector((0, 1, 0)).cross(forward).normalized()
                vertices = [an + forward * t + across * x + Vector((0, y, 0))
                            for y in (-3.4, 2.4) for t, x in ((-5, -3.8), (-5, 3.8), (21, 3.8), (21, -3.8))]
                ob = mesh_part(f"{tag}_foot_{side}", vertices,
                              [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5),
                               (2, 3, 7, 6), (3, 0, 4, 7)], g)
                bevel = ob.modifiers.new("foot_edges", "BEVEL")
                bevel.width, bevel.segments = 1.5, 3
            else:
                seg(f"{tag}_foot_{side}", an, toe, 3.4, 2.3, g, flat=0.6)
            pts.update({f"knee_{side}": kn, f"ankle_{side}": an, f"toe_{side}": toe})
    joints[tag] = {k: w2px(p) for k, p in pts.items()}
    WORLD_JOINTS[tag] = {k: list(p) for k, p in pts.items()}


def shield_frame(s):
    rot = s.get("rot", [0, 0, 0])
    return Matrix.Translation(Vector(s["centre"])) @ rz(rot[2]) @ ry(rot[1]) @ rx(rot[0])


def shield_dims(s):
    """Height, width (default height / 1.8, as on the card) and the cm-per-model-unit scale of the 180 x 100 design."""
    height = s.get("height", 180)
    width = s.get("width", height / 1.8)
    return height, width, width / 100.0, height / 180.0


def shield_grip(s):
    """Middle of the vertical handle on the back (local coordinates)."""
    _, _, kx, ky = shield_dims(s)
    return Vector((-4 * kx, 4 * ky, -11.5))


def build_bear(b, tag, joints):
    """Heavy bear proportions; reuse the existing fixed-length limb solver and joint exports."""
    root = Vector(b["root"])
    C, H = bframe(b.get("chest", {})), bframe(b.get("head", {}))
    pts = {"root": root}
    blob(tag + "_belly", root + C.col[1] * 22, C, (32, 35, 24), "torso")
    blob(tag + "_chest", root + C.col[1] * 57, C, (45, 32, 27), "torso")
    neck = root + C.col[1] * 78
    hc = neck + H.col[1] * 19 + H.col[2] * 5
    blob(tag + "_neck", neck, H, (23, 22, 21), "head")
    blob(tag + "_head", hc, H, (22, 23, 21), "head")
    blob(tag + "_snout", hc + H @ Vector((0, -5, 20)), H, (13, 10, 14), "head")
    blob(tag + "_nose", hc + H @ Vector((0, -3, 32)), H, (8, 5, 4), "head")
    for sx in (-1, 1):
        blob(tag + f"_ear{sx}", hc + H @ Vector((sx * 17, 19, -2)), H, (7, 8, 5), "head")
    pts.update(neck=neck, head=hc)
    for side, sx in (("left", 1), ("right", -1)):
        g = "arm_l" if side == "left" else "arm_r"
        sh = root + C @ Vector((sx * 41, 66, 0))
        a = b["arms"][side]
        held = next((s for s in SCENE.get("shields", [])
                     if s.get("held_by") == {"body": tag, "side": side}), None)
        hd = dict(a.get("hand", {}))
        if held:
            sf = shield_frame(held)
            grip = sf @ shield_grip(held)
            fingers = (sf.to_3x3() @ Vector((0, 1, 0))).normalized()
            wr = grip - fingers * 13
            hd["aim"] = {"fingers": list(fingers), "palm": list(sf.to_3x3() @ Vector((0, 0, 1)))}
            hd.setdefault("fingers", {n: {"curl": [65, 80, 40]} for n in LEN})
            hd.setdefault("thumb", {"abd": 30, "palmar": 45, "roll": -45, "curl": [40, 45]})
        else:
            wr = Vector(a["wrist"])
        el = solve_elbow(sh, wr, Vector(a["elbow_pole"]), 47, 40)
        for label, p, radii in (("shoulder", sh, (19, 20, 18)), ("elbow", el, (13, 13, 12))):
            blob(f"{tag}_{label}_{side}", p, C, radii, g)
        seg(f"{tag}_upper_{side}", sh, el, 18, 13, g)
        seg(f"{tag}_fore_{side}", el, wr, 14, 9, g)
        if a.get("bracer"):
            # Borvik's gear (card.jpg): a brass bracer on the furry forearm, leather straps above it and on the upper arm
            f = lambda t: el + (wr - el) * t
            rad = lambda t: 14 - 5 * t
            seg(f"{tag}_bracer_{side}", f(.40), f(.90), rad(.40) + 1.6, rad(.90) + 1.6, "brass")
            for j, t in enumerate((.40, .90)):
                seg(f"{tag}_bracer_rim{j}_{side}", f(t - .025), f(t + .025), rad(t) + 2.4, rad(t) + 2.4, "brass")
            for j, t in enumerate((.20, .29)):
                seg(f"{tag}_strap{j}_{side}", f(t - .03), f(t + .03), rad(t) + 1.0, rad(t) + 1.0, "strap")
            u = lambda t: sh + (el - sh) * t
            seg(f"{tag}_upper_strap_{side}", u(.55), u(.63), 18 - 5 * .55 + 1.0, 18 - 5 * .63 + 1.0, "strap")
        hd.update(side=side, forearm=False, scale=1.65, body_type="bear")
        hd.setdefault("rot", [0, 0, 0])
        # Short, broad digits and a thick palm, retaining the articulated hand grip.
        build_hand(hd, f"{tag}_paw_{side}", joints, origin=wr)
        pts.update({f"shoulder_{side}": sh, f"elbow_{side}": el, f"wrist_{side}": wr})
        if b.get("extent") != "waist_up":
            l = b["legs"][side]
            hip = root + C @ Vector((sx * 22, -4, 0))
            an = Vector(l["ankle"])
            kn = solve_elbow(hip, an, Vector(l["knee_pole"]), 55, 51)
            g = "leg_l" if side == "left" else "leg_r"
            seg(f"{tag}_thigh_{side}", hip, kn, 21, 15, g)
            blob(f"{tag}_knee_{side}", kn, C, (16, 16, 16), g)
            seg(f"{tag}_shin_{side}", kn, an, 14, 10, g)
            blob(f"{tag}_foot_{side}", an + Vector((0, -2, 13)), Matrix.Identity(3), (14, 9, 24), g)
            pts.update({f"hip_{side}": hip, f"knee_{side}": kn, f"ankle_{side}": an})
    joints[tag] = {k: w2px(p) for k, p in pts.items()}
    WORLD_JOINTS[tag] = {k: list(p) for k, p in pts.items()}


# ---------------------------------------------------------------- Borvik's shield (art/borvik/shield.md, shield-ref.jpg)
# Design units: cm of the canonical 180 x 100 shield, local +Y up the long axis, +X to the medallion side (image right in
# a front view), +Z out of the decorated face. "height"/"width" in a pose entry rescale X and Y; depths stay in cm.
SHIELD_OUTLINE = [(-3, 90), (9, 85), (14, 80), (24, 73), (33, 64), (40, 58), (46, 52), (48, 40), (51, 30), (50, 16),
                  (52, 4), (50, -10), (51, -24), (49, -38), (48, -50), (41, -58), (36, -66), (26, -74), (18, -82),
                  (4, -90), (-6, -86), (-16, -80), (-24, -74), (-34, -64), (-40, -58), (-46, -52), (-48, -40),
                  (-51, -28), (-50, -14), (-52, 0), (-50, 14), (-51, 28), (-48, 42), (-47, 50), (-40, 58), (-31, 67),
                  (-22, 74), (-16, 80), (-8, 86)]   # long straight-ish sides, angular tapered ends, chipped like ice
SHIELD_EDGE, SHIELD_BULGE, SHIELD_BACK = 3.0, 5.5, 2.0   # half-thickness at the rim, extra front dome, extra back dome
SHIELD_MEDALLION = (13.0, 2.0)                           # right of centre, as on the card and the E icon
SHIELD_MEDALLION_R = 23.0
# four arms of the X: knuckle (where the claw fork splits), the two claw tips (one runs out to the rim, one is short)
SHIELD_ARMS = {"ul": ((-26, 48), (-45, 44), (-22, 66)), "ur": ((17, 58), (8, 77), (29, 65)),
               "ll": ((-20, -50), (-42, -53), (-14, -70)), "lr": ((24, -58), (12, -78), (34, -67))}


def _hash(i, k=0):
    """Deterministic jitter in [-1, 1] (the shield must look identical on every run)."""
    v = math.sin(i * 12.9898 + k * 78.233) * 43758.5453
    return 2 * (v - math.floor(v)) - 1


def shield_surface(x, y, back=False):
    """Depth of the ice face at design point (x, y): a shallow dome, thickest at the centre."""
    q = min(1.0, (x / 51) ** 2 + (y / 90) ** 2)
    return -(SHIELD_EDGE + SHIELD_BACK * (1 - q)) if back else SHIELD_EDGE + SHIELD_BULGE * (1 - q)


def _subdivide(poly, n):
    """About n points on a closed polygon, keeping every original corner (the chipped outline stays angular)."""
    segs = list(zip(poly, poly[1:] + poly[:1]))
    total = sum(math.dist(a, b) for a, b in segs)
    out = []
    for a, b in segs:
        k = max(1, round(n * math.dist(a, b) / total))
        out += [Vector(a).lerp(Vector(b), i / k) for i in range(k)]
    return out


def _resample(poly, n):
    """n points evenly spaced along a closed polygon."""
    segs = [(Vector(a), Vector(b)) for a, b in zip(poly, poly[1:] + poly[:1])]
    total = sum((b - a).length for a, b in segs)
    out, acc, k = [], 0.0, 0
    for i in range(n):
        target = total * i / n
        while acc + (segs[k][1] - segs[k][0]).length < target:
            acc += (segs[k][1] - segs[k][0]).length
            k += 1
        a, b = segs[k]
        out.append(a.lerp(b, (target - acc) / (b - a).length))
    return out


def _zip_rings(bm, a, b, off_a, off_b, flip=False):
    """Triangulate the band between two closed rings whose points sit at parameters (i + off) / n."""
    na, nb = len(a), len(b)
    i = j = 0
    while i < na or j < nb:
        ta, tb = (i + 1 + off_a) / na, (j + 1 + off_b) / nb
        if j >= nb or (i < na and ta <= tb):
            tri = (a[i % na], a[(i + 1) % na], b[j % nb])
            i += 1
        else:
            tri = (a[i % na], b[(j + 1) % nb], b[j % nb])
            j += 1
        bm.faces.new(tri[::-1] if flip else tri)


def build_shield(s, tag):
    """Borvik's shield, one fixed design (owner, 2026-12-02: "nghiêng góc nào cũng đúng"): a single faceted slab of ice
    (1.8 x as tall as wide, tapered ends, irregular natural outline, slightly domed face, no metal rim), two bronze bars
    crossing in an X through a round medallion right of centre (dark blue disc, eight-point bronze compass star in
    relief), each of the four bar ends split into a small claw fork, rivets at every joint, a handle on the back."""
    height, width, kx, ky = shield_dims(s)
    frame = shield_frame(s) @ Matrix.Diagonal((kx, ky, 1.0, 1.0))
    W = lambda x, y, z: frame @ Vector((x, y, z))

    # -- ice: concentric jittered rings, alternately half-offset so the flat-shaded facets read as small diamonds
    rings = 5
    outline = _subdivide(SHIELD_OUTLINE, 52)
    n = len(outline)
    bm = bmesh.new()
    def ring(k, back):
        s_ = 1 - k / rings
        off = 0.5 * (k % 2)
        pts = []
        m = max(12, round(n * s_ ** 0.6)) if k else n
        src = outline if k == 0 else _resample(SHIELD_OUTLINE, m)
        for i in range(m):
            p = (src[i].lerp(src[(i + 1) % m], off) if k else src[i]) * s_
            jx = 0 if k == 0 else 2.6 * _hash(i, k + 10 * back)
            jy = 0 if k == 0 else 2.6 * _hash(i, k + 31 + 10 * back)
            x, y = p.x + jx, p.y + jy
            z = shield_surface(x, y, back) + (0 if k == 0 else (-1 if back else 1) * 1.1 * _hash(i, k + 57))
            pts.append(bm.verts.new(W(x, y, z)))
        return pts, off
    front = [ring(k, False) for k in range(rings)]
    back = [ring(k, True) for k in range(rings)]
    cf = bm.verts.new(W(0, 0, shield_surface(0, 0)))
    cb = bm.verts.new(W(0, 0, shield_surface(0, 0, True)))
    for rs, centre, flip in ((front, cf, False), (back, cb, True)):
        for (a, oa), (b, ob) in zip(rs, rs[1:]):
            _zip_rings(bm, a, b, oa, ob, flip)
        last = rs[-1][0]
        for i in range(len(last)):
            tri = (last[i], last[(i + 1) % len(last)], centre)
            bm.faces.new(tri[::-1] if flip else tri)
    fo, bo = front[0][0], back[0][0]
    for i in range(n):   # the rim wall
        bm.faces.new((fo[(i + 1) % n], fo[i], bo[i], bo[(i + 1) % n]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ice = link(tag + "_ice", bm, Matrix.Identity(4), "ice")
    for p in ice.data.polygons:
        p.use_smooth = False

    # -- bronze bars: box sections swept over the dome, so the frame hugs the ice from every angle
    def bar(name, pts2, half_w, half_t=1.7, lift=2.4, taper_to=None, steps=10):
        verts = []
        path = []
        for (a, b) in zip(pts2, pts2[1:]):
            for i in range(steps):
                path.append(Vector(a).lerp(Vector(b), i / steps))
        path.append(Vector(pts2[-1]))
        L = len(path)
        for idx, p in enumerate(path):
            d = (path[min(idx + 1, L - 1)] - path[max(idx - 1, 0)]).normalized()
            across = Vector((-d.y, d.x))
            t = idx / (L - 1)
            hw = half_w if taper_to is None else half_w + (taper_to - half_w) * t ** 1.5
            ht = half_t if taper_to is None else half_t * (1 - 0.6 * t ** 1.5)
            zc = shield_surface(p.x, p.y) + lift
            for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                c = p + across * (sx * hw * (0.8 if sz > 0 else 1.0))
                verts.append(W(c.x, c.y, zc + sz * ht))
        faces = [(0, 1, 2, 3)[::-1], tuple(range(4 * (L - 1), 4 * L))]
        for r_ in range(L - 1):
            for k in range(4):
                faces.append((4 * r_ + k, 4 * r_ + (k + 1) % 4, 4 * (r_ + 1) + (k + 1) % 4, 4 * (r_ + 1) + k))
        return mesh_part(name, verts, faces, "brass")

    def nodule(name, c, r, lift, rivet=True):
        """Faceted bronze knuckle (an octagonal dome, like the cast nodes on the card) with a rivet on top."""
        z0 = shield_surface(*c) + lift
        vv = [W(c[0], c[1], z0 - 1.0)]
        ring_lo = [W(c[0] + r * math.cos(a), c[1] + r * math.sin(a), z0)
                   for a in (math.pi / 8 + i * math.tau / 8 for i in range(8))]
        ring_hi = [W(c[0] + .6 * r * math.cos(a), c[1] + .6 * r * math.sin(a), z0 + .55 * r)
                   for a in (i * math.tau / 8 for i in range(8))]
        top = W(c[0], c[1], z0 + .8 * r)
        vv += ring_lo + ring_hi + [top]
        faces = [(0, 1 + (i + 1) % 8, 1 + i) for i in range(8)]
        for i in range(8):
            faces += [(1 + i, 1 + (i + 1) % 8, 9 + (i + 1) % 8), (1 + i, 9 + (i + 1) % 8, 9 + i)]
            faces.append((9 + i, 9 + (i + 1) % 8, 17))
        mesh_part(name, vv, faces, "brass")
        if rivet:
            ellipsoid(name + "_rivet", .32 * r, .32 * r, .25 * r,
                      Matrix.Translation(W(c[0], c[1], z0 + .8 * r)), "brass")

    M = Vector(SHIELD_MEDALLION)
    for key, (knuckle, tip_a, tip_b) in SHIELD_ARMS.items():
        k = Vector(knuckle)
        d = (k - M).normalized()
        start = M + d * (SHIELD_MEDALLION_R - 3)
        bar(f"{tag}_bar_{key}", [start, k], 4.2)
        nodule(f"{tag}_node_{key}", M + d * (SHIELD_MEDALLION_R + 4.0), 5.0, 2.4)   # joint where the bar meets the rim
        for j, (tip, other) in enumerate(((tip_a, tip_b), (tip_b, tip_a))):            # the claw fork
            t = Vector(tip) - k
            perp = Vector((-t.y, t.x)).normalized()
            if perp.dot(Vector(other) - k) > 0:
                perp = -perp
            mid = k + t * 0.55 + perp * 1.4       # bowed out, tip hooking in: a claw, not a straight prong
            bar(f"{tag}_claw_{key}{j}", [k, mid, tip], 3.7, taper_to=1.0, steps=6)
        nodule(f"{tag}_knuckle_{key}", k, 7.0, 2.4)

    # -- medallion: bronze rim ring, dark blue disc, eight-point compass star in relief
    mz = shield_surface(*M)
    def disc(name, r_out, r_in, z0, z1, group, bevel_in=0.0):
        """Solid disc (r_in = 0) or a ring with a bevelled inner edge, as a closed profile revolved about the medallion."""
        seg_ = 64
        prof = ([(r_out, z0), (r_out, z1), (r_in + bevel_in, z1), (r_in, z0 + (z1 - z0) * .45)] if r_in
                else [(r_out, z0), (r_out, z1)])
        vv = []
        for rr, zz in prof:
            vv += [W(M.x + rr * math.cos(i * math.tau / seg_) / kx, M.y + rr * math.sin(i * math.tau / seg_) / ky, zz)
                   for i in range(seg_)]
        P = len(prof)
        faces = []
        for r_ in range(P if r_in else P - 1):
            a_, b_ = r_ % P, (r_ + 1) % P
            faces += [(a_ * seg_ + i, a_ * seg_ + (i + 1) % seg_, b_ * seg_ + (i + 1) % seg_, b_ * seg_ + i)
                      for i in range(seg_)]
        if not r_in:
            faces += [tuple(reversed(range(seg_))), tuple(range(seg_, 2 * seg_))]
        ob = mesh_part(name, vv, faces, group)
        bm_ = bmesh.new()
        bm_.from_mesh(ob.data)
        bmesh.ops.recalc_face_normals(bm_, faces=bm_.faces)
        bm_.to_mesh(ob.data)
        bm_.free()
        return ob
    # (radii are true cm: the medallion stays round even when height/width rescale the slab)
    disc(tag + "_medallion_disc", 18.5, 0, mz - 0.5, mz + 2.2, "compass")
    disc(tag + "_medallion_rim", SHIELD_MEDALLION_R, 17.5, mz - 0.5, mz + 5.0, "brass", bevel_in=1.4)
    for i in range(8):   # rivets around the rim
        a = math.pi / 8 + i * math.tau / 8
        ellipsoid(f"{tag}_rim_rivet{i}", .9, .9, .7, Matrix.Translation(
            W(M.x + 20.3 * math.cos(a) / kx, M.y + 20.3 * math.sin(a) / ky, mz + 5.1)), "brass")
    star, sz = [], mz + 2.2
    for i in range(16):
        a = math.pi / 2 + i * math.tau / 16
        r = 16.0 if i % 4 == 0 else 10.0 if i % 2 == 0 else 3.0
        star.append(W(M.x + r * math.cos(a) / kx, M.y + r * math.sin(a) / ky, sz + 0.2))
    star.append(W(M.x, M.y, sz + 3.2))
    so = mesh_part(tag + "_medallion_star", star, [(i, (i + 1) % 16, 16) for i in range(16)] +
                   [tuple(reversed(range(16)))], "brass")
    for i in range(4):   # small bronze diamonds between the star points, as on the E icon
        a = math.pi / 4 + i * math.tau / 4 + math.tau / 16
        c = Vector((M.x + 12.5 * math.cos(a) / kx, M.y + 10.5 * math.sin(a) / ky))
        ellipsoid(f"{tag}_medallion_dot{i}", .6, 1.1, .4,
                  Matrix.Translation(W(c.x, c.y, sz + .1)) @ rz(math.degrees(a) - 90), "brass")

    # -- handle on the back: a vertical bronze bar on two brackets
    g = shield_grip(s)
    gx, gy = g.x / kx, g.y / ky
    path_tube(tag + "_grip", [W(gx, gy - 18 / ky, g.z), W(gx, gy + 18 / ky, g.z)], 1.8, "brass")
    for sy in (-1, 1):
        y = gy + sy * 16 / ky
        path_tube(f"{tag}_grip_bracket{sy}", [W(gx, y, g.z), W(gx, y, shield_surface(gx, y, True) + .5)], 1.3, "brass")
    grip = frame @ Vector((gx, gy, g.z))
    GEOMETRY[tag] = dict(kind="shield", design="borvik_shield", height=height, width=width,
                         height_to_standing_bear=height / 240,
                         outline=[list(W(x, y, 0)) for x, y in SHIELD_OUTLINE],
                         medallion=list(W(M.x, M.y, mz)), medallion_radius=SHIELD_MEDALLION_R,
                         claw_tips={k: [list(W(*t, shield_surface(*t))) for t in v[1:]] for k, v in SHIELD_ARMS.items()},
                         grip=list(grip), centre=list(frame.translation), held_by=s.get("held_by"))


def solve_elbow(shoulder, wrist, pole, upper, fore):
    """Two-bone IK with an explicit elbow-side pole; never stretch a limb to reach."""
    delta = wrist - shoulder
    d = delta.length
    if not abs(upper - fore) < d <= upper + fore:
        raise ValueError(f"Arm target out of reach: {d:.3f} cm (bones {upper}, {fore})")
    axis = delta.normalized()
    across = pole - shoulder
    across = (across - across.dot(axis) * axis).normalized()
    along = (d * d + upper * upper - fore * fore) / (2 * d)
    return shoulder + axis * along + across * math.sqrt(max(0, upper * upper - along * along))


def mesh_part(name, vertices, faces, group):
    bm = bmesh.new()
    vv = [bm.verts.new(p) for p in vertices]
    for face in faces:
        bm.faces.new([vv[i] for i in face])
    bm.normal_update()
    ob = link(name, bm, Matrix.Identity(4), group)
    for p in ob.data.polygons:
        p.use_smooth = False
    return ob


def path_tube(name, points, radius, group, dotted=False, tip_radius=None, taper_power=2):
    """POLY preserves exact straight segments (strings); sampled parabolas stay smooth at icon scale."""
    if dotted:
        for i, p in enumerate(points[::3]):
            ellipsoid(f"{name}_{i}", radius, radius, radius, Matrix.Translation(p), group)
        return
    curve = bpy.data.curves.new(name, "CURVE")
    curve.dimensions, curve.bevel_depth, curve.bevel_resolution = "3D", radius, 3
    spline = curve.splines.new("POLY")
    spline.points.add(len(points) - 1)
    for i, (target, p) in enumerate(zip(spline.points, points)):
        target.co = (*p, 1)
        if tip_radius is not None:
            target.radius = 1 + (tip_radius / radius - 1) * (i / (len(points) - 1)) ** taper_power
    if tip_radius is not None:
        curve.use_fill_caps = True
    ob = bpy.data.objects.new(name, curve)
    bpy.context.scene.collection.objects.link(ob)
    OBJS.append((ob, group))


def leaf(name, tail, tip, width, group, normal=None):
    """A pointed leaf/arrowhead, with a shallow central ridge; width is half-width."""
    d = tip - tail
    y = d.normalized()
    n = Vector((0, 0, 1)) if normal is None else Vector(normal)
    n = n - n.dot(y) * y
    if n.length < 1e-5:
        n = y.cross(Vector((0, 1, 0)))
    n.normalize()
    x = y.cross(n).normalized()
    mid = tail + d * 0.37
    vertices = [tail, mid + x * width, tip, mid - x * width, mid + n * width * 0.23,
                mid - n * width * 0.23]
    mesh_part(name, vertices, [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4),
                              (1, 0, 5), (2, 1, 5), (3, 2, 5), (0, 3, 5)], group)


def build_arrow(tag, tail, tip, entry=None):
    """One design shared by free, nocked and trajectory arrows; all dimensions scale with length."""
    entry = entry or {}
    d = tip - tail
    length, axis = d.length, d.normalized()
    u = length / 78.0
    frame = axis.to_track_quat("Y", "Z").to_matrix()
    x, z = frame.col[0], frame.col[2]
    buried = entry.get("buried_fraction", 0)
    if not 0 <= buried < .75:
        raise ValueError("buried_fraction must lie in [0,.75)")
    visible_length = length * (1 - buried)
    path_tube(tag + "_shaft", [tail, tail + axis * min(visible_length, length - 9 * u)], .48 * u, "shaft")
    if not buried:
        leaf(tag + "_head", tip - axis * (9 * u), tip, 2.8 * u, "arrowhead", z)
    # Three distinct vanes, at 120 degrees around the same straight shaft.
    for i in range(3):
        a = R(30 + entry.get("roll", 0) + i * 120)
        radial = math.cos(a) * x + math.sin(a) * z
        p = tail + axis * (3 * u)
        mesh_part(f"{tag}_vane{i}", [p, p + axis * (3 * u) + radial * (4.2 * u),
                  p + axis * (12.5 * u) + radial * (1.8 * u), p + axis * (15 * u)],
                  [(0, 1, 2, 3)], f"vane{i}")
    # Forked nock: the shared tail coordinate is the string seat, not a separate floating marker.
    for s in (-1, 1):
        path_tube(f"{tag}_nock{s}", [tail + x * (s * 0.55 * u) - axis * u,
                  tail + x * (s * 0.55 * u) + axis * (2.5 * u)], 0.22 * u, "shaft")
    if entry.get("vine", True):
        points = [tail + axis * (length * (0.24 + 0.56 * i / 100)) +
                  (x * math.cos(i * math.pi / 16) + z * math.sin(i * math.pi / 16)) * (0.65 * u)
                  for i in range(101) if length * (.24 + .56 * i / 100) <= visible_length]
        path_tube(tag + "_vine", points, 0.16 * u, "sprout")
    GEOMETRY[tag] = {"kind": "arrow", "tail": list(tail), "tip": list(tip), "vanes": 3, "length": length,
                     "buried_fraction": buried, "visible_end": list(tail + axis * visible_length)}


def leaf_blade(name, base, axis, out, length, half_width, group, thick=0.12, camber=0.0, widest=0.4, rows=12,
               sharp_base=True):
    """A slim leaf (or leaf-shaped blade) lofted along `axis` from `base`: lens sections (half-width in the `out`
    direction, a raised midrib of height `thick` both sides), widest at `widest` of its length, pointed tip; `camber`
    bows the midrib sideways along `out`. Every vector is world space."""
    y = axis.normalized()
    x = (out - out.dot(y) * y).normalized()
    n = x.cross(y)
    bm = bmesh.new()
    secs = []
    for i in range(rows + 1):
        t = i / rows
        if t <= widest:
            w = half_width * (math.sin(.5 * math.pi * t / widest) if sharp_base else .35 + .65 * math.sin(.5 * math.pi * t / widest))
        else:
            w = half_width * math.cos(.5 * math.pi * (t - widest) / (1 - widest)) ** 0.9
        c = base + y * (length * t) + x * (camber * math.sin(math.pi * t))
        h = thick * (1 - .7 * t)
        if (i == 0 and sharp_base) or i == rows:
            secs.append([bm.verts.new(c)])
        else:
            secs.append([bm.verts.new(c + x * w), bm.verts.new(c + n * h), bm.verts.new(c - x * w),
                         bm.verts.new(c - n * h)])
    if len(secs[0]) == 4:
        bm.faces.new(list(reversed(secs[0])))
    for a, b in zip(secs, secs[1:]):
        for k in range(4):
            if len(a) == 1:
                bm.faces.new((a[0], b[k], b[(k + 1) % 4]))
            elif len(b) == 1:
                bm.faces.new((a[k], a[(k + 1) % 4], b[0]))
            else:
                bm.faces.new((a[k], a[(k + 1) % 4], b[(k + 1) % 4], b[k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = link(name, bm, Matrix.Identity(4), group)
    for p in ob.data.polygons:
        p.use_smooth = False
    return ob


def build_sylvaren_arrow(tag, tail, tip, entry=None):
    """Sylvaren's arrow, one fixed design for every icon and VFX (art/sylvaren/arrow.md): a straight living-wood shaft
    with two small growth knots, a thin green vine twisting along it, three long slim green LEAF fletchings at 120
    degrees (petiole forward, blade sweeping back and slightly out), a forked wooden nock and a leaf-shaped steel head
    on a short socket. All sizes scale with length (78 cm canonical). `roll` turns the fletching about the shaft."""
    entry = entry or {}
    d = tip - tail
    length, axis = d.length, d.normalized()
    u = length / 78.0
    frame = axis.to_track_quat("Y", "Z").to_matrix()
    x, z = frame.col[0], frame.col[2]
    head_len, socket = 8.5 * u, 2.0 * u
    head_base = tip - axis * head_len
    r_shaft = .45 * u
    shaft_m = Matrix.Translation(tail) @ frame.to_4x4()
    tube(tag + "_shaft", (length - head_len + .4 * u), r_shaft, r_shaft * .92, shaft_m, "wood", flat=1.0, seg=20, rings=4)
    for i, t in enumerate((.40, .62)):   # growth knots of the living wood
        ellipsoid(f"{tag}_knot{i}", r_shaft * 1.45, r_shaft * 2.2, r_shaft * 1.45,
                  Matrix.Translation(tail + axis * (length * t)) @ frame.to_4x4(), "wood")
    # forked nock: two short wooden prongs either side of the string slot
    for s in (-1, 1):
        path_tube(f"{tag}_nock{s}", [tail + x * (s * .32 * u), tail + x * (s * .38 * u) - axis * (1.4 * u)],
                  .2 * u, "wood")
    # steel socket and leaf-shaped head; the blade is flat in the x-axis plane with a midrib ridge
    tube(tag + "_socket", socket + .6 * u, r_shaft * 1.25, r_shaft * 1.05,
         Matrix.Translation(head_base - axis * (.6 * u)) @ frame.to_4x4(), "steel", flat=1.0, seg=16, rings=1)
    leaf_blade(tag + "_head", head_base + axis * (socket * .5), axis, x, head_len - socket * .5, 1.9 * u, "steel",
               thick=.42 * u, widest=.38, rows=10, sharp_base=False)
    # three leaf fletchings: petiole on the shaft 17 cm from the tail, blade sweeping back to 1.5 cm, tip 2.6 cm out
    roll = R(entry.get("roll", 0))
    for i in range(3):
        a = roll + R(90 + i * 120)
        radial = math.cos(a) * x + math.sin(a) * z
        base = tail + axis * (17 * u) + radial * (r_shaft * .6)
        end = tail + axis * (1.5 * u) + radial * (2.6 * u)
        leaf_axis = end - base
        path_tube(f"{tag}_petiole{i}", [base - axis * (.8 * u), base], .16 * u, "arrow_leaf")
        leaf_blade(f"{tag}_fletch{i}", base, leaf_axis, radial, leaf_axis.length, 1.35 * u, "arrow_leaf",
                   thick=.16 * u, camber=-.35 * u, widest=.42, rows=14)
    # the vine: a thin tendril wound 3.5 times round the shaft, tapering to its tip, with two tiny leaves
    t0, t1, turns = .20, .84, 3.5
    pts = []
    for i in range(141):
        t = t0 + (t1 - t0) * i / 140
        ang = roll + i / 140 * turns * math.tau
        pts.append(tail + axis * (length * t) + (x * math.cos(ang) + z * math.sin(ang)) * (r_shaft + .17 * u))
    path_tube(tag + "_vine", pts, .17 * u, "arrow_vine", tip_radius=.06 * u, taper_power=3)
    for j, i in enumerate((45, 100)):
        p = pts[i]
        out = (p - (tail + axis * axis.dot(p - tail))).normalized()
        leaf_blade(f"{tag}_vine_leaf{j}", p, axis * .6 + out, out.cross(axis), 2.0 * u, .55 * u, "arrow_vine",
                   thick=.08 * u, widest=.45, rows=6)
    GEOMETRY[tag] = {"kind": "arrow", "design": "sylvaren_arrow", "tail": list(tail), "tip": list(tip),
                     "length": length, "head_base": list(head_base), "fletching": 3, "vine_turns": turns}


def build_longbow(b, tag):
    grip = Vector(b["grip"]) if "grip" in b else px2w(b["grip_px"], b.get("grip_z", 0))
    up = Vector(b.get("up", [0, 1, 0])).normalized()
    shot = Vector(b.get("shot", [1, 0, 0]))
    shot = (shot - shot.dot(up) * up).normalized()
    length, draw = b.get("length", 170), b.get("draw", 0)
    if length <= 0 or not 0 <= draw <= length * 0.5:
        raise ValueError("Bow length must be positive; draw must be 0..length/2")
    half = length / 2
    def profile(bend):
        # Integrate unit tangents: each limb keeps its exact arc length while bending.
        # The last 12% reverses curvature, ending with a slight forward-facing tip.
        back, height = 0.0, 0.0
        pts = [(back, height)]
        for i in range(96):
            t = (i + 0.5) / 96
            a = bend * t if t < .88 else bend * .88 * ((1 - t) / .12) - .12 * (1 - (1 - t) / .12)
            back += half / 96 * math.sin(a)
            height += half / 96 * math.cos(a)
            pts.append((back, height))
        return pts
    rest_profile = profile(.4)
    brace, rest_half_string = rest_profile[-1]
    rest_height = b.get("rest_height", 5) if draw else 0
    def string_depth(height):
        lo, hi = 0.0, length
        for _ in range(48):
            depth = (lo + hi) / 2
            total = math.hypot(height - rest_height, depth) + math.hypot(height + rest_height, depth)
            if total < 2 * rest_half_string:
                lo = depth
            else:
                hi = depth
        return (lo + hi) / 2
    lo, hi = .4, 2.4
    for _ in range(48):
        bend = (lo + hi) / 2
        back, height = profile(bend)[-1]
        if back + string_depth(height) < brace + draw:
            lo = bend
        else:
            hi = bend
    limb = profile((lo + hi) / 2) if draw else rest_profile
    tips = []
    for side in (-1, 1):
        pts = [grip + up * (side * height) - shot * back for back, height in limb]
        for i in range(len(pts) - 1):
            seg(f"{tag}_limb{side}_{i}", pts[i], pts[i + 1], 1.65 - i / 96,
                1.65 - (i + 1) / 96, "bow", flat=0.72)
        tips.append(pts[-1])
    path_tube(tag + "_grip", [grip - up * 6, grip + up * 6], 1.85, "bow")
    # The shaft passes beside the riser, not through the grip cylinder. The sign selects
    # the side of the bow; the nock stays on the string plane (as with a real side-rest bow).
    rest = grip + up * b.get("rest_height", 5) + up.cross(shot) * b.get("rest_side", 0)
    # At rest the string is a single straight line; at draw it has exactly two straight spans.
    nock = grip - shot * (brace + draw) + up * rest_height
    path_tube(tag + "_string", [tips[0], nock, tips[1]], b.get("string_radius", 0.23), "string")
    if b.get("leaves", True):
        for s, t in ((-1, 0.45), (1, 0.57), (1, 0.78)):
            back, height = limb[round(t * 96)]
            p = grip + up * (s * height) - shot * back
            leaf(f"{tag}_leaf{s}_{t}", p, p + shot * 8 + up * (s * 6), 2, "sprout", up.cross(shot))
    data = {"kind": "bow", "grip": list(grip), "tips": [list(p) for p in tips], "nock": list(nock),
            "rest": list(rest), "draw": draw, "length": length, "brace": brace,
            "string_length": sum((p - nock).length for p in tips), "rest_string_length": 2 * rest_half_string,
            "limb_arc_length": sum(math.dist(a, c) for a, c in zip(limb, limb[1:]))}
    GEOMETRY[tag] = data
    return data


def build_trajectory(t, tag):
    """Quadratic interpolation through start, middle (t=.5), end; analytic tangent."""
    a, m, b = [Vector(p) for p in t["points"]]
    c = 2 * m - (a + b) / 2
    def point(u):
        return (1 - u) ** 2 * a + 2 * u * (1 - u) * c + u * u * b
    path_tube(tag, [point(i / 128) for i in range(129)], t.get("radius", 0.25),
              "trajectory", t.get("dotted", False))
    if "arrow" in t:
        ar = t["arrow"]
        u = ar.get("t", 0.75)
        if not 0 <= u <= 1:
            raise ValueError("Trajectory arrow t must lie in [0,1]")
        tangent = (2 * (1 - u) * (c - a) + 2 * u * (b - c)).normalized()
        tip = point(u)
        build_arrow(tag + "_arrow", tip - tangent * ar.get("length", 78), tip, ar)
        GEOMETRY[tag] = {"kind": "trajectory", "points": t["points"], "t": u, "tangent": list(tangent)}


def build_tile(t, tag):
    centre = Vector(t["centre"])
    normal = Vector(t.get("normal", [0, 1, 0])).normalized()
    x = Vector(t.get("right", [1, 0, 0])).normalized()
    x = (x - x.dot(normal) * normal).normalized()
    z = x.cross(normal)
    half, thick = t.get("size", 65) / 2, t.get("thickness", 2)
    top = [centre + x * (a * half) + z * (b * half) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    mesh_part(tag, top + [p - normal * thick for p in top],
              [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], "tile")
    GEOMETRY[tag] = {"kind": "tile", "corners": [list(p) for p in top], "size": half * 2}


def build_trunk(t, tag):
    """An irregular, slightly leaning wood volume. Ridges are geometry, never bark textures."""
    centre = Vector(t.get("centre", [0, 0, 0]))
    height, radius = t.get("height", 100), t.get("radius", 24)
    lean = Vector(t.get("lean", [8, 0, 0]))
    vertices, rows, sides = [], 9, 20
    for row in range(rows):
        u = row / (rows - 1)
        for i in range(sides):
            angle = math.tau * i / sides
            # Shared angular ridges remain continuous along the section's height.
            r = radius * (1.04 - .12 * u + .065 * math.sin(angle * 5 + .4)
                          + .04 * math.cos(angle * 3 - .3) + .025 * math.sin(u * 8 + angle * 2))
            y = (u - .5) * height
            if row in (0, rows - 1):
                y += 1.6 * math.sin(angle * 3 + .8)
            vertices.append(centre + lean * (u - .5) + Vector((r * math.cos(angle), y, r * math.sin(angle))))
    faces = [tuple(reversed(range(sides))), tuple(range((rows - 1) * sides, rows * sides))]
    for row in range(rows - 1):
        for i in range(sides):
            faces.append((row * sides + i, row * sides + (i + 1) % sides,
                          (row + 1) * sides + (i + 1) % sides, (row + 1) * sides + i))
    mesh_part(tag, vertices, faces, "trunk")
    GEOMETRY[tag] = dict(kind="trunk", centre=list(centre), height=height, radius=radius,
                         bounds=[list(min(v[k] for v in vertices) for k in range(3)),
                                 list(max(v[k] for v in vertices) for k in range(3))])


def conform_vine(v, points):
    """Keep a binding tube outside its named figure, including wrists and bent knees.

    Move outward from the winding axis until the whole tube clears every evaluated
    body part. Inside/outside uses ray parity on disposable mesh copies; legacy meshes
    can have mixed winding, and their rendered shading is left unchanged.
    The original path is a minimum envelope; this only expands it at contact points.
    """
    bpy.context.view_layer.update()
    deps = bpy.context.evaluated_depsgraph_get()
    trees = []
    for ob, _ in OBJS:
        if ob.type != "MESH" or not ob.name.startswith(v["conform_to"] + "_"):
            continue
        evaluated = ob.evaluated_get(deps)
        mesh = evaluated.to_mesh()
        if not mesh.polygons:
            evaluated.to_mesh_clear()
            continue
        bm = bmesh.new()
        bm.from_mesh(mesh)
        bmesh.ops.transform(bm, matrix=ob.matrix_world, verts=bm.verts)
        lower = Vector([min(p.co[k] for p in bm.verts) for k in range(3)])
        upper = Vector([max(p.co[k] for p in bm.verts) for k in range(3)])
        trees.append((ob.name, BVHTree.FromBMesh(bm), lower, upper))
        bm.free()
        evaluated.to_mesh_clear()
    if not trees:
        raise ValueError("Vine conform_to must name an existing body")
    start, end = Vector(v["axis_start"]), Vector(v["axis_end"])
    result, clearance = [], []
    for i, original in enumerate(points):
        u = i / (len(points) - 1)
        axis_point = start.lerp(end, u)
        direction = (original - axis_point).normalized()
        radius = v.get("radius", 4) + (v.get("tip_radius", .45) - v.get("radius", 4)) * u ** v.get("taper_power", 8)
        p = original.copy()
        for _ in range(80):
            signed = []
            for object_name, tree, lower, upper in trees:
                hit, normal, _, distance = tree.find_nearest(p)
                if hit is None:
                    raise ValueError(f"No surface for {object_name} at vine point {i}: {list(p)}")
                crossings = 0
                if all(lower[k] <= p[k] <= upper[k] for k in range(3)):
                    ray = Vector((.371, .529, .763)).normalized()
                    origin = p.copy()
                    for _ in range(64):
                        location, _, _, _ = tree.ray_cast(origin, ray)
                        if location is None:
                            break
                        crossings += 1
                        origin = location + ray * .001
                signed.append(-distance if crossings % 2 else distance)
            gap = min(signed) - radius
            if p.length > 1000:
                raise ValueError(f"Vine clearance diverged at {i}, {trees[signed.index(min(signed))][0]}, {min(signed)}")
            if gap >= .5 - 1e-4:
                break
            p += direction * max(.25, .51 - gap)
        else:
            raise ValueError("Vine cannot clear its binding subject")
        result.append(p)
        clearance.append(gap)
    return result, min(clearance)


def build_dome(dm, tag):
    """Faceted ice dome as its facet edges only (so it never hides the figures inside): a hemisphere on the ground
    plane y = centre.y, rings of alternately offset vertices joined into triangles. half:"back" keeps the edges behind
    the centre (z <= centre.z), which reads as a dome around the figures without bars across them."""
    c, r = Vector(dm["centre"]), dm.get("radius", 200)
    n, elevs = dm.get("segments", 14), [0, 22, 44, 64, 80]
    rings = [[c + Vector((r * math.cos(R(e)) * math.cos(a), r * math.sin(R(e)), r * math.cos(R(e)) * math.sin(a)))
              for a in ((i + .5 * (k % 2)) * math.tau / n for i in range(n))] for k, e in enumerate(elevs)]
    top = c + Vector((0, r, 0))
    edges = []
    for k, ring_ in enumerate(rings):
        for i in range(n):
            edges.append((ring_[i], ring_[(i + 1) % n]))
            if k + 1 < len(rings):
                nxt = rings[k + 1]
                j = i if k % 2 == 0 else (i + 1) % n
                edges += [(ring_[i], nxt[i]), (ring_[i], nxt[(i - 1) % n] if k % 2 == 0 else nxt[j])]
            else:
                edges.append((ring_[i], top))
    keep = [(a, b) for a, b in edges if dm.get("half") != "back" or max(a.z, b.z) <= c.z + 1e-3]
    for i, (a, b) in enumerate(keep):
        path_tube(f"{tag}_edge{i}", [a, b], dm.get("edge_radius", 1.5), "ice")
    GEOMETRY[tag] = dict(kind="dome", centre=list(c), radius=r, edges=len(keep))


def build_helmet(tag, hc, H):
    """Open-faced cap helmet: the upper part of an ellipsoid a little larger than the skull, plus a nasal bar."""
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=32, v_segments=16, radius=1.0)
    bmesh.ops.scale(bm, vec=(9.4, 12.4, 10.8), verts=bm.verts)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.y < -0.5 + 2.2 * (v.co.z > 0)], context="VERTS")
    ob = link(tag, bm, Matrix.Translation(hc + H @ Vector((0, 1.2, -0.4))) @ H.to_4x4(), "helmet")
    mod = ob.modifiers.new("shell", "SOLIDIFY")
    mod.thickness = 0.8
    seg(tag + "_nasal", hc + H @ Vector((0, 4.5, 10.6)), hc + H @ Vector((0, -3.5, 10.4)), 1.0, 0.8, "helmet", flat=0.5)


def held_point(held, offset):
    """Fist centre of a body's hand: wrist + offset cm along the forearm direction."""
    j = WORLD_JOINTS[held["body"]]
    wr, el = Vector(j["wrist_" + held["side"]]), Vector(j["elbow_" + held["side"]])
    return wr + (wr - el).normalized() * offset, wr, el


def blade_frame(axis, flat_hint):
    side = axis.cross(Vector(flat_hint))
    if side.length < 1e-4:
        side = axis.cross(Vector((1, 0, 0)) if abs(axis.x) < .9 else Vector((0, 1, 0)))
    side.normalize()
    return side, side.cross(axis).normalized()   # edge direction, flat-face normal


def flat_blade(name, base, axis, side, normal, length, half_width, thick, group, leaf_shape=False):
    """Flat double-edged blade: a diamond section that tapers to a point (straight sword) or swells (leaf)."""
    rows = 8
    verts = []
    for i in range(rows + 1):
        t = i / rows
        if leaf_shape:
            w = half_width * math.sin(math.pi * min(1, t * 1.15)) if t < 1 else 0
        else:
            w = half_width * (1 - 0.25 * t) if t < 0.85 else half_width * 0.75 * (1 - t) / 0.15
        w = max(w, 0.05)
        c = base + axis * (length * t)
        verts += [c + side * w, c + normal * thick, c - side * w, c - normal * thick]
    faces = [(0, 1, 2, 3)[::-1], tuple(range(4 * rows, 4 * rows + 4))]
    for r in range(rows):
        for k in range(4):
            faces.append((r * 4 + k, r * 4 + (k + 1) % 4, (r + 1) * 4 + (k + 1) % 4, (r + 1) * 4 + k))
    return mesh_part(name, verts, faces, group)


def build_sword(s, tag, spear=False):
    axis = Vector(s.get("dir", [0, 1, 0])).normalized()
    grip = held_point(s["held_by"], s.get("palm_offset", 8))[0] if "held_by" in s else Vector(s["grip"])
    side, normal = blade_frame(axis, s.get("flat", [0, 0, 1]))
    if spear:
        length = s.get("length", 200)
        butt = grip - axis * (length * s.get("grip_at", 0.35))
        top = butt + axis * length
        seg(tag + "_shaft", butt, top, 1.6, 1.4, "hilt")
        flat_blade(tag + "_head", top - axis * 2, axis, side, normal, s.get("head", 28), 3.6, 0.9, "blade", True)
        GEOMETRY[tag] = dict(kind="spear", butt=list(butt), tip=list(top + axis * (s.get("head", 28) - 2)))
        return
    length = s.get("length", 80)
    guard = grip + axis * 8
    ellipsoid(tag + "_pommel", 2.6, 2.6, 2.6, Matrix.Translation(grip - axis * 9), "hilt")
    seg(tag + "_grip", grip - axis * 8, guard, 1.6, 1.6, "hilt")
    seg(tag + "_guard", guard - side * 11, guard + side * 11, 1.4, 1.4, "hilt")
    flat_blade(tag + "_blade", guard, axis, side, normal, length, 2.6, 0.6, "blade")
    GEOMETRY[tag] = dict(kind="sword", grip=list(grip), guard=list(guard), tip=list(guard + axis * length))


def build_round_shield(s, tag):
    normal = Vector(s.get("normal", [0, 0, 1])).normalized()
    radius = s.get("radius", 30)
    up = Vector(s.get("up", [0, 1, 0]))
    if "held_by" in s:   # strapped: the forearm lies flat behind the shield, so the face normal is kept square to it
        _, wr, el = held_point(s["held_by"], 0)
        fa = (wr - el).normalized()
        normal = (normal - normal.dot(fa) * fa).normalized()
        centre = (wr + el) / 2 + fa * s.get("slide", 3) + normal * s.get("offset", 6)
    else:
        centre = Vector(s["centre"])
    up = (up - up.dot(normal) * normal)
    up = up.normalized() if up.length > 1e-4 else normal.orthogonal().normalized()
    frame = Matrix((up.cross(normal), up, normal)).transposed().to_4x4()   # local Z = face normal
    seg_n, rings = 48, 6
    bm = bmesh.new()
    front, back = [], []
    for i in range(rings + 1):
        r = radius * i / rings
        dome = 4.0 * (1 - (i / rings) ** 2)
        front.append([bm.verts.new((r * math.cos(2 * math.pi * k / seg_n), r * math.sin(2 * math.pi * k / seg_n),
                                    1.2 + dome)) for k in range(seg_n)])
        back.append([bm.verts.new((r * math.cos(2 * math.pi * k / seg_n), r * math.sin(2 * math.pi * k / seg_n),
                                   -1.2 + dome)) for k in range(seg_n)])
    for loops, flip in ((front, False), (back, True)):
        for a, b in zip(loops, loops[1:]):
            for k in range(seg_n):
                f = (a[k], b[k], b[(k + 1) % seg_n], a[(k + 1) % seg_n])
                bm.faces.new(f[::-1] if flip else f)
    for k in range(seg_n):
        bm.faces.new((front[-1][k], back[-1][k], back[-1][(k + 1) % seg_n], front[-1][(k + 1) % seg_n]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    bm.normal_update()
    M = Matrix.Translation(centre) @ frame
    link(tag, bm, M, "round_shield")
    ellipsoid(tag + "_boss", radius * 0.2, radius * 0.2, radius * 0.14, M @ Matrix.Translation((0, 0, 5)), "boss")
    rim = [M @ Vector((radius * math.cos(2 * math.pi * k / 64), radius * math.sin(2 * math.pi * k / 64), 1.2))
           for k in range(65)]
    path_tube(tag + "_rim", rim, 1.3, "boss")
    GEOMETRY[tag] = dict(kind="round_shield", centre=list(centre), normal=list(normal), radius=radius)


def build_scene_parts(joints):
    for i, s in enumerate(SCENE.get("swords", [])):
        build_sword(s, s.get("name", f"sword{i}"))
    for i, s in enumerate(SCENE.get("spears", [])):
        build_sword(s, s.get("name", f"spear{i}"), spear=True)
    for i, s in enumerate(SCENE.get("round_shields", [])):
        build_round_shield(s, s.get("name", f"round_shield{i}"))
    for i, s in enumerate(SCENE.get("shields", [])):
        build_shield(s, s.get("name", f"shield{i}"))
    for i, t in enumerate(SCENE.get("trunks", [])):
        build_trunk(t, t.get("name", f"trunk{i}"))
    for i, v in enumerate(SCENE.get("vines", [])):
        tag = v.get("name", f"vine{i}")
        points = [Vector(p) for p in v["points"]]
        clearance = None
        if v.get("conform_to"):
            points, clearance = conform_vine(v, points)
        path_tube(tag, points, v.get("radius", 4), "vine",
                  tip_radius=v.get("tip_radius", .45), taper_power=v.get("taper_power", 8))
        GEOMETRY[tag] = dict(kind="vine", points=[list(p) for p in points], radius=v.get("radius", 4),
                             tip_radius=v.get("tip_radius", .45), body_clearance_cm=clearance)
    bows = {b.get("name", f"bow{i}"): build_longbow(b, b.get("name", f"bow{i}"))
            for i, b in enumerate(SCENE.get("longbows", []))}
    for i, a in enumerate(SCENE.get("arrows", [])):
        if "bow" in a:
            b = bows[a["bow"]]
            tail, rest = Vector(b["nock"]), Vector(b["rest"])
            tip = tail + (rest - tail).normalized() * a.get("length", 78)
        elif "tail" in a:
            tail, tip = Vector(a["tail"]), Vector(a["tip"])
        else:
            tail, tip = px2w(a["tail_px"], a.get("tail_z", 0)), px2w(a["tip_px"], a.get("tip_z", 0))
        if a.get("style") == "sylvaren":
            build_sylvaren_arrow(a.get("name", f"arrow{i}"), tail, tip, a)
        else:
            build_arrow(a.get("name", f"arrow{i}"), tail, tip, a)
    for i, a in enumerate(SCENE.get("sylvaren_arrows", [])):
        if "bow" in a:
            b = bows[a["bow"]]
            tail, rest = Vector(b["nock"]), Vector(b["rest"])
            tip = tail + (rest - tail).normalized() * a.get("length", 78)
        elif "tail" in a:
            tail, tip = Vector(a["tail"]), Vector(a["tip"])
        else:
            tail, tip = px2w(a["tail_px"], a.get("tail_z", 0)), px2w(a["tip_px"], a.get("tip_z", 0))
        build_sylvaren_arrow(a.get("name", f"sylvaren_arrow{i}"), tail, tip, a)
    for i, t in enumerate(SCENE.get("trajectories", [])):
        build_trajectory(t, t.get("name", f"trajectory{i}"))
    for i, t in enumerate(SCENE.get("tiles", [])):
        build_tile(t, t.get("name", f"tile{i}"))
    for i, t in enumerate(SCENE.get("impacts", [])):
        p, radius = Vector(t["centre"]), t.get("radius", 8)
        if t.get("disc"):
            ellipsoid(f"impact{i}", radius, .45, radius, Matrix.Translation(p), "tile")
        else:
            path_tube(f"impact{i}", [p + Vector((radius * math.cos(a * math.tau / 64), 0,
                                                radius * math.sin(a * math.tau / 64))) for a in range(65)],
                      t.get("tube_radius", .3), "trajectory")
        GEOMETRY[f"impact{i}"] = dict(kind="impact", centre=list(p), radius=radius, pixel=w2px(p))
    for i, t in enumerate(SCENE.get("lines", [])):
        path_tube(t.get("name", f"line{i}"), [Vector(p) for p in t["points"]], t.get("radius", 0.3),
                  t.get("group", "attack"), t.get("dotted", False))
    for i, s in enumerate(SCENE.get("sprouts", [])):
        p = Vector(s["root"])
        h = s.get("height", 9)
        q = p + Vector((0, h, 0))
        path_tube(f"sprout{i}", [p, q], 0.45, "sprout")
        for sign in (-1, 1):
            leaf(f"sprout{i}_leaf{sign}", p + Vector((0, h * 0.55, 0)),
                 q + Vector((sign * h * 0.7, h * 0.2, 2)), h * 0.27, "sprout")
    for i, dm in enumerate(SCENE.get("domes", [])):
        build_dome(dm, dm.get("name", f"dome{i}"))
    for i, c in enumerate(SCENE.get("cloaks", [])):
        ob = mesh_part(f"cloak{i}", c["vertices"], c["faces"], "cloak")
        mod = ob.modifiers.new("guide_thickness", "SOLIDIFY")
        mod.thickness = 0.5


def material(name, color, rough=0.62):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = rough
    return mat


def occluder(path, z, slope=(0.0, 0.0), pivot_px=None):
    """Full-frame holdout plane. It keeps its projection (orthographic camera) but may slope in depth: z at pivot_px,
    changing by slope[0] per cm to the right and slope[1] per cm up (a deck seen tilted away, for example)."""
    size, cm_px = SCENE["size"], SCENE["cm_px"]
    bpy.ops.mesh.primitive_plane_add(size=size / cm_px, location=(0, 0, 0))
    ob = bpy.context.active_object
    pv = px2w(pivot_px or [size / 2, size / 2])
    for vt in ob.data.vertices:
        vt.co.z = z + slope[0] * (vt.co.x - pv.x) + slope[1] * (vt.co.y - pv.y)
    mat = bpy.data.materials.new("hold_" + Path(path).stem)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = bpy.data.images.load(str(path))
    tex.interpolation = "Closest"
    mix = nt.nodes.new("ShaderNodeMixShader")
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    nt.links.new(tex.outputs["Alpha"], mix.inputs[0])
    nt.links.new(nt.nodes.new("ShaderNodeBsdfTransparent").outputs[0], mix.inputs[1])
    nt.links.new(nt.nodes.new("ShaderNodeHoldout").outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs["Surface"])
    ob.data.materials.append(mat)
    ob.visible_shadow = False
    ob.visible_diffuse = False
    ob.visible_glossy = False


def setup_scene():
    sc = bpy.context.scene
    size, cm_px = SCENE["size"], SCENE["cm_px"]
    sc.render.engine = "CYCLES"
    sc.cycles.samples = SCENE.get("samples", 48)
    sc.cycles.use_denoising = SCENE.get("denoise", True)
    sc.render.resolution_x = sc.render.resolution_y = size
    sc.render.film_transparent = True
    sc.view_settings.view_transform = "Standard"
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = size / cm_px
    cam.data.clip_end = 500
    cam.location = (0, 0, 150)
    if SCENE.get("camera"):
        cfg = SCENE["camera"]
        cam.data.type = cfg.get("type", "PERSP")
        cam.data.angle = R(cfg.get("fov", 40))
        cam.data.ortho_scale = cfg.get("ortho_scale", size / cm_px)
        cam.location = cfg["position"]
        forward = (Vector(cfg.get("look_at", [0, 0, 0])) - cam.location).normalized()
        right = forward.cross(Vector(cfg.get("world_up", [0, 1, 0]))).normalized()
        up = right.cross(forward)
        cam.rotation_euler = Matrix((right, up, -forward)).transposed().to_euler()
        cam.data.clip_end = 5000
    sc.collection.objects.link(cam)
    sc.camera = cam
    bpy.context.view_layer.update()
    key = bpy.data.objects.new("key", bpy.data.lights.new("key", "AREA"))
    key.data.energy, key.data.size = 38000, 35
    key.location = (-45, 45, 60)
    key.rotation_euler = (Vector((0, 0, 0)) - key.location).to_track_quat("-Z", "Y").to_euler()
    fill = bpy.data.objects.new("fill", bpy.data.lights.new("fill", "AREA"))
    fill.data.energy, fill.data.size = 4000, 60
    fill.location = (50, -30, 50)
    fill.rotation_euler = (Vector((0, 0, 0)) - fill.location).to_track_quat("-Z", "Y").to_euler()
    for ob in (key, fill):
        lighting_scale = SCENE.get("lighting_scale", 1)
        ob.location *= lighting_scale
        ob.data.energy *= lighting_scale ** 2
        ob.data.size *= lighting_scale
        sc.collection.objects.link(ob)
    world = bpy.data.worlds.new("w")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0.18, 0.18, 0.18, 1)
    sc.world = world
    if SCENE.get("steel"):
        # polished-steel lighting for the weapon: soft boxes seen only in reflections (camera-invisible), a bright cool
        # key from the upper-left, a jade bounce from the lower-right (the aura), a dim fill from above, black elsewhere,
        # so every facet of the metallic blade reads as a clean light or dark plane with a sharp highlight on the ridge
        # (orthographic view: a facet tilted up reflects the region above the camera axis, one tilted down the region
        # below it, so the boxes sit near the axis: bright above-left, jade below-right, a thin bright strip on the axis)
        for name, loc, size, col, power in (("box_key", (-22, 30, 70), 26, (1.0, 1.0, 1.0), 1.6),
                                             ("box_jade", (12, -34, 70), 30, (0.35, 1.0, 0.7), 0.35),
                                             ("box_ridge", (0, 0, 80), 4, (1.0, 1.0, 1.0), 12.0)):
            bpy.ops.mesh.primitive_plane_add(size=size, location=loc)
            ob = bpy.context.active_object
            ob.name = name
            ob.rotation_euler = (Vector((0, 0, 0)) - ob.location).to_track_quat("Z", "Y").to_euler()
            mat = bpy.data.materials.new(name)
            mat.use_nodes = True
            nt = mat.node_tree
            nt.nodes.clear()
            em = nt.nodes.new("ShaderNodeEmission")
            em.inputs[0].default_value = (*col, 1)
            em.inputs[1].default_value = power
            nt.links.new(em.outputs[0], nt.nodes.new("ShaderNodeOutputMaterial").inputs["Surface"])
            ob.data.materials.append(mat)
            ob.visible_camera = False
            ob.visible_shadow = False
            ob.visible_diffuse = False


def render(path):
    bpy.context.scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)


def main():
    global SCENE
    argv = sys.argv[sys.argv.index("--") + 1:]
    pose_path, out = Path(argv[0]).resolve(), Path(argv[1]).resolve()
    SCENE = json.loads(pose_path.read_text(encoding="utf-8"))
    bpy.ops.wm.read_factory_settings(use_empty=True)
    setup_scene()
    joints = {}
    for i, h in enumerate(SCENE.get("hands", [])):
        n0 = len(OBJS)
        build_hand(h, h.get("name", f"h{i}"), joints)
        mark_hold(n0, h)
    for i, k in enumerate(SCENE.get("kunai", [])):
        n0 = len(OBJS)
        ring = px2w(k["ring_px"], k.get("ring_z", 0.0))
        tip = px2w(k["tip_px"], k.get("ring_z", 0.0) + k.get("dz", 0.0))
        build_kunai(f"kunai{i}", ring, tip, k.get("roll", 0))
        mark_hold(n0, k)
    for i, b in enumerate(SCENE.get("bodies", [])):
        n0 = len(OBJS)
        build_body(b, b.get("name", f"body{i}"), joints)
        if b.get("group"):
            OBJS[n0:] = [(ob, b["group"]) for ob, _ in OBJS[n0:]]
        mark_hold(n0, b)
    build_scene_parts(joints)
    for o in SCENE.get("occluders", []):
        occluder((pose_path.parent / o["image"]).resolve(), o.get("z", 0.0), o.get("slope", (0.0, 0.0)), o.get("pivot_px"))
    clay = material("clay", (0.66, 0.64, 0.61))
    fixed = {g: material(g, c, r) for g, (c, r) in FIXED.items()}
    if SCENE.get("steel"):
        for g, rough in (("k_blade", 0.18), ("k_metal", 0.22)):
            b = fixed[g].node_tree.nodes["Principled BSDF"]
            b.inputs["Metallic"].default_value = 1.0
            b.inputs["Roughness"].default_value = rough
            b.inputs["Base Color"].default_value = (0.92, 0.93, 0.95, 1)
    hold = bpy.data.materials.new("holdout")
    hold.use_nodes = True
    hold.node_tree.nodes.clear()
    hold.node_tree.links.new(hold.node_tree.nodes.new("ShaderNodeHoldout").outputs[0],
                             hold.node_tree.nodes.new("ShaderNodeOutputMaterial").inputs["Surface"])
    for ob, g in OBJS:
        ob.data.materials.append(hold if ob.name in HOLD else fixed.get(g, clay))
    if "--no-render" not in argv:
        render(out)
    if "--color" in argv:
        mats = {g: material("c_" + g, c) for g, c in FINGER_COL.items()}
        for g, (metal, rough) in FINISH.items():
            b = mats[g].node_tree.nodes["Principled BSDF"]
            b.inputs["Metallic"].default_value, b.inputs["Roughness"].default_value = metal, rough
        for ob, g in OBJS:
            if g not in FIXED and ob.name not in HOLD:
                ob.data.materials[0] = mats[g]
        if "--no-render" not in argv:
            render(out.with_name(out.stem + "-color.png"))
    out.with_name(out.stem + "-joints.json").write_text(json.dumps(joints, indent=1), encoding="utf-8")
    out.with_name(out.stem + "-geometry.json").write_text(json.dumps({"world_joints": WORLD_JOINTS,
        "parts": GEOMETRY}, indent=2), encoding="utf-8")
    print("pose: exported geometry for" if "--no-render" in argv else "pose: wrote", out)


SCENE = {}
WORLD_JOINTS = {}
GEOMETRY = {}
if __name__ == "__main__":   # scripts/art/prop_turnaround.py imports the builders without running a pose file
    main()
