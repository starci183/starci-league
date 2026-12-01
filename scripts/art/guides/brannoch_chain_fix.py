"""Code correction of the symmetric part inside Codex's free E composition (owner, 2026-11-30): the chain links must be
identical units at an EQUAL 3D pitch on one straight line, so on screen they follow the projective law of a line toward its
vanishing point. From the measured VP and the measured first link (centre and length w0 on screen), with the real pitch of an
interlocked chain (pitch = 0.75 x link length in 3D), the screen position of link t is s(t) = L * t / (t + c) along the line
(s = distance from link 0 toward the VP, L = distance link 0 -> VP), c = L / (0.75 w0), and the link's length scales with
ds/dt = (c / (t + c))^2. Writes <out>/e-pattern.png (the exact links in green on the sketch) and e-pattern.json.
Usage: python scripts/art/guides/brannoch_chain_fix.py <icon.png> <out_dir> vx vy ax ay w0"""
import json
import math
import os
import sys

from PIL import Image, ImageDraw

src, out = sys.argv[1], sys.argv[2]
vx, vy, ax, ay, w0 = map(float, sys.argv[3:8])
im = Image.open(src).convert("RGB").resize((1024, 1024))
L = math.hypot(vx - ax, vy - ay)
c = L / (0.75 * w0)
ux, uy = (vx - ax) / L, (vy - ay) / L
links = []
t = 0
while True:
    s = L * t / (t + c)
    size = w0 * (c / (t + c)) ** 2
    if size < 6:
        break
    links.append({"t": t, "centre": (ax + ux * s, ay + uy * s), "length_px": size, "flat": t % 2 == 0})
    t += 1
ang = math.atan2(uy, ux)
ov = im.copy()  # the exact pattern drawn in green on Codex's sketch (the pass loop input)
d = ImageDraw.Draw(ov)
frame = []
for lk in links:
    x, y = lk["centre"]
    a, b = lk["length_px"] / 2, lk["length_px"] / 2 * (0.62 if lk["flat"] else 0.16)
    pts = []
    for k in range(48):
        th = 2 * math.pi * k / 48
        px, py = a * math.cos(th), b * math.sin(th)
        pts.append((x + px * math.cos(ang) - py * math.sin(ang), y + px * math.sin(ang) + py * math.cos(ang)))
    d.line(pts + [pts[0]], fill=(40, 220, 110), width=3)
    # the hole of the link (wire thickness = 1/5 of the link length)
    ia, ib = a - lk["length_px"] * 0.2, max(0.0, b - lk["length_px"] * 0.2)
    if ib > 1:
        hole = []
        for k in range(48):
            th = 2 * math.pi * k / 48
            px, py = ia * math.cos(th), ib * math.sin(th)
            hole.append((x + px * math.cos(ang) - py * math.sin(ang), y + px * math.sin(ang) + py * math.cos(ang)))
        d.line(hole + [hole[0]], fill=(40, 220, 110), width=2)
    frame.append(pts[::3])
d.line([(ax, ay), (vx, vy)], fill=(30, 120, 200), width=1)
d.ellipse([vx - 5, vy - 5, vx + 5, vy + 5], outline=(30, 120, 200), width=2)
os.makedirs(out, exist_ok=True)
ov.save(os.path.join(out, "e-pattern.png"))
json.dump({"canvas": [1024, 1024], "vp": [vx, vy], "c": c, "links": links, "link_outlines": frame}, open(os.path.join(out, "e-pattern.json"), "w"), indent=1)
print("c", round(c, 3), "links", len(links), [(round(l["centre"][0]), round(l["centre"][1]), round(l["length_px"])) for l in links])
