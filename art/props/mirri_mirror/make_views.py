"""Turn the transparent clay renders in views/ into the deliverables: <name>.png (clay on plain grey, 1024), <name>-sil.png
(flat silhouette: black on white), turnaround.png. System python (PIL). Usage: python make_views.py"""
from pathlib import Path
from PIL import Image, ImageDraw
H = Path(__file__).resolve().parent
BG = (214, 214, 214, 255)
names = ["front-0", "tilt-20", "yaw-35", "yaw-35-tilt-20", "side-90", "back-180"]
for n in names:
    im = Image.open(H / "views" / f"{n}.png").convert("RGBA")
    bg = Image.new("RGBA", im.size, BG); bg.alpha_composite(im)
    bg.convert("RGB").save(H / f"{n}.png")
    a = im.getchannel("A").point(lambda v: 255 if v > 127 else 0)
    Image.merge("RGB", [Image.eval(a, lambda v: 255 - v)] * 3).save(H / f"{n}-sil.png")
cell = 512
sheet = Image.new("RGB", (cell * 6, cell * 2), BG[:3])  # clay row over silhouette row
for i, n in enumerate(names):
    sheet.paste(Image.open(H / f"{n}.png").resize((cell, cell), Image.LANCZOS), (i * cell, 0))
    sheet.paste(Image.open(H / f"{n}-sil.png").resize((cell, cell), Image.LANCZOS), (i * cell, cell))
    ImageDraw.Draw(sheet).text((i * cell + 10, 8), n, fill=(30, 30, 30))
sheet.save(H / "turnaround.png")
print("ok")
