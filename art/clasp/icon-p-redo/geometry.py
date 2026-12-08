"""Geometry proof per variant: Blender clay | Blender colour | painted icon with the Blender silhouette as a cyan outline.
Also prints the silhouette IoU (painted subject vs Blender alpha). Usage: python geometry.py v1 [v2 ...]"""
import os, sys
import numpy as np
from PIL import Image, ImageFilter
H = os.path.dirname(os.path.abspath(__file__)); G = os.path.join(H, "guide"); T = 512
VIEW = {"v1": "a", "v2": "b", "v3": "c"}   # guide camera each variant was painted over
for v in sys.argv[1:]:
    w = VIEW[v]
    alpha = Image.open(os.path.join(G, f"p-guide-{w}-alpha.png")).split()[-1].resize((T, T))
    m = np.array(alpha) > 128
    edge = np.array(Image.fromarray((m * 255).astype("uint8")).filter(ImageFilter.FIND_EDGES).filter(ImageFilter.MaxFilter(3))) > 0
    p = os.path.join(H, v, "clasp", "p.png")
    if not os.path.exists(p): continue
    ic = Image.open(p).convert("RGB").resize((T, T), Image.LANCZOS); a = np.array(ic)
    lum = a.mean(2); subj = lum > np.percentile(lum, 55)           # rough painted-subject mask (bright vs dark ground)
    iou = (subj & m).sum() / max((subj | m).sum(), 1)
    a[edge] = (0, 255, 255)
    out = Image.new("RGB", (T * 3, T))
    for i, im in enumerate([Image.open(os.path.join(G, f"p-guide-{w}-clay.png")).convert("RGB").resize((T, T)),
                            Image.open(os.path.join(G, f"p-guide-{w}-color.png")).convert("RGB").resize((T, T)), Image.fromarray(a)]):
        out.paste(im, (i * T, 0))
    f = os.path.join(H, v, "p-geometry.jpg"); out.save(f, quality=90); print(v, f, "silhouette IoU %.2f" % iou)
