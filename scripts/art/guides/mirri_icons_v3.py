"""Mirri's icon patterns v3 (owner 2026-11-30: no new idea was approved for Mirri, so the ORIGINAL icons in art/mirri/final/
are the compositions; Claude only makes their symmetric/repeated parts exact). Measured on the originals (1024 px):
p (passive-mirror.png): the hand mirror on its diagonal: glass a TRUE ellipse (semi-axes 308 x 185, major axis at 50 deg),
  the silver rim band 34 px outside it, ONE straight axis crest -> glass centre -> handle -> knob, and 7 IDENTICAL kite
  shards flying radially out of the vortex at the original's shard positions.
q (q-hex-palm.png): the magic ring around the palm, a TRUE ellipse (440 x 380) centred where the original's ring is.
e (e-mirror-feast.png): the three streams leaving the open hand toward the upper-right: 3 IDENTICAL straight parallel
  streaks at equal spacing (they replace the forbidden claw slashes).
r (r-copycat.png): no symmetric part: the original composition only.
Writes icons-v2/<slot>-pattern.png (the exact parts over the original, for Codex) and <slot>-pattern.json (every point).
Usage: python scripts/art/guides/mirri_icons_v3.py"""
import json
import math
import os

from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
I = os.path.join(ROOT, "art/style-test/heroes/mirri/icons-v2")
F = os.path.join(ROOT, "art/mirri/final")
LINE, FAINT = (255, 240, 120), (255, 200, 60)


def ellipse(c, a, b, ang_deg, n=180):
    t = math.radians(ang_deg)
    return [(c[0] + a * math.cos(s) * math.cos(t) - b * math.sin(s) * math.sin(t),
             c[1] + a * math.cos(s) * math.sin(t) + b * math.sin(s) * math.cos(t))
            for s in (2 * math.pi * i / n for i in range(n + 1))]


def kite(c, length, width, ang):
    ux, uy = math.cos(ang), math.sin(ang)
    vx, vy = -uy, ux
    tip = (c[0] + ux * length * 0.55, c[1] + uy * length * 0.55)
    tail = (c[0] - ux * length * 0.45, c[1] - uy * length * 0.45)
    sh = (c[0] + ux * length * 0.1, c[1] + uy * length * 0.1)
    return [tip, (sh[0] + vx * width / 2, sh[1] + vy * width / 2), tail, (sh[0] - vx * width / 2, sh[1] - vy * width / 2), tip]


def out(slot, src, draw):
    im = Image.open(os.path.join(F, src)).convert("RGB")
    im = Image.blend(im, Image.new("RGB", im.size, (0, 0, 0)), 0.45)  # the original, dimmed, under the exact parts
    d = ImageDraw.Draw(im)
    data = draw(d)
    data["original"] = f"art/mirri/final/{src}"
    im.save(os.path.join(I, f"{slot}-pattern.png"))
    json.dump(data, open(os.path.join(I, f"{slot}-pattern.json"), "w"), indent=1)


def p(d):
    c, ang = (472, 402), 50.0
    u = (math.cos(math.radians(ang)), math.sin(math.radians(ang)))
    glass = ellipse(c, 308, 185, ang)
    rim = ellipse(c, 342, 219, ang)
    crest = (c[0] - u[0] * 380, c[1] - u[1] * 380)
    neck = (c[0] + u[0] * 342, c[1] + u[1] * 342)
    knob = (c[0] + u[0] * 700, c[1] + u[1] * 700)
    d.line(rim, fill=LINE, width=3)
    d.line(glass, fill=LINE, width=2)
    d.line([crest, knob], fill=FAINT, width=2)
    for q in (crest, c, neck, knob):
        d.ellipse([q[0] - 6, q[1] - 6, q[0] + 6, q[1] + 6], outline=LINE, width=2)
    shards = []
    for s in ((900, 140), (780, 255), (770, 470), (860, 620), (100, 350), (145, 650), (275, 710)):
        a = math.atan2(s[1] - c[1], s[0] - c[0])
        k = kite(s, 110, 42, a)
        d.line(k, fill=LINE, width=2)
        shards.append({"centre": s, "angle_deg": math.degrees(a), "outline": k})
    return {"canvas": [1024, 1024], "glass": glass[::3], "rim": rim[::3], "axis": [crest, c, neck, knob], "shards": shards,
            "glass_centre": c, "major_deg": ang, "glass_ab": [308, 185], "rim_ab": [342, 219]}


def q(d):
    ring = ellipse((512, 430), 440, 380, 0)
    d.line(ring, fill=LINE, width=3)
    return {"canvas": [1024, 1024], "ring": ring[::3], "centre": (512, 430), "ab": [440, 380]}


def e(d):
    ang = math.radians(-50)
    u = (math.cos(ang), math.sin(ang))
    v = (-u[1], u[0])
    streaks = []
    for k in (-1, 0, 1):
        a = (580 + v[0] * k * 95, 520 + v[1] * k * 95)
        b = (a[0] + u[0] * 460, a[1] + u[1] * 460)
        d.line([a, b], fill=LINE, width=3)
        streaks.append([a, b])
    return {"canvas": [1024, 1024], "streaks": streaks, "angle_deg": -50, "spacing": 95, "length": 460}


def r(d):
    return {"canvas": [1024, 1024], "note": "no symmetric part"}


for slot, src, fn in (("p", "passive-mirror.png", p), ("q", "q-hex-palm.png", q), ("e", "e-mirror-feast.png", e), ("r", "r-copycat.png", r)):
    out(slot, src, fn)
print("patterns v3 written")
