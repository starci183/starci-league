import sys, os, io, json, concurrent.futures as cf
sys.path.insert(0, "art/tools")
os.environ["IMAGE_MODEL"] = "gpt-image-2.5-sunburst"; os.environ["NO_STYLE"] = "1"
import final_icons as fi
from PIL import Image
REF = r"C:/Users/Hi/AppData/Local/Temp/claude/6b255f57ab50a486/ee9e3b3e-dbba-4244-99b2-6897300226da/scratchpad/refs/quy_thu.png,C:/Users/Hi/AppData/Local/Temp/claude/6b255f57ab50a486/ee9e3b3e-dbba-4244-99b2-6897300226da/scratchpad/refs/mat_na_liandry.png"
PRE = ("Images 1 and 2 are ART STYLE references only, two item icons of this game that the owner approved: match how they draw an"
       " ITEM: one solid object rendered in real materials, big clean shapes, anime cel shading with clean line, the object the hero of"
       " the image and the effect small and secondary. Do NOT copy their subjects or colours. Draw a square MOBA ITEM ICON of: ")
POST = (" Composition like a fantasy RPG / MOBA item icon: the object HUGE and close-up, filling the square and slightly cropped by the"
        " edges, on a diagonal, lit by one strong light with a bright rim. Solid materials (steel, gold, leather, bone, wood, gem), no"
        " neon outline, no flames or aura wrapping the object unless asked. Background: a rich painted gradient of the given colour with"
        " a soft swash of light behind the object, darker at the corners but not black. Decorated like a LEGENDARY item: bold ornament"
        " readable at icon size: gold or silver trims, inlaid gems, carved scroll, wing, flame or thorn motifs, a decorative inlay"
        " running along the blade or plate, a distinctive silhouette; ornament big and clean, never tiny noise. No text, no letters, no frame, no border, no character, no hand. Readable at 48px.")
jobs = json.load(open(sys.argv[1], encoding="utf-8"))
key = fi.api_key()
def run(j):
    out, slot, prompt = j
    os.makedirs(out, exist_ok=True)
    png = fi.edit(key, REF, PRE + prompt + POST)
    im = Image.open(io.BytesIO(png)).convert("RGB")
    im.save(f"{out}/{slot}.png"); im.resize((256, 256), Image.LANCZOS).save(f"{out}/{slot}-256.png")
    return slot
with cf.ThreadPoolExecutor(6) as ex:
    for r in ex.map(run, jobs): print("ok", r)
