# Cut card design A sheets into frame pieces (magenta key) for the visualize: ../short-a/<name>.png + geometry printout.
import sys, numpy as np, scipy.ndimage as nd
from PIL import Image
exec(open('preview.py', encoding='utf-8').read().split('def compose')[0])
def save(sheet, names):
    for p, n in zip(pieces(sheet), names):
        if not n: continue
        p.save(f'../short-a/{n}.png'); al = np.array(p)[..., 3]; inner = al == 0
        lab, _ = nd.label(np.pad(inner, 1, constant_values=True)); lab = lab[1:-1, 1:-1]
        ext = nd.label(np.pad(inner, 1, constant_values=True))[0][0, 0]; win = inner & (lab != ext)
        sizes = nd.sum(win, lab, range(lab.max() + 1)); big = np.argmax(sizes); ys, xs = np.where(lab == big)
        print(n, p.size, 'window', xs.min(), ys.min(), xs.max(), ys.max())
save('design-a.png', ['spell', 'attack', 'skill-q', 'back-deck'])
import os
if os.path.exists('design-a2.png'): save('design-a2.png', ['item', 'skill-e', 'skill-r', 'back-skill'])
