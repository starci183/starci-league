"""Mirri R Copycat: exact frame. The common hand mirror upright on the vertical axis x=512 (front view, sizes from
common/mirror-guide.json in mirror units), a foreign ORANGE spell comet on the left flying into the rim, and its mirror
image on the right (violet copy): bilateral symmetry about x=512. Outputs r-guide.png/json (construction on paper) and
r-pattern.png (exact lines on the flat icon background #24123A)."""
import json, math, sys
from PIL import Image, ImageDraw

OUT = sys.argv[1]
W = 1024; CX = 512
U = 300.0                      # px per mirror unit
GY = 92 + 0.92 * U            # glass centre y: crest top at y=92
glass_ab = (0.46 * U, 0.72 * U); rim_ab = (0.57 * U, 0.83 * U)
crest = GY - 0.92 * U; knob = GY + 1.78 * U
collars = [(GY + 0.86 * U, 0.085 * U), (GY + 1.25 * U, 0.07 * U), (GY + 1.72 * U, 0.08 * U)]
shaft_r = 0.042 * U

def ell(cx, cy, a, b, n=96):
    return [(cx + a * math.cos(2 * math.pi * i / n), cy + b * math.sin(2 * math.pi * i / n)) for i in range(n + 1)]

def mirror_x(pts):
    return [(2 * CX - x, y) for x, y in pts]

# comet on the left: head touching the rim's left side, tail up-left along one straight path
head = (CX - rim_ab[0] - 40, GY + 40)
ang = math.radians(32)                         # path rises to the upper-left at 32 deg above horizontal
L = 270; hr = 58                               # trail length, head radius
tail = (head[0] - L * math.cos(ang), head[1] - L * math.sin(ang))
# comet envelope: circle head + tapered trail (two tangent lines to a point)
nx, ny = math.sin(ang), -math.cos(ang)
env = [(head[0] + hr * nx, head[1] + hr * ny), tail, (head[0] - hr * nx, head[1] - hr * ny)]
head_circle = ell(head[0], head[1], hr, hr, 48)

geo = {
    "canvas": [W, W], "axis_x": CX, "px_per_unit": U,
    "glass": {"centre": [CX, GY], "ab": list(glass_ab)}, "rim": {"centre": [CX, GY], "ab": list(rim_ab)},
    "crest_y": crest, "knob_y": knob, "collars": [[y, r] for y, r in collars], "shaft_r": shaft_r,
    "comet_left": {"head": head, "radius": hr, "tail": tail, "path_deg": 32},
    "comet_right": {"head": [2 * CX - head[0], head[1]], "radius": hr, "tail": [2 * CX - tail[0], tail[1]]},
    "note": "right comet = exact mirror image of the left one about x=512 (built by code), recoloured violet",
}
json.dump(geo, open(f"{OUT}/r-guide.json", "w"), indent=1)

for name, bg, col, acc in [("r-guide", (243, 239, 231), (120, 60, 200), (230, 150, 40)),
                           ("r-pattern", (36, 18, 58), (235, 225, 250), (255, 200, 120))]:
    im = Image.new("RGB", (W, W), bg); d = ImageDraw.Draw(im)
    d.line([(CX, 40), (CX, 1000)], fill=acc if name == "r-guide" else (90, 70, 120), width=1)
    d.line(ell(CX, GY, *rim_ab), fill=col, width=3); d.line(ell(CX, GY, *glass_ab), fill=col, width=3)
    d.line([(CX - shaft_r, GY + rim_ab[1]), (CX - shaft_r, knob)], fill=col, width=3)
    d.line([(CX + shaft_r, GY + rim_ab[1]), (CX + shaft_r, knob)], fill=col, width=3)
    for y, r in collars:
        d.line(ell(CX, y, r, r * 0.22), fill=col, width=3)
    d.line(ell(CX, knob, 0.06 * U, 0.06 * U), fill=col, width=3)
    d.line(ell(CX, crest + 0.06 * U, 0.08 * U, 0.06 * U), fill=col, width=3)
    for pts_c, pts_e, c in [(head_circle, env, (255, 150, 40)), (mirror_x(head_circle), mirror_x(env), (190, 120, 255))]:
        d.line(pts_c, fill=c, width=3); d.line(pts_e, fill=c, width=3)
    if name == "r-guide":
        d.line([head, tail], fill=acc, width=1); d.line(mirror_x([head, tail]), fill=acc, width=1)
        d.line([(30, 30), (90, 90)], fill=(40, 40, 40), width=2); d.text((30, 14), "light", fill=(40, 40, 40))
    im.save(f"{OUT}/{name}.png")
print(json.dumps(geo)[:300])
