"""Clasp P redo review board: current P Q E R row, then the same row with each new P variant swapped in, at 256 and 64 px.
Usage: python board.py  (writes board.jpg here)"""
import os
from PIL import Image, ImageDraw, ImageFont
H = os.path.dirname(os.path.abspath(__file__)); F = os.path.join(H, "../final")
cur = {k: os.path.join(F, n) for k, n in [("p", "p-ancient-core.png"), ("q", "q-magnet-clamp.png"), ("e", "e-seize.png"), ("r", "r-pulse-shutdown.png")]}
rows = [("current", cur)] + [(f"v{i}", {**cur, "p": os.path.join(H, f"v{i}/clasp/p.png")}) for i in (1, 2, 3)]
rows = [r for r in rows if os.path.exists(r[1]["p"])]
try: font = ImageFont.truetype("arial.ttf", 22)
except OSError: font = ImageFont.load_default()
LBL, GAP, S, s = 90, 12, 256, 64
W = LBL + 4 * S + 3 * GAP + 40 + 4 * s + 3 * GAP
B = Image.new("RGB", (W + 20, len(rows) * (S + GAP) + 50), (18, 18, 20)); d = ImageDraw.Draw(B)
d.text((LBL, 12), "P            Q            E            R      (256 px)                       64 px", fill=(200, 200, 200), font=font)
for j, (name, icons) in enumerate(rows):
    y = 44 + j * (S + GAP); d.text((10, y + S // 2 - 12), name, fill=(230, 230, 230), font=font)
    for i, k in enumerate("pqer"):
        im = Image.open(icons[k]).convert("RGB")
        B.paste(im.resize((S, S), Image.LANCZOS), (LBL + i * (S + GAP), y))
        x64 = LBL + 4 * S + 3 * GAP + 40 + i * (s + GAP)
        B.paste(im.resize((s, s), Image.LANCZOS), (x64, y + (S - s) // 2))
        if k == "p" and name != "current": d.rectangle([LBL - 3, y - 3, LBL + S + 2, y + S + 2], outline=(64, 220, 200), width=3)
B.save(os.path.join(H, "board.jpg"), quality=92); print(os.path.join(H, "board.jpg"))
