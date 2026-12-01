"""Pattern for Brannoch's R Last Fell, drawn exactly on top of Codex's free composition (owner workflow, docs/ART.md 0a).
1 The fall path: the crown turns about the HINGE (the cut on the stump), so its trace is an arc of ONE circle centred on the
  hinge (the fall plane faces the viewer), from straight up to the crown's present direction, drawn as a crescent that tapers
  toward its start. 2 The chip fan: N identical chips (one rectangle unit) at EQUAL angles springing from the cut, each the
  same distance out. Writes <out>/r-pattern.png and r-pattern.json.
Usage: python scripts/art/guides/brannoch_r_pattern.py <sketch.png> <out_dir>"""
import json
import math
import os
import sys

from PIL import Image, ImageDraw

src, out = sys.argv[1], sys.argv[2]
HINGE = (300.0, 790.0)  # measured on r-v3-sketch.png: the cut between stump and trunk
CROWN = (905.0, 455.0)  # the far edge of the crown along the fall
R = math.hypot(CROWN[0] - HINGE[0], CROWN[1] - HINGE[1])
a_now = math.atan2(-(CROWN[1] - HINGE[1]), CROWN[0] - HINGE[0])  # y-up angle of the crown now
a_start = math.radians(90)  # straight up
CUT = (262.0, 752.0)  # the mouth of the cut where chips leave
FAN = [math.radians(a) for a in (112.5, 137.5, 162.5)]  # equal 25-degree steps
CHIP_L, CHIP_W, CHIP_R0 = 56.0, 18.0, 120.0

P = lambda a, r, c=HINGE: (c[0] + r * math.cos(a), c[1] - r * math.sin(a))
im = Image.open(src).convert("RGB").resize((1024, 1024))
d = ImageDraw.Draw(im)
G = (40, 200, 100)
outer, inner = [], []
n = 90
for i in range(n + 1):
    u = i / n  # 0 at the start (vertical), 1 at the crown now
    a = a_start + (a_now - a_start) * u
    w = 30 * u ** 0.8
    outer.append(P(a, R + w * 0.5))
    inner.append(P(a, R - w * 0.5))
d.line(outer, fill=G, width=3)
d.line(inner, fill=G, width=3)
chips = []
for a in FAN:
    c = P(a, CHIP_R0 + CHIP_L / 2, CUT)
    ux, uy = math.cos(a), -math.sin(a)
    vx, vy = -uy, ux
    corners = [(c[0] + ux * sl * CHIP_L / 2 + vx * sw * CHIP_W / 2, c[1] + uy * sl * CHIP_L / 2 + vy * sw * CHIP_W / 2) for sl, sw in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    d.polygon(corners, outline=G, width=3)
    chips.append(corners)
d.ellipse([HINGE[0] - 6, HINGE[1] - 6, HINGE[0] + 6, HINGE[1] + 6], outline=(220, 60, 40), width=2)
os.makedirs(out, exist_ok=True)
im.save(os.path.join(out, "r-pattern.png"))
json.dump({"canvas": [1024, 1024], "hinge": HINGE, "radius": R, "arc_outer": outer[::3], "arc_inner": inner[::3], "chips": chips,
           "fan_deg": [math.degrees(a) for a in FAN]}, open(os.path.join(out, "r-pattern.json"), "w"), indent=1)
print(f"arc radius {R:.0f}px from {math.degrees(a_start):.0f} to {math.degrees(a_now):.1f} deg; fan {[round(math.degrees(a), 1) for a in FAN]}")
