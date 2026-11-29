import sys, os, io, json, concurrent.futures as cf
sys.path.insert(0, "art/tools")
os.environ["IMAGE_MODEL"] = "gpt-image-2.5-sunburst"; os.environ["NO_STYLE"] = "1"
import final_icons as fi
from PIL import Image
STYLE_REFS = "art/clasp/final/p-ancient-core.png,art/crab/final/q-flame-pipe.png"
PRE = ("Image 1 is the DESIGN reference: keep this exact item, its silhouette, shape, ornament, gems and angle. Images 2 and 3 are the"
       " ART STYLE of this game (approved skill icons): redraw the item in THEIR look. ")
POST = (" Style rules from images 2-3: smooth anime cel shading with clean line and big clean shapes, no gritty texture, no scratches;"
        " the background DARK, near-black at the corners, with only a soft glow of the item's hue right behind the item; the item lit"
        " by its own glow and a bright rim light, a glowing bright core (its gem or edge) as the brightest spot; one main hue plus a"
        " white-hot core, metal trims kept but not shiny gold everywhere. Keep the ornament but big and simple. One subject filling"
        " the square, no text, no frame, no border, no hand. Readable at 48px.")
jobs = json.load(open(sys.argv[1], encoding="utf-8"))
key = fi.api_key()
def run(j):
    out, slot, prompt = j
    os.makedirs(out, exist_ok=True)
    png = fi.edit(key, f"art/items/combined/{slot}.png," + STYLE_REFS, PRE + prompt + POST)
    im = Image.open(io.BytesIO(png)).convert("RGB")
    im.save(f"{out}/{slot}.png"); im.resize((256, 256), Image.LANCZOS).save(f"{out}/{slot}-256.png")
    return slot
with cf.ThreadPoolExecutor(6) as ex:
    for r in ex.map(run, jobs): print("ok", r)
