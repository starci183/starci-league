"""Hand check: find every hand in a painted icon with MediaPipe Hands (21 landmarks) and flag anatomy that looks wrong.
It cannot prove a hand is right; it catches the usual failures (owner, 2026-12-02: "bàn tay nhìn dị dạng"): a hand the
detector cannot read at all, fingers with a missing or squashed segment, a thumb or finger far too short or too long for
the palm. Writes <image>-hands.png with the landmarks drawn, for the eye review.

Setup (once, outside the repo): py -3.12 -m venv C:/Tools/handcheck-venv; its pip installs mediapipe; the model file
C:/Tools/handcheck-models/hand_landmarker.task (Google's hand_landmarker, float16).
Usage: C:/Tools/handcheck-venv/Scripts/python.exe scripts/art/hand_check.py <image.png>... [--expect N]
--expect N: the number of hands the picture should show (default: report only). Exit 1 when a check fails.
"""
import math
import sys
from pathlib import Path

import mediapipe as mp
from mediapipe.tasks.python import BaseOptions, vision
from PIL import Image, ImageDraw

MODEL = "C:/Tools/handcheck-models/hand_landmarker.task"
FINGERS = {"thumb": [1, 2, 3, 4], "index": [5, 6, 7, 8], "middle": [9, 10, 11, 12], "ring": [13, 14, 15, 16], "little": [17, 18, 19, 20]}
# Real hands: each finger's 3 segments (base->tip) shrink, roughly 1 : 0.6-0.75 : 0.45-0.65 of the first; a finger is
# 0.65-1.25 of the palm length (wrist to middle-finger base). Painted hands get generous bands.
SEG_BAND = (0.35, 1.25)
FINGER_BAND = (0.45, 1.5)


def dist(a, b) -> float:
    return math.hypot(a.x - b.x, a.y - b.y)


def check(path: Path, expect: int | None) -> bool:
    options = vision.HandLandmarkerOptions(base_options=BaseOptions(model_asset_path=MODEL), num_hands=4,
                                           min_hand_detection_confidence=0.3, min_hand_presence_confidence=0.3)
    detector = vision.HandLandmarker.create_from_options(options)
    img = Image.open(path).convert("RGB")
    result = detector.detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=__import__("numpy").asarray(img)))
    hands = result.hand_landmarks
    ok = True
    print(f"== {path}: {len(hands)} hand(s) found" + (f", expected {expect}" if expect is not None else ""))
    if expect is not None and len(hands) != expect:
        ok = False
        print(f"  [FAIL] the detector reads {len(hands)} hand(s), the picture should show {expect}: an unreadable hand is usually a malformed one")
    draw = ImageDraw.Draw(img)
    w, h = img.size
    for i, lm in enumerate(hands):
        side = result.handedness[i][0].category_name if result.handedness else "?"
        palm = dist(lm[0], lm[9])
        problems = []
        for name, idx in FINGERS.items():
            segs = [dist(lm[idx[k]], lm[idx[k + 1]]) for k in range(3)]
            first = segs[0] or 1e-6
            for k, s in enumerate(segs[1:], start=2):
                r = s / first
                if not SEG_BAND[0] <= r <= SEG_BAND[1]:
                    problems.append(f"{name} segment {k} is {r:.2f}x segment 1")
            length = sum(segs) / (palm or 1e-6)
            if name != "thumb" and not FINGER_BAND[0] <= length <= FINGER_BAND[1]:
                problems.append(f"{name} is {length:.2f}x the palm")
        status = "PASS" if not problems else "WARN"
        print(f"  [{status}] hand {i + 1} ({side}): " + ("proportions plausible" if not problems else "; ".join(problems)))
        pts = [(p.x * w, p.y * h) for p in lm]
        for idx in FINGERS.values():
            chain = [pts[0]] + [pts[j] for j in idx]
            draw.line(chain, fill=(255, 80, 80) if problems else (80, 255, 120), width=3)
        for x, y in pts:
            draw.ellipse((x - 4, y - 4, x + 4, y + 4), fill=(255, 255, 255))
    out = path.with_name(path.stem + "-hands.png")
    img.save(out)
    print(f"  sheet: {out}")
    return ok


def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8")
    args = sys.argv[1:]
    expect = None
    if "--expect" in args:
        k = args.index("--expect")
        expect = int(args[k + 1])
        del args[k:k + 2]
    if not args:
        sys.exit(__doc__)
    results = [check(Path(a), expect) for a in args]
    sys.exit(0 if all(results) else 1)


if __name__ == "__main__":
    main()
