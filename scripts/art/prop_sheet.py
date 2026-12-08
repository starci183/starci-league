"""Lay out a prop turnaround sheet (and, for Borvik's shield, the reference comparison) from prop_turnaround.py renders.

Usage: python scripts/art/prop_sheet.py <prop_dir>        e.g. art/props/borvik_shield
Writes <prop_dir>/turnaround.png: two rows (clay, colour) x the six turnaround views, labelled; plus a detail row for
extra views. For borvik_shield also <prop_dir>/compare.png: card crop and E icon (art/borvik/shield-ref.jpg) beside the
front view and the icon-angle view, with the front silhouette outline traced over the colour render.
"""
import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

BG, CELL_BG, INK = (34, 36, 40), (58, 60, 64), (230, 230, 230)
MAIN = ["front", "three_quarter_left", "side", "three_quarter_back", "tilted_30", "top_down"]
LABEL = {"front": "front", "three_quarter_left": "3/4 left", "side": "side (right)", "three_quarter_back": "3/4 back",
         "tilted_30": "tilted 30 deg", "top_down": "top-down", "icon_match": "E-icon angle",
         "detail_head": "detail: head", "detail_fletch": "detail: leaf fletching"}


def font(sz):
    for f in ("arial.ttf", "DejaVuSans.ttf"):
        try:
            return ImageFont.truetype(f, sz)
        except OSError:
            pass
    return ImageFont.load_default()


def cell(img, w, h, label):
    c = Image.new("RGB", (w, h + 34), BG)
    tile = Image.new("RGB", (w, h), CELL_BG)
    im = img.copy()
    im.thumbnail((w, h))
    tile.paste(im, ((w - im.width) // 2, (h - im.height) // 2), im if im.mode == "RGBA" else None)
    c.paste(tile, (0, 34))
    ImageDraw.Draw(c).text((8, 6), label, fill=INK, font=font(20))
    return c


def sheet(d):
    meta = json.loads((d / "views" / "views.json").read_text(encoding="utf-8"))
    prop = meta["prop"]
    extra = [v["view"] for v in meta["views"] if v["view"] not in MAIN]
    W = H = 360
    rows = [("clay", MAIN), ("color", MAIN)]
    if extra:
        rows.append(("color", extra))
    out = Image.new("RGB", (W * 6 + 7 * 10, 70 + len(rows) * (H + 44)), BG)
    dr = ImageDraw.Draw(out)
    g = meta["geometry"][prop]
    dims = (f"{g['height']:.0f} x {g['width']:.0f} cm" if prop == "borvik_shield" else f"{g['length']:.0f} cm long")
    dr.text((12, 14), f"{prop}  -  turnaround ({dims}; clay row, colour row; orthographic, one scale unless marked zoomed)",
            fill=INK, font=font(26))
    scale = {v["view"]: v["ortho_scale_cm"] for v in meta["views"]}
    base = scale["front"]
    y = 60
    for passname, names in rows:
        for i, n in enumerate(names):
            im = Image.open(d / "views" / f"{n}-{passname}.png").convert("RGBA")
            out.paste(cell(im, W, H, f"{LABEL.get(n, n)}{' x%.0f' % (base / scale[n]) if scale[n] != base else ''}  [{passname}]"), (10 + i * (W + 10), y))
        y += H + 44
    out.save(d / "turnaround.png")
    print("wrote", d / "turnaround.png")


def compare(d):
    root = d.parents[2]
    ref = Image.open(root / "art/borvik/shield-ref.jpg").convert("RGB")
    card, icon = ref.crop((10, 10, 222, 430)), ref.crop((440, 10, 862, 430))
    H = 620
    def fit(im):
        return im.resize((round(im.width * H / im.height), H), Image.LANCZOS)
    front = Image.open(d / "views/front-color.png").convert("RGBA")
    front = front.crop(front.getbbox())
    match = Image.open(d / "views/icon_match-color.png").convert("RGBA")
    match = match.crop(match.getbbox())
    # trace the front silhouette and bar layout as a line drawing next to it
    clay = Image.open(d / "views/front-clay.png").convert("RGBA")
    clay = clay.crop(clay.getbbox()).convert("L").filter(ImageFilter.FIND_EDGES).point(lambda v: 255 if v > 40 else 0)
    panels = [(fit(card), "card (crop)"), (fit(icon), "E icon"),
              (fit(front), "Blender: front"), (fit(match), "Blender: E-icon angle"),
              (fit(clay.convert("RGB")), "front: edges")]
    w = sum(p.width for p, _ in panels) + 12 * (len(panels) + 1)
    out = Image.new("RGB", (w, H + 70), BG)
    x = 12
    for p, label in panels:
        if p.mode == "RGBA":
            t = Image.new("RGB", p.size, CELL_BG)
            t.paste(p, (0, 0), p)
            p = t
        out.paste(p, (x, 54))
        ImageDraw.Draw(out).text((x, 16), label, fill=INK, font=font(22))
        x += p.width + 12
    out.save(d / "compare.png")
    print("wrote", d / "compare.png")


if __name__ == "__main__":
    d = Path(sys.argv[1]).resolve()
    sheet(d)
    if d.name == "borvik_shield":
        compare(d)
