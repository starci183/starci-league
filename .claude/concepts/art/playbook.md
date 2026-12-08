# Playbook by situation (owner-approved 2026-12-02)

| Situation | What to do |
|---|---|
| Normal skill (light, magic, nature, a single object) | One fresh Codex run with the `.claude/concepts/icon.md` template: effect sentence + LOOK block, the skill's original icon + two original icons of the hero + the card attached. |
| Strong GEOMETRY (cards 5:7, a round shield/dome, kunai, rings, crossing chains, symmetric emblems) | Build the exact geometry by code first (`<slot>-frame.png`, guide lines only), attach it, and say "the outline follows the frame exactly; guide lines are construction only". After painting, check the outline against the frame by eye/overlay; repaint fresh if it drifted. Never fix by edit chains. |
| Strong POSE (hands gripping, a draw, a lunge, a dodge, a whole-body action) | Pose a mannequin in Blender (`scripts/art/pose.py`, male/female/bear bodies), render clay + colour-per-limb guides at the icon camera, get the owner's OK on the guide, then paint over it. Blender gives SHAPE only; materials/light come from the LOOK block. Prefer close framing (hands, half body) unless the action needs legs. |
| Recurring prop / weapon (Borvik's shield, Sylvaren's arrow, Ravessa's kunai, Brannoch's axe...) | One locked 3D model in `art/props/<prop>/` (turnaround.png + README); every icon's guide is rendered from that model at its angle. One object = one design. |
| Kit changed since the original icon | Write the new effect sentence from `docs/heroes/<id>.md`; keep the hero's original icons as the paint-handling reference only. |
| New hero (no original icons) | Paint the card first (beautiful if female), then use an approved hero set in the same palette family as the paint-handling reference. |
| Owner rejects an icon | Repaint fresh with the corrected sentence; at most 2 fresh repaints, then ask. Never stack edits. |
| Review | Put the new set next to the hero's original set and the reference set `art/refs/icon-concept/board.jpg`: same soft painterly look, effect readable at 64 px, outline/pose matching the frame or guide. No density % gate. |

Tools for each row: `.claude/tools/`. How to find the picture in the first place: `.claude/concepts/thinking.md`.
