# art

How hero art and skill icons are made. The owner sets these rules; update this file and the docs it points to whenever
the owner adds one.

## Terms

- **hero art**: the hero's square close-up portrait, used in the match and on the ban/pick screen. *Not to confuse with*
  a skill icon.
- **skill icon**: the square picture of one skill (P, Q, E, R) printed on the card.
- **common sheets**: a hero's face, outfit and weapon sheets in `art/style-test/heroes/<id>/common/`, the identity every
  picture of that hero follows.
- **sealed**: owner-approved final art, copied to `art/style-test/heroes/<id>/sealed/` and never redrawn by a batch.

## Rules

1. **Tool**: images are drawn with the Codex CLI built-in `$imagegen` (ChatGPT login, never the OpenAI API, never a key):
   `codex exec -m gpt-6.1-sol -c model_reasoning_effort="medium" --skip-git-repo-check --sandbox workspace-write --image=<ref>... -C <folder> "<brief>" < /dev/null`.
   `gpt-6.2-sol` is refused on a ChatGPT account; `--image=` form only (`-i` swallows the prompt); stdin from /dev/null.
2. **Hero art**: GOUACHE (opaque clean colour masses, soft visible brush strokes), SQUARE, ONE flat background colour in
   the hero's palette, chest-up close-up with the face large (about 35-40% of the height) because it is used in the
   match; identity, weapon and every item at the original art's shape and proportion; Korean-refined faces; light from
   the upper-left. References: `art/style-test/heroes/lirien/sealed/art.png`, `art/style-test/heroes/aurelle/sealed/art.png`.
   Board pieces are dropped.
3. **Skill icons**: follow `docs/SKILL-ICONS.md` (all rules) through the `skill-gen` skill
   (`.claude/skills/skill-gen/SKILL.md`): concept table -> owner approval -> ONE sketch sheet of all four -> owner
   approval -> code frames + paint loop for patterns and convergent structures -> paint all four in one run -> review at
   256 px, 64 px and greyscale -> deliver 1024 + 256. Never skip an approval step.
4. **Show the idea first**: before drawing, show the owner per skill what it does in the game, what is drawn and why,
   how it uses the hero's own shape and weapon, and the proportions.
5. **Describe fully** in every brief: each figure (who, build, armour/clothes, pose, what EACH limb does, head and gaze)
   and each object (parts, shape, material, size against the body, state). Count limbs and fingers before showing.
6. **Enemies in icons** are stylised dark figures with a thin rim light, never realistic soldiers; several stand on the
   same ground at different depths.
7. **Keep the bar**: the approved icon sets (`lirien/sealed`, `aurelle/sealed`) are the quality references.

## Don't / Instead

- Don't write long rule lists into a Codex brief (the painter turns timid). Instead give the reference images, one line
  of intent per piece and the few hard musts.
- Don't redraw a sealed hero in a batch. Instead change it only when the owner asks.

## Where

- Rules: `docs/ART.md` (general art), `docs/SKILL-ICONS.md` (skill icons), `art/style-test/HERO-ART-BRIEF.md` (batch
  brief), `art/<id>/skill-concepts.md` (per-hero concepts).
- Work: `art/style-test/heroes/<id>/` (`common/`, `v*/`, `sealed/`).
