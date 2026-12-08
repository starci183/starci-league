"""Geometry proof sheet (owner 2026-12-04 "cái gì cũng phải có bằng chứng hình học"): Icon | Blender render | painted piece,
the Blender silhouette drawn as a cyan outline over the painted piece, plus the silhouette overlap (IoU).
Usage: python proof.py <out.jpg> <icon.png> <name> [<name> ...]   (reads g-<name>.png = Blender colour render, p-<name>.png = painting)
"""
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

T = 384
FONT = ImageFont.truetype("C:/Windows/Fonts/arialbd.ttf", 18)
DARK = (14, 22, 28)


def blender_mask(path):
    a = np.asarray(Image.open(path).convert("RGBA").resize((1024, 1024)))[..., 3]
    return a > 128


def paint_mask(img):
    a = np.asarray(img.convert("RGB")).astype(np.float32) / 255
    d = np.sqrt(((a - np.array([1, 0, 1])) ** 2).sum(-1)) / np.sqrt(3)
    return d > 0.3


def on_dark(img, mask):
    bg = Image.new("RGB", img.size, DARK)
    m = Image.fromarray((mask * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1))
    bg.paste(img.convert("RGB"), (0, 0), m)
    return bg


def outline(mask):
    m = Image.fromarray((mask * 255).astype(np.uint8))
    edge = np.asarray(m.filter(ImageFilter.MaxFilter(7))).astype(int) - np.asarray(m.filter(ImageFilter.MinFilter(7))).astype(int)
    return edge > 0


def tile(img, label):
    t = img.convert("RGB").resize((T, T), Image.LANCZOS)
    d = ImageDraw.Draw(t)
    d.rectangle([0, 0, T, 26], fill=(0, 0, 0))
    d.text((6, 3), label, fill=(120, 255, 230), font=FONT)
    return t


out, icon, names = sys.argv[1], sys.argv[2], sys.argv[3:]
rows = []
for n in names:
    bm = blender_mask(f"g-{n}.png")
    p = Image.open(f"p-{n}.png").convert("RGB").resize((1024, 1024))
    pm = paint_mask(p)
    iou = (bm & pm).sum() / max(1, (bm | pm).sum())
    g = on_dark(Image.open(f"g-{n}.png").convert("RGBA").resize((1024, 1024)), bm)
    pd = np.asarray(on_dark(p, pm)).copy()
    pd[outline(bm)] = (0, 255, 255)
    rows.append([tile(Image.open(icon), "icon"), tile(g, f"blender {n}"), tile(Image.fromarray(pd), f"painted {n}  IoU {iou:.2f}")])
    print(n, f"IoU {iou:.3f}")
sheet = Image.new("RGB", (T * 3, T * len(rows)), DARK)
for r, row in enumerate(rows):
    for c, t in enumerate(row):
        sheet.paste(t, (c * T, r * T))
sheet.save(out, quality=90)
