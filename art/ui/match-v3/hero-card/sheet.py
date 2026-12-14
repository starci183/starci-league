"""compare.jpg (board crops) + closeup.jpg (Pyrra/Lirien) for current vs A/B/C. Run from match-v3 after rendering out/hc-*.png."""
from PIL import Image, ImageDraw, ImageFont
F = ImageFont.truetype('D:/Repositories/starci-league/cocos/assets/resources/fonts/Spectral-Bold.ttf', 40)
labs = {'0': 'Hiện tại', 'a': 'A · Chân dung lớn', 'b': 'B · Vòm điện thờ', 'c': 'C · Huy hiệu khiên'}
W, H = 900, 640; o = Image.new('RGB', (2 * W + 30, 2 * (H + 60) + 30), (12, 10, 24)); d = ImageDraw.Draw(o)
for i, x in enumerate('0abc'):
    im = Image.open(f'out/hc-{x}.png').convert('RGB').crop((370, 160, 1270, 800))
    X = (i % 2) * (W + 30); Y = (i // 2) * (H + 90)
    d.text((X + 10, Y + 4), labs[x], font=F, fill=(240, 210, 140)); o.paste(im, (X, Y + 60))
o.save('hero-card/compare.jpg', quality=88)
c = Image.new('RGB', (4 * 490 + 10, 380), (12, 10, 24)); d = ImageDraw.Draw(c)
for i, x in enumerate('0abc'):
    im = Image.open(f'out/hc-{x}.png').convert('RGB'); X = i * 490
    d.text((X + 10, 2), labs[x].split(' · ')[0], font=F, fill=(240, 210, 140))
    c.paste(im.crop((372, 160, 592, 460)), (X + 10, 60)); c.paste(im.crop((372, 466, 592, 766)), (X + 240, 60))
c.resize((c.width * 3 // 2, c.height * 3 // 2)).save('hero-card/closeup.jpg', quality=90)
