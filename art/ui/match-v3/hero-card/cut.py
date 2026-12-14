"""Cut sheet-<x>.png (two frames on magenta) into <x>-us.png / <x>-en.png and measure the holes
(portrait window, HP groove, role socket) into layout.json. Usage: python cut.py a b c"""
import json, sys
import numpy as np
from PIL import Image
from scipy import ndimage
MAG = np.array([255.0, 0, 255.0])
lay = json.load(open('layout.json')) if __import__('os').path.exists('layout.json') else {}
for x in sys.argv[1:]:
    im = Image.open(f'sheet-{x}.png').convert('RGB'); px = np.asarray(im).astype(np.float32)
    d = np.sqrt(((px - MAG) ** 2).sum(-1)); a = np.clip((d - 40) / 110, 0, 1)
    rgb = np.clip((px - (1 - a[..., None]) * MAG) / np.maximum(a, 1e-3)[..., None], 0, 255)
    solid = a > 0.5
    lab, n = ndimage.label(ndimage.binary_dilation(solid, iterations=6))
    sizes = ndimage.sum(np.ones_like(lab), lab, range(1, n + 1))
    big = sorted(np.argsort(sizes)[-2:] + 1, key=lambda k: ndimage.find_objects(lab)[k - 1][1].start)
    for side, k in zip(('us', 'en'), big):
        sl = ndimage.find_objects(lab)[k - 1]
        m = (lab[sl] == k)
        aa = (a[sl] * m)
        out = np.dstack([rgb[sl], aa * 255]).astype(np.uint8)
        Image.fromarray(out, 'RGBA').save(f'{x}-{side}.png')
        H, W = aa.shape
        # holes: transparent regions not connected to the border
        hole = aa < 0.5
        hl, hn = ndimage.label(hole)
        border = set(np.unique(np.concatenate([hl[0], hl[-1], hl[:, 0], hl[:, -1]])))
        holes = []
        for i, s in enumerate(ndimage.find_objects(hl), 1):
            if i in border: continue
            area = int((hl[s] == i).sum())
            if area < 150: continue
            holes.append(dict(x=s[1].start, y=s[0].start, w=s[1].stop - s[1].start, h=s[0].stop - s[0].start, area=area))
        holes.sort(key=lambda h: -h['area'])
        win = holes[0] if holes else None
        if win:  # window mask (white = art shows), dilated a little to tuck under the rim
            wi = max(range(1, hn + 1), key=lambda i: (hl == i).sum() if i not in border else -1)
            mk = ndimage.binary_dilation(hl == wi, iterations=4)
            Image.fromarray((mk * 255).astype(np.uint8), 'L').save(f'{x}-{side}-win.png')
            ys = [y for y in range(0, H, 6) if mk[y].any()] + [max(np.where(mk.any(1))[0])]
            Lp = [(np.where(mk[y])[0].min(), y) for y in ys]; Rp = [(np.where(mk[y])[0].max(), y) for y in ys][::-1]
            win['poly'] = 'polygon(' + ','.join(f'{100*px/W:.2f}% {100*py/H:.2f}%' for px, py in Lp + Rp) + ')'
        rest = holes[1:]
        hp = max((h for h in rest if h['w'] > 2.5 * h['h']), key=lambda h: h['w'], default=None)
        sock = min((h for h in rest if 0.7 < h['w'] / max(1, h['h']) < 1.4 and h['y'] < H * 0.4), key=lambda h: h['x'] + h['y'], default=None)
        lay[f'{x}-{side}'] = dict(w=W, h=H, win=win, hp=hp, sock=sock, holes=rest[:6])
        print(x, side, W, H, 'win', win, 'hp', hp, 'sock', sock)
import os
ov = json.load(open('overrides.json')) if os.path.exists('overrides.json') else {}
for k, v in ov.items():
    if k in lay: lay[k].update(v)
json.dump(lay, open('layout.json', 'w'), indent=1)
open('layout.js', 'w').write('window.HCL = ' + json.dumps(lay) + ';\n')
