# Re-frame each tip and its aura (painted over the same guide framing) onto ONE shared box of the kit page, so code draws
# them at the same centre and scale (1:1 overlay). Only trims empty space; never cuts painted art.
import numpy as np
from PIL import Image
S = "D:/Repositories/starci-league/scripts/art/"
import subprocess
for name, solid, light in [("tip", "assets/half-solid-q.png", "assets/half-light-q.png"), ("tip-s", "assets/half-solid-basic.png", "assets/half-light-basic.png")]:
    subprocess.run(["python", S + "vfx_cut.py", solid, "assets/_full-s.png", "solid", "4096"], check=True, capture_output=True)
    subprocess.run(["python", S + "vfx_cut.py", light, "assets/_full-l.png", "light", "4096"], check=True, capture_output=True)
    # recompute each cut's origin in the half page (same rule as vfx_cut: alpha > 0.04, pad 12)
    def box(path, mode):
        a = np.asarray(Image.open(path).convert("RGB")).astype(np.float32) / 255
        if mode == "solid":
            d = np.sqrt(((a - [1, 0, 1]) ** 2).sum(-1)) / np.sqrt(3); al = np.clip((d - 0.12) / 0.28, 0, 1)
        else:
            al = np.clip((a.max(-1) - 0.03) / 0.97, 0, 1)
        ys, xs = np.where(al > 0.04)
        return max(xs.min() - 12, 0), max(ys.min() - 12, 0), min(xs.max() + 12, a.shape[1]), min(ys.max() + 12, a.shape[0])
    bs, bl = box(solid, "solid"), box(light, "light")
    u = (min(bs[0], bl[0]), min(bs[1], bl[1]), max(bs[2], bl[2]), max(bs[3], bl[3]))
    for src, b, out in [("assets/_full-s.png", bs, f"assets/cut-{name}.png"), ("assets/_full-l.png", bl, f"assets/cut-{name}-aura.png")]:
        c = Image.new("RGBA", (u[2] - u[0], u[3] - u[1]), (0, 0, 0, 0))
        c.paste(Image.open(src), (b[0] - u[0], b[1] - u[1]))
        c.save(out); print(out, c.size, "union", u)
