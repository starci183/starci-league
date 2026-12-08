---
name: skill-gen
description: Draw a hero's skill icons (P/Q/E/R) for starci-league cards the owner-approved way. Use when asked to draw, redraw or fix skill icons ("vẽ chiêu", "icon skill", "skill-gen <hero>").
---

# skill-gen: skill icons for a hero

**Gate list (owner lock 2026-12-04): every job passes `.claude/concepts/art/checklist.md`: concept, identity, references, geometry, Blender, paint, depth and fit, technical checks, aesthetic critique, fix, deliver, install.**


Map: `.claude/README.md`. Before anything, read in this order:
0. `.claude/refs/external.md` section **Art and VFX**.
1. `.claude/concepts/art/thinking.md`: turn each skill into ONE literal moment on the hero's concept -> one effect sentence.
2. `.claude/concepts/art/icon.md`: the locked look and the VERBATIM prompt (change only the <...> parts).
3. `.claude/concepts/art/playbook.md` (GATE first) and `.claude/concepts/art/formats.md` (sizes, item rules): what to do per situation (geometry, pose, props, kit changed, new hero, rejection).
4. `.claude/tools/`: the tool each playbook row names.

## Short flow (owner 2026-12-02)
1. **Sentences** -> per skill one effect sentence (thinking.md); show the four to the owner when the kit or idea is new.
2. **Guides** -> only where the playbook asks: code frame (tools/frames.md) or Blender guide (tools/blender.md), owner OKs.
3. **Paint** -> four fresh Codex runs in parallel (tools/codex-imagegen.md), verbatim prompt, never edit chains.
4. **Review** -> tools/review.md, including the required **Aesthetic critique** (written, in context, fix before sending); board to the owner; repaint fresh what fails (max 2, then ask).
5. **Install** -> after the owner's OK: `art/<id>/final/<slot>-<name>.png` + `-256.png` (Lanczos), old set to `art/<id>/_old-<date>/`.
