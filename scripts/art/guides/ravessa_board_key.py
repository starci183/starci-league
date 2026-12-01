"""Key Ravessa's board edit to a transparent PNG (owner: the board holds ONLY the hero, no fill, no frame).

Usage: python scripts/art/guides/ravessa_board_key.py <in.png> <out.png>
Codex paints everything that is not Ravessa as flat #FF00FF. This removes that magenta (soft edge + despill), cuts
everything below the square's bottom edge, and writes board.json with the square box the game frames by code.
"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image

SQUARE = [137, 262, 887, 1002]  # the slot square of v1/board-v3 (x0, y0, x1, y1)

src, dst = sys.argv[1], sys.argv[2]
im = np.asarray(Image.open(src).convert("RGBA")).astype(np.float32)
rgb, a = im[..., :3], im[..., 3] / 255.0
r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
# magenta-ness: how much R and B both exceed G
m = np.clip((np.minimum(r, b) - g) / 255.0, 0, 1)
key = np.clip((m - 0.25) / 0.45, 0, 1)            # 0 = keep, 1 = background
alpha = a * (1 - key)
# despill: remove the magenta excess (min(R,B) above G) from every pixel that kept any of it
excess = np.clip(np.minimum(r, b) - g, 0, None)
rgb[..., 0] = r - excess
rgb[..., 2] = b - excess
alpha[SQUARE[3]:, :] = 0                          # body cut at the square's bottom edge
out = np.dstack([rgb, alpha * 255]).clip(0, 255).astype(np.uint8)
out[out[..., 3] < 8] = 0
Image.fromarray(out, "RGBA").save(dst)
Path(dst).with_name("board.json").write_text(json.dumps({"square": SQUARE, "size": 1024}) + "\n")
print("opaque px", int((out[..., 3] > 0).sum()), "magenta-ish left", int(((out[..., 3] > 128) & (m > 0.3)).sum()))
