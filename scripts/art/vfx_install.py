"""Installs cut VFX pieces into the game: copies cut-<name>.png to cocos/assets/resources/vfx/<dir>/<name>.png and writes a Cocos .meta with a
fresh uuid when missing (settings as resources/vfx/lirien/shard.png.meta, clamp-to-edge).
Usage: python scripts/art/vfx_install.py <work_dir_with_cut-*.png> <dir_under_resources_vfx>   e.g. ... solenne-vc"""
import glob, json, os, shutil, sys, uuid

work, name = sys.argv[1], sys.argv[2]
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
TEMPLATE = json.load(open(os.path.join(ROOT, "cocos/assets/resources/vfx/lirien/shard.png.meta")))
out = os.path.join(ROOT, "cocos/assets/resources/vfx", name)
os.makedirs(out, exist_ok=True)
for f in sorted(glob.glob(os.path.join(work, "cut-*.png"))):
    n = os.path.basename(f)[4:-4]
    dst = os.path.join(out, n + ".png")
    shutil.copyfile(f, dst)
    if os.path.exists(dst + ".meta"):
        continue
    uid = str(uuid.uuid4())
    m = json.loads(json.dumps(TEMPLATE))
    m["uuid"] = uid
    sub = m["subMetas"].pop("6c48a")
    sub["uuid"] = f"{uid}@6c48a"
    sub["displayName"] = n
    sub["userData"]["imageUuidOrDatabaseUri"] = uid
    sub["userData"]["wrapModeS"] = sub["userData"]["wrapModeT"] = "clamp-to-edge"
    m["subMetas"]["6c48a"] = sub
    m["userData"]["redirect"] = f"{uid}@6c48a"
    json.dump(m, open(dst + ".meta", "w"), indent=2)
    print("installed", dst)
