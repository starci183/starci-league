"""preview.jpg: the Cocos board crop with each icon set in the hero-card sockets (real size), plus the six icons large."""
import sys
from PIL import Image, ImageDraw, ImageFont
S = 'C:/Users/Hi/AppData/Local/Temp/claude/s/041523578867/scratchpad/cb-crop.png'
F = ImageFont.truetype('D:/Repositories/starci-league/cocos/assets/resources/fonts/Spectral-Bold.ttf', 34)
ROLES = ['tank', 'fighter', 'assassin', 'mage', 'marksman', 'support']
TOP = ['marksman', 'tank', 'fighter', 'support']; BOT = ['mage', 'tank', 'fighter', 'mage']
base = Image.open(S).convert('RGBA')
def socket(img, x, y, ico, disc):
    D = 40
    if disc:
        img.alpha_composite(Image.open(ico).resize((D, D), Image.LANCZOS), (x - D // 2, y - D // 2)); return
    d = ImageDraw.Draw(img); d.ellipse((x - 19, y - 19, x + 19, y + 19), fill=(8, 10, 20, 255), outline=(232, 190, 96, 255), width=2)
    g = 28; img.alpha_composite(Image.open(ico).resize((g, g), Image.LANCZOS), (x - g // 2, y - g // 2))
labs = {'0': 'Hiện tại', 'a': 'A · Huy hiệu vàng', 'b': 'B · Nét ngà', 'c': 'C · Màu đá quý'}
panels = []
for k in '0abc':
    p = base.copy()
    if k != '0':
        for i in range(4):
            socket(p, 31 + i * 212, 65, f'{k}-{TOP[i]}.png', k == 'a'); socket(p, 31 + i * 212, 411, f'{k}-{BOT[i]}.png', k == 'a')
    panels.append(p)
W, H = base.size
out = Image.new('RGB', (2 * W + 30, 2 * (H + 56) + 360), (12, 10, 24)); d = ImageDraw.Draw(out)
for i, (k, p) in enumerate(zip('0abc', panels)):
    X, Y = (i % 2) * (W + 30), (i // 2) * (H + 56)
    d.text((X + 8, Y + 6), labs[k], font=F, fill=(240, 210, 140)); out.paste(p.convert('RGB'), (X, Y + 52))
Y0 = 2 * (H + 56) + 10
for r, k in enumerate('abc'):
    d.text((10, Y0 + r * 115 + 30), k.upper(), font=F, fill=(240, 210, 140))
    for j, role in enumerate(ROLES):
        ico = Image.open(f'{k}-{role}.png').resize((100, 100), Image.LANCZOS); out.paste(ico, (70 + j * 120, Y0 + r * 115), ico)
        sm = Image.open(f'{k}-{role}.png').resize((34, 34), Image.LANCZOS); out.paste(sm, (860 + j * 60, Y0 + r * 115 + 33), sm)
out.save('preview.jpg', quality=90)
