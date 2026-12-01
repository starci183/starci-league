"""Turns Aurelle's painted VFX sprites (light painted on pure black, art/style-test/heroes/aurelle/vfx/sprites/<slot>-<name>.png)
into the transparent PNGs the code performs (cocos/assets/resources/vfx/aurelle/<name>.png): alpha = the light's brightness
(max channel), colour un-premultiplied, resized to its power-of-two-ish size, pointing RIGHT as painted. Writes a Cocos .meta
for each new file (image importer, texture type, as the lirien sprites), keeping an existing meta's uuid.
Usage: python scripts/art/guides/aurelle_sprites.py"""
import json
import os
import uuid

import numpy as np
from PIL import Image

SRC = "art/style-test/heroes/aurelle/vfx/sprites"
DST = "cocos/assets/resources/vfx/aurelle"
SIZES = {"mote": (64, 64), "star": (256, 256), "glow": (256, 256), "ribbon": (512, 128), "ward": (256, 128),
         "orb": (128, 128), "tail": (512, 128), "burst": (256, 256), "sun": (256, 256), "beam": (1024, 128), "flare": (256, 256)}
SLOT = {"mote": "p", "star": "p", "glow": "p", "ribbon": "q", "ward": "q", "orb": "e", "tail": "e", "burst": "e",
        "sun": "r", "beam": "r", "flare": "r"}


def meta_for(path, name):
    mp = path + ".meta"
    uid = json.load(open(mp))["uuid"] if os.path.exists(mp) else str(uuid.uuid4())
    m = {"ver": "1.0.27", "importer": "image", "imported": True, "uuid": uid, "files": [".json", ".png"],
         "subMetas": {"6c48a": {"importer": "texture", "uuid": f"{uid}@6c48a", "displayName": name, "id": "6c48a", "name": "texture",
                                "userData": {"wrapModeS": "clamp-to-edge", "wrapModeT": "clamp-to-edge", "minfilter": "linear",
                                             "magfilter": "linear", "mipfilter": "none", "anisotropy": 0, "isUuid": True,
                                             "imageUuidOrDatabaseUri": uid, "visible": False},
                                "ver": "1.0.22", "imported": True, "files": [".json"], "subMetas": {}}},
         "userData": {"type": "texture", "fixAlphaTransparencyArtifacts": False, "hasAlpha": True, "redirect": f"{uid}@6c48a"}}
    json.dump(m, open(mp, "w"), indent=2)


os.makedirs(DST, exist_ok=True)
if not os.path.exists(DST + ".meta"):
    json.dump({"ver": "1.2.0", "importer": "directory", "imported": True, "uuid": str(uuid.uuid4()), "files": [], "subMetas": {},
               "userData": {}}, open(DST + ".meta", "w"), indent=2)
for name, size in SIZES.items():
    src = os.path.join(SRC, f"{SLOT[name]}-{name}.png")
    if not os.path.exists(src):
        print("missing", src)
        continue
    im = Image.open(src).convert("RGB")
    # fit the painted aspect into the target box (centre crop of the longer side when the painter's canvas is wider/taller)
    tw, th = size
    w, h = im.size
    if w / h > tw / th:
        nw = int(h * tw / th)
        im = im.crop(((w - nw) // 2, 0, (w - nw) // 2 + nw, h))
    else:
        nh = int(w * th / tw)
        im = im.crop((0, (h - nh) // 2, w, (h - nh) // 2 + nh))
    a = np.array(im.resize(size, Image.LANCZOS)).astype(np.float32) / 255
    a = np.where(a < 0.035, 0, a)  # the painter's black is rarely exactly 0: clip the floor
    alpha = a.max(2)
    rgb = np.where(alpha[..., None] > 0, a / np.maximum(alpha[..., None], 1e-6), 0)
    # fade the outermost 4 px so no edge of the box ever shows
    yy, xx = np.mgrid[0:size[1], 0:size[0]]
    edge = np.minimum.reduce([xx, yy, size[0] - 1 - xx, size[1] - 1 - yy]) / 4.0
    alpha = alpha * np.clip(edge, 0, 1)
    out = np.dstack([rgb, alpha])
    path = os.path.join(DST, name + ".png")
    Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8), "RGBA").save(path)
    meta_for(path, name)
    print("sprite", path, size)
