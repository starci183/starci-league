"""Claude's frames for Lirien's in-match VFX keyframe sheets (docs/ART.md 7, art/vfx-refs/COMMON.md): the real board
(art/vfx-refs/board-ref.png) four times in a 2x2 grid (1 charge on the caster, 2 release/travel, 3 impact ON the
target(s) with the number, 4 afterglow), with the computed geometry of each phase drawn on it: card boxes, the straight
flight lines from caster to target, where every sprite sits (its outline and direction), the fall lines of R, the 60-degree
spokes of P, the pane and both beams of E. Lirien takes the bottom-left slot, the enemy row is the top row.
The same numbers drive the code (cocos/assets/scripts/vfx/heroes/lirien.ts): offsets are in board px (Cocos y up = -y here).
Writes <out>/{p,q,e,r}-keys-guide.png + .json. Usage: python scripts/art/guides/lirien_vfx_keys.py <out_dir>"""
import json
import math
import os
import sys

from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, os.path.dirname(__file__))
from lirien_geo import r2  # noqa: E402

OUT = sys.argv[1]
ROOT = os.path.join(os.path.dirname(__file__), "..", "..", "..")
REF = Image.open(os.path.join(ROOT, "art", "vfx-refs", "board-ref.png")).convert("RGB")
BW, BH = REF.size  # 1060 x 700
CW, CH = 768, 512
K = CW / BW  # board px -> cell px
FONT = ImageFont.truetype("C:/Windows/Fonts/arialbd.ttf", 16)
ORANGE, CYAN, VIOLET, WHITE, YEL = (255, 160, 40), (60, 220, 255), (190, 110, 255), (255, 255, 255), (255, 230, 90)
TOP = [(107 + 210 * i, 183) for i in range(5)]
BOT = [(107 + 210 * i, 525) for i in range(5)]
CARD = 120
CASTER = BOT[0]


def cellxy(i, p):
    """Board px -> sheet px in cell i (0 TL, 1 TR, 2 BL, 3 BR)."""
    ox, oy = (i % 2) * CW, (i // 2) * CH + (CH - BH * K) / 2
    return (ox + p[0] * K, oy + p[1] * K)


def sheet(name):
    img = Image.new("RGB", (2 * CW, 2 * CH), (0, 0, 0))
    ref = REF.resize((CW, round(BH * K)))
    for i in range(4):
        img.paste(ref, ((i % 2) * CW, (i // 2) * CH + round((CH - BH * K) / 2)))
    d = ImageDraw.Draw(img)
    for i, label in enumerate(("1 charge", "2 release / travel", "3 impact", "4 afterglow")):
        d.text(((i % 2) * CW + 8, (i // 2) * CH + 4), label, fill=YEL, font=FONT)
    d.line([(CW, 0), (CW, 2 * CH)], fill=YEL, width=2)
    d.line([(0, CH), (2 * CW, CH)], fill=YEL, width=2)
    return img, d, {"board_size": [BW, BH], "cell": [CW, CH], "board_to_cell": K, "top_row": TOP, "bottom_row": BOT, "caster": CASTER, "card_px": CARD, "phases": {}, "check": {}}


def box(d, i, c, col, w=2):
    a, b = cellxy(i, (c[0] - CARD / 2, c[1] - CARD / 2)), cellxy(i, (c[0] + CARD / 2, c[1] + CARD / 2))
    d.rectangle([a, b], outline=col, width=w)


def line(d, i, a, b, col, w=2, dash=False):
    A, B = cellxy(i, a), cellxy(i, b)
    if not dash:
        d.line([A, B], fill=col, width=w)
        return
    L = math.dist(A, B)
    n = int(L / 12)
    for k in range(0, n, 2):
        d.line([(A[0] + (B[0] - A[0]) * k / n, A[1] + (B[1] - A[1]) * k / n), (A[0] + (B[0] - A[0]) * (k + 1) / n, A[1] + (B[1] - A[1]) * (k + 1) / n)], fill=col, width=w)


def shard(d, i, c, ang, length, half_w, col, w=2):
    """The sprite's outline (bipyramid side view, pointing along `ang`, screen radians, y down)."""
    ca, sa = math.cos(ang), math.sin(ang)
    T = lambda u, v: cellxy(i, (c[0] + ca * u - sa * v, c[1] + sa * u + ca * v))
    pts = [T(-length / 2, 0), T(-length * 0.18, -half_w), T(0, -half_w), T(length / 2, 0), T(0, half_w), T(-length * 0.18, half_w), T(-length / 2, 0)]
    d.line(pts, fill=col, width=w)
    return pts


def num(d, i, c, text="-128"):
    p = cellxy(i, (c[0] + 30, c[1] - 30))
    d.text(p, text, fill=YEL, font=FONT)


def save(img, data, name):
    path = os.path.join(OUT, f"{name}-keys-guide.png")
    img.save(path)
    json.dump(data, open(path[:-4] + ".json", "w"), indent=1)
    print("frame", path)


def keys_q():
    img, d, data = sheet("q")
    T = TOP[0]
    hovers = [(CASTER[0] + f, CASTER[1] - 70 + abs(f) * 0.2) for f in (-34, 0, 34)]
    for i in range(4):
        box(d, i, CASTER, CYAN)
        box(d, i, T, ORANGE)
    for h in hovers:  # 1: three shards form above the caster, pointing at the target
        ang = math.atan2(T[1] - h[1], T[0] - h[0])
        shard(d, 0, h, ang, 62, 14, WHITE)
        line(d, 1, h, T, ORANGE, 1, dash=True)
    # 2: the first shard on its way (40% of its line), the second leaving, trail behind
    for k, f in ((0, 0.55), (1, 0.18)):
        h = hovers[k]
        p = (h[0] + (T[0] - h[0]) * f, h[1] + (T[1] - h[1]) * f)
        ang = math.atan2(T[1] - h[1], T[0] - h[0])
        shard(d, 1, p, ang, 62, 14, WHITE)
        line(d, 1, (p[0] - math.cos(ang) * 120, p[1] - math.sin(ang) * 120), p, WHITE, 1)
    shard(d, 1, hovers[2], math.atan2(T[1] - hovers[2][1], T[0] - hovers[2][0]), 62, 14, WHITE)
    # 3: impact ON the target card: eight splinters on 45-degree spokes, the number
    for k in range(8):
        a = k * math.pi / 4
        line(d, 2, T, (T[0] + 70 * math.cos(a), T[1] + 70 * math.sin(a)), WHITE, 1)
    num(d, 2, T)
    # 4: afterglow: a few glints settling on the target
    for g in ((-30, -20), (25, 10), (5, 35)):
        p = cellxy(3, (T[0] + g[0], T[1] + g[1]))
        d.line([(p[0] - 6, p[1]), (p[0] + 6, p[1])], fill=WHITE, width=1)
        d.line([(p[0], p[1] - 6), (p[0], p[1] + 6)], fill=WHITE, width=1)
    data["phases"] = {"hover_offsets_cocos": [[h[0] - CASTER[0], CASTER[1] - h[1]] for h in hovers], "shard_px": [62, 28],
                      "timing_s": {"charge": 0.55, "stagger": 0.18, "travel": 0.3, "impact": 0.45, "afterglow": 0.3}}
    data["check"]["paths"] = [[r2(cellxy(1, h)), r2(cellxy(1, T))] for h in hovers]
    save(img, data, "q")


def keys_p():
    img, d, data = sheet("p")
    T = TOP[0]
    at = (T[0] + 40, T[1] - 70)  # the prism hangs above the top-right corner of the hit card
    for i in range(4):
        box(d, i, T, ORANGE)
    shard(d, 0, at, -math.pi / 2, 52, 16, WHITE)  # 1: a small prism forms upright (sprite rotated 90 degrees)
    shard(d, 1, at, -math.pi / 2, 62, 20, WHITE)  # 2: full prism, cracks light up (tension)
    for k in range(6):  # 3: it shatters: six fragments on 60-degree spokes, flattened 0.55 (board perspective)
        a = k * math.pi / 3
        e = (at[0] + 70 * math.cos(a), at[1] + 70 * math.sin(a) * 0.55)
        line(d, 2, at, e, ORANGE, 1, dash=True)
        shard(d, 2, e, math.atan2((e[1] - at[1]), (e[0] - at[0])), 22, 6, WHITE)
    num(d, 2, T, "-12")
    for g in ((-20, -10), (20, 15)):
        p = cellxy(3, (at[0] + g[0], at[1] + g[1] + 30))
        d.line([(p[0] - 5, p[1]), (p[0] + 5, p[1])], fill=WHITE, width=1)
        d.line([(p[0], p[1] - 5), (p[0], p[1] + 5)], fill=WHITE, width=1)
    data["phases"] = {"prism_offset_cocos": [40, 70], "prism_px": [62, 40], "spokes_deg": [0, 60, 120, 180, 240, 300], "spoke_r": 70, "flatten": 0.55,
                      "timing_s": {"form": 0.42, "tension": 0.14, "shatter": 0.5, "afterglow": 0.25}}
    save(img, data, "p")


def keys_e():
    img, d, data = sheet("e")
    ENEMY, ALLY = TOP[0], BOT[2]  # an enemy skill aimed at one of Lirien's champions (here Solenne)
    pane_c = (ALLY[0], ALLY[1] - 82)  # the pane stands just above the protected card, facing the enemy
    to_enemy = math.atan2(ENEMY[1] - pane_c[1], ENEMY[0] - pane_c[0])
    for i in range(4):
        box(d, i, ALLY, CYAN)
        box(d, i, ENEMY, ORANGE)
        box(d, i, CASTER, (120, 200, 255), 1)
    # the pane sprite: a hexagonal plate, long axis across the incoming line (perpendicular to it), seen flattened
    def pane(i, scale=1.0):
        ang = to_enemy + math.pi / 2
        hx, hy = 70 * scale, 22 * scale
        ca, sa = math.cos(ang), math.sin(ang)
        Tf = lambda u, v: cellxy(i, (pane_c[0] + ca * u - sa * v, pane_c[1] + sa * u + ca * v))
        pts = [Tf(hx, 0), Tf(hx * 0.55, -hy), Tf(-hx * 0.55, -hy), Tf(-hx, 0), Tf(-hx * 0.55, hy), Tf(hx * 0.55, hy), Tf(hx, 0)]
        d.line(pts, fill=WHITE, width=2)
    pane(0, 0.6)  # 1: the pane forms in front of the ally (E, Quick)
    pane(1)
    line(d, 1, ENEMY, pane_c, VIOLET, 3)  # 2: the enemy's violet beam arrives and is caught
    pane(2)
    # 3: reflect: ivory beam back along the same straight line to the enemy caster, impact ON the enemy card
    off = 10
    nx, ny = -math.sin(to_enemy) * off, math.cos(to_enemy) * off
    line(d, 2, (ENEMY[0] + nx, ENEMY[1] + ny), (pane_c[0] + nx, pane_c[1] + ny), VIOLET, 1, dash=True)
    line(d, 2, (pane_c[0] - nx, pane_c[1] - ny), (ENEMY[0] - nx, ENEMY[1] - ny), WHITE, 3)
    num(d, 2, ENEMY, "-60%")
    pane(3, 0.8)
    data["phases"] = {"enemy": ENEMY, "ally": ALLY, "pane_offset_cocos": [0, 82], "pane_px": [140, 44], "beam_offset_px": off,
                      "timing_s": {"form": 0.5, "hold": 0.45, "beam_in": 0.25, "flare": 0.12, "beam_out": 0.28, "afterglow": 0.35}}
    data["check"]["beam"] = [r2(cellxy(2, ENEMY)), r2(cellxy(2, pane_c))]
    save(img, data, "e")


def keys_r():
    img, d, data = sheet("r")
    for i in range(4):
        box(d, i, CASTER, CYAN)
        for t in TOP[:4]:
            box(d, i, t, ORANGE)
    # 1 charge: light gathers on the caster; great shards begin forming high above each enemy (cut by the top edge)
    for t in TOP[:4]:
        top = (t[0], t[1] - 150)
        shard(d, 0, top, math.pi / 2, 70, 22, WHITE, 1)
        shard(d, 1, (t[0], t[1] - 95), math.pi / 2, 96, 30, WHITE)  # 2: falling STRAIGHT DOWN
        line(d, 1, (t[0], 0), t, ORANGE, 1, dash=True)
        for k in range(8):  # 3: every card hit at once
            a = k * math.pi / 4
            line(d, 2, t, (t[0] + 60 * math.cos(a), t[1] + 60 * math.sin(a)), WHITE, 1)
        num(d, 2, t)
    data["phases"] = {"fall_from_cocos_dy": 330, "shard_px": [96, 60], "stagger_s": 0.12,
                      "timing_s": {"gather": 1.0, "form": 0.6, "fall": 0.32, "impact": 0.5, "afterglow": 0.4}}
    save(img, data, "r")


os.makedirs(OUT, exist_ok=True)
keys_q()
keys_p()
keys_e()
keys_r()
