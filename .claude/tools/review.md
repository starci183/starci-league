# Review before the owner sees it

- Board: originals row above the new row, 256 px each (`python scripts/art/icon_board.py <work dir>`), plus a 64 px row for icons.
- Next to the reference set `art/refs/icon-concept/board.jpg`: same soft painterly look (sfumato, glow, dark background),
  no grain, no saturated backdrop.
- Literal: a player who knows the kit names the skill from the icon; plainly this hero (`.claude/concepts/art/thinking.md` step 7).
- Hands: `scripts/art/hand_check.py` (MediaPipe; venv `C:/Tools/handcheck-venv`) + side by side with the Blender guide.
- Geometry: frame overlay via `scripts/art/drift_check.py <id> <icons...>` (also checks `art/<id>/style.json`).
- Sketch boards (when sketches are used): `scripts/art/sketch_board.py`.
- No density % gate (abandoned 2026-12-02).

## Aesthetic critique: required for VFX, skill icons, card art and avatars (owner 2026-12-04)
Owner: "vfx, skills, avatar thì phải phản biện thẩm mĩ". Passing the technical checks is not enough. Before anything
reaches the owner, I critique it as an art director would, in writing, and fix what fails. Never send "it works" without "it is beautiful".
1. **In context, beside the reference.** Judge it where it is used and next to what it must match: a VFX on the board
   beside its mockup, an icon in the 256 and 64 px boards beside the hero's other icons, a card or avatar beside the
   hero's icons and the other cards. Never judge a piece alone.
2. **Critique in this order** and write one line each:
   - silhouette and composition: same big shapes and focal point, reads in half a second;
   - joins and depth: no seams, cut edges or pasted-on look;
   - values and colour: dark versus light, no flat wash, the board, card or face still readable;
   - scale and fit: nothing too small or huge, nothing off the frame, targets and faces not covered;
   - anatomy and identity: hands, faces and props right, plainly this hero, female heroes genuinely beautiful;
   - polish: soft painterly look, no fringe, no grain, no clutter.
3. **Argue against it.** Name the worst thing a picky player would notice first. If it is
   "cheap" ("phèn"), muddy, messy or worse than the last version, it does not go out. Fix it, or repaint only the
   failing piece, and critique again.
4. **Send the critique with the work.** Give the owner the in-context still, the critique lines, and what still
   differs, plainly.


## VFX delivery set (owner OK 2026-12-04)
Per slot, sent as soon as it exists: the clip, the hit-vs-mockup still, `<slot>-corners-contact.jpg` (left, middle, right
lane hit frames), `<slot>-geometry.jpg` when the slot has a body part or made object (`tools/blender.md`), and the
critique lines in Vietnamese. Passives: check the clip plays the passive once, no strobing.
\n