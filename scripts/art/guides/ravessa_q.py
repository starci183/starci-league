"""Frame of Ravessa's Q "Blade Toss" icon: the ONE icon with the kunai (docs/ART.md section 6), flying on one strong
diagonal from the lower-left to the upper-right, tip slightly toward the viewer (so the blade is larger than the ring).
The kunai is the 3D model of common/weapon.png projected by a real camera; its straight axis is the flight path, extended
through the whole frame; the speed trail is a tapered wedge on that same axis behind it.
Usage: python scripts/art/guides/ravessa_q.py <out_dir>"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
import ravessa_frame as F  # noqa: E402

OUT = sys.argv[1]
W = 1024
L = 5.0  # kunai length (world units); the camera distance sets the perspective strength
cam = F.Camera(eye=(0, -12.0, 0), target=(0, 0, 0), fov=math.radians(24), w=W)
axis = F.norm((math.cos(math.radians(42)), -0.18, math.sin(math.radians(42))))  # tip up-right, a little toward the viewer
centre = (0.0, 0.0, 0.0)
tip = F.add(centre, F.mul(axis, L * 0.46))
roll = math.radians(28)  # the blade turns its lit face up-left toward the key light
parts = F.kunai_parts(tip, axis, roll, L, cam)
# centre the kunai on the frame's main diagonal: shift the image centre so tip and pommel sit symmetric about (512, 512)
tx, ty = parts["tip"]
px, py = parts["pommel"]
cam.cx += (512 + 20) - (tx + px) / 2  # target x of the kunai's mid point
cam.cy += (512 - 10) - (ty + py) / 2
parts = F.kunai_parts(tip, axis, roll, L, cam)
img, d, font = F.canvas()
# flight path: the kunai axis, extended through the frame (straight 3D path toward its vanishing point)
tx, ty = parts["tip"]
px, py = parts["pommel"]
ux, uy = (tx - px), (ty - py)
n = math.hypot(ux, uy)
ux, uy = ux / n, uy / n
start, end = (px - ux * 900, py - uy * 900), (tx + ux * 400, ty + uy * 400)
F.dashed(d, start, end, n=80)
vp = cam.vp(axis)
d.text((20, W - 30), f"flight axis vanishing point: ({vp[0]:.0f}, {vp[1]:.0f}) off frame", fill=F.GUIDE, font=font)
# speed trail: a wedge on the same axis, from the blade's widest width back to a point near the lower-left corner
wideL, wideR = parts["blade_outline"][1], parts["blade_outline"][4]
tail = (px - ux * 520, py - uy * 520)
trail = [wideL, tail, wideR]
d.line(trail, fill=F.GUIDE, width=2)
F.draw_kunai(d, parts)
F.light_arrow(d, font)
data = {
    "piece": "ravessa Q Blade Toss icon",
    "camera": {"eye": cam.eye, "fov_deg": 24, "focal_px": cam.f, "centre": [cam.cx, cam.cy]},
    "kunai": {"length": L, "axis": axis, "roll_deg": 28, "tip": parts["tip"], "pommel": parts["pommel"], "axis_vp": vp},
    "flight_path": [start, end],
    "trail_wedge": trail,
    "contours": F.kunai_contours(parts),
}
F.save(img, data, OUT, "q")
