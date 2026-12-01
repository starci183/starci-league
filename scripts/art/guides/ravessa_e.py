"""Frame of Ravessa's E "Shadow Step" icon (owner-approved idea: an enemy strike passes straight through her dissolving
emerald afterimage; she herself is only a dark backlit silhouette).
Camera at her chest height: the horizon runs through the chests. The afterimage is the SAME mannequin as her, moved back along
a line to the vanishing point VP on the horizon (so every joint of the copy = VP + k * (joint - VP), k = 0.74): identical,
only smaller with distance. The enemy strike is one straight line through the afterimage's chest that misses the real her.
Her kunai (right hand, reverse grip) is one straight axis through the hand block.
Usage: python scripts/art/guides/ravessa_e.py <out_dir>"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
import ravessa_frame as F  # noqa: E402

OUT = sys.argv[1]
W = 1024
HORIZON = 400
VP = (1900.0, HORIZON)
K = 0.74
HEAD_R = 60  # head radius (px) of the near figure; head height 2 * HEAD_R

# Near figure, knees up, leaning left (she has stepped out), head turned back toward the strike, hair streaming right.
J = {
    "head": (300, 225), "neck": (318, 300), "chest": (330, 400), "sh_r": (255, 340), "sh_l": (400, 352),
    "pelvis": (360, 600), "hip_r": (305, 610), "hip_l": (420, 612),
    "elbow_r": (192, 470), "hand_r": (150, 565), "elbow_l": (490, 410), "hand_l": (585, 440),
    "knee_r": (250, 900), "knee_l": (470, 880), "foot_r": (230, 1100), "foot_l": (520, 1090),
}
LIMBS = [("sh_r", "elbow_r", 30), ("elbow_r", "hand_r", 24), ("sh_l", "elbow_l", 28), ("elbow_l", "hand_l", 22),
         ("hip_r", "knee_r", 48), ("knee_r", "foot_r", 36), ("hip_l", "knee_l", 46), ("knee_l", "foot_l", 34)]


def copy(p, k=K):
    return (VP[0] + k * (p[0] - VP[0]), VP[1] + k * (p[1] - VP[1]))


def ellipse_pts(c, rx, ry, rot=0.0, n=48):
    out = []
    for i in range(n + 1):
        u = i / n * 2 * math.pi
        x, y = rx * math.cos(u), ry * math.sin(u)
        out.append((c[0] + x * math.cos(rot) - y * math.sin(rot), c[1] + x * math.sin(rot) + y * math.cos(rot)))
    return out


def limb_outline(a, b, r):
    dx, dy = b[0] - a[0], b[1] - a[1]
    L = math.hypot(dx, dy)
    nx, ny = -dy / L * r, dx / L * r
    return [(a[0] + nx, a[1] + ny), (b[0] + nx * 0.8, b[1] + ny * 0.8), (b[0] - nx * 0.8, b[1] - ny * 0.8), (a[0] - nx, a[1] - ny), (a[0] + nx, a[1] + ny)]


def mannequin(j, k):
    """Blocks of one figure (all sizes scaled by k): head ellipse with centre and eye lines, ribcage, pelvis, limb cylinders,
    hand blocks, the gesture line and the hair mass."""
    s = {}
    s["head"] = ellipse_pts(j["head"], HEAD_R * 0.82 * k, HEAD_R * k, math.radians(-8))
    s["head_centre"] = [(j["head"][0] + 10 * k, j["head"][1] - HEAD_R * k), (j["head"][0] + 16 * k, j["head"][1] + HEAD_R * k)]
    s["eye_line"] = [(j["head"][0] - HEAD_R * 0.8 * k, j["head"][1] + 2 * k), (j["head"][0] + HEAD_R * 0.8 * k, j["head"][1] + 12 * k)]
    s["ribcage"] = ellipse_pts(j["chest"], 88 * k, 108 * k, math.radians(-12))
    s["pelvis"] = ellipse_pts(j["pelvis"], 92 * k, 70 * k, math.radians(-6))
    s["neck"] = limb_outline(j["head"], j["neck"], 22 * k)
    s["limbs"] = [limb_outline(j[a], j[b], r * k) for a, b, r in LIMBS]
    s["hands"] = [ellipse_pts(j["hand_r"], 22 * k, 30 * k, math.radians(30)), ellipse_pts(j["hand_l"], 24 * k, 18 * k, math.radians(15))]
    s["gesture"] = [j["head"], j["neck"], j["chest"], j["pelvis"], j["knee_r"]]
    # hair: a long wavy mass streaming right from the crown to below the shoulder
    h = j["head"]
    s["hair"] = [(h[0] - 50 * k, h[1] - 40 * k), (h[0] + 20 * k, h[1] - 75 * k), (h[0] + 120 * k, h[1] - 40 * k),
                 (h[0] + 230 * k, h[1] + 40 * k), (h[0] + 270 * k, h[1] + 160 * k), (h[0] + 160 * k, h[1] + 130 * k),
                 (h[0] + 90 * k, h[1] + 200 * k), (h[0] + 40 * k, h[1] + 90 * k)]
    return s


near = mannequin(J, 1.0)
J2 = {n: copy(p) for n, p in J.items()}
far = mannequin(J2, K)

img, d, font = F.canvas()
# horizon and the copy lines to VP (each joint of the afterimage lies on its line to VP)
d.line([(0, HORIZON), (W, HORIZON)], fill=F.GUIDE, width=1)
d.text((10, HORIZON - 22), f"horizon (camera at chest height); VP at x = {VP[0]:.0f} off frame", fill=F.GUIDE, font=font)
for n in ("head", "chest", "pelvis", "hand_r", "hand_l", "knee_l"):
    d.line([J[n], VP], fill=F.GRID, width=1)


def draw_fig(s, col, w):
    d.line(s["head"], fill=col, width=w)
    d.line(s["head_centre"], fill=F.AXIS, width=1)
    d.line(s["eye_line"], fill=F.AXIS, width=1)
    for k in ("ribcage", "pelvis", "neck"):
        d.line(s[k], fill=col, width=w)
    for lb in s["limbs"]:
        d.line(lb, fill=col, width=max(1, w - 1))
    for hd in s["hands"]:
        d.line(hd, fill=col, width=max(1, w - 1))
    d.line(s["gesture"], fill=F.AXIS, width=1)
    d.line(s["hair"] + [s["hair"][0]], fill=F.GUIDE, width=1)


draw_fig(far, (90, 170, 130), 2)
draw_fig(near, F.ACC, 3)
# the kunai in her right hand: reverse grip, ring above the fist, blade down-left; one straight axis through the hand
hand = J["hand_r"]
kdir = (-0.45, 0.89)
cam = F.Camera(eye=(0, -40, 0), target=(0, 0, 0), fov=math.radians(10), w=W)
# a near-orthographic camera: the kunai lies almost in the picture plane, tip toward the viewer's lower-left
klen = 185.0
tip2d = (hand[0] + kdir[0] * klen * 0.70, hand[1] + kdir[1] * klen * 0.70)
scale = cam.f / 40.0  # px per world unit at the target
axis3 = F.norm((kdir[0], -0.1, -kdir[1]))
tip3 = ((tip2d[0] - W / 2) / scale, 0.0, -(tip2d[1] - W / 2) / scale)
parts = F.kunai_parts(tip3, axis3, math.radians(20), klen / scale, cam)
F.draw_kunai(d, parts, w=2)
# the enemy strike: one straight thrust of pale light from the top edge through the afterimage's chest, missing her
c2 = J2["chest"]
top = (c2[0] + 95, 0)
dx, dy = c2[0] - top[0], c2[1] - top[1]
end = (c2[0] + dx * 0.95, c2[1] + dy * 0.95)
F.dashed(d, top, end, n=50)
strike = [(top[0] - 14, top[1]), (end[0], end[1]), (top[0] + 14, top[1])]
d.line(strike, fill=(200, 80, 60), width=2)
# smoke: the afterimage dissolves to the right; the dissolve front is a line across it
fr = [(J2["head"][0] + 40, 120), (J2["pelvis"][0] + 120, 820)]
F.dashed(d, fr[0], fr[1], fill=F.GUIDE, width=1, n=30)
d.text((fr[1][0] + 8, fr[1][1] - 10), "dissolves to smoke ->", fill=F.GUIDE, font=font)
F.light_arrow(d, font)
# miss check: the strike's distance to the near figure's nearest joint
miss = min(abs((end[0] - top[0]) * (top[1] - p[1]) - (top[0] - p[0]) * (end[1] - top[1])) / math.hypot(end[0] - top[0], end[1] - top[1])
           for p in J.values() if 0 <= p[1] <= W)
data = {
    "piece": "ravessa E Shadow Step icon",
    "horizon_y": HORIZON, "vp": VP, "copy_scale": K,
    "joints_near": J, "joints_afterimage": J2,
    "strike": [top, end], "strike_miss_px": miss,
    "kunai_tip": parts["tip"], "kunai_pommel": parts["pommel"], "hand_r": hand,
    "contours": [
        {"name": "near head", "pts": near["head"][::2], "tol": 14},
        {"name": "afterimage head", "pts": far["head"][::2], "tol": 18},
        {"name": "strike", "pts": F.dense([top, end], 20), "tol": 12},
    ] + F.kunai_contours(parts, tol=12),
}
print("strike misses the real figure by", round(miss), "px")
F.save(img, data, OUT, "e")
