"""Cuts Krillmaw's painted sprite sheets (3x2 cells of 512 px, transparent, every piece pointing right) into the game's
sprites: trims each piece to its alpha box (+ margin), pads to the piece's aspect, and scales to a power-of-two-ish size.
Usage: python scripts/art/guides/krillmaw_cut_sprites.py <vfx_dir> <out_dir>"""
import os
import sys

from PIL import Image

src, out = sys.argv[1], sys.argv[2]
# sheet, cell index, name, output size (w, h)
CUTS = [("a", 0, "mote", (64, 32)), ("a", 1, "current", (256, 96)), ("a", 2, "glow", (256, 192)), ("a", 3, "bubble", (128, 128)),
        ("a", 4, "bubble-trail", (256, 96)), ("b", 0, "jet", (256, 64)),
        ("b", 2, "canister", (256, 128)), ("b", 3, "bubble-column", (256, 96))]
os.makedirs(out, exist_ok=True)
for sheet, i, name, (w, h) in CUTS:
    im = Image.open(os.path.join(src, f"sprites-{sheet}.png")).convert("RGBA")
    cell = im.crop(((i % 3) * 512, (i // 3) * 512, (i % 3) * 512 + 512, (i // 3) * 512 + 512))
    a = cell.getchannel("A").point(lambda v: 255 if v > 6 else 0)
    x0, y0, x1, y1 = a.getbbox()
    m = 6
    piece = cell.crop((max(0, x0 - m), max(0, y0 - m), min(512, x1 + m), min(512, y1 + m)))
    # pad to the target aspect, centred (the piece keeps its own proportions)
    pw, ph = piece.size
    if pw / ph > w / h:
        nh = round(pw * h / w)
        canvas = Image.new("RGBA", (pw, nh))
        canvas.paste(piece, (0, (nh - ph) // 2))
    else:
        nw = round(ph * w / h)
        canvas = Image.new("RGBA", (nw, ph))
        canvas.paste(piece, ((nw - pw) // 2, 0))
    canvas.resize((w, h), Image.LANCZOS).save(os.path.join(out, f"{name}.png"))
    print(name, (pw, ph), "->", (w, h))
