"""Claude's frames for Lirien's common sheets (docs/ART.md 1b + 2): weapon (the crystal sceptre, 4 views of ONE rigid
model on one straight axis), face (6 heads on one Loomis construction, one scale, one eye height, the tiara's spikes at
equal angles), outfit (front and back on one mannequin, one scale). Every line is projected from a 3D model by one camera.
Writes <out>/{weapon,face,outfit}-guide.png + .json. Usage: python scripts/art/guides/lirien_common.py <out_dir>"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lirien_geo import (ACC, ACC2, FAINT, FONT, GUIDE, INK, SMALL, Camera, add, basis, circle3, cross_mark, dashed,  # noqa: E402
                        light_arrow, mul, new, norm, r2, rot_x, rot_z, save, sub)

OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)

# ---------------------------------------------------------------- weapon: the crystal sceptre (cm, axis = local z)
# Shape from card.jpg (art/lirien/final): a plain silver shaft, a ferrule foot, a mid collar, a top collar, a 4-prong
# silver cradle holding ONE long hexagonal crystal (ivory white), two small side crystals leaning out at 30 degrees.
SCEPTRE = {
    "length_cm": 172, "shaft_r": 1.3, "ferrule": [0, 6], "mid_collar_z": 62, "top_collar": [116, 124],
    "cradle": {"prongs": 4, "base_z": 124, "base_r": 2.2, "knee_z": 136, "knee_r": 5.6, "tip_z": 143, "tip_r": 4.2},
    "crystal": {"sides": 6, "bottom_tip_z": 127, "prism": [139, 151], "r": 5.0, "top_tip_z": 172},
    "side_crystals": {"count": 2, "root_z": 133, "root_r": 5.6, "lean_deg": 30, "len": 15, "r": 1.9},
}


def bipyramid(base, axis, z0, z1, z2, z3, r, sides=6, spin=0.0):
    """Hexagonal crystal along `axis` from `base`: tip at z0, prism ring z1..z2 (radius r), tip at z3. Returns edges."""
    u, v = basis(axis)
    a = norm(axis)
    ring = lambda z: [add(add(base, mul(a, z)), add(mul(u, r * math.cos(spin + 2 * math.pi * i / sides)), mul(v, r * math.sin(spin + 2 * math.pi * i / sides)))) for i in range(sides)]
    lo, hi = ring(z1), ring(z2)
    t0, t3 = add(base, mul(a, z0)), add(base, mul(a, z3))
    edges = []
    for i in range(sides):
        j = (i + 1) % sides
        edges += [(t0, lo[i]), (lo[i], hi[i]), (hi[i], t3), (lo[i], lo[j]), (hi[i], hi[j])]
    return edges


def sceptre_model(spin):
    """3D segments of the sceptre in local coords, rotated `spin` about its own axis. Returns dict of parts."""
    S = SCEPTRE
    up = (0, 0, 1)
    parts = {"rings": [], "edges": [], "prongs": [], "side_axes": []}
    for z, r in ((0, 1.2), (6, 1.6), (59.5, 1.9), (64.5, 1.9), (116, 2.2), (124, 2.2)):
        parts["rings"].append(((0, 0, z), r))
    c = S["crystal"]
    parts["edges"] += bipyramid((0, 0, 0), up, c["bottom_tip_z"], c["prism"][0], c["prism"][1], c["top_tip_z"], c["r"], 6, spin + math.pi / 6)
    cr = S["cradle"]
    for i in range(cr["prongs"]):
        a = spin + math.pi / 4 + i * math.pi / 2
        pts = [(cr["base_r"] * math.cos(a), cr["base_r"] * math.sin(a), cr["base_z"]),
               (cr["knee_r"] * math.cos(a), cr["knee_r"] * math.sin(a), cr["knee_z"]),
               (cr["tip_r"] * math.cos(a), cr["tip_r"] * math.sin(a), cr["tip_z"])]
        parts["prongs"].append(pts)
    sc = S["side_crystals"]
    for k in (0, 1):
        a = spin + k * math.pi
        root = (sc["root_r"] * math.cos(a), sc["root_r"] * math.sin(a), sc["root_z"])
        lean = math.radians(sc["lean_deg"])
        ax = (math.sin(lean) * math.cos(a), math.sin(lean) * math.sin(a), math.cos(lean))
        parts["edges"] += bipyramid(root, ax, 0, 4, 8, sc["len"], sc["r"], 6, 0.3)
        parts["side_axes"].append((root, add(root, mul(norm(ax), sc["len"]))))
    return parts


def place(p, spin_done, pitch, pos):
    """Model -> world: pitch about the model's x axis around its middle (z=86), then move to `pos`."""
    q = (p[0], p[1], p[2] - 86)
    q = rot_x(q, pitch)
    return add(q, pos)


def weapon():
    W, H = 1536, 1024
    img, d = new(W, H)
    cam = Camera((0, -560, 86), (0, 0, 86), 2600, W / 2, H / 2 + 6)
    views = [("front", 0.0, 0.0, -118), ("edge", math.pi / 2, 0.0, -40), ("three-quarter", math.pi / 4, math.radians(-15), 40),
             ("foreshortened", math.pi / 6, math.radians(60), 112)]
    hy = cam.horizon_y()
    d.line([(0, hy), (W, hy)], fill=GUIDE, width=1)
    d.text((10, hy - 20), "horizon (eye height = middle of the sceptre)", fill=GUIDE, font=FONT)
    data = {"canvas": [W, H], "camera": cam.json(), "horizon_y": hy, "model": SCEPTRE, "views": [], "check": {}}
    for name, spin, pitch, x in views:
        pos = (x, 0, 86)
        P = lambda p: cam.proj(place(p, spin, pitch, pos))
        m = sceptre_model(spin)
        axis_lo, axis_hi = P((0, 0, -10)), P((0, 0, 182))
        dashed(d, axis_lo, axis_hi, ACC, 2)
        # shaft silhouette: offset the projected axis by the projected radius at each end
        a0, a1 = P((0, 0, 0)), P((0, 0, 124))
        L = math.dist(a0, a1)
        nx, ny = -(a1[1] - a0[1]) / L, (a1[0] - a0[0]) / L
        # radius in px from depth at each end
        def rpx(z, r):
            w = place((0, 0, z), spin, pitch, pos)
            return cam.f * r / cam.depth(w)
        for sgn in (-1, 1):
            d.line([(a0[0] + nx * sgn * rpx(0, 1.3), a0[1] + ny * sgn * rpx(0, 1.3)), (a1[0] + nx * sgn * rpx(124, 1.3), a1[1] + ny * sgn * rpx(124, 1.3))], fill=INK, width=2)
        axis_w = norm(sub(place((0, 0, 1), spin, pitch, pos), place((0, 0, 0), spin, pitch, pos)))
        u, v = basis(axis_w)
        for (c, r) in m["rings"]:
            cw = place(c, spin, pitch, pos)
            d.line([cam.proj(p) for p in circle3(cw, u, v, r, 48)], fill=INK, width=2)
        for e in m["edges"]:
            d.line([P(e[0]), P(e[1])], fill=ACC2, width=2)
        # overlay check: the two shaft silhouette lines between the collars (straight, on the axis)
        for sgn in (-1, 1):
            q0 = (a0[0] + nx * sgn * rpx(0, 1.3), a0[1] + ny * sgn * rpx(0, 1.3))
            q1 = (a1[0] + nx * sgn * rpx(124, 1.3), a1[1] + ny * sgn * rpx(124, 1.3))
            data["check"][f"{name}_shaft{sgn}"] = [r2((q0[0] + (q1[0] - q0[0]) * t / 40, q0[1] + (q1[1] - q0[1]) * t / 40)) for t in range(8, 33)]
        for pr in m["prongs"]:
            d.line([P(p) for p in pr], fill=INK, width=3)
        for sa in m["side_axes"]:
            dashed(d, P(sa[0]), P(sa[1]), ACC, 1, 6, 5)
        cross_mark(d, P((0, 0, 145)), INK, 6)
        d.text((P((0, 0, -14))[0] - 40, P((0, 0, -14))[1] + 6), name, fill=INK, font=FONT)
        data["views"].append({"name": name, "spin_deg": math.degrees(spin), "pitch_deg": math.degrees(pitch),
                              "axis": [r2(P((0, 0, 0))), r2(P((0, 0, 172)))],
                              "axis_points": [r2(P((0, 0, z))) for z in range(0, 173, 8)],
                              "crystal_top": r2(P((0, 0, 172))), "crystal_bottom": r2(P((0, 0, 127))),
                              "shaft_halfwidth_px": round(rpx(60, 1.3), 1)})
    light_arrow(d)
    d.text((W - 520, 14), "ONE sceptre, 4 rotations; axis (orange) straight end to end", fill=INK, font=FONT)
    save(img, data, os.path.join(OUT, "weapon-guide.png"))


# ---------------------------------------------------------------- face: Loomis head, 6 busts
HEAD = {"R": 1.0, "crown_z": 1.0, "hairline_z": 0.42, "brow_z": 0.0, "eye_z": -0.2, "nose_z": -0.56, "mouth_z": -0.78,
        "chin_z": -1.12, "eye_x": 0.36, "face_y": -0.93, "jaw_angle": (0.78, 0.05, -0.62), "chin": (0.0, -0.78, -1.12),
        "tiara": {"z": 0.72, "r": 0.83, "spikes": 9, "span_deg": 160, "heights": [0.18, 0.24, 0.3, 0.38, 0.52, 0.38, 0.3, 0.24, 0.18]}}


def head_lines(yaw):
    """3D polylines of the construction head facing -y, turned `yaw` (positive = turns to the viewer's left)."""
    H_ = HEAD
    T = lambda p: rot_z(p, -yaw)
    lines = {}
    n = 60
    # centre meridian over the front (x = 0 plane): from crown to brow on the sphere, then down the face plane to the chin
    mer = [(0, -math.sin(math.pi * i / n), math.cos(math.pi * i / n)) for i in range(0, n // 2 + 1)]
    mer += [(0, -0.97, -0.1), (0, -1.02, -0.38), (0, -1.06, H_["nose_z"]), (0, -0.98, H_["mouth_z"]), H_["chin"]]
    lines["centre"] = [T(p) for p in mer]
    for key in ("brow_z", "eye_z", "nose_z", "mouth_z"):
        z = H_[key]
        rr = math.sqrt(max(0.05, 1 - min(z * z, 0.95)))
        pts = [(rr * math.cos(a), rr * math.sin(a), z) for a in [math.pi + math.pi * i / 40 for i in range(41)]]
        lines[key] = [T(p) for p in pts]
    for s in (-1, 1):
        ja = (s * H_["jaw_angle"][0], H_["jaw_angle"][1], H_["jaw_angle"][2])
        mid = (s * 0.55, -0.55, -0.98)
        lines[f"jaw{s}"] = [T(p) for p in ((s * 0.86, 0.12, -0.2), ja, mid, H_["chin"])]
        # side plane: the flattened circle on the side of the cranium (ear sits on its back edge)
        side = [(s * 0.82, 0.05 + 0.5 * math.cos(2 * math.pi * i / 40), -0.1 + 0.5 * math.sin(2 * math.pi * i / 40)) for i in range(41)]
        lines[f"side{s}"] = [T(p) for p in side]
        ex = s * H_["eye_x"]
        lines[f"eye{s}"] = [T((ex + 0.15 * math.cos(2 * math.pi * i / 24), H_["face_y"] + 0.02, H_["eye_z"] + 0.06 * math.sin(2 * math.pi * i / 24))) for i in range(25)]
        lines[f"ear{s}"] = [T((s * 0.86, 0.22 + 0.1 * math.cos(2 * math.pi * i / 20), -0.38 + 0.2 * math.sin(2 * math.pi * i / 20))) for i in range(21)]
    # tiara: circle on the head at z, spikes at EQUAL angles across the front, symmetric heights, identical triangles
    tz, tr = H_["tiara"]["z"], H_["tiara"]["r"]
    lines["tiara"] = [T((tr * math.cos(2 * math.pi * i / 72), tr * math.sin(2 * math.pi * i / 72), tz)) for i in range(73)]
    spikes = []
    N, span = H_["tiara"]["spikes"], math.radians(H_["tiara"]["span_deg"])
    for i in range(N):
        a = -math.pi / 2 - span / 2 + span * i / (N - 1)
        h = H_["tiara"]["heights"][i]
        base = (tr * math.cos(a), tr * math.sin(a), tz)
        w = 0.07
        tang = (-math.sin(a), math.cos(a), 0)
        tip = (tr * 1.02 * math.cos(a), tr * 1.02 * math.sin(a), tz + h)
        spikes.append([T(add(base, mul(tang, -w))), T(tip), T(add(base, mul(tang, w)))])
    lines["spikes"] = spikes
    # neck cylinder
    lines["neck_l"] = [T((-0.42, 0.1, -0.7)), T((-0.45, 0.1, -1.9))]
    lines["neck_r"] = [T((0.42, 0.1, -0.7)), T((0.45, 0.1, -1.9))]
    return lines


def face():
    W, H = 1536, 1024
    img, d = new(W, H)
    s = 118  # px per head radius
    D = 40.0
    cols = [W * 0.19, W * 0.5, W * 0.81]
    rows = [H * 0.27, H * 0.74]
    data = {"head_model": HEAD, "px_per_R": s, "busts": []}
    busts = [("front", 0.0, 0), ("three-quarter left", math.radians(45), 0), ("profile left", math.radians(90), 0),
             ("smile", 0.0, 1), ("focused", 0.0, 1), ("surprised", 0.0, 1)]
    for k, (name, yaw, row) in enumerate(busts):
        cx, cy = cols[k % 3], rows[row]
        cam = Camera((0, -D, 0.0), (0, 0, 0.0), s * D, cx, cy)
        L = head_lines(yaw)
        hy = cam.proj((0, 0, HEAD["eye_z"]))[1]
        if k % 3 == 0:
            d.line([(0, hy), (W, hy)], fill=FAINT, width=1)
            d.text((6, hy - 18), "eye line / horizon", fill=GUIDE, font=SMALL)
        circ = [cam.proj((math.cos(2 * math.pi * i / 90), 0, math.sin(2 * math.pi * i / 90))) for i in range(91)]
        d.line(circ, fill=GUIDE, width=2)
        for key, pl in L.items():
            if key == "spikes":
                for sp in pl:
                    if sp[1][1] < 0.25:  # the back spikes are hidden by the head
                        d.line([cam.proj(p) for p in sp], fill=ACC2, width=2)
                continue
            if key.startswith(("side", "ear", "eye", "jaw")) and sum(p[1] for p in pl) / len(pl) > 0.12:
                continue  # far side of the head: hidden
            col = ACC if key == "centre" else (INK if key.startswith(("jaw", "eye", "neck")) else GUIDE)
            # hide the back half of horizontal lines (points behind the sphere centre plane)
            pts = [cam.proj(p) for p in pl]
            d.line(pts, fill=col, width=2 if col != GUIDE else 1)
        cross_mark(d, cam.proj((0, 0, 0)), INK, 5, 1)
        d.text((cx - 60, cy + s * 1.95), name, fill=INK, font=FONT)
        data["busts"].append({"name": name, "yaw_deg": math.degrees(yaw), "centre": r2(cam.proj((0, 0, 0))),
                              "chin": r2(cam.proj(rot_z(HEAD["chin"], -yaw))), "crown": r2(cam.proj((0, 0, 1))),
                              "eye_line_y": round(hy, 1), "tiara_spike_tips": [r2(cam.proj(sp[1])) for sp in L["spikes"]]})
    light_arrow(d)
    d.text((W - 560, 14), "one head, one scale; tiara spikes at equal angles (20 deg), symmetric", fill=INK, font=FONT)
    save(img, data, os.path.join(OUT, "face-guide.png"))


# ---------------------------------------------------------------- outfit: full body front and back, one mannequin
BODY = {"heads": 8.2, "landmarks_in_heads": {"crown": 0, "chin": 1, "shoulder": 1.45, "bust": 2.0, "waist": 2.85, "hip": 3.6,
                                              "crotch": 4.05, "knee": 5.95, "ankle": 7.85, "sole": 8.2},
        "half_widths_in_heads": {"shoulder": 0.82, "bust": 0.62, "waist": 0.47, "hip": 0.72, "knee": 0.26, "ankle": 0.14}}


def outfit():
    W, H = 1536, 1024
    img, d = new(W, H)
    hpx = (H - 130) / BODY["heads"]  # one head in px
    top = 70
    data = {"body": BODY, "head_px": hpx, "figures": []}
    LM, HW = BODY["landmarks_in_heads"], BODY["half_widths_in_heads"]
    for name, cx in (("front", W * 0.3), ("back", W * 0.7)):
        Y = lambda k: top + LM[k] * hpx
        # proportion ladder
        for k in LM:
            d.line([(cx - 3.0 * hpx, Y(k)), (cx + 3.0 * hpx, Y(k))], fill=FAINT, width=1)
            if name == "front":
                d.text((cx - 3.0 * hpx - 70, Y(k) - 8), k, fill=GUIDE, font=SMALL)
        dashed(d, (cx, top - 30), (cx, Y("sole") + 20), ACC, 2)
        # head (egg), neck
        d.ellipse([cx - 0.36 * hpx, top, cx + 0.36 * hpx, Y("chin")], outline=INK, width=2)
        d.line([(cx - 0.36 * hpx, top + 0.55 * hpx), (cx + 0.36 * hpx, top + 0.55 * hpx)], fill=GUIDE, width=1)
        # tiara spikes (equal spacing across the brow)
        for i in range(9):
            x = cx + (-0.3 + 0.6 * i / 8) * hpx
            hgt = [0.18, 0.24, 0.3, 0.38, 0.52, 0.38, 0.3, 0.24, 0.18][i] * 0.55 * hpx
            d.line([(x - 0.03 * hpx, top + 0.18 * hpx), (x, top + 0.18 * hpx - hgt), (x + 0.03 * hpx, top + 0.18 * hpx)], fill=ACC2, width=2)
        d.line([(cx - 0.13 * hpx, Y("chin") - 0.1 * hpx), (cx - 0.14 * hpx, Y("shoulder"))], fill=INK, width=2)
        d.line([(cx + 0.13 * hpx, Y("chin") - 0.1 * hpx), (cx + 0.14 * hpx, Y("shoulder"))], fill=INK, width=2)
        # ribcage and pelvis
        d.polygon([(cx - HW["shoulder"] * hpx, Y("shoulder")), (cx + HW["shoulder"] * hpx, Y("shoulder")), (cx + HW["waist"] * hpx, Y("waist")), (cx - HW["waist"] * hpx, Y("waist"))], outline=INK)
        d.polygon([(cx - HW["waist"] * hpx, Y("waist")), (cx + HW["waist"] * hpx, Y("waist")), (cx + HW["hip"] * hpx, Y("hip")), (cx, Y("crotch")), (cx - HW["hip"] * hpx, Y("hip"))], outline=INK)
        # legs: thigh, shin cylinders (two lines each) and feet
        for s_ in (-1, 1):
            hipj = (cx + s_ * 0.38 * hpx, Y("hip"))
            knee = (cx + s_ * 0.3 * hpx, Y("knee"))
            ank = (cx + s_ * 0.24 * hpx, Y("ankle"))
            for (a, b, r0, r1) in ((hipj, knee, 0.3, 0.2), (knee, ank, 0.2, 0.11)):
                d.line([(a[0] - r0 * hpx, a[1]), (b[0] - r1 * hpx, b[1])], fill=INK, width=2)
                d.line([(a[0] + r0 * hpx, a[1]), (b[0] + r1 * hpx, b[1])], fill=INK, width=2)
                d.ellipse([b[0] - 0.08 * hpx, b[1] - 0.08 * hpx, b[0] + 0.08 * hpx, b[1] + 0.08 * hpx], outline=GUIDE)
            d.polygon([(ank[0] - 0.12 * hpx, ank[1]), (ank[0] + 0.12 * hpx, ank[1]), (ank[0] + 0.15 * hpx, Y("sole")), (ank[0] - 0.15 * hpx, Y("sole"))], outline=INK)
            # arms hang slightly away from the body: shoulder -> elbow -> wrist -> hand block
            sh = (cx + s_ * HW["shoulder"] * hpx * 0.92, Y("shoulder") + 0.1 * hpx)
            el = (cx + s_ * 1.0 * hpx, Y("waist"))
            wr = (cx + s_ * 1.18 * hpx, Y("crotch") - 0.15 * hpx)
            for (a, b, r0, r1) in ((sh, el, 0.17, 0.12), (el, wr, 0.12, 0.08)):
                d.line([(a[0] - r0 * hpx, a[1]), (b[0] - r1 * hpx, b[1])], fill=INK, width=2)
                d.line([(a[0] + r0 * hpx, a[1]), (b[0] + r1 * hpx, b[1])], fill=INK, width=2)
            d.polygon([(wr[0] - 0.1 * hpx, wr[1]), (wr[0] + 0.1 * hpx, wr[1]), (wr[0] + 0.09 * hpx, wr[1] + 0.55 * hpx), (wr[0] - 0.09 * hpx, wr[1] + 0.55 * hpx)], outline=INK)
            # long cape sleeve envelope: falls from the elbow to below the knee (card: long white bell sleeves)
            dashed(d, (el[0] + s_ * 0.12 * hpx, el[1]), (cx + s_ * 1.85 * hpx, Y("knee") + 0.5 * hpx), GUIDE, 1, 8, 6)
        # gown envelope: fitted bodice to the hip, then a skirt flaring to the ankle with a front slit (left leg)
        dashed(d, (cx - HW["hip"] * hpx, Y("hip")), (cx - 1.25 * hpx, Y("ankle")), ACC2, 1, 8, 6)
        dashed(d, (cx + HW["hip"] * hpx, Y("hip")), (cx + 1.25 * hpx, Y("ankle")), ACC2, 1, 8, 6)
        d.text((cx - 30, Y("sole") + 8), name, fill=INK, font=FONT)
        data["figures"].append({"name": name, "centre_x": round(cx, 1), "y": {k: round(Y(k), 1) for k in LM}})
    light_arrow(d)
    d.text((W - 520, 14), "same mannequin front and back, one scale, soles on one line", fill=INK, font=FONT)
    save(img, data, os.path.join(OUT, "outfit-guide.png"))


weapon()
face()
outfit()
