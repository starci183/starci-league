"""Aurelle's common-sheet frames (docs/ART.md 1b + 2): computed, not decoration.
weapon-guide: the ONE staff model (aurelle_geo.py) seen front, edge, three-quarter (45 deg roll, orthographic) and strongly
foreshortened (perspective, head toward the camera); all four share one straight axis, the 16 rays at equal angles.
face-guide: six heads, one scale; shared crown / eye / nose / mouth / chin lines per row, a centre line per head.
outfit-guide: front and back, 7.5 heads tall, crown and sole lines shared, a line at every head unit.
Usage: python scripts/art/guides/aurelle_common.py <out_dir>  (writes <x>-guide.png + <x>-guide.json)"""
import math
import os
import sys

from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(__file__))
from aurelle_geo import (ACC, AXIS, FAINT, FONT, GREEN, GUIDE, INK, PAPER, SMALL, TOTAL, Cam, dashed, draw_staff, light_arrow,
                         place, save_json)

OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)
W, H = 1536, 1024

# ---------------- weapon ----------------
img = Image.new("RGB", (W, H), PAPER)
d = ImageDraw.Draw(img)
data = {"canvas": [W, H], "staff_cm": TOTAL, "views": {}}
S = 4.9  # px per cm in the three upright views
BASE = 975
for key, cx, roll, side in (("front", 210, 0.0, (0, -1, 0)), ("edge", 560, 0.0, (1, 0, 0)), ("three_quarter", 900, math.radians(45), (0, -1, 0))):
    cam = Cam(eye=(side[0] * -5000, side[1] * 5000, TOTAL / 2), look=(0, 0, TOTAL / 2), ortho=True, scale=S,
              c=(cx, BASE - S * TOTAL / 2))
    if key == "edge":
        cam = Cam(eye=(5000, 0, TOTAL / 2), look=(0, 0, TOTAL / 2), ortho=True, scale=S, c=(cx, BASE - S * TOTAL / 2))
    draw_staff(d, cam, lambda q, r=roll: place(q, (0, 0, 0), roll=r), data["views"], key, axis_ext=6)
    d.text((cx - 40, BASE + 18), key.replace("_", " "), fill=GUIDE, font=FONT)
# foreshortened: the staff pitched 62 degrees toward a perspective camera, head nearest
PITCH = math.radians(62)
cam4 = Cam(eye=(160, -330, 20), look=(0, -70, 40), f=900, c=(1270, 560))
rec = draw_staff(d, cam4, lambda q: place(q, (0, 0, 0), pitch=PITCH), data["views"], "foreshortened", axis_ext=6)
data["views"]["foreshortened"]["camera"] = {"eye": [160, -330, 20], "look": [0, -70, 40], "f": 900, "pitch_deg": 62}
d.text((1210, BASE + 18), "foreshortened", fill=GUIDE, font=FONT)
L4 = math.dist(*rec["axis"])
d.text((1150, 40), f"projected length {L4 / (S * (TOTAL + 12)):.0%} of upright", fill=GUIDE, font=SMALL)
for y in (BASE, BASE - S * TOTAL):
    dashed(d, (60, y), (1050, y), FAINT, 1)
light_arrow(d)
img.save(os.path.join(OUT, "weapon-guide.png"))
save_json(os.path.join(OUT, "weapon-guide.json"), data)

# ---------------- face ----------------
img = Image.new("RGB", (W, H), PAPER)
d = ImageDraw.Draw(img)
HW, HH = 190, 250  # skull width, crown-to-chin
cols = (290, 768, 1246)
rows = (60, 560)
face = {"canvas": [W, H], "head_w": HW, "head_h": HH, "rows": []}
for ri, top in enumerate(rows):
    lines = {"crown": top + 40, "brow": top + 40 + HH * 0.42, "eye": top + 40 + HH * 0.5, "nose": top + 40 + HH * 0.7,
             "mouth": top + 40 + HH * 0.82, "chin": top + 40 + HH}
    for name, y in lines.items():
        d.line([(60, y), (W - 60, y)], fill=FAINT if name not in ("eye", "chin", "crown") else GUIDE, width=1)
        d.text((8, y - 8), name, fill=GUIDE, font=SMALL)
    heads = []
    for ci, cx in enumerate(cols):
        view = ("front", "three_quarter", "profile")[ci] if ri == 0 else ("smile", "focused", "surprise")[ci]
        yaw = (0, 45, 90)[ci] if ri == 0 else 0
        # cranium ellipse turned by yaw: its centre line sits at sin(yaw) of the half-width toward the face side
        off = -HW / 2 * math.sin(math.radians(yaw))
        cy = lines["crown"] + HW / 2 * 1.05
        wid = HW / 2 * (1 + 0.12 * math.sin(math.radians(yaw)))
        d.ellipse([cx - wid, lines["crown"], cx + wid, lines["crown"] + HW * 1.05], outline=GUIDE, width=2)
        cl = cx + off * 0.9
        d.line([(cl, lines["crown"]), (cl, lines["chin"])], fill=AXIS, width=1)
        # jaw: from the cranium sides at eye level down to the chin point on the centre line
        jl = (cx - wid * (1 - 0.6 * math.sin(math.radians(yaw))), lines["eye"])
        jr = (cx + wid, lines["eye"]) if yaw < 80 else (cx + wid * 0.9, lines["eye"])
        chin = (cl - 0.25 * HW * math.sin(math.radians(yaw)), lines["chin"])
        if yaw == 0:
            d.line([jl, ((jl[0] + chin[0]) / 2 - 6, lines["mouth"]), chin], fill=INK, width=2)
            d.line([jr, ((jr[0] + chin[0]) / 2 + 6, lines["mouth"]), chin], fill=INK, width=2)
        else:  # turned heads: only the chin point and the face side are computed; the painter builds the jaw on them
            d.ellipse([chin[0] - 5, chin[1] - 5, chin[0] + 5, chin[1] + 5], outline=INK, width=2)
            d.line([(cl, lines["brow"]), (cl, lines["chin"])], fill=AXIS, width=2)
        d.text((cx - 30, lines["chin"] + 120), view.replace("_", " "), fill=GUIDE, font=FONT)
        heads.append({"view": view, "yaw_deg": yaw, "centre_x": cx, "face_centre_line_x": cl, "chin": chin})
    face["rows"].append({"lines": lines, "heads": heads})
light_arrow(d)
img.save(os.path.join(OUT, "face-guide.png"))
save_json(os.path.join(OUT, "face-guide.json"), face)

# ---------------- outfit ----------------
img = Image.new("RGB", (W, H), PAPER)
d = ImageDraw.Draw(img)
CROWN, SOLE = 60, 975
U = (SOLE - CROWN) / 7.5
marks = ["crown", "chin", "chest", "waist", "crotch", "mid-thigh", "knee", "shin", "sole"]
out = {"canvas": [W, H], "head_unit_px": U, "lines": {}, "figures": []}
for i, name in enumerate(marks):
    y = CROWN + U * i if name != "sole" else SOLE
    d.line([(60, y), (W - 60, y)], fill=GUIDE if name in ("crown", "sole") else FAINT, width=1)
    d.text((8, y - 8), name, fill=GUIDE, font=SMALL)
    out["lines"][name] = y
for cx, view in ((520, "front"), (1016, "back")):
    d.line([(cx, CROWN), (cx, SOLE)], fill=AXIS, width=1)
    d.ellipse([cx - U * 0.42, CROWN, cx + U * 0.42, CROWN + U], outline=INK, width=2)
    sh = U * 0.95  # half shoulder width
    hip = U * 0.85
    y_sh = CROWN + U * 1.45
    d.line([(cx - sh, y_sh), (cx + sh, y_sh)], fill=INK, width=2)
    d.line([(cx - hip, CROWN + U * 3.9), (cx + hip, CROWN + U * 3.9)], fill=INK, width=2)
    # legs: hip sockets to ankles, slightly apart, feet parallel
    for s in (-1, 1):
        d.line([(cx + s * hip * 0.55, CROWN + U * 4.0), (cx + s * U * 0.38, CROWN + U * 6.0), (cx + s * U * 0.32, SOLE - 25)], fill=INK, width=2)
        d.line([(cx + s * sh, y_sh), (cx + s * (sh + 18), CROWN + U * 3.0), (cx + s * (sh + 30), CROWN + U * 3.95)], fill=INK, width=2)
    d.text((cx - 20, SOLE + 14), view, fill=GUIDE, font=FONT)
    out["figures"].append({"view": view, "centre_x": cx, "shoulder_y": y_sh, "shoulder_half": sh})
light_arrow(d)
img.save(os.path.join(OUT, "outfit-guide.png"))
save_json(os.path.join(OUT, "outfit-guide.json"), out)
print("ok", OUT)
