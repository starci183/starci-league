---
name: skill-gen
description: Draw a hero's skill icons (P/Q/E/R) for starci-league cards the owner-approved way. Use when asked to draw, redraw or fix skill icons ("vẽ chiêu", "icon skill", "skill-gen <hero>").
---

# skill-gen: skill icons for a hero

Map: `.claude/README.md`. Before anything, read in this order:
1. `.claude/concepts/thinking.md`: turn each skill into ONE literal moment on the hero's concept -> one effect sentence.
2. `.claude/concepts/icon.md`: the locked look and the VERBATIM prompt (change only the <...> parts).
3. `.claude/concepts/playbook.md`: what to do per situation (geometry, pose, props, kit changed, new hero, rejection).
4. `.claude/tools/`: the tool each playbook row names.

## Short flow (owner 2026-12-02)
1. **Sentences** -> per skill one effect sentence (thinking.md); show the four to the owner when the kit or idea is new.
2. **Guides** -> only where the playbook asks: code frame (tools/frames.md) or Blender guide (tools/blender.md), owner OKs.
3. **Paint** -> four fresh Codex runs in parallel (tools/codex-imagegen.md), verbatim prompt, never edit chains.
4. **Review** -> tools/review.md; board to the owner; repaint fresh what fails (max 2, then ask).
5. **Install** -> after the owner's OK: `art/<id>/final/<slot>-<name>.png` + `-256.png` (Lanczos), old set to `art/<id>/_old-<date>/`.

## Older detailed steps (still valid where they do not contradict the concepts; aura pass 3b and density gates are void)

1. **Concept** -> write `art/<id>/skill-concepts.md`: read the hero's code (`packages/shared/src/content/heroes/<id>.ts`)
   and `docs/heroes/<id>.md`; per skill a row: in-game effect, the moment shown (true to the hero's context), focal
   point, 2-3 shapes, subject 40-60%, palette (one flat bg, one accent, 3-5 colours), aura or effect. Show the table to
   the owner in chat (Vietnamese, with the "why") and WAIT for approval.
1b. **Style guide** -> write `art/<id>/style.json` (schema `art/style.schema.json`, example `art/malus/style.json`) from
   the approved concepts and the hero art: exact palette hexes (measure the approved art), identity musts/nevers, props
   with size against the body, per slot the subject line; set `frame: true` and `geometry` for every pattern, symmetric
   object or true shape (a dome, a disc, a ring, a spiral) — any shape the eye will judge as "round" or "straight".
2. **Five sketch sheets** (docs/SKILL-ICONS.md 27) -> five Codex runs (at most 4 at a time; each costs the owner's
   credit), each drawing all four skills side by side (pencil, light paper) in a DIFFERENT direction per sheet: vary the
   moment shown, the camera (close / mid / low angle) and the composition, keeping the approved concepts and the frames.
   Name them `sketch-1.png` .. `sketch-5.png`. Judge every sheet twice: (a) each skill alone (reads at 64 px, one focal
   point, 40-60%, anatomy, true geometry, literal); (b) the set next to the hero art (one family, four distinct
   silhouettes, same props, plainly this hero). Build the board with
   `python scripts/art/sketch_board.py <id> sketch-1.png ... sketch-5.png`, fill its grid, send it to the owner with your
   pick and why; WAIT for the owner's pick (one sheet; at most one skill swapped in from another sheet if (b) holds).
2a. **3D shape guides (rule 28)** -> anything with 3D form (hands, legs, a whole-body pose, especially hard motion poses,
   weapons, motion paths) is posed in Blender by script first: `scripts/art/pose.py` (mannequin hands/body with joint
   angles, weapons from measurements; example poses `art/style-test/heroes/ravessa/v9/hands/*.json`). Render grey + a
   colour-per-finger/limb pass at the icon's camera; send the guides to the owner and WAIT for approval. Blender gives ONLY
   the shape (pose, rotation, size, layout in the frame); Codex paints everything else (real materials such as polished
   steel, a female vs male hand, light, aura). Never paste Blender pixels into an icon; code locks keep only outlines/axes.
2b. **Frame (only for patterns / convergent structures)** -> if a skill has a pattern (symmetric object, repeated
   motif) or a convergent structure (rays from one centre, parts converging on one point, perspective lines), YOU build
   its frame by code first (`<slot>-frame.png` + `.json`: centre, convergence point, equal-angle spokes, ellipses, part
   positions), then Codex paints on it in a LOOP of passes (forms -> materials -> light -> finish), each pass = previous
   pass + frame; overlay the frame after each pass and redo any pass that drifts. Everything else stays natural.
3. **Paint** -> ONE Codex run paints all the skills together (consistency), one take each, attaching the approved
   references and the chosen sketch sheet:
   `codex exec -m gpt-6.1-sol -c model_reasoning_effort="medium" --skip-git-repo-check --sandbox workspace-write --image=<ref>... -C <folder> "<brief>" < /dev/null`
   (Codex image tool `$imagegen`, Images 2.6; ChatGPT login, never an API key; `--image=` form; stdin /dev/null).
   In every brief describe each figure fully (who, build, armour/clothes, pose, what EACH limb does, head and gaze) and
   every object fully (parts, shape, material, size against the body, state); never just "a silhouette" or "a book".
   Keep the brief otherwise SHORT: the references, one line of intent per skill, the hard musts (palette, 40-60%, no weapon head,
   radiant aura per rule 29). Long rule lists make the painter timid. Start every brief from
   `python scripts/art/style_brief.py <id> [slots]` (refs line + identity, palette, slot lines), then add only the
   per-run notes.
3b. **Aura pass (rule 29)** -> every icon must radiate like Aurelle's (`art/aurelle/final/e-lucent-orb.png`): white-hot
   core, rays and motes in the hero colour, light spilling on the dark background, subject sharp. If a painted icon is flat,
   one edit-only Codex run per icon adds the aura (example `art/style-test/heroes/aura-pass/run.sh`).
4. **Review** -> first `python scripts/art/drift_check.py <id> <icons...>`: every measured check PASS, then answer each
   printed eye line yes/no against the identity reference (open `<icon>-drift.png`: icon, greyscale, subject mask, frame
   overlay). Hands: `scripts/art/hand_check.py` (MediaPipe) plus a side-by-side with the Blender guide. Then by eye each at 256 px and 64 px, the set side by side, against the two references and rule list
   sections B-E. Fix only what fails (one targeted edit run per icon, naming the failed line). Prefer natural, varied forms; only real patterns or symmetric objects are rebuilt by code.
5. **Deliver** -> `<slot>.png` (1024) and `<slot>-256.png` (Lanczos), background exactly the hero colour; keep older
   versions as `*-old.png`. Send the owner one preview sheet (all icons at full size + 64 px row).

Never: skip the concept or sketch approval, paint icons in separate uncoordinated runs, let Codex invent anything spatial (hands, limbs, poses, weapons, grips, trajectories) without a Blender guide, paste Blender pixels as material,
ship an icon without its radiant aura, add jewellery or props the hero art does not have, centre a lone object without action.
