"""Proof boards for the UI kit: art/ui/kit/proof-9slice.png (real 9-slice stretch of 4 pieces at 3 sizes) and
art/ui/kit/kit-sheet.png (every piece on dark navy with its name). Usage: python scripts/art/ui_kit_proof.py <kit dir>"""
import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

NAVY = (14, 20, 38, 255)


def nine(im, W, H, s):
    l, t, r, b = s["left"], s["top"], s["right"], s["bottom"]
    w, h = im.size
    W, H = max(W, l + r + 1), max(H, t + b + 1)
    out = Image.new("RGBA", (W, H))
    xs, Xs = [0, l, w - r, w], [0, l, W - r, W]
    ys, Ys = [0, t, h - b, h], [0, t, H - b, H]
    for i in range(3):
        for j in range(3):
            src = im.crop((xs[j], ys[i], xs[j + 1], ys[i + 1]))
            dw, dh = Xs[j + 1] - Xs[j], Ys[i + 1] - Ys[i]
            if src.width and src.height and dw > 0 and dh > 0:
                out.paste(src.resize((dw, dh), Image.LANCZOS), (Xs[j], Ys[i]))
    return out


def main(kit):
    kit = Path(kit)
    S = json.loads((kit / "slices.json").read_text(encoding="utf8"))
    f = ImageFont.truetype("C:/Windows/Fonts/segoeui.ttf", 18)
    fb = ImageFont.truetype("C:/Windows/Fonts/segoeuib.ttf", 22)
    # proof
    picks = [("panels/panel", [(260, 180), (520, 300), (900, 220)]),
             ("buttons/btn-teal", [(160, 64), (320, 80), (560, 96)]),
             ("inputs/input", [(220, 60), (420, 76), (760, 76)]),
             ("cards/hand-normal", [(170, 240), (230, 320), (300, 520)])]
    rows = []
    for k, sizes in picks:
        s = S[k]; im = Image.open(kit / s["file"]).convert("RGBA")
        outs = [nine(im, W, H, s["insets"]) for W, H in sizes]
        rows.append((k, im, s, outs))
    W = 40 + max(sum(o.width + 40 for o in r[3]) + r[1].width // 2 + 80 for r in rows)
    H = sum(max(max(o.height for o in r[3]), r[1].height // 2) + 80 for r in rows) + 20
    board = Image.new("RGBA", (W, H), NAVY); d = ImageDraw.Draw(board); y = 20
    for k, im, s, outs in rows:
        rh = max(max(o.height for o in outs), im.height // 2)
        d.text((20, y), f"{k}  src {im.width}x{im.height}  insets L{s['insets']['left']} T{s['insets']['top']} R{s['insets']['right']} B{s['insets']['bottom']}", font=fb, fill=(240, 220, 160))
        y += 34; x = 20
        sm = im.resize((im.width // 2, im.height // 2), Image.LANCZOS)
        board.alpha_composite(sm, (x, y)); d.text((x, y + sm.height + 2), "source /2", font=f, fill=(150, 160, 190))
        x += sm.width + 60
        for o in outs:
            board.alpha_composite(o, (x, y)); d.text((x, y + o.height + 2), f"{o.width}x{o.height}", font=f, fill=(150, 160, 190)); x += o.width + 40
        y += rh + 46
    board.convert("RGB").save(kit / "proof-9slice.png")
    # kit sheet
    keys = sorted(S); cell = 300; cols = 6
    rowsn = (len(keys) + cols - 1) // cols
    sheet = Image.new("RGBA", (cols * cell, rowsn * (cell // 1)), NAVY); d = ImageDraw.Draw(sheet)
    for n, k in enumerate(keys):
        im = Image.open(kit / S[k]["file"]).convert("RGBA")
        sc = min(1.0, (cell - 30) / im.width, (cell - 60) / im.height)
        im = im.resize((max(1, int(im.width * sc)), max(1, int(im.height * sc))), Image.LANCZOS)
        cx, cy = (n % cols) * cell, (n // cols) * cell
        sheet.alpha_composite(im, (cx + (cell - im.width) // 2, cy + 10 + (cell - 60 - im.height) // 2))
        d.text((cx + 10, cy + cell - 40), k, font=f, fill=(240, 220, 160))
    sheet.convert("RGB").save(kit / "kit-sheet.png")
    print("proof + kit sheet written,", len(keys), "pieces")


if __name__ == "__main__":
    main(sys.argv[1])
