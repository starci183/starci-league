"""The exact pattern of Ravessa's Q slash trail (owner, 2026-11-30: free parts are Codex's sketch; patterns are Claude's exact
shapes, then Codex refines in passes, checked after every pass). Codex's chosen sketch (q-sketch-3) gives the free pose; this
script draws the trail exactly: the tip's path is a perspective ellipse of the swing plane through the kunai tip (centre on
her body axis, axis ratio K = ry/rx for a plane tilted slightly toward the viewer), the trail is the band swept by a vertical
segment standing on that ellipse (world-vertical, hanging below the tip path so it never covers the fist; it keeps its screen height), its height rising from 0 at the tip (a pointed head)
to THICK px just behind it, then tapering LINEARLY to 0 at the tail, over SWEEP degrees
of the front half (the tip moved left to right across the front, so the trail lies behind it to the left).
Writes <out>/q-pattern.png (the sketch dimmed with the pattern in green), q-pattern-only.png (pattern alone on white) and
q-pattern.json (contours for ravessa_check.py).
With [power] > 1 the taper is fast (height ~ (1-u)^power: thickest just behind the head, a thin tail); with [streaks] > 0
that many speed lines run along the arc: ellipse segments of the same plane, evenly spaced below the band (0.5 x THICK apart),
each starting just behind the head and shorter than the one above it.
Usage: python scripts/art/guides/ravessa_q_arc.py <sketch.png> <out_dir> tip_x tip_y cx cy [K=0.24] [sweep=150] [thick_px=60]
       [power=1] [streaks=0]"""
import math
import os
import sys

from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(__file__))
import ravessa_frame as F  # noqa: E402

sk, out = sys.argv[1], sys.argv[2]
tx, ty, cx, cy = (float(v) for v in sys.argv[3:7])
K = float(sys.argv[7]) if len(sys.argv) > 7 else 0.24
SWEEP = math.radians(float(sys.argv[8]) if len(sys.argv) > 8 else 150)
THICK = float(sys.argv[9]) if len(sys.argv) > 9 else 60.0
POWER = float(sys.argv[10]) if len(sys.argv) > 10 else 1.0
STREAKS = int(sys.argv[11]) if len(sys.argv) > 11 else 0
# the ellipse through the tip: ((tx-cx)/rx)^2 + ((ty-cy)/(K rx))^2 = 1
rx = math.sqrt((tx - cx) ** 2 + ((ty - cy) / K) ** 2)
ry = K * rx
t0 = math.atan2((ty - cy) / ry, (tx - cx) / rx)  # parametric angle of the tip (front half: sin > 0, image y down)


def P(t, s=1.0):
    return (cx + s * rx * math.cos(t), cy + s * ry * math.sin(t))


n = 80
outer = [P(t0 + SWEEP * i / n) for i in range(n + 1)]
# height: 0 at the tip itself (the trail's head is pointed, it starts AT the blade tip), full THICK after HEAD of the sweep,
# then tapering linearly to 0 at the tail
HEAD = 0.18 if POWER > 1 else 0.07  # a force crescent widens over a longer head so its leading curve stays sharp
inner = [(P(t0 + SWEEP * i / n)[0], P(t0 + SWEEP * i / n)[1] + THICK * min(1.0, (i / n) / HEAD) * ((1 - i / n) / (1 - HEAD)) ** POWER) for i in range(n + 1)]
streaks = []
for j in range(STREAKS):
    off = THICK * (0.95 + 0.22 * j)  # just below the band, evenly spaced
    start, length = 0.06 + 0.03 * j, 0.55 - 0.1 * j
    streaks.append([(P(t0 + SWEEP * (start + length * i / 30))[0], P(t0 + SWEEP * (start + length * i / 30))[1] + off * (1 - 0.5 * i / 30)) for i in range(31)])
full = [P(2 * math.pi * i / 120) for i in range(121)]
crescent = outer + inner[::-1]
im = Image.open(sk).convert("RGB").resize((1024, 1024))
ov = Image.blend(im, Image.new("RGB", im.size, (255, 255, 255)), 0.3)
for img in (ov, Image.new("RGB", (1024, 1024), (255, 255, 255))):
    d = ImageDraw.Draw(img)
    d.line(full, fill=(170, 190, 210), width=1)
    d.polygon(crescent, outline=F.ACC)
    d.line(outer, fill=F.ACC, width=3)
    d.line(inner, fill=F.ACC, width=2)
    for st in streaks:
        d.line(st, fill=(90, 170, 200), width=2)
    d.ellipse([tx - 5, ty - 5, tx + 5, ty + 5], outline=F.AXIS, width=2)
    d.ellipse([cx - 4, cy - 4, cx + 4, cy + 4], fill=F.AXIS)
    if img is ov:
        ov_img = img
    else:
        only = img
os.makedirs(out, exist_ok=True)
ov_img.save(os.path.join(out, "q-pattern.png"))
only.save(os.path.join(out, "q-pattern-only.png"))
F.save(only, {"piece": "ravessa Q slash trail pattern", "sketch": sk, "tip": (tx, ty), "centre": (cx, cy), "rx": rx, "ry": ry,
              "k": K, "tip_param_deg": math.degrees(t0), "sweep_deg": math.degrees(SWEEP), "thick": THICK, "power": POWER, "streaks": streaks,
              "contours": [{"name": "trail outer (tip path)", "pts": F.dense(outer, 14), "tol": 10},
                           {"name": "trail inner (taper)", "pts": F.dense(inner, 14), "tol": 12}]}, out, "q-pattern")
print(f"rx {rx:.0f} ry {ry:.0f} tip at {math.degrees(t0):.0f} deg")
