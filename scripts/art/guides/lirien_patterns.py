"""Claude's exact PATTERN shapes for Lirien's v2 icons (owner workflow, docs/ART.md 0a): Codex composes the icon freely; then
the symmetric / repeated parts are drawn here exactly, placed where Codex's composition put them, and Codex refines in
passes on top (forms -> materials -> light -> finish), checked by Claude after every pass (lirien_check.py on the json).
  e: the ward pane, a regular hexagonal plate (pointy-top) foreshortened in its plane, inner hexagon at 0.8, six equal
     facets from the centre (60 degrees in the plane); the beams' hit point on its face.
  p, q, r: added when their compositions land (identical repeated parts: one outline, copied by code).
Writes <icons>/<k>-pattern.png (the composition with the pattern in cyan) and <k>-pattern.json (json["check"] polylines).
Usage: python scripts/art/guides/lirien_patterns.py <icons_dir> <k> <base.png>"""
import json
import math
import os
import sys

from PIL import Image, ImageDraw

D, k, base = sys.argv[1], sys.argv[2], sys.argv[3]
CYAN = (0, 255, 255)
W = 1024


def dense(poly, step=8):
    pts = []
    for a, b in zip(poly, poly[1:]):
        n = max(1, int(math.dist(a, b) / step))
        pts += [[round(a[0] + (b[0] - a[0]) * i / n, 1), round(a[1] + (b[1] - a[1]) * i / n, 1)] for i in range(n)]
    return pts


def plate(c, R, fx, shear, rot=0.0):
    """A regular hexagon of circumradius R (pointy-top) in a plane seen at an angle: x foreshortened by fx, x sheared by
    `shear` per px of y (the plane's tilt), rotated `rot`. Returns the 6 vertices in screen px."""
    out = []
    for i in range(6):
        a = math.pi / 2 + i * math.pi / 3
        x, y = R * math.cos(a) * fx, -R * math.sin(a)
        x += shear * y
        xr, yr = x * math.cos(rot) - y * math.sin(rot), x * math.sin(rot) + y * math.cos(rot)
        out.append((c[0] + xr, c[1] + yr))
    return out


def pattern_e(d, data):
    c, R = (738, 505), 430
    outer = plate(c, R, 0.6, 0.06)
    inner = plate(c, R * 0.8, 0.6, 0.06)
    back = [(x + 26, y + 6) for x, y in outer]  # the plate's thickness: the back face, offset away from the light
    for poly, w in ((back, 1), (outer, 3), (inner, 2)):
        d.line(poly + [poly[0]], fill=CYAN, width=w)
    for v in outer:
        d.line([c, v], fill=CYAN, width=2)
    for a, b in zip(outer, back):
        d.line([a, b], fill=CYAN, width=1)
    hit = (688, 492)
    d.ellipse([hit[0] - 7, hit[1] - 7, hit[0] + 7, hit[1] + 7], outline=CYAN, width=2)
    data["check"] = {"pane": dense(outer + [outer[0]]), "inner": dense(inner + [inner[0]])}
    data["pane"] = {"centre": c, "R": R, "foreshorten": 0.6, "shear": 0.06, "vertices": outer, "hit": hit}


def axis_shape(c, ang, pts_uv):
    """Screen points of a shape given in (u along `ang`, v across) coordinates around c."""
    ca, sa = math.cos(ang), math.sin(ang)
    return [(c[0] + ca * u - sa * v, c[1] + sa * u + ca * v) for u, v in pts_uv]


def pattern_p(d, data):
    """P: the prism on its diagonal axis (hexagonal prism, pointed ends: outline + the two near long edges), and SIX
    IDENTICAL fragments on exact 60-degree spokes (start -80 degrees, 30 degrees off the prism axis), each the same
    bipyramid outline, with a straight light wake back to the core."""
    c, ax, L, hw, shoulder = (512, 510), math.radians(-47), 590, 190, 300
    pc = (492, 538)  # the prism's own centre (the core sits a little up its axis)
    out = axis_shape(pc, ax, [(-L, 0), (-shoulder, hw), (shoulder, hw), (L, 0), (shoulder, -hw), (-shoulder, -hw), (-L, 0)])
    d.line(out, fill=CYAN, width=3)
    for v in (hw / 2, -hw / 2):
        d.line(axis_shape(pc, ax, [(-L, 0), (-shoulder, v), (shoulder, v), (L, 0)]), fill=CYAN, width=1)
    d.ellipse([c[0] - 10, c[1] - 10, c[0] + 10, c[1] + 10], outline=CYAN, width=2)
    data["check"] = {"prism": dense(out)}
    frag = [(-75, 0), (-20, 30), (10, 30), (75, 0), (10, -30), (-20, -30), (-75, 0)]
    data["fragments"] = []
    for i in range(6):
        a = math.radians(-80 + 60 * i)
        fc = (c[0] + 390 * math.cos(a), c[1] + 390 * math.sin(a))
        f = axis_shape(fc, a, frag)
        d.line(f, fill=CYAN, width=3)
        d.line(axis_shape(fc, a, [(-75, 0), (75, 0)]), fill=CYAN, width=1)
        d.line([(c[0] + 70 * math.cos(a), c[1] + 70 * math.sin(a)), f[0]], fill=CYAN, width=1)
        data["check"][f"frag{i}"] = dense(f)
        data["fragments"].append({"angle_deg": -80 + 60 * i, "centre": fc})


def pattern_q(d, data):
    """Q: one straight path from the sceptre crystal's tip; THREE IDENTICAL shards on it (one bipyramid outline, width
    0.38 of its length), scaled only by perspective (sizes 100 / 190 / 330 px, nearer = larger), long axes on the path."""
    tip, ang = (282, 603), math.atan2(-395, 540)
    far = (tip[0] + 900 * math.cos(ang), tip[1] + 900 * math.sin(ang))
    d.line([tip, far], fill=CYAN, width=1)
    unit = [(-0.5, 0), (-0.08, 0.19), (0.12, 0.19), (0.5, 0), (0.12, -0.19), (-0.08, -0.19), (-0.5, 0)]
    data["check"], data["shards"] = {}, []
    for i, (L, dd) in enumerate(((100, 180), (190, 400), (330, 700))):
        c = (tip[0] + dd * math.cos(ang), tip[1] + dd * math.sin(ang))
        f = axis_shape(c, ang, [(u * L, v * L) for u, v in unit])
        d.line(f, fill=CYAN, width=3)
        d.line(axis_shape(c, ang, [(-0.5 * L, 0), (-0.08 * L, 0.095 * L), (0.12 * L, 0.095 * L), (0.5 * L, 0)]), fill=CYAN, width=1)
        data["check"][f"shard{i}"] = dense(f)
        data["shards"].append({"centre": c, "length": L})
    d.ellipse([tip[0] - 8, tip[1] - 8, tip[0] + 8, tip[1] + 8], outline=CYAN, width=2)


def pattern_p2(d, data):
    """P on the ORIGINAL composition (owner, 2026-11-30): the one big hexagonal prism, tilted 17 degrees, as an exact
    hexagonal prism (six identical faces, radius 232, half-length 245, pyramid caps 150) in a parallel projection whose
    cross-section ellipse has ratio 0.35; the core at its centre. Hidden edges thin."""
    c, tilt, R, half, cap, k = (522, 498), math.radians(17), 232, 245, 150, 0.35
    a = (math.sin(tilt), -math.cos(tilt))  # the axis, pointing up the screen
    b = (math.cos(tilt), math.sin(tilt))   # across
    P = lambda t, th, r=R: (c[0] + a[0] * (t + r * k * math.sin(th)) + b[0] * r * math.cos(th), c[1] + a[1] * (t + r * k * math.sin(th)) + b[1] * r * math.cos(th))
    th = [math.radians(30 + 60 * i) for i in range(6)]
    top, bot = [P(half, t) for t in th], [P(-half, t) for t in th]
    tipT, tipB = (c[0] + a[0] * (half + cap), c[1] + a[1] * (half + cap)), (c[0] - a[0] * (half + cap), c[1] - a[1] * (half + cap))
    data["check"] = {}
    for i, t in enumerate(th):
        front = math.sin(t) < 0.01  # faces toward the viewer (lower half of the section ellipse)
        w = 3 if front else 1
        d.line([top[i], bot[i]], fill=CYAN, width=w)
        d.line([top[i], top[(i + 1) % 6]], fill=CYAN, width=w)
        d.line([bot[i], bot[(i + 1) % 6]], fill=CYAN, width=w)
        d.line([top[i], tipT], fill=CYAN, width=w)
        d.line([bot[i], tipB], fill=CYAN, width=w)
    sil = [tipT] + [top[i] for i in (0, 5, 4)] + [bot[i] for i in (4, 3)] + [tipB] + [bot[i] for i in (1, 0)] + [top[i] for i in (1, 2)] + [tipT]
    data["check"]["prism_edges"] = dense([top[0], bot[0]]) + dense([top[3], bot[3]])
    d.ellipse([c[0] - 9, c[1] - 9, c[0] + 9, c[1] + 9], outline=CYAN, width=2)
    data["prism"] = {"centre": c, "tilt_deg": 17, "R": R, "half": half, "cap": cap, "section_ratio": k}


def pattern_r2(d, data):
    """R on the ORIGINAL composition: the volley converges on the soldiers. IDENTICAL shard outlines (one bipyramid, width
    0.3 of its length), each with its long axis on the straight line to the impact point (the lines meet there like
    perspective lines meet their vanishing point), sizes by depth."""
    hit = (730, 800)
    unit = [(-0.5, 0), (-0.05, 0.15), (0.15, 0.15), (0.5, 0), (0.15, -0.15), (-0.05, -0.15), (-0.5, 0)]
    shards = [((185, 535), 330), ((160, 165), 270), ((470, 450), 300), ((300, 300), 210), ((440, 745), 200), ((330, 885), 170), ((520, 170), 190), ((700, 420), 150)]
    data["check"], data["shards"] = {}, []
    for i, (cc, L) in enumerate(shards):
        ang = math.atan2(hit[1] - cc[1], hit[0] - cc[0])
        f = axis_shape(cc, ang, [(u * L, v * L) for u, v in unit])
        d.line(f, fill=CYAN, width=3)
        d.line([axis_shape(cc, ang, [(0.5 * L, 0)])[0], hit], fill=CYAN, width=1)
        data["check"][f"shard{i}"] = dense(f)
        data["shards"].append({"centre": cc, "length": L, "angle_deg": math.degrees(ang)})
    d.ellipse([hit[0] - 9, hit[1] - 9, hit[0] + 9, hit[1] + 9], outline=CYAN, width=2)
    data["hit"] = hit


def crown(d, data, c, a, b, tilt_deg, n=12, h_front=105, h_side=30, lean_deg=12, yaw_deg=0.0):
    """The tiara as a real circlet (owner, 2026-11-30 "sao vÆ°Æ¡ng miá»‡n kÃ¬ tháº¿?"): a circle around the head seen as the
    ellipse (centre c, semi-axes a across, b depth, rotated with the head's tilt); n points at EQUAL angles on it; each
    point is one identical triangle standing on the ring, height falling from the front (h_front) to the sides (h_side)
    by the cosine of its angle, leaning outward `lean_deg` with the ring; points on the back half are hidden behind the head
    (drawn dashed thin, to be covered by hair). `yaw_deg` turns the crown's front (its tallest point) with the face: a face
    turned to the viewer's left moves the front point left along the ring. The whole construction rotates with the head's
    tilt (owner: "máº·t hÆ¡i nghiÃªng thÃ¬ vÆ°Æ¡ng miá»‡n cÅ©ng nghiÃªng theo"): the points stand perpendicular to the ring."""
    t = math.radians(tilt_deg)
    up = (math.sin(t), -math.cos(t))      # the head's up on screen
    across = (math.cos(t), math.sin(t))   # the head's across on screen
    P = lambda u, v: (c[0] + across[0] * u + up[0] * v, c[1] + across[1] * u + up[1] * v)
    ring = [P(a * math.cos(th), b * math.sin(th)) for th in [2 * math.pi * i / 72 for i in range(73)]]
    d.line(ring, fill=CYAN, width=2)
    data["check"] = {"ring_front": dense(ring[36:73])}  # th in (pi, 2pi): sin < 0, the lower (front) half
    data["crown"] = {"centre": c, "a": a, "b": b, "tilt_deg": tilt_deg, "points": []}
    for i in range(n):
        th0 = -math.pi / 2 - math.radians(yaw_deg)
        th = th0 + 2 * math.pi * i / n  # i = 0 is the crown's front
        front = math.sin(th) < 0
        u, v = a * math.cos(th), b * math.sin(th)
        base = P(u, v)
        f = max(0.0, math.cos(th - th0))  # 1 at the crown's front, 0 at its sides
        h = h_side + (h_front - h_side) * f ** 1.5
        lean = math.radians(lean_deg) * math.cos(th)
        w = data.get('spike_halfwidth', 9)  # identical base width for every point, foreshortened along the ring's tangent
        tu, tv = -a * math.sin(th), b * math.cos(th)
        tn = math.hypot(tu, tv)
        k = w / a  # the base spans the same arc on the circle
        tip = (base[0] + up[0] * h + across[0] * h * math.sin(lean), base[1] + up[1] * h + across[1] * h * math.sin(lean))
        left, right = P(u - tu * k, v - tv * k), P(u + tu * k, v + tv * k)
        if front:
            d.line([left, tip, right], fill=CYAN, width=3)
            d.line([base, tip], fill=CYAN, width=1)
        else:
            d.line([left, tip, right], fill=(0, 140, 160), width=1)
        data["crown"]["points"].append({"angle_deg": math.degrees(th), "visible": front, "base": base, "tip": tip, "height": h})


def pattern_board(d, data):
    # measured on board.png: eyes (469, 252) and (539, 232) -> eye line -16 deg; brow-to-chin line -9 deg from vertical:
    # head tilt -12 deg; face turned about 25 deg to the viewer's left; the ring sits on the skull above the brow.
    # SIZE (owner: items keep their real size in every piece, measured on common/face.png, front bust): in units of the eye
    # spacing E there: crown band width 2.29 E, front point 0.60 E tall, side points ~0.42 E, band 1.38 E above the eye line,
    # point half-width 0.11 E. Here E = 80 px (73 px measured, foreshortened by the 25 deg turn).
    E = 80
    data["spike_halfwidth"] = 0.11 * E
    data["measure"] = {"E_px": E, "source": "common/face.png front bust: eyes 177/2 px apart, band 405/2 px wide, front point 107/2 px"}
    crown(d, data, (498, 142), 1.15 * E, 0.3 * E, -12, n=16, h_front=0.6 * E, h_side=0.42 * E, yaw_deg=25)


def pattern_splash(d, data):
    # measured on splash.png: eyes (447, 360) and (548, 333) -> eye line -15 deg; face turned ~20 deg to the viewer's left;
    # E = 104 / cos 20 = 110 px. Same crown as the face sheet (sizes in E), on the head's own tilt.
    E = 110
    data["spike_halfwidth"] = 0.11 * E
    data["measure"] = {"E_px": E, "source": "common/face.png front bust ratios"}
    crown(d, data, (485, 205), 1.15 * E, 0.3 * E, -15, n=16, h_front=0.6 * E, h_side=0.42 * E, yaw_deg=20)


CROWN_RANK = [1.0, 0.52, 0.42, 0.34, 0.3, 0.28, 0.26, 0.25, 0.25]  # height by rank from the front (owner: centre 2x the next)


def crown2(d, data, eye_mid, tilt_deg, E, n=16):
    """The tiara, owner fix 2026-11-30 ("Ä‘Ã¡ng ra á»Ÿ giá»¯a pháº£i lÃ  viÃªn pha lÃª to nháº¥t", "lá»‡ch"): the ring's CENTRE sits on
    the face's centre line (through the measured eye midpoint, along the head's up at `tilt_deg`), so the front point is
    exactly on the nose/brow axis. Point i (rank |i| from the front) has height CROWN_RANK[rank] * 0.75 E: a centrepiece
    crystal ~2x the next, the rest mirror-symmetric and decreasing to the sides; the centrepiece is also wider (0.2 E half
    width vs 0.11 E). Ring: semi-axes 1.15 E across, 0.3 E depth (face sheet), its front 0.95 E above the eye line (the
    height measured on the face sheet and on both previous passes). Back points (sin > 0) hidden behind hair."""
    t = math.radians(tilt_deg)
    up = (math.sin(t), -math.cos(t))
    across = (math.cos(t), math.sin(t))
    a, b = 1.15 * E, 0.3 * E
    front = (eye_mid[0] + up[0] * 0.95 * E, eye_mid[1] + up[1] * 0.95 * E)
    c = (front[0] + up[0] * b, front[1] + up[1] * b)  # P(0, -b) == front
    P = lambda u, v: (c[0] + across[0] * u + up[0] * v, c[1] + across[1] * u + up[1] * v)
    ring = [P(a * math.cos(th), b * math.sin(th)) for th in [2 * math.pi * i / 72 for i in range(73)]]
    d.line(ring, fill=CYAN, width=2)
    axis = [P(0, -b - 0.2 * E), P(0, 1.6 * E)]
    d.line(axis, fill=(255, 0, 255), width=1)  # the face centre line (magenta)
    data["check"] = {"ring_front": dense(ring[36:73])}
    data["crown"] = {"eye_mid": eye_mid, "centre": c, "front": front, "a": a, "b": b, "tilt_deg": tilt_deg, "E": E,
                     "rank_heights": CROWN_RANK, "points": []}
    for i in range(n):
        th = -math.pi / 2 + 2 * math.pi * i / n
        rank = min(i, n - i)
        vis = math.sin(th) < -1e-9
        u, v = a * math.cos(th), b * math.sin(th)
        base = P(u, v)
        h = CROWN_RANK[rank] * 0.75 * E
        w = (0.2 if rank == 0 else 0.11) * E
        lean = math.radians(10) * math.cos(th)
        tu, tv = -a * math.sin(th), b * math.cos(th)
        k = w / a
        tip = P(u + h * math.sin(lean), v + h)
        left, right = P(u - tu * k, v - tv * k), P(u + tu * k, v + tv * k)
        if vis:
            d.line([left, tip, right], fill=CYAN, width=3 if rank else 4)
            d.line([base, tip], fill=CYAN, width=1)
        else:
            d.line([left, tip, right], fill=(0, 140, 160), width=1)
        # head-frame coords of the tip for the symmetry check (u across, height above the ring)
        data["crown"]["points"].append({"i": i, "rank": rank, "visible": vis, "base": base, "tip": tip, "height": h,
                                        "u_base": u, "u_tip": u + h * math.sin(lean), "v_tip": v + h})


def crown_symmetry(data):
    """Mirror check (owner): in the head frame, point i and n-i must be mirror images about u = 0."""
    pts = data["crown"]["points"]
    n = len(pts)
    worst = 0.0
    for i in range(1, n // 2):
        p, q = pts[i], pts[n - i]
        worst = max(worst, abs(p["u_tip"] + q["u_tip"]), abs(p["v_tip"] - q["v_tip"]), abs(p["height"] - q["height"]))
    front = pts[0]
    data["crown"]["symmetry"] = {"max_mirror_error_px": round(worst, 6), "front_u": round(front["u_base"], 6),
                                 "centre_over_next": round(pts[0]["height"] / pts[1]["height"], 3)}


def pattern_board2(d, data):
    # measured on board.png (crown pass 1): eyes (470, 250) and (540, 230) -> mid (505, 240); head tilt -12 deg; E = 80.
    crown2(d, data, (505, 240), -12, 80)
    crown_symmetry(data)


def pattern_splash2(d, data):
    # measured on splash.png (crown pass 1): eyes (445, 362) and (552, 332) -> mid (498, 347); head tilt -15 deg; E = 110.
    crown2(d, data, (498, 347), -15, 110)
    crown_symmetry(data)


def pattern_p3(d, data):
    """P, owner 2026-11-30: "váº½ viÃªn pha lÃª vá»¡ tung Ä‘i" - the crystal SHATTERING. A smaller hexagonal prism core (same
    construction as pattern_p2, R 120) at the centre, and TWELVE IDENTICAL shards flying out on exact 30-degree spokes
    (one bipyramid outline, length 150, width 0.36 of it, long axis on its spoke), centred 300 px out, so the burst fills
    the square with a margin; a crack line on each spoke from the core to its shard."""
    c, tilt, R, half, cap, k = (512, 512), math.radians(17), 120, 125, 80, 0.35
    a = (math.sin(tilt), -math.cos(tilt))
    b = (math.cos(tilt), math.sin(tilt))
    P = lambda t, th: (c[0] + a[0] * (t + R * k * math.sin(th)) + b[0] * R * math.cos(th), c[1] + a[1] * (t + R * k * math.sin(th)) + b[1] * R * math.cos(th))
    th = [math.radians(30 + 60 * i) for i in range(6)]
    top, bot = [P(half, t) for t in th], [P(-half, t) for t in th]
    tipT, tipB = (c[0] + a[0] * (half + cap), c[1] + a[1] * (half + cap)), (c[0] - a[0] * (half + cap), c[1] - a[1] * (half + cap))
    for i, t in enumerate(th):
        w = 3 if math.sin(t) < 0.01 else 1
        for p_, q_ in ((top[i], bot[i]), (top[i], top[(i + 1) % 6]), (bot[i], bot[(i + 1) % 6]), (top[i], tipT), (bot[i], tipB)):
            d.line([p_, q_], fill=CYAN, width=w)
    data["check"] = {"core_edges": dense([top[3], bot[3]])}
    unit = [(-0.5, 0), (-0.05, 0.18), (0.15, 0.18), (0.5, 0), (0.15, -0.18), (-0.05, -0.18), (-0.5, 0)]
    data["shards"] = []
    for i in range(12):
        ang = math.radians(15 + 30 * i)
        cc = (c[0] + 300 * math.cos(ang), c[1] + 300 * math.sin(ang))
        f = axis_shape(cc, ang, [(u * 150, v * 150) for u, v in unit])
        d.line(f, fill=CYAN, width=3)
        d.line([(c[0] + 150 * math.cos(ang), c[1] + 150 * math.sin(ang)), f[0]], fill=CYAN, width=1)
        data["check"][f"shard{i}"] = dense(f)
        data["shards"].append({"angle_deg": 15 + 30 * i, "centre": cc, "length": 150})
    d.ellipse([c[0] - 9, c[1] - 9, c[0] + 9, c[1] + 9], outline=CYAN, width=2)


im = Image.open(base).convert("RGB").resize((W, W))
d = ImageDraw.Draw(im)
data = {"canvas": [W, W], "base": os.path.basename(base)}
{"e": pattern_e, "p": pattern_p, "q": pattern_q, "p2": pattern_p2, "r2": pattern_r2, "board": pattern_board, "splash": pattern_splash, "p3": pattern_p3, "board2": pattern_board2, "splash2": pattern_splash2}[k](d, data)
im.save(os.path.join(D, f"{k}-pattern.png"))
json.dump(data, open(os.path.join(D, f"{k}-pattern.json"), "w"), indent=1)
print("pattern", os.path.join(D, f"{k}-pattern.png"))
