"""Brannoch Q Felling Arc: the axe and its sweep built in exact 3D by Claude (owner, 2026-11-30: "sao hình dạng cây rìu
biến dạng vậy? vẽ không gian cho chuẩn"). The felling axe follows common/weapon.png: one straight wooden haft, a single
steel bit (flat top edge, bottom edge flaring down to a slightly curved cutting edge, a short poll behind the eye),
proportions in haft lengths. It is posed at the end of a horizontal sweep around the hero's waist: the haft radial in the
swing plane, the cutting edge facing the direction of motion (the edge LEADS), the two hands on the lower haft. The sweep
arc is the circle the cutting edge traced, projected as a true ellipse, tapering behind. Light from the upper-left.
Writes <out>/q-pattern.png and q-pattern.json (projected axe, hands, arc, body centre for the silhouette).
Usage: python scripts/art/guides/brannoch_q_pattern.py <out_dir>"""
import json
import math
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = sys.argv[1]
W, MARGIN = 1024, 70
BG = (16, 40, 28)  # Brannoch's flat icon colour (deep forest green)
ELEV, DIST, F = math.radians(34), 3.4, 1500.0
LIGHT = np.array([-0.55, -0.35, 0.76])  # upper-left-front key light
LIGHT /= np.linalg.norm(LIGHT)

CAM = np.array([0.0, -DIST * math.cos(ELEV), DIST * math.sin(ELEV)])
FWD = -CAM / np.linalg.norm(CAM)
RIGHT = np.array([1.0, 0.0, 0.0])
UP = np.cross(RIGHT, FWD)
UP = UP if UP[2] > 0 else -UP


def proj(p):
    v = np.asarray(p, float) - CAM
    z = v @ FWD
    return np.array([F * (v @ RIGHT) / z, -F * (v @ UP) / z]), z


# --- the axe in its own frame: haft along +x (butt 0 .. top 1), bit toward +y (the cutting side), thickness along z
L = 1.0
HAFT_R = 0.018
EYE_X0, EYE_X1 = 0.86, 0.98  # where the head sits on the haft
BIT = [  # bit outline in the x-y plane (x along the haft, y out to the edge), from the axe sheet
    (EYE_X1, 0.0), (EYE_X1, 0.20), (EYE_X1 + 0.015, 0.25), (0.93, 0.27), (0.86, 0.27), (0.80, 0.25),
    (0.79, 0.20), (EYE_X0, 0.05), (EYE_X0, 0.0),
]
POLL = [(EYE_X0, 0.0), (EYE_X0, -0.045), (EYE_X1, -0.045), (EYE_X1, 0.0)]
THICK_EYE, THICK_EDGE = 0.045, 0.004  # the bit tapers to the edge


def bit_faces():
    """Two side faces of the tapered bit plus the top and bottom faces, as 3D polygons in axe space."""
    faces = []
    for sgn in (1, -1):
        side = [(x, y, sgn * (THICK_EYE + (THICK_EDGE - THICK_EYE) * max(0.0, y) / 0.27) / 2) for x, y in BIT]
        faces.append(("side", side))
    poll = [(x, y, z) for x, y in POLL for z in (THICK_EYE / 2,)]
    faces.append(("poll", poll))
    # top (flat) edge band and the bevelled cutting edge band
    faces.append(("top", [(EYE_X1, 0.0, THICK_EYE / 2), (EYE_X1, 0.20, (THICK_EYE * 0.3) / 2), (EYE_X1, 0.20, -(THICK_EYE * 0.3) / 2), (EYE_X1, 0.0, -THICK_EYE / 2)]))
    edge = [(x, y) for x, y in BIT[2:7]]
    faces.append(("edge", [(x, y, 0.0) for x, y in edge]))
    return faces


# --- pose: swing plane = horizontal at waist height z=0, body axis at the origin
THETA = math.radians(-28)  # the haft points right and a little toward the viewer at the end of the sweep
BUTT_R = 0.10


def to_world(p):
    """Axe space -> world: x radial along THETA, y = the swing direction (tangent, counter-clockwise seen from above is
    the motion), z = world up."""
    x, y, z = p
    radial = np.array([math.cos(THETA), math.sin(THETA), 0.0])
    tangent = np.array([math.sin(THETA), -math.cos(THETA), 0.0])  # motion: clockwise from above (left -> right in front)
    return radial * (BUTT_R + x * L) + tangent * y + np.array([0, 0, 1.0]) * z


# arc traced by the cutting edge (radius of the edge's mid point), from 200 degrees behind to the bit
r_edge = BUTT_R + 0.86 * L
arc = []
for i in range(80):
    a = THETA + math.radians(200) * (1 - i / 79)  # starts far behind (counter direction), ends at the bit
    arc.append((np.array([r_edge * math.cos(a), r_edge * math.sin(a), 0.0]), i / 79))

shapes = []
for name, poly in bit_faces():
    wp = [to_world(p) for p in poly]
    n = np.cross(wp[1] - wp[0], wp[2] - wp[0])
    n = n / (np.linalg.norm(n) + 1e-9)
    if n @ (np.mean(wp, 0) - CAM) > 0:
        n = -n
    shade = max(0.18, float(n @ LIGHT))
    shapes.append((float(np.mean([proj(p)[1] for p in wp])), name, [proj(p)[0] for p in wp], shade))
# haft as a projected strip (cylinder silhouette) with a lit side
h0, h1 = to_world((0, 0, 0)), to_world((EYE_X1, 0, 0))
pts = [p for _, _, ps, _ in shapes for p in ps] + [proj(h0)[0], proj(h1)[0]] + [proj(p)[0] for p, _ in arc]
xs, ys = [p[0] for p in pts], [p[1] for p in pts]
s = (W - 2 * MARGIN) / max(max(xs) - min(xs), max(ys) - min(ys)) * 0.92
ox = W / 2 - s * (max(xs) + min(xs)) / 2
oy = W / 2 - s * (max(ys) + min(ys)) / 2 + 60  # leave headroom above for the hero's head and shoulders


def T(p):
    return (ox + s * p[0], oy + s * p[1])


img = Image.new("RGB", (W, W), BG)
glow = Image.new("RGB", (W, W), (0, 0, 0))
d, g = ImageDraw.Draw(img), ImageDraw.Draw(glow)
# sweep trail behind: tapered band along the arc, brighter toward the bit
A = [(T(proj(p)[0]), t) for p, t in arc]
for (p0, t0), (p1, t1) in zip(A, A[1:]):
    w = 4 + 46 * t1 ** 1.6
    col = (int(60 + 170 * t1), int(110 + 140 * t1), int(40 + 60 * t1))
    d.line([p0, p1], fill=col, width=int(w))
    g.line([p0, p1], fill=(int(120 * t1), int(200 * t1), int(60 * t1)), width=int(w * 2))
# haft
a, b = T(proj(h0)[0]), T(proj(h1)[0])
dv = np.array(b) - np.array(a)
nv = np.array([-dv[1], dv[0]]) / np.linalg.norm(dv)
rw = HAFT_R * s * F / np.linalg.norm(CAM) * 1.4
d.polygon([tuple(np.array(a) + nv * rw), tuple(np.array(b) + nv * rw), tuple(np.array(b) - nv * rw), tuple(np.array(a) - nv * rw)], fill=(150, 98, 52))
d.line([tuple(np.array(a) + nv * rw * 0.4), tuple(np.array(b) + nv * rw * 0.4)], fill=(205, 150, 92), width=max(2, int(rw * 0.5)))
# bit faces, far to near
for depth, name, ps, shade in sorted(shapes, key=lambda x: -x[0]):
    base = np.array([150, 160, 172]) if name != "edge" else np.array([245, 248, 250])
    col = tuple(int(c) for c in np.clip(base * (0.35 + 0.75 * shade), 0, 255))
    d.polygon([T(p) for p in ps], fill=col, outline=(40, 44, 50))
# hands: two grip marks on the lower haft (both hands, end of the swing)
hands = []
for x in (0.10, 0.30):
    hp = T(proj(to_world((x, 0, 0)))[0])
    hands.append(hp)
    d.ellipse([hp[0] - rw * 2.2, hp[1] - rw * 2.2, hp[0] + rw * 2.2, hp[1] + rw * 2.2], outline=(230, 200, 120), width=3)
centre = T(proj((0, 0, 0))[0])
lit = np.asarray(glow.filter(ImageFilter.GaussianBlur(22)), dtype="int16") * 0.6
img = Image.fromarray(np.clip(np.asarray(img, dtype="int16") + lit, 0, 255).astype("uint8"))
os.makedirs(OUT, exist_ok=True)
img.save(os.path.join(OUT, "q-pattern.png"))
json.dump({"bg": BG, "body_centre": centre, "hands": hands, "haft": [a, b],
           "bit": [[T(p) for p in ps] for _, _, ps, _ in shapes], "arc": [A[i][0] for i in range(0, 80, 4)]},
          open(os.path.join(OUT, "q-pattern.json"), "w"), indent=1, default=float)
print("pattern", OUT)
