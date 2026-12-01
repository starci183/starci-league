"""Paints a Blender scene with Stable Diffusion LOCKED to its geometry (owner, 2026-11-30): ControlNet Union (SDXL) gets
the depth map and the line art exported by blender_passes.py, so the AI cannot move, add or bend shapes; it only paints.
Needs a running ComfyUI (C:/Tools/ComfyUI_windows_portable, http://127.0.0.1:8188) with animagine-xl-4.0-opt and
controlnet-union-sdxl-promax in its models folders.
Usage: python scripts/art/comfy_paint.py <depth.png> <lineart.png> <out.png> "<prompt>" [seed] [depth_strength] [line_strength]"""
import json
import os
import shutil
import sys
import time
import urllib.request

COMFY = "http://127.0.0.1:8188"
INPUT_DIR = "C:/Tools/ComfyUI_windows_portable/ComfyUI/input"
OUTPUT_DIR = "C:/Tools/ComfyUI_windows_portable/ComfyUI/output"
STYLE = ("masterpiece, best quality, hand-painted digital gouache game skill icon, confident soft brush strokes, clean colour masses, "
         "painted rim light, ivory white crystal, transparent refractive crystal facets, emissive light with a near-white core and soft bloom, "
         "gentle effects, soft dark background wash")
NEG = "lowres, blurry, text, watermark, signature, frame, border, extra objects, deformed, noisy, cluttered, photo, 3d render, plastic"


def post(path, data):
    req = urllib.request.Request(COMFY + path, data=json.dumps(data).encode(), headers={"Content-Type": "application/json"})
    return json.loads(urllib.request.urlopen(req).read())


def get(path):
    return json.loads(urllib.request.urlopen(COMFY + path).read())


def run(depth, line, out, prompt, seed=7, ds=0.85, ls=0.7, init=None, denoise=1.0):
    for f in (depth, line) + ((init,) if init else ()):
        shutil.copy(f, os.path.join(INPUT_DIR, os.path.basename(f)))
    g = {
        "ckpt": {"class_type": "CheckpointLoaderSimple", "inputs": {"ckpt_name": "animagine-xl-4.0-opt.safetensors"}},
        "pos": {"class_type": "CLIPTextEncode", "inputs": {"clip": ["ckpt", 1], "text": prompt + ", " + STYLE}},
        "neg": {"class_type": "CLIPTextEncode", "inputs": {"clip": ["ckpt", 1], "text": NEG}},
        "cn": {"class_type": "ControlNetLoader", "inputs": {"control_net_name": "controlnet-union-sdxl-promax.safetensors"}},
        "cn_depth": {"class_type": "SetUnionControlNetType", "inputs": {"control_net": ["cn", 0], "type": "depth"}},
        "cn_line": {"class_type": "SetUnionControlNetType", "inputs": {"control_net": ["cn", 0], "type": "canny/lineart/anime_lineart/mlsd"}},
        "img_depth": {"class_type": "LoadImage", "inputs": {"image": os.path.basename(depth)}},
        "img_line": {"class_type": "LoadImage", "inputs": {"image": os.path.basename(line)}},
        "apply1": {"class_type": "ControlNetApplyAdvanced", "inputs": {"positive": ["pos", 0], "negative": ["neg", 0], "control_net": ["cn_depth", 0],
                                                                         "image": ["img_depth", 0], "strength": ds, "start_percent": 0.0, "end_percent": 0.9}},
        "apply2": {"class_type": "ControlNetApplyAdvanced", "inputs": {"positive": ["apply1", 0], "negative": ["apply1", 1], "control_net": ["cn_line", 0],
                                                                         "image": ["img_line", 0], "strength": ls, "start_percent": 0.0, "end_percent": 0.8}},
        "latent": ({"class_type": "VAEEncode", "inputs": {"pixels": ["img_init", 0], "vae": ["ckpt", 2]}} if init else
                   {"class_type": "EmptyLatentImage", "inputs": {"width": 1024, "height": 1024, "batch_size": 1}}),
        "sample": {"class_type": "KSampler", "inputs": {"model": ["ckpt", 0], "positive": ["apply2", 0], "negative": ["apply2", 1], "latent_image": ["latent", 0],
                                                        "seed": seed, "steps": 30, "cfg": 5.0, "sampler_name": "euler_ancestral", "scheduler": "normal", "denoise": denoise}},
        "decode": {"class_type": "VAEDecode", "inputs": {"samples": ["sample", 0], "vae": ["ckpt", 2]}},
        "save": {"class_type": "SaveImage", "inputs": {"images": ["decode", 0], "filename_prefix": "starci"}},
    }
    if init:
        g["img_init"] = {"class_type": "LoadImage", "inputs": {"image": os.path.basename(init)}}
    pid = post("/prompt", {"prompt": g})["prompt_id"]
    while True:
        h = get(f"/history/{pid}")
        if pid in h:
            break
        time.sleep(2)
    outs = h[pid]["outputs"]["save"]["images"]
    shutil.copy(os.path.join(OUTPUT_DIR, outs[0]["subfolder"], outs[0]["filename"]), out)
    print("ok", out)


if __name__ == "__main__":
    a = sys.argv[1:]
    run(a[0], a[1], a[2], a[3], int(a[4]) if len(a) > 4 else 7, float(a[5]) if len(a) > 5 else 0.85, float(a[6]) if len(a) > 6 else 0.7,
        a[7] if len(a) > 7 else None, float(a[8]) if len(a) > 8 else 1.0)
