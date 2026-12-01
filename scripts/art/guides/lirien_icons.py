"""Claude's frames for Lirien's four v2 skill icons (docs/ART.md 2 + 6: four ideas, four shape languages). One pinhole
camera per icon; every contour is a projected 3D solid; identical repeated parts are ONE shape repeated.
  P Prism Shatter  - radial bloom: one hexagonal prism, six identical fragments leaving it on 60-degree spokes.
  Q Shard Bolt     - diagonal line: the sceptre crystal at the lower-left fires three identical shards up one straight path.
  E Crystal Ward   - sideways V: a violet beam hits a faceted ivory pane and leaves mirrored (law of reflection) as ivory.
  R Shardfall      - vertical drift: a receding row of five identical great shards falling straight down onto five marks.
Writes <out>/{p,q,e,r}-guide.png + .json; json["check"] holds the polylines guide checks overlay.
Usage: python scripts/art/guides/lirien_icons.py <out_dir>"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lirien_geo import (ACC, ACC2, FAINT, FONT, GUIDE, INK, VIOLET, Camera, add, basis, circle3, cross_mark, dashed,  # noqa: E402
                        dot, light_arrow, mul, new, norm, r2, save, sub)

OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)
W = 1024


def crystal(base, axis, length, r, sides=6, band=(0.32, 0.5), spin=0.0):
    """Elongated hexagonal crystal from `base` along `axis`: tip, prism band, long tip. Returns (edges, outline_pts)."""
    a = norm(axis)
    u, v = basis(a)
    ring = lambda t: [add(add(base, mul(a, t * length)), add(mul(u, r * math.cos(spin + 2 * math.pi * i / sides)), mul(v, r * math.sin(spin + 2 * math.pi * i / sides)))) for i in range(sides)]
    lo, hi = ring(band[0]), ring(band[1])
    t0, t1 = base, add(base, mul(a, length))
    edges = []
    for i in range(sides):
        j = (i + 1) % sides
        edges += [(t0, lo[i]), (lo[i], hi[i]), (hi[i], t1), (lo[i], lo[j]), (hi[i], hi[j])]
    return edges, [t0] + lo + hi + [t1]


def draw_edges(d, cam, edges, col=ACC2, w=2):
    for e in edges:
        d.line([cam.proj(e[0]), cam.proj(e[1])], fill=col, width=w)


def hull(pts):
    """Convex hull of 2D points (the silhouette of a convex crystal), closed."""
    P = sorted(set((round(p[0], 2), round(p[1], 2)) for p in pts))
    if len(P) < 3:
        return P
    def half(seq):
        h = []
        for p in seq:
            while len(h) >= 2 and (h[-1][0] - h[-2][0]) * (p[1] - h[-2][1]) - (h[-1][1] - h[-2][1]) * (p[0] - h[-2][0]) <= 0:
                h.pop()
            h.append(p)
        return h
    lo, hi = half(P), half(P[::-1])
    return lo[:-1] + hi[:-1] + [lo[0]]


def dense(poly, step=10):
    """Resamples a 2D polyline every `step` px (points for the overlay check)."""
    out = []
    for a, b in zip(poly, poly[1:]):
        n = max(1, int(math.dist(a, b) / step))
        out += [r2((a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n)) for i in range(n)]
    return out


def frame_square(d):
    d.rectangle([0, 0, W - 1, W - 1], outline=GUIDE, width=2)


# ---------------------------------------------------------------- Q Shard Bolt
def icon_q():
    img, d = new(W, W)
    cam = Camera((0, -9, 0), (0, 0, 0), 1050, W / 2, W / 2)
    data = {"skill": "Q Shard Bolt", "idea": "the sceptre crystal fires three identical shards up one straight diagonal path", "camera": cam.json(), "check": {}}
    hy = cam.horizon_y()
    d.line([(0, hy), (W, hy)], fill=FAINT, width=1)
    # the sceptre: its axis enters from the lower-left corner; the crystal head sits in the lower-left third
    head_base = (-2.55, -2.3, -2.35)
    ax = norm((0.62, 0.42, 0.66))
    shaft_from = sub(head_base, mul(ax, 6))
    dashed(d, cam.proj(shaft_from), cam.proj(add(head_base, mul(ax, 2.2))), ACC, 2)
    u, v = basis(ax)
    for sgn in (-1, 1):
        d.line([cam.proj(add(shaft_from, mul(u, 0.09 * sgn))), cam.proj(add(head_base, mul(u, 0.09 * sgn)))], fill=INK, width=2)
    for t in (-0.25, 0.0):
        d.line([cam.proj(p) for p in circle3(add(head_base, mul(ax, t)), u, v, 0.15, 36)], fill=INK, width=2)
    e, pts = crystal(add(head_base, mul(ax, 0.05)), ax, 1.35, 0.28)
    draw_edges(d, cam, e)
    tip = add(head_base, mul(ax, 1.4))
    # the flight path: one straight 3D line from the crystal tip, up-right and away from the viewer
    D = norm((0.78, 0.95, 0.62))
    far = add(tip, mul(D, 14))
    vpD = cam.vp(D)
    dashed(d, cam.proj(tip), cam.proj(far), ACC, 2, arrow=True)
    data["vp_path"] = r2(vpD)
    data["path"] = [r2(cam.proj(tip)), r2(cam.proj(far))]
    shards = []
    for k, s in enumerate((1.0, 3.3, 6.4)):
        c0 = add(tip, mul(D, s))
        e, pts = crystal(c0, D, 1.5, 0.27, spin=0.4)
        draw_edges(d, cam, e)
        h = hull([cam.proj(p) for p in pts])
        data["check"][f"shard{k}"] = dense(h)
        shards.append({"centre": r2(cam.proj(add(c0, mul(D, 0.75)))), "px_len": round(math.dist(cam.proj(c0), cam.proj(add(c0, mul(D, 1.5)))), 1)})
        # trail: a thin wake behind each shard back along the path
        dashed(d, cam.proj(sub(c0, mul(D, 0.9))), cam.proj(c0), GUIDE, 1, 5, 4)
    data["shards"] = shards
    data["check"]["sceptre_crystal"] = dense(hull([cam.proj(p) for p in crystal(add(head_base, mul(ax, 0.05)), ax, 1.35, 0.28)[1]]))
    light_arrow(d)
    frame_square(d)
    d.text((W - 330, W - 30), "Q: three identical shards, one path", fill=INK, font=FONT)
    save(img, data, os.path.join(OUT, "q-guide.png"))


# ---------------------------------------------------------------- E Crystal Ward
def icon_e():
    img, d = new(W, W)
    cam = Camera((0, -10, 0.3), (0.3, 0, 0), 1000, W / 2, W / 2)
    data = {"skill": "E Crystal Ward", "idea": "a faceted ivory pane takes a violet beam and sends it back as ivory light (sideways V)", "camera": cam.json(), "check": {}}
    hy = cam.horizon_y()
    d.line([(0, hy), (W, hy)], fill=FAINT, width=1)
    d.text((8, hy - 18), "horizon", fill=GUIDE, font=FONT)
    # the pane: an elongated hexagonal crystal slab standing upright, its face turned to the upper-left beam
    C = (2.0, 0.6, 0.0)
    n = norm((-1.0, -0.62, 0.0))
    up = (0, 0, 1)
    side = norm((n[1], -n[0], 0))  # horizontal in the pane
    hw, hh, th = 1.05, 2.9, 0.28
    hexagon = [(0, 1), (0.92, 0.58), (0.92, -0.58), (0, -1), (-0.92, -0.58), (-0.92, 0.58)]
    front = [add(C, add(mul(side, hw * x), mul(up, hh * y))) for x, y in hexagon]
    back = [sub(p, mul(n, th)) for p in front]
    for ring_ in (back, front):
        d.line([cam.proj(p) for p in ring_ + [ring_[0]]], fill=ACC2, width=2)
    for a, b in zip(front, back):
        d.line([cam.proj(a), cam.proj(b)], fill=ACC2, width=1)
    # six equal facets from the centre (60-degree fan in the pane's own plane)
    for p in front:
        d.line([cam.proj(C), cam.proj(p)], fill=ACC2, width=1)
    data["check"]["pane"] = dense([cam.proj(p) for p in front + [front[0]]])
    # the beams: incoming from the upper-left, reflected by r = d - 2 (d.n) n at the hit point
    H = add(C, mul(up, 0.35))
    din = norm((0.84, 0.34, -0.42))
    S = sub(H, mul(din, 9))
    r = sub(din, mul(n, 2 * dot(din, n)))
    E = add(H, mul(r, 9))
    data["beam_in_dir"], data["beam_out_dir"] = din, r
    data["incidence_deg"] = math.degrees(math.acos(-dot(din, n)))
    data["reflection_deg"] = math.degrees(math.acos(dot(r, n)))
    for (a, b, col) in ((S, H, VIOLET), (H, E, ACC)):
        dashed(d, cam.proj(a), cam.proj(b), col, 3, 16, 6, arrow=True)
        bu, bv = basis(sub(b, a))
        for sgn in (-1, 1):
            d.line([cam.proj(add(a, mul(bu, 0.13 * sgn))), cam.proj(add(b, mul(bu, 0.13 * sgn)))], fill=col, width=1)
    data["check"]["beam_in"] = dense([cam.proj(S), cam.proj(H)])
    data["check"]["beam_out"] = dense([cam.proj(H), cam.proj(E)])
    # the normal at the hit point, and the two equal angles
    dashed(d, cam.proj(H), cam.proj(add(H, mul(n, 2.2))), GUIDE, 1)
    cross_mark(d, cam.proj(H), INK, 10)
    data["hit"] = r2(cam.proj(H))
    data["beam_in_screen"] = [r2(cam.proj(S)), r2(cam.proj(H))]
    data["beam_out_screen"] = [r2(cam.proj(H)), r2(cam.proj(E))]
    d.text((cam.proj(H)[0] - 210, cam.proj(H)[1] - 40), f"in {data['incidence_deg']:.0f} deg = out {data['reflection_deg']:.0f} deg", fill=INK, font=FONT)
    d.text((40, 120), "violet beam (enemy skill)", fill=VIOLET, font=FONT)
    d.text((40, W - 120), "ivory beam (reflected)", fill=ACC, font=FONT)
    light_arrow(d)
    frame_square(d)
    save(img, data, os.path.join(OUT, "e-guide.png"))


# ---------------------------------------------------------------- R Shardfall
def icon_r():
    img, d = new(W, W)
    cam = Camera((-1.2, -9.5, 2.6), (0.6, 0, 1.0), 900, W / 2, W / 2)
    data = {"skill": "R Shardfall", "idea": "five identical great shards fall straight down on every enemy, a receding row", "camera": cam.json(), "check": {}}
    hy = cam.horizon_y()
    d.line([(0, hy), (W, hy)], fill=GUIDE, width=1)
    d.text((8, hy - 18), "horizon", fill=GUIDE, font=FONT)
    row = norm((1.0, 1.7, 0))
    vp_row = cam.vp(row)
    vp_down = cam.vp((0, 0, -1))
    data["vp_row"], data["vp_down"] = r2(vp_row), r2(vp_down)
    g0 = (-2.6, -1.6, -1.6)  # nearest mark on the ground plane z = -1.6
    shards = []
    for k in range(5):
        g = add(g0, mul(row, 1.55 * k))
        # ground mark: a flat hexagon (the Prism on the enemy), identical for all five
        u, v = (1, 0, 0), (0, 1, 0)
        hexg = [add(g, (0.42 * math.cos(math.pi / 6 + i * math.pi / 3), 0.42 * math.sin(math.pi / 6 + i * math.pi / 3), 0)) for i in range(7)]
        d.line([cam.proj(p) for p in hexg], fill=GUIDE, width=2)
        # the fall line: straight down; the shard (point down) sits on it, staggered height (nearest lands first)
        top = add(g, (0, 0, 9))
        dashed(d, cam.proj(top), cam.proj(g), ACC, 1, 8, 6, arrow=True)
        tipz = 0.35 + 0.55 * k
        tipp = add(g, (0, 0, tipz))
        e, pts = crystal(add(tipp, (0, 0, 2.4)), (0, 0, -1), 2.4, 0.36, spin=0.2 + 0.0)
        draw_edges(d, cam, e)
        data["check"][f"shard{k}"] = dense(hull([cam.proj(p) for p in pts]))
        shards.append({"ground": r2(cam.proj(g)), "tip": r2(cam.proj(tipp)), "top": r2(cam.proj(add(tipp, (0, 0, 2.4))))})
    data["shards"] = shards
    # the row line on the ground through the five marks, toward its vanishing point
    dashed(d, cam.proj(sub(g0, mul(row, 1))), cam.proj(add(g0, mul(row, 9))), GUIDE, 1)
    light_arrow(d)
    frame_square(d)
    d.text((W - 330, W - 30), "R: five identical shards, vertical fall", fill=INK, font=FONT)
    save(img, data, os.path.join(OUT, "r-guide.png"))


# ---------------------------------------------------------------- P Prism Shatter
def icon_p():
    img, d = new(W, W)
    cam = Camera((0, -7.2, 3.6), (0, 0, 0.1), 1000, W / 2, W / 2 + 30)
    data = {"skill": "P Prism Shatter", "idea": "one hexagonal prism cracks from a bright core; six identical fragments leave it on 60-degree spokes", "camera": cam.json(), "check": {}}
    hy = cam.horizon_y()
    data["horizon_y"] = hy
    d.text((W - 300, 12), f"horizon above frame: y = {hy:.0f}", fill=GUIDE, font=FONT)
    # spokes plane z = 0 through the prism's middle: two perspective ellipses, six spokes at exactly 60 degrees
    for R in (1.75, 2.55):
        d.line([cam.proj((R * math.cos(2 * math.pi * i / 90), R * math.sin(2 * math.pi * i / 90), 0)) for i in range(91)], fill=GUIDE, width=1)
    base = 0.0  # spokes at 0, 60 ... 300 degrees: none hides straight behind or in front of the prism
    frags = []
    for k in range(6):
        a = base + k * math.pi / 3
        dirk = (math.cos(a), math.sin(a), 0)
        dashed(d, cam.proj((0, 0, 0)), cam.proj(mul(dirk, 2.9)), ACC, 2, 10, 7)
        e, pts = crystal(mul(dirk, 1.6), dirk, 0.95, 0.2, spin=0.0)
        draw_edges(d, cam, e)
        data["check"][f"frag{k}"] = dense(hull([cam.proj(p) for p in pts]))
        frags.append({"angle_deg": math.degrees(a), "centre": r2(cam.proj(mul(dirk, 2.07)))})
    data["fragments"] = frags
    # the prism: upright hexagonal column with a pointed top, radius 0.62, z -1.25..0.9, tip 1.6
    hexr = lambda z, r=0.62: [(r * math.cos(i * math.pi / 3), r * math.sin(i * math.pi / 3), z) for i in range(6)]
    lo, hi = hexr(-1.25), hexr(0.9)
    tip, bot = (0, 0, 1.75), (0, 0, -1.7)
    for i in range(6):
        j = (i + 1) % 6
        for a_, b_ in ((lo[i], lo[j]), (hi[i], hi[j]), (lo[i], hi[i]), (hi[i], tip), (lo[i], bot)):
            d.line([cam.proj(a_), cam.proj(b_)], fill=ACC2, width=2)
    data["check"]["prism"] = dense(hull([cam.proj(p) for p in lo + hi + [tip, bot]]))
    cross_mark(d, cam.proj((0, 0, 0)), INK, 10)
    data["centre"] = r2(cam.proj((0, 0, 0)))
    light_arrow(d)
    frame_square(d)
    d.text((W - 330, W - 30), "P: one prism, six fragments, 60 deg", fill=INK, font=FONT)
    save(img, data, os.path.join(OUT, "p-guide.png"))


icon_q()
icon_e()
icon_r()
icon_p()
