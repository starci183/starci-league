# Cuts art/ui/board/zones.png (pieces on flat magenta) into transparent PNGs and installs the board skin.
# Usage: python cut.py   (writes art/ui/board/pieces/*.png and cocos/assets/resources/skin/board/*)
import os, numpy as np
from PIL import Image
from scipy import ndimage
B = os.path.dirname(os.path.abspath(__file__)); R = os.path.abspath(os.path.join(B, "../../.."))
DST = os.path.join(R, "cocos/assets/resources/skin/board"); os.makedirs(DST, exist_ok=True); os.makedirs(os.path.join(B, "pieces"), exist_ok=True)
im = np.asarray(Image.open(os.path.join(B, "zones.png")).convert("RGB")).astype(int)
r, g, b = im[..., 0], im[..., 1], im[..., 2]
# magenta-ness: strong red and blue, weak green
mag = (r > 150) & (b > 150) & (g < 110) & (np.abs(r - b) < 90)
solid = ~mag
lab, n = ndimage.label(ndimage.binary_opening(solid, iterations=2))
boxes = [s for s in ndimage.find_objects(lab) if (s[0].stop - s[0].start) * (s[1].stop - s[1].start) > 4000]
boxes.sort(key=lambda s: (round(s[0].start / 200), s[1].start))
NAMES = ["zone-ally", "zone-enemy", "zone-locked", "zone-pile", "frame-ally", "frame-enemy", "plate"]
for name, s in zip(NAMES, boxes):
    crop = im[s[0].start:s[0].stop, s[1].start:s[1].stop]
    m = mag[s[0].start:s[0].stop, s[1].start:s[1].stop]
    # soft edge: partial magenta fringe -> partial alpha; despill magenta from kept pixels
    cr, cg, cb = crop[..., 0], crop[..., 1], crop[..., 2]
    spill = np.clip((np.minimum(cr, cb) - cg - 40) / 120.0, 0, 1)
    a = np.where(m, 0, (255 * (1 - spill * 0.9))).astype(np.uint8)
    out = crop.copy(); lim = np.minimum(out[..., 0], out[..., 2])
    out[..., 0] = np.where(spill > 0, np.minimum(out[..., 0], cg + 40), out[..., 0]); out[..., 2] = np.where(spill > 0, np.minimum(out[..., 2], cg + 40), out[..., 2])
    rgba = np.dstack([out, a]).astype(np.uint8)
    img = Image.fromarray(rgba, "RGBA")
    img.save(os.path.join(B, "pieces", name + ".png")); img.save(os.path.join(DST, name + ".png"))
    print(name, img.size)
# the mat: as painted (1536x1024), drawn scaled in code so its divider meets the field's middle line
Image.open(os.path.join(B, "mat.png")).convert("RGB").save(os.path.join(DST, "mat.jpg"), quality=92)
print("mat installed")
