"""Mirri E Mirror Feast: exact frame. The common hand mirror (mirror-guide.json units) turned toward the upper-right
target: glass and rim are perspective ellipses whose minor axis lies along the beam; ONE straight beam leaves the glass
centre along that axis; the handle continues the mirror's long axis (perpendicular to the beam) to the lower-right;
a curved return path for a few life motes from the target back into the glass. Writes e-guide.png/json, e-pattern.png."""
import json, math, sys
from PIL import Image, ImageDraw

OUT = sys.argv[1]
W = 1024; U = 255.0
C = (400.0, 590.0)
th = math.radians(40)                     # beam rises 40 deg to the upper-right
d = (math.cos(th), -math.sin(th))         # beam direction (image coords, y down)
m = (math.sin(th), math.cos(th))          # mirror long axis (handle side), perpendicular to d
fore = math.cos(math.radians(50))         # glass turned 50 deg toward the target -> short axis foreshortened

def P(s_m, s_d, c=C):
    return (c[0] + s_m * m[0] + s_d * d[0], c[1] + s_m * m[1] + s_d * d[1])

def ell(a_m, a_d, n=96, c=C):
    return [P(a_m * math.cos(2 * math.pi * i / n), a_d * math.sin(2 * math.pi * i / n), c) for i in range(n + 1)]

glass = ell(0.72 * U, 0.46 * U * fore); rim = ell(0.83 * U, 0.57 * U * fore)
crest = P(-0.92 * U, 0); knob = P(1.78 * U, 0); neck = P(0.83 * U, 0)
collars = [P(t * U, 0) for t in (0.86, 1.25, 1.72)]
beam_end = P(0, 600)
# life motes: quadratic bezier from near the target, bowing below the beam, back into the glass edge
p0 = P(-10, 540); p1 = P(260, 330); p2 = P(60, 70)
def bez(t):
    return tuple((1 - t) ** 2 * a + 2 * (1 - t) * t * b + t * t * c for a, b, c in zip(p0, p1, p2))
motes = [bez(t) for t in (0.08, 0.25, 0.42, 0.58, 0.74, 0.9)]
geo = {"canvas": [W, W], "glass_centre": C, "px_per_unit": U, "beam_deg": 40, "glass_turn_deg": 50,
       "glass_semi_long_short": [0.72 * U, 0.46 * U * fore], "rim_semi_long_short": [0.83 * U, 0.57 * U * fore],
       "crest": crest, "neck": neck, "collars": collars, "knob": knob, "beam": [C, beam_end],
       "mote_path_bezier": [p0, p1, p2], "motes": motes,
       "note": "beam = glass normal projected (minor axis); handle = long axis; one straight line each"}
json.dump(geo, open(f"{OUT}/e-guide.json", "w"), indent=1)
for name, bg, col, acc in [("e-guide", (243, 239, 231), (120, 60, 200), (230, 150, 40)),
                           ("e-pattern", (36, 18, 58), (235, 225, 250), (200, 150, 255))]:
    im = Image.new("RGB", (W, W), bg); dr = ImageDraw.Draw(im)
    dr.line(rim, fill=col, width=3); dr.line(glass, fill=col, width=3)
    hw = 0.042 * U
    for s in (-hw, hw):
        dr.line([P(0.83 * U, s), P(1.78 * U, s)], fill=col, width=3)
    for c in collars:
        dr.line(ell(0.085 * U * 0.25, 0.085 * U, 32, c), fill=col, width=3)
    dr.line(ell(0.06 * U, 0.06 * U, 32, knob), fill=col, width=3)
    dr.line(ell(0.06 * U, 0.08 * U, 32, crest), fill=col, width=3)
    for s in (-14, 14):
        dr.line([P(s, 0), P(s * 0.6, 600)], fill=acc, width=2)   # beam edges, slight taper
    dr.line([bez(i / 40) for i in range(41)], fill=(230, 90, 160), width=1)
    for i, (x, y) in enumerate(motes):
        r = 9 - i
        dr.ellipse([x - r, y - r, x + r, y + r], outline=(240, 100, 170), width=2)
    if name == "e-guide":
        dr.line([C, beam_end], fill=(40, 40, 40), width=1); dr.line([crest, knob], fill=(40, 40, 40), width=1)
        dr.line([(30, 30), (90, 90)], fill=(40, 40, 40), width=2); dr.text((30, 14), "light", fill=(40, 40, 40))
    im.save(f"{OUT}/{name}.png")
print({k: geo[k] for k in ("crest", "knob", "beam")})
