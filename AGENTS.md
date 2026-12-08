# StarCi League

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
