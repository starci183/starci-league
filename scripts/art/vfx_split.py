"""Cut ONE painted VFX image into animatable parts that refit 1:1 (.claude/concepts/vfx/look.md "Joined pieces fit as one").

Each part keeps the full canvas (transparent outside its region) so vfx_pack.py `layers` kind can crop it and store the
offset from the shared origin. Regions are soft (feathered) rectangles in fractions of the image, and every pixel's
weights over all parts sum to 1, so stacking the parts additively in alpha rebuilds the painting exactly.

Usage: python scripts/art/vfx_split.py <cut-name.png> <regions.json> [preview.jpg]
regions.json: {"feather": 0.03, "parts": {"base": [[x0,y0,x1,y1], ...], "column": [...], ...}} (first match wins order
is irrelevant: weights are normalised). Writes <dir>/<stem>--<part>.png next to the input.
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont


def soft_rect(h, w, r, f):
    ys, xs = (np.arange(h)[:, None] + .5) / h, (np.arange(w)[None, :] + .5) / w
    x0, y0, x1, y1 = r
    def ramp(v, a, b):
        lo = np.clip((v - a) / f + .5, 0, 1) if a > 0 else np.ones_like(v)
        hi = np.clip((b - v) / f + .5, 0, 1) if b < 1 else np.ones_like(v)
        return lo * hi
    return ramp(xs, x0, x1) * ramp(ys, y0, y1)


def main(src, regions, preview=None):
    src, cfg = Path(src), json.loads(Path(regions).read_text(encoding="utf8"))
    im = Image.open(src).convert("RGBA")
    a = np.asarray(im).astype(np.float32)
    h, w = a.shape[:2]
    f = cfg.get("feather", 0.03)
    ws = {n: np.maximum.reduce([soft_rect(h, w, r, f) for r in rs]) for n, rs in cfg["parts"].items()}
    tot = sum(ws.values()) + 1e-6
    cols = [(255, 80, 80), (80, 200, 255), (120, 255, 120), (255, 220, 80), (220, 120, 255), (255, 150, 60), (80, 255, 220)]
    pv = Image.new("RGBA", im.size, (20, 24, 40, 255))
    pv.alpha_composite(im)
    tint = np.zeros((h, w, 4), np.float32)
    stem = src.stem
    for i, (n, wt) in enumerate(ws.items()):
        wt = wt / tot
        b = a.copy()
        b[..., 3] *= wt
        Image.fromarray(b.astype(np.uint8), "RGBA").save(src.parent / f"{stem}--{n}.png")
        c = cols[i % len(cols)]
        tint[..., :3] += wt[..., None] * np.array(c, np.float32)
        tint[..., 3] += wt * 70
    if preview:
        pv.alpha_composite(Image.fromarray(tint.clip(0, 255).astype(np.uint8), "RGBA"))
        dr = ImageDraw.Draw(pv)
        ft = ImageFont.truetype("C:/Windows/Fonts/segoeuib.ttf", max(18, w // 50))
        for i, (n, rs) in enumerate(cfg["parts"].items()):
            x0, y0, x1, y1 = rs[0]
            dr.text((x0 * w + 8, y0 * h + 6), f"{i + 1}. {n}", font=ft, fill=(255, 255, 255), stroke_width=3,
                    stroke_fill=(0, 0, 0))
        pv.convert("RGB").save(preview, quality=88)


if __name__ == "__main__":
    main(*sys.argv[1:4])
