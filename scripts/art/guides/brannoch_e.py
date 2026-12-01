"""Claude's frame for Brannoch's E Timber Hook icon: an iron log hook biting a log, yanked toward the viewer on a taut chain.
No axe. The chain is ONE straight 3D line from the hook's ring to past the camera (lower-right); its links are identical
(oval, 13 x 8.4 cm centre loop, every other one turned 90 degrees about the chain) at an equal 3D pitch, so they grow toward
the viewer by perspective alone. The log's axis is parallel to the chain (the pull), so the log and the speed lines all
converge to the chain's vanishing point. The hook lies in the vertical plane through the chain: ring, a straight shank back
along the chain, then a circular claw turning down into the bark. Writes <out>/e-guide.png and e-guide.json.
Usage: python scripts/art/guides/brannoch_e.py <out_dir> [f ux uy]"""
import json
import math
import os
import sys

import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(__file__))
from brannoch_lib import AXIS, GUIDE, HEAD_C, INK, PAPER, Camera, font, light_arrow, norm  # noqa: E402

OUT = sys.argv[1]
ARGS = [float(a) for a in sys.argv[2:]] or [1250, 0.42, -0.36]
FOCAL, UX, UY = ARGS
W = 1024
img = Image.new("RGB", (W, W), PAPER)
d = ImageDraw.Draw(img)
eye = np.zeros(3)
H = np.array([-30.0, 26.0, -175.0])  # the hook's ring
u = norm((UX, UY, 1.0))  # the chain direction: from the ring toward the viewer
cam = Camera(eye, H + np.array([20, -25, 0]), f=FOCAL, cx=W / 2 + 60, cy=W / 2 + 40)
up = np.array([0, 1, 0])
side = norm(np.cross(u, up))  # horizontal, perpendicular to the chain
vert = norm(np.cross(side, u))  # "up" perpendicular to the chain
data = {"canvas": [W, W], "units": "cm", "args": ARGS, "camera": {"eye": eye.tolist(), "f_px": FOCAL}}
vp = cam.vp(-u)  # where the chain, the log and the speed lines converge (behind the hook)
data["vp_chain"] = vp
P = lambda p: cam.proj(p)


def dashed(a, b, color, w=2, n=24):
    for s in range(0, n, 2):
        d.line([(a[0] + (b[0] - a[0]) * s / n, a[1] + (b[1] - a[1]) * s / n), (a[0] + (b[0] - a[0]) * (s + 1) / n, a[1] + (b[1] - a[1]) * (s + 1) / n)], fill=color, width=w)


# the chain axis: from far behind the hook to the near clip, dashed red
near_s = max(s for s in np.linspace(0, 400, 801) if cam.depth(H + u * s) > 70)
dashed(P(H - u * 160), P(H + u * near_s), AXIS, 2, 60)
d.text((vp[0] + 8, vp[1] - 18), "VP of the pull", fill=GUIDE, font=font) if 0 < vp[0] < W and 0 < vp[1] < W else None
data["chain_axis"] = [P(H), P(H + u * near_s)]

# the log: radius 24 cm, its axis parallel to the chain, its cut end facing the pull, just behind and below the hook
RL = 24.0
Lc = H - u * 10 - vert * (RL + 3)
ring_pts = lambda c, r: [P(c + r * (math.cos(t) * side + math.sin(t) * vert)) for t in np.linspace(0, 2 * math.pi, 97)]
d.line(ring_pts(Lc, RL), fill=INK, width=3)
for k in (0.33, 0.62, 0.85):
    d.line(ring_pts(Lc, RL * k), fill=GUIDE, width=1)
for t in np.linspace(0, 2 * math.pi, 9)[:-1]:  # log generators receding to the VP
    a = Lc + RL * (math.cos(t) * side + math.sin(t) * vert)
    d.line([P(a), P(a - u * 260)], fill=(205, 196, 182), width=1)
data["log_end"] = ring_pts(Lc, RL)[::4]
data["log_centre"] = P(Lc)

# the hook (iron): ring radius 5 around H in the plane (u, side), shank back along -u, a claw of radius 9 turning down
ring = [P(H + 5 * (math.cos(t) * u + math.sin(t) * side)) for t in np.linspace(0, 2 * math.pi, 49)]
d.line(ring, fill=HEAD_C, width=3)
S0 = H - u * 5
S1 = S0 - u * 10 + vert * 10  # the shank rises back from the ring
d.line([P(S0), P(S1)], fill=HEAD_C, width=4)
cc = S1 + vert * 0 - u * 0  # the claw: circle centre below S1's continuation
CLAW_R = 9.0
centre = S1 - vert * CLAW_R
claw = []
# the claw turns from the top of the shank back and down; it stops where its tip is 3 cm into the top bark of the log
top_h = (H - Lc) @ vert - RL  # height of the ring above the bark line
T_END = math.acos(max(-1.0, min(1.0, (-(top_h + 3) - ((S1 - H) @ vert - CLAW_R)) / CLAW_R)))
for t in np.linspace(0, T_END, 40):
    claw.append(centre + CLAW_R * (math.cos(t) * vert - math.sin(t) * u))
d.line([P(p) for p in claw], fill=HEAD_C, width=4)
tip = claw[-1]
d.ellipse([P(tip)[0] - 5, P(tip)[1] - 5, P(tip)[0] + 5, P(tip)[1] + 5], outline=AXIS, width=2)
data["hook"] = {"ring": ring[::4], "shank": [P(S0), P(S1)], "claw": [P(p) for p in claw][::3], "tip": P(tip)}

# chain links: identical ovals at an equal 3D pitch from the ring toward the viewer, alternating planes
L_STRAIGHT, R_END, PITCH = 4.6, 4.2, 9.6
links = []
k = 0
s = 5 + PITCH / 2
while s < near_s:
    c = H + u * s
    plane = side if k % 2 == 0 else vert
    loop = []
    for t in np.linspace(0, 2 * math.pi, 64):
        # a stadium: two half circles of radius R_END joined by straight runs of L_STRAIGHT along the chain
        ca, sa = math.cos(t), math.sin(t)
        along = (L_STRAIGHT / 2 if ca >= 0 else -L_STRAIGHT / 2) + R_END * ca
        loop.append(c + u * along + plane * R_END * sa)
    pts = [P(p) for p in loop if cam.depth(p) > 60]
    if len(pts) > 8:
        d.line(pts + [pts[0]], fill=INK, width=2)
        links.append({"i": k, "centre": P(c), "loop": pts[::4], "size_px": FOCAL * (L_STRAIGHT + 2 * R_END) / cam.depth(c)})
    s += PITCH
    k += 1
data["links"] = links

# speed lines parallel to the pull, around the log and hook, behind them (they converge to the VP)
for a, rr in ((0.4, 40), (1.3, 46), (2.3, 38), (3.4, 44), (4.4, 50), (5.4, 42)):
    o = Lc + rr * (math.cos(a) * side + math.sin(a) * vert)
    dashed(P(o - u * 40), P(o - u * 240), (200, 140, 40), 2, 12)
light_arrow(d, W - 120, 40)
d.text((20, 20), "E Timber Hook: computed frame (chain = one straight 3D line, equal link pitch)", fill=GUIDE, font=font)
os.makedirs(OUT, exist_ok=True)
img.save(os.path.join(OUT, "e-guide.png"))
json.dump(data, open(os.path.join(OUT, "e-guide.json"), "w"), indent=1, default=float)
print("vp", vp, "links", len(links), "near_s", near_s)
