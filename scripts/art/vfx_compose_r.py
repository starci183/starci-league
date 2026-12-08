"""Offline composite of Cinderclaw R kit pieces on the board at ONE global factor, beside the mockup
(.claude/concepts/vfx/look.md "Judge the WHOLE"). Usage: python scripts/art/vfx_compose_r.py <G> <out.jpg>"""
import math, sys, random
import numpy as np
from PIL import Image
D = "art/style-test/heroes/cinderclaw/vfx/imgfx/"
G = float(sys.argv[1]); W = 130 * G  # board.png: one card ~130 px wide
spec = {l.split("\t")[0]: l.split("\t") for l in open(D + "sheet-spec.tsv", encoding="utf8") if not l.startswith(("#", "name"))}
def frames(n):
    im = Image.open(D + f"assets/cut-{n}.png").convert("RGBA"); k = int(spec[n][3])
    if k == 1: return [im.crop(im.getbbox())]
    a = np.asarray(im)[..., 3] > 12; col = a.any(0); g = []; x = 0
    while x < len(col):
        if not col[x]:
            s = x
            while x < len(col) and not col[x]: x += 1
            if s > 0 and x < len(col): g.append((x - s, s, x))
        x += 1
    g = sorted(sorted(g, reverse=True)[:k - 1], key=lambda t: t[1]); c = [0] + [(p[1] + p[2]) // 2 for p in g] + [im.width]
    return [im.crop((c[i], 0, c[i + 1], im.height)).crop(im.crop((c[i], 0, c[i + 1], im.height)).getbbox()) for i in range(k)]
def sized(n, i=0):
    fs = frames(n); s = float(spec[n][4]) * W / max(f.width for f in fs); f = fs[i]
    return f.resize((max(1, round(f.width * s)), max(1, round(f.height * s))), Image.LANCZOS)
def add(base, im, xy, mode="normal"):
    if mode == "add":
        b = np.asarray(base).astype(np.float32); o = np.zeros_like(b); tmp = Image.new("RGBA", base.size, (0, 0, 0, 0)); tmp.alpha_composite(im, (int(xy[0]), int(xy[1])))
        t = np.asarray(tmp).astype(np.float32); b[..., :3] = np.clip(b[..., :3] + t[..., :3] * t[..., 3:4] / 255, 0, 255); return Image.fromarray(b.astype(np.uint8), "RGBA")
    base.alpha_composite(im, (int(xy[0]), int(xy[1]))); return base
board = Image.open(D + "board.png").convert("RGBA"); mock = Image.open(D + "fx-r.png").convert("RGB")
cards = [(165, 180), (390, 180), (612, 180), (835, 180), (1060, 180)]; cx = 612
haze = sized("r-haze"); haze = haze.resize((min(haze.width, 1000), haze.height)); board = add(board, haze, (cx - haze.width / 2, 345 - haze.height / 2))
m = sized("r-mound2"); mtop = 395 - m.height
col = sized("r-column", 2); crater = (cx, mtop + m.height * 0.12)
board = add(board, col, (cx - col.width / 2, crater[1] - col.height + col.height * 0.04))
board = add(board, m, (cx - m.width / 2, mtop))
gl = sized("r-crater-glow"); board = add(board, gl, (cx - gl.width / 2, crater[1] - gl.height / 2), "add")
top = (cx, max(70, crater[1] - col.height * 0.8))
def stream(name, target):
    s = sized(name); root = np.array([s.width * 0.93, s.height * 0.12]); tip = np.array([s.width * 0.05, s.height * 0.95])
    mirror = target[0] > top[0]
    if mirror: s = s.transpose(Image.FLIP_LEFT_RIGHT); root[0] = s.width - root[0]; tip[0] = s.width - tip[0]
    v0 = tip - root; v1 = np.array(target) - np.array(top)
    k = min(1.3, max(0.8, np.linalg.norm(v1) / np.linalg.norm(v0))); ang = math.degrees(math.atan2(v1[1], v1[0]) - math.atan2(v0[1], v0[0]))
    big = Image.new("RGBA", (s.width * 3, s.height * 3), (0, 0, 0, 0)); big.alpha_composite(s, (s.width, s.height))
    big = big.resize((round(big.width * k), round(big.height * k)), Image.LANCZOS)
    c = np.array([big.width / 2, big.height / 2]); r = (root + [s.width, s.height]) * k
    rot = big.rotate(-ang, resample=Image.BICUBIC, center=tuple(r))
    return rot, (top[0] - r[0], top[1] - r[1])
global_board = board
for t, n in ((cards[0], "r-stream"), (cards[1], "r-stream-in"), (cards[3], "r-stream-in"), (cards[4], "r-stream")):
    im, xy = stream(n, t); board = add(board, im, xy)
for c in cards:
    sp = sized("r-splash", 2); board = add(board, sp, (c[0] - sp.width / 2, c[1] + 10 - sp.height * 0.6))
random.seed(3)
for i in range(18):
    c = cards[i % 5]; r = sized("r-rocks", i % 2); r = r.rotate(random.uniform(0, 360), expand=True)
    board = add(board, r, (c[0] + random.uniform(-70, 70) - r.width / 2, c[1] + random.uniform(-90, 20) - r.height / 2))
out = Image.new("RGB", (2560, 720)); out.paste(board.convert("RGB"), (0, 0)); out.paste(mock, (1280, 0)); out.save(sys.argv[2], quality=88)
