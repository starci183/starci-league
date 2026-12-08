"""Clasp Q/E redo review board: row 1 = current P Q E R; then P v2 (icon-p-redo) + each Q variant x E variant + R,
at 256 and 64 px. Usage: python board.py (writes board.jpg here)"""
import os
from PIL import Image, ImageDraw, ImageFont
H = os.path.dirname(os.path.abspath(__file__)); F = os.path.join(H, "../final")
P2 = os.path.join(H, "../icon-p-redo/v2/clasp/p.png")
cur = {"p": f"{F}/p-ancient-core.png", "q": f"{F}/q-magnet-clamp.png", "e": f"{F}/e-seize.png", "r": f"{F}/r-pulse-shutdown.png"}
rows = [("current", cur)]
for qi in (1, 2, 3):
    for ei in (4, 5, 2):
        q, e = f"{H}/q{qi}/clasp/q.png", f"{H}/e{ei}/clasp/e.png"
        if os.path.exists(q) and os.path.exists(e):
            rows.append((f"q{qi} e{ei}", {"p": P2, "q": q, "e": e, "r": cur["r"]}))
try: font = ImageFont.truetype("arial.ttf", 22)
except OSError: font = ImageFont.load_default()
LBL, GAP, S, s = 100, 10, 256, 64
W = LBL + 4 * S + 3 * GAP + 40 + 4 * s + 3 * GAP + 20
B = Image.new("RGB", (W, len(rows) * (S + GAP) + 50), (18, 18, 20)); d = ImageDraw.Draw(B)
d.text((LBL, 12), "P (v2)        Q            E            R (kept)      256 px                    64 px", fill=(200, 200, 200), font=font)
cache = {}
def im(f, z):
    if (f, z) not in cache: cache[f, z] = Image.open(f).convert("RGB").resize((z, z), Image.LANCZOS)
    return cache[f, z]
for j, (name, icons) in enumerate(rows):
    y = 44 + j * (S + GAP); d.text((10, y + S // 2 - 12), name, fill=(230, 230, 230), font=font)
    for i, k in enumerate("pqer"):
        B.paste(im(icons[k], S), (LBL + i * (S + GAP), y))
        B.paste(im(icons[k], s), (LBL + 4 * S + 3 * GAP + 40 + i * (s + GAP), y + (S - s) // 2))
B.save(os.path.join(H, "board.jpg"), quality=90)
# compact 64 px only sheet (what the player sees in hand)
C = Image.new("RGB", (LBL + 4 * (s + GAP), len(rows) * (s + GAP) + 10), (18, 18, 20)); dc = ImageDraw.Draw(C)
for j, (name, icons) in enumerate(rows):
    y = 5 + j * (s + GAP); dc.text((6, y + 20), name, fill=(230, 230, 230), font=font)
    for i, k in enumerate("pqer"): C.paste(im(icons[k], s), (LBL + i * (s + GAP), y))
C.save(os.path.join(H, "board-64.png")); print(os.path.join(H, "board.jpg"))
