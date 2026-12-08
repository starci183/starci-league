"""Turnaround sheet (system python with PIL): python make_sheet.py <out.png> <in1.png> ... (4 per row, 512 px cells, grey ground)."""
import sys
from PIL import Image

cell, cols, bg = 512, 4, (190, 190, 190, 255)
ims = [Image.open(p).convert("RGBA").resize((cell, cell)) for p in sys.argv[2:]]
rows = (len(ims) + cols - 1) // cols
s = Image.new("RGBA", (cell * cols, cell * rows), bg)
for i, im in enumerate(ims):
    s.alpha_composite(im, ((i % cols) * cell, (i // cols) * cell))
s.convert("RGB").save(sys.argv[1])
