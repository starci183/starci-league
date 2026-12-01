"""Claude's frame for Brannoch's R Last Fell icon: a great tree falling, cut through at the base. No figure, no axe.
Ground plane y = 0. The stump is a cylinder (radius 48 cm) cut at 60 cm with a felling notch on the fall side; the trunk (a
tapered cylinder 48 -> 22 cm, 15 m to the crown) rotates about the HINGE, a horizontal line across the stump's cut on the fall
side, perpendicular to the fall direction. It is caught at TILT degrees from vertical. The crown (a sphere of radius 3.2 m
centred near the top) is cropped by the frame. The path of the trunk top is the computed arc (radius = trunk length about the
hinge) in the vertical fall plane, projected; ticks every 15 degrees. A low camera looks slightly up.
Writes <out>/r-guide.png and r-guide.json.
Usage: python scripts/art/guides/brannoch_r.py <out_dir> [tilt_deg fall_azimuth_deg f eye_x eye_y eye_z]"""
import json
import math
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, os.path.dirname(__file__))
from brannoch_lib import AXIS, GUIDE, HEAD_C, INK, PAPER, Camera, contour_points, font, light_arrow, norm  # noqa: E402

OUT = sys.argv[1]
ARGS = [float(a) for a in sys.argv[2:]] or [36, -20, 560, -120, 80, 430, 260, 330]
TILT, AZ, FOCAL, EX, EY, EZ, TX, TY = ARGS
W = 1024
img = Image.new("RGB", (W, W), PAPER)
d = ImageDraw.Draw(img)
eye = np.array([EX, EY, EZ])
STUMP_H, R0, R1, LEN, CROWN_R = 60.0, 48.0, 22.0, 1500.0, 320.0
g = np.array([math.cos(math.radians(AZ)), 0, -math.sin(math.radians(AZ))])  # fall direction on the ground (toward +x, a bit toward camera)
axis_h = norm(np.cross(np.array([0, 1, 0]), g))  # hinge direction
hinge_c = np.array([0, STUMP_H, 0]) + g * (R0 * 0.55)  # hinge line centre: on the fall side of the cut
cam = Camera(eye, (TX, TY, 0), f=FOCAL, cx=W / 2, cy=W / 2)
data = {"canvas": [W, W], "units": "cm", "args": ARGS, "camera": {"eye": eye.tolist(), "f_px": FOCAL}}
P = cam.proj


def rot_about_hinge(p, ang):
    """Rotate world point p about the hinge line by ang (positive = toward the fall direction)."""
    v = np.asarray(p, float) - hinge_c
    k = axis_h
    # Rodrigues; the sign makes +ang tip the top toward +g
    c, s = math.cos(ang), math.sin(ang)
    vr = v * c + np.cross(k, v) * s + k * (k @ v) * (1 - c)
    return hinge_c + vr


def tapered(base, top, r0, r1, n=24, m=48):
    """Rings of a tapered cylinder from base to top (world points)."""
    ax = norm(top - base)
    e1 = norm(np.cross(ax, np.array([0.0, 0.0, 1.0])) if abs(ax[2]) < 0.9 else np.cross(ax, np.array([1.0, 0, 0])))
    e2 = np.cross(ax, e1)
    rings = []
    for i in range(n + 1):
        t = i / n
        c = base + (top - base) * t
        r = r0 + (r1 - r0) * t
        rings.append([c + r * (math.cos(a) * e1 + math.sin(a) * e2) for a in np.linspace(0, 2 * math.pi, m, endpoint=False)])
    return rings


def solid_mask(rings):
    m = Image.new("L", (W, W), 0)
    dd = ImageDraw.Draw(m)
    for a, b in zip(rings[:-1], rings[1:]):
        k = len(a)
        for j in range(k):
            q = [P(p) for p in (a[j], a[(j + 1) % k], b[(j + 1) % k], b[j])]
            if all(-5000 < x < 6000 and -5000 < y < 6000 for x, y in q):
                dd.polygon(q, fill=255)
    for ring in (rings[0], rings[-1]):
        dd.polygon([P(p) for p in ring], fill=255)
    return m


def outline(mask, color, w):
    a = np.array(mask) > 127
    er = np.array(mask.filter(ImageFilter.MinFilter(3))) > 127
    e = Image.fromarray(((a & ~er) * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(w))
    ys, xs = np.nonzero(np.array(e) > 127)
    for x, y in zip(xs, ys):
        d.point((int(x), int(y)), fill=color)


# ground: a grid on y = 0 converging to the horizon
hz = cam.vp(g)
for k in range(-8, 9):
    for a, b in (((k * 150, 0, -1500), (k * 150, 0, 1500)), ((-1500, 0, k * 150), (2500, 0, k * 150))):
        pa, pb = np.array(a, float), np.array(b, float)
        pts = [P(pa + (pb - pa) * t) for t in np.linspace(0, 1, 60) if cam.depth(pa + (pb - pa) * t) > 50]
        if len(pts) > 1:
            d.line(pts, fill=(226, 219, 206), width=1)
hy = cam.vp(np.array([1.0, 0, 0]))
data["horizon_vp_x"] = hy
# stump
stump = tapered(np.array([0, 0.0, 0]), np.array([0, STUMP_H, 0]), R0 * 1.12, R0)
sm = solid_mask(stump)
outline(sm, INK, 3)
cut = [P(p) for p in stump[-1]]
d.line(cut + [cut[0]], fill=HEAD_C, width=3)
data["stump_cut_face"] = cut[::3]
# hinge line
h0, h1 = hinge_c - axis_h * R0 * 0.83, hinge_c + axis_h * R0 * 0.83
d.line([P(h0), P(h1)], fill=AXIS, width=3)
data["hinge"] = [P(h0), P(h1)]
# the falling trunk: its own base ring sits on the cut, then the whole log is rotated about the hinge
tilt = math.radians(TILT)
base0, top0 = np.array([0, STUMP_H + 2, 0]), np.array([0, STUMP_H + LEN, 0])
trunk = [[rot_about_hinge(p, tilt) for p in ring] for ring in tapered(base0, top0, R0, R1)]
tm = solid_mask(trunk)
outline(tm, INK, 3)
bot = [P(p) for p in trunk[0]]
d.line(bot + [bot[0]], fill=HEAD_C, width=2)
data["trunk_contour"] = contour_points(tm, 10)
data["trunk_base_face"] = bot[::3]
top_now = rot_about_hinge(top0, tilt)
base_now = rot_about_hinge(base0, tilt)
# the straight trunk axis
for s in range(0, 40, 2):
    a = P(base_now + (top_now - base_now) * s / 40)
    b = P(base_now + (top_now - base_now) * (s + 1) / 40)
    d.line([a, b], fill=AXIS, width=2)
data["trunk_axis"] = [P(base_now), P(top_now)]
# the crown: sphere centred 2.2 m below the top, drawn as its projected outline (a circle of the right apparent size)
cc = rot_about_hinge(top0 - np.array([0, 220, 0]), tilt)
cp = P(cc)
cr = CROWN_R * FOCAL / cam.depth(cc)
d.ellipse([cp[0] - cr, cp[1] - cr, cp[0] + cr, cp[1] + cr], outline=(60, 140, 80), width=2)
data["crown"] = {"centre": cp, "r_px": cr}
# the path of the top: the arc about the hinge from vertical to the ground, ticks every 15 degrees; the vertical ghost
arc = [P(rot_about_hinge(top0, math.radians(a))) for a in np.linspace(0, 90, 91)]
arc = [p for p in arc if -3000 < p[0] < 4000 and -3000 < p[1] < 4000]
for i in range(0, len(arc) - 1, 2):
    d.line([arc[i], arc[i + 1]], fill=(200, 140, 40), width=3)
mid_arc = [P(rot_about_hinge(top0 - np.array([0, 700, 0]), math.radians(a))) for a in np.linspace(0, 90, 91)]
for i in range(0, len(mid_arc) - 1, 2):
    d.line([mid_arc[i], mid_arc[i + 1]], fill=(200, 140, 40), width=2)
for a in range(0, 91, 15):
    p0 = P(rot_about_hinge(top0 - np.array([0, 700, 0]), math.radians(a)))
    p1 = P(rot_about_hinge(top0 - np.array([0, 640, 0]), math.radians(a)))
    d.line([p0, p1], fill=(200, 140, 40), width=2)
ghost = [P(base0), P(top0)]
for s in range(0, 30, 3):
    a = (ghost[0][0] + (ghost[1][0] - ghost[0][0]) * s / 30, ghost[0][1] + (ghost[1][1] - ghost[0][1]) * s / 30)
    b = (ghost[0][0] + (ghost[1][0] - ghost[0][0]) * (s + 1) / 30, ghost[0][1] + (ghost[1][1] - ghost[0][1]) * (s + 1) / 30)
    d.line([a, b], fill=GUIDE, width=1)
data["top_path_arc"] = arc[::5]
data["mid_path_arc_r_cm"] = LEN - 700
light_arrow(d, 40, 60)
d.text((20, 20), f"R Last Fell: computed frame (tilt {TILT:.0f} deg about the hinge)", fill=GUIDE, font=font)
os.makedirs(OUT, exist_ok=True)
img.save(os.path.join(OUT, "r-guide.png"))
json.dump(data, open(os.path.join(OUT, "r-guide.json"), "w"), indent=1, default=float)
print("top", P(top_now), "base", P(base_now))
