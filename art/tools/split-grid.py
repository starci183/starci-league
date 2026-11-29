"""Cut a 2x2 icon sheet into four square icons.

Usage: python art/tools/split-grid.py <sheet.png> <out-dir> <name1> <name2> <name3> <name4> [--size 256] [--inset 0.02]
Names go top-left, top-right, bottom-left, bottom-right. Each cell is trimmed by `inset` (a share of the cell) to drop the gutter,
then resized to `size` x `size` PNG.
"""
import argparse
from pathlib import Path
from PIL import Image

parser = argparse.ArgumentParser()
parser.add_argument("sheet")
parser.add_argument("out")
parser.add_argument("names", nargs=4)
parser.add_argument("--size", type=int, default=256)
parser.add_argument("--inset", type=float, default=0.02)
args = parser.parse_args()

sheet = Image.open(args.sheet).convert("RGB")
w, h = sheet.size
cw, ch = w // 2, h // 2
out = Path(args.out)
out.mkdir(parents=True, exist_ok=True)
for i, name in enumerate(args.names):
    x, y = (i % 2) * cw, (i // 2) * ch
    dx, dy = round(cw * args.inset), round(ch * args.inset)
    cell = sheet.crop((x + dx, y + dy, x + cw - dx, y + ch - dy))
    cell.resize((args.size, args.size), Image.LANCZOS).save(out / f"{name}.png")
    print(out / f"{name}.png")
