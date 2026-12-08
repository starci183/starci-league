"""Restack separated layers on the board in DEPTH order beside the mockup (look.md "Judge the WHOLE").
Usage: python vfx_stack.py <board.png> <mockup.png> <out.jpg> <layer>[:dx,dy][:add[k]] ...   (back to front)
Each <layer> is a full-<name>.png; ':0,50' offsets it; ':add0.5' draws it additive at that strength."""
import sys
import numpy as np
from PIL import Image
b = Image.open(sys.argv[1]).convert("RGBA"); mock = Image.open(sys.argv[2]).convert("RGB")
for spec in sys.argv[4:]:
    parts = spec.split(":"); im = Image.open(parts[0]).convert("RGBA"); off = (0, 0); add = None
    for p in parts[1:]:
        if p.startswith("add"): add = float(p[3:] or 1)
        else: off = tuple(int(v) for v in p.split(","))
    t = Image.new("RGBA", b.size, (0, 0, 0, 0)); t.alpha_composite(im, off)
    if add is None: b.alpha_composite(t)
    else:
        B = np.asarray(b).astype(np.float32); T = np.asarray(t).astype(np.float32)
        B[..., :3] = np.clip(B[..., :3] + add * T[..., :3] * T[..., 3:4] / 255, 0, 255); b = Image.fromarray(B.astype(np.uint8), "RGBA")
g = Image.new("RGB", (b.width * 2, b.height)); g.paste(b.convert("RGB"), (0, 0)); g.paste(mock.resize(b.size), (b.width, 0)); g.save(sys.argv[3], quality=86)
