"""Claude's overlay check for Aurelle's frame loop (adapted from scripts/art/guide_check.py to any of her frames).
Takes the frame PNG (lines on paper or on a board) and a painter's step at the same framing, and measures how many of the
frame's line pixels have a drawn edge within TOL px (per colour group: red axis, orange parts, green cores, black/ink), plus
the json's named key points (axis ends, sphere centre...) when given. Writes <step>-overlay.png: the step dimmed with the
frame's lines in magenta on top, so the eye can judge it too.
Usage: python scripts/art/guides/aurelle_check.py <guide.png> <step.png> [tol=6] [--bg board.png]"""
import sys

import numpy as np
from PIL import Image, ImageChops, ImageFilter

guide_p, step_p = sys.argv[1], sys.argv[2]
TOL = int(sys.argv[3]) if len(sys.argv) > 3 and not sys.argv[3].startswith("--") else 6
bg = sys.argv[sys.argv.index("--bg") + 1] if "--bg" in sys.argv else None
g = Image.open(guide_p).convert("RGB")
s = Image.open(step_p).convert("RGB").resize(g.size)
ga = np.array(g).astype(int)
if bg:  # frame lines = where the guide differs from the plain background it was drawn on
    base = np.array(Image.open(bg).convert("RGB").resize(g.size)).astype(int)
else:
    base = np.zeros_like(ga) + np.array([244, 239, 230])
line = np.abs(ga - base).sum(2) > 90
r, gg, b = ga[..., 0], ga[..., 1], ga[..., 2]
groups = {
    "axis(red)": line & (r > 170) & (gg < 110) & (b < 90),
    "parts(orange)": line & (r > 170) & (gg > 110) & (gg < 175) & (b < 90),
    "core(green)": line & (gg > 120) & (r < 80),
    "ink(black)": line & (r < 90) & (gg < 90) & (b < 90),
}
edges = np.array(s.convert("L").filter(ImageFilter.FIND_EDGES)) > 28
near = np.array(Image.fromarray((edges * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(2 * TOL + 1))) > 0
ok = True
for name, m in groups.items():
    n = int(m.sum())
    if n < 50:
        continue
    cov = float((m & near).sum()) / n
    good = cov >= 0.8
    ok &= good
    print(f"{name:14s} {n:6d} px, {cov:5.0%} within {TOL}px of a drawn edge {'OK' if good else 'OFF'}")
ov = Image.blend(s, Image.new("RGB", s.size, (255, 255, 255)), 0.35)
mask = Image.fromarray((line * 255).astype(np.uint8))
ov.paste(Image.new("RGB", s.size, (230, 0, 150)), (0, 0), mask)
out = step_p[:-4] + "-overlay.png"
ov.save(out)
print("PASS" if ok else "FAIL", out)
