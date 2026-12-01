"""Claude's frame for Brannoch's Q Felling Arc icon: ONE horizontal axe sweep (owner idea).
The swing is a flat circle at shoulder height around Brannoch's shoulders, seen from a camera 30 degrees above it, so it is
a perspective ellipse. The ONE axe of brannoch_lib lies in that plane: the haft radial from the hands (one straight line),
the head plane horizontal, the bit leading along the tangent, the edge (parallel to the haft) radial. The trail is the
annular sector the bit swept (radii heel..toe) over the last 150 degrees. Brannoch is only a small dark mannequin at the
centre (head sphere, shoulder bar) for scale. Writes <out>/q-guide.png and q-guide.json.
Usage: python scripts/art/guides/brannoch_q.py <out_dir> [elev_deg dist f roll_deg axe_deg sweep_deg]"""
import json
import math
import os
import sys

import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(__file__))
from brannoch_lib import AXIS, GUIDE, HEEL, INK, PAPER, TOE, Camera, Pose, draw_axe_frame, font, light_arrow, norm  # noqa: E402

OUT = sys.argv[1]
ARGS = [float(a) for a in sys.argv[2:]] or [30, 330, 1150, -12, 55, 150]
ELEV, DIST, FOCAL, ROLL, AXE_DEG, SWEEP = ARGS
W = 1024
img = Image.new("RGB", (W, W), PAPER)
d = ImageDraw.Draw(img)
e = math.radians(ELEV)
eye = np.array([0, DIST * math.sin(e), DIST * math.cos(e)])
up = np.array([math.sin(math.radians(ROLL)), math.cos(math.radians(ROLL)), 0])
cam = Camera(eye, (0, -6, 0), f=FOCAL, cx=W / 2 - 40, cy=W / 2 - 110, up=up)
data = {"canvas": [W, W], "units": "cm", "args": ARGS, "camera": {"eye": eye.tolist(), "f_px": FOCAL, "roll_deg": ROLL}}

BUTT_R = 22.0  # the butt sits in the hands just in front of the chest
on = lambda r, a: np.array([r * math.cos(a), 0.0, r * math.sin(a)])  # point on the swing plane (y = 0, shoulder height)
r_heel, r_toe = BUTT_R + HEEL[1], BUTT_R + TOE[1] + 1  # radii swept by the cutting edge

# the swing circle (outer: toe radius) as a full perspective ellipse, and the centre
for r, w in ((r_toe, 2), (r_heel, 1)):
    d.line([cam.proj(on(r, a)) for a in np.linspace(0, 2 * math.pi, 241)], fill=GUIDE, width=w)
c = cam.proj((0, 0, 0))
d.line([(c[0] - 10, c[1]), (c[0] + 10, c[1])], fill=INK, width=2)
d.line([(c[0], c[1] - 10), (c[0], c[1] + 10)], fill=INK, width=2)
data["ellipse_toe"] = [cam.proj(on(r_toe, a)) for a in np.linspace(0, 2 * math.pi, 73)]
data["ellipse_heel"] = [cam.proj(on(r_heel, a)) for a in np.linspace(0, 2 * math.pi, 73)]
data["centre"] = c
# vanishing points of the plane (horizon) for the record
hz = cam.vp((1, 0, 0)), cam.vp((0, 0, -1))
data["vp_x"], data["vp_depth"] = hz

# the axe: at angle AXE_DEG, moving toward smaller angles (velocity (sin a, 0, -cos a))
a = math.radians(AXE_DEG)
h = np.array([math.cos(a), 0, math.sin(a)])  # radial: butt -> head
bdir = np.array([math.sin(a), 0, -math.cos(a)])  # bit leads along the motion
f = np.cross(bdir, h)
R = np.stack([bdir, h, f], 1)
pose = Pose(R, on(BUTT_R, a))
# the trail: annular sector heel..toe over the last SWEEP degrees, behind the bit (larger angles), fading back
trail_out = [cam.proj(on(r_toe, a + math.radians(s))) for s in np.linspace(0, SWEEP, 61)]
trail_in = [cam.proj(on(r_heel, a + math.radians(s))) for s in np.linspace(0, SWEEP, 61)]
d.line(trail_out, fill=(200, 140, 40), width=4)
d.line(trail_in, fill=(200, 140, 40), width=3)
for s in range(0, int(SWEEP) + 1, 30):  # radial ticks every 30 degrees: equal angles, unequal on screen
    d.line([cam.proj(on(r_heel, a + math.radians(s))), cam.proj(on(r_toe, a + math.radians(s)))], fill=(200, 140, 40), width=1)
data["trail_outer"], data["trail_inner"] = trail_out[::3], trail_in[::3]
# Brannoch's mannequin at the centre: shoulder bar (an ellipse of radius 24 at y=0) and the head sphere above it
d.line([cam.proj((24 * math.cos(t), 0, 11 * math.sin(t))) for t in np.linspace(0, 2 * math.pi, 73)], fill=INK, width=2)
hc = cam.proj((0, 22, 0))
hr = 11 * FOCAL / cam.depth((0, 22, 0))
d.ellipse([hc[0] - hr, hc[1] - hr, hc[0] + hr, hc[1] + hr], outline=INK, width=2)
data["mannequin"] = {"head_centre": hc, "head_r_px": hr}
data["axe"] = draw_axe_frame(d, cam, pose, (W, W))
# the hands on the haft: two blocks around the butt end
for y in (3, 14):
    p = cam.proj(pose.w((0, y, 0)))
    s = 5 * FOCAL / cam.depth(pose.w((0, y, 0)))
    d.rectangle([p[0] - s, p[1] - s, p[0] + s, p[1] + s], outline=INK, width=2)
light_arrow(d, W - 120, 40)
d.text((20, 20), "Q Felling Arc: computed frame (swing plane at shoulder height)", fill=GUIDE, font=font)
os.makedirs(OUT, exist_ok=True)
img.save(os.path.join(OUT, "q-guide.png"))
json.dump(data, open(os.path.join(OUT, "q-guide.json"), "w"), indent=1, default=float)
print("axis", data["axe"]["axis"])
