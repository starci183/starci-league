# game_card

Shared locked clay prop of one match-UI card (shape only; Codex paints over the renders). For every hero that moves, flips or burns cards.
No hero emblem anywhere.

- **Size (card width = 1):** 1.0 x 1.4 (5:7), thickness 0.02 (2%), corner radius 0.072, relief <= 0.0065 above the core slab.
- **Match-UI px:** a hand card is `HAND_CARD_W = 130` px wide, `h = w * 1.4 = 182` px (`cocos/assets/scripts/screens/match.ts` lines 31-32 and 908-909; drawn by `drawCard` / `drawCardBack` in `cocos/assets/scripts/ui/card.ts`, spec 500 x 700, `k = width / 500`). One spec px = 0.002 card widths = 0.26 UI px in hand.
- **Front (+Z), from `drawCard` / `drawShell`:** rim ring 24 px = 0.048 wide, corner radius 36 px = 0.072 (`card.ts` line 72); art window square x 24..476, y 24..476 = 0.904 (`art = { x: 24, y: 24, s: 452 }`, line 137), with a raised bezel; title plate x 24..476, y 490..542 = 0.904 x 0.104 (`plate`, line 140); type line y 556..584; description box y 598..680 = 0.904 x 0.164 (lines 156-165); mana gem socket at (54, 54), r 42 = 0.084 (lines 185-199).
- **Back (-Z), from the game's card-back image `cocos/assets/resources/skin/card/card-back.png` (500 x 700) and `drawCardBack` (card.ts lines 276-310):** raised rim ring 28 px = 0.056 wide, thin inner line at inset 41 px, ring r 150 px = 0.30, eight-point star (long points 116 px = 0.232, diagonals 84 px), round core r 22 px = 0.044. The image's own gold filigree is paint, not shape.
- **Renders** (1024 x 1024, ortho, transparent background, clay grey, card ~60% of frame height): `front-0.png`, `front-tilt-15.png` (15 deg in-plane), `back-0.png`, `back-tilt-15.png`, `back-persp-30.png` (30 deg about vertical, 12 deg pitch), `back-edge-70.png` (70 deg, 12 deg pitch); `turnaround.png` = all six.
- **Files:** `game_card.blend`, `build_card.py` (imports `prop_common.py`, same folder), `make_sheet.py`.
- **Rebuild:** `"C:/Program Files/Blender Foundation/Blender 4.5/blender.exe" --background --python art/props/game_card/build_card.py`, then in the prop folder `python make_sheet.py turnaround.png front-0.png back-0.png front-tilt-15.png back-tilt-15.png back-persp-30.png back-edge-70.png`.
