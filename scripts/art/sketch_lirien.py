"""Claude-drawn construction sketches for Lirien (owner, 2026-11-30: "phác full cho con nữ hoàng pha lê, màu trắng ngà").

Pass 1 of docs/ART.md drawn by code instead of an image model, so the geometry is exact: a pinhole camera projects 3D
solids, horizon and vanishing points are computed from the camera, every rigid axis is one straight line, projectile paths
are straight in 3D, far things shrink by real perspective, faces are shaded by one light from the upper-left.
Lirien's crystal is IVORY WHITE (not blue).

Output (art/style-test/heroes/lirien/claude/): board.png, splash.png, icon-q/e/r/p.png, anim-q/e/r/p.mp4, anim-all.mp4.
Run: python scripts/art/sketch_lirien.py
"""
import math
import os
import subprocess

from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, "art", "style-test", "heroes", "lirien", "claude")
os.makedirs(OUT, exist_ok=True)

SS = 3  # supersampling for smooth lines
PAPER = (247, 244, 236)
INK = (60, 54, 44)
GUIDE = (196, 188, 172)
PATH = (200, 150, 60)  # accent: axes and flight paths
# Ivory crystal: lit, mid, shadow planes and edges
IVORY = [(253, 249, 238), (236, 226, 202), (205, 192, 160), (150, 134, 100)]
GLOW = (255, 247, 222)
FONT = "C:/Windows/Fonts/arial.ttf"


def font(px):
    return ImageFont.truetype(FONT, px * SS)


# ---------------------------------------------------------------- 3D camera ----
def sub(a, b): return (a[0] - b[0], a[1] - b[1], a[2] - b[2])
def add(a, b): return (a[0] + b[0], a[1] + b[1], a[2] + b[2])
def mul(a, k): return (a[0] * k, a[1] * k, a[2] * k)
def dot(a, b): return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
def cross(a, b): return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])
def norm(a):
    l = math.sqrt(dot(a, a)) or 1
    return (a[0] / l, a[1] / l, a[2] / l)


LIGHT = norm((-0.6, 0.75, 0.45))  # from the upper-left front (y up)


class Cam:
    """Pinhole camera looking from `eye` at `at`; image size W x H (final pixels), focal in pixels."""

    def __init__(self, eye, at, W, H, focal):
        self.eye, self.W, self.H, self.f = eye, W, H, focal
        self.fw = norm(sub(at, eye))
        self.rt = norm(cross(self.fw, (0, 1, 0)))
        self.up = cross(self.rt, self.fw)

    def cam(self, p):
        d = sub(p, self.eye)
        return dot(d, self.rt), dot(d, self.up), dot(d, self.fw)

    def proj(self, p):
        x, y, z = self.cam(p)
        z = max(z, 1e-3)
        return (self.W / 2 + self.f * x / z) * SS, (self.H / 2 - self.f * y / z) * SS

    def vp(self, d):
        """Vanishing point of a world direction (None when parallel to the image plane)."""
        x, y, z = dot(d, self.rt), dot(d, self.up), dot(d, self.fw)
        if abs(z) < 1e-6:
            return None
        return (self.W / 2 + self.f * x / z) * SS, (self.H / 2 - self.f * y / z) * SS

    def depth(self, p):
        return self.cam(p)[2]


# ---------------------------------------------------------------- solids ----
def frame(axis):
    """Two unit vectors perpendicular to `axis`."""
    a = norm(axis)
    ref = (0, 1, 0) if abs(a[1]) < 0.9 else (1, 0, 0)
    u = norm(cross(a, ref))
    v = cross(a, u)
    return a, u, v


def bipyramid(c, axis, length, radius, sides=6, mid=0.5, twist=0.3):
    """A crystal shard: an n-gon belt with two tips along `axis` (centre c). Returns (verts, faces)."""
    a, u, v = frame(axis)
    tip1 = add(c, mul(a, length * (1 - mid)))
    tip2 = sub(c, mul(a, length * mid))
    belt = [add(c, add(mul(u, radius * math.cos(twist + i * 2 * math.pi / sides)), mul(v, radius * math.sin(twist + i * 2 * math.pi / sides)))) for i in range(sides)]
    verts = [tip1, tip2] + belt
    faces = []
    for i in range(sides):
        j = (i + 1) % sides
        faces.append([0, 2 + i, 2 + j])
        faces.append([1, 2 + j, 2 + i])
    return verts, faces


def prism(c, axis, length, radius, sides=6, cap=0.25, twist=0.0):
    """A crystal prism with pyramid caps (the passive's prism, spires)."""
    a, u, v = frame(axis)
    h = length / 2
    ring = lambda off: [add(add(c, mul(a, off)), add(mul(u, radius * math.cos(twist + i * 2 * math.pi / sides)), mul(v, radius * math.sin(twist + i * 2 * math.pi / sides)))) for i in range(sides)]
    top, bot = ring(h * (1 - cap)), ring(-h * (1 - cap))
    verts = [add(c, mul(a, h)), sub(c, mul(a, h))] + top + bot
    faces = []
    for i in range(sides):
        j = (i + 1) % sides
        faces.append([0, 2 + i, 2 + j])
        faces.append([1, 2 + sides + j, 2 + sides + i])
        faces.append([2 + i, 2 + sides + i, 2 + sides + j, 2 + j])
    return verts, faces


def box(c, sx, sy, sz, yaw=0.0):
    cy, sy_ = math.cos(yaw), math.sin(yaw)
    pts = []
    for dx in (-1, 1):
        for dy in (-1, 1):
            for dz in (-1, 1):
                x, y, z = dx * sx / 2, dy * sy / 2, dz * sz / 2
                pts.append((c[0] + x * cy - z * sy_, c[1] + y, c[2] + x * sy_ + z * cy))
    faces = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]]
    return pts, faces


def draw_solid(d, cam, solid, alpha=255, scale_light=1.0, outline=INK, glow=False):
    """Painter's algorithm on faces; shading by the face normal against LIGHT, ivory palette."""
    verts, faces = solid
    centre = mul(verts[0], 0)
    for p in verts:
        centre = add(centre, p)
    centre = mul(centre, 1 / len(verts))
    items = []
    for f in faces:
        pts = [verts[i] for i in f]
        n = norm(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0])))
        fc = mul(pts[0], 0)
        for p in pts:
            fc = add(fc, p)
        fc = mul(fc, 1 / len(pts))
        if dot(n, sub(fc, centre)) < 0:
            n = mul(n, -1)
        if dot(n, sub(cam.eye, fc)) <= 0:
            continue  # back face
        lam = dot(n, LIGHT) * scale_light
        col = IVORY[0] if lam > 0.45 else IVORY[1] if lam > 0.05 else IVORY[2]
        if glow:
            col = GLOW
        items.append((cam.depth(fc), [cam.proj(p) for p in pts], col))
    items.sort(key=lambda t: -t[0])
    for _, poly, col in items:
        d.polygon(poly, fill=col + (alpha,), outline=outline + (alpha,))
        d.line(poly + [poly[0]], fill=outline + (alpha,), width=max(1, SS))


def dashed(d, a, b, col=PATH, width=2, dash=14, gap=9, arrow=True):
    L = math.dist(a, b)
    if L < 1:
        return
    ux, uy = (b[0] - a[0]) / L, (b[1] - a[1]) / L
    t = 0
    while t < L:
        e = min(t + dash * SS, L)
        d.line([(a[0] + ux * t, a[1] + uy * t), (a[0] + ux * e, a[1] + uy * e)], fill=col, width=width * SS)
        t = e + gap * SS
    if arrow:
        s = 14 * SS
        left = (b[0] - ux * s - uy * s * 0.5, b[1] - uy * s + ux * s * 0.5)
        right = (b[0] - ux * s + uy * s * 0.5, b[1] - uy * s - ux * s * 0.5)
        d.polygon([b, left, right], fill=col)


def guides(d, cam, dirs, W, H, label=True):
    """Horizon and vanishing points of the given world directions, with a fan of perspective guides."""
    hz = cam.vp((1, 0, 0)) or cam.vp((0, 0, 1))
    vps = [v for v in (cam.vp(x) for x in dirs) if v]
    if vps:
        y = sum(v[1] for v in vps if abs(v[1]) < H * SS * 3) / max(1, len([v for v in vps if abs(v[1]) < H * SS * 3]))
        d.line([(0, y), (W * SS, y)], fill=GUIDE, width=SS)
        if label:
            d.text((8 * SS, y - 22 * SS), "horizon", fill=GUIDE, font=font(12))
    for v in vps:
        for k in range(9):
            tx = (k / 8) * W * SS
            for ty in (0, H * SS):
                d.line([v, (tx, ty)], fill=GUIDE + (90,), width=1)
        if -W * SS < v[0] < 2 * W * SS and -H * SS < v[1] < 2 * H * SS:
            x, y = v
            d.line([(x - 8 * SS, y), (x + 8 * SS, y)], fill=INK, width=SS)
            d.line([(x, y - 8 * SS), (x, y + 8 * SS)], fill=INK, width=SS)
            if label:
                d.text((x + 6 * SS, y + 4 * SS), "VP", fill=INK, font=font(12))


def light_arrow(d, x=40, y=40):
    d.line([(x * SS, y * SS), ((x + 46) * SS, (y + 46) * SS)], fill=INK, width=2 * SS)
    d.polygon([((x + 52) * SS, (y + 52) * SS), ((x + 38) * SS, (y + 46) * SS), ((x + 46) * SS, (y + 38) * SS)], fill=INK)
    d.text(((x - 4) * SS, (y - 22) * SS), "L", fill=INK, font=font(16))


def canvas(W, H):
    im = Image.new("RGBA", (W * SS, H * SS), PAPER + (255,))
    return im, ImageDraw.Draw(im, "RGBA")


def save(im, name, W, H):
    im.resize((W, H), Image.LANCZOS).convert("RGB").save(os.path.join(OUT, name))


def notes(d, lines, W, H):
    y = H - 18 * len(lines) - 10
    for ln in lines:
        d.text((14 * SS, y * SS), ln, fill=INK, font=font(13))
        y += 18


# ---------------------------------------------------------------- mannequin ----
def ellipse(d, c, rx, ry, fill, outline=INK, width=2):
    d.ellipse([c[0] - rx, c[1] - ry, c[0] + rx, c[1] + ry], fill=fill, outline=outline, width=width * SS)


def queen_mannequin(d, cam, base, scale=1.0, sceptre=True, axis_col=PATH):
    """Lirien as construction blocks (world units, y up). Returns the sceptre's projected axis ends."""
    s = scale
    P = lambda x, y, z: cam.proj((base[0] + x * s, base[1] + y * s, base[2] + z * s))
    # gown: a cone frustum from waist to the cut
    waist_l, waist_r = P(-0.32, 1.25, 0), P(0.32, 1.25, 0)
    hem_l, hem_r = P(-0.75, 0.0, 0), P(0.75, 0.0, 0)
    d.polygon([waist_l, waist_r, hem_r, hem_l], fill=IVORY[1] + (255,), outline=INK)
    d.line([P(0, 1.25, 0), P(0, 0, 0)], fill=GUIDE, width=SS)
    # ribcage and pelvis boxes
    draw_solid(d, cam, box((base[0], base[1] + 1.55 * s, base[2]), 0.62 * s, 0.6 * s, 0.34 * s, 0.25))
    draw_solid(d, cam, box((base[0], base[1] + 1.18 * s, base[2]), 0.5 * s, 0.26 * s, 0.32 * s, 0.25))
    # neck, head sphere with centre and eye lines (three-quarter turn)
    d.line([P(0, 1.85, 0), P(0.02, 2.02, 0)], fill=INK, width=3 * SS)
    hc = P(0.03, 2.22, 0)
    r = abs(P(0.2, 2.22, 0)[0] - hc[0])
    ellipse(d, hc, r, r * 1.12, IVORY[0] + (255,))
    d.arc([hc[0] - r * 0.55, hc[1] - r * 1.12, hc[0] + r * 0.55, hc[1] + r * 1.12], 270, 90, fill=PATH, width=SS * 2)  # centre line
    d.line([(hc[0] - r, hc[1] + r * 0.05), (hc[0] + r, hc[1] + r * 0.05)], fill=PATH, width=SS * 2)  # eye line
    # crown: five ivory crystal spikes on the head
    for i, (dx, h) in enumerate([(-0.14, 0.18), (-0.07, 0.26), (0.0, 0.34), (0.07, 0.26), (0.14, 0.18)]):
        draw_solid(d, cam, bipyramid((base[0] + (0.03 + dx) * s, base[1] + (2.42 + h / 2) * s, base[2] + 0.02 * s), (0.0, 1, 0.0), h * s, 0.035 * s, 4, 0.3))
    # hair mass: flowing curve guides (soft, final is smooth)
    d.line([P(-0.18, 2.3, 0), P(-0.42, 1.9, 0), P(-0.5, 1.4, 0)], fill=GUIDE, width=2 * SS)
    d.line([P(0.2, 2.3, 0), P(0.42, 1.95, 0), P(0.46, 1.5, 0)], fill=GUIDE, width=2 * SS)
    # right arm (her right = screen left) raised holding the sceptre; left hand on the hip
    sh_r, el_r, hand = (-0.33, 1.78, 0.05), (-0.62, 2.05, 0.25), (-0.66, 2.45, 0.35)
    sh_l, el_l, hand_l = (0.33, 1.78, 0), (0.55, 1.45, 0.05), (0.34, 1.22, 0.12)
    for a, b in ((sh_r, el_r), (el_r, hand), (sh_l, el_l), (el_l, hand_l)):
        d.line([P(*a), P(*b)], fill=INK, width=int(9 * s * 4) if s < 1 else 7 * SS)
    ellipse(d, P(*hand), 9 * SS * s * 1.6, 9 * SS * s * 1.6, IVORY[1] + (255,))
    ends = None
    if sceptre:
        # the sceptre: ONE straight axis through the hand, crystal head above, butt below (rigid)
        ax = norm((-0.18, 1, 0.12))
        top = add(add((base[0], base[1], base[2]), mul(hand, s)), mul(ax, 1.3 * s))
        butt = sub(add((base[0], base[1], base[2]), mul(hand, s)), mul(ax, 1.5 * s))
        d.line([cam.proj(butt), cam.proj(top)], fill=IVORY[3], width=5 * SS)
        draw_solid(d, cam, bipyramid(add(top, mul(ax, 0.18 * s)), ax, 0.42 * s, 0.09 * s, 6, 0.35))
        ends = (cam.proj(sub(butt, mul(ax, 0.2 * s))), cam.proj(add(top, mul(ax, 0.5 * s))))
        dashed(d, ends[0], ends[1], axis_col, 2, arrow=False)
    return ends


# ---------------------------------------------------------------- pieces ----
def sketch_board():
    W = H = 1024
    im, d = canvas(W, H)
    cam = Cam((0, 1.6, 6.2), (0, 1.55, 0), W, H, 1100)
    guides(d, cam, [(1, 0, 0), (0, 0, 1)], W, H)
    # the frontal square card (flat, facing the viewer), bottom ~ at the gown cut
    sq = [cam.proj((-1.5, 0, 0.6)), cam.proj((1.5, 0, 0.6)), cam.proj((1.5, 2.55, 0.6)), cam.proj((-1.5, 2.55, 0.6))]
    d.polygon(sq, fill=(234, 228, 214, 255), outline=(150, 120, 60), width=4 * SS)
    queen_mannequin(d, cam, (0, 0, 0), 1.0)
    # cut line exactly at the square's bottom edge
    d.line([sq[0], sq[1]], fill=PATH, width=3 * SS)
    light_arrow(d)
    notes(d, ["BOARD PIECE: frontal square card; body inside, crown + sceptre rise above the top edge;",
              "straight cut at the square's bottom. Sceptre = one straight axis through the hand (dashed).",
              "Crystal: IVORY WHITE. Final: smooth organic body, flowing gown and hair (blocks are scaffolding)."], W, H)
    save(im, "board.png", W, H)


def sketch_splash():
    W = H = 1024
    im, d = canvas(W, H)
    cam = Cam((0.35, 2.15, 2.2), (0.0, 2.05, 0), W, H, 1150)
    guides(d, cam, [(1, 0, 0), (0, 0, 1)], W, H)
    queen_mannequin(d, cam, (0, 0, 0), 1.0)
    # framing: face about half the frame, eyes on the upper third
    d.line([(0, H / 3 * SS), (W * SS, H / 3 * SS)], fill=PATH + (120,), width=SS)
    d.text((W * SS - 210 * SS, (H / 3 - 22) * SS), "eye line on upper third", fill=PATH, font=font(13))
    light_arrow(d)
    notes(d, ["SPLASH (ban/pick, square): face + shoulders close-up, three-quarter turn (centre line), crown,",
              "sceptre at the left edge on its straight axis; soft light ivory background, nothing busy."], W, H)
    save(im, "splash.png", W, H)


def icon_q(d, cam, t=None):
    # three shards on ONE straight 3D path from near lower-left to far upper-right; nearer = larger (real perspective)
    a, b = (-2.6, -1.4, 1.5), (2.4, 1.6, -3.5)
    pa, pb = cam.proj(a), cam.proj(b)
    dashed(d, pa, pb)
    axis = norm(sub(b, a))
    for k, f in enumerate((0.18, 0.48, 0.74)):
        c = add(a, mul(sub(b, a), f))
        draw_solid(d, cam, bipyramid(c, axis, 1.7, 0.3, 6, 0.55, 0.2 + k))


def icon_e(d, cam):
    # the ward: a tall faceted ivory crystal mass on the right with the queen's silhouette inside; one beam in, one out
    ward = prism((1.6, 0.2, 0), (0.05, 1, 0.05), 4.2, 1.1, 6, 0.3, 0.4)
    draw_solid(d, cam, ward, alpha=235)
    hit = (0.65, 0.4, 0.5)
    dashed(d, cam.proj((-3.2, 2.6, 0.5)), cam.proj(hit))  # enemy beam in
    dashed(d, cam.proj(hit), cam.proj((-3.2, -1.9, 0.6)))  # refracted out
    x, y = cam.proj(hit)
    for k in range(8):
        ang = k * math.pi / 4
        d.line([(x, y), (x + math.cos(ang) * 26 * SS, y + math.sin(ang) * 26 * SS)], fill=PATH, width=SS)
    queen_mannequin(d, cam, (1.7, -1.6, -0.2), 0.75, sceptre=False)


def icon_r(d, cam):
    # spears fall on parallel 3D lines (same direction): they converge to one vanishing point; nearer spears are larger
    fall = norm((0.55, -1, -0.25))
    vp = cam.vp(fall)
    for k, (x, z) in enumerate([(-2.6, 1.2), (-1.4, -0.6), (-0.4, 0.7), (0.6, -1.8), (-2.0, -2.2)]):
        top = (x - 1.0, 2.8, z)
        tip = add(top, mul(fall, 2.6))
        dashed(d, cam.proj(top), cam.proj(add(tip, mul(fall, 1.2))), arrow=True)
        draw_solid(d, cam, bipyramid(add(top, mul(fall, 1.3)), fall, 2.4, 0.18, 6, 0.6, k))
    # soldiers: simple mannequins (final: smooth armoured people, NOT blocks)
    for (x, z, s) in [(1.2, 1.0, 0.55), (2.2, 0.2, 0.5), (1.7, -1.2, 0.42), (2.9, -0.8, 0.4)]:
        draw_solid(d, cam, box((x, -1.05 + 0.5 * s, z), 0.45 * s, 1.0 * s, 0.3 * s, 0.4))
        hc = cam.proj((x, -1.05 + 1.25 * s, z))
        r = abs(cam.proj((x + 0.16 * s, -1.05 + 1.25 * s, z))[0] - hc[0])
        ellipse(d, hc, r, r, IVORY[1] + (255,))
    if vp:
        d.text((vp[0] + 6 * SS, vp[1] + 4 * SS), "VP fall", fill=INK, font=font(12))


def icon_p(d, cam):
    axis = norm((0.35, 1, 0.1))
    draw_solid(d, cam, prism((0, 0, 0), axis, 3.6, 0.9, 6, 0.28, 0.5))
    # the straight crack line across the prism
    dashed(d, cam.proj((-0.9, 0.55, 0.9)), cam.proj((0.9, -0.35, 0.9)), arrow=False)
    for k, (x, y) in enumerate([(-2.2, 1.3), (2.1, 1.0), (-2.0, -1.3), (2.3, -1.6)]):
        draw_solid(d, cam, bipyramid((x, y, 0.4), (0.3, 1, 0), 0.5, 0.12, 4, 0.5, k))


ICONS = {
    "q": ("Q Shard Bolt: 3 shards on ONE straight 3D path, far ones smaller", icon_q),
    "e": ("E Crystal Ward: beam in -> hit point -> refracted beam out; queen inside", icon_e),
    "r": ("R Shardfall: parallel falling spears converge to one VP; soldiers = mannequins", icon_r),
    "p": ("Passive Prism Shatter: one prism, one straight crack, 4 small flakes", icon_p),
}


def sketch_icons():
    W = H = 1024
    for k, (label, fn) in ICONS.items():
        im, d = canvas(W, H)
        cam = Cam((0.4, 0.6, 9.0), (0.0, 0.2, 0), W, H, 980)
        guides(d, cam, [(1, 0, 0), (0, 0, 1)], W, H)
        fn(d, cam)
        light_arrow(d)
        notes(d, [label, "Crystal IVORY WHITE; light emissive in the final; figures smooth."], W, H)
        save(im, f"icon-{k}.png", W, H)


# ---------------------------------------------------------------- animation ----
AW, AH, FPS = 1280, 720, 30
SLOT_W, SLOT_H = 120, 150
LANES = [AW / 2 + (i - 2) * 180 for i in range(5)]
FOE_Y, ALLY_Y = 190, 470


def board_bg(d, label, phase):
    for x in LANES:
        for y, col in ((FOE_Y, (178, 110, 100)), (ALLY_Y, (110, 140, 178))):
            d.rectangle([(x - SLOT_W / 2) * SS, (y - SLOT_H / 2) * SS, (x + SLOT_W / 2) * SS, (y + SLOT_H / 2) * SS], fill=(240, 236, 226, 255), outline=col, width=2 * SS)
    d.rectangle([0, (AH / 2 - 14) * SS, AW * SS, (AH / 2 + 14) * SS], fill=(226, 232, 230, 255))
    d.text((LANES[0] - 30) * SS, (ALLY_Y + SLOT_H / 2 + 6) * SS) if False else None
    d.text(((LANES[0] - 26) * SS, (ALLY_Y + SLOT_H / 2 + 6) * SS), "Lirien", fill=INK, font=font(14))
    d.text((20 * SS, 16 * SS), label, fill=INK, font=font(20))
    d.text((20 * SS, 44 * SS), phase, fill=PATH, font=font(18))


def shard2d(d, c, ang, length, width, alpha=255, glow=False):
    """A flat 2D shard (rhombus with a lit and a shadow half), pointing along `ang`."""
    ux, uy = math.cos(ang), math.sin(ang)
    nx, ny = -uy, ux
    tip = (c[0] + ux * length * 0.6, c[1] + uy * length * 0.6)
    tail = (c[0] - ux * length * 0.4, c[1] - uy * length * 0.4)
    l = (c[0] + nx * width / 2, c[1] + ny * width / 2)
    r = (c[0] - nx * width / 2, c[1] - ny * width / 2)
    S = lambda p: (p[0] * SS, p[1] * SS)
    if glow:
        for k in range(4, 0, -1):
            g = width * (1 + k * 0.5)
            d.ellipse([S((c[0] - g, c[1] - g)), S((c[0] + g, c[1] + g))][0] + S((c[0] + g, c[1] + g)), fill=GLOW + (int(alpha * 0.12),))
    d.polygon([S(tip), S(l), S(tail)], fill=IVORY[0] + (alpha,), outline=INK + (alpha,))
    d.polygon([S(tip), S(r), S(tail)], fill=IVORY[2] + (alpha,), outline=INK + (alpha,))


def glow2d(d, c, r, alpha):
    for k in range(6, 0, -1):
        rr = r * k / 6
        d.ellipse([(c[0] - rr) * SS, (c[1] - rr) * SS, (c[0] + rr) * SS, (c[1] + rr) * SS], fill=GLOW + (int(alpha * 0.16),))


def burst2d(d, c, r, alpha):
    for k in range(8):
        a = k * math.pi / 4 + 0.2
        shard2d(d, (c[0] + math.cos(a) * r * 0.6, c[1] + math.sin(a) * r * 0.6), a, r * 0.7, r * 0.18, alpha)
    glow2d(d, c, r * 0.8, alpha)


def number(d, c, txt, alpha, rise):
    d.text(((c[0] + 30) * SS, (c[1] - 40 - rise) * SS), txt, fill=(170, 60, 50, alpha), font=font(22))


def ease_in(t): return t * t
def ease_out(t): return 1 - (1 - t) ** 2


def lerp(a, b, t): return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)


def anim_q(t):
    """Q Shard Bolt, 2.7 s at review speed: 1 charge, 2 travel (3 shards one after another), 3 impacts, 4 afterglow."""
    src, dst = (LANES[0], ALLY_Y - 20), (LANES[0], FOE_Y)
    ops = []
    for i in range(3):
        hover = (src[0] - 40 + i * 40, src[1] - 110)
        ang = math.atan2(dst[1] - hover[1], dst[0] - hover[0])
        form = min(1, t / 0.8)
        t0 = 0.9 + i * 0.28
        if t < t0:
            ops.append(("shard", hover, ang, 30 + 40 * form, 6 + 8 * form, int(255 * form)))
            ops.append(("glow", hover, 30 * form, int(200 * form)))
        elif t < t0 + 0.3:
            f = ease_in((t - t0) / 0.3)
            p = lerp(hover, dst, f)
            ops.append(("path", hover, dst))
            ops.append(("shard", p, ang, 70, 14, 255))
        elif t < t0 + 0.8:
            f = (t - t0 - 0.3) / 0.5
            ops.append(("burst", (dst[0] - 20 + i * 20, dst[1]), 40 + 30 * ease_out(f), int(255 * (1 - f))))
            ops.append(("num", dst, "-18", int(255 * (1 - f * 0.6)), 30 * f + i * 22))
    phase = "1 charge" if t < 0.9 else "2 travel / 3 impact" if t < 2.2 else "4 afterglow"
    return ops, phase


def anim_e(t):
    """E Crystal Ward: an enemy beam aims at Lirien's ally, the ward rises, catches it, refracts it back to the caster."""
    enemy, ally = (LANES[2], FOE_Y), (LANES[2], ALLY_Y)
    ward_c = (ally[0], ally[1] - 95)
    ops = []
    rise = min(1, t / 0.7)
    for k in range(5):
        x = ward_c[0] - 80 + k * 40
        ops.append(("shard", (x, ward_c[1] + 20 - 25 * rise), -math.pi / 2, 30 + 50 * rise * (1 - abs(k - 2) * 0.18), 26, int(255 * rise)))
    if 0.7 < t < 1.6:
        f = min(1, (t - 0.7) / 0.4)
        ops.append(("beam", enemy, lerp(enemy, ward_c, f), (190, 120, 220)))
    if 1.1 < t < 1.6:
        ops.append(("glow", ward_c, 40, 230))
    if 1.4 < t < 2.4:
        f = min(1, (t - 1.4) / 0.35)
        ops.append(("beam", ward_c, lerp(ward_c, enemy, f), GLOW))
    if 1.75 < t < 2.6:
        f = (t - 1.75) / 0.85
        ops.append(("burst", enemy, 40 + 30 * ease_out(f), int(255 * (1 - f))))
        ops.append(("num", enemy, "-64", int(255 * (1 - f * 0.6)), 30 * f))
    phase = "1 ward rises" if t < 0.7 else "2 enemy beam caught" if t < 1.4 else "3 refracted back" if t < 2.4 else "4 afterglow"
    return ops, phase


def anim_r(t):
    """R Shardfall: spears form high over the whole enemy row, fall straight down onto every enemy, shatter."""
    ops = []
    form = min(1, t / 1.0)
    for i, x in enumerate(LANES):
        top = (x, FOE_Y - 170)
        t0 = 1.1 + i * 0.12
        if t < t0:
            ops.append(("shard", top, math.pi / 2, 30 + 60 * form, 8 + 10 * form, int(255 * form)))
        elif t < t0 + 0.35:
            f = ease_in((t - t0) / 0.35)
            ops.append(("path", top, (x, FOE_Y)))
            ops.append(("shard", lerp(top, (x, FOE_Y - 10), f), math.pi / 2, 90, 18, 255))
        elif t < t0 + 1.0:
            f = (t - t0 - 0.35) / 0.65
            ops.append(("burst", (x, FOE_Y), 45 + 30 * ease_out(f), int(255 * (1 - f))))
            ops.append(("num", (x, FOE_Y), "-120", int(255 * (1 - f * 0.6)), 30 * f))
    phase = "1 spears form over the enemy row" if t < 1.1 else "2 fall / 3 shatter" if t < 2.4 else "4 afterglow"
    return ops, phase


def anim_p(t):
    """Passive Prism Shatter: a hit lodges a prism; the next hit makes the stacked prisms flare and shatter (bonus)."""
    tgt = (LANES[0], FOE_Y)
    ops = []
    if t < 0.6:
        f = t / 0.6
        ops.append(("shard", lerp((LANES[0], ALLY_Y - 80), tgt, ease_in(f)), -math.pi / 2, 60, 12, 255))
    elif t < 1.4:
        f = min(1, (t - 0.6) / 0.3)
        ops.append(("shard", (tgt[0] + 40, tgt[1] - 50), -math.pi / 2 + 0.3, 40 * f, 14 * f, int(255 * f)))
        ops.append(("label", (tgt[0] + 60, tgt[1] - 95), "prism lodged"))
    elif t < 2.0:
        f = (t - 1.4) / 0.6
        ops.append(("shard", lerp((LANES[0], ALLY_Y - 80), tgt, ease_in(min(1, f * 1.6))), -math.pi / 2, 60, 12, 255 if f < 0.62 else 0))
        ops.append(("shard", (tgt[0] + 40, tgt[1] - 50), -math.pi / 2 + 0.3, 40, 14, 255))
        if f > 0.62:
            ops.append(("glow", (tgt[0] + 40, tgt[1] - 50), 30 + 40 * (f - 0.62), 230))
    elif t < 2.8:
        f = (t - 2.0) / 0.8
        ops.append(("burst", (tgt[0] + 40, tgt[1] - 50), 40 + 40 * ease_out(f), int(255 * (1 - f))))
        ops.append(("num", tgt, "-42 bonus", int(255 * (1 - f * 0.6)), 30 * f))
    phase = "1 hit" if t < 0.6 else "2 prism lodges" if t < 1.4 else "3 next hit: prisms flare" if t < 2.0 else "4 shatter (bonus damage)"
    return ops, phase


ANIMS = {"q": ("Lirien Q Shard Bolt", anim_q, 3.0), "e": ("Lirien E Crystal Ward (Quick)", anim_e, 3.0),
         "r": ("Lirien R Shardfall", anim_r, 3.4), "p": ("Lirien Passive Prism Shatter", anim_p, 3.0)}


def render_anim(key):
    label, fn, secs = ANIMS[key]
    tmp = os.path.join(OUT, f"_frames_{key}")
    os.makedirs(tmp, exist_ok=True)
    n = int(secs * FPS)
    for i in range(n):
        t = i / FPS
        im, d = canvas(AW, AH)
        ops, phase = fn(t)
        board_bg(d, label + "  (Claude sketch, ivory crystal)", phase)
        for op in ops:
            kind = op[0]
            if kind == "shard":
                shard2d(d, op[1], op[2], op[3], op[4], op[5])
            elif kind == "glow":
                glow2d(d, op[1], op[2], op[3])
            elif kind == "burst":
                burst2d(d, op[1], op[2], op[3])
            elif kind == "path":
                dashed(d, (op[1][0] * SS, op[1][1] * SS), (op[2][0] * SS, op[2][1] * SS))
            elif kind == "beam":
                a, b, col = op[1], op[2], op[3]
                for w, al in ((22, 50), (12, 110), (4, 255)):
                    d.line([(a[0] * SS, a[1] * SS), (b[0] * SS, b[1] * SS)], fill=col + (al,), width=w * SS)
            elif kind == "num":
                number(d, op[1], op[2], op[3], op[4])
            elif kind == "label":
                d.text((op[1][0] * SS, op[1][1] * SS), op[2], fill=PATH, font=font(14))
        im.resize((AW, AH), Image.LANCZOS).convert("RGB").save(os.path.join(tmp, f"{i:04d}.png"))
    out = os.path.join(OUT, f"anim-{key}.mp4")
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-framerate", str(FPS), "-i", os.path.join(tmp, "%04d.png"), "-c:v", "libx264", "-pix_fmt", "yuv420p", out], check=True)
    for f in os.listdir(tmp):
        os.remove(os.path.join(tmp, f))
    os.rmdir(tmp)
    return out


if __name__ == "__main__":
    sketch_board()
    sketch_splash()
    sketch_icons()
    vids = [render_anim(k) for k in ("q", "e", "r", "p")]
    lst = os.path.join(OUT, "_list.txt")
    with open(lst, "w") as fh:
        fh.writelines(f"file '{v}'\n" for v in vids)
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "concat", "-safe", "0", "-i", lst, "-c", "copy", os.path.join(OUT, "anim-all.mp4")], check=True)
    os.remove(lst)
    print("ok", OUT)
