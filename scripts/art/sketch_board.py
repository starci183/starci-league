"""Sketch board: the hero art and up to five sketch sheets (P/Q/E/R side by side) on one image, for the two-level
judgement of docs/SKILL-ICONS.md rule 27: (a) each skill alone, (b) the set next to the hero.

Usage: python scripts/art/sketch_board.py <id> <sheet.png>... [--out board.png] [--scores ooxo/o,...]
--scores fills the grid, one entry per sheet in order: four marks for P Q E R (a), a slash, one mark for the set (b);
o = pass, x = fail, ~ = weak.
Each sheet is cut into four equal columns (P, Q, E, R). Per sheet the board shows the four at 256 px, the same four at
64 px (card readability) and an empty score grid: a/b per skill (a = the skill alone) and SET (b = the set as a family
next to the hero). Default output: sketch-board.png beside the first sheet.
"""
import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
T, S, PAD = 256, 64, 16


def font(size: int):
    for name in ("arial.ttf", "DejaVuSans.ttf"):
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            pass
    return ImageFont.load_default()


def runs(values: list[float], thr: float, min_len: int) -> list[tuple[int, int]]:
    out, start = [], None
    for k, v in enumerate(values + [999]):
        if v < thr and start is None:
            start = k
        elif v >= thr and start is not None:
            if k - start >= min_len:
                out.append((start, k))
            start = None
    return out


def tiles(sheet: Path) -> list[Image.Image]:
    """Cut a sheet into its four panels: the dark boxes on light paper, found by column/row brightness; equal quarters
    when that fails (a sheet without paper gutters)."""
    im = Image.open(sheet).convert("RGB")
    g = im.convert("L")
    w, h = g.size
    px = g.load()
    def paper(vals: list[int]) -> float:  # share of paper-white pixels in a line: gutters are ~all paper
        return sum(1 for v in vals if v > 205) / len(vals)
    cols = [-paper([px[x, y] for y in range(0, h, 2)]) for x in range(w)]
    boxes = runs(cols, -0.9, w // 8)  # a panel column has under 90% paper
    if len(boxes) != 4:
        q = w // 4
        boxes = [(k * q + q // 40, (k + 1) * q - q // 40) for k in range(4)]
    out = []
    for x0, x1 in boxes:
        rows = [-paper([px[x, y] for x in range(x0, x1, 2)]) for y in range(h)]
        r = runs(rows, -0.9, h // 3)
        y0, y1 = (r[0][0], r[0][1]) if r else (0, h)
        part = im.crop((x0 + 3, y0 + 3, x1 - 3, y1 - 3))
        side = min(part.size)
        left, top = (part.width - side) // 2, (part.height - side) // 2
        out.append(part.crop((left, top, left + side, top + side)).resize((T, T), Image.LANCZOS))
    return out


def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8")  # style.json quotes the owner in Vietnamese; the Windows console is cp1252
    args = sys.argv[1:]
    out, scores = None, []
    if "--scores" in args:
        k = args.index("--scores")
        scores = args[k + 1].split(",")
        del args[k:k + 2]
    if "--out" in args:
        k = args.index("--out")
        out = Path(args[k + 1])
        del args[k:k + 2]
    if len(args) < 2:
        sys.exit(__doc__)
    hero, sheets = args[0], [Path(a) for a in args[1:]]
    style = json.loads((ROOT / "art" / hero / "style.json").read_text(encoding="utf-8"))
    art = Image.open(ROOT / style["refs"]["identity"][0]).convert("RGB").resize((T, T), Image.LANCZOS)
    grid_w = 260
    width = PAD + 40 + 4 * (T + PAD) + 4 * (S + 4) + PAD + grid_w + PAD
    row_h = T + PAD
    height = PAD + T + 40 + len(sheets) * row_h + PAD
    board = Image.new("RGB", (width, height), (245, 243, 238))
    d = ImageDraw.Draw(board)
    f, fb = font(18), font(26)
    board.paste(art, (PAD + 40, PAD))
    d.text((PAD + 40 + T + PAD, PAD), f"{style['name']}\nhero art: the set must read as THIS hero", fill=(30, 30, 30), font=fb)
    x_small = PAD + 40 + 4 * (T + PAD)
    x_grid = x_small + 4 * (S + 4) + PAD
    for c, slot in enumerate("PQER"):
        d.text((PAD + 40 + c * (T + PAD) + T // 2 - 6, PAD + T + 8), slot, fill=(60, 60, 60), font=fb)
    d.text((x_small, PAD + T + 12), "64 px", fill=(60, 60, 60), font=f)
    d.text((x_grid, PAD + T + 12), "a: P  Q  E  R | b: SET", fill=(60, 60, 60), font=f)
    for r, sheet in enumerate(sheets):
        y = PAD + T + 40 + r * row_h
        d.text((PAD, y + T // 2 - 14), f"#{r + 1}", fill=(20, 20, 20), font=fb)
        ts = tiles(sheet)
        for c, t in enumerate(ts):
            board.paste(t, (PAD + 40 + c * (T + PAD), y))
            board.paste(t.resize((S, S), Image.LANCZOS), (x_small + c * (S + 4), y + T // 2 - S // 2))
        for c in range(5):
            bx = x_grid + c * 46 + (16 if c == 4 else 0)
            d.rectangle((bx, y + T // 2 - 18, bx + 36, y + T // 2 + 18), outline=(90, 90, 90), width=2)
            marks = scores[r].replace("/", "") if r < len(scores) else ""
            if c < len(marks):
                m = marks[c]
                colour = {"o": (30, 140, 60), "x": (200, 40, 40)}.get(m, (200, 140, 20))
                cx0, cy0 = bx + 18, y + T // 2
                if m == "o":  # a drawn tick: fonts may lack the glyph
                    d.line((cx0 - 10, cy0, cx0 - 3, cy0 + 9, cx0 + 11, cy0 - 10), fill=colour, width=5)
                elif m == "x":
                    d.line((cx0 - 10, cy0 - 10, cx0 + 10, cy0 + 10), fill=colour, width=5)
                    d.line((cx0 - 10, cy0 + 10, cx0 + 10, cy0 - 10), fill=colour, width=5)
                else:
                    d.text((bx + 10, y + T // 2 - 16), "~", fill=colour, font=fb)
        d.text((x_grid, y + T // 2 + 26), sheet.name, fill=(110, 110, 110), font=f)
    out = out or sheets[0].with_name("sketch-board.png")
    board.save(out)
    print(out)


if __name__ == "__main__":
    main()
