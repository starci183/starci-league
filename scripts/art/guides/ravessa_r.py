"""Ravessa's R Emerald Lotus frame v2 (owner fix, 2026-11-30: v1 was too small and too flat, read as a pinwheel). Same
construction as scripts/art/guide_lotus.py, with: the camera raised to 60 degrees elevation (the plane tilts less), petals
fuller (a curved lens: one arc bowed 0.34 of the chord, the other -0.07, so each petal is a full blade-shaped petal
that still sweeps like a slash arc) and CUPPED (each petal rises out of the plane toward its tip, z = LIFT * s^1.6, identical for every
petal, so it opens like a bloom), and the image scaled so the lotus fills ~80 % of the square.
Original header: Claude's frame for Ravessa's R Emerald Lotus (owner, 2026-11-30: Claude builds the basic frame with exact maths, Codex
draws on it step by step, Claude overlays the frame to check each step).
A real camera looks down at the lotus plane; the lotus circle, its 120-degree spokes and 3 IDENTICAL crescent petals (plus
an inner ring of 3 identical petals turned 60 degrees) are built on the plane and projected, so every line is computed.
Writes <out>/r-guide.png (the frame) and <out>/r-guide.json (camera, vanishing points, every projected point).
Usage: python scripts/art/guide_lotus.py <out_dir>"""
import json
import math
import os
import sys

from PIL import Image, ImageDraw, ImageFont

OUT = sys.argv[1]
W = 1024
ELEV, DIST, FOV = math.radians(60), 3.3, math.radians(42)
LIFT = 0.32  # how much each petal cups up toward its tip (plane units at the tip)
FILL = 0.92  # the lotus + aura's largest extent as a fraction of the square (owner: 75-90 %)
# spinning aura (owner, 2026-11-30): concentric circles on the plane, each carrying N evenly spaced motion streaks that turn
# the same way as the petals' sweep (counter-clockwise on the plane: the petals' bowed side leads)
AURA_R = (1.07, 1.16)
AURA_N = 6
AURA_LEN = math.radians(42)
F = W / 2 / math.tan(FOV / 2)
CX, CY = W / 2, W / 2 + 20  # the lotus centre lands slightly below the middle


def sub(a, b): return (a[0] - b[0], a[1] - b[1], a[2] - b[2])
def dot(a, b): return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
def cross(a, b): return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])
def norm(a):
    n = math.sqrt(dot(a, a))
    return (a[0] / n, a[1] / n, a[2] / n)


CAM = (0.0, -DIST * math.cos(ELEV), DIST * math.sin(ELEV))
FWD = norm(sub((0, 0, 0), CAM))
RIGHT = norm(cross(FWD, (0, 0, 1)))
UP = cross(RIGHT, FWD)


def proj(p):
    """Screen pixel of a 3D point."""
    v = sub(p, CAM)
    z = dot(v, FWD)
    return (CX + F * dot(v, RIGHT) / z, CY - F * dot(v, UP) / z)


def vp(w):
    """Vanishing point of a 3D direction (None if parallel to the picture)."""
    z = dot(w, FWD)
    return None if abs(z) < 1e-9 else (CX + F * dot(w, RIGHT) / z, CY - F * dot(w, UP) / z)


def on_plane(r, a):
    return (r * math.cos(a), r * math.sin(a), 0.0)


def arc_through(o, t, sag, n=40):
    """A circular arc on the plane from o to t bulging `sag` (fraction of the chord) to the left of o->t."""
    mx, my = (o[0] + t[0]) / 2, (o[1] + t[1]) / 2
    dx, dy = t[0] - o[0], t[1] - o[1]
    L = math.hypot(dx, dy)
    nx, ny = -dy / L, dx / L
    pts = []
    for i in range(n + 1):
        s = i / n
        bulge = 4 * sag * L * s * (1 - s)  # parabola through the ends: close to a circular arc for these sagittas
        r = math.hypot(o[0] + dx * s + nx * bulge, o[1] + dy * s + ny * bulge)
        pts.append((o[0] + dx * s + nx * bulge, o[1] + dy * s + ny * bulge, LIFT * r ** 1.6))
    return pts


def petal(radius, angle, outer=0.34, inner=-0.07):
    """One crescent petal: two arcs from the centre to the tip on the same side; identical for every angle."""
    o, t = (0.0, 0.0, 0.0), on_plane(radius, angle)
    return arc_through(o, t, outer), arc_through(o, t, inner)


# scale and centre: fit every petal point of both rings to FILL of the square
_pts = [proj((AURA_R[-1] * math.cos(u), AURA_R[-1] * math.sin(u), LIFT)) for u in [i / 90 * 2 * math.pi for i in range(90)]]
for _r, _off in ((1.0, 0.0), (0.55, math.pi / 3)):
    for _i in range(3):
        for _arc in petal(_r, math.radians(100) + _off + _i * 2 * math.pi / 3):
            _pts += [proj(p) for p in _arc]
_xs, _ys = [p[0] for p in _pts], [p[1] for p in _pts]
_k = FILL * W / max(max(_xs) - min(_xs), max(_ys) - min(_ys))
F *= _k
CX, CY = W / 2, W / 2
_pts = [proj((AURA_R[-1] * math.cos(u), AURA_R[-1] * math.sin(u), LIFT)) for u in [i / 90 * 2 * math.pi for i in range(90)]]
for _r, _off in ((1.0, 0.0), (0.55, math.pi / 3)):
    for _i in range(3):
        for _arc in petal(_r, math.radians(100) + _off + _i * 2 * math.pi / 3):
            _pts += [proj(p) for p in _arc]
_xs, _ys = [p[0] for p in _pts], [p[1] for p in _pts]
CX += W / 2 - (max(_xs) + min(_xs)) / 2
CY += W / 2 - (max(_ys) + min(_ys)) / 2

img = Image.new("RGB", (W, W), (244, 239, 230))
d = ImageDraw.Draw(img)
font = ImageFont.truetype("C:/Windows/Fonts/arial.ttf", 15)
GUIDE, INK, ACC, ACC2 = (175, 165, 150), (50, 44, 38), (30, 140, 90), (200, 140, 40)
data = {"camera": {"elev_deg": math.degrees(ELEV), "dist": DIST, "fov_deg": math.degrees(FOV)}, "centre": proj((0, 0, 0))}

# horizon and the two plane vanishing points (diagonal directions on the plane)
hy = vp((0, 1, 0))[1]
if 0 <= hy <= W:
    d.line([(0, hy), (W, hy)], fill=GUIDE, width=2)
    d.text((10, hy - 20), "horizon", fill=GUIDE, font=font)
else:  # looking down: the horizon (and the vanishing points on it) sit above the frame; the grid converges toward it
    d.text((W - 300, 12), f"horizon above frame: y = {hy:.0f} px", fill=GUIDE, font=font)
vps = {"vp_left": vp(norm((-1, 1, 0))), "vp_right": vp(norm((1, 1, 0)))}
data.update(vps, horizon_y=hy)
# ground grid on the plane: lines converge to the vanishing points
for k in range(-6, 7):
    for a, b in (((k * 0.5, -3, 0), (k * 0.5, 6, 0)), ((-3, k * 0.5, 0), (6, k * 0.5, 0))):
        pa, pb = proj(a), proj(b)
        d.line([pa, pb], fill=(225, 218, 205), width=1)
# lotus circle (perspective ellipse) and the inner circle
ring = [proj((math.cos(i / 180 * math.pi), math.sin(i / 180 * math.pi), LIFT)) for i in range(361)]  # the tips' circle (lifted)
d.line(ring, fill=GUIDE, width=2)
ring_in = [proj((0.55 * math.cos(i / 180 * math.pi), 0.55 * math.sin(i / 180 * math.pi), LIFT * 0.55 ** 1.6)) for i in range(361)]
d.line(ring_in, fill=GUIDE, width=1)
data["ellipse_outer"] = ring[::30]
# spokes at exactly 120 degrees (outer petals) and 60-degree offset (inner petals)
base = math.radians(100)
spokes = []
for i in range(3):
    a = base + i * 2 * math.pi / 3
    p0, p1 = proj((0, 0, 0)), proj((math.cos(a), math.sin(a), LIFT))
    for s in range(0, 20, 2):  # dashed
        d.line([(p0[0] + (p1[0] - p0[0]) * s / 20, p0[1] + (p1[1] - p0[1]) * s / 20),
                (p0[0] + (p1[0] - p0[0]) * (s + 1) / 20, p0[1] + (p1[1] - p0[1]) * (s + 1) / 20)], fill=ACC2, width=2)
    spokes.append({"angle_deg": math.degrees(a), "tip": p1})
data["spokes_120"] = spokes
# the petals: ONE shape, rotated 0/120/240 on the plane, then projected
petals = []
for ring_r, off, w in ((1.0, 0.0, 3), (0.55, math.pi / 3, 2)):
    for i in range(3):
        a = base + off + i * 2 * math.pi / 3
        outer, inner = petal(ring_r, a)
        po, pi = [proj(p) for p in outer], [proj(p) for p in inner]
        d.line(po, fill=ACC, width=w)
        d.line(pi, fill=ACC, width=w)
        petals.append({"ring": ring_r, "angle_deg": math.degrees(a), "outer": po[::5], "inner": pi[::5]})
data["petals"] = petals
# aura: concentric circles at the tips' height, N streaks each, evenly spaced, offset half a step per ring, head CCW
aura = []
for k, ar in enumerate(AURA_R):
    for j in range(AURA_N):
        a0 = math.radians(100) + j * 2 * math.pi / AURA_N + k * math.pi / AURA_N
        pts = [proj((ar * math.cos(a0 + AURA_LEN * i / 20), ar * math.sin(a0 + AURA_LEN * i / 20), LIFT)) for i in range(21)]
        d.line(pts, fill=(90, 170, 200), width=2)
        hx, hy2 = pts[-1]
        d.ellipse([hx - 3, hy2 - 3, hx + 3, hy2 + 3], fill=(90, 170, 200))
        aura.append({"ring": ar, "start_deg": math.degrees(a0), "pts": pts[::4]})
data["aura"] = {"radii": AURA_R, "streaks_per_ring": AURA_N, "streak_deg": math.degrees(AURA_LEN), "direction": "counter-clockwise (head = dot)", "streaks": aura}
# centre mark
c = proj((0, 0, 0))
d.line([(c[0] - 10, c[1]), (c[0] + 10, c[1])], fill=INK, width=2)
d.line([(c[0], c[1] - 10), (c[0], c[1] + 10)], fill=INK, width=2)
# light from the upper-left
d.line([(40, 40), (95, 95)], fill=INK, width=3)
d.polygon([(104, 104), (86, 97), (97, 86)], fill=INK)
d.text((30, 16), "light", fill=INK, font=font)
os.makedirs(OUT, exist_ok=True)
img.save(os.path.join(OUT, "r-guide.png"))
data["camera"].update(lift=LIFT, fill=FILL, focal_px=F, centre_px=[CX, CY])
json.dump(data, open(os.path.join(OUT, "r-guide.json"), "w"), indent=1)
print("guide", os.path.join(OUT, "r-guide.png"))
