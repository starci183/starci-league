"""Exact echo arcs for Brannoch's Q (owner: the icon keeps the original's density of effects, and repeated parts are regular):
thinner wind arcs that follow the SAME swing ellipse (circles at other heights around the same axis = the same ellipse shifted
vertically), each starting at the edge's side and running back round the front over a shorter sweep. Drawn in green on the
previous pass as the pattern for the light pass. Writes <out>/q-echo.png and q-echo.json.
Usage: python scripts/art/guides/brannoch_q_echo.py <q-pattern.json> <prev_pass.png> <out_dir>"""
import json
import math
import os
import sys

from PIL import Image, ImageDraw

g = json.load(open(sys.argv[1]))
e = g["ellipse"]
cx, cy, rx, ry, rot = e["cx"], e["cy"], e["rx"], e["ry"], math.radians(e["rot_deg"])
t0 = g["t_edge"]


def ell(t, dy=0.0, s=1.0):
    px, py = rx * s * math.cos(t), ry * s * math.sin(t)
    return (cx + px * math.cos(rot) - py * math.sin(rot), cy + px * math.sin(rot) + py * math.cos(rot) + dy)


front = 1 if ell(t0 + 0.3)[1] > ell(t0 - 0.3)[1] else -1
# (vertical offset px, radius scale, start lag deg, sweep deg): equal steps up and down
ECHOES = [(-85, 1.0, 20, 150), (85, 1.0, 20, 150), (-160, 0.96, 40, 110), (160, 0.96, 40, 110)]
im = Image.open(sys.argv[2]).convert("RGB").resize((1024, 1024))
d = ImageDraw.Draw(im)
rec = []
for dy, s, lag, sweep in ECHOES:
    pts = [ell(t0 + front * math.radians(lag + sweep * i / 60), dy, s) for i in range(61)]
    pts = [p for p in pts if 0 <= p[0] < 1024 and 0 <= p[1] < 1024]
    d.line(pts, fill=(40, 220, 110), width=3)
    rec.append({"dy": dy, "scale": s, "pts": pts[::3]})
os.makedirs(sys.argv[3], exist_ok=True)
im.save(os.path.join(sys.argv[3], "q-echo.png"))
json.dump({"canvas": [1024, 1024], "echoes": rec}, open(os.path.join(sys.argv[3], "q-echo.json"), "w"), indent=1)
print("echoes", len(rec))
