"""Cuts the painted status icon sheet (3x3 cells on flat magenta, Codex; docs/VFX.md "Luật trình bày trạng thái") into square
transparent icons cocos/assets/resources/status/<name>.png (128 px) with a Cocos .meta each when missing.
Usage: python scripts/art/guides/status_icons_cut.py <icons.png>"""
import json
import os
import sys
import uuid

import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
OUT = os.path.join(ROOT, "cocos/assets/resources/status")
NAMES = ["stun", "silence", "root", "blind", "charm", "frost", "shadow", "pest", "apple"]
TEMPLATE = json.load(open(os.path.join(ROOT, "cocos/assets/resources/vfx/lirien/shard.png.meta")))
os.makedirs(OUT, exist_ok=True)
im = np.asarray(Image.open(sys.argv[1]).convert("RGB").resize((1536, 1024), Image.LANCZOS), np.float32)
mag = np.array([255, 0, 255], np.float32)
a = np.clip((np.linalg.norm(im - mag, axis=2) - 60) / 90, 0, 1)
col = np.clip(np.where(a[..., None] > 0.02, (im - (1 - a[..., None]) * mag) / np.maximum(a[..., None], 0.02), 0), 0, 255)
for i, name in enumerate(NAMES):
    x0, y0 = (i % 3) * 512 + 8, (i // 3) * 341 + 8
    x1, y1 = x0 + 512 - 16, y0 + 341 - 16
    ca, cc = a[y0:y1, x0:x1], col[y0:y1, x0:x1]
    rows = np.where((ca > 0.3).sum(1) > 2)[0]
    cols = np.where((ca > 0.3).sum(0) > 2)[0]
    r0, r1, c0, c1 = rows[0], rows[-1] + 1, cols[0], cols[-1] + 1
    side = max(r1 - r0, c1 - c0) + 12
    sq = np.zeros((side, side, 4), np.float32)
    oy, ox = (side - (r1 - r0)) // 2, (side - (c1 - c0)) // 2
    sq[oy:oy + r1 - r0, ox:ox + c1 - c0, :3] = cc[r0:r1, c0:c1]
    sq[oy:oy + r1 - r0, ox:ox + c1 - c0, 3] = ca[r0:r1, c0:c1] * 255
    out = os.path.join(OUT, f"{name}.png")
    Image.fromarray(sq.astype(np.uint8), "RGBA").resize((128, 128), Image.LANCZOS).save(out)
    if not os.path.exists(out + ".meta"):
        u = str(uuid.uuid4())
        m = json.loads(json.dumps(TEMPLATE))
        m["uuid"] = u
        sub = m["subMetas"].pop("6c48a")
        sub.update({"uuid": f"{u}@6c48a", "displayName": name})
        sub["userData"]["imageUuidOrDatabaseUri"] = u
        sub["userData"]["wrapModeS"] = sub["userData"]["wrapModeT"] = "clamp-to-edge"
        m["subMetas"]["6c48a"] = sub
        m["userData"]["redirect"] = f"{u}@6c48a"
        json.dump(m, open(out + ".meta", "w"), indent=2)
d = OUT + ".meta"
if not os.path.exists(d):
    lir = json.load(open(os.path.join(ROOT, "cocos/assets/resources/vfx/lirien.meta")))
    lir["uuid"] = str(uuid.uuid4())
    json.dump(lir, open(d, "w"), indent=2)
print("ok", NAMES)
