# Match screen v2: UX (step 1 of `.claude/concepts/ui/match.md`, DRAFT until the owner approves)

Images (open on the phone): `match-layout.png`, `chain-flow.png`, `draw-phase.png`, `rules-panel.png`.
Sources: `src/*.html` + `src/kit.js` / `src/kit.css`. To re-render, run headless Chrome with
`--allow-file-access-from-files`, a 1920 window width, and the heights 1960 / 4480 / 3060 / 1500.
Numbers in the mockups are only examples. Rules follow `docs/ENGINE.md`.

## What was wrong with the old screen (`cocos/assets/scripts/screens/match.ts`)
- The chain only shows in a modal or panel ("CHUỖI KỸ NĂNG HIỆN TẠI"), so the board is hidden while you answer. There is no
  timer and no visible sign of whose turn it is to answer.
- Phase names are English (DRAW / STANDBY / MAIN / END) inside one text line, so it is hard to see which step you are in.
- The two-source Draw Phase has no screen of its own. The right column shows "Bộ bài bạn / Mộ" as small piles and does not
  say what each pile gives.
- Quick cards look the same as normal cards. You cannot see which card can be played right now.
- Hand limit 6 and temporary cards (Tạm) are not shown next to the hand.
- Mana is a small text bar per side. Lives and the enemy hand count are hard to find.
- There is no in-match rules help.

## Zones (1920x1080, landscape)
| # | Zone | Where | Content |
|---|---|---|---|
| 1 | Top bar | top, 76 px | Menu · enemy name, lives, hand count (card backs) · round + whose turn + 4-step strip · our lives, grave count · `?` |
| 2 | Enemy corner | left, top | enemy mana bar, deck count, grave (top card), token slot |
| 3 | Our corner | left, middle | token slot ("Ô triệu hồi phụ"), our grave |
| 4 | Board | centre | 5 lanes × 2 rows; hero card = portrait, name, role tag, HP bar with shield stripes, status chips with turns; locked lane shows the round it opens; a dead hero is grey with the rounds left before respawn |
| 5 | Chain | right, top | stacked links, newest on top, numbered; side colour (blue ours, red theirs); a status line at the bottom ("Tới bạn trả lời · còn 8 giây", "Đang giải lá 2/2") |
| 6 | Log | right, middle | 4 latest lines; tap to see the whole match |
| 7 | Two draw piles | bottom left | BỘ BÀI (count, "2 lá phép / đồ") and CHIÊU ("Q E R", "1 chiêu + 1 đánh") |
| 8 | Mana + hand | bottom centre | team mana bar ("+5 mỗi lượt"); up to 6 lasting cards + temporary cards; counter "Tay: 5/6 lá · lá Tạm không tính" |
| 9 | Action area | bottom right | one place for the main buttons, changes with the state (see States) |

## Main decisions
- **The chain is always on screen** (right column), never a modal. The board stays visible while you answer.
- **One action area** for the buttons in every state. The big button always says what happens next.
- **The phase strip** shows 4 numbered Vietnamese steps: 1 Rút bài, 2 Chuẩn bị, 3 Chính, 4 Kết thúc. The current step is gold.
- **Playable cards glow teal and the others go dark** whenever you can act (Quick window, choosing targets). Quick cards
  carry a "Nhanh" tag. Temporary cards carry an orange "Tạm" tag.
- **Draw Phase is a full-screen choice between 2 big options**; the piles on the board glow at the same time. Choosing CHIÊU
  opens a bottom tray with the chosen hero's Q/E/R odds plus the basic attack.
- **Hand limit** is a modal in step 4: only lasting cards are listed, tap to mark (red), and the button unlocks once enough
  cards are marked.
- **Answer timer**: a ring next to "Trả lời"; at 0 the game passes for you. The rules panel does not pause the timer.
- **Targets**: valid targets glow teal, the chosen one is gold, and a gold arrow on the board links a chain link to its target.

## States of the action area
| State | Buttons |
|---|---|
| Draw Phase, choice open | disabled "Chọn cách rút trước" |
| Standby with something left to choose | "Vào bước Chính" (gold) |
| Our Main Phase, empty chain | "Kết thúc lượt" (gold) |
| A chain open and we have priority | timer ring + "Trả lời" (teal) + "Bỏ qua" (gold) + disabled "Kết thúc lượt (khoá khi có chuỗi)" |
| A card picked, choosing a target | "Dùng · N mana" (gold) + "Huỷ" |
| Opponent acting / has priority | ghost "Đối thủ đang đi…" / "Chờ đối thủ…" |
| Chain resolving | ghost "Đang giải chuỗi…"; no input |
| End Phase over 6 cards | discard modal, "Bỏ N lá" disabled until N cards are marked |

## Flows
1. **Chain** (`chain-flow.png`): enemy plays a card → link 1 + arrow → our Quick window (10 s, playable cards glow) →
   tap card → tap target → "Dùng" → link 2 on top → the opponent may answer; they pass → the top link is ours, so we may add
   another Quick link or pass → both have passed → resolve from the top down (the resolving link is gold, finished links fade)
   → the chain clears and the log keeps every link.
2. **Draw** (`draw-phase.png`): choice of BỘ BÀI or CHIÊU → (CHIÊU) pick a hero, see the odds, "Rút" → new cards fly to the hand
   with a gold border for one turn; turn-start extras shown in the same banner (+5 mana, the mage's temporary card, the
   marksman's temporary attack) → step 2.
3. **End Phase discard** (`draw-phase.png` frame 4).
4. **Rules** (`rules-panel.png`): `?` opens a modal with a win line and 6 short blocks (turn, draw, mana, chain, Quick, roles);
   it closes with X or by tapping outside.

## 9-slice UI pieces for step 2 (Codex imagegen)
Corners stay fixed; the edges and the centre tile or stretch; ornament goes only in the corners and the edge centres. Record
the slice insets next to each file.
| Piece | States / variants |
|---|---|
| Screen frame (outer border) | 1 |
| Top bar strip | 1 (horizontal 3-slice) |
| Panel (corner boxes, chain, log) | normal, gold title variant |
| Modal panel (draw choice, discard, rules) | normal, danger (red edge) for discard |
| Draw option panel | deck (blue), skill (purple); normal, pressed |
| Bottom tray (hero skill odds) | 1 (top edges only) |
| Button | gold primary, teal answer, ghost, danger; each normal / hover / pressed / disabled |
| Round icon button (`?`, X) | normal / pressed / glowing |
| Phase pill | off, on (gold) |
| Chip (status) | stun yellow, buff teal, poison green, harmful red, shield white |
| Role tag (pill on a hero card) | 1 |
| Hero card frame | ally blue, enemy red, glow teal (can target), gold (chosen), dead grey |
| Lane slot | open, locked (dashed) |
| Hand card frame | spell, skill, attack; overlays: mana orb, "Nhanh" tag, "Tạm" tag, glow, dim, selected gold, marked-for-discard red |
| Card back / pile | deck (blue), skill pile (purple), enemy hand mini back |
| Chain slot | ours blue, theirs red, resolving gold, done faded; number badge |
| HP bar | frame + fill green (ally), red (enemy), shield stripe overlay (3-slice) |
| Mana bar | frame + blue fill (3-slice) |
| Timer ring | ring track + fill sprite (radial fill in code) |
| Target arrow | shaft (stretch) + head |
| Banner (centre toast) | 1 |
| Callout-free river band behind the lane labels | 1 (horizontal 3-slice) |
