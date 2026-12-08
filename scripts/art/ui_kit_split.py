"""Split UI-kit sheets (9-slice pieces painted on flat magenta, art/ui/kit/sheets/<group>.png) into trimmed RGBA pieces
art/ui/kit/<group>/<name>.png and measure 9-slice insets into art/ui/kit/slices.json.

Key: alpha from RGB distance to #FF00FF, colour un-mixed from magenta (soft edges keep no pink fringe).
Pieces: connected parts of the alpha mask (dilated so glows stay with their piece), grouped into rows by vertical
overlap, left to right; names come from layout.json {"<group>": [[row names...], ...]}.
Insets: per side, the corner ends where the column (row) profile settles to the plain edge/centre profile
(deviation from the median middle profile under a threshold for a run of pixels), plus a small margin.
Usage: python scripts/art/ui_kit_split.py <kit dir> [group ...]
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

FIXED = ("icon-btn", "timer-", "slider-knob", "toggle-")
MAG = np.array([255.0, 0.0, 255.0])


def key(im, glow=None):
    px = np.asarray(im.convert("RGB")).astype(np.float32)
    d = np.sqrt(((px - MAG) ** 2).sum(-1))
    a = np.clip((d - 40.0) / (150.0 - 40.0), 0, 1)
    # border pixels of the sheet are background no matter what
    safe = np.maximum(a, 1e-3)[..., None]
    rgb = (px - (1 - a[..., None]) * MAG) / safe
    rgb = np.clip(rgb, 0, 255)
    soft = np.clip((1 - a) * 4, 0, 1)  # fully on soft edges / glows, off inside solid paint
    spill = np.clip(np.minimum(rgb[..., 0], rgb[..., 2]) - rgb[..., 1], 0, None) * soft  # pink left in glows
    rgb[..., 0] -= spill
    rgb[..., 2] -= spill
    # soft edges and glows painted over magenta keep a pink cast even after un-mixing: take their colour from the
    # nearest solid pixel (the rim that casts the glow), keep their alpha
    solid = a >= 0.9
    _, (iy, ix) = ndimage.distance_transform_edt(~solid, return_indices=True)
    rgb = np.where(solid[..., None], rgb, rgb[iy, ix])
    if glow is not None:  # p = a*C + (1-a)*magenta: pixels on that line are the glow; take C, a from the projection
        C = np.array(glow, np.float32)
        v = C - MAG
        q = px - MAG
        t = np.clip((q * v).sum(-1) / (v * v).sum(), 0, 1)
        res = np.sqrt(((q - t[..., None] * v) ** 2).sum(-1))
        on = (res < 45) & (t < 0.97)
        a = np.where(on, t, a)
        rgb = np.where(on[..., None], C, rgb)
    out = np.dstack([rgb, a * 255]).astype(np.uint8)
    return out


TEAL, GOLD, RED = (40, 225, 205), (255, 196, 70), (235, 50, 40)
GLOWY = {"btn-teal-hover": TEAL, "icon-btn-glow": TEAL, "hand-playable": TEAL, "input-focus": TEAL, "timer-fill": TEAL,
         "btn-gold-hover": GOLD, "hand-selected": GOLD, "phase-on": GOLD,
         "btn-red-hover": RED, "input-error": RED, "modal-danger": RED}


def pieces(rgba, want, raw=None):
    a = rgba[..., 3] > 25
    lab, n = ndimage.label(ndimage.binary_dilation(a, iterations=6))
    boxes = []
    for i, sl in enumerate(ndimage.find_objects(lab)):
        y, x = sl
        if (y.stop - y.start) * (x.stop - x.start) < 900:
            continue
        boxes.append([x.start, y.start, x.stop, y.stop, i + 1])
    boxes.sort(key=lambda b: b[1])
    rows = []
    for b in boxes:
        for r in rows:
            if b[1] < r["y1"] and b[3] > r["y0"]:  # vertical overlap = same row
                r["b"].append(b); r["y0"] = min(r["y0"], b[1]); r["y1"] = max(r["y1"], b[3]); break
        else:
            rows.append({"y0": b[1], "y1": b[3], "b": [b]})
    rows = [sorted(r["b"], key=lambda b: b[0]) for r in rows]
    got = [len(r) for r in rows]
    exp = [len(r) for r in want]
    if got != exp:
        raise SystemExit(f"layout mismatch: found rows {got}, expected {exp}")
    out = {}
    for names, r in zip(want, rows):
        for name, (x0, y0, x1, y1, i) in zip(names, r):
            src = key(raw, GLOWY[name]) if raw is not None and name in GLOWY else rgba
            sub = src[y0:y1, x0:x1].copy()
            sub[..., 3] = np.where(lab[y0:y1, x0:x1] == i, sub[..., 3], 0)
            im = Image.fromarray(sub, "RGBA")
            bb = Image.fromarray((sub[..., 3] > 8).astype(np.uint8) * 255).getbbox()
            out[name] = im.crop(bb)
    return out


def side(dev, run=10, thr=None):
    """index where a profile deviation series settles (stays under thr for `run` steps)."""
    n = len(dev)
    for i in range(n - run):
        if (dev[i:i + run] < thr).all():
            return i
    return n // 2


def insets(im):
    p = np.asarray(im).astype(np.float32)
    rgb = p[..., :3] * (p[..., 3:] / 255.0)
    pa = np.concatenate([rgb, p[..., 3:]], -1)
    h, w = pa.shape[:2]
    res = {}
    for axis, (lo, hi) in (("x", ("left", "right")), ("y", ("top", "bottom"))):
        prof = pa if axis == "x" else pa.transpose(1, 0, 2)  # columns along dim 1
        L = prof.shape[1]
        mid = prof[:, int(L * 0.3):int(L * 0.7)]
        med = np.median(mid, axis=1)
        dev = np.abs(prof - med[:, None]).mean(axis=(0, 2))
        thr = max(np.percentile(dev[int(L * 0.3):int(L * 0.7)], 60) * 2.5, 4.0)
        a = side(dev, thr=thr)
        b = side(dev[::-1], thr=thr)
        a, b = a + 3, b + 3
        if a + b > L - 4:  # nothing stretchable (round piece): pin all but the middle pixel
            a = b = (L - 1) // 2
        res[lo], res[hi] = int(a), int(b)
    return res


def main(kit, groups):
    kit = Path(kit)
    layout = json.loads((kit / "layout.json").read_text(encoding="utf8"))
    sj = kit / "slices.json"
    slices = json.loads(sj.read_text(encoding="utf8")) if sj.exists() else {}
    for g in groups or layout:
        raw = Image.open(kit / "sheets" / f"{g}.png")
        rgba = key(raw)
        got = pieces(rgba, layout[g], raw)
        (kit / g).mkdir(exist_ok=True)
        for name, im in got.items():
            f = f"{g}/{name}.png"
            im.save(kit / f)
            ins = insets(im)
            entry = {"file": f, "w": im.width, "h": im.height, "insets": ins}
            if any(name.startswith(k) for k in FIXED):  # round or knob pieces: draw at size, never stretch
                entry["insets"] = {"left": (im.width - 1) // 2, "right": (im.width - 1) // 2,
                                   "top": (im.height - 1) // 2, "bottom": (im.height - 1) // 2}
                entry["fixed"] = True
            slices[f"{g}/{name}"] = entry
            print(f, im.size, ins)
    sj.write_text(json.dumps(slices, indent=1), encoding="utf8")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2:])
