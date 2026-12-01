"""Claude's exact composition of Mirri's icons and VFX sprites from Codex-painted UNITS (owner 2026-11-30):
- every radial/bilateral/repeated piece is ONE painted unit placed as exact rotated/mirrored/translated copies by code;
- every icon background is ONE flat colour (BG below), the same on all 4 icons; only the subject's own glow sits over it.
Units: art/style-test/heroes/mirri/units/ (emissive ones on black = light; solid ones with alpha). Frames: icons-v2/*-guide.json.

Usage: python scripts/art/guides/mirri_compose.py <p|q|e|r|sprites|all> [take_suffix]
Icons -> icons-v2/<slot>-compose.png (the caller copies the picked one to <slot>.png); sprites -> cocos/assets/resources/vfx/mirri/."""
import colorsys
import json
import math
import os
import sys

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
H = os.path.join(ROOT, "art/style-test/heroes/mirri")
U, I = os.path.join(H, "units"), os.path.join(H, "icons-v2")
SPR = os.path.join(ROOT, "cocos/assets/resources/vfx/mirri")
BG = (0x24, 0x12, 0x3A)  # Mirri's one flat icon background (deep violet), all 4 icons
W = 1024
VIOLET_HUE = 272 / 360


def guide(slot):
    return json.load(open(os.path.join(I, f"{slot}-guide.json")))


def flat():
    return Image.new("RGB", (W, W), BG)


def light(path):
    """An emissive unit painted on black: float RGB 0..1 (black = no light)."""
    a = np.asarray(Image.open(path).convert("RGB")).astype(np.float32) / 255
    return np.clip((a - 0.03) / 0.97, 0, 1)  # kill the near-black noise floor


def screen(base, add, k=1.0):
    """Adds light like a screen blend: base and add are float RGB 0..1."""
    return 1 - (1 - base) * (1 - np.clip(add * k, 0, 1))


def to_img(a):
    return Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8))


def to_f(im):
    return np.asarray(im.convert("RGB")).astype(np.float32) / 255


def bbox_crop(im, thr=12):
    """Crops an RGBA unit (alpha) or a light unit (max channel) to its content."""
    a = np.asarray(im)
    m = a[..., 3] > thr if a.shape[-1] == 4 else a[..., :3].max(-1) > thr
    ys, xs = np.nonzero(m)
    return im.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))


def light_rgba(im):
    """A light unit (RGB on black) -> straight-alpha RGBA (alpha = brightness), for additive sprites."""
    a = np.asarray(im.convert("RGB")).astype(np.float32) / 255
    al = np.clip((a.max(-1) - 0.03) / 0.97, 0, 1)
    rgb = np.where(al[..., None] > 1e-3, a / np.maximum(al[..., None], 1e-3), 0)
    return Image.fromarray(np.dstack([np.clip(rgb, 0, 1) * 255, al * 255]).astype(np.uint8), "RGBA")


def rehue(im, hue, sat_k=1.0):
    """The same picture with every pixel's hue set to `hue` (value and saturation kept): the violet copy of a flame."""
    a = np.asarray(im.convert("RGBA")).astype(np.float32) / 255
    rgb = a[..., :3]
    mx, mn = rgb.max(-1), rgb.min(-1)
    v, s = mx, np.where(mx > 1e-4, (mx - mn) / np.maximum(mx, 1e-4), 0) * sat_k
    h6 = hue * 6
    i = int(h6) % 6
    f = h6 - int(h6)
    p, q, t = v * (1 - s), v * (1 - s * f), v * (1 - s * (1 - f))
    out = [(v, t, p), (q, v, p), (p, v, t), (p, q, v), (t, p, v), (v, p, q)][i]
    rgb2 = np.stack(out, -1)
    return Image.fromarray((np.dstack([rgb2, a[..., 3:]]) * 255).astype(np.uint8), "RGBA")


def rotate_about(im, deg, centre):
    """Rotates an image CCW by deg about `centre` (pixel), same canvas."""
    return im.rotate(deg, resample=Image.BICUBIC, center=centre)


def paste_rgba(base, unit, centre):
    base.alpha_composite(unit, (int(round(centre[0] - unit.width / 2)), int(round(centre[1] - unit.height / 2))))


# ------------------------------------------------------------------ P Afterimage
def icon_p(out):
    g = guide("p")
    unit = bbox_crop(Image.open(os.path.join(U, "shard.png")).convert("RGBA")).resize((g["shard_len"], g["shard_width"]), Image.LANCZOS)
    deg = -g["axis_angle_deg"]  # PIL rotates CCW with y up; the frame's angle is in screen coords (y down)
    rot = unit.rotate(deg, resample=Image.BICUBIC, expand=True)
    base = Image.new("RGBA", (W, W), BG + (255,))
    layer_light = np.zeros((W, W, 3), np.float32)
    shapes = sorted(g["shapes"], key=lambda s: -s["k"])
    for s in shapes:
        canvas = Image.new("RGBA", (W, W), (0, 0, 0, 0))
        paste_rgba(canvas, rot, s["centre"])
        if s["k"] == 0:
            glow = np.asarray(canvas.split()[3].filter(ImageFilter.GaussianBlur(38))).astype(np.float32)[..., None] / 255
            layer_light = screen(layer_light, glow * np.array([0.55, 0.3, 0.95]), 0.55)
            b = to_f(base)
            base = to_img(screen(b, layer_light)).convert("RGBA")
            base.alpha_composite(canvas)
        else:
            # an afterimage: the SAME unit as translucent light (additive), softened a little
            c = np.asarray(canvas).astype(np.float32) / 255
            lit = c[..., :3] * c[..., 3:] * s["alpha"]
            lit = np.asarray(to_img(lit).filter(ImageFilter.GaussianBlur(1.2))).astype(np.float32) / 255
            base = to_img(screen(to_f(base), lit * 1.25)).convert("RGBA")
    base.convert("RGB").save(out)


# ------------------------------------------------------------------ Q Hex Palm
def hex_sigil(size, tilt_deg=0.0, radius=None):
    """The full sigil from ONE painted 60-degree wedge: masked to its exact sector, rotated 6 times (exactly 60 degrees)."""
    gj = json.load(open(os.path.join(U, "hex-wedge-guide.json")))
    c = tuple(gj["centre"])
    wedge = Image.open(os.path.join(U, "hex-wedge.png")).convert("RGB").resize((W, W))
    yy, xx = np.mgrid[0:W, 0:W]
    ang = (np.degrees(np.arctan2(c[1] - yy, xx - c[0])) + 360) % 360
    sector = ((ang >= 90) & (ang < 150)).astype(np.float32)
    sector = np.asarray(Image.fromarray((sector * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.8))).astype(np.float32)[..., None] / 255
    unit = to_img(to_f(wedge) * sector)
    total = np.zeros((W, W, 3), np.float32)
    for k in range(6):
        total = np.maximum(total, to_f(rotate_about(unit, 60 * k, c)))
    im = to_img(total)
    r = radius or gj["R_outer"]
    k = r / gj["R_outer"]
    sq = math.cos(math.radians(tilt_deg))
    im = im.resize((int(W * k), int(W * k * sq)), Image.LANCZOS)
    out = Image.new("RGB", (size, size))
    out.paste(im, (int(size / 2 - c[0] * k), int(size / 2 - c[1] * k * sq)))
    return out


def icon_q(out):
    g = guide("q")
    base = Image.new("RGBA", (W, W), BG + (255,))
    palm = Image.open(os.path.join(U, "palm.png")).convert("RGBA").resize((W, W))
    base.alpha_composite(palm)
    sig = hex_sigil(W, g["tilt_deg"], 400)
    # centre the sigil on the frame's centre (the sigil image is centred on the canvas centre)
    shifted = Image.new("RGB", (W, W))
    shifted.paste(sig, (int(g["centre"][0] - W / 2), int(g["centre"][1] - W / 2)))
    s = to_f(shifted)
    bloom = np.asarray(shifted.filter(ImageFilter.GaussianBlur(18))).astype(np.float32) / 255
    b = screen(to_f(base), bloom, 1.4)
    b = screen(b, s, 1.0)
    to_img(b).save(out)


# ------------------------------------------------------------------ E Mirror Feast
def quad_beam(src, a, b, w0, w1):
    """Maps the horizontal light unit onto the straight beam from a to b, width w0 at a and w1 at b (perspective)."""
    dx, dy = b[0] - a[0], b[1] - a[1]
    L = math.hypot(dx, dy)
    nx, ny = -dy / L, dx / L
    quad = [(a[0] + nx * w0 / 2, a[1] + ny * w0 / 2), (a[0] - nx * w0 / 2, a[1] - ny * w0 / 2),
            (b[0] - nx * w1 / 2, b[1] - ny * w1 / 2), (b[0] + nx * w1 / 2, b[1] + ny * w1 / 2)]
    # PIL QUAD maps the OUTPUT quad to the source rectangle; build per-pixel by an inverse bilinear via polygon raster instead
    sw, sh = src.size
    coeffs = _persp(quad, [(0, 0), (0, sh), (sw, sh), (sw, 0)])
    return src.transform((W, W), Image.PERSPECTIVE, coeffs, Image.BICUBIC)


def _persp(dst, srcpts):
    """Coefficients mapping output pixels (dst quad) to source pixels (srcpts) for Image.PERSPECTIVE."""
    A, B = [], []
    for (x, y), (u, v) in zip(dst, srcpts):
        A.append([x, y, 1, 0, 0, 0, -u * x, -u * y]); B.append(u)
        A.append([0, 0, 0, x, y, 1, -v * x, -v * y]); B.append(v)
    return np.linalg.solve(np.array(A, float), np.array(B, float)).tolist()


def icon_e(out):
    g = guide("e")
    base = to_f(flat())
    gc = g["glass_centre"]
    beam_end = g["beam"][-1]
    src = Image.open(os.path.join(U, "beam.png")).convert("RGB")
    band = bbox_crop(src)
    beam = to_f(quad_beam(band, gc, beam_end, 46, 120))
    bloom = np.asarray(to_img(beam).filter(ImageFilter.GaussianBlur(22))).astype(np.float32) / 255
    base = screen(base, bloom, 0.8)
    im = to_img(base).convert("RGBA")
    mirror = Image.open(os.path.join(U, "mirror-e.png")).convert("RGBA").resize((W, W))
    im.alpha_composite(mirror)
    base = screen(to_f(im), beam, 0.95)
    # identical motes at the frame's computed points and sizes, heads toward the glass (flowing back)
    mote = bbox_crop(Image.open(os.path.join(U, "mote.png")).convert("RGB"))
    for m in g["motes"]:
        c = m["centre"]
        hw = m["half_width"]
        size = (int(hw * 2.6 * mote.width / mote.height), int(hw * 2.6))
        u = mote.resize(size, Image.LANCZOS)
        deg = math.degrees(math.atan2(-(gc[1] - c[1]), gc[0] - c[0]))
        u = u.rotate(deg, resample=Image.BICUBIC, expand=True)
        layer = Image.new("RGB", (W, W))
        layer.paste(u, (int(c[0] - u.width / 2), int(c[1] - u.height / 2)))
        base = screen(base, to_f(layer), 1.0)
    to_img(base).save(out)


# ------------------------------------------------------------------ R Copycat
def icon_r(out):
    g = guide("r")
    xs = [p[0] for p in g["original"]]
    ys = [p[1] for p in g["original"]]
    flame = bbox_crop(Image.open(os.path.join(U, "flame.png")).convert("RGB"))
    fw, fh = int(max(xs) - min(xs)), int(max(ys) - min(ys))
    flame = flame.resize((fw, fh), Image.LANCZOS)
    left = Image.new("RGB", (W, W))
    left.paste(flame, (int(min(xs)), int(min(ys))))
    seam_x = g["seam_x"]
    # the copy: the EXACT reflection across the seam (x -> 2*seam - x), recoloured violet
    right = left.transpose(Image.FLIP_LEFT_RIGHT)
    off = int(2 * seam_x - W)
    right = ImageChops.offset(right, off, 0)
    right = rehue(right.convert("RGBA"), VIOLET_HUE, 0.85).convert("RGB")
    base = to_f(flat())
    for part in (left, right):
        bloom = np.asarray(part.filter(ImageFilter.GaussianBlur(24))).astype(np.float32) / 255
        base = screen(base, bloom, 0.6)
        base = screen(base, to_f(part), 1.0)
    im = to_img(base).convert("RGBA")
    seam = Image.open(os.path.join(U, "seam.png")).convert("RGBA").resize((W, W))
    im.alpha_composite(seam)
    im.convert("RGB").save(out)


# ------------------------------------------------------------------ VFX sprites (each pointing RIGHT)
def mirror_sprite():
    """The front view of common/mirror.png, cut by the frame's exact geometry (rim ellipse, handle, crest), turned crest-right."""
    gj = json.load(open(os.path.join(H, "common/mirror-guide.json")))
    v = gj["views"][0]
    im = Image.open(os.path.join(H, "common/mirror.png")).convert("RGB").resize(tuple(gj["canvas"]))
    mask = Image.new("L", im.size, 0)
    d = ImageDraw.Draw(mask)
    d.polygon([tuple(p) for p in v["rim"]], fill=255)
    d.polygon([tuple(p) for p in v["shaft_left"]] + [tuple(p) for p in reversed(v["shaft_right"])], fill=255)
    for c in v["collars"]:
        xs = [p[0] for p in c["pts"]]
        ys = [p[1] for p in c["pts"]]
        d.rectangle([min(xs) - 2, min(ys) - 6, max(xs) + 2, max(ys) + 6], fill=255)
    # crest and knob: small rounded ornaments; keep only their painted pixels (differ from the sheet's grey) inside their zones
    kx = [p[0] for p in v["knob"]]
    ky = [p[1] for p in v["knob"]]
    crest = v["axis"][-1]
    zone = Image.new("L", im.size, 0)
    dz = ImageDraw.Draw(zone)
    dz.ellipse([min(kx) - 6, min(ky) - 12, max(kx) + 6, max(ky) + 16], fill=255)
    dz.ellipse([crest[0] - 34, crest[1] - 38, crest[0] + 34, crest[1] + 34], fill=255)
    a = np.asarray(im).astype(np.float32)
    bgc = np.median(a[:40, :40].reshape(-1, 3), 0)
    painted = (np.abs(a - bgc).sum(-1) > 22)
    painted = np.asarray(Image.fromarray((painted * 255).astype(np.uint8)).filter(ImageFilter.MedianFilter(5)))
    extra = np.minimum(np.asarray(zone), painted)
    mask = Image.fromarray(np.maximum(np.asarray(mask), extra))
    mask = mask.filter(ImageFilter.GaussianBlur(1.2))
    rgba = im.copy()
    rgba.putalpha(mask)
    rgba = rgba.crop(mask.getbbox())
    return rgba.rotate(-90, expand=True, resample=Image.BICUBIC)


def radial_from_ray(path, n, size, offset_deg=0):
    """A star of n EXACTLY equal rays from ONE painted ray (pointing right from the centre)."""
    ray = Image.open(path).convert("RGB").resize((W, W))
    c = (W / 2, W / 2)
    total = np.zeros((W, W, 3), np.float32)
    for k in range(n):
        total = np.maximum(total, to_f(rotate_about(ray, offset_deg + 360 * k / n, c)))
    return light_rgba(to_img(total)).resize((size, size), Image.LANCZOS)


def glow_sprite(size):
    yy, xx = np.mgrid[0:size, 0:size] - size / 2 + 0.5
    r = np.hypot(xx, yy) / (size / 2)
    a = np.clip(np.exp(-(r ** 2) * 4.5) - 0.012, 0, 1)
    rgb = np.dstack([np.full_like(a, 0.78), np.full_like(a, 0.6), np.ones_like(a)])
    return Image.fromarray((np.dstack([rgb, a]) * 255).astype(np.uint8), "RGBA")


def fit(im, w, h):
    """Fits a cropped sprite inside w x h, centred, transparent margin."""
    im = bbox_crop(im)
    k = min(w / im.width, h / im.height)
    im = im.resize((max(1, int(im.width * k)), max(1, int(im.height * k))), Image.LANCZOS)
    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    out.alpha_composite(im, ((w - im.width) // 2, (h - im.height) // 2))
    return out


def sprites():
    os.makedirs(SPR, exist_ok=True)
    out = {}
    out["mirror"] = fit(mirror_sprite(), 256, 128)
    sig = hex_sigil(W)
    out["hex"] = fit(light_rgba(sig), 256, 256)
    out["crack"] = radial_from_ray(os.path.join(U, "ray.png"), 6, 256, 15)
    out["spark"] = radial_from_ray(os.path.join(U, "glint.png"), 4, 128, 0)
    out["glow"] = glow_sprite(256)
    out["beam"] = light_rgba(bbox_crop(Image.open(os.path.join(U, "beam.png")).convert("RGB"))).resize((256, 64), Image.LANCZOS)
    out["mote"] = fit(light_rgba(Image.open(os.path.join(U, "mote.png"))), 64, 64)
    out["heal"] = fit(light_rgba(Image.open(os.path.join(U, "heal.png"))), 128, 128)
    out["echo"] = fit(light_rgba(Image.open(os.path.join(U, "shard.png"))), 128, 64)
    foe = fit(light_rgba(Image.open(os.path.join(U, "flame.png"))), 128, 128)
    out["glyph-foe"] = foe
    out["glyph-copy"] = rehue(foe.transpose(Image.FLIP_LEFT_RIGHT), VIOLET_HUE, 0.85)
    bolt = os.path.join(H, "vfx/bolt.png")
    if os.path.exists(bolt):
        out["bolt"] = fit(Image.open(bolt).convert("RGBA"), 128, 64)
    for k, im in out.items():
        im.save(os.path.join(SPR, f"{k}.png"))
    sheet = Image.new("RGBA", (256 * 4, 256 * 4), (40, 30, 55, 255))
    for i, (k, im) in enumerate(out.items()):
        sheet.alpha_composite(im, ((i % 4) * 256 + (256 - im.width) // 2, (i // 4) * 256 + (256 - im.height) // 2))
    sheet.save(os.path.join(H, "vfx/sprites-contact.png"))
    print("sprites:", ", ".join(out))


if __name__ == "__main__":
    what = sys.argv[1]
    suffix = sys.argv[2] if len(sys.argv) > 2 else ""
    for slot, fn in (("p", icon_p), ("q", icon_q), ("e", icon_e), ("r", icon_r)):
        if what in (slot, "all"):
            fn(os.path.join(I, f"{slot}-compose{suffix}.png"))
            print("icon", slot)
    if what in ("sprites", "all"):
        sprites()
