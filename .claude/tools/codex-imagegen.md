# Codex $imagegen (the painter)

- Command (one image per run; ChatGPT login, never an API key):
  `codex exec -m gpt-6.1-sol -c model_reasoning_effort="medium" --skip-git-repo-check --sandbox workspace-write --image=<a> --image=<b> ... -C <dir> "<prompt>" < /dev/null`
- Hero colour (the <hero colour> slot): ALWAYS the colours of the hero's original icons, written as "exactly the colours of the original icons ref-*.png"; never guess a colour from the name (owner 2026-12-02: Clasp, Rinka, Tiffany, Velothur went wrong).
- Prompt: verbatim from `.claude/concepts/art/icon.md` or `card.md`, only the <...> parts changed.
- Attach order (icons): `ref-<slot>.png ref-p.png ref-e.png card.jpg` + any guide/prop image.
- NEVER chain edits: each edit repaints the whole picture and loses the look. A failed image is painted again fresh.
- Before a batch: run the GATE of `.claude/concepts/art/playbook.md` (pose/hand/weapon/prop skills get Blender guides first).
- Parallel: up to 20 Codex runs at once (owner). The four icons of a hero run in parallel.
- Batch runner: `scripts/art/icon_one.sh <hero> <slot>` reads a jobs table (`JOBS=...`, columns: hero, slot, doc id,
  art dir, effect sentence or empty = read the doc, extra images, "Name, title", hero colour) and writes to `OUT=...`.
  Run all: `tr '\t' ' ' < order.txt | xargs -P 20 -L 1 bash scripts/art/icon_one.sh`.
- Work folders live under `art/style-test/` (gitignored); finals are installed into `art/<id>/final/` only after the
  owner approves (keep the old ones in `art/<id>/_old-*`).
- **A wrong image is REPAINTED with imagegen, never fixed by code** (owner 2026-12-05: "sao cứ xóa nhỉ? ghi rõ .claude là
  đã sai hình thì imagen vẽ lại"). No pixel erase, inpaint, blur, clone, mask or crop to remove a wrong object from an
  icon, card, sprite or mockup. Write the fix into the prompt ("no chain link at the tip") and paint it fresh.
