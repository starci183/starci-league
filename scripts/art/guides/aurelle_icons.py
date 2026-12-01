"""Aurelle's v2 icon frames (docs/ART.md 2 + 6): four ideas, four shape languages, every line computed.
  p  Lumen Study  VERTICAL RISE  an open book in perspective; motes of light rise on its spine's vertical axis, growing,
                                 and condense into one four-point star (the Light she learns from every mana spent).
  q  Light Bind   COIL           the enemy's dark dart (the one targeting her) on one straight axis, caught and cinched by
                                 a ribbon of light: a helix of equal pitch whose radius tightens toward the head.
  e  Lucent Orb   ROUND          one true sphere of light coming at the viewer; its short tail is a cone whose silhouette
                                 lines converge to the vanishing point of its flight.
  r  Sunbeam      DIAGONAL       the sun staff's head (the ONE icon with the weapon, the same model as the weapon sheet)
                                 firing one straight beam to the lower-right; the beam's edges converge back to the core.
Usage: python scripts/art/guides/aurelle_icons.py <out_dir>  (writes <slot>-guide.png + <slot>-guide.json)"""
import math
import os
import sys

from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(__file__))
from aurelle_geo import (ACC, AXIS, CORE_R, FAINT, FONT, GREEN, GUIDE, HEAD_Z, INK, PAPER, Cam, add, dashed, draw_staff,
                         light_arrow, mul, norm, place, rot_z, save_json, sub)

OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)
W = 1024


def canvas():
    img = Image.new("RGB", (W, W), PAPER)
    return img, ImageDraw.Draw(img)


def crop_box(d):
    d.rectangle([0, 0, W - 1, W - 1], outline=GUIDE, width=2)


def horizon(d, cam, data):
    vx, vy = cam.vp((1, 0, 0)), cam.vp((0, 1, 0))
    hy = vy[1] if vy else None
    data["vp_x"], data["vp_depth"], data["horizon_y"] = vx, vy, hy
    if hy is not None and 0 <= hy <= W:
        d.line([(0, hy), (W, hy)], fill=GUIDE, width=1)
        d.text((10, hy - 20), "horizon", fill=GUIDE, font=FONT)
    elif hy is not None:
        d.text((W - 330, 12), f"horizon {'above' if hy < 0 else 'below'} frame: y = {hy:.0f}", fill=GUIDE, font=FONT)


# ---------------- P: Lumen Study ----------------
img, d = canvas()
cam = Cam(eye=(0, -4.4, 2.7), look=(0, 0, 0.95), f=1000, c=(512, 512))
data = {"slot": "p", "idea": "Lumen Study: motes rise from the book's spine and condense into one star", "camera": {"eye": cam.eye, "f": cam.f}}
horizon(d, cam, data)
TILT, PW, PL, TH = math.radians(16), 1.55, 2.1, 0.16  # page tilt up, page width, length along the spine, block thickness
# floor grid
for k in range(-5, 6):
    d.line([cam.p((k * 0.5, -2.5, 0)), cam.p((k * 0.5, 3, 0))], fill=FAINT, width=1)
    d.line([cam.p((-2.5, k * 0.5, 0)), cam.p((2.5, k * 0.5, 0))], fill=FAINT, width=1)
pages = []
for s in (-1, 1):
    for lift in (0.0, TH):  # the top page and the bottom of the page block
        edge = (s * PW * math.cos(TILT), 0, PW * math.sin(TILT) + lift)
        quad = [(0, -PL / 2, lift), (edge[0], -PL / 2, edge[2]), (edge[0], PL / 2, edge[2]), (0, PL / 2, lift)]
        pq = [cam.p(q) for q in quad]
        d.line(pq + [pq[0]], fill=INK if lift else GUIDE, width=2 if lift else 1)
        pages.append({"side": s, "lift": lift, "quad": pq})
    # the page block's outer side face
    e0, e1 = (s * PW * math.cos(TILT), -PL / 2, PW * math.sin(TILT)), (s * PW * math.cos(TILT), PL / 2, PW * math.sin(TILT))
    d.line([cam.p(e0), cam.p(add(e0, (0, 0, TH)))], fill=INK, width=2)
    d.line([cam.p(e1), cam.p(add(e1, (0, 0, TH)))], fill=INK, width=2)
data["pages"] = pages
# the rising axis and the motes on it (spacing and size grow with height: they gather)
base, top = (0, 0, TH), (0, 0, 2.1)
d.line([cam.p(base), cam.p(add(top, (0, 0, 0.5)))], fill=AXIS, width=1)
motes = []
for i in range(5):
    z = TH + 0.3 + 0.22 * i + 0.02 * i * i
    r = 0.035 + 0.018 * i
    c, rr = cam.p((0, 0, z)), cam.f * r / cam.depth((0, 0, z))
    d.ellipse([c[0] - rr, c[1] - rr, c[0] + rr, c[1] + rr], outline=GREEN, width=2)
    motes.append({"centre": c, "r_px": rr})
data["motes"] = motes
# the star: four points on the vertical/horizontal, vertical arms longer; identical pairs
sc = cam.p(top)
data["star_centre"] = sc
arms = {"up": 190, "down": 85, "left": 115, "right": 115}
star = []
for name, (ux, uy) in (("up", (0, -1)), ("right", (1, 0)), ("down", (0, 1)), ("left", (-1, 0))):
    L, w = arms[name], 26
    tip = (sc[0] + ux * L, sc[1] + uy * L)
    b1, b2 = (sc[0] - uy * w, sc[1] + ux * w), (sc[0] + uy * w, sc[1] - ux * w)
    d.line([b1, tip, b2], fill=ACC, width=3)
    star.append({"arm": name, "tip": tip})
data["star"] = star
d.line([(sc[0] - 8, sc[1]), (sc[0] + 8, sc[1])], fill=INK, width=2)
d.line([(sc[0], sc[1] - 8), (sc[0], sc[1] + 8)], fill=INK, width=2)
light_arrow(d)
crop_box(d)
img.save(os.path.join(OUT, "p-guide.png"))
save_json(os.path.join(OUT, "p-guide.json"), data)

# ---------------- Q: Light Bind ----------------
img, d = canvas()
cam = Cam(eye=(0, -4.3, 0.9), look=(0, 0, 0), f=1000, c=(512, 512))
data = {"slot": "q", "idea": "Light Bind: a helix of light cinches the enemy's dart on its straight axis"}
horizon(d, cam, data)
DIR = norm((-1.0, -0.85, -0.55))  # flight of the dart: toward the lower-left and toward the viewer (at Aurelle)
TAIL, HEAD = mul(DIR, -2.3), mul(DIR, 2.05)
a0, a1 = cam.p(mul(DIR, -3.0)), cam.p(mul(DIR, 2.6))
d.line([a0, a1], fill=AXIS, width=1)
data["axis"] = [a0, a1]
# an orthonormal frame around the dart axis
side = norm((DIR[1], -DIR[0], 0))
upv = (DIR[1] * side[2] - DIR[2] * side[1], DIR[2] * side[0] - DIR[0] * side[2], DIR[0] * side[1] - DIR[1] * side[0])
ring = lambda centre, r, a: add(centre, add(mul(side, r * math.cos(a)), mul(upv, r * math.sin(a))))
# shaft (r 0.06) and the dart head (a flat leaf blade 0.55 long) and three vanes at exactly 120 degrees
for s in (-1, 1):
    d.line([cam.p(ring(TAIL, 0.07, s * math.pi / 2)), cam.p(ring(mul(DIR, 1.5), 0.07, s * math.pi / 2))], fill=INK, width=2)
tipp = cam.p(HEAD)
blade = [cam.p(mul(DIR, 1.5)), cam.p(ring(mul(DIR, 1.68), 0.2, math.pi / 2)), tipp, cam.p(ring(mul(DIR, 1.68), 0.2, -math.pi / 2)), cam.p(mul(DIR, 1.5))]
d.line(blade, fill=INK, width=3)
vanes = []
for k in range(3):
    a = math.pi / 2 + k * 2 * math.pi / 3
    v = [cam.p(ring(TAIL, 0.0, 0)), cam.p(ring(TAIL, 0.42, a)), cam.p(ring(add(TAIL, mul(DIR, 0.75)), 0.32, a)), cam.p(add(TAIL, mul(DIR, 0.9)))]
    d.line(v, fill=GUIDE, width=2)
    vanes.append({"angle_deg": math.degrees(a), "pts": v})
data["dart"] = {"tip": tipp, "blade": blade, "vanes_120": vanes}
# the helix: 3.5 turns between t0 and t1 along the axis, equal pitch, radius tightening 0.42 -> 0.2; ribbon width 0.09
t0, t1, TURNS = -1.6, 1.25, 3.5
edges = []
for off in (-0.045, 0.045):
    pts = []
    for i in range(400):
        u = i / 399
        t = t0 + (t1 - t0) * u
        r = 0.5 - 0.28 * u
        p = ring(mul(DIR, t + off), r, u * TURNS * 2 * math.pi)
        pts.append(cam.p(p))
    d.line(pts, fill=ACC, width=2)
    edges.append(pts[::8])
data["helix"] = {"turns": TURNS, "pitch": (t1 - t0) / TURNS, "r0": 0.5, "r1": 0.22, "edges": edges}
# the free end of the ribbon trails back up-right (where it came from): a straight lead-in on the helix tangent
light_arrow(d)
crop_box(d)
img.save(os.path.join(OUT, "q-guide.png"))
save_json(os.path.join(OUT, "q-guide.json"), data)

# ---------------- E: Lucent Orb ----------------
img, d = canvas()
cam = Cam(eye=(0, -4.6, 0.5), look=(0, 0, 0), f=1000, c=(512, 512))
data = {"slot": "e", "idea": "Lucent Orb: one true sphere of light flying at the viewer, a short cone of tail behind"}
horizon(d, cam, data)
V = norm((0.8, -1.0, -0.5))  # the orb's flight: toward the viewer and slightly right/down
O, R = (0.25, 0.0, -0.2), 1.0
vp = cam.vp(mul(V, -1))  # the tail recedes: its lines converge to the vanishing point of -V
data["vp_tail"] = vp
# the sphere's true silhouette: the circle where the view rays graze it, projected
toC = norm(sub(O, cam.eye))
dC = math.dist(O, cam.eye)
rr = R * math.sqrt(1 - (R / dC) ** 2)
cc = add(O, mul(toC, -R * R / dC))
e1 = norm((toC[1], -toC[0], 0))
e2 = (toC[1] * e1[2] - toC[2] * e1[1], toC[2] * e1[0] - toC[0] * e1[2], toC[0] * e1[1] - toC[1] * e1[0])
sil = [cam.p(add(cc, add(mul(e1, rr * math.cos(a)), mul(e2, rr * math.sin(a))))) for a in [2 * math.pi * i / 180 for i in range(181)]]
d.line(sil, fill=ACC, width=3)
oc = cam.p(O)
data["sphere"] = {"centre": oc, "silhouette": sil[::6], "radius_px": sum(math.dist(oc, q) for q in sil) / len(sil)}
# core (near-white) radius 0.55 R, drawn as a guide circle
core = [cam.p(add(O, add(mul(e1, 0.55 * R * math.cos(a)), mul(e2, 0.55 * R * math.sin(a))))) for a in [2 * math.pi * i / 90 for i in range(91)]]
d.line(core, fill=GREEN, width=2)
# tail: a cone from the sphere's great circle perpendicular to V, length 3.2, to its apex
n1 = norm((V[1], -V[0], 0))
n2 = (V[1] * n1[2] - V[2] * n1[1], V[2] * n1[0] - V[0] * n1[2], V[0] * n1[1] - V[1] * n1[0])
apex = add(O, mul(V, -3.2))
tail = []
for k in range(8):
    a = 2 * math.pi * k / 8
    b = add(O, add(mul(n1, 0.92 * R * math.cos(a)), mul(n2, 0.92 * R * math.sin(a))))
    pa, pb = cam.p(b), cam.p(apex)
    dashed(d, pa, pb, GUIDE, 1)
    tail.append([pa, pb])
data["tail_lines"] = tail
data["tail_apex"] = cam.p(apex)
if vp:
    dashed(d, cam.p(apex), vp, FAINT, 1)
d.line([cam.p(apex), cam.p(add(O, mul(V, 1.6)))], fill=AXIS, width=1)
data["flight_axis"] = [cam.p(apex), cam.p(add(O, mul(V, 1.6)))]
d.line([(oc[0] - 8, oc[1]), (oc[0] + 8, oc[1])], fill=INK, width=2)
d.line([(oc[0], oc[1] - 8), (oc[0], oc[1] + 8)], fill=INK, width=2)
light_arrow(d)
crop_box(d)
img.save(os.path.join(OUT, "e-guide.png"))
save_json(os.path.join(OUT, "e-guide.json"), data)

# ---------------- R: Sunbeam ----------------
img, d = canvas()
cam = Cam(eye=(0, -140, 0), look=(0, 0, 0), f=1100, c=(512, 512))
data = {"slot": "r", "idea": "Sunbeam: the staff head fires one straight beam to the lower-right"}
# explicit placement: the head core at H, the staff axis A (butt -> head) leaving the frame at the left edge, the disk's
# normal N (the beam) toward the lower-right and the viewer; staff frame x = y cross z, y = -N, z = A
H = (-31.0, 0.0, 21.0)
N = norm((0.85, -0.8, -1.0))  # the beam: toward the lower-right corner and the viewer
A0 = norm((0.75, 0.2, 0.62))
A = norm(sub(A0, mul(N, A0[0] * N[0] + A0[1] * N[1] + A0[2] * N[2])))
Y = mul(N, -1)
X = (Y[1] * A[2] - Y[2] * A[1], Y[2] * A[0] - Y[0] * A[2], Y[0] * A[1] - Y[1] * A[0])
tf = lambda q: add(H, add(mul(X, q[0]), add(mul(Y, q[1]), mul(A, q[2] - HEAD_Z))))
data["placement"] = {"head_core": H, "axis": A, "beam_normal": N}
rec = draw_staff(d, cam, tf, data, "staff", axis_ext=4)
# the beam leaves the core along the disk's normal (staff -y), one straight line
core_w = tf((0, 0, HEAD_Z))
nrm = norm(sub(tf((0, -1, HEAD_Z)), core_w))
far = add(core_w, mul(nrm, 135))
pc, pf = cam.p(core_w), cam.p(far)
# clip the beam axis to the canvas edge
data["beam_dir_world"] = nrm
data["beam_axis"] = [pc, pf]
d.line([pc, pf], fill=AXIS, width=2)
# beam edges: a cylinder of radius = core radius; its silhouette lines widen toward the viewer
BEAM_R = 8.0  # beam radius (cm): a little wider than the core it leaves
data["beam_r_cm"] = BEAM_R
side = norm((nrm[1], -nrm[0], 0))
edges = []
for s in (-1, 1):
    a, b = cam.p(add(core_w, mul(side, s * BEAM_R))), cam.p(add(far, mul(side, s * BEAM_R)))
    dashed(d, a, b, ACC, 2)
    edges.append([a, b])
data["beam_edges"] = edges
light_arrow(d, x=W - 140, y=40) if pc[0] < 300 and pc[1] < 300 else light_arrow(d)
crop_box(d)
img.save(os.path.join(OUT, "r-guide.png"))
save_json(os.path.join(OUT, "r-guide.json"), data)
print("ok", OUT)
