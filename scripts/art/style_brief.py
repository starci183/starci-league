"""Print the fixed part of a Codex brief from art/<id>/style.json (the machine-readable style guide).

Usage: python scripts/art/style_brief.py <id> [slots...]     e.g.  python scripts/art/style_brief.py malus e
Prints the --image= arguments line, then the brief text: identity, props, palette, style, one line of intent per slot
and its hard musts. Keep what you add by hand short (docs/SKILL-ICONS.md, "long rule lists make the painter timid").
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def load(hero: str) -> dict:
    path = ROOT / "art" / hero / "style.json"
    if not path.exists():
        sys.exit(f"no style guide: {path.relative_to(ROOT)} (schema: art/style.schema.json)")
    return json.loads(path.read_text(encoding="utf-8"))


def brief(s: dict, slots: list[str]) -> str:
    pal = s["palette"]
    lo, hi = s.get("coverage", [0.4, 0.6])
    ident = s["identity"]
    lines = [
        f"{s['name']}. {s.get('style', {}).get('medium', 'gouache')}.",
        f"Identity (match the first reference exactly): {ident['face']}; {ident['build']}.",
    ]
    lines += [f"Must: {m}." for m in ident["must"]]
    for p in s.get("props", []):
        lines.append(f"{p['name'].capitalize()}: {p['design']}; size {p['size']}.")
    colours = ", ".join(f"{c['name']} {c['hex']}" for c in pal["colors"])
    lines.append(f"Background ONE flat {pal['background']}; accent {pal['accent']}; colours {colours}.")
    lines.append(f"Light: {s.get('light', 'key light from the upper-left')}.")
    mods = s.get("style", {}).get("modifiers", [])
    if mods:
        lines.append("Style: " + "; ".join(mods) + ".")
    never = ident["never"] + s.get("style", {}).get("negative", [])
    lines.append("Never: " + "; ".join(never) + ".")
    lines.append(f"Subject covers {int(lo * 100)}-{int(hi * 100)}% of the square; nothing cut off by the edges.")
    for slot in slots:
        d = s["slots"].get(slot)
        if not d:
            sys.exit(f"{s['id']}: no slot '{slot}' in style.json")
        musts = d.get("geometry", []) + d.get("check", [])
        frame = f" Paint ON the attached {slot}-frame.png: keep its outlines exactly; its grey guide lines and letters are construction only, never painted as objects." if d.get("frame") else ""
        tail = (" Musts: " + "; ".join(musts) + ".") if musts else ""
        lines.append(f"{slot.upper()}: {d['subject']}.{frame}{tail}")
    return "\n".join(lines)


def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8")  # briefs quote the owner in Vietnamese; the Windows console is cp1252
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    s = load(sys.argv[1])
    slots = sys.argv[2:] or list(s["slots"])
    refs = s["refs"]["identity"] + s["refs"]["quality"]
    print(" ".join(f"--image={r}" for r in refs))
    print()
    print(brief(s, slots))


if __name__ == "__main__":
    main()
