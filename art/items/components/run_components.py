import sys, os, io, json, concurrent.futures as cf
sys.path.insert(0, "art/tools")
os.environ["IMAGE_MODEL"] = "gpt-image-2.5-sunburst"; os.environ["NO_STYLE"] = "1"
import final_icons as fi
from PIL import Image
STYLE_REFS = "art/items/combined/vo_cuc_kiem.png,art/items/combined/quy_thu.png,art/items/combined/tim_bang.png"
PRE = ("Images 1-3 are approved ITEM icons of this game, ART STYLE references only: draw a new item icon in exactly their look,"
       " do not copy their subjects. ")
POST = (" Style rules from the references: smooth anime cel shading with clean line and big clean shapes, no gritty texture, no scratches;"
        " the background DARK, near-black at the corners, with only a soft glow of the item's hue right behind the item; the item lit"
        " by its own glow and a bright rim light, a glowing bright core (its gem or edge) as the brightest spot; one main hue plus a"
        " white-hot core, metal trims kept but not shiny gold everywhere. This is a BASIC component, simpler than the references: one solid well-made object in real materials (steel, wood, leather, cloth, crystal) with a few clean metal trims, the object HUGE and close-up on a diagonal, NO flames or aura wrapping the object, the glow only behind it. One subject filling"
        " the square, no text, no frame, no border, no hand. Readable at 48px.")
jobs = json.load(open(sys.argv[1], encoding="utf-8"))
key = fi.api_key()
def run(j):
    out, slot, prompt = j
    os.makedirs(out, exist_ok=True)
    png = fi.edit(key, STYLE_REFS, PRE + prompt + POST)
    im = Image.open(io.BytesIO(png)).convert("RGB")
    im.save(f"{out}/{slot}.png"); im.resize((256, 256), Image.LANCZOS).save(f"{out}/{slot}-256.png")
    return slot
with cf.ThreadPoolExecutor(6) as ex:
    for r in ex.map(run, jobs): print("ok", r)
