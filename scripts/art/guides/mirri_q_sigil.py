"""Mirri Q Hex Palm: place the EXACT hexagon sigil (q-guide.json: outer hexagon, inner hexagon turned 30 deg, six
spokes at 60 deg) in front of the painted hand, as emissive light: near-white core lines, a violet halo and a soft,
gentle bloom (computed), screen-blended.
Usage: python mirri_q_sigil.py <guide.json> <hand.png> <out.png> [core_px=5] [glow=1.0]"""
import json, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

g = json.load(open(sys.argv[1])); hand = Image.open(sys.argv[2]).convert("RGB").resize((1024, 1024), Image.LANCZOS)
out = sys.argv[3]; core = int(sys.argv[4]) if len(sys.argv) > 4 else 5; k = float(sys.argv[5]) if len(sys.argv) > 5 else 1.0
S = 4; W = 1024 * S   # supersampled lines

def mask(width):
    m = Image.new("L", (W, W), 0); d = ImageDraw.Draw(m)
    for poly in (g["hex_outer"], g["hex_inner"]):
        pts = [(x * S, y * S) for x, y in poly]
        d.line(pts, fill=255, width=width * S, joint="curve")
    c = g["centre"]
    for sp in g["spokes_60"]:
        d.line([(c[0] * S, c[1] * S), (sp["tip"][0] * S, sp["tip"][1] * S)], fill=255, width=max(1, int(width * 0.7)) * S)
    return m.resize((1024, 1024), Image.LANCZOS)

core_m = np.asarray(mask(core), float) / 255
halo = np.asarray(mask(core * 3).filter(ImageFilter.GaussianBlur(6)), float) / 255
bloom = np.asarray(mask(core * 2).filter(ImageFilter.GaussianBlur(26)), float) / 255
light = (core_m[..., None] * np.array([255, 246, 255]) +
         halo[..., None] * np.array([205, 140, 255]) * 0.85 * k +
         bloom[..., None] * np.array([150, 70, 230]) * 0.45 * k)
light = np.clip(light, 0, 255) / 255
base = np.asarray(hand, float) / 255
res = 1 - (1 - base) * (1 - light)          # screen blend
Image.fromarray((np.clip(res, 0, 1) * 255).astype(np.uint8)).save(out)
print("saved", out)
