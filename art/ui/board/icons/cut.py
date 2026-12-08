# Cuts the painted icon sheets (pieces on flat magenta) into transparent 128 px PNGs and installs them.
#   sheet.png        -> cocos/assets/resources/skin/board/icons/{role-*,dmg-*}.png
#   status-sheet.png -> cocos/assets/resources/status/<id>.png   (same set as the existing status icons)
# Usage: python cut.py [sheet|status]
import os, sys, numpy as np
from PIL import Image
from scipy import ndimage
B = os.path.dirname(os.path.abspath(__file__)); R = os.path.abspath(os.path.join(B, "../../../.."))
JOBS = {
    "sheet": ("sheet.png", os.path.join(R, "cocos/assets/resources/skin/board/icons"),
              ["role-tank", "role-fighter", "role-assassin", "role-marksman", "role-mage", "role-support", "dmg-physical", "dmg-magic"]),
    "status": ("status-sheet.png", os.path.join(R, "cocos/assets/resources/status"),
               ["haste", "undying", "shroud", "sanctuary", "taunt", "stone", "frenzy", "grievous", "shred", "burn", "chill", "exhaust", "taunted"]),
}
for job in (sys.argv[1:] or JOBS.keys()):
    src, dst, names = JOBS[job]
    if not os.path.exists(os.path.join(B, src)): print("missing", src); continue
    os.makedirs(dst, exist_ok=True); os.makedirs(os.path.join(B, "pieces"), exist_ok=True)
    im = np.asarray(Image.open(os.path.join(B, src)).convert("RGB")).astype(int)
    r, g, b = im[..., 0], im[..., 1], im[..., 2]
    mag = (r > 150) & (b > 150) & (g < 110) & (np.abs(r - b) < 90)
    # pieces = blobs of non-magenta; small specks (sparkles) join the nearest piece by dilation
    lab, n = ndimage.label(ndimage.binary_dilation(~mag, iterations=14))
    boxes = [s for s in ndimage.find_objects(lab) if (s[0].stop - s[0].start) * (s[1].stop - s[1].start) > 6000]
    rows = sorted(boxes, key=lambda s: (s[0].start + s[0].stop) / 2)
    # group into rows by centre y, then left to right
    out, cur = [], []
    for s in rows:
        if cur and abs((s[0].start + s[0].stop) / 2 - (cur[0][0].start + cur[0][0].stop) / 2) > 120: out.append(cur); cur = []
        cur.append(s)
    if cur: out.append(cur)
    ordered = [s for row in out for s in sorted(row, key=lambda s: s[1].start)]
    print(job, "pieces", len(ordered), "names", len(names))
    for name, s in zip(names, ordered):
        y0, y1, x0, x1 = s[0].start, s[0].stop, s[1].start, s[1].stop
        crop = im[y0:y1, x0:x1]; m = mag[y0:y1, x0:x1]
        cr, cg, cb = crop[..., 0], crop[..., 1], crop[..., 2]
        spill = np.clip((np.minimum(cr, cb) - cg - 40) / 120.0, 0, 1)
        a = np.where(m, 0, 255 * (1 - spill)).astype(np.uint8)
        o = crop.copy()
        o[..., 0] = np.where(spill > 0, np.minimum(o[..., 0], cg + 40), o[..., 0]); o[..., 2] = np.where(spill > 0, np.minimum(o[..., 2], cg + 40), o[..., 2])
        img = Image.fromarray(np.dstack([o, a]).astype(np.uint8), "RGBA")
        bb = img.getbbox() or (0, 0, img.width, img.height); img = img.crop(bb)
        side = max(img.size); sq = Image.new("RGBA", (side, side), (0, 0, 0, 0)); sq.alpha_composite(img, ((side - img.width) // 2, (side - img.height) // 2))
        sq = sq.resize((128, 128), Image.LANCZOS)
        sq.save(os.path.join(B, "pieces", name + ".png")); sq.save(os.path.join(dst, name + ".png"))
        print(" ", name, bb)
