"""Claude's frames for Krillmaw's 4 skill icons (owner, 2026-11-30: four ideas, four shape languages, the gun the subject of
at most one). Every line is computed; the json holds every point Claude's overlay check measures.
  p  Endless Appetite  radial: 3 IDENTICAL log-spiral currents at 120 degrees drawing motes into a maw (mandibles mirrored)
  q  Corroding Bubble  round: one sphere (bubble) pressed on a tilted armour plate (perspective square), corrosion pits on it
  e  Torrent Barrage   diagonal: the gun (krillmaw_lib) firing one jet that splits into 5 streams at 72 degrees round the axis
  r  Depth Charge      vertical: a canister (cylinder, 3 identical bands, 4 fins at 90 degrees) sinking, bubbles rising
Writes <out>/geo-<slot>-guide.png + .json. Usage: python scripts/art/guides/krillmaw_icons.py <out_dir> [slots]"""
import json
import math
import os
import sys

import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(__file__))
from krillmaw_lib import (ACC, AXIS, GRID, GUIDE, INK, JET, MUZZLE, PAPER, RING, Camera, Pose, dashed, font,  # noqa: E402
                          gun_frame, light_arrow, rot_x, rot_y, rot_z)

OUT = sys.argv[1]
SLOTS = sys.argv[2] if len(sys.argv) > 2 else "pqer"
W = 1024


def canvas():
    img = Image.new("RGB", (W, W), PAPER)
    return img, ImageDraw.Draw(img)


def save(img, data, slot):
    os.makedirs(OUT, exist_ok=True)
    img.save(os.path.join(OUT, f"geo-{slot}-guide.png"))
    json.dump(data, open(os.path.join(OUT, f"geo-{slot}-guide.json"), "w"), indent=1)
    print("frame", slot)


def ell(d, c, rx, ry, col, w=2):
    d.ellipse([c[0] - rx, c[1] - ry, c[0] + rx, c[1] + ry], outline=col, width=w)


# ---- P: radial, three identical spirals into a maw ------------------------------------------------------------------------
def frame_p():
    img, d = canvas()
    C = (512.0, 540.0)
    data = {"centre": C, "spirals": [], "motes": [], "maw": {}}
    # the maw: a dark opening (ellipse) and two mandibles, one shape mirrored about the vertical centre line
    MAW_RX, MAW_RY = 120.0, 96.0
    ell(d, C, MAW_RX, MAW_RY, INK, 3)
    data["maw"]["opening"] = {"rx": MAW_RX, "ry": MAW_RY}
    mand = [(-60, -150), (-150, -120), (-215, -40), (-225, 60), (-180, 150), (-110, 175), (-150, 100), (-170, 20),
            (-150, -60), (-100, -105)]
    from krillmaw_lib import _closed_spline
    mand = _closed_spline(mand, 10)
    for sgn in (1, -1):
        pts = [(C[0] + sgn * x, C[1] + y) for x, y in mand]
        d.line(pts + [pts[0]], fill=ACC, width=3)
        data["maw"]["mandible_left" if sgn == 1 else "mandible_right"] = pts
    d.line([(C[0], 60), (C[0], 980)], fill=GUIDE, width=1)
    # three identical log spirals r = R0 * exp(-B * t), turned 0 / 120 / 240 degrees; motes at equal angle steps, size ~ r
    R0, B, TURN = 470.0, 0.32, 1.55 * math.pi
    for k in range(3):
        a0 = math.radians(-30) + k * 2 * math.pi / 3
        pts = []
        for t in np.linspace(0, TURN, 160):
            r = R0 * math.exp(-B * t)
            pts.append((C[0] + r * math.cos(a0 + t), C[1] - r * math.sin(a0 + t)))
        d.line(pts, fill=JET, width=2)
        data["spirals"].append({"start_deg": math.degrees(a0), "pts": pts[::8]})
        for j in range(6):
            t = j * TURN / 6 + 0.25
            r = R0 * math.exp(-B * t)
            if r < MAW_RX * 1.05:
                continue
            p = (C[0] + r * math.cos(a0 + t), C[1] - r * math.sin(a0 + t))
            s = 7 + 0.075 * r
            ell(d, p, s, s, RING, 2)
            data["motes"].append({"spiral": k, "at": p, "r": s})
    for k in range(3):  # the 120-degree spokes
        a0 = math.radians(-30) + k * 2 * math.pi / 3
        dashed(d, C, (C[0] + R0 * math.cos(a0), C[1] - R0 * math.sin(a0)), GUIDE, 1)
    light_arrow(d)
    d.text((620, 990), "3 identical spirals at 120 deg; motes shrink toward the maw", fill=INK, font=font)
    save(img, data, "p")


# ---- Q: round, a bubble on a tilted plate -------------------------------------------------------------------------------
def frame_q():
    img, d = canvas()
    # world: the plate lies in the plane z = 0 (x right, y up the plate), tilted back; camera in front and to the left
    cam = Camera((-1.2, 3.6, 9.0), (0.3, 0.6, 0.0), f=1080.0, cx=512, cy=540)

    def plate_pt(u, v):  # the plate plane is tilted: it leans back 50 degrees and turns 25 degrees
        R = rot_y(math.radians(25)) @ rot_x(math.radians(-50))
        return R @ np.array((u, v, 0.0))
    R_plate = rot_y(math.radians(25)) @ rot_x(math.radians(-50))
    normal = R_plate @ np.array((0, 0, 1.0))
    data = {"camera": {"eye": [-1.2, 3.6, 9.0], "target": [0.3, 0.6, 0], "f": 1080}}
    # the plate: a rounded armour square 4 x 4, its grid converging to the plate's vanishing points
    S = 2.6
    for k in np.linspace(-S, S, 9):
        d.line([cam.proj(plate_pt(k, -S)), cam.proj(plate_pt(k, S))], fill=GRID, width=1)
        d.line([cam.proj(plate_pt(-S, k)), cam.proj(plate_pt(S, k))], fill=GRID, width=1)
    sq = [cam.proj(plate_pt(u, v)) for u, v in ((-S, -S), (S, -S), (S, S), (-S, S), (-S, -S))]
    d.line(sq, fill=INK, width=3)
    data["plate"] = sq
    vps = {"vp_u": cam.vp(R_plate @ np.array((1.0, 0, 0))), "vp_v": cam.vp(R_plate @ np.array((0, 1.0, 0)))}
    data.update(vps)
    # the bubble: a sphere of radius 1.35 touching the plate at contact c (it presses on it), centre along the normal
    c3 = plate_pt(-0.4, 0.5)
    RB = 1.35
    centre = c3 + normal * RB * 0.88
    # projected sphere outline: sample the silhouette circle (perpendicular to the view ray)
    view = centre - cam.eye
    view /= np.linalg.norm(view)
    a = np.cross(view, (0, 1, 0))
    a /= np.linalg.norm(a)
    b = np.cross(view, a)
    dist = np.linalg.norm(centre - cam.eye)
    rs = RB * math.sqrt(1 - (RB / dist) ** 2)
    sil = [cam.proj(centre - view * RB * RB / dist + rs * (math.cos(t) * a + math.sin(t) * b)) for t in np.linspace(0, 2 * math.pi, 121)]
    d.line(sil, fill=JET, width=3)
    data["bubble"] = {"centre": cam.proj(centre), "outline": sil[::4]}
    cc = cam.proj(centre)
    d.line([(cc[0] - 8, cc[1]), (cc[0] + 8, cc[1])], fill=INK, width=2)
    d.line([(cc[0], cc[1] - 8), (cc[0], cc[1] + 8)], fill=INK, width=2)
    # specular highlight: the sphere normal halfway between the light (from upper-left-front) and the eye
    L = np.array((-1.0, 1.0, 0.8))
    L /= np.linalg.norm(L)
    V = cam.eye - centre
    V /= np.linalg.norm(V)
    Hn = (L + V) / np.linalg.norm(L + V)
    hi = cam.proj(centre + Hn * RB)
    ell(d, hi, 14, 14, INK, 2)
    d.text((hi[0] + 18, hi[1] - 8), "specular", fill=INK, font=font)
    data["specular"] = hi
    # the contact on the plate and the corrosion pits: circles ON the plate (perspective ellipses), sizes 0.9 / 0.45 / 0.3
    pits = [(-0.4, 0.5, 1.05), (0.75, -0.35, 0.42), (-1.25, -0.6, 0.3), (0.35, 1.45, 0.26)]
    data["pits"] = []
    for u, v, r in pits:
        pts = [cam.proj(plate_pt(u + r * math.cos(t), v + r * math.sin(t))) for t in np.linspace(0, 2 * math.pi, 73)]
        d.line(pts, fill=ACC, width=2)
        data["pits"].append(pts[::4])
    light_arrow(d)
    d.text((560, 990), "blue = bubble (sphere); green = corrosion pits ON the plate", fill=INK, font=font)
    save(img, data, "q")


# ---- E: diagonal, the gun fires one jet that splits into 5 streams -------------------------------------------------------
def frame_e():
    img, d = canvas()
    cam = Camera((0, 0, 260.0), (0, 0, 0), f=260.0 * 6.4, cx=512, cy=512)
    # the gun points up-right (40 degrees above the horizontal) and turned 35 degrees toward the camera
    R = rot_z(math.radians(36)) @ rot_y(math.radians(-22))
    T = np.array((-36.0, -30.0, 0.0)) - R @ np.array((MUZZLE, 0.0, 0.0))  # the muzzle lands lower-left of centre
    pose = Pose(R, T)
    rec = gun_frame(d, cam, pose, extend=34)
    data = {"camera": {"eye": [0, 0, 260], "f": cam.f}, "gun": rec}
    # the jet: straight along the axis from the muzzle to the split point S, then 5 straight streams on a cone round the axis
    axis = R @ np.array((1.0, 0, 0))
    m3 = pose.w((MUZZLE, 0, 0))
    S3 = m3 + axis * 34.0
    up = R @ np.array((0, 1.0, 0))
    side = R @ np.array((0, 0, 1.0))
    HALF = math.radians(15)
    d.line([cam.proj(m3), cam.proj(S3)], fill=JET, width=4)
    streams = []
    for k in range(5):
        phi = math.radians(90) + k * 2 * math.pi / 5
        dirv = math.cos(HALF) * axis + math.sin(HALF) * (math.cos(phi) * up + math.sin(phi) * side)
        e3 = S3 + dirv * 150.0
        a, b = cam.proj(S3), cam.proj(e3)
        d.line([a, b], fill=JET, width=3)
        streams.append({"phi_deg": math.degrees(phi), "from": a, "to": b})
    data["jet"] = {"muzzle": cam.proj(m3), "split": cam.proj(S3), "streams": streams, "cone_half_deg": 15}
    # the cone's ring at the far end, so the 72-degree spacing reads
    ring = []
    for t in np.linspace(0, 2 * math.pi, 73):
        dirv = math.cos(HALF) * axis + math.sin(HALF) * (math.cos(t) * up + math.sin(t) * side)
        ring.append(cam.proj(S3 + dirv * 150.0))
    d.line(ring, fill=GUIDE, width=1)
    light_arrow(d)
    d.text((470, 990), "gun axis = jet axis (red); 5 straight streams at 72 deg round it (blue)", fill=INK, font=font)
    save(img, data, "e")


# ---- R: vertical, the depth charge sinks, bubbles rise ------------------------------------------------------------------
def frame_r():
    img, d = canvas()
    cam = Camera((0, 60.0, 300.0), (0, 0, 0), f=300.0 * 3.9, cx=540, cy=800)
    # the canister: a cylinder of radius 22, height 70, its axis tilted 12 degrees (it tumbles as it sinks)
    R = rot_z(math.radians(-12)) @ rot_x(math.radians(8))
    up = R @ np.array((0, 1.0, 0))
    base = np.array((0, -20.0, 0))
    RAD, HGT = 22.0, 70.0
    data = {"camera": {"eye": [0, 60, 300], "f": cam.f, "cy": 800}, "canister": {}}

    def ring3(y, r):
        return [cam.proj(base + R @ np.array((r * math.cos(t), y, r * math.sin(t)))) for t in np.linspace(0, 2 * math.pi, 73)]
    secs = []
    for y, r, col, w in ((0, RAD, GUIDE, 2), (HGT, RAD, GUIDE, 2), (-8, RAD * 0.55, INK, 2), (HGT + 6, RAD * 0.7, GUIDE, 1)):
        pts = ring3(y, r)
        d.line(pts, fill=col, width=w)
        secs.append({"y": y, "r": r, "pts": pts[::4]})
    for y in (16.0, 35.0, 54.0):  # three identical brass bands, equal spacing
        for dy in (-2.0, 2.0):
            pts = ring3(y + dy, RAD + 1.5)
            d.line(pts, fill=RING, width=2)
        secs.append({"y": y, "r": RAD + 1.5, "kind": "band", "pts": ring3(y, RAD + 1.5)[::4]})
    for t in np.linspace(0, 2 * math.pi, 9)[:-1]:  # generators
        d.line([cam.proj(base + R @ np.array((RAD * math.cos(t), 0, RAD * math.sin(t)))),
                cam.proj(base + R @ np.array((RAD * math.cos(t), HGT, RAD * math.sin(t))))], fill=GRID, width=1)
    data["canister"]["sections"] = secs
    # 4 identical tail fins at 90 degrees on the top (it sinks nose-down, fins up)
    fins = []
    for k in range(4):
        t = math.radians(45) + k * math.pi / 2
        rd = np.array((math.cos(t), 0, math.sin(t)))
        prof = [(RAD * 0.7, HGT + 6), (RAD * 1.55, HGT + 2), (RAD * 1.55, HGT + 30), (RAD * 0.7, HGT + 40)]
        pts = [cam.proj(base + R @ (rd * r + np.array((0, y, 0)))) for r, y in prof]
        d.line(pts + [pts[0]], fill=ACC, width=2)
        fins.append(pts)
    data["canister"]["fins"] = fins
    a0, a1 = cam.proj(base + up * -40), cam.proj(base + up * (HGT + 380))
    dashed(d, a0, a1, AXIS, 2, 50)
    data["axis"] = [a0, a1]
    # rising bubbles on the straight vertical above the fins: they grow as they rise (pressure drops)
    bub = []
    for j in range(5):
        y = HGT + 52 + j * 24.0
        x = (-1) ** j * 6.0
        p3 = base + R @ np.array((0, HGT + 46, 0)) + np.array((x, y - HGT - 46, 0))
        r = 4.0 + j * 1.8
        c = cam.proj(p3)
        s = cam.f * r / cam.depth(p3)
        ell(d, c, s, s, JET, 2)
        bub.append({"at": c, "r_px": s})
    data["bubbles"] = bub
    # the vertical's vanishing point (below the frame: the camera looks down)
    vpd = cam.vp((0, -1.0, 0))
    data["vp_down"] = vpd
    d.text((20, 990), f"vertical VP below the frame: y = {vpd[1]:.0f}px; canister tilted 12 deg; 3 identical bands, 4 fins at 90 deg",
           fill=INK, font=font)
    light_arrow(d)
    save(img, data, "r")


for s in SLOTS:
    {"p": frame_p, "q": frame_q, "e": frame_e, "r": frame_r}[s]()
