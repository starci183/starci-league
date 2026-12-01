"""Lirien's impact burst in her hexagonal language (coordinator review, 2026-11-30): the painted sheet's burst had 8 spikes;
the hero's crystal is hexagonal (P: 6 fragments on 60-degree spokes). This takes ONE painted splinter of the sheet (the one
pointing right, a 26-degree wedge around 0 degrees from the core) and its painted hot core, and lays six IDENTICAL copies
on exact 60-degree spokes (0, 60 ... 300), so the burst is regular by construction and still hand-painted. It rewrites the
impact cell of art/style-test/heroes/lirien/vfx/sprites.png (the 8-spike original kept as sprites-impact8.png).
Usage: python scripts/art/guides/lirien_vfx_hex_impact.py"""
import json
import os

import numpy as np
from PIL import Image, ImageFilter

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
V = os.path.join(ROOT, "art", "style-test", "heroes", "lirien", "vfx")
g = json.load(open(os.path.join(V, "sprites-guide.json")))
src = os.path.join(V, "sprites.png")
keep = os.path.join(V, "sprites-impact8.png")
if not os.path.exists(keep):
    Image.open(src).save(keep)
sheet = Image.open(keep).convert("RGB")
x0, y0, x1, y1 = g["cells"]["impact"]
cell = np.array(sheet.crop((x0, y0, x1, y1))).astype(np.float32)
n = x1 - x0
c = n / 2
Y, X = np.mgrid[0:n, 0:n] - c + 0.5
r, a = np.hypot(X, Y), np.arctan2(Y, X)
wedge = np.clip(1 - np.abs(a) / np.radians(13), 0, 1) ** 0.5 * (r > 14)
spike = Image.fromarray((cell * wedge[..., None]).astype(np.uint8))
core = Image.fromarray((cell * (np.clip(1 - r / 26, 0, 1) ** 1.5)[..., None]).astype(np.uint8))
acc = np.array(core).astype(np.float32)
for k in range(6):
    rot = np.array(spike.rotate(-60 * k, resample=Image.BICUBIC, center=(c, c))).astype(np.float32)
    acc = np.maximum(acc, rot)  # light pieces: the brighter wins, like additive light without blowing out
# the hot core: emissive light (near-white centre, warm ivory falloff, soft bloom), replacing the dull painted centre
hot = np.exp(-(r / 16) ** 2)[..., None] * np.array([255, 253, 246]) + np.exp(-(r / 46) ** 2)[..., None] * np.array([150, 132, 110])
acc = np.clip(np.maximum(acc * (1 - np.exp(-(r / 20) ** 2))[..., None], 0) + hot, 0, 255)
out = sheet.copy()
out.paste(Image.fromarray(acc.astype(np.uint8)).filter(ImageFilter.SMOOTH), (x0, y0))
out.save(src)
print("impact: 6 spikes at 60 degrees ->", src)
