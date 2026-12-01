"""Force the icon background to ONE flat colour (#24123A) where the painting is only background (pixels close to the
background tone, low saturation of light), with a soft blend so glows keep their falloff.
Usage: python mirri_flat_bg.py <in.png> <out.png> [tol=22]"""
import sys
import numpy as np
from PIL import Image, ImageFilter
BG = np.array([36, 18, 58], float)
im = np.array(Image.open(sys.argv[1]).convert("RGB").resize((1024, 1024), Image.LANCZOS)).astype(float)
tol = float(sys.argv[3]) if len(sys.argv) > 3 else 22
dist = np.sqrt(((im - BG) ** 2).sum(2))
w = np.clip(1 - (dist - tol * 0.5) / (tol * 0.5), 0, 1)          # 1 = pure background, 0 = subject/light
w = np.array(Image.fromarray((w * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.5))) / 255.0
out = im * (1 - w[..., None]) + BG * w[..., None]
Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).save(sys.argv[2])
print("bg share", round(float((w > 0.99).mean()), 3))
