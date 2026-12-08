# Match v2 build: progress log (resume here)

Sources: canvas d0038897 (local copy of its files in `canvas/`), `UX.md`, `.claude/concepts/ui/match.md`, kit `art/ui/kit`.
UI rebuild only: engine, rules and VFX hooks untouched.

## Step 1: canvas zones -> match.ts (DONE)
Cocos coords: centre origin, y up. Canvas grid 1920x1080: columns 272 | 1fr (1216) | 372, rows 76 | 1fr (648) | 312, gap 14, pad 0 16 16.
Column centres x: left -808, centre -50, right 758. Row y: top bar 502; middle 450..-198; bottom -212..-524.

| Canvas zone | Old match.ts code | New code (match.ts) |
|---|---|---|
| topbar, menu, enemy-info, enemy-lives, enemy-hand, turn, phase-strip, our-lives, rules-button | `drawTopBar` (name, pips, mana per side, turn pill with English step, enemy backs) | `drawTopBar` rewritten: kit `panels/top-bar`, menu icon-btn, pips, mini backs, "Vòng N · whose turn", 4 Vietnamese `bars/phase-on/off` pills, `?` icon-btn -> `drawRules` |
| enemy-corner (enemy-mana, enemy-deck, enemy-graveyard, enemy-token) | `drawPiles` (4 piles at PILE_X), enemy mana in top bar | `drawCorners` (kit `panels/panel`); token slot moved here (`ui/token-slot.ts` TOKEN_SLOT) |
| our-corner (our-token, graveyard) | `drawPiles` | `drawCorners` |
| board, lane-N, lane-N-enemy/ally, lane-N-label, hp, status | `drawUnit`, `hpBar`, `drawEffects`, `drawStatusLook`, `drawSlotMarks`; `laneX`/`ROW_Y` | `drawLane` + `drawUnit` rewritten as a hero card (kit `cards/hero-ally/enemy`, portrait crop, role tag, HP bar kit, shield chip, status chips, dead grey + "Hồi sinh sau N vòng"); locked lane `cards/lane-locked` + "Mở ở vòng N"; `laneX`/`ROW_Y` moved to the new card centres (VFX read them through `slotOf`) |
| chain, chain-link-N, chain-status | `drawChain` (panel) + centre modal prompt in `drawControls` | `drawChain`: right column, `panels/chain-slot-ours/theirs`, newest on top, number badge, status line + seconds; the centre modal is gone |
| log | `drawLog` (left bottom) | `drawLog`: right column, 4 lines, "Xem cả trận" -> full-log modal |
| draw-piles (deck, skill-pile) | hand-side text "Bộ bài N" | `drawDrawPiles`: `cards/back-deck` + `cards/back-skill` |
| mana | per-side bar in the top bar | `drawMana`: `bars/mana-frame` + `mana-fill`, "+regen mỗi lượt" from RULES |
| hand | `drawHand` | `drawHand` in the hand panel: kit glow frames (playable/selected), dim, Nhanh/Tạm tags, counter "Tay: n/6 lá · lá Tạm không tính" |
| actions | `drawControls` bottom-right buttons | `drawActions`: one state machine (UX.md "States of the action area"), timer ring, Dùng/Huỷ confirm |
| draw-overlay, draw-deck, draw-skill, skill-tray, skill-odds | `drawControls` Draw Phase button list | `drawDrawPhase`: two `panels/draw-option-*`, skill tray with hero picks and RULES.skillDrawOdds |
| discard-modal, discard-list | `drawControls` pending discard bar | `drawDiscard`: `panels/modal-danger`, lasting cards only |
| rules-overlay | none | `drawRules` (modal) |
| result | veil + wings in `render` | `drawResult` (outcome, summary, Về sảnh / Đấu lại) |
| (no zone) bench / summon | `drawBench` | summon picks shown in the hand panel while a summon is legal |
| (no zone) inspector | `drawDetail` left panel | kept as a hover-only floating panel over the left column |

## Steps
- [x] 1 mapping
- [x] 2 layout rebuild (code, typecheck + test green, not yet built/seen):
  kit copied to `cocos/assets/resources/skin/kit/`, insets in `ui/kit-slices.ts`, helpers `kit`/`kitButton`/`kitBar` in `ui/kit.ts`;
  `screens/match.ts` render rewritten (top bar, corners, lanes/hero cards, draw piles, mana, hand, chain + timer, log,
  action area with Dùng/Huỷ confirm, Draw Phase overlay + skill tray, discard modal, rules, log modal, result);
  `ui/token-slot.ts` token slots moved to the corners (100x56); `vfx/types.ts` anchors moved to the new hand/grave points;
  `App.ts` passes onReplay ("Đấu lại").
- [x] 3 flow styling: lobby, deck pick, draft keep their layouts; every `button()` now draws the kit (teal/gold/red/outline). No new lobby/deck-pick screens from Main/DeckPick canvases.
- [x] 4 typecheck/test/build/play/screenshots: build OK through the lock (tmp/matchv2-build.sh -> art/ui/match-v2/_work/site,
  served by `python -m http.server 7561`); headless driver `art/ui/match-v2/_work/driver.mjs` (port 9461: /click /shot /eval);
  shots so far: lobby, deck-pick, draft, match-main. Fixed align-left text offsets after the first look.
  Played round 1-2 by hand (Thiêu Đốt on Mordrek with Dùng confirm, own answer window, bot attacks with Quick window,
  timer auto-pass, Draw Phase CHIÊU tray). Shots: match-target, match-chain-own-answer, match-chain-quick, match-draw-phase,
  match-draw-skill. Fixes: stale hover panel (peek reset on redraw), opaque draw options; added `window.__autoplay` test aid.
  Second build: match 2 vs Bot Thường with `__autoplay` on our side (bot module picks our actions, played through the screen);
  stopped at the first End-Phase discard to mark a card by hand (match-discard), opened "?" (match-rules). Waiting for the end.

## Owner correction 2026-12-06 (targeting): coded, needs the next build
Select a card -> legal targets glow teal on the board; tap a hero card -> gold ring + "MỤC TIÊU" tag; only then
"Dùng <lá> lên <tướng>" is enabled, "Huỷ lá đã chọn" backs out. No auto-target even with one legal target (`aimField` /
`needsAim` in match.ts). Status lines: "Chọn mục tiêu: chạm 1 tướng đang sáng trên sân" (action area, hand hint, chain status
with the seconds). Chain links tag their targets "MỤC TIÊU · LÁ n" and the newest link draws a gold arrow to its target(s).
Also: lobby/deck pick/draft buttons now use the kit (`button()` -> `kitButton`), clearer idle labels in the action area.

## Final (build 4, 2026-12-06)
typecheck green, npm test 494 pass. Match 2 ran to the end (round 22, Thua 0/7 vs 2/7) -> result.png.
Targeting correction verified on build 4: match-target-choose, match-target-chosen, match-chain-arrow.
Shots in build-shots/: lobby, deck-pick, draft, match-main, match-target, match-target-choose, match-target-chosen,
match-chain-own-answer, match-chain-quick, match-chain-arrow, match-draw-phase, match-draw-skill, match-discard, match-rules, result.
