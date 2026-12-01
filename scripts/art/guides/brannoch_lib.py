"""Shared maths for Brannoch's frames (owner, 2026-11-30: Claude builds the frame with exact maths, Codex draws on it).
One rigid felling axe, built once in 3D (centimetres) and projected by a real pinhole camera, so every view of it is the
same object: one straight haft axis, the bit square to it, perspective foreshortening computed, not guessed.

Axe (matches art/brannoch/final/axe-master.png): a 90 cm straight ash haft (radius 2 cm, a slightly swollen butt knob), a
steel head whose plane contains the haft axis: flat poll at the back, a long straight top line out to the toe, a straight
cutting edge from toe to heel that runs PARALLEL to the haft (square to the bit direction), a curved beard back to the eye.
The head is a wedge: 5 cm thick at the eye, 0.3 cm at the edge.

Object frame: +Y up the haft (butt at y=0, top at y=HAFT), +X toward the bit, +Z out of the broad face."""
import math

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HAFT = 90.0
R_HAFT = 2.0
# head profile in the X-Y plane (cm), clockwise from the poll top; the edge is TOE -> HEEL, parallel to the haft
HEAD_PROFILE = [(-4.5, 93.0), (17.5, 92.0), (17.5, 72.0), (13.0, 73.5), (8.0, 77.0), (4.5, 81.0), (2.5, 82.5), (-4.5, 82.5)]
TOE, HEEL = (17.5, 92.0), (17.5, 72.0)
EYE_HALF, EDGE_HALF = 2.5, 0.15

font = ImageFont.truetype("C:/Windows/Fonts/arial.ttf", 15)
PAPER, GUIDE, INK, AXIS, EDGE_C, HEAD_C = (244, 239, 230), (175, 165, 150), (50, 44, 38), (220, 60, 40), (30, 120, 200), (30, 140, 90)


def norm(v):
    v = np.asarray(v, float)
    return v / np.linalg.norm(v)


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
    """Pinhole camera at `eye` looking at `target`, world +Y up; `f` focal in px, (cx, cy) the principal point."""

    def __init__(self, eye, target, f, cx, cy, up=(0, 1, 0)):
        self.eye = np.asarray(eye, float)
        self.fwd = norm(np.asarray(target, float) - self.eye)
        self.right = norm(np.cross(self.fwd, up))
        self.up = np.cross(self.right, self.fwd)
        self.f, self.cx, self.cy = f, cx, cy

    def proj(self, p):
        v = np.asarray(p, float) - self.eye
        z = v @ self.fwd
        return (float(self.cx + self.f * (v @ self.right) / z), float(self.cy - self.f * (v @ self.up) / z))

    def depth(self, p):
        return float((np.asarray(p, float) - self.eye) @ self.fwd)

    def vp(self, w):
        w = np.asarray(w, float)
        z = w @ self.fwd
        if abs(z) < 1e-9:
            return None
        return (float(self.cx + self.f * (w @ self.right) / z), float(self.cy - self.f * (w @ self.up) / z))


def head_half(x):
    """Half thickness of the wedge head at profile x."""
    t = min(1.0, max(0.0, (x - 2.0) / (TOE[0] - 2.0)))
    return EYE_HALF + (EDGE_HALF - EYE_HALF) * t


def head_faces():
    """Faces of the head solid (object frame): the two broad faces and the side strips."""
    front = [(x, y, head_half(x)) for x, y in HEAD_PROFILE]
    back = [(x, y, -head_half(x)) for x, y in HEAD_PROFILE]
    faces = [front, back]
    n = len(HEAD_PROFILE)
    for i in range(n):
        j = (i + 1) % n
        faces.append([front[i], front[j], back[j], back[i]])
    return faces


def haft_rings(n_len=24, n_ang=24):
    """Haft as rings of points (object frame): a cylinder with a slightly swollen butt knob."""
    rings = []
    for i in range(n_len + 1):
        y = HAFT * i / n_len
        r = R_HAFT * (1.25 if y < 3 else 1.0)
        rings.append([(r * math.cos(2 * math.pi * k / n_ang), y, r * math.sin(2 * math.pi * k / n_ang)) for k in range(n_ang)])
    return rings


class Pose:
    """World placement of the axe: rotation R then translation T (world = R @ obj + T)."""

    def __init__(self, R, T):
        self.R, self.T = np.asarray(R, float), np.asarray(T, float)

    def w(self, p):
        return self.R @ np.asarray(p, float) + self.T


def silhouette_mask(cam, pose, size, part):
    """Filled mask of the projected head ("head") or haft ("haft") at canvas `size`."""
    m = Image.new("L", size, 0)
    d = ImageDraw.Draw(m)
    if part == "head":
        for f in head_faces():
            d.polygon([cam.proj(pose.w(p)) for p in f], fill=255)
    else:
        rings = haft_rings()
        for a, b in zip(rings[:-1], rings[1:]):
            n = len(a)
            for k in range(n):
                q = [cam.proj(pose.w(p)) for p in (a[k], a[(k + 1) % n], b[(k + 1) % n], b[k])]
                d.polygon(q, fill=255)
        for ring in (rings[0], rings[-1]):
            d.polygon([cam.proj(pose.w(p)) for p in ring], fill=255)
    return m


def contour_points(mask, step=6):
    """Boundary pixels of a mask, ordered roughly by angle around the centroid and thinned to every `step`-th point."""
    a = np.array(mask) > 127
    er = np.array(mask.filter(ImageFilter.MinFilter(3))) > 127
    ys, xs = np.nonzero(a & ~er)
    if len(xs) == 0:
        return []
    cx, cy = xs.mean(), ys.mean()
    order = np.argsort(np.arctan2(ys - cy, xs - cx))
    pts = [(float(xs[i]), float(ys[i])) for i in order]
    return pts[::step]


def draw_axe_frame(d, cam, pose, size, offset=(0, 0), label=None):
    """Draws one axe view (haft outline, head outline, the edge, the straight axis) and returns its json record."""
    ox, oy = offset
    head = silhouette_mask(cam, pose, size, "head")
    haft = silhouette_mask(cam, pose, size, "haft")
    rec = {}
    for name, m, c, w in (("haft", haft, GUIDE, 2), ("head", head, HEAD_C, 3)):
        pts = contour_points(m, 1)
        for x, y in pts:
            d.point((x + ox, y + oy), fill=c)
        a = np.array(m) > 127
        # thicken the outline for visibility
        edge = Image.fromarray(((a & ~(np.array(m.filter(ImageFilter.MinFilter(3))) > 127)) * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(w if w % 2 else w + 1))
        e = np.array(edge) > 127
        ys, xs = np.nonzero(e)
        for x, y in zip(xs[::1], ys[::1]):
            d.point((int(x) + ox, int(y) + oy), fill=c)
        rec[name + "_contour"] = [(x + ox, y + oy) for x, y in contour_points(m, 8)]
    # the cutting edge toe -> heel
    toe, heel = cam.proj(pose.w((*TOE, 0))), cam.proj(pose.w((*HEEL, 0)))
    d.line([(toe[0] + ox, toe[1] + oy), (heel[0] + ox, heel[1] + oy)], fill=EDGE_C, width=3)
    # the straight axis, extended 8 cm past both ends (dashed)
    a0, a1 = cam.proj(pose.w((0, -8, 0))), cam.proj(pose.w((0, HAFT + 10, 0)))
    for s in range(0, 40, 2):
        p = (a0[0] + (a1[0] - a0[0]) * s / 40 + ox, a0[1] + (a1[1] - a0[1]) * s / 40 + oy)
        q = (a0[0] + (a1[0] - a0[0]) * (s + 1) / 40 + ox, a0[1] + (a1[1] - a0[1]) * (s + 1) / 40 + oy)
        d.line([p, q], fill=AXIS, width=2)
    butt, top = cam.proj(pose.w((0, 0, 0))), cam.proj(pose.w((0, HAFT, 0)))
    for p in (butt, top):
        d.ellipse([p[0] + ox - 4, p[1] + oy - 4, p[0] + ox + 4, p[1] + oy + 4], outline=AXIS, width=2)
    if label:
        d.text((ox + 12, oy + 12), label, fill=GUIDE, font=font)
    rec.update(axis=[(butt[0] + ox, butt[1] + oy), (top[0] + ox, top[1] + oy)], edge=[(toe[0] + ox, toe[1] + oy), (heel[0] + ox, heel[1] + oy)],
               projected_length_px=math.hypot(top[0] - butt[0], top[1] - butt[1]))
    return rec


def light_arrow(d, x=40, y=40):
    d.line([(x, y), (x + 55, y + 55)], fill=INK, width=3)
    d.polygon([(x + 64, y + 64), (x + 46, y + 57), (x + 57, y + 46)], fill=INK)
    d.text((x - 10, y - 24), "light", fill=INK, font=font)


# ---- check: overlay a frame json on a painter's step ----

def edge_points(img):
    edges = np.array(img.convert("L").filter(ImageFilter.FIND_EDGES)) > 40
    ys, xs = np.nonzero(edges)
    return np.stack([xs, ys], 1).astype(np.float32)


def nearest(pts, p, r=40):
    m = (np.abs(pts[:, 0] - p[0]) < r) & (np.abs(pts[:, 1] - p[1]) < r)
    if not m.any():
        return float(r)
    return float(np.min(np.hypot(pts[m, 0] - p[0], pts[m, 1] - p[1])))


def check(guide_json, step_png, size, groups, tol=10.0, pct=0.85):
    """For each named group of frame points, the share of points within `tol` px of a drawn edge. Writes an overlay.
    A group passes when at least `pct` of its points sit on a drawn edge (contours get a little slack for brush edges)."""
    im = Image.open(step_png).convert("RGB").resize(size)
    pts = edge_points(im)
    ov = Image.blend(im, Image.new("RGB", im.size, (255, 255, 255)), 0.35)
    d = ImageDraw.Draw(ov)
    ok, report = True, []
    for name, gp in groups.items():
        ds = [nearest(pts, p) for p in gp]
        share = sum(x <= tol for x in ds) / max(1, len(ds))
        good = share >= pct
        ok &= good
        report.append(f"{name}: {share * 100:.0f}% within {tol:.0f}px, mean {sum(ds) / max(1, len(ds)):.1f}px {'OK' if good else 'OFF'}")
        for p, dd in zip(gp, ds):
            c = (220, 30, 30) if dd <= tol else (255, 0, 200)
            d.ellipse([p[0] - 2, p[1] - 2, p[0] + 2, p[1] + 2], fill=c)
    out = step_png[:-4] + "-overlay.png"
    ov.save(out)
    return ok, report, out
