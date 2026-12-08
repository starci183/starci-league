# Board loop (owner 2026-12-06: "xấu quá, cứ làm loop sao cho board đấu đẹp nhé, chuẩn yugioh và phản biện ux ui khi chơi game")

Art: `mat.png` (the duel mat) and `zones.png` (card zones, sealed zone, pile zone, hero frames, plate on magenta), painted by
Codex imagegen with `paint.sh mat|zones`; `cut.py` keys the magenta, writes `pieces/` and installs `cocos/assets/resources/skin/board/`.
Build: `bash tmp/with-lock.sh board bash art/ui/board/build.sh` (copy in `_work/site`, served on 7571; driver `_work/driver.mjs`
on 9471). Test aids: `window.__autoplay = true`, `__demoNumbers()`, `__lastNumber` (time of the last combat number).

## Round 0: the rejected build (art/ui/match-v2/build-shots/match-chain-arrow.png)
What a player sees: five huge dashed boxes saying "ĐƯỜNG n ĐANG KHOÁ" own the screen; the two real heroes are small cards
lost in the middle; a translucent "ĐÁNH KHÔNG LÁ" banner sits right over them; three flat empty boxes on the left; a tall
empty chain box; "Đang giải chuỗi…" said twice; hand names too small to read; the log speaks in ids and wrong lanes.

## Round 1 (shots r1-summon.png, r1-chain.png)
Built: one painted mat over the whole screen with its divider on the field's middle line; a painted card zone per lane and
side (blue ours, red theirs), sealed zones (painted lock + "Vòng N") for closed lanes; hero cards are full-art (portrait fills
the card, gold painted frame, a dark plate at the bottom with name, HP bar with the numbers on it, status chips) and fill
their zones; card stacks beside the field (theirs top: hand backs fanned, deck, grave; ours bottom: BỘ BÀI, CHIÊU, MỘ with the
grave's top card face up); player plates in the left corners (ours big with the team mana); a thin step strip over the field;
the chain as a compact stack in the right column that appears only with links; the log as 4 short lines; the action button
straight on the mat; the hand fanned on the bottom edge with names 1.55x bigger; the play announcement is a short pill on the
middle line (never over a card). Text bugs: log lines rewritten for players (names, lanes from 1, "Bạn"/"Bot"), a basic attack
reads "Đánh thường" in the chain and the toast, "Đang giải chuỗi…" only in the chain status line. Damage numbers: LoL style.

Player critique:
- Where the eye goes: Clasp vs Valbrand in the centre, then the chain link and its arrow. Good: it reads as a duel field now.
- The round and whose turn are clipped behind the strip's left ornament: I cannot tell it is the Bot's turn at a glance.
- Eight sealed zones each say "Vòng N" twice (both rows): the same number shouts twice per lane.
- The enemy mana text sits ON its thin bar and is unreadable; our "MANA ĐỘI" line falls onto the mat's bottom border.
- In the summon step the action area says "Đối thủ đang đi…" while it is MY pick: wrong and confusing.
- The hand counter bar is a long empty strip when there is no hint.
- The last log line is cut ("…Đánh thư…").
Fixes for round 2: strip text moved inside; "Vòng N" only on our row, the enemy sealed zone dimmer; plates re-laid (foe mana
as its own label, our mana label above its bar); summon state says "Chọn tướng rồi chọn đường"; the counter pill shrinks
without a hint; log lines a size smaller and cut later.

## Round 2 (shots r2-main.png, r2-target.png, r2-target-chosen.png, r2-chain.png)
Player critique (round 2 of a real match vs Bot Thường, Valbrand vs Orrund):
- Main phase reads at once: my hero, theirs, the step strip ("Vòng 2 · Lượt của bạn", 3 Chính gold), my 4 cards, the gold
  "Kết thúc lượt". The round text is no longer clipped. The log speaks like a person ("Bạn: Valbrand dùng Iron Whirl").
- Choosing a target: when I pick Mù Lòa it rises, but its right half hides BEHIND the next card; the legal target (Orrund)
  only gets a thin teal line, easy to miss: nothing on the board says "tap here".
- After the tap: gold ring + "MỤC TIÊU", the button reads "Dùng Mù Lòa lên Orrund". Clear.
- Chain: one compact link with an arrow to Orrund, status "Tới bạn trả lời · còn 6 giây" once, timer + Trả lời / Bỏ qua.
  Good; the column below the chain stays empty, which is fine (it only grows with links).
- Hand: with only 3-4 cards they still overlap like a 7-card fan; the "Nhanh" tag hides under the next card.
- Damage numbers (caught live): gold/orange numbers with an outline do pop, but they start ON the "MỤC TIÊU · LÁ 1" tag and the
  pale blue "(-38)" Shield number sits on the portrait face.
- The empty summon slots ("Ô triệu hồi") read as stray text, not as a place.
Fixes for round 3: the selected card is drawn last (above its neighbours); hand spacing up to 196 px when few cards; tags on
the card's top-left; legal targets get a thick double teal glow and a "CHẠM ĐỂ NHẮM" tag; numbers start above the card's tag
(lift 150) and are bigger (48, crit 76), the Shield "(-N)" floats beside the card; empty summon slots get a gold-edged frame.

## Round 3 (shots r3-draw.png, r3-dmg.png, r3-discard-before.png, r3-discard.png, r3-result.png)
Played on to round 8+ (Valbrand and Sangrath's side vs the Bot), autoplay for the boring turns.
Player critique:
- Target choice now shouts: the legal hero gets a thick teal halo and "CHẠM ĐỂ NHẮM"; the chosen card rises above the hand.
- Draw Phase: a full dark veil with two big boxes; the text says "the piles on the field glow too", but the veil hides them, so
  the field (the place where my decks are) plays no part in the choice. Too much empty box for two choices.
- Damage numbers: gold physical, crimson magic, white true, the critical big tilted gold with a starburst, green heal, pale
  blue Shield "(-N)" beside the card (r3-dmg.png, `__demoNumbers()`). On the enemy row they still start a bit high and drift into
  the step strip; the demo stacks three numbers on one card because only two heroes stand.
- End-Phase discard: works (mark 2, the red button lights), but the cards are small (118 px) with unreadable names inside a
  huge red box: it is the one moment I must READ my cards, and it is the hardest screen to read.
- A dead hero reads well: dark card, "Hồi sinh sau 1 vòng".
Fixes for round 4: Draw Phase veil lighter (the field shows), smaller option panels over the field, and the two real piles
light up ABOVE the veil with "CHẠM ĐỂ RÚT" (tapping a pile chooses it, like taking from a Yu-Gi-Oh deck zone); numbers start
lower (lift 132) and float 48 px; discard cards 158 px with 1.5x names, marked cards lift with a red frame, the modal fits them.

## Round 4 (shots r4-draw.png, r4-draw-skill.png, r4-target.png, r4-dmg.png; r3-late.png, r3-result.png from the round-3 match)
A full match ran to the end on the round-3 build (Thắng at round 29, 4/7 vs 0/7). Late game (r3-late.png, round 21: 4 heroes a
side, one dead enemy) is the best proof: it reads as a real duel field, every card the same size in its zone.
Player critique:
- Draw Phase: the field now shows through the veil and my two piles light up with "CHẠM ĐỂ RÚT"; tapping the CHIÊU pile on the
  field opened the tray. But "CHẠM ĐỂ RÚT" sits on top of the piles' own captions (unreadable double text) and the two teal
  halos touch each other.
- The CHIÊU tray is a 1500 px box with two hero portraits in its corner and a long empty middle.
- Target choice (Liên Kích on my own heroes): both legal heroes glow teal with "CHẠM ĐỂ NHẮM", the picked card stands above
  the hand. This is the clearest screen now.
- Damage numbers: style is right (gold, crimson, white, crit gold starburst tilted, green heal, pale blue Shield), but two numbers
  on the same card spread SIDEWAYS and land on the neighbour lane's number ("+60" glued to "-86", "(-30)" over "-120"), and
  the enemy-row crit climbs over the step strip.
- With 8 cards the hand fan is tight but every name still reads.
Fixes for round 5: numbers in flight on one card stack upwards (46 px each, small x jitter) and the enemy row starts no higher
than y 420; the Shield "(-N)" stacks with them; the pile halos are tighter and "CHẠM ĐỂ RÚT" is a teal pill ABOVE each pile;
the CHIÊU tray shrinks to 1160x460 over the field with the heroes, odds and buttons pulled together.

## Round 5 (final shots: main.png, target.png, chain.png, draw.png, dmg.png, result.png)
Player critique on the round-5 build:
- Draw Phase (draw.png): the field shows under a light veil, my two piles glow with a teal "CHẠM ĐỂ RÚT" pill above each;
  tapping the BỘ BÀI pile on the field drew 2 cards. Readable, and the field takes part in the choice.
- Main (main.png): two heroes a side, sealed lanes quiet, my hand of 6 big readable cards, one gold button. The eye goes
  hero cards -> hand -> button.
- Chain (chain.png): two links, red theirs on top of blue mine, "giải từ trên xuống", the target tagged "MỤC TIÊU · LÁ 1" on
  Noctua. The status line is the only "Đang giải chuỗi…".
- Damage numbers (dmg.png, `__demoNumbers()`): no more numbers glued to the neighbour lane; they sit on the card's top edge
  (enemy row) or on the middle line (my row), never on a face.
- A card that needs no target (Trăng Máu) dimmed the whole board while waiting for "Dùng", as if nothing could be hit.
- With nobody holding priority the chain status said only "Chờ…".
Fixes (in the final build): the board dims non-targets only while a target is being chosen; the idle status reads
"Đang chờ trả lời…". Stopped here: the remaining issues are below, not quick layout fixes.

## Still weak (honest list)
- The mat is calm but plain: one dark navy table with a divider; no per-side ornament, no lane runes. A second mat pass could
  add faint zone engravings that match the 5 lanes (the zones are separate sprites now, so the mat cannot drift from them).
- Damage type: the engine's `damageDealt` event carries no damage type, so the UI infers it (basic attack = physical, a skill =
  its caster's damage type, a slot-mark wave = its own type). True damage from a skill (Brannoch, Valbrand R, Rinka Q,
  Mordrek R, Velothur) shows in the caster's colour, not white. Crit uses the engine's `crit` event. Fixing it needs an engine
  field (not touched: UI-only task).
- The demo shot puts 6 numbers on 4 cards in 0.3 s; real play rarely stacks more than 2, but 4+ at once still crowd.
- My row's numbers float over the middle line and its "Đường n" labels.
- The End-Phase discard modal was re-laid (158 px cards, 1.5x names, marked cards lift) but not re-shot after the change
  (r3-discard.png is the old, small-card version): a discard needs a long autoplay run to come up again.
- result.png is from the round-3 build (the result screen code did not change after it).
- The right column stays empty between the chain and the log for most of the match.
- The empty summon slots ("Ô triệu hồi") still show for decks without any token hero.
- The CHIÊU tray re-layout (round 5) was built but not screenshotted.
- Draw Phase option panels and the skill tray still use the older kit panels, not the new board art.

## Round v2: Yu-Gi-Oh style board (shots: v2-main.png, v2-target.png, v2-target-chosen.png, v2-tooltip.png)
Built to LIST.md and the final references (board.png, board-3v3.png, board-massive.png). UI only; the engine is untouched.
- Opponent hand: a face-down fan along the top edge with the real count and a "Tay đối thủ · N lá" chip. The old left box is gone.
- Hero card: Vietnamese role text tag at the top-left; 3 item slots on the left edge (an empty slot is a dashed outline); name;
  HP bar with a pale shield tail and "khiên N"; a dead card reads "Hồi sinh sau N vòng". The right edge holds the effect column:
  the icon of the skill, spell or item that caused each effect, with a turns badge (dark), a stacks badge (green) or "∞".
- Layers TƯỚNG / Ô / ZONE, icons only, at most 3 slots (2 icons plus a white "+N" chip when there are 4 or more). Hover or tap
  opens a tooltip with icon, name, effect and turns left. Ô (Sylvaren slotMarks): red dashed cell outline plus round icons under
  the cell. Whole side (Orrund P, Velvette P...): a column of round icons left of lane 1 with a floor glow ("x2" when doubled).
  Zone (Orrund Q/R, Zephyra R, Thánh Địa, Trăng Máu, Thánh Quang, Tim Băng, Giáp Vai): a band round the covered cells with one
  icon chip on its top edge; Núi Hút covers the 3 enemy cells facing Orrund's lane and its neighbours (2 at the edge).
- Tokens: a 74 px round medallion right of the summoner's zone, with HP bar, shield tail and a turns-left badge.
- Locked lanes show the lock and "Vòng N" on both rows. Chain arrows are dashed gold. Damage numbers sit at the card's top-right.
- Painted with Codex (art/ui/board/icons/): 6 role and 2 damage-type medallions (sheet.png) and 13 status icons
  (status-sheet.png). The owner then dropped both sets (role is text, damage type only in the tap detail, statuses show the
  source icon), so they are not installed in cocos resources.
Player critique on the v2 build:
- v2-main.png: the fan and its chip read at once; "Vòng N" on both rows makes locked lanes obvious; Orrund's Lõi Núi medallion
  left of lane 1 plus the floor glow and "x2" tell me my side is buffed; Clasp's dead card reads "Hồi sinh sau 3 vòng".
- v2-target.png / v2-target-chosen.png: targets get "CHẠM ĐỂ NHẮM", the chosen one "MỤC TIÊU", the button names the target.
- v2-tooltip.png: hovering the side medallion shows "Lõi Núi +21 Giáp". The tooltip box is wider than its text needs, and a
  hero detail panel opened by an earlier hover stays up behind it.
Not seen in a v2 shot (built, but the autoplay runs never produced them in time): a token medallion, Ô marks, a zone band, a
shield tail, and the "+N" overflow chip.
Limits: the engine keeps no lane state except slotMarks; shields from Thánh Quang and items have no source on the unit, so
they show only as the shield tail, not as an icon; Velvette P, Tim Băng and Giáp Vai are derived from positions and items in
the UI; the hard-CC tint was skipped; the right column was not re-framed like board.png.

## Round v3: stress scenario, right column, role icons (shots: v3-stress.png, v3-tooltip-plus.png, v3-tooltip-cell.png, v3-target.png, v3-chain.png)
Scenario: `?scenario=stress` or `__app.scenario("stress")` (cocos/assets/scripts/net/board-scenario.ts). It is a real local
match against the bot. Units are placed like the VFX gallery does, then everything comes from legal engine actions:
- Sylvaren's basic attack, Q and R; Trăng Máu; B's endTurn; A's Draw (deck) and Standby, which refresh Orrund's Lõi Núi.
- Thánh Địa, Thánh Quang, Malus R (Cây Hộ Vệ), Orrund Q (Núi Hút).
- Valbrand and Aurelle each wear 3 items. Băng Giá, Mù Lòa, Thiêu Đốt and Aurelle Q are aimed at Pyrra.
One engine call is not a play: `placeSlotMark` with no source, so Orrund's cell holds a 4th mark group ("+N"). One Sylvaren
can only make three groups (passive, Q, R).
What the 5 parts showed, and the fixes:
- Token: beside a full row the medallion covered Aurelle's card and her effect icons. It now sits at the foot of the
  summoner's zone edge (52 px), with HP as an arc on the rim, Shield continuing it in pale blue, and the HP number in a pill.
  The "turns" badge is hidden for tokens that never expire.
- Ô marks: the red floor glow of Trăng Máu hid the dashed cell outline. The floor glow is now softer, its edge line is kept
  only for "x2", and the cell outline is brighter and thicker. Orrund's cell shows 2 icons + "+2"; the tooltip lists all 4.
- Zone bands: Núi Hút (enemy lanes 0-2), Tim Băng (1-3) and Giáp Vai (2) drew on top of each other, and Núi Hút's chip
  touched Noctua's role icon. Each band now steps out 7 px and its chip sits 84 px in from the band's left end.
- Shield: every ally shows the pale tail and "khiên 20" (Aurelle "khiên 28"). Readable.
- "+N": Pyrra 2 icons + "+3", the side column 2 + "+2", Orrund's cell 2 + "+2". Hover opens the full list (v3-tooltip-plus:
  Buốt, Mù, Thiêu Đốt, Vết Thương Sâu, Xích Chân).
- Tooltip: it is now as wide as its text needs (240 to 470 px). It closes any detail panel a hover or tap left open.
Right column (like final/board.png): three framed panels with no gap.
- CHUỖI · N LÁ: "mới nhất ở trên", up to 4 links, "+N lá cũ hơn", and a status line at the foot.
- NHẬT KÝ: 11 lines.
- NÚT HÀNH ĐỘNG: always 4 rows (main button with the timer ring while answering, Huỷ lá đã chọn, Bỏ qua, Kết thúc lượt).
  A row that does not apply is disabled.
Role icons: the owner's painted set, installed in resources/skin/roles/<role>.png (loaded by file name). The card shows the
icon only, top-left. The role name is in the tap help and next to the role line in the detail panel.
Still weak:
- The empty chain panel is mostly blank.
- The red floor glow of a whole-side debuff still tints every card of the row.
- A "CHẠM ĐỂ NHẮM" tag sits on the Ô outline's top edge.
- The tooltip row whose text is longest leaves a small gap under its title.

## Round v4: six fixes (shots: v4-stress.png, v4-tooltip-plus.png, v4-tooltip-cell.png, v4-target.png, v4-chain.png)
1. Role icons: 48 px, the painted file cropped in x1.24 inside a round mask (its baked ring and outer haze fall away) on a dark
   disc with one thin gold rim. Shield, chalice and orb read at once; sword, kunai and bow are thin diagonal shapes in gold
   haze and still read weakest at card size (files not repainted, as asked).
2. Pyrra's dark box was the old Blind look (a hard 140 px rectangle). It is now a soft, tilted cloth band across the eyes.
3. Vietnamese names: 52 skill names and 16 passive names translated in the shared content (string literals only), the hero
   sheets' docs (Tên column and effect text), and the tests' strings. art/gallery/skills.json was regenerated; SPELLS.md is
   unchanged. No English skill name is left in the match build. The docs had no Vietnamese names for most skills: the
   translations are mine and need the owner's review (list in the report).
4. Empty chain: the panel shrinks to title, one hint and the status line; the log takes the space (about 20 lines).
5. Whole-side debuff: no per-card red floor tint; only buffs glow (and "x2").
6. "CHẠM ĐỂ NHẮM" / "MỤC TIÊU · LÁ n": inside the card's top frame, right of the role icon. Nothing outside the top edge, so
   no overlap with the cell outline, bands or lane labels.
New `?scenario=chain`: the stress board with an open chain of 2 real links (Aurelle Q, then the bot's Velvette E). With no
Quick card to answer, the person auto-passes after 0.35 s, so the shot shows the chain while it resolves.
Still weak: the sword, kunai and bow role icons at 48 px; the open chain panel keeps its full height for 1-2 links; the VFX
gallery's dev labels (vfx/scenarios, vfx/variants) still use English names.

## v5 — role icons repainted (fighter, assassin, marksman)

- Painted 2 variants each with the v3 pipeline (`roles/v3/run.sh`): bold, chunky silhouette, ~80% of the circle, less haze, no ribbons across the object.
- Picked at 48px on the card: **fighter-a** (broad leaf blade, wide guard), **assassin-b** (tilted kunai with a big ring, so it does not read as the sword), **marksman-b** (dark-wood recurve with a horizontal arrow; a was a gold wavy bow and got lost in the glow). marksman-b's first prompt was blocked by the safety filter; it was repainted with reworded text.
- Crop: `roles/v5/crop.py` (same 256 round crop with a 6px gold ring as the existing role-*.png). Old icons and paintings are in `roles/_old-v3/`. Installed in `cocos/assets/resources/skin/roles/`.
- On the stress board, Ravessa replaced Noctua so an assassin is shown. The silence spell was added to Pyrra's debuffs.
- Proof: `shots/v5-roles.png` (real size plus 3x, cropped from the game) and `shots/v5-stress.png`.
- Still weak: the kunai and the sword are both gold blades on dark, so at 48px they differ mainly by the ring and the guard. All six icons are still small next to the card art.
