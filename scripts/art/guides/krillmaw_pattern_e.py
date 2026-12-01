"""Pattern pass 0 for Krillmaw's E icon (owner workflow, docs/ART.md 0a). Takes Codex's free sketch, crops it square round its
content (bigger subject, 60 px margin) and lays the exact pattern: the gun's straight axis continued as ONE jet from the muzzle to
the split point, then FIVE identical straight streams (same length, same taper, same rounded tip) at exactly equal angles
fanned symmetrically about that axis. The old streams are cleared first.
Numbers measured on e-sketch.png (1024 scale): barrel axis through (330, 610) and the muzzle (495, 520); split at (575, 462).
Writes <out>.png + <out>.json. Usage: python scripts/art/guides/krillmaw_pattern_e.py <sketch.png> <out_stem> [step_deg=17.5]"""
import json
import math
import sys

from PIL import Image, ImageDraw

src, stem = sys.argv[1], sys.argv[2]
STEP = float(sys.argv[3]) if len(sys.argv) > 3 else 17.5
W = 1024
BOX = (84, 62, 950, 928)  # square round the content, 60 px margin after scaling
S = W / (BOX[2] - BOX[0])
T = lambda p: ((p[0] - BOX[0]) * S, (p[1] - BOX[1]) * S)  # noqa: E731
img = Image.open(src).convert("RGB").resize((W, W)).crop(BOX).resize((W, W), Image.LANCZOS)
d = ImageDraw.Draw(img)
PAPER = img.getpixel((20, W - 20))
back, muzzle, split = T((330, 610)), T((495, 520)), T((575, 462))
axis = math.atan2(muzzle[1] - back[1], muzzle[0] - back[0])
# move the split point exactly onto the axis (the jet is one straight path from the muzzle)
dm = math.hypot(split[0] - muzzle[0], split[1] - muzzle[1])
split = (muzzle[0] + dm * math.cos(axis), muzzle[1] + dm * math.sin(axis))
LEN, W0, W1, TIP = 300 * S, 10 * S, 30 * S, 19 * S
# clear the old streams: a wedge from the split point
wedge = [split] + [(split[0] + (LEN + 80) * math.cos(axis + math.radians(a)), split[1] + (LEN + 80) * math.sin(axis + math.radians(a))) for a in range(-60, 61, 5)]
d.polygon(wedge, fill=PAPER)
d.ellipse([W - 330, 120, W - 220, 330], fill=PAPER)  # stray droplets of the old fan
CYAN = (40, 190, 235)
d.line([muzzle, split], fill=CYAN, width=int(W0 * 1.6))
data = {"crop_box": BOX, "scale": S, "axis_deg": math.degrees(axis), "muzzle": muzzle, "split": split, "step_deg": STEP, "streams": []}
for k in range(-2, 3):
    a = axis + math.radians(k * STEP)
    ca, sa = math.cos(a), math.sin(a)
    nx, ny = -sa, ca
    end = (split[0] + LEN * ca, split[1] + LEN * sa)
    poly = [(split[0] + nx * W0 / 2, split[1] + ny * W0 / 2), (end[0] + nx * W1 / 2, end[1] + ny * W1 / 2),
            (end[0] - nx * W1 / 2, end[1] - ny * W1 / 2), (split[0] - nx * W0 / 2, split[1] - ny * W0 / 2)]
    d.polygon(poly, outline=CYAN, width=3)
    tip = (end[0] + ca * TIP * 0.3, end[1] + sa * TIP * 0.3)
    d.ellipse([tip[0] - TIP, tip[1] - TIP, tip[0] + TIP, tip[1] + TIP], outline=CYAN, width=3)
    d.line([split, end], fill=(150, 225, 245), width=1)
    data["streams"].append({"angle_deg": math.degrees(a), "outline": [list(p) for p in poly], "tip": list(tip), "tip_r": TIP})
img.save(stem + ".png")
json.dump(data, open(stem + ".json", "w"), indent=1)
print("pattern pass 0:", stem + ".png", "axis", round(math.degrees(axis), 1))
