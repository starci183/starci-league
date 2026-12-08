#!/usr/bin/env python
"""Voice Design + TTS for a hero.  Usage:
  el_voice.py design <hero> --brief "voice description" --text "100-1000 char sample"
  el_voice.py create <hero> --pick N --name "Cinderclaw"      (creates voice from preview N, writes voice.json)
  el_voice.py lines  <hero> [--takes 2]                        (reads art/<hero>/audio/lines.json, writes voice/<event>-{a,b}.mp3)
Outputs under art/<hero>/audio/. Run from the repo root."""
import argparse, base64, json, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from el_common import post

p = argparse.ArgumentParser()
p.add_argument("cmd"); p.add_argument("hero")
p.add_argument("--brief"); p.add_argument("--text"); p.add_argument("--pick", type=int)
p.add_argument("--name"); p.add_argument("--takes", type=int, default=2)
p.add_argument("--model", default="eleven_multilingual_ttv_v2")
p.add_argument("--tts-model", default="eleven_multilingual_v2")
p.add_argument("--stability", type=float, default=0.45)
p.add_argument("--style", type=float, default=0.35)
a = p.parse_args()
root = f"art/{a.hero}/audio"
cand = f"{root}/voice/_candidates"
os.makedirs(cand, exist_ok=True)
vj = f"{root}/voice.json"

if a.cmd == "design":
    r = post("/v1/text-to-voice/design",
             {"voice_description": a.brief, "text": a.text, "model_id": a.model,
              "loudness": 0.5, "guidance_scale": 5},
             query="?output_format=mp3_44100_128")
    ids = []
    for i, pv in enumerate(r["previews"][:3], 1):
        open(f"{cand}/voice-{i}.mp3", "wb").write(base64.b64decode(pv["audio_base_64"]))
        ids.append(pv["generated_voice_id"])
        print(i, pv["generated_voice_id"], pv["duration_secs"])
    json.dump({"brief": a.brief, "sample_text": r["text"], "model_id": a.model, "preview_ids": ids},
              open(f"{cand}/previews.json", "w"), indent=2)
elif a.cmd == "create":
    pj = json.load(open(f"{cand}/previews.json"))
    gid = pj["preview_ids"][a.pick - 1]
    r = post("/v1/text-to-voice", {"voice_name": a.name or a.hero.title(),
             "voice_description": pj["brief"][:1000], "generated_voice_id": gid})
    json.dump({"hero": a.hero, "voice_id": r["voice_id"], "name": r["name"],
               "design_prompt": pj["brief"], "design_model": pj["model_id"],
               "sample_text": pj["sample_text"], "picked_preview": a.pick,
               "tts_model": a.tts_model,
               "voice_settings": {"stability": a.stability, "similarity_boost": 0.8,
                                  "style": a.style, "use_speaker_boost": True}},
              open(vj, "w"), indent=2)
    print("voice_id", r["voice_id"])
elif a.cmd == "lines":
    v = json.load(open(vj)); lines = json.load(open(f"{root}/lines.json"))
    os.makedirs(f"{root}/voice", exist_ok=True)
    chars = 0
    for ev, text in lines.items():
        for t in range(a.takes):
            tag = "ab"[t]
            d, hdr = post(f"/v1/text-to-speech/{v['voice_id']}",
                          {"text": text, "model_id": v["tts_model"],
                           "voice_settings": v["voice_settings"]},
                          query="?output_format=mp3_44100_128", raw=True)
            open(f"{root}/voice/{ev}-{tag}.mp3", "wb").write(d)
            chars += len(text)
            print(ev, tag, len(d))
    print("characters sent:", chars)
