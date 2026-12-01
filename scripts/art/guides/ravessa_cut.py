"""Cuts Ravessa's painted VFX sheets into the game's transparent sprites (docs/ART.md section 1 item 3).
- sprites-solid.png (painted on flat magenta): alpha from the distance to #FF00FF, colour un-mixed from the magenta.
- sprites-light.png (painted on black, drawn additively): alpha = brightness, colour un-premultiplied.
Each sprite is cropped on its computed cell (ravessa_sprites.py json): horizontally from its root/pommel to its tip, vertically
symmetric about its centre line, so it points RIGHT with its long axis through the middle; then resized to power-of-two
sizes. Writes cocos/assets/resources/vfx/ravessa/<name>.png (+ .meta when missing) and prints each sprite's aspect.
Usage: python scripts/art/guides/ravessa_cut.py <vfx_dir> <out_dir>"""
import json
import os
import sys
import uuid

import numpy as np
from PIL import Image

VFX, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)


def pow2(v):
    return 1 << max(5, int(round(np.log2(max(32, v)))))


def solid_alpha(rgb):
    mag = np.array([255, 0, 255], np.float32)
    d = np.linalg.norm(rgb - mag, axis=2)
    a = np.clip((d - 60) / 90, 0, 1)
    a3 = a[..., None]
    col = np.where(a3 > 0.02, (rgb - (1 - a3) * mag) / np.maximum(a3, 0.02), 0)
    return np.clip(col, 0, 255), a


def light_alpha(rgb):
    a = rgb.max(axis=2) / 255.0
    a = np.clip((a - 0.03) / 0.97, 0, 1)  # the black of the sheet is never perfectly 0
    col = np.where(a[..., None] > 0.01, rgb / np.maximum(rgb.max(axis=2, keepdims=True), 1) * 255, 0)
    return np.clip(col, 0, 255), a


# (sheet, name, x0, x1, centre_y, half_height): crops in sheet px from the computed frames
CROPS = [
    ("solid", "kunai", 768 - 650 - 6, 768 + 650 + 14, 220, 175),
    ("solid", "leaf", 52, 726, 712, 168),
    ("solid", "smoke", 812, 1484, 712, 230),
    ("light", "petal", 48, 752, 380, 150),
    ("light", "slash", 808, 1488, 360, 130),
    ("light", "trail", 48, 752, 630, 100),
    ("light", "strike", 48, 752, 882, 90),
    ("light", "glow", 918, 1378, 752, 230)  # square crop centred on the computed centre (1148, 752),
]
sheets = {}
for kind, fn in (("solid", solid_alpha), ("light", light_alpha)):
    p = os.path.join(VFX, f"sprites-{kind}.png")
    im = np.asarray(Image.open(p).convert("RGB").resize((1536, 1024)), np.float32)
    sheets[kind] = fn(im)
info = {}
for kind, name, x0, x1, cy, hh in CROPS:
    col, a = sheets[kind]
    y0, y1 = cy - hh, cy + hh
    c = col[y0:y1, x0:x1]
    al = a[y0:y1, x0:x1]
    # a soft fade over the last 6 px of the crop, so no cut edge shows
    h, w = al.shape
    ramp = np.minimum.outer(np.minimum(np.arange(h), np.arange(h)[::-1]), np.minimum(np.arange(w), np.arange(w)[::-1]))
    al = al * np.clip(ramp / 6.0, 0, 1)
    rgba = np.dstack([c, al * 255])
    if name == "glow":
        # radial piece: exactly regular (owner): the max over the 8 rotations/mirrors of the square, so the 4 star arms are equal
        rgba = np.max(np.stack([m for k in range(4) for m in (np.rot90(rgba, k), np.rot90(rgba, k)[:, ::-1])]), 0)
    rgba = rgba.astype(np.uint8)
    img = Image.fromarray(rgba, "RGBA")
    W2, H2 = pow2(w), pow2(h)
    img = img.resize((W2, H2), Image.LANCZOS)
    if name == "glow":  # once more after resampling, so the shipped pixels are exactly regular
        g = np.asarray(img).astype(np.float32)
        g = np.max(np.stack([m for k in range(4) for m in (np.rot90(g, k), np.rot90(g, k)[:, ::-1])]), 0)
        img = Image.fromarray(g.astype(np.uint8), "RGBA")
    out = os.path.join(OUT, f"{name}.png")
    img.save(out)
    info[name] = {"src_w": w, "src_h": h, "aspect": round(w / h, 3), "size": [W2, H2]}
    meta = out + ".meta"
    if not os.path.exists(meta):
        u = str(uuid.uuid4())
        json.dump({
            "ver": "1.0.27", "importer": "image", "imported": True, "uuid": u, "files": [".json", ".png"],
            "subMetas": {"6c48a": {"importer": "texture", "uuid": f"{u}@6c48a", "displayName": name, "id": "6c48a", "name": "texture",
                                   "userData": {"wrapModeS": "repeat", "wrapModeT": "repeat", "minfilter": "linear", "magfilter": "linear",
                                                "mipfilter": "none", "anisotropy": 0, "isUuid": True, "imageUuidOrDatabaseUri": u, "visible": False},
                                   "ver": "1.0.22", "imported": True, "files": [".json"], "subMetas": {}}},
            "userData": {"type": "texture", "fixAlphaTransparencyArtifacts": False, "hasAlpha": True, "redirect": f"{u}@6c48a"},
        }, open(meta, "w"), indent=2)
print(json.dumps(info, indent=1))
json.dump(info, open(os.path.join(VFX, "sprites-cut.json"), "w"), indent=1)
