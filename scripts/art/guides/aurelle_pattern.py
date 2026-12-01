"""Claude's exact PATTERN layer for Aurelle's icons (owner workflow, 2026-11-30, docs/ART.md 0a): Codex sketches the free
composition; Claude draws ONLY the regular parts exactly, at the place Codex drew them (measured on the sketch or read from
Codex's <slot>-sketch.json); Codex then refines in passes (forms -> materials -> light -> finish) keeping these shapes.
Writes <slot>-pattern.png (the sketch with the exact shapes on top, orange = contours, red = axes) and
<slot>-pattern-lines.png (the shapes alone on paper, for aurelle_check.py) + <slot>-pattern.json.
  e  the orb: one exact circle (+ its near-white core circle), its rays on exact equal spokes (optional tail tangents).
  q  the ribbon: a helix of EQUAL pitch and constant radius around the dart's straight axis (both ribbon edges), the axis.
  p  the star: four arms on exact vertical/horizontal spokes (sides equal); motes on one straight line, equal spacing,
     growing by equal steps.
  r  the sun head: rim ellipse, 8 long + 8 short rays on exact 22.5-degree spokes (projected on the rim's ellipse plane), the
     staff axis, the straight beam axis and edges.
Usage: python scripts/art/guides/aurelle_pattern.py <slot> <params.json>"""
import json
import math
import os
import sys

from PIL import Image, ImageDraw

slot, pj = sys.argv[1], sys.argv[2]
P = json.load(open(pj))
D = "art/style-test/heroes/aurelle/icons-v2"
N = 1024
ORANGE, RED, PAPER = (200, 140, 40), (205, 60, 40), (244, 239, 230)
sk = Image.open(os.path.join(D, f"{slot}-sketch.png")).convert("RGB").resize((N, N))
lines = Image.new("RGB", (N, N), PAPER)
out = {"slot": slot, "params": P}
draws = []  # (kind, points, colour, width)


def poly(pts, col=ORANGE, w=3, closed=False):
    pts = [tuple(p) for p in pts]
    if closed:
        pts = pts + [pts[0]]
    draws.append((pts, col, w))


def circle(c, r, n=180):
    return [(c[0] + r * math.cos(2 * math.pi * i / n), c[1] + r * math.sin(2 * math.pi * i / n)) for i in range(n)]


if slot == "e":
    c, r = P["centre"], P["r"]
    poly(circle(c, r), closed=True)
    poly(circle(c, r * P.get("core", 0.55)), col=(30, 140, 90), w=2, closed=True)
    if "apex" in P:  # a tail cone: the two tangent lines from its apex
        ax, ay = P["apex"]
        dx, dy = c[0] - ax, c[1] - ay
        L = math.hypot(dx, dy)
        half, base, tl = math.asin(r / L), math.atan2(dy, dx), math.sqrt(L * L - r * r)
        for sg in (-1, 1):
            a = base + sg * half
            poly([(ax, ay), (ax + tl * math.cos(a), ay + tl * math.sin(a))])
    rays = []
    n = P.get("n_rays", 0)
    for k in range(n):  # rays on exact equal spokes; with a short length they alternate long/short
        a = math.radians(P.get("ray0_deg", 0)) + 2 * math.pi * k / n
        tip = P["long"] if (k % 2 == 0 or not P.get("short")) else P["short"]
        hw = math.atan2(P.get("ray_w", 14), r)
        tri = [(c[0] + r * math.cos(a - hw), c[1] + r * math.sin(a - hw)), (c[0] + tip * math.cos(a), c[1] + tip * math.sin(a)),
               (c[0] + r * math.cos(a + hw), c[1] + r * math.sin(a + hw))]
        poly(tri)
        rays.append(tri)
    out["rays"] = rays
elif slot == "q":
    A, B = P["axis"]  # tip -> tail on screen
    dx, dy = B[0] - A[0], B[1] - A[1]
    L = math.hypot(dx, dy)
    ux, uy = dx / L, dy / L
    nx, ny = -uy, ux
    poly([A, B], col=RED, w=2)
    s0, s1, turns, R, k, w = P["s0"], P["s1"], P["turns"], P["r"], P["tilt"], P["ribbon_w"]
    edges = []
    for off in (-w / 2, w / 2):
        pts = []
        for i in range(600):
            u = i / 599
            th = u * turns * 2 * math.pi + P.get("phase", 0)
            s = s0 + (s1 - s0) * u + off
            # a circle around the axis seen at a tilt: across = R cos, along the axis = k R sin (equal pitch: s linear in th)
            x = A[0] + ux * (s + k * R * math.sin(th)) + nx * R * math.cos(th)
            y = A[1] + uy * (s + k * R * math.sin(th)) + ny * R * math.cos(th)
            pts.append((x, y))
        poly(pts, w=3)
        edges.append(pts[::10])
    out["helix_edges"] = edges
    out["pitch_px"] = (s1 - s0) / turns
elif slot == "p":
    c = P["star_centre"]
    arms = {"up": (0, -1, P["up"]), "down": (0, 1, P["down"]), "left": (-1, 0, P["side"]), "right": (1, 0, P["side"])}
    hw = P.get("arm_w", 22)
    for name, (ux, uy, L) in arms.items():
        tip = (c[0] + ux * L, c[1] + uy * L)
        b1, b2 = (c[0] - uy * hw, c[1] + ux * hw), (c[0] + uy * hw, c[1] - ux * hw)
        poly([b1, tip, b2])
    (x0, y0), (x1, y1) = P.get("motes_line", [[0, 0], [0, 0]])  # bottom -> top: one straight line, equal spacing, growing
    if P.get("n_motes", 0):
        poly([(x0, y0), (x1, y1)], col=RED, w=2)
    motes = []
    for i in range(P.get("n_motes", 0)):
        t = i / max(1, P["n_motes"] - 1)
        rr = P["mote_r0"] + i * P["mote_dr"]
        cc = (x0 + (x1 - x0) * t, y0 + (y1 - y0) * t)
        poly(circle(cc, rr, 48), col=(30, 140, 90), w=2, closed=True)
        motes.append((cc[0], cc[1], rr))
    out["motes"] = motes
elif slot == "r":
    if "sun_centre" in P:
        c = P["sun_centre"]
        rx, ry, rot = P["rim_rx"], P["rim_ry"], math.radians(P["rim_rot_deg"])
        L1, L2 = P["long_ray"], P["short_ray"]  # ray tip radii in the disk's own plane, rim radius = 1
        def on_disk(rad, a):
            x, y = rx * rad * math.cos(a), ry * rad * math.sin(a)
            return (c[0] + x * math.cos(rot) - y * math.sin(rot), c[1] + x * math.sin(rot) + y * math.cos(rot))
        poly([on_disk(1, 2 * math.pi * i / 180) for i in range(180)], closed=True)
        poly([on_disk(P.get("core", 0.75), 2 * math.pi * i / 180) for i in range(180)], col=(30, 140, 90), w=2, closed=True)
        rays = []
        for k in range(16):
            a = P.get("ray0_deg", 0) * math.pi / 180 + k * math.pi / 8
            tipr = L1 if k % 2 == 0 else L2
            hw = (0.16 if k % 2 == 0 else 0.11)
            tri = [on_disk(1, a - hw), on_disk(tipr, a), on_disk(1, a + hw)]
            poly(tri, w=3 if k % 2 == 0 else 2)
            rays.append(tri)
        out["rays"] = rays
    if "staff_axis" in P:
        poly(P["staff_axis"], col=RED, w=2)
    (bx0, by0), (bx1, by1) = P["beam_axis"]
    poly([(bx0, by0), (bx1, by1)], col=RED, w=2)
    L = math.hypot(bx1 - bx0, by1 - by0)
    nx, ny = -(by1 - by0) / L, (bx1 - bx0) / L
    for s in (-1, 1):
        poly([(bx0 + s * nx * P["beam_w0"], by0 + s * ny * P["beam_w0"]), (bx1 + s * nx * P["beam_w1"], by1 + s * ny * P["beam_w1"])])

for img in (sk, lines):
    d = ImageDraw.Draw(img)
    for pts, col, w in draws:
        d.line(pts, fill=col, width=w)
sk.save(os.path.join(D, f"{slot}-pattern.png"))
lines.save(os.path.join(D, f"{slot}-pattern-lines.png"))
json.dump(out, open(os.path.join(D, f"{slot}-pattern.json"), "w"), indent=1, default=lambda o: round(o, 2))
print("pattern", slot)
