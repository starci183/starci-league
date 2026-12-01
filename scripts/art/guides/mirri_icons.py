"""Claude's frames for Mirri's 4 skill icons v2 (docs/ART.md 2 + 6, owner 2026-11-30: four ideas, four shape languages).

p Afterimage  (vertical stack): one violet glass spell-shard pointing UP and 3 IDENTICAL afterimage copies below it on the
              same vertical axis at equal steps (stored echoes), fading. Same outline, translated only.
q Hex Palm    (radial): an open palm (no claws) seen from the front, fingers on equal fan angles, and a REGULAR hexagon
              sigil (60-degree spokes, inner hexagon turned 30 degrees) on a plane tilted toward the viewer, centred on the palm.
e Mirror Feast (diagonal): THE mirror (same 3D model as common/mirror) at lower-left, its glass facing the upper-right;
              one straight 3D beam along the glass normal to the target off-frame; identical life motes on the beam,
              shrinking with distance (perspective), flowing back into the glass.
r Copycat     (bilateral): a vertical mirror seam in the middle; an asymmetric orange foreign spell-flame on the left and
              its EXACT reflection (x -> 1024 - x) in violet on the right.
Writes <out>/<slot>-guide.png and <slot>-guide.json. Usage: python scripts/art/guides/mirri_icons.py <out_dir>"""
import json
import math
import os
import sys

from PIL import Image, ImageDraw, ImageFont

OUT = sys.argv[1]
W = 1024
PAPER, GUIDE, INK, ACC, ACC2, LIFE = (244, 239, 230), (178, 168, 152), (50, 44, 38), (150, 70, 200), (205, 140, 40), (200, 60, 110)
font = ImageFont.truetype("C:/Windows/Fonts/arial.ttf", 15)


def base(label):
    img = Image.new("RGB", (W, W), PAPER)
    d = ImageDraw.Draw(img)
    d.line([(40, 40), (95, 95)], fill=INK, width=3)
    d.polygon([(104, 104), (86, 97), (97, 86)], fill=INK)
    d.text((30, 16), "light", fill=INK, font=font)
    d.text((W - 10 - 7 * len(label), W - 24), label, fill=GUIDE, font=font)
    return img, d


def dashed(d, a, b, color, width=2, n=40):
    for s in range(0, n, 2):
        d.line([(a[0] + (b[0] - a[0]) * s / n, a[1] + (b[1] - a[1]) * s / n),
                (a[0] + (b[0] - a[0]) * (s + 1) / n, a[1] + (b[1] - a[1]) * (s + 1) / n)], fill=color, width=width)


def save(img, data, slot):
    img.save(os.path.join(OUT, f"{slot}-guide.png"))
    json.dump(data, open(os.path.join(OUT, f"{slot}-guide.json"), "w"), indent=1)


def shard(c, length, width, ang):
    """A long faceted shard: tip, shoulders at 30% from the tip, tail; returned as a closed polygon + its ridge."""
    ux, uy = math.cos(ang), math.sin(ang)
    vx, vy = -uy, ux
    tip = (c[0] + ux * length * 0.5, c[1] + uy * length * 0.5)
    tail = (c[0] - ux * length * 0.5, c[1] - uy * length * 0.5)
    sh = (c[0] + ux * length * 0.2, c[1] + uy * length * 0.2)
    left = (sh[0] + vx * width / 2, sh[1] + vy * width / 2)
    right = (sh[0] - vx * width / 2, sh[1] - vy * width / 2)
    return [tip, left, tail, right, tip], [tip, tail]


# ---------------------------------------------------------------- P: vertical stack of identical echoes
def p_guide():
    """v2 (owner 2026-11-30: the thin vertical stack was weak at 64 px): bigger, wider, on the diagonal from the lower-right to
    the upper-left (E owns the other diagonal). The real shard's tip points to the upper-left; 3 identical echoes step back
    along the same axis toward the lower-right, translated only."""
    img, d = base("P Afterimage: diagonal stack, identical echoes")
    ang = math.radians(-135)  # screen angle of the tip direction: up-left
    ux, uy = math.cos(ang), math.sin(ang)
    tip = (175, 175)
    L, Wd, step = 560, 250, 135
    a0 = (tip[0] - ux * 40, tip[1] - uy * 40)
    a1 = (tip[0] - ux * (L + 3 * step + 60), tip[1] - uy * (L + 3 * step + 60))
    d.line([(tip[0] + ux * 200, tip[1] + uy * 200), a1], fill=ACC2, width=2)
    shapes = []
    for k in range(3, -1, -1):  # draw the faintest first; k = 0 the real shard
        c = (tip[0] - ux * (L / 2 + k * step), tip[1] - uy * (L / 2 + k * step))
        poly, ridge = shard(c, L, Wd, ang)
        col = ACC if k == 0 else (190, 150, 220)
        d.line(poly, fill=col, width=3 if k == 0 else 2)
        d.line(ridge, fill=GUIDE, width=1)
        shapes.append({"k": k, "alpha": [1.0, 0.55, 0.35, 0.2][k], "centre": c, "outline": poly, "ridge": ridge})
    shapes.sort(key=lambda s_: s_["k"])
    save(img, {"slot": "p", "axis_angle_deg": -135, "tip": tip, "shard_len": L, "shard_width": Wd, "step": step, "shapes": shapes}, "p")


# ---------------------------------------------------------------- Q: open palm + regular hexagon on a tilted plane
def q_guide():
    """v2 (owner 2026-11-30: the pattern only; the palm is a free part Codex composes): a REGULAR hexagon sigil (outer
    hexagon, inner hexagon turned 30 degrees, 6 spokes at 60 degrees) on a plane tilted 25 degrees and turned 12 degrees,
    big and slightly off-centre toward the upper-right so the palm silhouette can thrust from the lower-left."""
    img, d = base("Q Hex Palm: regular hexagon sigil (pattern)")
    c = (530, 500)
    tilt, spin = 0.0, 0.0  # frontal: the sigil faces the viewer like the palm, so it reads exactly regular
    R1, R2 = 380, 235

    def onplane(r, a):
        x, y = r * math.cos(a + spin), r * math.sin(a + spin) * math.cos(tilt)
        return (c[0] + x, c[1] - y)

    hex1 = [onplane(R1, math.pi / 2 + i * math.pi / 3) for i in range(7)]
    hex2 = [onplane(R2, math.pi / 2 + math.pi / 6 + i * math.pi / 3) for i in range(7)]
    d.line([onplane(R1, 2 * math.pi * i / 180) for i in range(181)], fill=GUIDE, width=1)
    d.line(hex1, fill=ACC, width=3)
    d.line(hex2, fill=ACC, width=2)
    spokes = []
    for i in range(6):
        e = onplane(R1, math.pi / 2 + i * math.pi / 3)
        dashed(d, c, e, ACC2, 2, 30)
        spokes.append({"angle_deg": 90 + 60 * i, "tip": e})
    save(img, {"slot": "q", "centre": c, "tilt_deg": 0, "spin_deg": 0, "R_outer": R1, "R_inner": R2,
               "hex_outer": hex1, "hex_inner": hex2, "spokes_60": spokes}, "q")


# ---------------------------------------------------------------- E: the mirror (common model) + straight beam in 3D
GA, GB = 0.46, 0.72
ROLL_DEG = float(os.environ.get('ROLL', '-20'))
RA, RB = GA + 0.11, GB + 0.11
NECK, HANDLE, CREST = -RB, 0.95, RB + 0.09


def rot(p, yaw, pitch, roll):
    x, y, z = p
    cr, sr = math.cos(roll), math.sin(roll)
    x, y = x * cr - y * sr, x * sr + y * cr
    cy_, sy = math.cos(yaw), math.sin(yaw)
    x, z = x * cy_ + z * sy, -x * sy + z * cy_
    cp, sp = math.cos(pitch), math.sin(pitch)
    y, z = y * cp - z * sp, y * sp + z * cp
    return (x, y, z)


def e_guide():
    img, d = base("E Mirror Feast: diagonal, mirror + straight beam")
    # the beam direction in 3D (x right, y up, z toward the viewer): to the upper-right, slightly toward us, so the glass
    # faces the viewer at a slant and motes far along the beam (near the foe) are nearer and larger.
    bd = (1.0, 0.75, 0.9)
    bn = math.sqrt(sum(v * v for v in bd))
    bd = tuple(v / bn for v in bd)
    yaw = math.asin(bd[0])
    pitch = math.atan2(-bd[1] / math.cos(yaw), bd[2] / math.cos(yaw))
    roll = math.radians(ROLL_DEG)
    CAM, S0 = 5.0, 300
    origin = (330, 560)

    def P(p):
        x, y, z = rot(p, yaw, pitch, roll)
        k = S0 * CAM / (CAM - z)
        return (origin[0] + x * k, origin[1] - y * k)

    def Pw(q):
        k = S0 * CAM / (CAM - q[2])
        return (origin[0] + q[0] * k, origin[1] - q[1] * k)

    el = lambda a, b, z: [P((a * math.cos(2 * math.pi * i / 96), b * math.sin(2 * math.pi * i / 96), z)) for i in range(97)]
    d.line(el(RA, RB, -0.035), fill=GUIDE, width=1)
    rim, glass = el(RA, RB, 0.035), el(GA, GB, 0.014)
    d.line(rim, fill=ACC, width=3)
    d.line(glass, fill=ACC, width=2)
    knob, crest = P((0, NECK - HANDLE, 0)), P((0, CREST, 0))
    for y, r in ((NECK - 0.03, 0.085), (NECK - 0.42, 0.07), (NECK - HANDLE + 0.06, 0.08)):
        d.line([P((r * math.cos(2 * math.pi * i / 40), y, r * math.sin(2 * math.pi * i / 40))) for i in range(41)], fill=INK, width=2)
    d.line([P((0.042, NECK, 0)), P((0.042, NECK - HANDLE, 0))], fill=INK, width=2)
    d.line([P((-0.042, NECK, 0)), P((-0.042, NECK - HANDLE, 0))], fill=INK, width=2)
    dashed(d, knob, crest, ACC2, 2, 50)
    g0 = rot((0, 0, 0.014), yaw, pitch, roll)
    nd = rot((0, 0, 1.0), yaw, pitch, roll)  # == bd: the glass faces the foe
    beam_pts = [Pw(tuple(g0[j] + nd[j] * i * 0.1 for j in range(3))) for i in range(41)]
    d.line(beam_pts, fill=ACC2, width=2)
    motes = []
    for t in (0.55, 0.95, 1.35, 1.75):  # identical motes at equal 3D spacing: larger as they come nearer the viewer
        q = tuple(g0[j] + nd[j] * t for j in range(3))
        s = Pw(q)
        k = S0 * CAM / (CAM - q[2]) * 0.07
        poly = [(s[0], s[1] - k * 1.5), (s[0] + k, s[1]), (s[0], s[1] + k * 1.5), (s[0] - k, s[1]), (s[0], s[1] - k * 1.5)]
        d.line(poly, fill=LIFE, width=2)
        motes.append({"t": t, "centre": s, "half_width": k, "outline": poly})
    ctr = P((0, 0, 0.014))
    d.line([(ctr[0] - 10, ctr[1]), (ctr[0] + 10, ctr[1])], fill=INK, width=2)
    d.line([(ctr[0], ctr[1] - 10), (ctr[0], ctr[1] + 10)], fill=INK, width=2)
    d.text((620, 900), "motes flow BACK along the beam into the glass", fill=INK, font=font)
    save(img, {"slot": "e", "beam_dir_3d": bd, "mirror_pose_deg": [math.degrees(yaw), math.degrees(pitch), ROLL_DEG], "rim": rim[::2], "glass": glass[::2], "axis": [knob, ctr, crest],
               "beam": beam_pts[::4], "motes": motes, "glass_centre": ctr}, "e")


# ---------------------------------------------------------------- R: bilateral reflection across a vertical seam
def r_guide():
    img, d = base("R Copycat: bilateral, exact reflection")
    seam = 512
    d.line([(seam - 10, 60), (seam - 10, 964)], fill=GUIDE, width=1)
    d.line([(seam + 10, 60), (seam + 10, 964)], fill=GUIDE, width=1)
    d.line([(seam, 40), (seam, 984)], fill=ACC2, width=3)
    # an asymmetric spell-flame leaning left: three tongues of different heights + a curled base
    c = (290, 560)
    pts = [(0, 230), (-120, 130), (-150, -20), (-110, -150), (-60, -60), (-50, -260), (10, -120), (40, -330),
           (90, -150), (130, -200), (140, -40), (120, 120), (60, 210), (0, 230)]
    left = [(c[0] + x, c[1] + y) for x, y in pts]  # screen y down: negative y = the tongues rise
    right = [(2 * seam - x, y) for x, y in left]
    d.line(left, fill=(220, 120, 40), width=3)
    d.line(right, fill=ACC, width=3)
    for a, b in zip(left[::3], right[::3]):  # reflection ties: horizontal, equal distance to the seam
        dashed(d, a, b, (225, 218, 205), 1, 30)
    d.text((80, 900), "original (orange, foreign)", fill=INK, font=font)
    d.text((640, 900), "exact mirror copy (violet)", fill=INK, font=font)
    save(img, {"slot": "r", "seam_x": seam, "original": left, "copy": right}, "r")


os.makedirs(OUT, exist_ok=True)
p_guide()
q_guide()
e_guide()
r_guide()
print("icon guides in", OUT)
