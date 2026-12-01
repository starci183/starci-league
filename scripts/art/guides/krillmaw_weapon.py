"""Claude's frame for Krillmaw's weapon sheet (common/weapon.png): the ONE water gun of krillmaw_lib (his claw hardened into a
brass-banded cannon), four views made by turning the same rigid object in front of the same camera:
1 side (broad, axis across), 2 top (pincer edge-on), 3 three-quarter, 4 foreshortened (muzzle toward the camera).
Writes <out>/weapon-guide.png and weapon-guide.json (camera, every projected point per view).
Usage: python scripts/art/guides/krillmaw_weapon.py <out_dir>"""
import json
import math
import os
import sys

import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(__file__))
from krillmaw_lib import (GUIDE, INK, KNUCKLE, MUZZLE, PAPER, Camera, Pose, font, gun_frame, light_arrow,  # noqa: E402
                          rot_x, rot_y, rot_z)

OUT = sys.argv[1]
W, H = 1536, 1024
PW, PH = W // 2, H // 2
img = Image.new("RGB", (W, H), PAPER)
d = ImageDraw.Draw(img)
DIST = 300.0
cam = Camera((0, 0, DIST), (0, 0, 0), f=DIST * 520 / 90, cx=PW / 2, cy=PH / 2)
data = {"canvas": [W, H], "units": "cm", "camera": {"eye_cm": [0, 0, DIST], "f_px": cam.f},
        "gun": {"knuckle_x": KNUCKLE, "muzzle_x": MUZZLE}, "views": {}}
views = [
    ("1 side", np.eye(3)),
    ("2 edge (from above, 25 deg off top: both jaws edge-on, stacked)", rot_x(math.radians(65))),
    ("3 three-quarter", rot_x(math.radians(18)) @ rot_y(math.radians(-38))),
    ("4 foreshortened, muzzle toward camera", rot_z(math.radians(8)) @ rot_x(math.radians(12)) @ rot_y(math.radians(-64))),
]
mid = (KNUCKLE + 83.0) / 2  # middle of the gun from the knuckle to the finger tips
for i, (label, R) in enumerate(views):
    pose = Pose(R, -(R @ np.array((mid, 0.0, 0.0))))
    off = ((i % 2) * PW, (i // 2) * PH)
    rec = gun_frame(d, cam, pose, off, label=label)
    rec["rotation"] = R.tolist()
    rec["axis_length_px"] = math.dist(rec["knuckle_centre"], rec["muzzle_centre"])
    data["views"][str(i + 1)] = rec
L1 = data["views"]["1"]["axis_length_px"]
for v in data["views"].values():
    v["length_ratio_to_side"] = v["axis_length_px"] / L1
d.line([(PW, 0), (PW, H)], fill=GUIDE, width=1)
d.line([(0, PH), (W, PH)], fill=GUIDE, width=1)
d.text((W - 700, H - 26), "red dashed = the ONE straight barrel axis; gold = 3 identical brass bands + muzzle lip; green = pincer",
       fill=INK, font=font)
light_arrow(d, PW - 110, 40)
os.makedirs(OUT, exist_ok=True)
img.save(os.path.join(OUT, "weapon-guide.png"))
json.dump(data, open(os.path.join(OUT, "weapon-guide.json"), "w"), indent=1)
print({k: round(v["length_ratio_to_side"], 2) for k, v in data["views"].items()})
