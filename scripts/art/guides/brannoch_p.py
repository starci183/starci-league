"""Claude's frame for Brannoch's P Deep Notch icon: the axe bit chopping into a tree trunk (owner idea).
A vertical trunk (cylinder, radius 40 cm) and the ONE axe of brannoch_lib swung into it: the bit goes in 35 degrees down,
the haft is horizontal and tangent to the bark, so the cutting edge (parallel to the haft) is a horizontal line 7 cm deep:
the classic felling notch, two planes through the edge line opening 56 degrees, intersected with the cylinder (rim curves
computed). Chips fly on straight lines out of the notch mouth and shrink with distance. A low camera beside the haft looks
up at the cut. Writes <out>/p-guide.png and p-guide.json.
Usage: python scripts/art/guides/brannoch_p.py <out_dir> [phi_deg cam_side cam_out cam_low f]"""
import json
import math
import os
import sys

import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(__file__))
from brannoch_lib import AXIS, GUIDE, HEAD_C, HEEL, INK, PAPER, TOE, Camera, Pose, draw_axe_frame, font, light_arrow, norm  # noqa: E402

OUT = sys.argv[1]
W = 1024
RT = 40.0
img = Image.new("RGB", (W, W), PAPER)
d = ImageDraw.Draw(img)

# the chop: a downward diagonal swing roughly in the picture plane, the bit biting into the left flank of the trunk
ARGS = [float(a) for a in sys.argv[2:]] or [150, 35, 50, 0.35, 125, 1450]
PHI, DOWN, HAFT_UP, CAM_N, CAM_DIST, FOCAL = ARGS
n = np.array([math.cos(math.radians(PHI)), 0, math.sin(math.radians(PHI))])  # outward normal of the bark at the cut
C = RT * n  # cut point on the bark, y = 0
b = norm(-n + np.array([0, -math.tan(math.radians(DOWN)), 0]))  # bit direction: into the trunk, angled down
t = norm(np.cross(np.array([0, 1, 0]), n))  # horizontal tangent of the bark
v = t * math.cos(math.radians(HAFT_UP)) + np.array([0, 1, 0]) * math.sin(math.radians(HAFT_UP))
h = norm(v - (v @ b) * b)  # haft direction butt -> head, square to the bit
f = np.cross(b, h)
R = np.stack([b, h, f], 1)
edge_mid_obj = np.array([TOE[0], (TOE[1] + HEEL[1]) / 2, 0])
L0 = C + b * 7  # the middle of the cutting edge, 7 cm in
pose = Pose(R, L0 - R @ edge_mid_obj)
# the camera looks at the broad face of the head (along the face normal), turned a little toward the bark so the notch shows
sf = 1.0 if f @ n > 0 or (f @ n == 0 and f[2] > 0) else -1.0
eye = L0 + CAM_DIST * norm(sf * f + CAM_N * n)
cam = Camera(eye, L0 - b * 6 - h * 6, f=FOCAL, cx=W / 2, cy=W / 2)
data = {"canvas": [W, W], "units": "cm", "args": ARGS, "camera": {"eye": eye.tolist(), "fwd": cam.fwd.tolist(), "f_px": FOCAL}}
vv = cam.vp((0, 1, 0))
data["vp_vertical"] = vv
d.text((20, W - 26), f"verticals converge to VP ({vv[0]:.0f}, {vv[1]:.0f}); bit . haft = {b @ h:.3f} (square)", fill=GUIDE, font=font)

# trunk: rings every 15 cm and the two contour generators
for y in range(-200, 300, 15):
    ring = [(RT * math.cos(a), y, RT * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 145)]
    ring = [cam.proj(p) for p in ring if cam.depth(p) > 5]
    if len(ring) > 2:
        d.line(ring, fill=(222, 214, 200), width=1)
e = cam.eye
base, off = math.atan2(e[2], e[0]), math.acos(RT / math.hypot(e[0], e[2]))
sil = []
for sg in (-1, 1):
    x, z = RT * math.cos(base + sg * off), RT * math.sin(base + sg * off)
    line_pts = [cam.proj((x, y, z)) for y in np.linspace(-300, 400, 141) if cam.depth((x, y, z)) > 5]
    line_pts = [p for p in line_pts if -2000 < p[0] < 3000 and -2000 < p[1] < 3000]
    if len(line_pts) > 1:
        d.line(line_pts, fill=INK, width=3)
        sil.append([line_pts[0], line_pts[-1]])
data["trunk_silhouette"] = sil

# the notch: two planes through the edge line, opening 56 degrees about -b, cut out of the cylinder
wv = norm(np.cross(h, b))
NOTCH_HALF = 14.0  # the notch is a little longer than the 20 cm edge
notch = []
for sgn in (1, -1):
    u = norm(-b * math.cos(math.radians(28)) + wv * sgn * math.sin(math.radians(28)))
    rim = []
    for s in np.linspace(-NOTCH_HALF, NOTCH_HALF, 27):
        P0 = L0 + h * s
        A = u[0] ** 2 + u[2] ** 2
        B = 2 * (P0[0] * u[0] + P0[2] * u[2])
        Cc = P0[0] ** 2 + P0[2] ** 2 - RT ** 2
        disc = B * B - 4 * A * Cc
        if disc >= 0:
            rim.append(P0 + u * ((-B + math.sqrt(disc)) / (2 * A)))
    pts = [cam.proj(p) for p in rim]
    d.line(pts, fill=HEAD_C, width=3)
    notch.append(pts)
inner = [cam.proj(L0 + h * s) for s in (-NOTCH_HALF, NOTCH_HALF)]
for rim in notch:  # end faces of the notch: from each rim end down to the inner line end
    d.line([rim[0], inner[0]], fill=HEAD_C, width=1)
    d.line([rim[-1], inner[1]], fill=HEAD_C, width=1)
d.line(inner, fill=AXIS, width=2)
data["notch_rims"], data["notch_inner_line"] = notch, inner

# the axe on top
data["axe"] = draw_axe_frame(d, cam, pose, (W, W))
data["axe"]["bit_dir"], data["axe"]["haft_dir"] = b.tolist(), h.tolist()

# chips: straight flight lines out of the notch mouth (back along -b, fanned), shrinking with distance
chips = []
for yaw, pitch, L in ((-30, 40, 60), (10, 55, 75), (35, 30, 50), (-5, 15, 45)):
    dv = norm(-b * 0.4 + n * 0.6 + h * math.tan(math.radians(yaw)) + np.array([0, math.tan(math.radians(pitch)), 0]))
    pa, pz = cam.proj(C + dv * 10), cam.proj(C + dv * L)
    for s in range(0, 10, 2):
        d.line([(pa[0] + (pz[0] - pa[0]) * s / 10, pa[1] + (pz[1] - pa[1]) * s / 10), (pa[0] + (pz[0] - pa[0]) * (s + 1) / 10, pa[1] + (pz[1] - pa[1]) * (s + 1) / 10)], fill=(200, 140, 40), width=2)
    end = C + dv * L
    sz = 3.5 * FOCAL / cam.depth(end)
    d.rectangle([pz[0] - sz, pz[1] - sz * 0.5, pz[0] + sz, pz[1] + sz * 0.5], outline=(200, 140, 40), width=2)
    chips.append({"path": [pa, pz], "chip_half_px": sz})
data["chips"] = chips
light_arrow(d, W - 120, 40)
d.text((20, 20), "P Deep Notch: computed frame", fill=GUIDE, font=font)
os.makedirs(OUT, exist_ok=True)
img.save(os.path.join(OUT, "p-guide.png"))
json.dump(data, open(os.path.join(OUT, "p-guide.json"), "w"), indent=1, default=float)
print("axis", data["axe"]["axis"])
