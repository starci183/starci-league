# Round role crop, same as the v3 role-*.png: the whole 1024 painting scaled to 300, a circle mask, a 6 px gold ring
# (214,165,66) on the edge, transparent outside, then 256 px. Usage: python crop.py <painted.png> <out.png>
import sys
from PIL import Image, ImageDraw
src, out = sys.argv[1], sys.argv[2]
S = 300
im = Image.open(src).convert("RGBA").resize((S, S), Image.LANCZOS)
mask = Image.new("L", (S * 4, S * 4), 0)
ImageDraw.Draw(mask).ellipse((2 * 4, 2 * 4, (S - 2) * 4, (S - 2) * 4), fill=255)
mask = mask.resize((S, S), Image.LANCZOS)
res = Image.new("RGBA", (S, S), (0, 0, 0, 0))
res.paste(im, (0, 0), mask)
ring = Image.new("RGBA", (S * 4, S * 4), (0, 0, 0, 0))
ImageDraw.Draw(ring).ellipse((2 * 4, 2 * 4, (S - 2) * 4, (S - 2) * 4), outline=(214, 165, 66, 255), width=6 * 4)
res.alpha_composite(ring.resize((S, S), Image.LANCZOS))
res.resize((256, 256), Image.LANCZOS).save(out)
