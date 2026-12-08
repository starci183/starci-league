"""Build the StarCi League hero gallery page (card, 4 skill icons, 5 VFX clips per hero) into an output folder.
Usage: python scripts/art/gallery_build.py <out_dir>
Writes <out_dir>/index.html, img/*.jpg, clip/*.mp4 and files.json (published path -> source) for the Artifact tool.
Clips are looked up per hero in CLIPS below; a missing clip shows as "đang làm"."""
import json, os, shutil, sys
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = sys.argv[1]
H = "art/style-test/heroes"

HEROES = [  # (id, art dir, name, role, colour)
    ("malus", "malus", "Malus, the Orchard Warden", "Trợ thủ", "#e8b04a"),
    ("krillmaw", "krillmaw", "Krillmaw, the Bubble Gunner", "Xạ thủ", "#3fc9c0"),
    ("ravessa", "ravessa", "Ravessa, the Emerald Blade", "Sát thủ", "#3fbf86"),
    ("borvik", "borvik", "Borvik, the Glacier Bear", "Đỡ đòn", "#8fc4f0"),
    ("lirien", "lirien", "Lirien, the Crystal Queen", "Pháp sư", "#b58cf0"),
    ("aurelle", "aurelle", "Aurelle, the Light Scholar", "Pháp sư", "#f2c46b"),
    ("brannoch", "brannoch", "Brannoch, the Woodcutter", "Đấu sĩ", "#e08a4a"),
    ("cinderclaw", "crab", "Cinderclaw, the Scrap Hermit", "Pháp sư", "#f07a3a"),
    ("clasp", "clasp", "Clasp, the Brass Golem", "Đỡ đòn", "#4fd6c8"),
    ("kaszhra", "kaszhra", "Kaszhra, the Leaf Reaper", "Sát thủ", "#9ad84a"),
    ("mirri", "mirri", "Mirri, the Looking-Glass Witch", "Pháp sư", "#b06ae8"),
    ("mordrek", "mordrek", "Mordrek, the Gravedigger", "Đấu sĩ", "#5fe0b8"),
    ("noctua", "noctua", "Noctua, the Moth Lantern", "Đấu sĩ", "#f0c060"),
    ("orrund", "orrund", "Orrund, the Living Mountain", "Đỡ đòn", "#e0a050"),
    ("pyrra", "pyrra", "Pyrra, the Mad Gunner", "Xạ thủ", "#f08a3a"),
    ("rinka", "rinka", "Rinka, the Spirit Fox", "Pháp sư", "#e8504a"),
    ("sangrath", "sangrath", "Sangrath, the Blood Blade", "Đấu sĩ", "#e04050"),
    ("seluna", "seluna", "Seluna, the Starhealer", "Trợ thủ", "#a89cf0"),
    ("solenne", "solenne", "Solenne, the Dawn Shield", "Đỡ đòn", "#f0a070"),
    ("sylvaren", "sylvaren", "Sylvaren, the Greenwood Archer", "Xạ thủ", "#7fd04a"),
    ("tiffany", "tiffany", "Tiffany, the Pop Star", "Trợ thủ", "#4fd8d0"),
    ("valbrand", "valbrand", "Valbrand, the Iron Vanguard", "Đấu sĩ", "#6a9cf0"),
    ("velothur", "velothur", "Velothur, the Abyss Gazer", "Pháp sư", "#f0a030"),
    ("zephyra", "zephyra", "Zephyra, the Gale Sylph", "Trợ thủ", "#8fe8c8"),
    ("velvette", "velvette", "Velvette, the Tavern Queen", "Trợ thủ", "#d8405a"),
]
SLOTS = [("basic", "Đánh thường"), ("p", "Nội tại"), ("q", "Q"), ("e", "E"), ("r", "R")]
# explicit clip sources; everything else: <H>/<id>/vfx/v-concept/clips/<id>-<slot>.mp4
CLIPS = {
    "malus": {s: f"{H}/malus/vfx/v5/clips/{s}.mp4" for s in ["basic", "p", "q", "e", "r"]},
    "krillmaw": {"basic": f"{H}/krillmaw/vfx/v3/clips-bomb/krillmaw-v3.mp4", "p": f"{H}/krillmaw/vfx/v3/clips/krillmaw-v3-p.mp4",
                 "q": f"{H}/krillmaw/vfx/v3/clips-water/krillmaw-v3-water-q.mp4", "e": f"{H}/krillmaw/vfx/v3/clips-water/krillmaw-v3-water-e.mp4",
                 "r": f"{H}/krillmaw/vfx/v3/clips-water/krillmaw-v3-water-r.mp4"},
}


def icon_file(art, slot):
    d = f"{ROOT}/art/{art}/final"
    for n in sorted(os.listdir(d)):
        if n.endswith(".png") and not n.endswith("-256.png") and (n.startswith(slot + "-") or (slot == "p" and n.startswith("passive-"))):
            return f"{d}/{n}"
    return None


files = {}
os.makedirs(f"{OUT}/img", exist_ok=True); os.makedirs(f"{OUT}/clip", exist_ok=True)
for sub in ("img", "clip"):
    for n in os.listdir(f"{OUT}/{sub}"): os.remove(f"{OUT}/{sub}/{n}")
cards = []
for hid, art, name, role, col in HEROES:
    card = f"{ROOT}/art/{art}/final/card.jpg"
    if not os.path.exists(card): continue
    Image.open(card).convert("RGB").resize((420, 420), Image.LANCZOS).save(f"{OUT}/img/{hid}-card.jpg", quality=84)
    files[f"img/{hid}-card.jpg"] = f"img/{hid}-card.jpg"
    icons = []
    for s in "pqer":
        f = icon_file(art, s)
        if f:
            Image.open(f).convert("RGB").resize((192, 192), Image.LANCZOS).save(f"{OUT}/img/{hid}-{s}.jpg", quality=86)
            files[f"img/{hid}-{s}.jpg"] = f"img/{hid}-{s}.jpg"; icons.append(s)
    vids = {}
    for s, _ in SLOTS:
        src = CLIPS.get(hid, {}).get(s, f"{H}/{hid}/vfx/v-concept/clips/{hid}-{s}.mp4")
        if os.path.exists(f"{ROOT}/{src}"):
            shutil.copy2(f"{ROOT}/{src}", f"{OUT}/clip/{hid}-{s}.mp4"); files[f"clip/{hid}-{s}.mp4"] = f"clip/{hid}-{s}.mp4"; vids[s] = True
    cards.append((hid, name, role, col, icons, vids))

done = sum(1 for c in cards if len(c[5]) == 5)
sec = []
for hid, name, role, col, icons, vids in cards:
    title, sub = (name.split(", ") + [""])[:2]
    ic = "".join(f'<figure class="ic"><img src="img/{hid}-{s}.jpg" alt="{title} {s.upper()}" loading="lazy" width="96" height="96"><figcaption>{"P" if s=="p" else s.upper()}</figcaption></figure>' for s in icons)
    vv = "".join(
        (f'<figure class="clip"><video src="clip/{hid}-{s}.mp4" controls muted playsinline preload="none"></video><figcaption>{lab}</figcaption></figure>'
         if vids.get(s) else f'<figure class="clip todo"><div class="ph">đang làm</div><figcaption>{lab}</figcaption></figure>') for s, lab in SLOTS)
    state = "đủ 5 clip" if len(vids) == 5 else f"{len(vids)}/5 clip"
    sec.append(f'''<section class="hero" id="{hid}" style="--hc:{col}">
  <img class="card" src="img/{hid}-card.jpg" alt="{title}" loading="lazy" width="210" height="210">
  <div class="body">
    <header><h2>{title}</h2><p class="sub">{sub} · {role}</p><span class="state{' ok' if len(vids)==5 else ''}">{state}</span></header>
    <div class="icons">{ic}</div>
    <div class="clips">{vv}</div>
  </div>
</section>''')

html = f'''<title>StarCi League Heroes</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cinzel:wght@600;700&family=Be+Vietnam+Pro:wght@400;500;600&display=swap">
<style>
/* Layout: one row per hero, card at left, icons then 5 VFX clips; dark tavern-table ground, hero colour as the only accent */
:root {{ --bg:#0e1117; --panel:#161b24; --line:#262e3b; --fg:#e9e4d8; --muted:#9aa3b2; --gold:#d8b36a;
  --display:"Cinzel", Georgia, serif; --text:"Be Vietnam Pro", system-ui, sans-serif; color-scheme: dark; }}
@media (prefers-color-scheme: light) {{ :root:not([data-theme="dark"]) {{ --bg:#f3efe6; --panel:#fffdf8; --line:#ddd5c4; --fg:#1d1a14; --muted:#6b6457; --gold:#8a6a22; color-scheme: light; }} }}
:root[data-theme="light"] {{ --bg:#f3efe6; --panel:#fffdf8; --line:#ddd5c4; --fg:#1d1a14; --muted:#6b6457; --gold:#8a6a22; color-scheme: light; }}
body {{ background:var(--bg); color:var(--fg); font-family:var(--text); font-size:15px; line-height:1.5;
  padding-left:max(16px, env(safe-area-inset-left, 0px)); padding-right:max(16px, env(safe-area-inset-right, 0px)); padding-block:28px 48px; }}
.wrap {{ max-width:1180px; margin:0 auto; display:grid; gap:18px; }}
.top h1 {{ font-family:var(--display); font-size:clamp(26px, 4vw, 40px); margin:0; letter-spacing:.02em; text-wrap:balance; }}
.top p {{ margin:.3rem 0 0; color:var(--muted); max-width:65ch; }}
.top .count {{ color:var(--gold); font-variant-numeric:tabular-nums; }}
nav {{ display:flex; flex-wrap:wrap; gap:6px; }}
nav a {{ color:var(--muted); text-decoration:none; font-size:13px; padding:3px 9px; border:1px solid var(--line); border-radius:999px; }}
nav a:hover, nav a:focus-visible {{ color:var(--fg); border-color:var(--gold); outline:none; }}
.hero {{ display:grid; grid-template-columns:210px minmax(0,1fr); gap:18px; padding:16px; background:var(--panel);
  border:1px solid var(--line); border-left:3px solid var(--hc); border-radius:10px; }}
.card {{ width:210px; height:210px; object-fit:cover; border-radius:8px; max-width:100%; }}
.body {{ display:grid; gap:12px; min-width:0; }}
header {{ display:flex; flex-wrap:wrap; align-items:baseline; gap:4px 12px; }}
h2 {{ font-family:var(--display); font-size:22px; margin:0; color:var(--hc); }}
.sub {{ margin:0; color:var(--muted); }}
.state {{ margin-left:auto; font-size:12px; letter-spacing:.06em; text-transform:uppercase; color:var(--muted); border:1px solid var(--line); border-radius:999px; padding:1px 9px; }}
.state.ok {{ color:var(--hc); border-color:var(--hc); }}
.icons {{ display:flex; flex-wrap:wrap; gap:10px; }}
.ic {{ margin:0; display:grid; gap:2px; justify-items:center; }}
.ic img {{ width:96px; height:96px; border-radius:8px; }}
figcaption {{ font-size:12px; color:var(--muted); letter-spacing:.05em; }}
.clips {{ display:grid; grid-template-columns:repeat(5, minmax(0,1fr)); gap:10px; }}
.clip {{ margin:0; display:grid; gap:4px; min-width:0; }}
.clip video, .ph {{ width:100%; aspect-ratio:16/9; background:#000; border-radius:6px; max-width:100%; }}
.ph {{ display:grid; place-items:center; color:var(--muted); font-size:12px; background:var(--bg); border:1px dashed var(--line); }}
@media (max-width: 860px) {{ .clips {{ grid-template-columns:repeat(2, minmax(0,1fr)); }} }}
@media (max-width: 560px) {{ .hero {{ grid-template-columns:1fr; }} .card {{ width:100%; height:auto; aspect-ratio:1; }} .state {{ margin-left:0; }} }}
</style>
<div class="wrap">
  <div class="top"><h1>StarCi League · Tướng</h1>
    <p>Card, 4 icon chiêu và 5 clip VFX (đánh thường, nội tại, Q, E, R) của từng tướng, theo concept chốt ngày 02/12/2026. <span class="count">{done}/{len(cards)} tướng đủ clip.</span></p></div>
  <nav>{"".join(f'<a href="#{c[0]}">{c[1].split(",")[0]}</a>' for c in cards)}</nav>
  {"".join(sec)}
</div>
'''
open(f"{OUT}/index.html", "w", encoding="utf-8").write(html)
json.dump(files, open(f"{OUT}/files.json", "w"), indent=0)
print(len(files), "files;", done, "heroes complete")
