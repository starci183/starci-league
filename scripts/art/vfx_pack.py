"""Packs a hero's cut VFX images into ONE spritesheet PER SKILL at TRUE board size (.claude/concepts/vfx/look.md).

Grid of 256 px cells, 1 cell = 1 card width W. Reads <imgfx>/sheet-spec.tsv
(name, skill, kind piece|particle|strip, frames, w in W, refs, description) and <imgfx>/assets/cut-<name>.png.
- piece: scaled so its width is w*256 px (up or down), placed as one rect.
- strip / particle: the cut image is split into `frames` parts at the widest empty column gaps; all frames share one
  scale (the widest frame becomes w*256 px) and one box size (each frame centred in it), so code can crossfade stages.
Each image takes ceil(size/256) cells; shelf packing, biggest first, 8 cells (2048 px) wide; rows past 8 (2048 px) go
to the next page. Writes <out>/<skill>-1-spritesheet.png/.json, <skill>-2-spritesheet ... (always numbered, owner naming):
{"cell": 256, "items": {name: {"kind", "w", "scale", "frames": [{"x","y","w","h"}], "box": [bw, bh]}}}; draw at
(card width / 256) * scale. Group parts carry group, z, offset and groupSize (W): place part at group origin +
offset, all at the same scale, lower z first, and the painting is rebuilt exactly (scale > 1 only for pieces bigger than the sheet).

Usage: python scripts/art/vfx_pack.py <imgfx dir> <out dir> [preview.jpg]
"""
import json
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

CELL, COLS, MAXROWS, PAD = 256, 8, 8, 2


def split_frames(im: Image.Image, n: int) -> list[Image.Image]:
    if n <= 1:
        return [im]
    a = np.asarray(im)[..., 3] > 10
    col = a.any(0)
    gaps, x = [], 0
    while x < len(col):
        if not col[x]:
            s = x
            while x < len(col) and not col[x]:
                x += 1
            if s > 0 and x < len(col):
                gaps.append((x - s, s, x))
        x += 1
    gaps = sorted(sorted(gaps, reverse=True)[: n - 1], key=lambda g: g[1])
    if len(gaps) < n - 1:
        raise SystemExit(f"only {len(gaps) + 1} parts found, need {n}")
    cuts = [0] + [(g[1] + g[2]) // 2 for g in gaps] + [im.width]
    out = []
    for a0, a1 in zip(cuts, cuts[1:]):
        part = im.crop((a0, 0, a1, im.height))
        out.append(part.crop(part.getbbox()))
    return out


def main(imgfx: str, out: str, preview: str | None = None) -> None:
    d = Path(imgfx)
    rows = [l.split("\t") for l in (d / "sheet-spec.tsv").read_text(encoding="utf8").splitlines()
            if l.strip() and not l.startswith(("#", "name\t"))]
    skills: dict[str, list] = {}
    expanded = []
    for name, skill, kind, frames, w, *rest in rows:
        if kind == "layers":
            # ONE painting already cut by vfx_split.py into cut-<name>--<part>.png (full canvas each, alpha weights sum
            # to the original). col 9 e.g. "parts=base:column:inner-l": listed order = z order (first drawn first).
            opt = dict(kv.split("=") for kv in rest[3].split(","))
            whole = Image.open(d / "assets" / f"cut-{name}.png").convert("RGBA")
            box0 = whole.getbbox()
            s = float(w) * CELL / (box0[2] - box0[0])
            gw, gh = round((box0[2] - box0[0]) * s), round((box0[3] - box0[1]) * s)
            for z, pn in enumerate(opt["parts"].split(":")):
                pim = Image.open(d / "assets" / f"cut-{name}--{pn}.png").convert("RGBA").crop(box0).resize((gw, gh), Image.LANCZOS)
                bx = pim.getbbox()
                pim = pim.crop(bx)
                extra = {"group": name, "z": z, "offset": [round(bx[0] / CELL, 4), round(bx[1] / CELL, 4)],
                         "groupSize": [round(gw / CELL, 4), round(gh / CELL, 4)]}
                expanded.append((f"{name}-{pn}", skill, "piece", "1", str(pim.width / CELL), rest, extra, pim))
            continue
        if kind != "group":
            expanded.append((name, skill, kind, frames, w, rest, {}, None))
            continue
        # group (look.md "Joined pieces fit as one"): ONE painting cut into parts along a feathered horizontal join.
        # col 9 e.g. "y=0.55,f=24,parts=jet:base": parts above / below the join at fraction y of the trimmed height.
        opt = dict(kv.split("=") for kv in rest[3].split(","))
        whole = Image.open(d / "assets" / f"cut-{name}.png").convert("RGBA")
        whole = whole.crop(whole.getbbox())
        s = float(w) * CELL / whole.width
        whole = whole.resize((round(whole.width * s), round(whole.height * s)), Image.LANCZOS)
        a = np.asarray(whole).astype(np.float32)
        f = int(float(opt.get("f", 24)) * s)
        if "x" in opt:  # vertical join (a kunai and its trail): left part under, right part on top
            xs, cut = np.arange(whole.width)[None, :], int(float(opt["x"]) * whole.width)
            top_w = np.broadcast_to(np.clip((cut + f - xs) / max(f, 1), 0, 1), a.shape[:2])
            bot_w = np.broadcast_to((xs >= cut).astype(np.float32), a.shape[:2])
            names = opt.get("parts", "left:right").split(":")
        else:  # horizontal join (a jet out of a crater): upper part under, lower part on top
            ys, cut = np.arange(whole.height)[:, None], int(float(opt["y"]) * whole.height)
            top_w = np.broadcast_to(np.clip((cut + f - ys) / max(f, 1), 0, 1), a.shape[:2])  # fades out past the join
            bot_w = np.broadcast_to((ys >= cut).astype(np.float32), a.shape[:2])  # starts hard at the join
            names = opt.get("parts", "top:bottom").split(":")
        for pn, wt, z in ((names[0], top_w, 0), (names[1], bot_w, 1)):
            b = a.copy()
            b[..., 3] *= wt
            pim = Image.fromarray(b.astype(np.uint8), "RGBA")
            bx = pim.getbbox()
            pim = pim.crop(bx)
            extra = {"group": name, "z": z, "offset": [round(bx[0] / CELL, 4), round(bx[1] / CELL, 4)],
                     "groupSize": [round(whole.width / CELL, 4), round(whole.height / CELL, 4)]}
            expanded.append((f"{name}-{pn}", skill, "piece", "1", str(pim.width / CELL), rest, extra, pim))
    for name, skill, kind, frames, w, rest, extra, pre in expanded:
        blend = "add" if len(rest) > 2 and rest[2].strip() == "light" else "normal"
        im = pre if pre is not None else Image.open(d / "assets" / f"cut-{name}.png").convert("RGBA")
        parts = split_frames(im, int(frames)) if kind in ("strip", "particle") else [im.crop(im.getbbox())]
        s = float(w) * CELL / max(p.width for p in parts)
        parts = [p.resize((max(1, round(p.width * s)), max(1, round(p.height * s))), Image.LANCZOS) for p in parts]
        bw, bh = max(p.width for p in parts), max(p.height for p in parts)
        up = 1.0  # a piece wider/taller than the sheet (e.g. a 9.5 W volcano) is stored smaller; code multiplies by "scale"
        k = min(1.0, (COLS * CELL - 2 * PAD) / bw, (MAXROWS * CELL - 2 * PAD) / bh)
        if k < 1:
            parts = [p.resize((max(1, round(p.width * k)), max(1, round(p.height * k))), Image.LANCZOS) for p in parts]
            bw, bh, up = max(p.width for p in parts), max(p.height for p in parts), 1 / k
        for sk in skill.split(","):  # a shared image (particle bits) may list several skills: it goes into each sheet
            skills.setdefault(sk, []).append((name, kind, float(w), parts, bw, bh, up, blend, extra))
    o = Path(out)
    o.mkdir(parents=True, exist_ok=True)
    previews = []
    for skill, items in skills.items():
        rects = []  # (name, kind, w, frame index, img, bw, bh, cw, ch)
        for name, kind, w, parts, bw, bh, up, blend, extra in items:
            cw, ch = math.ceil((bw + 2 * PAD) / CELL), math.ceil((bh + 2 * PAD) / CELL)
            for i, p in enumerate(parts):
                rects.append((name, kind, w, i, p, bw, bh, min(cw, COLS), ch, up, blend, extra))
        order = sorted(range(len(rects)), key=lambda k: (-rects[k][8], -rects[k][7], k))
        sheets, taken = [], []
        placed = {}
        for k in order:
            cw, ch = rects[k][7], rects[k][8]
            for si in range(len(sheets) + 1):
                if si == len(sheets):
                    sheets.append(None)
                    taken.append(set())
                spot = next(((x, y) for y in range(MAXROWS - ch + 1) for x in range(COLS - cw + 1)
                             if all((x + i, y + j) not in taken[si] for i in range(cw) for j in range(ch))), None)
                if spot:
                    taken[si] |= {(spot[0] + i, spot[1] + j) for i in range(cw) for j in range(ch)}
                    placed[k] = (si, spot)
                    break
        for si in range(len(sheets)):
            ks = [k for k in placed if placed[k][0] == si]
            ncols = max(placed[k][1][0] + rects[k][7] for k in ks)
            nrows = max(placed[k][1][1] + rects[k][8] for k in ks)
            sheet = Image.new("RGBA", (ncols * CELL, nrows * CELL), (0, 0, 0, 0))
            meta = {"cell": CELL, "items": {}}
            for k in sorted(ks):
                name, kind, w, i, p, bw, bh, cw, ch, up, blend, extra = rects[k]
                cx, cy = placed[k][1]
                x = cx * CELL + (cw * CELL - bw) // 2 + (bw - p.width) // 2
                y = cy * CELL + (ch * CELL - bh) // 2 + (bh - p.height) // 2
                sheet.paste(p, (x, y))
                it = meta["items"].setdefault(name, {"kind": kind, "w": w, "scale": round(up, 4), "blend": blend, "box": [bw, bh], "frames": [], **extra})
                it["frames"].append({"i": i, "x": x, "y": y, "w": p.width, "h": p.height})
            for it in meta["items"].values():
                it["frames"].sort(key=lambda f: f["i"])
            # owner naming: pages always numbered, q-1-spritesheet.png, q-2-spritesheet.png ... (one page is still q-1)
            stem = f"{skill}-{si + 1}-spritesheet"
            sheet.save(o / f"{stem}.png", optimize=True)
            (o / f"{stem}.json").write_text(json.dumps(meta, indent=1) + "\n", encoding="utf8")
            print(f"{stem}: {sheet.width}x{sheet.height}  " + ", ".join(
                f"{n}({it['kind']} {len(it['frames'])}f {it['w']}W)" for n, it in meta["items"].items()))
            previews.append((stem, sheet, meta))
    if preview:
        f = ImageFont.truetype("C:/Windows/Fonts/segoeuib.ttf", 22)
        H = sum(s.height + 44 for _, s, _ in previews)
        pv = Image.new("RGBA", (COLS * CELL, H), (22, 26, 40, 255))
        dr = ImageDraw.Draw(pv)
        y0 = 0
        for stem, s, meta in previews:
            dr.text((8, y0 + 8), f"{stem}  {s.width}x{s.height}   (1 ô = 1 thẻ)", font=f, fill=(255, 220, 150))
            y0 += 44
            for gx in range(0, s.width, CELL):
                for gy in range(0, s.height, CELL):
                    dr.rectangle((gx, y0 + gy, gx + CELL - 1, y0 + gy + CELL - 1), outline=(52, 58, 80))
            pv.alpha_composite(s, (0, y0))
            for n, it in meta["items"].items():
                fr = it["frames"][0]
                t = f"{n} {it['kind']}" + (f" x{len(it['frames'])}" if len(it["frames"]) > 1 else "")
                dr.rectangle((fr["x"], y0 + fr["y"], fr["x"] + dr.textlength(t, font=f) + 8, y0 + fr["y"] + 28), fill=(0, 0, 0, 170))
                dr.text((fr["x"] + 4, y0 + fr["y"] + 2), t, font=f, fill=(255, 235, 200))
            y0 += s.height
        pv.convert("RGB").save(preview, quality=86)


if __name__ == "__main__":
    main(*sys.argv[1:4])
