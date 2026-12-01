"""Writes Cocos image .meta files for Mirri's VFX sprites that lack one (same importer settings as resources/vfx/lirien/*.meta,
a fresh uuid each), so resources.load("vfx/mirri/<name>") finds them before the editor re-imports. Existing metas are kept.
Usage: python scripts/art/guides/mirri_metas.py"""
import json
import os
import uuid

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
SPR = os.path.join(ROOT, "cocos/assets/resources/vfx/mirri")
TEMPLATE = json.load(open(os.path.join(ROOT, "cocos/assets/resources/vfx/lirien/shard.png.meta")))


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


for f in sorted(os.listdir(SPR)):
    if f.endswith(".png") and not os.path.exists(os.path.join(SPR, f + ".meta")):
        json.dump(meta(f[:-4], str(uuid.uuid4())), open(os.path.join(SPR, f + ".meta"), "w"), indent=2)
        print("meta", f)
dir_meta = SPR + ".meta"
if not os.path.exists(dir_meta):
    lir = json.load(open(os.path.join(ROOT, "cocos/assets/resources/vfx/lirien.meta")))
    lir["uuid"] = str(uuid.uuid4())
    json.dump(lir, open(dir_meta, "w"), indent=2)
    print("meta dir")
