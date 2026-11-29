"""Redraw existing art in the locked anime concept (art/STYLE.md, "Concept chốt"), keeping each image's content.

Usage: python art/tools/restyle.py <jobs.json> [workers]
jobs.json: [{"src": "...", "out": "...", "kind": "card" | "icon"}, ...]. Writes <out>.png and <out>-256.png; skips an out that exists.
Uses gpt-image-2.5-sunburst with the image as CONTENT reference and a Lirien image as ART STYLE reference.
"""
import io, json, os, sys
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, os.path.dirname(__file__))
os.environ.setdefault("IMAGE_MODEL", "gpt-image-2.5-sunburst")
os.environ["NO_STYLE"] = "1"
from final_icons import api_key, edit
from PIL import Image

STYLE_REF = {"card": "art/lirien/final/card.jpg", "icon": "art/lirien/final/q-shard-bolt.png"}
PROMPT = {
    "card": ("Image 1 is a small blurry CONTENT reference (layout, colours, subject only): keep exactly the same character or creature (same species, it must not become a human"
             " if it is not one), the same pose, camera angle, crop, props, outfit and colours. Image 2 is the ART STYLE reference ONLY, never"
             " copy its character: redraw image 1 in exactly that clean anime illustration style: crisp clean lineart, smooth soft cel shading,"
             " soft gradients, simplified shapes, far less texture, rust and grime, no gritty realism, no chibi; creatures get a readable anime"
             " expression. Simple background: a plain dark backdrop in the main colour of image 1 with one soft glow behind the subject and a"
             " few small sparks, no smoke clouds, no scenery. Do NOT copy the rendering, brushwork, texture or lighting of image 1: repaint it"
             " from scratch so it looks like it belongs to the same set as image 2, not to image 1. No frame, no border, no text."),
    "icon": ("Image 1 is a small blurry CONTENT reference (layout, colours, subject only): keep exactly the same subject, composition, direction of motion and colours. Image 2 is"
             " the ART STYLE reference ONLY, never copy its subject: redraw image 1 as a skill or item icon in exactly that clean anime style:"
             " crisp clean shapes, soft cel shading, a soft luminous misty glow, simplified forms, little texture, no glossy metal realism,"
             " no photo realism. One subject on a diagonal, a dark one-colour background in the main colour of image 1, full bleed. No frame,"
             " no border, no text. Do NOT copy the rendering, brushwork, texture or lighting of image 1: repaint it from scratch so it looks"
             " like it belongs to the same icon set as image 2 (smooth, soft, airy, clean), not to image 1. Square."),
}

BLUR_DIR = os.path.join(os.environ.get("TEMP", "."), "restyle-blur")

def loosened(src):
    """The content image shrunk to 160 px and blurred, so the model keeps layout, colours and subject but must repaint the style."""
    from PIL import ImageFilter
    os.makedirs(BLUR_DIR, exist_ok=True)
    path = os.path.join(BLUR_DIR, src.replace("/", "_").replace("\\", "_") + ".jpg")
    Image.open(src).convert("RGB").resize((160, 160), Image.LANCZOS).filter(ImageFilter.GaussianBlur(1.2)).resize((512, 512)).save(path)
    return path

def run(job, key):
    out = job["out"]
    if os.path.exists(out + ".png"):
        return "skip " + out
    try:
        png = edit(key, f'{loosened(job["src"])},{STYLE_REF[job["kind"]]}', PROMPT[job["kind"]])
    except Exception as e:  # one failed image must not stop the batch
        return f"FAIL {out}: {e}"
    os.makedirs(os.path.dirname(out), exist_ok=True)
    im = Image.open(io.BytesIO(png)).convert("RGB")
    im.save(out + ".png"); im.resize((256, 256), Image.LANCZOS).save(out + "-256.png")
    return "ok " + out

if __name__ == "__main__":
    jobs = json.load(open(sys.argv[1], encoding="utf-8"))
    workers = int(sys.argv[2]) if len(sys.argv) > 2 else 4
    key = api_key()
    with ThreadPoolExecutor(workers) as pool:
        for line in pool.map(lambda j: run(j, key), jobs):
            print(line, flush=True)
