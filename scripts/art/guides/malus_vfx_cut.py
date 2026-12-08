"""Cuts Malus's painted VFX sheets (frames by malus_vfx_sheets.py) into the game's transparent sprites.
- solid sheets (flat magenta #FF00FF): alpha from the distance to magenta, colour un-mixed from the magenta.
- light sheets (pure black, drawn additively): alpha = brightness, colour un-premultiplied.
Each cell is inset a few px (no guide border survives), trimmed to its alpha box (+ margin, tiny specks ignored), faded over
its last px, and scaled so the long side is at most 512 (strips 1024). Writes <out>/<name>.png (+ a Cocos .meta with a fresh
uuid when missing, settings as resources/vfx/lirien/shard.png.meta) and prints every sprite's size.
Usage: python scripts/art/guides/malus_vfx_cut.py <vfx_dir> <sheet> <out_dir> [name=out_name ...]
  every cell of <sheet> is written unless name=... pairs are given (then only those, renamed)."""
import json
import os
import sys
import uuid

import numpy as np
from PIL import Image

VFX, SHEET, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
PICK = dict(a.split("=") for a in sys.argv[4:])
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
TEMPLATE = json.load(open(os.path.join(ROOT, "cocos/assets/resources/vfx/lirien/shard.png.meta")))
spec = json.load(open(os.path.join(VFX, "sheets.json")))[SHEET]
os.makedirs(OUT, exist_ok=True)


def solid_alpha(rgb):
    mag = np.array([255, 0, 255], np.float32)
    d = np.linalg.norm(rgb - mag, axis=2)
    a = np.clip((d - 60) / 90, 0, 1)
    a3 = a[..., None]
    col = np.where(a3 > 0.02, (rgb - (1 - a3) * mag) / np.maximum(a3, 0.02), 0)
    return np.clip(col, 0, 255), a


def light_alpha(rgb):
    a = rgb.max(axis=2) / 255.0
    a = np.clip((a - 0.04) / 0.96, 0, 1)
    col = np.where(a[..., None] > 0.01, rgb / np.maximum(rgb.max(axis=2, keepdims=True), 1) * 255, 0)
    return np.clip(col, 0, 255), a


def meta(name, uid):
    m = json.loads(json.dumps(TEMPLATE))
    m["uuid"] = uid
    sub = m["subMetas"].pop("6c48a")
    sub["uuid"] = f"{uid}@6c48a"
    sub["displayName"] = name
    sub["userData"]["imageUuidOrDatabaseUri"] = uid
    sub["userData"]["wrapModeS"] = sub["userData"]["wrapModeT"] = "clamp-to-edge"
    m["subMetas"]["6c48a"] = sub
    m["userData"]["redirect"] = f"{uid}@6c48a"
    return m


im = np.asarray(Image.open(os.path.join(VFX, f"{SHEET}.png")).convert("RGB").resize((1536, 1024), Image.LANCZOS), np.float32)
GREY = SHEET == "grey"


def grey_alpha(rgb):
    """Greyscale pieces keep their VALUE in rgb (the gradient map reads it); alpha rises fast from black."""
    v = rgb.max(axis=2) / 255.0
    a = np.clip((v - 0.03) / 0.35, 0, 1)
    return np.repeat((np.clip(v, 0, 1) * 255)[..., None], 3, axis=2), a


col, alpha = (grey_alpha if GREY else solid_alpha if spec["kind"] == "solid" else light_alpha)(im)
info = {}
for cell in spec["cells"]:
    name = cell["name"]
    if PICK and name not in PICK:
        continue
    out_name = PICK.get(name, name)
    x0, y0, x1, y1 = cell["box"]
    ins = 8
    x0, y0, x1, y1 = x0 + ins, y0 + ins, x1 - ins, y1 - ins
    a = alpha[y0:y1, x0:x1].copy()
    c = col[y0:y1, x0:x1]
    # bbox over rows/columns holding a real amount of paint (ignores specks and faint haze)
    thr = 0.25 if spec["kind"] == "solid" else 0.08
    rows = np.where((a > thr).sum(1) > 3)[0]
    cols = np.where((a > thr).sum(0) > 3)[0]
    if not len(rows) or not len(cols):
        print("EMPTY", name)
        continue
    m = 10
    if cell["hint"] == "tile":
        cols = np.array([0, a.shape[1] - 1])
        m = 0
    r0, r1 = max(0, rows[0] - m), min(a.shape[0], rows[-1] + m + 1)
    c0, c1 = max(0, cols[0] - m), min(a.shape[1], cols[-1] + m + 1)
    a, c = a[r0:r1, c0:c1], c[r0:r1, c0:c1]
    h, w = a.shape
    ramp = np.minimum.outer(np.minimum(np.arange(h), np.arange(h)[::-1]), np.minimum(np.arange(w), np.arange(w)[::-1]))
    if cell["hint"] == "tile":
        # fade only top and bottom; make the strip seamless by cross-fading its last 10% into its first
        a = a * np.clip(np.minimum(np.arange(h), np.arange(h)[::-1]) / 6.0, 0, 1)[:, None]
        o = w // 10
        k = np.linspace(0, 1, o)[None, :]
        a2, c2 = a.copy(), c.copy()
        a2[:, :o] = a[:, w - o:] * (1 - k) + a[:, :o] * k
        c2[:, :o] = c[:, w - o:] * (1 - k[..., None]) + c[:, :o] * k[..., None]
        a, c = a2[:, : w - o], c2[:, : w - o]
        h, w = a.shape
    else:
        a = a * np.clip(ramp / 6.0, 0, 1)
    img = Image.fromarray(np.dstack([c, a * 255]).astype(np.uint8), "RGBA")
    cap = 1024 if cell["hint"] in ("strip", "tile") else 512
    s = min(1.0, cap / max(w, h))
    W2, H2 = max(8, int(round(w * s / 2)) * 2), max(8, int(round(h * s / 2)) * 2)
    img = img.resize((W2, H2), Image.LANCZOS)
    out = os.path.join(OUT, f"{out_name}.png")
    img.save(out)
    info[out_name] = [W2, H2]
    if not os.path.exists(out + ".meta"):
        json.dump(meta(out_name, str(uuid.uuid4())), open(out + ".meta", "w"), indent=2)
dir_meta = OUT.rstrip("/\\") + ".meta"
if not os.path.exists(dir_meta):
    d = json.load(open(os.path.join(ROOT, "cocos/assets/resources/vfx/lirien.meta")))
    d["uuid"] = str(uuid.uuid4())
    json.dump(d, open(dir_meta, "w"), indent=2)
print(json.dumps(info))
