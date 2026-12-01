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

## Art

Hero art and skill icons follow `.starciwork/concepts/art.md` (tool, hero art format, the `skill-gen` workflow for skill
icons and the owner's art rules). Read it before drawing anything.
