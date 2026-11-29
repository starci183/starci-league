"""Build the StarCi League skill gallery (art/gallery/site/index.html + img/).

Usage: python art/gallery/build.py [out_dir]
Reads art/gallery/skills.json (regenerate with `npx tsx scripts/export-skill-data.ts`), docs/heroes/valbrand.md
(Valbrand's sheet has its own table format), the approved art in art/<hero>/final and art/items/*.
"""
import glob, html, json, os, re, sys
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "art", "gallery", "site")
os.chdir(ROOT)
os.makedirs(f"{OUT}/img", exist_ok=True)
files = []


def img(src, name, size):
    """Copy one image into the site as a small jpg, return its published path."""
    out = f"img/{name}.jpg"
    dst = f"{OUT}/{out}"
    if not os.path.exists(dst) or os.path.getmtime(dst) < os.path.getmtime(src):
        Image.open(src).convert("RGB").resize((size, size), Image.LANCZOS).save(dst, quality=84)
    files.append(out)
    return out


data = json.load(open("art/gallery/skills.json", encoding="utf-8"))
heroes = data["heroes"]


def valbrand_sheet(h):
    """Valbrand's sheet table is | Ô | Tên | Hiệu ứng |: fill the missing sheet fields from it."""
    rows = {}
    for line in open("docs/heroes/valbrand.md", encoding="utf-8"):
        m = re.match(r"\|\s*(Passive|Q|E|R)\s*\|\s*([^|]+?)\s*\|\s*(.+?)\s*\|\s*$", line)
        if m:
            rows[m.group(1)] = (m.group(2), m.group(3))
    if "Passive" in rows:
        h["passive"] = {"name": rows["Passive"][0], "effect": rows["Passive"][1]}
    for s in h["skills"]:
        if s["slot"] in rows and not s.get("sheet"):
            name, eff = rows[s["slot"]]
            speed = "**Quick khi bị nhắm** (hoặc chủ động trong lượt mình)" if s["speed"] == "quick" else "thường"
            s["sheet"] = {"name": name, "speed": speed, "mana": "{%s0}" % s["slot"].lower(), "target": "", "effect": eff}


for h in heroes:
    if h["id"] == "valbrand":
        valbrand_sheet(h)
    d = h["art"]["card"].split("/")[1]
    h["dir"] = d
    h["cardImg"] = img(h["art"]["card"], f"{d}-card", 560)
    h["passiveImg"] = img(h["art"]["passive"], f"{d}-p", 256) if h["art"].get("passive") else None
    for s in h["skills"]:
        paths = h["art"].get(s["slot"]) or []
        s["imgs"] = [img(p, f"{d}-{os.path.basename(p)[:-4]}", 256) for p in paths]
        if s.get("forms"):
            # match each form to its icon by name (Pyrra: Rattle Burst, Drum Shell)
            for f in s["forms"]:
                key = f["name"].lower().replace(" ", "-")
                f["img"] = next((i for i in s["imgs"] if key in i), s["imgs"][0] if s["imgs"] else None)
    h["otherImgs"] = [{"name": os.path.basename(p)[:-4], "src": img(p, f"{d}-{os.path.basename(p)[:-4]}", 256)}
                      for p in h["art"].get("other", [])]

items = {"Mảnh ghép": [], "Đồ hoàn chỉnh": []}
for it in data.get("items", []):
    if not os.path.exists(it["art"]):
        continue
    g = "components" if it["component"] else "combined"
    it["src"] = img(it["art"], f"item-{g}-{it['id']}", 200)
    items["Mảnh ghép" if it["component"] else "Đồ hoàn chỉnh"].append(it)
items["Thẻ hỗ trợ"] = [{"id": os.path.basename(p)[:-4], "name": os.path.basename(p)[:-4].replace("-", " "), "stats": {}, "effect": "", "balance": {}, "paramMeanings": {},
                       "src": img(p, f"item-support-{os.path.basename(p)[:-4]}", 200)}
                      for p in sorted(glob.glob("art/items/support/*.png")) if not p.endswith("-256.png")]
NAMES = {it["id"]: it["name"] for it in data.get("items", [])}

spells = []
for line in open("art/spells/BRIEF.md", encoding="utf-8"):
    m = re.match(r"\|\s*\d+\s*\|\s*([\w-]+)\s*\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|", line)
    if m and os.path.exists(f"art/spells/{m.group(1)}.png"):
        spells.append({"id": m.group(1), "name": m.group(2), "kind": m.group(3), "effect": m.group(4),
                       "src": img(f"art/spells/{m.group(1)}.png", f"spell-{m.group(1)}", 300)})

payload = {"itemNames": NAMES, "generated": data.get("generated"), "heroes": heroes, "items": items, "spells": spells}
tpl = open(os.path.join(ROOT, "art", "gallery", "template.html"), encoding="utf-8").read()
page = tpl.replace("/*DATA*/null", json.dumps(payload, ensure_ascii=False))
open(f"{OUT}/index.html", "w", encoding="utf-8").write(page)
json.dump(sorted(set(files)), open(f"{OUT}/files.json", "w"))
print(len(set(files)), "images,", len(page) // 1024, "KB page")
