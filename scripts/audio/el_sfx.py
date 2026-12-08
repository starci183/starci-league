#!/usr/bin/env python
"""Sound-effect generation. Reads art/<hero>/audio/sfx.json:
  {"<skill>-<beat>": {"prompt": "...", "duration": 0.8, "influence": 0.5}, ...}
Writes art/<hero>/audio/sfx/<skill>-<beat>-{a,b}.mp3.
Usage: el_sfx.py <hero> [--only basic,q] [--variants 2]"""
import argparse, json, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from el_common import post
p = argparse.ArgumentParser(); p.add_argument("hero"); p.add_argument("--only")
p.add_argument("--variants", type=int, default=2); a = p.parse_args()
root = f"art/{a.hero}/audio"; os.makedirs(f"{root}/sfx", exist_ok=True)
spec = json.load(open(f"{root}/sfx.json"))
only = a.only.split(",") if a.only else None
secs = 0.0
for key, s in spec.items():
    if only and key.split("-")[0] not in only: continue
    for i in range(a.variants):
        d, _ = post("/v1/sound-generation",
                    {"text": s["prompt"], "duration_seconds": s["duration"],
                     "prompt_influence": s.get("influence", 0.5)},
                    query="?output_format=mp3_44100_128", raw=True)
        open(f"{root}/sfx/{key}-{'ab'[i]}.mp3", "wb").write(d)
        secs += s["duration"]; print(key, "ab"[i], len(d))
print("requested seconds:", secs)
