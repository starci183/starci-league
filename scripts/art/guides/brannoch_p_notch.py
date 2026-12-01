"""Brannoch P frame: an axe lodged in a conventional felling notch, computed in 3D.

Units: 1 = 20 cm (trunk radius 1 = 40 cm trunk). Axes: x right, y away from the camera, z up.
Notch (USDA conventional, see icons-v2/p-reference.md): lower face horizontal (z = 0), upper face 45 degrees down
into the trunk, both meeting at a straight horizontal apex chord at depth 1/3 of the diameter.
Axe (common/weapon.png, haft 90 cm x 4 cm, edge 20 cm): the head lies in the upper face's plane, its straight edge
parallel to the apex line, the haft through the eye along the same horizontal tangent (an axe stuck in a notch).
Outputs p-notch-guide.png and p-notch-guide.json in art/style-test/heroes/brannoch/icons-v2/p/notch/.
"""
import json
import math
import sys

import numpy as np
from PIL import Image, ImageDraw

OUT = "D:/Repositories/starci-league/art/style-test/heroes/brannoch/icons-v2/p/notch/"
S = 1024

# --- scene parameters (tuned for the original composition: trunk on the right, haft to the lower-left) ---
BETA = math.radians(float(sys.argv[1]) if len(sys.argv) > 1 else 55.0)  # notch normal turned from the camera
CAM = np.array([float(v) for v in (sys.argv[2].split(",") if len(sys.argv) > 2 else "0,-6,-1.8".split(","))])
TARGET = np.array([float(v) for v in (sys.argv[6].split(",") if len(sys.argv) > 6 else "-0.8,-0.3,0.2".split(","))])
FOCAL = float(sys.argv[3]) if len(sys.argv) > 3 else 2.1
ROLL = math.radians(float(sys.argv[4]) if len(sys.argv) > 4 else -12.0)
TSIGN = float(sys.argv[5]) if len(sys.argv) > 5 else 1.0

R = 1.0
APEX = 1.0 - 2.0 * R / 3.0  # apex chord distance from the axis (depth = 1/3 diameter)
n = np.array([-math.sin(BETA), -math.cos(BETA), 0.0])  # notch outward normal (faces camera, turned left)
t = np.array([-math.cos(BETA), math.sin(BETA), 0.0])  # horizontal tangent (apex direction); haft toward butt
t = t if TSIGN > 0 else -t  # +1: butt goes left and away from the camera, past the trunk's left side
z = np.array([0.0, 0.0, 1.0])
u = (n + z) / math.sqrt(2.0)  # up the 45-degree upper face, outward


def project(p):
    f = TARGET - CAM
    f = f / np.linalg.norm(f)
    r = np.cross(f, z)
    r = r / np.linalg.norm(r)
    up = np.cross(r, f)
    c, s = math.cos(ROLL), math.sin(ROLL)
    r, up = c * r + s * up, -s * r + c * up
    d = np.asarray(p, float) - CAM
    x, y, w = d @ r, d @ up, d @ f
    return (S / 2 + FOCAL * S * x / w, S / 2 - FOCAL * S * y / w)


def upper_z(p):
    return (p @ n - APEX) * 1.0  # tan 45 = 1


# trunk silhouette and rings
pts = {}
phi = np.linspace(0, 2 * math.pi, 240)
ring = lambda zz: [project((R * math.cos(a), R * math.sin(a), zz)) for a in phi]

# notch rims on the cylinder: points whose outward offset along n exceeds APEX
half = math.acos(APEX)
base = math.atan2(n[1], n[0])
arc = np.linspace(base - half, base + half, 80)
lower_rim = [np.array([R * math.cos(a), R * math.sin(a), 0.0]) for a in arc]
upper_rim = [np.array([p[0], p[1], upper_z(p)]) for p in lower_rim]
apex_a = APEX * n + math.sqrt(1 - APEX**2) * t
apex_b = APEX * n - math.sqrt(1 - APEX**2) * t

# axe head in the upper-face plane: a = along -u (poll -> edge, into the trunk), b = along t (toward the butt)
EDGE_DEPTH = 0.62  # the edge sits at n-offset 0.62 (bit buried about a third)
A = -u
B = t
HEAD = [(-0.23, 0.0), (0.88, 0.0), (0.88, 1.06), (0.70, 0.98), (0.45, 0.78), (0.22, 0.58), (0.12, 0.46), (-0.23, 0.46)]
edge_pt_mid = EDGE_DEPTH * n + np.array([0, 0, upper_z(EDGE_DEPTH * n)])
origin = edge_pt_mid - 0.88 * A - 0.53 * B  # haft axis at the top line
head3 = [origin + a * A + b * B for a, b in HEAD]
haft_top = origin - 0.10 * B
haft_butt = origin + 4.5 * B
HAFT_R = 0.10

img = Image.new("RGB", (S, S), (236, 230, 218))
dr = ImageDraw.Draw(img)
key = lambda q: tuple(round(v, 1) for v in q)
for zz in (-5.0, 5.0):
    dr.line(ring(zz), fill=(70, 110, 200), width=2)
# trunk sides: tangent lines of the cylinder seen from the camera
cxy = CAM[:2]
dist = np.linalg.norm(cxy)
ang = math.atan2(cxy[1], cxy[0])
off = math.acos(R / dist)
for sgn in (-1, 1):
    a = ang + sgn * off
    dr.line([project((R * math.cos(a), R * math.sin(a), -5)), project((R * math.cos(a), R * math.sin(a), 5))],
            fill=(40, 40, 40), width=3)
dr.line([project((0, 0, -5)), project((0, 0, 5))], fill=(70, 110, 200), width=1)
# notch faces: each is the rim arc closed by the apex chord (the arc's end points ARE the chord's ends)
dr.polygon([project(p) for p in lower_rim], fill=(250, 226, 170), outline=(200, 60, 40), width=3)  # flat lower face
dr.polygon([project(p) for p in upper_rim], fill=(240, 200, 140), outline=(200, 60, 40), width=3)  # 45-degree face
dr.line([project(lower_rim[0]), project(lower_rim[-1])], fill=(200, 60, 40), width=4)  # apex chord
# key light from the upper-left
dr.line([(70, 70), (170, 170)], fill=(230, 150, 0), width=5)
dr.polygon([(170, 170), (140, 158), (158, 140)], fill=(230, 150, 0))
dr.polygon([project(p) for p in head3], fill=(150, 150, 160), outline=(20, 20, 20))
# haft as a band of the projected width
p0, p1 = project(haft_top), project(haft_butt)
dv = np.array(p1) - np.array(p0)
nv = np.array([-dv[1], dv[0]]) / np.linalg.norm(dv)
w0 = FOCAL * S * HAFT_R / np.linalg.norm(haft_top - CAM)
w1 = FOCAL * S * HAFT_R * 1.15 / np.linalg.norm(haft_butt - CAM)
band = [tuple(np.array(p0) + nv * w0), tuple(np.array(p1) + nv * w1), tuple(np.array(p1) - nv * w1),
        tuple(np.array(p0) - nv * w0)]
dr.polygon(band, fill=(190, 150, 100), outline=(20, 20, 20))
dr.line([p0, p1], fill=(70, 110, 200), width=2)
edge2 = [project(origin + 0.88 * A), project(origin + 0.88 * A + 1.06 * B)]
dr.line(edge2, fill=(40, 90, 230), width=4)
img.save(OUT + "p-notch-guide.png")
json.dump({
    "units": "1 = 20 cm; trunk radius 1",
    "beta_deg": math.degrees(BETA), "camera": CAM.tolist(), "target": TARGET.tolist(), "focal": FOCAL,
    "notch": {"apex_offset": APEX, "lower_face": "z=0", "upper_face_deg": 45,
              "lower_rim": [key(project(p)) for p in lower_rim[::8]],
              "upper_rim": [key(project(p)) for p in upper_rim[::8]],
              "apex": [key(project(apex_a)), key(project(apex_b))]},
    "axe": {"head": [key(project(p)) for p in head3], "edge": [key(e) for e in edge2],
            "haft_axis": [key(p0), key(p1)], "haft_width_px": [round(2 * w0, 1), round(2 * w1, 1)],
            "edge_len_units": 1.06, "haft_len_units": 4.5, "haft_thickness_units": 0.2},
}, open(OUT + "p-notch-guide.json", "w"), indent=1)
print("haft", key(p0), key(p1), "edge", [key(e) for e in edge2])
