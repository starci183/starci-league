"""Key a separated layer (vfx_layer_sep.sh output) and place it back on the mockup's full canvas at its bbox origin.
Writes cut-<name>.png (cropped RGBA) and full-<name>.png (full canvas, transparent outside). Despills magenta.
Usage: python vfx_layer_place.py <layer.png> <mockup.png>"""
import subprocess, sys
from pathlib import Path
import numpy as np
from PIL import Image
lay, mock = Path(sys.argv[1]), Image.open(sys.argv[2])
im = Image.open(lay).convert("RGB")
if im.size != mock.size: im = im.resize(mock.size, Image.LANCZOS); im.save(lay)
cut = lay.with_name(f"cut-{lay.stem}.png")
subprocess.run([sys.executable, str(Path(__file__).with_name("vfx_cut.py")), str(lay), str(cut), "solid", str(mock.width)], check=True, capture_output=True)
src = np.asarray(im).astype(int); mag = (abs(src[..., 0] - 255) + src[..., 1] + abs(src[..., 2] - 255)) < 90
ys, xs = np.where(~mag)
c = Image.open(cut).convert("RGBA"); px = np.asarray(c).astype(np.float32)
spill = np.clip(np.minimum(px[..., 0], px[..., 2]) - px[..., 1], 0, None); px[..., 0] -= spill; px[..., 2] -= spill
c = Image.fromarray(px.astype(np.uint8), "RGBA"); c.save(cut)
full = Image.new("RGBA", mock.size, (0, 0, 0, 0)); full.alpha_composite(c, (int(xs.min()), int(ys.min())))
full.save(lay.with_name(f"full-{lay.stem}.png")); print(lay.stem, "bbox", xs.min(), ys.min(), xs.max(), ys.max())
