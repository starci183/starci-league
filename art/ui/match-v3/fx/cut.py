# Crop the 3x2 grid of fx/sheet.png into fx/<name>.png (black = transparent via luminance alpha, for normal or screen blending)
from PIL import Image
import numpy as np, sys, os
d = os.path.dirname(os.path.abspath(__file__)); im = Image.open(os.path.join(d, 'sheet.png')).convert('RGB').resize((1536, 1024))
names = [['halo-gold', 'halo-violet', 'flare'], ['streak', 'ring', 'sparkle']]
for r in range(2):
    for c in range(3):
        a = np.array(im.crop((c * 512, r * 512, c * 512 + 512, r * 512 + 512))).astype(float)
        al = a.max(2); al = np.clip((al - 8) / 247, 0, 1)
        rgb = np.where(al[..., None] > 0, a / np.maximum(al[..., None], 1e-3), 0).clip(0, 255)
        out = Image.fromarray(np.dstack([rgb, al * 255]).astype('uint8'), 'RGBA')
        if names[r][c].startswith('halo'):  # tight crop so the halo can be stretched onto the card bounds
            ys, xs = np.where(al > .12); out = out.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
        out.save(os.path.join(d, names[r][c] + '.png'))
print('cut')
