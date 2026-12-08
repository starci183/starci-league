"""Re-posed Blender guides for taunt, haste, stone-form, root, blind (owner 2026-12-06, spell.md "Poses and contact").
Each pose copies a real action: fencing lunge (haste), shield-wall kneel (stone-form), straining step held back
(root), two different flash recoils (blind), a planted sword-on-shield taunt with enemies standing back (taunt).
Writes art/spells/v2/<id>/guide/pose.json; render with scripts/art/pose.py. Usage: python _b_repose.py [id ...]
Body-relative coordinates: (r, u, f) = figure's right, height above the hip root, figure's forward (cm)."""
import json, math, os, sys
V = 'art/spells/v2'
def nz(v):
    l = math.sqrt(sum(a * a for a in v)) or 1; return [a / l for a in v]
def cross(a, b): return [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]]
def dot(a, b): return sum(x * y for x, y in zip(a, b))
def add(*vs): return [sum(v[i] for v in vs) for i in range(3)]
def mul(v, k): return [x * k for x in v]
def azt(v):
    v = nz(v); return [math.degrees(math.atan2(v[1], v[0])), math.degrees(math.asin(max(-1, min(1, v[2]))))]
def frame(up, front):
    """{"up","yaw"} for pose.py bframe so the part's up is `up` and its face points along `front`."""
    up = nz(up); z0 = add([0, 0, 1], mul(up, -up[2]))
    if dot(z0, z0) < 1e-6: z0 = add([1, 0, 0], mul(up, -up[0]))
    z0 = nz(z0); x0 = cross(up, z0); fp = add(front, mul(up, -dot(front, up)))
    return {"up": azt(up), "yaw": math.degrees(math.atan2(dot(fp, x0), dot(fp, z0)))}
def yawvec(deg):
    t = math.radians(deg); return [math.sin(t), 0, math.cos(t)]
class Fig:
    def __init__(s, name, x, y, z, yaw, enemy=False):
        s.n = name; s.root = [x, y, z]; s.yaw = yaw; t = math.radians(yaw)
        s.f = [math.sin(t), 0, math.cos(t)]; s.r = [-math.cos(t), 0, math.sin(t)]
        s.arms = {}; s.legs = {}; s.pel = (0, 0, 0); s.ch = (0, 0, 0); s.hd = (0, 0, 0)
    def W(s, r, u, f, rel=True):
        o = s.root if rel else [0, 0, 0]
        return [o[i] + r * s.r[i] + u * (i == 1) + f * s.f[i] for i in range(3)]
    def D(s, r, u, f): return nz(s.W(r, u, f, False))
    def part(s, fwd, side, turn):
        """Up vector leaned `fwd` deg forward and `side` deg toward the figure's right; face turned `turn` deg left."""
        front = yawvec(s.yaw + turn); right = [-front[2], 0, front[0]]
        a, b = math.radians(fwd), math.radians(side)
        up = nz(add(mul([0, 1, 0], math.cos(a) * math.cos(b)), mul(front, math.sin(a)), mul(right, math.sin(b))))
        return frame(up, front)
    def hand(s, fd, fist, palm_hint=(0, 0, 1)):
        fd = nz(fd); p = [palm_hint[i] - dot(palm_hint, fd) * fd[i] for i in range(3)]
        if dot(p, p) < 1e-3: p = [0, 1, 0]; p = [p[i] - dot(p, fd) * fd[i] for i in range(3)]
        c = [80, 95, 60] if fist else [12, 18, 8]
        return {"aim": {"fingers": fd, "palm": nz(p)}, "fingers": {k: {"curl": c} for k in ("index", "middle", "ring", "pinky")},
                "thumb": ({"abd": 30, "palmar": 50, "roll": -60, "curl": [30, 40]} if fist else {"abd": 35, "palmar": 20, "roll": -60, "curl": [8, 10]})}
    def arm(s, side, w, pole, fd, fist, palm=(0, 0, 1)):
        s.arms[side] = {"wrist": s.W(*w), "elbow_pole": s.W(*pole), "hand": s.hand(s.D(*fd), fist, palm)}
    def leg(s, side, r, f, y, pole, foot_turn=0, foot_down=0):
        """Ankle at (r, f) on the figure's ground, height y (absolute); foot along the figure forward turned
        foot_turn deg to the figure's left and pitched foot_down deg (toes down)."""
        a = s.W(r, 0, f); a[1] = y
        fv = yawvec(s.yaw + foot_turn); dd = math.radians(foot_down)
        fv = [fv[0] * math.cos(dd), -math.sin(dd), fv[2] * math.cos(dd)]
        s.legs[side] = {"ankle": a, "knee_pole": s.W(*pole), "foot": azt(fv), "planted": foot_down == 0}
    def out(s):
        return {"name": s.n, "body_type": "male", "helmet": True, "root": s.root,
                "pelvis": s.part(*s.pel), "chest": s.part(*s.ch), "head": s.part(*s.hd),
                "arms": s.arms, "legs": s.legs}
def scene(id, figs, swords=(), shields=(), spears=(), arrows=(), cam=((40, 175, 560), (28, 112, 0)), free_swords=(), fov=33):
    d = {"size": 1024, "cm_px": 3, "samples": 32, "lighting_scale": 4,
         "camera": {"type": "PERSP", "fov": fov, "position": list(cam[0]), "look_at": list(cam[1])},
         "bodies": [f.out() for f in figs]}
    if swords: d["swords"] = [{"name": "sw_" + b, "held_by": {"body": b, "side": sd}, "dir": dr, "length": L, "flat": fl}
                              for b, sd, dr, L, fl in swords]
    if shields: d["round_shields"] = [{"name": "sh_" + b, "held_by": {"body": b, "side": sd}, "normal": nm, "radius": r}
                                      for b, sd, nm, r in shields]
    if spears: d["spears"] = [{"name": "sp_" + b, "held_by": {"body": b, "side": sd}, "dir": dr, "length": L, "grip_at": g}
                              for b, sd, dr, L, g in spears]
    if free_swords: d.setdefault("swords", []).extend(free_swords)
    if arrows: d["arrows"] = [{"tail": t, "tip": p, "vine": False} for t, p in arrows]
    p = f"{V}/{id}/guide"; os.makedirs(p, exist_ok=True)
    json.dump(d, open(p + "/pose.json", "w"), indent=1)

want = set(sys.argv[1:]) or {"haste", "taunt", "stone-form", "root", "blind"}

# haste: a fencing lunge (front shin vertical, knee over ankle, thigh near level, back leg straight, back foot flat
# and turned out, torso upright with a slight forward lean, sword arm extended at shoulder height, rear arm back low).
if "haste" in want:
    h = Fig("a", 10, 66, 0, 72)
    h.pel = (6, 0, 0); h.ch = (12, 0, 0); h.hd = (-4, 0, 0)
    h.leg("right", 9, 46, 8, (9, -12, 80))                       # front: ankle under the knee
    h.leg("left", -9, -70, 8, (-9, -40, 10), foot_turn=30)        # back: nearly straight, foot turned out flat
    h.arm("right", (10, 48, 56), (25, 30, 25), (0.05, 0.05, 1), True)
    h.arm("left", (-18, 24, -40), (-30, 50, -20), (0, -0.4, -1), False, (0, -1, 0))
    scene("haste", [h], swords=[("a", "right", h.D(0.02, 0.02, 1), 78, [0, 0, 1])],
          cam=((10, 175, 390), (40, 78, 0)))

def toward(f, target, du=0):
    """Unit world direction from figure f's chest (hip root + 40 cm) to a world point."""
    c = add(f.root, [0, 40, 0]); return nz(add(target, [0, du, 0], mul(c, -1)))

# taunt: the hero plants a wide stance (left foot forward), holds his round shield out on his left forearm and bangs
# the flat of his sword on its face; three enemies stand well back, turn to him and point weapons at him, none touch.
if "taunt" in want:
    h = Fig("h", -70, 90, 110, 58)
    h.pel = (4, 0, 10); h.ch = (6, 0, 0); h.hd = (-4, 0, 0)
    h.leg("left", -12, 34, 8, (-12, 50, 90))
    h.leg("right", 14, -32, 8, (14, 50, 10), foot_turn=-35)
    h.arm("left", (-5, 34, 22), (-40, 30, 45), (0.87, 0.05, -0.48), True)
    # sword laid flat across the shield face, 7 cm in front of the face plane (shield centre/normal read from the
    # geometry export: c=(-37,124,116), n=(0.62,0,0.79)); the fist sits off the shield's right rim
    sdir = [0.75, 0.30, -0.59]; grip = [-81.9, 131.9, 160.2]
    h.arms["right"] = {"wrist": [-89.7, 130.2, 159.0], "elbow_pole": [-110, 110, 150],
                       "hand": h.hand([0.97, 0.21, 0.14], True, (0, -1, 0))}
    free = [{"name": "sw_h", "grip": grip, "dir": sdir, "length": 78, "flat": [0.62, 0, 0.79]}]
    chest = add(h.root, [0, 40, 0])
    es = []; spears = []; swords = []
    # e0: spear levelled in both hands at the hip, left foot forward, aimed at the hero's chest
    face = lambda x, z: math.degrees(math.atan2(-70 - x, 110 - z))
    e0 = Fig("e0", 150, 92, -30, face(150, -30))
    e0.pel = (4, 0, 0); e0.ch = (8, 0, 20); e0.hd = (-3, 0, 20)
    e0.leg("left", -12, 30, 8, (-12, 50, 80)); e0.leg("right", 12, -34, 8, (12, 50, 10), foot_turn=-30)
    e0.arm("right", (14, 8, -4), (40, 10, -30), (0.2, 0, 1), True)
    e0.arm("left", (-4, 18, 32), (-40, -10, 0), (0.2, 0, 1), True, (0, -1, 0))
    d0 = nz(add(e0.arms["left"]["wrist"], mul(e0.arms["right"]["wrist"], -1)))
    spears.append(("e0", "right", d0, 210, 0.3))
    # e1: sword arm thrust straight out at the hero, round shield up on the left arm, standing square
    e1 = Fig("e1", 240, 92, -190, face(240, -190) + 10)
    e1.ch = (2, 0, 0); e1.hd = (0, 0, 0)
    e1.leg("left", -14, 14, 8, (-14, 50, 60)); e1.leg("right", 14, -12, 8, (14, 50, 60), foot_turn=-20)
    d1 = toward(e1, chest, 90)
    e1.arm("right", (12, 62, 44), (40, 40, 0), (0.2, 0.5, 1), True, (0, 0, -1))
    e1.arm("left", (-28, 14, 16), (-50, 10, -10), (0.2, 0.3, 1), True)
    swords.append(("e1", "right", d1, 78, [0, 1, 0]))
    # e2: spear raised overhand in the right hand, point tilted down at the hero, left hand pointing at him
    e2 = Fig("e2", 310, 92, -20, face(310, -20) + 15)
    e2.ch = (-4, 8, 0); e2.hd = (0, 0, 0)
    e2.leg("left", -10, 24, 8, (-10, 50, 70)); e2.leg("right", 14, -26, 8, (14, 50, 20), foot_turn=-25)
    d2 = toward(e2, chest, -10)
    e2.arm("right", (22, 54, 2), (40, 30, -30), (0, 0.3, 1), True)
    e2.arm("left", (-12, 46, 50), (-40, 30, 10), (0.1, 0.1, 1), False, (0, -1, 0))
    spears.append(("e2", "right", d2, 200, 0.45))
    scene("taunt", [h, e0, e1, e2], swords=swords, shields=[("h", "left", h.D(0.55, 0, 1), 32), ("e1", "left", e1.D(0, 0, 1), 26)],
          spears=spears, cam=((70, 185, 760), (95, 100, -40)), free_swords=free, fov=40)

def shield_of(id, name):
    """Centre and face normal of a strapped shield from the last geometry export (run pose.py --no-render first)."""
    try: g = json.load(open(f"{V}/{id}/guide/guide-geometry.json"))["parts"][name]
    except Exception: return None
    return g["centre"], g["normal"], g["radius"]

# stone-form: a real shield-wall kneel. Right knee and shin on the ground, toes tucked; left foot planted forward with
# the shin near vertical; torso leaned well forward with the left shoulder behind the shield; the round shield on the
# left forearm stands on its lower rim in front of him; sword low at his right side. Arrows STOP on the shield face.
if "stone-form" in want:
    k = Fig("a", 20, 50, 0, 52)
    k.pel = (15, 0, 0); k.ch = (36, 0, 0); k.hd = (10, 0, 0)
    k.leg("left", -11, 26, 8, (-11, 0, 90))
    k.leg("right", 11, -46, 16, (11, -60, 10), foot_down=50)
    k.arm("left", (-2, 4, 46), (-30, 0, 60), (0.9, 0.1, -0.4), True)
    k.arm("right", (26, 14, 22), (40, 0, -10), (0.1, 1, 0.3), True)
    arrows = []
    sh = shield_of("stone-form", "sh_a")
    if sh:
        c, n, rad = sh; up = [0, 1, 0]; a = nz(cross(up, n))
        inc = nz(add(n, [0, 0.35, 0]))          # arrows came down from the upper right, along -inc
        for (sa, su, ln) in ((-10, 18, 75), (14, 4, 75), (-4, -14, 40)):   # the last one snapped short
            tip = add(c, mul(n, 4.5), mul(a, sa), mul(up, su))
            arrows.append((add(tip, mul(nz(add(inc, mul(a, sa * 0.004))), ln)), tip))
    scene("stone-form", [k], swords=[("a", "right", k.D(0.15, 1, -0.2), 75, [0, 0, 1])],
          shields=[("a", "left", k.D(0.35, 0, 1), 42)], arrows=arrows, cam=((-10, 150, 430), (35, 58, 0)))

# root: a real "step but held" stride. Front (left) foot planted ahead with the knee over it, back (right) foot
# behind on its toes, heel lifted, held in place; hips and chest lean forward together (no twist), the front arm
# reaches ahead for balance, the sword arm swings back low; head down, looking at his held foot's direction ahead.
if "root" in want:
    a = Fig("a", 20, 86, 0, 66)
    a.pel = (10, 0, 0); a.ch = (22, 0, 0); a.hd = (12, 0, 0)
    a.leg("left", -10, 40, 8, (-10, 0, 90))
    a.leg("right", 10, -44, 13, (10, -30, 40), foot_down=38)
    a.arm("left", (-20, 30, 52), (-45, 30, 10), (0.1, 0.1, 1), False, (0, -1, 0))
    a.arm("right", (26, 10, -16), (45, 30, 0), (0.2, -0.5, -1), True)
    scene("root", [a], swords=[("a", "right", a.D(0.25, -0.35, -1), 75, [0, 0, 1])],
          cam=((10, 150, 440), (35, 80, 0)))

# blind: two DIFFERENT recoils from a flash ahead. a: turns his head away to his right and down, left forearm thrown
# up across the visor, body twisting away from the flash with the weight on the back foot, sword arm low and wide.
# b: stumbles back a step: torso leaning back over the back foot, front foot lifting, right palm pressed over his
# eyes, the left arm (sword) flung out wide and low for balance.
if "blind" in want:
    b1 = Fig("a", -40, 90, 20, 50)
    b1.pel = (-4, 0, -10); b1.ch = (-8, 4, -25); b1.hd = (18, 10, -70)
    b1.leg("left", -14, 22, 8, (-14, 50, 70)); b1.leg("right", 16, -26, 8, (16, 50, 20), foot_turn=-30)
    # forearm level across the front of the visor (world cm, from the head joint of the last export)
    b1.arms["left"] = {"wrist": [-58, 160, 32], "elbow_pole": [-25, 170, 60], "hand": b1.hand([-0.94, 0.1, -0.2], True, (0, 0, -1))}
    b1.arm("right", (36, 0, 12), (50, 20, -20), (0.4, -0.5, 1), True)
    b2 = Fig("b", 115, 92, -50, -72)
    b2.pel = (-10, 0, 0); b2.ch = (-22, -4, 15); b2.hd = (-10, 0, 25)
    b2.leg("right", 14, -30, 8, (14, 50, 60), foot_turn=-25)
    b2.leg("left", -12, 26, 20, (-12, 50, 80), foot_down=-25)
    # palm pressed flat over the eyes, fingers up, palm toward the face (eyes at ~(125, 159, -51))
    b2.arms["right"] = {"wrist": [122.5, 150, -47], "elbow_pole": [105, 125, -20],
                        "hand": b2.hand([0.15, 1, 0.1], False, (0.73, 0, -0.68))}
    b2.arm("left", (-46, 20, -6), (-50, 60, -30), (-1, -0.3, 0.1), True)
    scene("blind", [b1, b2], swords=[("a", "right", b1.D(0.6, -0.6, 0.5), 78, [0, 0, 1]),
                                     ("b", "left", b2.D(-1, -0.25, -0.2), 78, [0, 0, 1])],
          cam=((30, 160, 560), (40, 95, -20)))
