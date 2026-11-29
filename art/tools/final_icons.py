"""Redraw approved skill-icon sketches as final icons with gpt-image-2.6-sunburst.

Usage: python art/tools/final_icons.py <hero> <slot>=<sketch.jpg>=<prompt> ...
Reads OPENAI_API_KEY from the user environment. Writes art/<hero>/final/<slot>.png and a 256px copy.
"""
import base64, json, os, subprocess, sys, urllib.request, uuid

def api_key():
    k = os.environ.get("OPENAI_API_KEY")
    if k:
        return k
    out = subprocess.run(["powershell", "-NoProfile", "-Command", "[Environment]::GetEnvironmentVariable('OPENAI_API_KEY','User')"],
                         capture_output=True, text=True)
    return out.stdout.strip()

STYLE = (" Final polished MOBA ability ICON in the style of League of Legends ability icons: keep the exact subject and layout of the attached"
         " sketch, hand-painted, one bold subject filling the square, glowing bright core, dark background fading at the corners, readable at 64px,"
         " no frame, no border, no text. Square.")

def edit(key, image_path, prompt):
    b = uuid.uuid4().hex
    parts = []
    def field(n, v):
        parts.append(f'--{b}\r\nContent-Disposition: form-data; name="{n}"\r\n\r\n{v}\r\n'.encode())
    # IMAGE_MODEL picks another model for a side-by-side test; NO_STYLE=1 sends the prompt alone (the reference is a card, not a sketch).
    model = os.environ.get("IMAGE_MODEL", "gpt-image-2.6-sunburst")
    suffix = "" if os.environ.get("NO_STYLE") else STYLE
    field("model", model); field("prompt", prompt + suffix); field("size", "1024x1024"); field("quality", "medium")
    # Several references are separated by commas: the first is the character, the rest are style references.
    for i, path in enumerate(image_path.split(",")):
        data = open(path, "rb").read()
        parts.append(f'--{b}\r\nContent-Disposition: form-data; name="image[]"; filename="ref{i}.jpg"\r\nContent-Type: image/jpeg\r\n\r\n'.encode() + data + b"\r\n")
    parts.append(f"--{b}--\r\n".encode())
    req = urllib.request.Request("https://api.openai.com/v1/images/edits", data=b"".join(parts),
                                 headers={"Authorization": f"Bearer {key}", "Content-Type": f"multipart/form-data; boundary={b}"})
    with urllib.request.urlopen(req, timeout=300) as r:
        body = json.load(r)
        # The token usage is what the call is billed on; print it so each render's cost can be worked out.
        print("usage", model, json.dumps(body.get("usage")))
        return base64.b64decode(body["data"][0]["b64_json"])

if __name__ == "__main__":
    from PIL import Image
    import io
    hero, jobs = sys.argv[1], sys.argv[2:]
    # OUT_DIR keeps test renders away from the approved finals.
    key = api_key(); out = os.environ.get("OUT_DIR", f"art/{hero}/final"); os.makedirs(out, exist_ok=True)
    for job in jobs:
        slot, sketch, prompt = job.split("=", 2)
        png = edit(key, sketch, prompt)
        im = Image.open(io.BytesIO(png)).convert("RGB")
        im.save(f"{out}/{slot}.png"); im.resize((256, 256), Image.LANCZOS).save(f"{out}/{slot}-256.png")
        print("ok", slot)
