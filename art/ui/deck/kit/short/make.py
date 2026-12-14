# Owner 2026-12-10 "lá bài cảm giác hơi dài? chỉ cần lá bài và tên được k? không cần mô tả":
# short cards = the same painted frames with the rules-text box sliced out (cut only through plain dark plate rows,
# so the joins are invisible). Backs lose the same share of height through plain rows above and below the emblem.
from PIL import Image
import os
K = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def cut(src, dst, keep):
    im = Image.open(src); parts = [im.crop((0, a, im.width, b)) for a, b in keep]
    out = Image.new('RGBA', (im.width, sum(p.height for p in parts))); y = 0
    for p in parts: out.paste(p, (0, y)); y += p.height
    out.save(dst); return out.size
for n in ['attack', 'spell', 'item']: print(n, cut(f'{K}/deck-one-c/{n}.png', f'{K}/short/{n}.png', [(0, 532), (712, 775)]))
for n in ['skill-q', 'skill-e', 'skill-r']: print(n, cut(f'{K}/skill-one-b/{n}.png', f'{K}/short/{n}.png', [(0, 545), (676, 774)]))
for n in ['deck', 'skill']: print('back', n, cut(f'{K}/back-one/{n}.png', f'{K}/short/back-{n}.png', [(0, 160), (252, 668), (792, 884)]))
# skill frames: same 595-ish height as deck frames; the mana socket is lifted out whole (round mask) and set back,
# 80% size, on the shortened bottom border.
from PIL import ImageDraw
for n in ['skill-q', 'skill-e', 'skill-r']:
    im = Image.open(f'{K}/skill-one-b/{n}.png')
    out = Image.new('RGBA', (im.width, 522 + 62)); out.paste(im.crop((0, 0, im.width, 522)), (0, 0)); out.paste(im.crop((0, 712, im.width, 774)), (0, 522))
    cx, cy, r = 208, 724, 50
    sock = im.crop((cx - r, cy - r, cx + r, cy + r)); m = Image.new('L', sock.size, 0); ImageDraw.Draw(m).ellipse((1, 1, 2 * r - 2, 2 * r - 2), fill=255)
    sock.putalpha(Image.composite(sock.getchannel('A'), m, m)); s = int(2 * r * .8); sock = sock.resize((s, s), Image.LANCZOS)
    out.alpha_composite(sock, (cx - s // 2, out.height - s - 4)); out.save(f'{K}/short/{n}.png'); print(n, out.size)
