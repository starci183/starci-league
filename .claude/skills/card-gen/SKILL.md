---
name: card-gen
description: Paint or repaint a hero's card art (art/<id>/final/card.jpg) in the locked concept. Use when asked to draw a hero card, concept art or splash ("vẽ card", "concept art tướng", "card-gen <hero>").
---

# card-gen: hero card art

Map: `.claude/README.md`. Read `.claude/concepts/card.md` (locked look + VERBATIM prompt) and `.claude/concepts/thinking.md`
step 2 (the hero's source objects); props and poses per `.claude/concepts/playbook.md` and `.claude/tools/blender.md`.

1. Identity: the current `art/<id>/final/card.jpg` (+ `docs/heroes/<id>.md`); female heroes genuinely beautiful.
2. Paint: one fresh Codex run (`.claude/tools/codex-imagegen.md`) with the verbatim card prompt, attaching the current card,
   two of the hero's approved icons and `art/refs/icon-concept/malus-p.png`. Save as `card-new.png` in the work folder.
3. Review next to the hero's icons: one family (same soft painterly look), face readable, same outfit and props.
4. Install after the owner's OK: `art/<id>/final/card.jpg` (old one to `art/<id>/_old-<date>/`).
