"""Exact radial rebuild of Aurelle's symmetric light sprites (owner, 2026-11-30: "không đều" -> symmetric things are built by
code). Takes ONE painted ray from a Codex painting (light on black), and places exact copies of it on computed equal-angle
spokes around one shared centre, then adds a computed hot core and bloom (near-white centre, warm gold falloff).
Keeps the painting as <name>-painted.png and writes the rebuilt <name>.png plus <name>-radial.json (every spoke).

Kinds:
  burst/flare  8 rays on exact 45-degree spokes: the 4 main rays (0/90/180/270) identical, the 4 diagonals identical, shorter.
  star         4 rays on 90-degree spokes: the horizontal pair identical (long), the vertical pair identical (shorter).
  sphere       a true sphere: the painted disc kept inside an exact circle, recentred, computed bloom outside.
  sun          the staff head: 8 long + 8 short rays (22.5-degree steps, as aurelle_geo.py), the painted rim and core kept
               inside an exact circle.
Usage: python scripts/art/guides/aurelle_radial.py <kind> <painted.png> [ray_deg=90]  (ray_deg: which painted ray to copy,
screen degrees counter-clockwise from the right, 90 = the upper ray)"""
import json
import math
import os
import shutil
import sys

import numpy as np
from PIL import Image, ImageFilter

kind, src = sys.argv[1], sys.argv[2]
if kind == "sphere":
    # a TRUE sphere: fit the painted disc (centre = centroid, radius from its area), keep the painting inside an exact circle
    # with a 3 px soft edge, recentre it in the box, and add a computed soft bloom just outside
    N = 1024
    painted = src[:-4] + "-painted.png"
    if not os.path.exists(painted):
        shutil.copy(src, painted)
    a = np.array(Image.open(painted).convert("RGB").resize((N, N), Image.LANCZOS)).astype(np.float32) / 255
    m = a.max(2) > 0.6
    ys, xs = np.nonzero(m)
    cx, cy, R = float(xs.mean()), float(ys.mean()), float(math.sqrt(m.sum() / math.pi))
    yy, xx = np.mgrid[0:N, 0:N]
    S = 0.40 * N / (0.95 * R)  # the sphere (the painted soft edge falls just outside the exact circle)'s radius becomes 40% of the box
    srcx = cx + (xx - N / 2) / S
    srcy = cy + (yy - N / 2) / S
    sx = np.clip(srcx.astype(int), 0, N - 1)
    sy = np.clip(srcy.astype(int), 0, N - 1)
    d = np.hypot(xx - N / 2, yy - N / 2)
    inside = np.clip((0.40 * N - d) / 3, 0, 1)[..., None]
    body = a[sy, sx] * inside
    body = np.maximum(body, np.exp(-((d - 0.40 * N) / (0.05 * N)) ** 2)[..., None] * np.array([1.0, 0.85, 0.45]) * 0.85 * inside)
    bloom = np.exp(-np.clip(d - 0.40 * N, 0, None) / (0.035 * N))[..., None] * (1 - inside) * np.array([1.0, 0.8, 0.4]) * 0.55
    out = np.clip(body + bloom, 0, 1)
    Image.fromarray((out * 255).astype(np.uint8)).save(src)
    json.dump({"kind": kind, "painted": painted, "fit_centre": [cx, cy], "fit_radius": R, "radius_px": 0.4 * N}, open(src[:-4] + "-radial.json", "w"), indent=1)
    print("sphere", src, "fit r", round(R, 1))
    raise SystemExit(0)
RAY_DEG = float(sys.argv[3]) if len(sys.argv) > 3 else 90.0
N = 1024
painted = src[:-4] + "-painted.png"
if not os.path.exists(painted):
    shutil.copy(src, painted)
im = Image.open(painted).convert("RGB").resize((N, N), Image.LANCZOS)
a = np.array(im).astype(np.float32) / 255
lum = a.max(2)
# one shared centre: the centroid of the hottest pixels
hot = lum >= np.quantile(lum, 0.995)
ys, xs = np.nonzero(hot)
cx, cy = float(xs.mean()), float(ys.mean())

# refine the painted ray's true angle (within 10 degrees of RAY_DEG): the direction with the most light along its line
def along(deg):
    t = math.radians(deg)
    rs = np.arange(20, N // 2 - 10)
    px = np.clip((cx + rs * math.cos(t)).astype(int), 0, N - 1)
    py = np.clip((cy - rs * math.sin(t)).astype(int), 0, N - 1)
    return float(lum[py, px].sum())


RAY_DEG = float(max(np.arange(RAY_DEG - 10, RAY_DEG + 10.01, 0.5), key=along))
# the painted ray, rotated so it points right from the centre (PIL rotates counter-clockwise about `center`)
rot = im.rotate(-RAY_DEG, resample=Image.BICUBIC, center=(cx, cy))
r = np.array(rot).astype(np.float32) / 255
axis = r[int(round(cy)), int(cx):].max(1)
L = int(np.nonzero(axis > 0.03)[0].max()) if (axis > 0.03).any() else N // 2 - 8
W = max(18, int(L * 0.16))  # half-width of the strip taken around the ray
strip = r[int(cy) - W:int(cy) + W, int(cx):int(cx) + L + 4].copy()
v = np.linspace(-1, 1, strip.shape[0])[:, None]
u = np.arange(strip.shape[1])[None, :] / max(1, L)
mask = np.exp(-(v / 0.55) ** 4) * np.clip((u - 0.12) / 0.18, 0, 1) * np.clip((1.02 - u) / 0.2, 0, 1)  # soft sides; the core zone left to the computed core
strip = strip * mask[..., None]


def place(canvas, length_scale, width_scale, deg, centre):
    """Adds the ray scaled along/across its axis, pointing at `deg`, onto `canvas` (max blend: light never doubles)."""
    h, w = strip.shape[:2]
    s = Image.fromarray((np.clip(strip, 0, 1) * 255).astype(np.uint8)).resize(
        (max(2, int(w * length_scale)), max(2, int(h * width_scale))), Image.LANCZOS)
    layer = Image.new("RGB", (N, N))
    layer.paste(s, (int(round(centre[0])), int(round(centre[1] - s.size[1] / 2))))
    layer = layer.rotate(deg, resample=Image.BICUBIC, center=centre)
    return np.maximum(canvas, np.array(layer).astype(np.float32) / 255)


C = (N / 2, N / 2)
out = np.zeros((N, N, 3), np.float32)
spokes = []
fit = (N * 0.44) / L  # the longest ray reaches the margin
if kind in ("burst", "flare"):
    for k in range(8):
        main = k % 2 == 0
        ls, ws = (fit, 1.0) if main else (fit * 0.62, 0.8)
        out = place(out, ls, ws, k * 45, C)
        spokes.append({"deg": k * 45, "length_px": L * ls, "main": main})
    core_r, bloom_r = 0.07 * N, 0.2 * N
elif kind == "star":
    for k in range(4):
        long = k % 2 == 0
        ls, ws = (fit, 1.0) if long else (fit * 0.6, 0.85)
        out = place(out, ls, ws, k * 90, C)
        spokes.append({"deg": k * 90, "length_px": L * ls, "long": long})
    core_r, bloom_r = 0.06 * N, 0.16 * N
elif kind == "sun":
    # the painted disk (rim + core) kept inside an exact circle around the shared centre; the rays rebuilt (ratios of aurelle_geo)
    # the painted rim's outer radius, measured between rays (11.25 degrees off the copied ray): where the light drops
    t = math.radians(RAY_DEG + 11.25)
    prof = [lum[int(cy - rr * math.sin(t)), int(cx + rr * math.cos(t))] for rr in range(10, int(L))]
    rim = 10 + next((i for i, v in enumerate(prof) if v < 0.25 and i > 20), int(L * 10 / 23))
    yy, xx = np.mgrid[0:N, 0:N]
    disk = np.clip((rim + 2 - np.hypot(xx - cx, yy - cy)) / 4, 0, 1)[..., None]
    shift = Image.fromarray((np.clip(a * disk, 0, 1) * 255).astype(np.uint8)).transform(
        (N, N), Image.AFFINE, (1, 0, cx - C[0], 0, 1, cy - C[1]), resample=Image.BICUBIC)
    sc = (N * 0.44) / L
    disk_img = Image.fromarray(np.array(shift)).resize((int(N * sc), int(N * sc)), Image.LANCZOS)
    base = Image.new("RGB", (N, N))
    base.paste(disk_img, (int(C[0] - N * sc / 2), int(C[1] - N * sc / 2)))
    out = np.array(base).astype(np.float32) / 255
    # rays start at the rim: cut the strip's part inside the rim
    u0 = rim / L
    strip = strip * np.clip((np.arange(strip.shape[1])[None, :] / L - u0 + 0.02) / 0.04, 0, 1)[..., None]
    rays = np.zeros_like(out)
    for k in range(16):
        long = k % 2 == 0
        tip = L if long else rim + 0.45 * (L - rim)  # short rays reach 45% of the way from the rim to a long tip
        ls, ws = sc * tip / L, (1.0 if long else 0.75)
        rays = place(rays, ls, ws, k * 22.5, C)
        spokes.append({"deg": k * 22.5, "length_px": tip * sc, "long": long})
    # the disk (rim + core) sits on top of the rays' roots inside an exact circle
    dd = np.hypot(*np.mgrid[0:N, 0:N] - np.array([C[1], C[0]])[:, None, None])
    on = np.clip((rim * sc + 1 - dd) / 3, 0, 1)[..., None]
    out = out * on + rays * (1 - on)
    core_r, bloom_r = rim * sc * 0.55, rim * sc * 1.1
else:
    raise SystemExit("kind: burst | flare | star | sun")

# computed hot core and bloom: near-white centre, warm gold falloff
yy, xx = np.mgrid[0:N, 0:N]
d = np.hypot(xx - C[0], yy - C[1])
core = np.exp(-(d / core_r) ** 2)[..., None] * np.array([1.0, 0.98, 0.92])
bloom = np.exp(-(d / bloom_r) ** 2)[..., None] * np.array([1.0, 0.78, 0.36]) * 0.55
out = 1 - (1 - out) * (1 - core) * (1 - bloom)  # screen blend: light adds without clipping hard
Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8)).save(src)
json.dump({"kind": kind, "painted": painted, "painted_centre": [cx, cy], "ray_source_deg": RAY_DEG, "ray_len_painted_px": L,
           "centre": C, "spokes": spokes}, open(src[:-4] + "-radial.json", "w"), indent=1)
print("rebuilt", src, kind, "rays", len(spokes))
