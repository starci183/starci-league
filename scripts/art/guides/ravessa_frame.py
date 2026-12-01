"""Shared maths for Ravessa's frames (docs/ART.md section 2: Claude computes the frame, Codex paints on it, Claude checks).
A pinhole camera, the kunai of the weapon sheet as a 3D model (`common/weapon.png`, front view measured: tip 0, widest
0.437, blade base 0.587, collars, wrapped grip, ring pommel), drawing helpers, and the json writer every frame uses.
Every frame json holds `contours`: [{name, pts, tol}], the lines `ravessa_check.py` measures a painted step against."""
import json
import math
import os

from PIL import Image, ImageDraw, ImageFont

PAPER = (242, 238, 228)
GRID = (225, 218, 205)
GUIDE = (150, 145, 135)
INK = (40, 40, 40)
ACC = (20, 140, 90)  # contours the painter must keep
AXIS = (210, 120, 30)  # axes, flight paths, spokes


def sub(a, b): return (a[0] - b[0], a[1] - b[1], a[2] - b[2])
def add(a, b): return (a[0] + b[0], a[1] + b[1], a[2] + b[2])
def mul(a, k): return (a[0] * k, a[1] * k, a[2] * k)
def dot(a, b): return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
def cross(a, b): return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])


def norm(a):
    n = math.sqrt(dot(a, a))
    return (a[0] / n, a[1] / n, a[2] / n)


class Camera:
    """Pinhole camera at `eye` looking at `target`, world z up; image `w` px wide, vertical fov `fov` (radians)."""

    def __init__(self, eye, target, fov, w, h=None, cx=None, cy=None):
        self.eye, self.w, self.h = eye, w, h or w
        self.f = self.h / 2 / math.tan(fov / 2)
        self.cx = w / 2 if cx is None else cx
        self.cy = self.h / 2 if cy is None else cy
        self.fwd = norm(sub(target, eye))
        self.right = norm(cross(self.fwd, (0, 0, 1)))
        self.up = cross(self.right, self.fwd)

    def proj(self, p):
        d = sub(p, self.eye)
        z = dot(d, self.fwd)
        return (self.cx + self.f * dot(d, self.right) / z, self.cy - self.f * dot(d, self.up) / z)

    def vp(self, direction):
        """Vanishing point of a world direction (None when parallel to the image plane)."""
        z = dot(direction, self.fwd)
        if abs(z) < 1e-9:
            return None
        return (self.cx + self.f * dot(direction, self.right) / z, self.cy - self.f * dot(direction, self.up) / z)


# The kunai of common/weapon.png, length 1 from tip (s=0) to the far side of the ring; w = half width, t = ridge height.
K_TIP, K_WIDE, K_BASE = 0.0, 0.437, 0.587
K_WIDE_W, K_BASE_W, K_RIDGE = 0.127, 0.027, 0.03
K_COLLAR1 = (0.587, 0.620, 0.042)
K_GRIP = (0.620, 0.850, 0.032)
K_COLLAR2 = (0.850, 0.877, 0.042)
K_RING_C, K_RING_R, K_RING_IN = 0.935, 0.062, 0.042


def kunai_frame(axis, roll, view=(0, 1, 0)):
    """Unit axis (tip direction) and roll (radians) -> orthonormal (a, b, n): a along the axis, b across the blade, n its normal.
    Roll 0 turns the flat of the blade to face the camera (`view` = the camera's forward direction)."""
    a = norm(axis)
    b0 = norm(cross(a, view))
    n0 = cross(a, b0)
    b = add(mul(b0, math.cos(roll)), mul(n0, math.sin(roll)))
    n = add(mul(b0, -math.sin(roll)), mul(n0, math.cos(roll)))
    return a, b, n


def kunai_parts(tip, axis, roll, length, cam, across=None):
    """Projected 2D parts of the kunai: blade outline and facet lines, collars, grip, wrap helix, ring; plus its axis.
    `across` (optional world vector) fixes the blade's width direction directly (e.g. the flat of the blade in a swing plane)."""
    a, b, n = kunai_frame(axis, roll, cam.fwd)
    if across is not None:
        b = norm(sub(across, mul(a, dot(across, a))))
        n = cross(a, b)

    def P(s, w=0.0, t=0.0):
        return cam.proj(add(tip, add(mul(a, -s * length), add(mul(b, w * length), mul(n, t * length)))))

    parts = {}
    parts["blade_outline"] = [P(K_TIP), P(K_WIDE, K_WIDE_W), P(K_BASE, K_BASE_W), P(K_BASE, -K_BASE_W), P(K_WIDE, -K_WIDE_W), P(K_TIP)]
    apex = P(K_WIDE, 0, K_RIDGE)
    parts["blade_facets"] = [[P(K_TIP), apex], [apex, P(K_BASE, 0, K_RIDGE * 0.4)], [P(K_WIDE, K_WIDE_W), apex], [P(K_WIDE, -K_WIDE_W), apex]]

    def cylinder(s0, s1, r, name):
        ring0 = [P(s0, r * math.cos(u), r * math.sin(u)) for u in [i / 24 * 2 * math.pi for i in range(25)]]
        ring1 = [P(s1, r * math.cos(u), r * math.sin(u)) for u in [i / 24 * 2 * math.pi for i in range(25)]]
        # silhouette: the two generator lines whose screen offset from the axis is largest
        c0, c1 = P(s0), P(s1)
        d = (c1[0] - c0[0], c1[1] - c0[1])
        L = math.hypot(*d) or 1
        nx, ny = -d[1] / L, d[0] / L
        best = max(range(24), key=lambda i: (ring0[i][0] - c0[0]) * nx + (ring0[i][1] - c0[1]) * ny)
        worst = min(range(24), key=lambda i: (ring0[i][0] - c0[0]) * nx + (ring0[i][1] - c0[1]) * ny)
        parts[name] = {"end0": ring0, "end1": ring1, "side1": [ring0[best], ring1[best]], "side2": [ring0[worst], ring1[worst]]}

    cylinder(*K_COLLAR1, "collar1")
    cylinder(*K_GRIP, "grip")
    cylinder(*K_COLLAR2, "collar2")
    helix = []
    for i in range(121):
        s = K_GRIP[0] + (K_GRIP[1] - K_GRIP[0]) * i / 120
        u = i / 120 * 2 * math.pi * 6
        helix.append((P(s, K_GRIP[2] * math.cos(u), K_GRIP[2] * math.sin(u)), math.sin(u)))
    parts["wrap_front"] = [p for p, z in helix if z > 0]
    # ring pommel lies in the blade plane (a, b)
    parts["ring_outer"] = [P(K_RING_C + K_RING_R * math.cos(u), K_RING_R * math.sin(u)) for u in [i / 48 * 2 * math.pi for i in range(49)]]
    parts["ring_inner"] = [P(K_RING_C + K_RING_IN * math.cos(u), K_RING_IN * math.sin(u)) for u in [i / 48 * 2 * math.pi for i in range(49)]]
    parts["axis"] = [P(-0.05), P(1.05)]
    parts["tip"] = P(K_TIP)
    parts["pommel"] = P(K_RING_C + K_RING_R)
    return parts


def draw_kunai(d, parts, w=3):
    d.line(parts["blade_outline"], fill=ACC, width=w)
    for seg in parts["blade_facets"]:
        d.line(seg, fill=ACC, width=1)
    for k in ("collar1", "grip", "collar2"):
        c = parts[k]
        d.line(c["side1"], fill=ACC, width=w - 1)
        d.line(c["side2"], fill=ACC, width=w - 1)
        d.line(c["end0"], fill=ACC, width=1)
        d.line(c["end1"], fill=ACC, width=1)
    for i in range(0, len(parts["wrap_front"]) - 1):
        p, q = parts["wrap_front"][i], parts["wrap_front"][i + 1]
        if math.hypot(p[0] - q[0], p[1] - q[1]) < 30:
            d.line([p, q], fill=ACC, width=1)
    d.line(parts["ring_outer"], fill=ACC, width=w - 1)
    d.line(parts["ring_inner"], fill=ACC, width=1)


def kunai_contours(parts, tol=8):
    return [
        {"name": "kunai blade", "pts": dense(parts["blade_outline"], 12), "tol": tol},
        {"name": "kunai grip", "pts": dense(parts["grip"]["side1"], 10) + dense(parts["grip"]["side2"], 10), "tol": tol},
        {"name": "kunai ring", "pts": parts["ring_outer"][::3], "tol": tol},
    ]


def dense(pts, step):
    """Resample a polyline every `step` px (the check measures each sample)."""
    out = []
    for i in range(len(pts) - 1):
        a, b = pts[i], pts[i + 1]
        n = max(1, int(math.hypot(b[0] - a[0], b[1] - a[1]) / step))
        out += [(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n) for k in range(n)]
    out.append(tuple(pts[-1]))
    return out


def dashed(d, a, b, fill=AXIS, width=2, n=40):
    for s in range(0, n, 2):
        d.line([(a[0] + (b[0] - a[0]) * s / n, a[1] + (b[1] - a[1]) * s / n),
                (a[0] + (b[0] - a[0]) * (s + 1) / n, a[1] + (b[1] - a[1]) * (s + 1) / n)], fill=fill, width=width)


def light_arrow(d, font, x=40, y=40):
    d.line([(x, y), (x + 55, y + 55)], fill=INK, width=3)
    d.polygon([(x + 64, y + 64), (x + 46, y + 57), (x + 57, y + 46)], fill=INK)
    d.text((x - 10, y - 24), "light", fill=INK, font=font)


def canvas(w=1024, h=1024):
    img = Image.new("RGB", (w, h), PAPER)
    try:
        font = ImageFont.truetype("arial.ttf", 18)
    except OSError:
        font = ImageFont.load_default()
    return img, ImageDraw.Draw(img), font


def r2(p):
    return [round(p[0], 1), round(p[1], 1)]


def save(img, data, out_dir, name):
    os.makedirs(out_dir, exist_ok=True)
    img.save(os.path.join(out_dir, f"{name}-guide.png"))

    def clean(o):
        if isinstance(o, dict):
            return {k: clean(v) for k, v in o.items()}
        if isinstance(o, (list, tuple)):
            if len(o) == 2 and all(isinstance(v, (int, float)) for v in o):
                return r2(o)
            return [clean(v) for v in o]
        if isinstance(o, float):
            return round(o, 3)
        return o

    with open(os.path.join(out_dir, f"{name}-guide.json"), "w") as fh:
        json.dump(clean(data), fh, indent=1)
    print("guide", os.path.join(out_dir, f"{name}-guide.png"))
