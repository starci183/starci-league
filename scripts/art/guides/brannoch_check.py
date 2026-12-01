"""Claude's check in Brannoch's frame loop: overlays a frame json on a painter's step and reports, per group of computed
contour points, the share sitting on a drawn edge. Writes <step>-overlay.png.
Usage: python scripts/art/guides/brannoch_check.py <piece: weapon|p|q|e|r|qp|ep|rp|pp> <guide.json> <step.png> [tol=10]"""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from brannoch_lib import check  # noqa: E402

piece, gj, step = sys.argv[1], sys.argv[2], sys.argv[3]
tol = float(sys.argv[4]) if len(sys.argv) > 4 else 10.0
g = json.load(open(gj))
size = tuple(g["canvas"])


def line_pts(a, b, n=12):
    return [(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n) for i in range(n + 1)]


groups = {}
if piece == "weapon":
    for k, v in g["views"].items():
        groups[f"view{k} head"] = v["head_contour"]
        groups[f"view{k} haft"] = v["haft_contour"]
elif piece in ("p", "q"):
    groups["axe head"] = g["axe"]["head_contour"]
    groups["axe haft"] = [p for p in g["axe"]["haft_contour"] if 0 <= p[0] < size[0] and 0 <= p[1] < size[1]]
    groups["edge"] = line_pts(*g["axe"]["edge"])
    if piece == "q":
        groups["trail outer"] = g["trail_outer"]
        groups["trail inner"] = g["trail_inner"]
elif piece == "e":
    groups["log end"] = g["log_end"]
    groups["hook claw"] = g["hook"]["claw"]
    for lk in g["links"]:
        groups[f"link {lk['i']}"] = [p for p in lk["loop"] if 0 <= p[0] < size[0] and 0 <= p[1] < size[1]]
elif piece == "qp":  # the exact swing trail drawn on Codex's composition
    groups["trail top (toe path)"] = g["trail_outer"]
    groups["trail bottom (heel path)"] = g["trail_inner"]
elif piece == "ep":  # the exact chain links
    for i, lk in enumerate(g["link_outlines"]):
        if g["links"][i]["length_px"] >= 14:
            groups[f"link {i}"] = lk
elif piece == "rp":  # the exact fall arc and chip fan
    groups["arc outer"] = g["arc_outer"]
    groups["arc inner"] = g["arc_inner"]
    for i, ch in enumerate(g["chips"]):
        groups[f"chip {i}"] = [(ch[j][0] + (ch[(j + 1) % 4][0] - ch[j][0]) * t / 4, ch[j][1] + (ch[(j + 1) % 4][1] - ch[j][1]) * t / 4) for j in range(4) for t in range(4)]
elif piece == "pp":  # the exact chip fan
    for i, ch in enumerate(g["chips"]):
        groups[f"chip {i}"] = [(ch[j][0] + (ch[(j + 1) % 4][0] - ch[j][0]) * t / 4, ch[j][1] + (ch[(j + 1) % 4][1] - ch[j][1]) * t / 4) for j in range(4) for t in range(4)]
elif piece == "r":
    groups["trunk"] = [p for p in g["trunk_contour"]]
    groups["stump cut"] = g["stump_cut_face"]
groups = {k: [p for p in v if 0 <= p[0] < size[0] and 0 <= p[1] < size[1]] for k, v in groups.items()}
groups = {k: v for k, v in groups.items() if v}
ok, report, out = check(gj, step, size, groups, tol)
print("\n".join(report))
print("PASS" if ok else "FAIL", out)
