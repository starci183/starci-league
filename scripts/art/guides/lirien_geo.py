"""Shared maths for Lirien's frames (owner, 2026-11-30 frame loop, docs/ART.md section 2): one pinhole camera per image,
projection, vanishing points, perspective circles, the light arrow, dashed axes. Every frame script of Lirien imports it.
World: z is up, the camera looks along its forward vector; screen y grows downward."""
import json
import math

from PIL import Image, ImageDraw, ImageFont

PAPER = (244, 239, 230)
GUIDE = (175, 165, 150)
FAINT = (222, 214, 200)
INK = (50, 44, 38)
ACC = (200, 120, 30)  # axes, paths (the one accent colour)
ACC2 = (40, 120, 170)  # computed contours of repeated parts
VIOLET = (130, 70, 190)
FONT = ImageFont.truetype("C:/Windows/Fonts/arial.ttf", 15)
SMALL = ImageFont.truetype("C:/Windows/Fonts/arial.ttf", 12)


def add(a, b): return (a[0] + b[0], a[1] + b[1], a[2] + b[2])
def sub(a, b): return (a[0] - b[0], a[1] - b[1], a[2] - b[2])
def mul(a, k): return (a[0] * k, a[1] * k, a[2] * k)
def dot(a, b): return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
def cross(a, b): return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])
def norm(a):
    n = math.sqrt(dot(a, a))
    return (a[0] / n, a[1] / n, a[2] / n)


def rot_z(p, a):
    c, s = math.cos(a), math.sin(a)
    return (p[0] * c - p[1] * s, p[0] * s + p[1] * c, p[2])


def rot_x(p, a):
    c, s = math.cos(a), math.sin(a)
    return (p[0], p[1] * c - p[2] * s, p[1] * s + p[2] * c)


def rot_y(p, a):
    c, s = math.cos(a), math.sin(a)
    return (p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c)


class Camera:
    """Pinhole camera at `eye` looking at `target`; focal length `f` px; principal point (cx, cy)."""

    def __init__(self, eye, target, f, cx, cy, up=(0, 0, 1)):
        self.eye, self.f, self.cx, self.cy = eye, f, cx, cy
        self.fwd = norm(sub(target, eye))
        self.right = norm(cross(self.fwd, up))
        self.up = cross(self.right, self.fwd)

    def depth(self, p):
        return dot(sub(p, self.eye), self.fwd)

    def proj(self, p):
        v = sub(p, self.eye)
        z = dot(v, self.fwd)
        return (self.cx + self.f * dot(v, self.right) / z, self.cy - self.f * dot(v, self.up) / z)

    def vp(self, w):
        z = dot(w, self.fwd)
        if abs(z) < 1e-9:
            return None
        return (self.cx + self.f * dot(w, self.right) / z, self.cy - self.f * dot(w, self.up) / z)

    def horizon_y(self):
        """Screen y of the horizon (vanishing line of the ground plane), valid while the camera has no roll."""
        h = (self.fwd[0], self.fwd[1], 0.0)
        return self.vp(norm(h))[1]

    def json(self):
        return {"eye": self.eye, "f": self.f, "cx": self.cx, "cy": self.cy, "fwd": self.fwd, "right": self.right, "up": self.up}


def circle3(c, u, v, r, n=72):
    """Points of a 3D circle centre c in the plane spanned by unit vectors u, v."""
    return [add(c, add(mul(u, r * math.cos(2 * math.pi * i / n)), mul(v, r * math.sin(2 * math.pi * i / n)))) for i in range(n + 1)]


def basis(axis):
    """Two unit vectors perpendicular to `axis`."""
    a = norm(axis)
    t = (1, 0, 0) if abs(a[0]) < 0.9 else (0, 1, 0)
    u = norm(cross(a, t))
    return u, cross(a, u)


def dashed(d, a, b, col, w=2, dash=12, gap=8, arrow=False):
    L = math.dist(a, b)
    if L < 1:
        return
    ux, uy = (b[0] - a[0]) / L, (b[1] - a[1]) / L
    t = 0
    while t < L:
        e = min(t + dash, L)
        d.line([(a[0] + ux * t, a[1] + uy * t), (a[0] + ux * e, a[1] + uy * e)], fill=col, width=w)
        t = e + gap
    if arrow:
        s = 16
        d.polygon([b, (b[0] - ux * s - uy * s * 0.5, b[1] - uy * s + ux * s * 0.5), (b[0] - ux * s + uy * s * 0.5, b[1] - uy * s - ux * s * 0.5)], fill=col)


def light_arrow(d, x=40, y=40):
    d.line([(x, y), (x + 55, y + 55)], fill=INK, width=3)
    d.polygon([(x + 64, y + 64), (x + 46, y + 57), (x + 57, y + 46)], fill=INK)
    d.text((x - 10, y - 24), "light", fill=INK, font=FONT)


def cross_mark(d, p, col=INK, s=9, w=2):
    d.line([(p[0] - s, p[1]), (p[0] + s, p[1])], fill=col, width=w)
    d.line([(p[0], p[1] - s), (p[0], p[1] + s)], fill=col, width=w)


def new(w, h):
    img = Image.new("RGB", (w, h), PAPER)
    return img, ImageDraw.Draw(img)


def r2(p):
    return [round(p[0], 1), round(p[1], 1)]


def save(img, data, path_png):
    img.save(path_png)
    json.dump(data, open(path_png[:-4] + ".json", "w"), indent=1)
    print("frame", path_png)
