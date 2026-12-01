"""Cuts Lirien's painted VFX sprite sheet (art/style-test/heroes/lirien/vfx/sprites.png, painted on pure black on the frame
of lirien_vfx_sprites.py) into transparent PNGs for the game, and renders the pure-light pieces as emissive gradients:
  painted (from the sheet): shard, greatshard, prism, pane (normal blend: dark = see-through crystal), impact, trail (additive)
  computed: glow (soft warm-ivory falloff), beam-ivory, beam-violet (hot near-white core, coloured edges, soft falloff)
Every piece points RIGHT. Output: cocos/assets/resources/vfx/lirien/<name>.png (+ a .meta for new files, fresh uuid).
Usage: python scripts/art/guides/lirien_vfx_cut.py [sheet.png]"""
import json
import os
import sys
import uuid

import numpy as np
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
HERO = os.path.join(ROOT, "art", "style-test", "heroes", "lirien", "vfx")
SHEET = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERO, "sprites.png")
DST = os.path.join(ROOT, "cocos", "assets", "resources", "vfx", "lirien")
guide = json.load(open(os.path.join(HERO, "sprites-guide.json")))
# piece -> (additive?, longest side px)
PIECES = {"shard": (False, 256), "greatshard": (False, 256), "prism": (False, 256), "pane": (False, 256), "impact": (True, 256), "trail": (True, 512)}


def to_rgba(rgb, additive):
    """Black background -> alpha. Light pieces: alpha = brightest channel (they add light). Crystal pieces: alpha from
    luminance with a lift, so dark facets stay partly see-through like transparent crystal and bright edges stay solid."""
    f = rgb.astype(np.float32) / 255.0
    m = f.max(axis=2)
    if additive:
        a = np.clip((m - 0.03) / 0.97, 0, 1)
    else:
        a = np.clip((m - 0.04) / 0.5, 0, 1) ** 0.7
    col = np.where(a[..., None] > 1e-3, np.clip(f / np.maximum(m, 1e-3)[..., None] * np.minimum(1, m / np.maximum(a, 1e-3))[..., None], 0, 1), 0)
    out = np.dstack([col, a])
    return Image.fromarray((out * 255).astype(np.uint8), "RGBA")


def crop_fit(im, longest):
    a = np.array(im)[..., 3]
    ys, xs = np.nonzero(a > 6)
    if len(xs) == 0:
        return im
    pad = 6
    box = (max(0, xs.min() - pad), max(0, ys.min() - pad), min(im.width, xs.max() + pad + 1), min(im.height, ys.max() + pad + 1))
    im = im.crop(box)
    k = longest / max(im.size)
    w, h = max(8, round(im.width * k / 8) * 8), max(8, round(im.height * k / 8) * 8)
    return im.resize((w, h), Image.LANCZOS)


def meta(path):
    """Writes Creator's image .meta (same shape as the existing ones) for a new PNG, with a fresh uuid."""
    m = path + ".meta"
    if os.path.exists(m):
        return
    u = str(uuid.uuid4())
    name = os.path.basename(path)[:-4]
    data = {"ver": "1.0.27", "importer": "image", "imported": True, "uuid": u, "files": [".json", ".png"],
            "subMetas": {"6c48a": {"importer": "texture", "uuid": f"{u}@6c48a", "displayName": name, "id": "6c48a", "name": "texture",
                                   "userData": {"wrapModeS": "repeat", "wrapModeT": "repeat", "minfilter": "linear", "magfilter": "linear",
                                                "mipfilter": "none", "anisotropy": 0, "isUuid": True, "imageUuidOrDatabaseUri": u, "visible": False},
                                   "ver": "1.0.22", "imported": True, "files": [".json"], "subMetas": {}}},
            "userData": {"type": "texture", "fixAlphaTransparencyArtifacts": False, "hasAlpha": True, "redirect": f"{u}@6c48a"}}
    json.dump(data, open(m, "w"), indent=2)


def write(im, name):
    p = os.path.join(DST, name + ".png")
    im.save(p)
    meta(p)
    print(name, im.size)


os.makedirs(DST, exist_ok=True)
sheet = Image.open(SHEET).convert("RGB").resize(tuple(guide["canvas"]), Image.LANCZOS)
for name, (additive, longest) in PIECES.items():
    x0, y0, x1, y1 = guide["cells"][name]
    cell = np.array(sheet.crop((x0 + 4, y0 + 4, x1 - 4, y1 - 4)))
    write(crop_fit(to_rgba(cell, additive), longest), name)

# ---- computed light: glow and the two beams (emissive: near-white core, colour toward the edges, soft falloff)
def light(w, h, prof_x, prof_y, core, edge):
    X, Y = np.meshgrid(np.linspace(-1, 1, w), np.linspace(-1, 1, h))
    i = prof_x(X) * prof_y(Y)
    hot = np.clip(i ** 2.2, 0, 1)[..., None]
    col = np.array(edge, np.float32) / 255 * (1 - hot) + np.array(core, np.float32) / 255 * hot
    return Image.fromarray((np.dstack([col, np.clip(i, 0, 1)]) * 255).astype(np.uint8), "RGBA")


ivory_core, ivory_edge = (255, 253, 246), (244, 226, 196)
X, Y = np.meshgrid(np.linspace(-1, 1, 128), np.linspace(-1, 1, 128))
r = np.sqrt(X ** 2 + Y ** 2)
gi = np.clip(np.exp(-(r / 0.42) ** 2) * (r < 1), 0, 1)
hot = np.clip(gi ** 2.5, 0, 1)[..., None]
gcol = np.array(ivory_edge, np.float32) / 255 * (1 - hot) + np.array(ivory_core, np.float32) / 255 * hot
write(Image.fromarray((np.dstack([gcol, gi * 0.9]) * 255).astype(np.uint8), "RGBA"), "glow")
ends = lambda X: np.clip((X + 1) / 0.12, 0, 1) * np.clip((1 - X) / 0.08, 0, 1)
across = lambda Y: np.exp(-(Y / 0.32) ** 2) * 0.75 + np.exp(-(Y / 0.09) ** 2) * 0.35
write(light(256, 40, ends, across, ivory_core, ivory_edge), "beam-ivory")
write(light(256, 40, ends, across, (250, 240, 255), (160, 100, 255)), "beam-violet")
