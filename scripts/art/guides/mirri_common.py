"""Claude's frames for Mirri's common sheets (docs/ART.md 1b + 2, owner 2026-11-30).

mirror: her hand mirror, the one shared prop (she is a pure spellcaster, no weapon). ONE rigid 3D model is built and
  projected four times by a real perspective camera: a TRUE ellipse glass and rim (the oval is an ellipse on the mirror
  plane, so every view is its exact projection), one straight handle axis from the knob through the neck and the glass
  centre to the crest, collars at fixed stations. Views: front, edge, three-quarter, foreshortened.
face: six head boxes (3 views + 3 expressions) at one head size, with a shared eye line per row and a centre line.
outfit: front and back stand at one height (8.5 heads incl. hat + ears), shared head/chin/shoulder/waist/knee/sole lines.

Writes <out>/{mirror,face,outfit}-guide.png and -guide.json (every computed point).
Usage: python scripts/art/guides/mirri_common.py <out_dir>"""
import json
import math
import os
import sys

from PIL import Image, ImageDraw, ImageFont

OUT = sys.argv[1]
W, H = 1536, 1024
PAPER, GUIDE, INK, ACC, ACC2 = (244, 239, 230), (178, 168, 152), (50, 44, 38), (150, 70, 200), (205, 140, 40)
font = ImageFont.truetype("C:/Windows/Fonts/arial.ttf", 15)


def light_arrow(d):
    d.line([(40, 40), (95, 95)], fill=INK, width=3)
    d.polygon([(104, 104), (86, 97), (97, 86)], fill=INK)
    d.text((30, 16), "light", fill=INK, font=font)


def dashed(d, a, b, color, width=2, n=40):
    for s in range(0, n, 2):
        d.line([(a[0] + (b[0] - a[0]) * s / n, a[1] + (b[1] - a[1]) * s / n),
                (a[0] + (b[0] - a[0]) * (s + 1) / n, a[1] + (b[1] - a[1]) * (s + 1) / n)], fill=color, width=width)


# ---------------------------------------------------------------- mirror: one rigid model, four projections
# Model units: x right, y up (the axis), z out of the glass. Proportions follow card.jpg (a tall oval, ~1.55:1).
GA, GB = 0.46, 0.72          # glass ellipse semi-axes
RA, RB = GA + 0.11, GB + 0.11  # outer rim ellipse (the carved silver band lies between glass and rim)
DEPTH = 0.035                # half thickness of the frame
NECK = -RB                   # where the handle leaves the rim, on the axis
HANDLE = 0.95                # handle length below the rim
CREST = RB + 0.09            # small crest finial on the axis above the rim
# collars on the handle: (station y, radius); the shaft between them has radius SHAFT
SHAFT = 0.042
COLLARS = [(NECK - 0.03, 0.085), (NECK - 0.42, 0.07), (NECK - HANDLE + 0.06, 0.08)]
KNOB = NECK - HANDLE         # end of the handle (a small rounded knob ends here)
CAMD = 7.0                   # camera distance (units); mild perspective
SCALE = 292                  # px per unit at the object centre


def rot(p, yaw, pitch, roll):
    x, y, z = p
    cr, sr = math.cos(roll), math.sin(roll)
    x, y = x * cr - y * sr, x * sr + y * cr
    cy_, sy = math.cos(yaw), math.sin(yaw)
    x, z = x * cy_ + z * sy, -x * sy + z * cy_
    cp, sp = math.cos(pitch), math.sin(pitch)
    y, z = y * cp - z * sp, y * sp + z * cp
    return (x, y, z)


MID = (CREST + KNOB) / 2  # the model's vertical middle sits on the column's centre line


def projector(cx, cy, yaw, pitch, roll):
    def P(p):
        x, y, z = rot((p[0], p[1] - MID, p[2]), yaw, pitch, roll)
        k = SCALE * CAMD / (CAMD - z)
        return (cx + x * k, cy - y * k)
    return P


def ellipse3(a, b, z, n=96, y0=0.0):
    return [(a * math.cos(2 * math.pi * i / n), y0 + b * math.sin(2 * math.pi * i / n), z) for i in range(n + 1)]


def ring3(y, r, n=48):
    return [(r * math.cos(2 * math.pi * i / n), y, r * math.sin(2 * math.pi * i / n)) for i in range(n + 1)]


def mirror_guide():
    img = Image.new("RGB", (W, H), PAPER)
    d = ImageDraw.Draw(img)
    views = [("front", 0, 0, 0), ("edge", 90, 0, 0), ("three-quarter", 42, -8, 9), ("foreshortened", 24, 62, 0)]
    data = {"canvas": [W, H], "model": {"glass_ab": [GA, GB], "rim_ab": [RA, RB], "depth": DEPTH, "handle": HANDLE,
            "crest": CREST, "knob": KNOB, "collars": COLLARS, "camera_dist": CAMD, "px_per_unit": SCALE},
            "note": "one rigid model: every view is a rotation (yaw, pitch, roll in degrees) of the same points", "views": []}
    for i, (name, yaw, pitch, roll) in enumerate(views):
        cx, cy = W * (i + 0.5) / 4, H / 2 + 10
        P = projector(cx, cy, math.radians(yaw), math.radians(pitch), math.radians(roll))
        v = {"name": name, "yaw": yaw, "pitch": pitch, "roll": roll, "centre_px": [cx, cy]}
        # rim (front and back faces) and glass, all true ellipses on the mirror plane, projected
        rim_f = [P(p) for p in ellipse3(RA, RB, DEPTH)]
        rim_b = [P(p) for p in ellipse3(RA, RB, -DEPTH)]
        glass = [P(p) for p in ellipse3(GA, GB, DEPTH * 0.4)]
        d.line(rim_b, fill=GUIDE, width=1)
        for k in range(0, 96, 12):  # thickness ties between the two faces
            d.line([rim_f[k], rim_b[k]], fill=GUIDE, width=1)
        d.line(rim_f, fill=ACC, width=3)
        d.line(glass, fill=ACC, width=2)
        # handle: shaft side lines from cross-section rings, collars as projected circles
        stations = [NECK + (KNOB - NECK) * s / 12 for s in range(13)]
        rings = [[P(p) for p in ring3(y, SHAFT)] for y in stations]
        for r in rings:
            pass
        # silhouette of the shaft: extreme points of each ring perpendicular to the projected axis
        a0, a1 = P((0, KNOB, 0)), P((0, CREST, 0))
        ax, ay = a1[0] - a0[0], a1[1] - a0[1]
        L = math.hypot(ax, ay) or 1
        nx, ny = -ay / L, ax / L
        left = [min(r, key=lambda q: q[0] * nx + q[1] * ny) for r in rings]
        right = [max(r, key=lambda q: q[0] * nx + q[1] * ny) for r in rings]
        d.line(left, fill=INK, width=2)
        d.line(right, fill=INK, width=2)
        collars = []
        for y, rr in COLLARS:
            c = [P(p) for p in ring3(y, rr)]
            d.line(c, fill=INK, width=2)
            collars.append({"y": y, "r": rr, "pts": c[::6]})
        knob = [P(p) for p in ring3(KNOB, 0.06)]
        d.line(knob, fill=INK, width=2)
        # the ONE straight axis: knob -> neck -> glass centre -> crest, extended past both ends
        e0 = (a0[0] - ax * 0.06, a0[1] - ay * 0.06)
        e1 = (a1[0] + ax * 0.06, a1[1] + ay * 0.06)
        dashed(d, e0, e1, ACC2, 2, 60)
        ctr = P((0, 0, DEPTH * 0.4))
        d.line([(ctr[0] - 9, ctr[1]), (ctr[0] + 9, ctr[1])], fill=INK, width=2)
        d.line([(ctr[0], ctr[1] - 9), (ctr[0], ctr[1] + 9)], fill=INK, width=2)
        crest = P((0, CREST, 0))
        d.ellipse([crest[0] - 5, crest[1] - 5, crest[0] + 5, crest[1] + 5], outline=INK, width=2)
        # glass normal (where the mirror faces), short arrow
        n0, n1 = P((0, 0, 0)), P((0, 0, 0.45))
        d.line([n0, n1], fill=GUIDE, width=2)
        d.text((cx - 50, H - 40), name, fill=INK, font=font)
        v.update(rim=rim_f[::4], rim_back=rim_b[::8], glass=glass[::4], axis=[a0, P((0, NECK, 0)), ctr, a1],
                 collars=collars, knob=knob[::6], shaft_left=left, shaft_right=right, glass_centre=ctr)
        data["views"].append(v)
    light_arrow(d)
    d.text((W - 640, 16), "one rigid mirror, 4 projections of the same 3D points; dashed = the one straight axis",
           fill=GUIDE, font=font)
    img.save(os.path.join(OUT, "mirror-guide.png"))
    json.dump(data, open(os.path.join(OUT, "mirror-guide.json"), "w"), indent=1)


# ---------------------------------------------------------------- face: six heads, one size, shared eye lines
def face_guide():
    img = Image.new("RGB", (W, H), PAPER)
    d = ImageDraw.Draw(img)
    HW, HH = 210, 270  # head (skull + jaw) box, ears and hat excluded from the box
    rows = [300, 770]  # eye line of each row
    cols = [W * (i + 0.5) / 3 for i in range(3)]
    labels = [["front", "three-quarter (45 deg, facing left)", "profile (90 deg, facing left)"],
              ["sly smile (front)", "casting focus (front)", "surprise (front)"]]
    yaw = [0, 45, 90]
    data = {"canvas": [W, H], "head_box_px": [HW, HH], "rows_eye_y": rows, "heads": []}
    for r, ey in enumerate(rows):
        d.line([(0, ey), (W, ey)], fill=GUIDE, width=1)
        top, chin = ey - HH * 0.5, ey + HH * 0.5
        d.line([(0, top), (W, top)], fill=(225, 218, 205), width=1)
        d.line([(0, chin), (W, chin)], fill=(225, 218, 205), width=1)
        for c, cx in enumerate(cols):
            yw = math.radians(yaw[c] if r == 0 else 0)
            # the skull: an ellipse of the box; the face centre line is a meridian at the yaw angle
            box = [cx - HW / 2, top, cx + HW / 2, chin]
            d.ellipse(box, outline=ACC, width=2)
            mer = []
            for k in range(25):
                t = -math.pi / 2 + math.pi * k / 24
                mer.append((cx - HW / 2 * math.sin(yw) * math.cos(t), ey + HH / 2 * math.sin(t)))
            d.line(mer, fill=ACC2, width=2)
            # ears on top of the skull (cat ears), hat above: guides only for height
            d.line([(cx - HW / 2, top - 120), (cx + HW / 2, top - 120)], fill=(225, 218, 205), width=1)
            d.text((cx - 110, chin + 60), labels[r][c], fill=INK, font=font)
            data["heads"].append({"row": r, "col": c, "label": labels[r][c], "box": box, "eye_y": ey,
                                  "yaw_deg": math.degrees(yw), "centre_line": mer[::4]})
    light_arrow(d)
    d.text((W - 420, 16), "one head size; one eye line per row; centre line at the view's yaw", fill=GUIDE, font=font)
    img.save(os.path.join(OUT, "face-guide.png"))
    json.dump(data, open(os.path.join(OUT, "face-guide.json"), "w"), indent=1)


# ---------------------------------------------------------------- outfit: front + back, one height
def outfit_guide():
    img = Image.new("RGB", (W, H), PAPER)
    d = ImageDraw.Draw(img)
    sole, hat_top = 980, 60
    head = (sole - 190) / 7.5     # body = 7.5 heads from crown to sole; hat + ears rise above the crown
    crown = sole - 7.5 * head
    lines = {"hat_top": hat_top, "crown": crown, "chin": crown + head, "shoulders": crown + 1.4 * head,
             "chest": crown + 2 * head, "waist": crown + 2.9 * head, "hips": crown + 3.6 * head,
             "knees": crown + 5.4 * head, "sole": sole}
    for name, y in lines.items():
        d.line([(0, y), (W, y)], fill=GUIDE if name in ("crown", "chin", "sole") else (225, 218, 205), width=1)
        d.text((8, y - 18), name, fill=GUIDE, font=font)
    xs = [W * 0.3, W * 0.7]
    for i, cx in enumerate(xs):
        d.line([(cx, hat_top), (cx, sole)], fill=ACC2, width=2)
        d.ellipse([cx - head * 0.38, crown, cx + head * 0.38, crown + head], outline=ACC, width=2)
        sw, hw = head * 0.85, head * 0.75
        d.line([(cx - sw, lines["shoulders"]), (cx + sw, lines["shoulders"])], fill=ACC, width=2)
        d.line([(cx - hw * 0.62, lines["waist"]), (cx + hw * 0.62, lines["waist"])], fill=ACC, width=2)
        d.line([(cx - hw, lines["hips"]), (cx + hw, lines["hips"])], fill=ACC, width=2)
        for s in (-1, 1):
            d.line([(cx + s * sw, lines["shoulders"]), (cx + s * hw * 0.62, lines["waist"]), (cx + s * hw, lines["hips"])], fill=ACC, width=1)
            d.line([(cx + s * hw * 0.5, lines["hips"]), (cx + s * hw * 0.42, lines["knees"]), (cx + s * hw * 0.38, sole)], fill=ACC, width=1)
        d.text((cx - 30, sole + 12), ["front", "back"][i], fill=INK, font=font)
    light_arrow(d)
    d.text((W - 520, 16), "front and back at one height: 7.5 heads crown to sole, hat and ears above", fill=GUIDE, font=font)
    img.save(os.path.join(OUT, "outfit-guide.png"))
    json.dump({"canvas": [W, H], "head_px": head, "lines": lines, "centres_x": xs}, open(os.path.join(OUT, "outfit-guide.json"), "w"), indent=1)


os.makedirs(OUT, exist_ok=True)
mirror_guide()
face_guide()
outfit_guide()
print("guides in", OUT)
