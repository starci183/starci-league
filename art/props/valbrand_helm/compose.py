"""turnaround.png and icon-match.png from the helm renders. Usage: python compose.py  (run inside this folder; needs PIL)."""
import os
from PIL import Image, ImageDraw, ImageFilter
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ICON = os.path.join(HERE, "..", "..", "valbrand", "final", "p-steadfast.png")
# helm bbox inside the icon (crest tip, chin point, left/right edge of body incl. flares), measured by eye on the 1024 icon
ICON_TOP, ICON_BOT, ICON_L, ICON_R = 68, 945, 220, 805


def load(n): return Image.open(os.path.join(HERE, n)).convert("RGBA")


def crop(im):
    bb = im.getchannel("A").point(lambda a: 255 if a > 8 else 0).getbbox()
    return im.crop(bb), bb


def turnaround():
    names = ["front", "three-quarter", "side", "back"]; W = 512
    sheet = Image.new("RGBA", (W * 4, W), (40, 40, 44, 255))
    for i, n in enumerate(names):
        im = load(n + ".png").resize((W, W), Image.LANCZOS); sheet.alpha_composite(im, (i * W, 0))
    sheet.convert("RGB").save(os.path.join(HERE, "turnaround.png"))


def outline_of(im, width=3):
    a = im.getchannel("A").point(lambda v: 255 if v > 8 else 0)
    dil = a.filter(ImageFilter.MaxFilter(2 * width + 1)); ero = a.filter(ImageFilter.MinFilter(3))
    edge = np.array(dil).astype(int) - np.array(ero).astype(int)
    return Image.fromarray((edge > 0).astype(np.uint8) * 255)


def icon_match():
    icon = Image.open(ICON).convert("RGBA").resize((1024, 1024))
    tq, bb = crop(load("three-quarter.png"))
    s = (ICON_BOT - ICON_TOP) / tq.height
    tq = tq.resize((round(tq.width * s), round(tq.height * s)), Image.LANCZOS)
    cx = (ICON_L + ICON_R) // 2
    canvas = Image.new("RGBA", (1024, 1024), (0, 0, 0, 0)); canvas.alpha_composite(tq, (cx - tq.width // 2, ICON_TOP))
    # panel 1: icon, panel 2: render on dark, panel 3: icon + cyan outline of the render silhouette
    bg = Image.new("RGBA", (1024, 1024), (30, 30, 36, 255)); p2 = bg.copy(); p2.alpha_composite(canvas)
    p3 = icon.copy(); ol = outline_of(canvas, 1)
    cy = Image.new("RGBA", (1024, 1024), (0, 255, 255, 255)); p3.paste(cy, (0, 0), ol)
    sheet = Image.new("RGB", (3072, 1024)); sheet.paste(icon.convert("RGB"), (0, 0)); sheet.paste(p2.convert("RGB"), (1024, 0)); sheet.paste(p3.convert("RGB"), (2048, 0))
    sheet.save(os.path.join(HERE, "icon-match.png"))


turnaround(); icon_match()
