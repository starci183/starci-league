"""Krillmaw's shared frame maths (owner, 2026-11-30: Claude builds every frame with code and exact maths; Codex paints on it).
The ONE water gun of Krillmaw is his right claw hardened into a brass-banded cannon (card.jpg): a rigid object built here once
in its own units and placed by a pose, so every frame (weapon sheet, icons, board piece, VFX keyframes) projects the very
same object through a real pinhole camera.

Gun units: 1 unit = 1 cm. The barrel axis is +X from the wrist knuckle (x=0) to the muzzle (x=MUZZLE); +Y is up, +Z toward
the viewer in the side view. Every circle of the gun is a cross-section perpendicular to that one straight axis."""
import math

import numpy as np
from PIL import ImageDraw, ImageFont

PAPER, GRID, GUIDE, INK = (244, 239, 230), (225, 218, 205), (175, 165, 150), (50, 44, 38)
AXIS, RING, JET, ACC = (215, 40, 40), (200, 140, 40), (40, 120, 210), (30, 140, 90)
font = ImageFont.truetype("C:/Windows/Fonts/arial.ttf", 15)
small = ImageFont.truetype("C:/Windows/Fonts/arial.ttf", 12)

# --- the gun: cross-sections along the axis (x, radius, kind) -------------------------------------------------------------
KNUCKLE = 0.0
MUZZLE = 62.0
BARREL_R = 11.0
RING_R, RING_W = 12.5, 3.0
RINGS_X = (16.0, 30.0, 44.0)  # three IDENTICAL brass bands, equal spacing 14 cm
BORE_R = 6.0
MUZZLE_R = 13.5  # the brass muzzle lip
SECTIONS = [
    (KNUCKLE + 2.0, 7.5, "knuckle"),
    (6.0, 10.0, "shell"),
    (10.0, BARREL_R, "shell"),
    *[(x + dx, RING_R, "ring") for x in RINGS_X for dx in (-RING_W / 2, RING_W / 2)],
    (54.0, BARREL_R, "shell"),
    (MUZZLE - 4.0, MUZZLE_R, "muzzle"),
    (MUZZLE, MUZZLE_R, "muzzle"),
    (MUZZLE, BORE_R, "bore"),
]
# The pincer: a fixed finger above and a movable finger below, mirror images in the vertical plane through the axis,
# rooted on the barrel just behind the muzzle lip, opening like jaws round the bore. Points are (x, y) in that plane.
_FINGER_CTRL = [(50.0, 11.0), (58.0, 16.0), (66.0, 18.5), (74.0, 17.5), (80.0, 14.0), (83.0, 10.0), (78.0, 11.5),
                (70.0, 13.5), (63.0, 13.0)]


def _closed_spline(ctrl, per=8):
    """Closed Catmull-Rom spline through the control points: the smooth computed outline of one finger."""
    n, out = len(ctrl), []
    for i in range(n):
        p0, p1, p2, p3 = (np.array(ctrl[(i + k) % n]) for k in (-1, 0, 1, 2))
        for t in np.linspace(0, 1, per, endpoint=False):
            out.append(tuple(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t
                                    + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3)))
    return out


FINGER = _closed_spline(_FINGER_CTRL)
FINGER_W = 4.0  # half the finger's thickness across the jaw plane (cm) at its root; it tapers to 1 cm at the tip


def finger_halfwidth(x):
    return 1.0 + (FINGER_W - 1.0) * max(0.0, min(1.0, (83.0 - x) / 33.0))


def rot_x(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])


def rot_y(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])


def rot_z(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])


class Camera:
    """A pinhole camera at `eye` looking at `target`, world +Y up, focal length f in px, principal point (cx, cy)."""

    def __init__(self, eye, target, f, cx, cy):
        self.eye, self.f, self.cx, self.cy = np.array(eye, float), f, cx, cy
        fwd = np.array(target, float) - self.eye
        self.fwd = fwd / np.linalg.norm(fwd)
        r = np.cross(self.fwd, (0, 1, 0))
        self.right = r / np.linalg.norm(r)
        self.up = np.cross(self.right, self.fwd)

    def proj(self, p):
        v = np.array(p, float) - self.eye
        z = v @ self.fwd
        return (float(self.cx + self.f * (v @ self.right) / z), float(self.cy - self.f * (v @ self.up) / z))

    def depth(self, p):
        return float((np.array(p, float) - self.eye) @ self.fwd)

    def vp(self, w):
        w = np.array(w, float)
        z = w @ self.fwd
        return None if abs(z) < 1e-9 else (float(self.cx + self.f * (w @ self.right) / z), float(self.cy - self.f * (w @ self.up) / z))


class Pose:
    """World point of a gun-space point: R @ (p * scale) + T."""

    def __init__(self, R, T, scale=1.0):
        self.R, self.T, self.s = np.array(R, float), np.array(T, float), scale

    def w(self, p):
        return self.R @ (np.array(p, float) * self.s) + self.T


def circle(x, r, n=72):
    return [(x, r * math.cos(t), r * math.sin(t)) for t in np.linspace(0, 2 * math.pi, n + 1)]


def dashed(d, a, b, fill, width=2, n=30):
    for s in range(0, n, 2):
        d.line([(a[0] + (b[0] - a[0]) * s / n, a[1] + (b[1] - a[1]) * s / n),
                (a[0] + (b[0] - a[0]) * (s + 1) / n, a[1] + (b[1] - a[1]) * (s + 1) / n)], fill=fill, width=width)


def gun_frame(d: ImageDraw.ImageDraw, cam: Camera, pose: Pose, offset=(0, 0), extend=0.0, label=None):
    """Draws the gun's computed frame (axis, every cross-section ellipse, the silhouette generators, both pincer fingers)
    and returns every projected point. `extend` continues the axis beyond the muzzle (cm), e.g. the jet's line."""
    ox, oy = offset
    P = lambda p: (lambda q: (q[0] + ox, q[1] + oy))(cam.proj(pose.w(p)))  # noqa: E731
    rec = {"sections": [], "fingers": []}
    # silhouette generators: lines along the barrel at 8 angles (straight, parallel to the axis)
    for k in range(8):
        t = k * math.pi / 4
        pts = [P((x, r * math.cos(t), r * math.sin(t))) for x, r, kind in SECTIONS if kind != "bore"]
        d.line(pts, fill=GRID, width=1)
    for x, r, kind in SECTIONS:
        pts = [P(p) for p in circle(x, r)]
        col = RING if kind in ("ring", "muzzle") else (INK if kind == "bore" else GUIDE)
        d.line(pts, fill=col, width=2 if kind != "shell" else 1)
        rec["sections"].append({"x_cm": x, "r_cm": r, "kind": kind, "pts": pts[::6]})
    for sgn in (1, -1):  # fixed finger (up) and movable finger (down): one shape mirrored
        pts = [P((x, sgn * y, 0.0)) for x, y in FINGER]
        d.line(pts + [pts[0]], fill=ACC, width=3)
        rec["fingers"].append(pts)
        # its thickness: the outline offset to both faces of the finger (+-z); edge-on (top view) this is the finger's shape
        half = len(FINGER) // 2
        outer = FINGER[:half + 1]
        faces = [P((x, sgn * y, finger_halfwidth(x))) for x, y in outer] + [P((x, sgn * y, -finger_halfwidth(x))) for x, y in outer[::-1]]
        d.line(faces + [faces[0]], fill=ACC, width=2)
        rec.setdefault("finger_faces", []).append(faces)
    a0, a1 = P((KNUCKLE - 6, 0, 0)), P((MUZZLE + extend, 0, 0))
    dashed(d, a0, a1, AXIS, 2, 60 if extend else 30)
    rec["axis"] = [a0, a1]
    rec["muzzle_centre"] = P((MUZZLE, 0, 0))
    rec["knuckle_centre"] = P((KNUCKLE, 0, 0))
    if label:
        d.text((ox + 14, oy + 12), label, fill=INK, font=font)
    return rec


def light_arrow(d, x=40, y=40):
    d.line([(x, y), (x + 55, y + 55)], fill=INK, width=3)
    d.polygon([(x + 64, y + 64), (x + 46, y + 57), (x + 57, y + 46)], fill=INK)
    d.text((x - 10, y - 24), "light", fill=INK, font=font)
