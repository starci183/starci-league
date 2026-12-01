"""Claude's frame for Brannoch's weapon sheet (common/weapon.png): the ONE felling axe of brannoch_lib, four views made by
rotating the same rigid object in front of the same camera: 1 broad face, 2 edge-on (bit toward the camera), 3 three-quarter
(45 degrees about the haft), 4 foreshortened (top tipped toward the camera, about half the projected length).
Writes <out>/weapon-guide.png and weapon-guide.json (camera, every projected point per view).
Usage: python scripts/art/guides/brannoch_weapon.py <out_dir>"""
import json
import math
import os
import sys

from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(__file__))
from brannoch_lib import GUIDE, HAFT, PAPER, Camera, Pose, draw_axe_frame, font, head_faces, light_arrow, rot_x, rot_y, rot_z  # noqa: E402

OUT = sys.argv[1]
W, H = 1536, 1024
PANEL = W // 4
img = Image.new("RGB", (W, H), PAPER)
d = ImageDraw.Draw(img)
data = {"canvas": [W, H], "units": "cm", "haft_cm": HAFT, "views": {}}
# one camera for every panel: 320 cm away, eye at mid-haft height, focal chosen so the 93 cm axe spans ~800 px upright
DIST = 320.0
cam = Camera((0, 46, DIST), (0, 46, 0), f=DIST * 820 / 96, cx=PANEL / 2, cy=H / 2 + 10)
data["camera"] = {"eye_cm": [0, 46, DIST], "target_cm": [0, 46, 0], "f_px": cam.f}
views = [
    ("1 front (broad face)", rot_y(0.0)),
    ("2 edge-on (bit toward camera)", rot_y(-math.pi / 2)),
    # turned 45 degrees about the haft, then the top pitched 15 degrees away so the top of the head shows
    ("3 three-quarter (45 deg)", rot_x(math.radians(-15)) @ rot_y(-math.pi / 4)),
    # top tipped 62 degrees toward the camera, then turned 30 degrees: the haft shortens to about half
    ("4 foreshortened", rot_z(math.radians(10)) @ rot_x(math.radians(64)) @ rot_y(-math.radians(35))),
]
for i, (label, R) in enumerate(views):
    T = (0, 0, 0)
    pose = Pose(R, T)
    if i == 3:
        # centre the foreshortened axe vertically: pivot it about the haft middle
        mid = R @ (0, HAFT / 2, 0)
        pose = Pose(R, (-mid[0], 46 - mid[1], -mid[2]))
    # centre the projected axe in its panel (a shift of the principal point: still the same camera maths)
    pts = [cam.proj(pose.w(p)) for f in head_faces() for p in f] + [cam.proj(pose.w((0, y, 0))) for y in (0, HAFT)]
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    dx, dy = PANEL / 2 - (min(xs) + max(xs)) / 2, H / 2 + 10 - (min(ys) + max(ys)) / 2
    cam.cx, cam.cy = cam.cx + dx, cam.cy + dy
    rec = draw_axe_frame(d, cam, pose, (PANEL, H), offset=(i * PANEL, 0), label=label)
    rec["principal_point_in_panel"] = [cam.cx, cam.cy]
    cam.cx, cam.cy = PANEL / 2, H / 2 + 10
    rec["rotation"] = [list(map(float, r)) for r in R]
    data["views"][str(i + 1)] = rec
    if i:
        d.line([(i * PANEL, 0), (i * PANEL, H)], fill=(225, 218, 205), width=1)
L1 = data["views"]["1"]["projected_length_px"]
for k, v in data["views"].items():
    v["length_ratio_to_front"] = v["projected_length_px"] / L1
d.text((W - 520, H - 28), "red dashed = the ONE straight haft axis; blue = cutting edge (parallel to the haft)", fill=GUIDE, font=font)
light_arrow(d, PANEL - 110, 40)
os.makedirs(OUT, exist_ok=True)
img.save(os.path.join(OUT, "weapon-guide.png"))
json.dump(data, open(os.path.join(OUT, "weapon-guide.json"), "w"), indent=1)
print({k: round(v["length_ratio_to_front"], 2) for k, v in data["views"].items()})
