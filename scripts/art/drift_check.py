"""Drift check: measure painted icons against the hero's style guide (art/<id>/style.json), then list what the eye
must still check. The measured half fails the run; the eye half is a checklist the reviewer answers before showing
the owner (docs/SKILL-ICONS.md section F, skill-gen step 4).

Usage: python scripts/art/drift_check.py <id> <icon.png>...   (file name starts with the slot: p.png, e-v2.png...)
Writes <icon>-drift.png next to each icon: the icon, its greyscale, the subject mask, and the frame overlay when a
<slot>-frame.png sits in the same folder. Exit code 1 when any measured check fails.
"""
import json
import sys
from pathlib import Path

from PIL import Image, ImageChops, ImageOps

ROOT = Path(__file__).resolve().parents[2]
BG_TOL = 12.0        # max RGB distance of the measured background from palette.background
SUBJECT_DIST = 40.0  # a pixel farther than this from the background counts as subject
OFF_PALETTE = 0.20   # max share of subject pixels far from every palette colour
FAR = 90.0           # "far" from a palette colour
CONTRAST = 0.18      # min luminance gap subject vs background (0..1), greyscale readability
EDGE_CUT = 0.35      # above this share of the border ring covered by subject: WARN, look for cut-off tips


def hex_rgb(h: str) -> tuple[int, int, int]:
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))  # type: ignore[return-value]


def dist(a, b) -> float:
    return sum((x - y) ** 2 for x, y in zip(a, b)) ** 0.5


def lum(c) -> float:
    return (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255


def check(style: dict, path: Path) -> tuple[list[tuple[str, str, str]], Image.Image]:
    img = Image.open(path).convert("RGB")
    small = img.resize((256, 256), Image.LANCZOS)
    px = list(small.get_flattened_data() if hasattr(small, "get_flattened_data") else small.getdata())
    w = h = 256
    ring = [px[y * w + x] for y in range(h) for x in range(w) if x < 4 or y < 4 or x >= w - 4 or y >= h - 4]
    bg = hex_rgb(style["palette"]["background"])
    # the measured background: per-channel median of the half of the border ring nearest its own median
    # (subject masses that bleed off an edge are left out)
    med = tuple(sorted(c[i] for c in ring)[len(ring) // 2] for i in range(3))
    near = sorted(ring, key=lambda c: dist(c, med))[: len(ring) // 2]
    measured = tuple(sorted(c[i] for c in near)[len(near) // 2] for i in range(3))
    # subject = far from the background colour, or clearly darker than it (dark enemy figures on a dark field)
    is_subj = lambda c: dist(c, measured) > SUBJECT_DIST or lum(c) < lum(measured) - 0.05  # noqa: E731
    subj = [c for c in px if is_subj(c)]
    cover = len(subj) / len(px)
    pal = [hex_rgb(style["palette"]["accent"])] + [hex_rgb(c["hex"]) for c in style["palette"]["colors"]] + [bg]
    # light and shade of a palette colour are on-palette: compare against each colour scaled from dark to near-white
    tints = [tuple(min(255, int(v * k)) for v in c) for c in pal for k in (0.35, 0.6, 0.8, 1.0, 1.2)]
    tints += [(250, 248, 240), (20, 20, 20)]
    off = sum(1 for c in subj[::3] if min(dist(c, t) for t in tints) > FAR) / max(1, len(subj[::3]))
    gap = abs(sum(lum(c) for c in subj) / max(1, len(subj)) - lum(measured))
    cut = sum(1 for c in ring if is_subj(c)) / len(ring)
    lo, hi = style.get("coverage", [0.4, 0.6])
    ok = lambda b: "PASS" if b else "FAIL"  # noqa: E731
    res = [
        ("background is the hero colour", ok(dist(measured, bg) <= BG_TOL), f"measured #{'%02X%02X%02X' % measured} vs {style['palette']['background']}"),
        ("subject covers the range", ok(lo - 0.03 <= cover <= hi + 0.03), f"{cover:.0%} (want {lo:.0%}-{hi:.0%})"),
        ("colours stay on the palette", ok(off <= OFF_PALETTE), f"{off:.0%} of subject off-palette (max {OFF_PALETTE:.0%})"),
        ("reads in greyscale", ok(gap >= CONTRAST), f"luminance gap {gap:.2f} (min {CONTRAST})"),
        ("nothing cut off at the edges", "PASS" if cut <= EDGE_CUT else "WARN", f"{cut:.0%} of the border ring is subject (look: big masses may bleed, tips and petals may not)"),
    ]
    mask = Image.new("L", (w, h))
    mask.putdata([255 if is_subj(c) else 0 for c in px])
    tiles = [small, ImageOps.grayscale(small).convert("RGB"), mask.convert("RGB")]
    slot = path.stem[0]
    frame = path.parent / f"{slot}-frame.png"
    if frame.exists():
        f = Image.open(frame).convert("RGB").resize((w, h), Image.LANCZOS)
        tiles.append(ImageChops.screen(ImageOps.grayscale(small).convert("RGB"), ImageOps.invert(f) if lum(f.getpixel((0, 0))) > 0.5 else f))
    sheet = Image.new("RGB", (w * len(tiles) + 8 * (len(tiles) - 1), h), (40, 40, 40))
    for i, t in enumerate(tiles):
        sheet.paste(t, (i * (w + 8), 0))
    return res, sheet


def eye_list(style: dict, slot: str) -> list[str]:
    ident = style["identity"]
    out = [
        f"face matches the identity art: {ident['face']}",
        f"build and proportions match: {ident['build']}",
        *[f"must: {m}" for m in ident["must"]],
        *[f"never: {n}" for n in ident["never"] + style.get('style', {}).get('negative', [])],
        *[f"{p['name']} is the same design and size: {p['design']}; {p['size']}" for p in style.get("props", [])],
        "count every figure's arms, legs, fingers; anything stuck in something sits oblique in depth",
        f"style stays {style.get('style', {}).get('medium', 'gouache')} (no drift to photoreal, 3D or anime)",
        "at 64 px the action still reads; one brightest focal point",
    ]
    d = style["slots"].get(slot, {})
    out += [f"geometry ({'frame overlay' if d.get('frame') else 'by eye'}): {g}" for g in d.get("geometry", [])]
    out += [f"slot: {c}" for c in d.get("check", [])]
    return out


def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8")  # style.json quotes the owner in Vietnamese; the Windows console is cp1252
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    hero = sys.argv[1]  # a hero id, or a path to a style.json
    src = Path(hero) if hero.endswith(".json") else ROOT / "art" / hero / "style.json"
    style = json.loads(src.read_text(encoding="utf-8"))
    failed = False
    for arg in sys.argv[2:]:
        path = Path(arg)
        res, sheet = check(style, path)
        out = path.with_name(path.stem + "-drift.png")
        sheet.save(out)
        print(f"\n== {path}  (sheet: {out})")
        for name, status, info in res:
            failed |= status == "FAIL"
            print(f"  [{status}] {name}: {info}")
        print("  eye checklist (answer each yes/no before showing the owner; a no = one targeted fix run naming it):")
        for line in eye_list(style, path.stem[0]):
            print(f"    [ ] {line}")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
