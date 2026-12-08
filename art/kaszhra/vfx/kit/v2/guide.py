# Tip-only shape guide for Kaszhra's basic and Q claw kit page (crop of the locked Blender guides art/props/kaszhra_claw,
# the GUIDE only, never art). The base side of each crop fades out so the painter dissolves it instead of cutting it.
import numpy as np
from PIL import Image
P = "D:/Repositories/starci-league/art/props/kaszhra_claw/"
page = np.zeros((1024, 1536), np.float32)
def put(src, box, scale, at, fade):
    im = Image.open(P + src).convert("L").crop(box)
    im = im.resize((round(im.width * scale), round(im.height * scale)), Image.LANCZOS)
    a = np.asarray(im).astype(np.float32) / 255
    w = a.shape[1]
    ramp = np.clip(np.arange(w) / (fade * w), 0, 1) ** 1.5
    a = a * ramp[None, :]
    y, x = at
    page[y:y + a.shape[0], x:x + a.shape[1]] = np.maximum(page[y:y + a.shape[0], x:x + a.shape[1]], a)
put("render-q.png", (660, 420, 995, 715), 1.75, (230, 70), 0.45)
put("render-basic.png", (680, 395, 995, 710), 1.3, (290, 960), 0.45)
Image.fromarray((page * 255).astype(np.uint8)).convert("RGB").save("guide-tips.png")
