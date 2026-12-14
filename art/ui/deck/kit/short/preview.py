# Preview the short-card designs: cut the 4 pieces of each design-<x>.png (magenta key), put real art in the window and the
# name on the plate, and lay all designs side by side -> preview.jpg
import sys, os, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
R = 'D:/Repositories/starci-league/'; CA = R + 'cocos/assets/resources/art/cards/'
ARTS = [(CA + 'frenzy.png', 'Cuồng Nộ'), (CA + 'basic-attack.png', 'Đánh Thường'), (R + 'art/solenne/final/q-sunrise-bash.png', 'Đập Bình Minh'), (None, '')]
F = ImageFont.truetype('D:/Repositories/starci-league/cocos/assets/resources/fonts/AlegreyaSC-Bold.ttf', 30)
def pieces(p):
    im = Image.open(p).convert('RGB').resize((1536, 1024)); a = np.array(im).astype(int)
    mag = (a[..., 0] > 200) & (a[..., 1] < 80) & (a[..., 2] > 200)
    cols = (~mag).sum(0) > 4; xs = []; x = 0
    while x < 1536:
        if cols[x]:
            s = x
            while x < 1536 and cols[x]: x += 1
            if x - s > 80: xs.append((s, x))
        x += 1
    out = []
    for s, e in xs[:4]:
        rows = (~mag[:, s:e]).sum(1) > 4; ys = np.where(rows)[0]; y0, y1 = ys.min(), ys.max() + 1
        rgba = np.dstack([a[y0:y1, s:e], np.where(mag[y0:y1, s:e], 0, 255)]).astype('uint8')
        out.append(Image.fromarray(rgba, 'RGBA').filter(ImageFilter.SMOOTH) if False else Image.fromarray(rgba, 'RGBA'))
    return out
def compose(fr, art, name):
    w, h = fr.size; base = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    if art:
        al = np.array(fr)[..., 3]; inner = al == 0
        # fill only the enclosed window: flood from outside to find the exterior
        from PIL import ImageDraw as D
        import scipy.ndimage as nd
        lab, _ = nd.label(np.pad(inner, 1, constant_values=True)); lab = lab[1:-1, 1:-1]
        win = inner & (lab != lab[0, 0]) if False else inner & (lab != nd.label(np.pad(inner, 1, constant_values=True))[0][0, 0])
        m = Image.fromarray(np.where(win, 255, 0).astype('uint8'))
        bb = m.getbbox()
        if bb:
            ai = Image.open(art).convert('RGBA'); bw, bh = bb[2] - bb[0] + 8, bb[3] - bb[1] + 8; sc = max(bw / ai.width, bh / ai.height)
            ai = ai.resize((int(ai.width * sc), int(ai.height * sc))); ox = bb[0] - 4 - (ai.width - bw) // 2; oy = bb[1] - 4 - (ai.height - bh) // 3
            layer = Image.new('RGBA', (w, h)); layer.paste(ai, (ox, oy)); mm = m.filter(ImageFilter.MaxFilter(5))
            base.paste(layer, (0, 0), mm)
    base.alpha_composite(fr)
    if name:
        d = ImageDraw.Draw(base); tw = d.textlength(name, font=F); y = int(h * .915) - 18
        d.text(((w - tw) / 2 + 2, y + 2), name, font=F, fill=(0, 0, 0, 200)); d.text(((w - tw) / 2, y), name, font=F, fill=(255, 236, 190, 255))
    return base
rows = []
for x in sys.argv[1:]:
    ps = pieces(f'design-{x}.png'); cards = [compose(p, ARTS[i][0], ARTS[i][1]).resize((300, int(300 * p.height / p.width))) for i, p in enumerate(ps)]
    H = max(c.height for c in cards); row = Image.new('RGB', (1300, H + 70), (24, 28, 44)); d = ImageDraw.Draw(row)
    d.text((14, 10), 'Mẫu ' + x.upper(), font=F, fill=(232, 190, 96))
    for i, c in enumerate(cards): row.paste(c, (60 + i * 310, 60), c)
    rows.append(row)
out = Image.new('RGB', (1300, sum(r.height for r in rows)), (24, 28, 44)); y = 0
for r in rows: out.paste(r, (0, y)); y += r.height
out.save('preview.jpg', quality=90); print(out.size)
