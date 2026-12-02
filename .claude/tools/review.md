# Review before the owner sees it

- Board: originals row above the new row, 256 px each (`python scripts/art/icon_board.py <work dir>`), plus a 64 px row for icons.
- Next to the reference set `art/refs/icon-concept/board.jpg`: same soft painterly look (sfumato, glow, dark background),
  no grain, no saturated backdrop.
- Literal: a player who knows the kit names the skill from the icon; plainly this hero (`.claude/concepts/thinking.md` step 7).
- Hands: `scripts/art/hand_check.py` (MediaPipe; venv `C:/Tools/handcheck-venv`) + side by side with the Blender guide.
- Geometry: frame overlay via `scripts/art/drift_check.py <id> <icons...>` (also checks `art/<id>/style.json`).
- Sketch boards (when sketches are used): `scripts/art/sketch_board.py`.
- No density % gate (abandoned 2026-12-02).
