"""Split a VFX KIT painting (many whole elements on ONE canvas at ONE scale, laid out in rows) into separate cut files
that keep that shared scale (.claude/concepts/vfx/look.md "Joined pieces fit as one": the parts were painted together,
so they fit; nothing is cut through the art, only through the empty space between elements).

layout.json: {"anchor": ["mound", 3.2], "rows": [[["haze", 1]], [["mound", 1], ["stream", 1]], [["column", 4]], ...]}
Each row lists (name, count) groups left to right; a group with count > 1 becomes one strip / particle row image
(vfx_pack splits its frames). anchor = (name, width in W): px per W = that element's px width / W, and every element's
w is its px width / (px per W), so all of them keep the painted scale.
Prints sheet-spec lines' name and w. Usage: python scripts/art/vfx_kit_split.py <cut-kit.png> <layout.json> <out dir>
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image


def gaps(mask_1d, n):
    g, x = [], 0
    while x < len(mask_1d):
        if not mask_1d[x]:
            s = x
            while x < len(mask_1d) and not mask_1d[x]:
                x += 1
            if s > 0 and x < len(mask_1d):
                g.append((x - s, s, x))
        x += 1
    g = sorted(sorted(g, reverse=True)[: n - 1], key=lambda t: t[1])
    if len(g) < n - 1:
        raise SystemExit(f"found {len(g) + 1} parts, need {n}")
    return [0] + [(a + b) // 2 for _, a, b in g] + [len(mask_1d)]


def main(kit, layout, out):
    im = Image.open(kit).convert("RGBA")
    px = np.asarray(im).astype(np.float32)
    spill = np.clip(np.minimum(px[..., 0], px[..., 2]) - px[..., 1], 0, None)  # magenta key spill (lavender fringe)
    px[..., 0] -= spill
    px[..., 2] -= spill
    im = Image.fromarray(px.astype(np.uint8), "RGBA")
    a = np.asarray(im)[..., 3] > 12
    cfg = json.loads(Path(layout).read_text(encoding="utf8"))
    ys = gaps(a.any(1), len(cfg["rows"]))
    found = {}
    for (y0, y1), row in zip(zip(ys, ys[1:]), cfg["rows"]):
        sub = im.crop((0, y0, im.width, y1))
        total = sum(c for _, c in row)
        xs = gaps((np.asarray(sub)[..., 3] > 12).any(0), total)
        k = 0
        for name, c in row:
            part = sub.crop((xs[k], 0, xs[k + c], sub.height))
            part = part.crop(part.getbbox())
            boxes = [sub.crop((xs[i], 0, xs[i + 1], sub.height)).getbbox() for i in range(k, k + c)]
            widest = max(b[2] - b[0] for b in boxes)  # widest single frame = the element's painted width
            found[name] = (part, widest, c)
            k += c
    an, aw = cfg["anchor"]
    ppw = found[an][1] / aw
    Path(out).mkdir(parents=True, exist_ok=True)
    for name, (part, widest, c) in found.items():
        part.save(Path(out) / f"cut-{name}.png")
        print(f"{name}\t{c}\t{widest / ppw:.3f}\t{part.width}x{part.height}")


if __name__ == "__main__":
    main(*sys.argv[1:4])
