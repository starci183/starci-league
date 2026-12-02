# Codex $imagegen (the painter)

- Command (one image per run; ChatGPT login, never an API key):
  `codex exec -m gpt-6.1-sol -c model_reasoning_effort="medium" --skip-git-repo-check --sandbox workspace-write --image=<a> --image=<b> ... -C <dir> "<prompt>" < /dev/null`
- Prompt: verbatim from `.claude/concepts/icon.md` or `card.md`, only the <...> parts changed.
- Attach order (icons): `ref-<slot>.png ref-p.png ref-e.png card.jpg` + any guide/prop image.
- NEVER chain edits: each edit repaints the whole picture and loses the look. A failed image is painted again fresh.
- Parallel: up to 20 Codex runs at once (owner). The four icons of a hero run in parallel.
- Batch runner: `scripts/art/icon_one.sh <hero> <slot>` reads a jobs table (`JOBS=...`, columns: hero, slot, doc id,
  art dir, effect sentence or empty = read the doc, extra images, "Name, title", hero colour) and writes to `OUT=...`.
  Run all: `tr '\t' ' ' < order.txt | xargs -P 20 -L 1 bash scripts/art/icon_one.sh`.
- Work folders live under `art/style-test/` (gitignored); finals are installed into `art/<id>/final/` only after the
  owner approves (keep the old ones in `art/<id>/_old-*`).
