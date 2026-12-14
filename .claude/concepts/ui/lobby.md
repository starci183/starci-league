# Lobby UX/UI (owner 2026-12-09, DRAFT until the owner locks the visualize)
> Map: `.claude/README.md`.

Owner, 2026-12-09, on the old 7-button menu: "redesign visualize trang này lại cho đẹp như sảnh đấu, nghiên cứu các game";
then "cũng vẽ chung concept là stumafo theo .claude", "vẽ visualize ux ui", "với vẽ frame cũng stumofo".

## Rules
- The lobby is painted in the SAME sfumato concept as the icons and cards (`concepts/art/icon.md`, `card.md`): the
  background AND every frame, button, tile, chip and bar. No code-drawn frames (rounded rects with a stroke) on the lobby.
- UI pieces are painted with imagegen on flat magenta, ornaments only in the corners (plus one small top crest), plain
  stretchable edges and centre, then cut to 9-slice by `scripts/art/ui_kit_split.py`. Painter: `art/ui/lobby/kit/paint.sh`.
- Visualize first (HTML mockup rendered to PNG for the phone, numbered zones + legend), then build in Cocos.

## Layout (researched from the home screens of League client, Wild Rift, Marvel Snap, Master Duel, Clash Royale)
1. Top bar: logo left, player profile right; small dev button "Xem VFX" beside it. SLIM (owner 2026-12-09 on v1: "khung 1 size hẹp thôi nhé"): 64 px tall, not 96.
2. Featured hero: the hero's card art in the painted frame, standing on the glowing dais of the background; rotates every
   7 s, ‹ › to browse, "n / 25" tag.
3. Mode picker panel on the right: 4 tiles (Đấu online, Đấu với Bot, Hai người · chung máy, Xem Bot đấu Bot); the Bot
   tile opens chips Dễ · Thường · Khó · Máy chủ. The choice is remembered.
4. ONE big gold "CHƠI" button, the brightest thing on screen, with the chosen mode written under it.
5. Bottom bar: a rules tip that changes every 9 s.

Files: visualize `art/ui/lobby/visualize/lobby.html` (+ `lobby-v1.jpg`), kit `art/ui/lobby/kit/`, background
`art/ui/lobby/sfumato/`, code `cocos/assets/scripts/screens/lobby.ts`.

## Background lesson (2026-12-09)
Asking imagegen for 1920x1080 made Codex resize a 1536x1024 image (stretched) and twice gave a POSTERIZED picture (flat
hard-edged colour blobs, not sfumato): `art/ui/lobby/sfumato/rejected-*.png`. What worked (run 3): paint at the native
1536x1024 with the important content in the middle 1536x864 band, no resize by Codex, drop "planar rendering" from the
prompt, and say explicitly "smooth airbrushed gradients everywhere, NOT posterized". Then crop the 16:9 band and Lanczos
it to 1920x1080 ourselves (`cocos/assets/resources/bg/lobby.jpg`).
