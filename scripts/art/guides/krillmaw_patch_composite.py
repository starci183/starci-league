"""Keeps the code-exact pass and takes Codex's repaint ONLY inside the patch mask (the erased old-arm areas), feathered.
Measures Codex's drift outside the mask (what the composite throws away). Usage: krillmaw_patch_composite.py <base> <repaint> <mask> <out>"""
import sys

import numpy as np
from PIL import Image, ImageFilter

base, rep, mask, out = sys.argv[1:5]
b = np.asarray(Image.open(base).convert("RGB"), np.float32)
c = np.asarray(Image.open(rep).convert("RGB").resize(b.shape[1::-1], Image.LANCZOS), np.float32)
m = np.asarray(Image.open(mask).convert("L").filter(ImageFilter.GaussianBlur(2)), np.float32)[..., None] / 255
print(f"repaint drift outside the patch (discarded): {np.abs(c - b).mean(-1)[m[..., 0] < 0.05].mean():.1f}")
Image.fromarray(np.clip(b * (1 - m) + c * m, 0, 255).astype(np.uint8)).save(out)
