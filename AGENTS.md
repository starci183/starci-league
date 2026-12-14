# StarCi League

## Required context before any drawing, mockup, animation or UI change

Start at this Git root. Read `.claude/README.md` in full, then open the applicable
`.claude/skills/<skill>/SKILL.md` and the concepts, references and tools that it names.
Do this before prompting ImageGen, preparing a kit or changing a renderer. Read the
current files even when continuing an earlier chat. A screenshot is feedback to check
against the current brief. It does not, by itself, approve a concept.

1. For each asset, read `.claude/concepts/art/checklist.md`, `thinking.md`, the matching
   `card.md` or `icon.md`, `playbook.md` and `formats.md`. Inspect the reference images,
   the hero's current art, `docs/heroes/<hero>.md` and the actual shared implementation.
   Distinguish card portrait, full pose, square skill icon and in-match sprite.
2. For VFX, follow `vfx-gen`. Read `.claude/concepts/vfx/look.md`, `split.md`,
   `.claude/tools/vfx-code.md`, `docs/VFX.md` §13 and the related deployed variants,
   including their atlas JSON. For the board also read `.claude/concepts/ui/match-ux-lock.md`.
   Write an event and asset table before painting. Include source, target, condition,
   start, end, board footprint, blend and reference per piece. Check the newest dated
   owner corrections. One effect represents one event. Test their actual sequence.
   Verify fixed 8×8 PNG pages using the latest rules in `.claude/concepts/vfx/look.md`.
   Deliver the Cocos Creator build. Check the actual Cocos scene and Colyseus connection.
3. Use the locked prompts and approved models as directed. Attach the Blender shape
   guide for every required subject. Verify the actual generated layout before packing.
   A contact sheet does not establish runtime size or timing.
4. Before presenting a candidate, follow `.claude/tools/review.md`. Compare at play size,
   check corner lanes and the full animation in the running build. Record the critique,
   unresolved differences and failed checks. Repaint failed art from the original brief.
   Keep review candidates separate from approved finals and sealed VFX.
5. Record owner feedback verbatim with the date in the relevant concept the same turn.
   If a required file is missing, identify it and distinguish what was verified from what
   remains uncertain. Keep art decisions in the concepts so future tasks read one source.

Before planning or editing, read D:/.claude/contexts/README.md for how StarCi agents work, then this repository's
`.starcistacks/application-stacks.yaml` whole, `.starcistacks/local/README.md`, and `.starciwork/concepts/` (the catalog
`README.md`, then `conventions.md`, then the concept of every folder you touch). Only then read the code.

This repository is not an app of the harness: it has no `hfs.json`, `starci app check` does not run here, and no hfs,
lint or test gate of the harness is enforced. The sources are a Colyseus server and a Cocos Creator client, which the
harness fe/be shape does not describe. The repository proves itself with its own commands:

- `npm run typecheck`: `tsc` over `packages/shared`, `packages/server` and, once the Cocos editor has generated
  `cocos/temp/tsconfig.cocos.json`, `cocos/`. The pre-commit hook runs it.
- `npm test`: the game-rule tests of `packages/shared`.

Harness state never lives in this repository; `.starciwork/` is product Work only.

## Art, hero design, balance

`.claude/README.md` is the map. Before ANY task of these kinds, invoke its skill and follow it step by step (a skill's
text is loaded only when it is invoked, so never work from memory of it):
- skill icons -> `skill-gen`; hero card art -> `card-gen`; in-match VFX -> `vfx-gen`; a new hero or kit rework -> `hero-design`; numbers -> `balance`.
- Look and prompts are locked in `.claude/concepts/` (verbatim); outside references in `.claude/refs/external.md`.
- Art GATE: any picture with a hand, a limb, a body, a pose, a weapon or a locked prop is shaped in Blender first
  (`.claude/tools/blender.md`) and the guide is attached; `scripts/art/icon_one.sh` refuses those slots without a guide.
Old art rules (docs/ART.md, docs/SKILL-ICONS.md, .starciwork/concepts/art.md) are retired; only `.claude/` counts.
