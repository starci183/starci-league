"""Aurelle's frame toolkit (owner, 2026-11-30 frame loop): a tiny exact 3D camera plus the one model of her sun staff, shared
by every aurelle_*.py frame script so the staff is the SAME object in the weapon sheet, the R icon, the board and the splash.

The staff (cm, its own frame: z = the straight axis from the butt (0) to the head; the head disk lies in the x-z plane):
  butt cap 0-4 (gold, r 1.8) | white shaft 4-118 (r 1.5) | gold bands at 22, 58, 92, 110 (3 cm, r 1.95)
  gold neck cone 118-130 (r 1.6 -> 3.6) | head centre z 136 (the rim sits on the neck): gold rim ring r 4.6-6.2 (3 cm thick), glowing core sphere r 3.9,
  8 long rays (r 6.2 -> 13.8) at exactly 45 degrees apart, 8 short rays (r 6.2 -> 9.3) offset 22.5 degrees. Total 149.8 cm
  (~6.8 of her 22 cm heads; the sun head 27.6 cm across = ~1.25 heads)."""
import json
import math

from PIL import ImageFont

FONT = ImageFont.truetype("C:/Windows/Fonts/arial.ttf", 15)
SMALL = ImageFont.truetype("C:/Windows/Fonts/arial.ttf", 12)
PAPER, GUIDE, FAINT, INK = (244, 239, 230), (175, 165, 150), (222, 215, 202), (50, 44, 38)
AXIS, ACC, GREEN = (205, 60, 40), (200, 140, 40), (30, 140, 90)


def sub(a, b): return (a[0] - b[0], a[1] - b[1], a[2] - b[2])
def add(a, b): return (a[0] + b[0], a[1] + b[1], a[2] + b[2])
def mul(a, s): return (a[0] * s, a[1] * s, a[2] * s)
def dot(a, b): return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
def cross(a, b): return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])
def norm(a):
    n = math.sqrt(dot(a, a))
    return (a[0] / n, a[1] / n, a[2] / n)


def rot_z(p, a): return (p[0] * math.cos(a) - p[1] * math.sin(a), p[0] * math.sin(a) + p[1] * math.cos(a), p[2])
def rot_x(p, a): return (p[0], p[1] * math.cos(a) - p[2] * math.sin(a), p[1] * math.sin(a) + p[2] * math.cos(a))
def rot_y(p, a): return (p[0] * math.cos(a) + p[2] * math.sin(a), p[1], -p[0] * math.sin(a) + p[2] * math.cos(a))


class Cam:
    """Pinhole camera at `eye` looking at `look`, world z up; `f` in px; `c` = screen centre. ortho=True: parallel projection
    with `scale` px per unit."""

    def __init__(self, eye, look, f=900.0, c=(512, 512), ortho=False, scale=1.0, up=(0, 0, 1)):
        self.eye, self.c, self.f, self.ortho, self.scale = eye, c, f, ortho, scale
        self.fwd = norm(sub(look, eye))
        self.right = norm(cross(self.fwd, up))
        self.up = cross(self.right, self.fwd)

    def p(self, q):
        v = sub(q, self.eye)
        if self.ortho:
            return (self.c[0] + self.scale * dot(v, self.right), self.c[1] - self.scale * dot(v, self.up))
        z = dot(v, self.fwd)
        return (self.c[0] + self.f * dot(v, self.right) / z, self.c[1] - self.f * dot(v, self.up) / z)

    def depth(self, q): return dot(sub(q, self.eye), self.fwd)

    def vp(self, w):
        z = dot(w, self.fwd)
        if self.ortho or abs(z) < 1e-9:
            return None
        return (self.c[0] + self.f * dot(w, self.right) / z, self.c[1] - self.f * dot(w, self.up) / z)


# ---- the staff model ----
BANDS = (22, 58, 92, 110)
# Proportion (owner, 2026-11-30, docs/ART.md 3b): her head (crown to chin) is ~22 cm and she is 7.5 heads tall; the staff stands
# ~6.8 heads (floor to her brow), the sun head is ~1.25 heads from ray tip to ray tip (about head-sized).
HEAD_Z, RIM_IN, RIM_OUT, CORE_R, LONG_R, SHORT_R, RAY_W = 136.0, 4.6, 6.2, 3.9, 13.8, 9.3, 1.6
TOTAL = HEAD_Z + LONG_R


def circle_axial(z, r, n=48):
    """A circle around the axis at height z (bands, shaft sections)."""
    return [(r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n), z) for i in range(n + 1)]


def circle_head(r, n=72, y=0.0):
    """A circle in the head's x-z plane around the head centre."""
    return [(r * math.cos(2 * math.pi * i / n), y, HEAD_Z + r * math.sin(2 * math.pi * i / n)) for i in range(n + 1)]


def rays():
    """The 16 rays as triangles (base left, tip, base right) in the head plane; ray 0 points straight up the axis."""
    out = []
    for i in range(16):
        a = math.pi / 2 + i * math.pi / 8
        r1 = LONG_R if i % 2 == 0 else SHORT_R
        w = RAY_W if i % 2 == 0 else RAY_W * 0.7
        ux, uz = math.cos(a), math.sin(a)
        nx, nz = -uz, ux
        b1 = (RIM_OUT * ux + w * nx, 0.0, HEAD_Z + RIM_OUT * uz + w * nz)
        b2 = (RIM_OUT * ux - w * nx, 0.0, HEAD_Z + RIM_OUT * uz - w * nz)
        tip = (r1 * ux, 0.0, HEAD_Z + r1 * uz)
        out.append({"long": i % 2 == 0, "angle_deg": round(math.degrees(a) % 360, 2), "tri": [b1, tip, b2]})
    return out


def place(p, origin, yaw=0.0, pitch=0.0, roll=0.0, s=1.0):
    """Moves a staff-frame point into the world: spin about the axis (roll), tilt (pitch about x), turn (yaw about z),
    scale, then translate."""
    q = rot_z(p, roll)
    q = rot_x(q, pitch)
    q = rot_y(q, 0.0)
    q = rot_z(q, yaw)
    return add(mul(q, s), origin)


def draw_staff(d, cam, tf, json_out, key, axis_ext=0.0, head_only=False, width=2):
    """Projects the staff through `tf` (staff point -> world point) and `cam`; draws the straight axis (red, extended by
    axis_ext cm past both ends), the shaft silhouette, bands, neck, rim, core and the 16 rays. Records every point."""
    P = lambda q: cam.p(tf(q))
    rec = {}
    a0, a1 = P((0, 0, -axis_ext)), P((0, 0, TOTAL + axis_ext))
    rec["axis"] = [a0, a1]
    d.line([a0, a1], fill=AXIS, width=1)
    if not head_only:
        # shaft silhouette: offset the projected axis by the projected radius at each end
        for z0, z1, r in ((4, 118, 1.5), (0, 4, 1.8)):
            for sgn in (-1, 1):
                pts = []
                for z in (z0, z1):
                    c = P((0, 0, z))
                    ring = [P(q) for q in circle_axial(z, r, 24)]
                    # widest point of the section perpendicular to the axis direction on screen
                    ax = (a1[0] - a0[0], a1[1] - a0[1])
                    L = math.hypot(*ax) or 1
                    nx, ny = -ax[1] / L, ax[0] / L
                    ext = max(((q[0] - c[0]) * nx + (q[1] - c[1]) * ny) * sgn for q in ring)
                    pts.append((c[0] + nx * ext * sgn, c[1] + ny * ext * sgn))
                d.line(pts, fill=INK, width=width)
        rec["bands"] = []
        for z in BANDS:
            for zz in (z - 1.5, z + 1.5):
                ring = [P(q) for q in circle_axial(zz, 1.95)]
                d.line(ring, fill=ACC, width=width)
            rec["bands"].append([P((0, 0, z - 1.5)), P((0, 0, z + 1.5))])
    # neck cone
    for zz, r in ((118, 1.6), (130, 3.6)):
        d.line([P(q) for q in circle_axial(zz, r)], fill=ACC, width=width)
    rec["neck"] = [P((0, 0, 118)), P((0, 0, 130))]
    # head: rim (front and back faces), core, rays
    rims = []
    for y in (-1.5, 1.5):
        for r in (RIM_IN, RIM_OUT):
            ring = [P(q) for q in circle_head(r, y=y)]
            d.line(ring, fill=ACC, width=width)
            rims.append(ring[::6])
    rec["rim"] = rims
    core = [P(q) for q in circle_head(CORE_R)]
    d.line(core, fill=GREEN, width=width)
    rec["core_centre"] = P((0, 0, HEAD_Z))
    rec["rays"] = []
    for r in rays():
        tri = [P(q) for q in r["tri"]]
        d.line(tri, fill=ACC if r["long"] else GUIDE, width=width)
        rec["rays"].append({"long": r["long"], "angle_deg": r["angle_deg"], "tri": tri})
    c = rec["core_centre"]
    d.line([(c[0] - 6, c[1]), (c[0] + 6, c[1])], fill=INK, width=1)
    d.line([(c[0], c[1] - 6), (c[0], c[1] + 6)], fill=INK, width=1)
    json_out[key] = rec
    return rec


def light_arrow(d, x=40, y=40):
    d.line([(x, y), (x + 55, y + 55)], fill=INK, width=3)
    d.polygon([(x + 64, y + 64), (x + 46, y + 57), (x + 57, y + 46)], fill=INK)
    d.text((x - 10, y - 24), "light", fill=INK, font=FONT)


def dashed(d, a, b, col, w=2, dash=12, gap=8):
    L = math.dist(a, b)
    if L < 1:
        return
    ux, uy = (b[0] - a[0]) / L, (b[1] - a[1]) / L
    t = 0.0
    while t < L:
        e = min(t + dash, L)
        d.line([(a[0] + ux * t, a[1] + uy * t), (a[0] + ux * e, a[1] + uy * e)], fill=col, width=w)
        t = e + gap


def save_json(path, data):
    def r(o):
        if isinstance(o, float):
            return round(o, 2)
        if isinstance(o, (list, tuple)):
            return [r(x) for x in o]
        if isinstance(o, dict):
            return {k: r(v) for k, v in o.items()}
        return o
    json.dump(r(data), open(path, "w"), indent=1)
