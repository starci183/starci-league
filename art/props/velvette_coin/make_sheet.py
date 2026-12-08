"""python make_sheet.py -> turnaround.png (4 renders on dark grey, labelled) + icon-match.png (icon coin | front-0, crop to the disc)."""
from PIL import Image, ImageDraw
import numpy as np
names = ["front-0", "tilt-35", "tilt-70", "edge-90"]
S = 400
tiles = []
for n in names:
    im = Image.open(n + ".png").convert("RGBA"); a = np.asarray(im)[..., 3] > 10
    ys, xs = np.where(a); c = im.crop((xs.min() - 20, ys.min() - 20, xs.max() + 20, ys.max() + 20))
    tiles.append((n, c))
W = 4 * S + 5 * 12; sheet = Image.new("RGB", (W, S + 60), (60, 60, 64)); d = ImageDraw.Draw(sheet)
for i, (n, c) in enumerate(tiles):
    sc = min((S) / c.width, S / c.height, 1.5); c = c.resize((int(c.width * sc), int(c.height * sc)))
    x = 12 + i * (S + 12); sheet.paste(c, (x + (S - c.width) // 2, 40 + (S - c.height) // 2), c); d.text((x + 6, 14), n, fill=(255, 255, 255))
sheet.save("turnaround.png")
icon = Image.open("../../velvette/final/p-turn-the-tables.png").convert("RGB").resize((500, 500))
r = tiles[0][1].convert("RGBA"); bg = Image.new("RGBA", (500, 500), (30, 38, 56, 255))
r = r.resize((460, int(460 * r.height / r.width))); bg.alpha_composite(r, (20, (500 - r.height) // 2))
g = Image.new("RGB", (1020, 530), (12, 12, 16)); g.paste(icon, (0, 30)); g.paste(bg.convert("RGB"), (520, 30))
ImageDraw.Draw(g).text((6, 8), "icon P", fill=(230, 230, 230)); ImageDraw.Draw(g).text((526, 8), "velvette_coin front-0", fill=(230, 230, 230))
g.save("icon-match.png")
