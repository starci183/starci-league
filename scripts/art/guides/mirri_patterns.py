"""Mirri's icon PATTERNS (owner 2026-11-30, docs/ART.md 0a): the exact symmetric/repeated shapes Claude draws, on the icon's flat
background (#24123A), for Codex to build on pass by pass (forms -> materials -> light -> finish), each pass checked against
them. Rendered from the frames in icons-v2/<slot>-guide.json (computed by mirri_icons.py):
p: the real shard + 3 identical echoes on one diagonal (echo outlines fainter); q: the regular hexagon sigil;
e: the mirror's rim and glass ellipses, its straight axis, the beam line and the identical motes; r: the seam and the flame
outline with its exact reflection.
Usage: python scripts/art/guides/mirri_patterns.py"""
import json
import os

from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
I = os.path.join(ROOT, "art/style-test/heroes/mirri/icons-v2")
BG, LINE, FAINT, WARM, LIFE = (0x24, 0x12, 0x3A), (236, 214, 255), (150, 110, 200), (255, 170, 80), (255, 110, 170)


def pts(v):
    return [tuple(p) for p in v]


for slot in "pqer":
    g = json.load(open(os.path.join(I, f"{slot}-guide.json")))
    im = Image.new("RGB", (1024, 1024), BG)
    d = ImageDraw.Draw(im)
    if slot == "p":
        for s in sorted(g["shapes"], key=lambda s: -s["k"]):
            d.line(pts(s["outline"]), fill=LINE if s["k"] == 0 else FAINT, width=4 if s["k"] == 0 else 2)
            d.line(pts(s["ridge"]), fill=FAINT, width=1)
    elif slot == "q":
        d.line(pts(g["hex_outer"]), fill=LINE, width=4)
        d.line(pts(g["hex_inner"]), fill=LINE, width=3)
        for s in g["spokes_60"]:
            d.line([tuple(g["centre"]), tuple(s["tip"])], fill=LINE, width=2)
    elif slot == "e":
        d.line(pts(g["rim"]) + [tuple(g["rim"][0])], fill=LINE, width=4)
        d.line(pts(g["glass"]) + [tuple(g["glass"][0])], fill=LINE, width=2)
        d.line(pts(g["axis"]), fill=FAINT, width=2)
        d.line(pts(g["beam"]), fill=FAINT, width=2)
        for m in g["motes"]:
            d.line(pts(m["outline"]), fill=LIFE, width=3)
    else:
        x = g["seam_x"]
        d.line([(x, 40), (x, 984)], fill=LINE, width=3)
        d.line(pts(g["original"]), fill=WARM, width=4)
        d.line(pts(g["copy"]), fill=LINE, width=4)
    im.save(os.path.join(I, f"{slot}-pattern.png"))
print("patterns written")
