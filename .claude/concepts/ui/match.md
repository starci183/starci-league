# Match screen UX/UI (owner 2026-12-06, DRAFT until the owner locks the visualize)
> Map: `.claude/README.md`.

Owner: "giờ trò xây trận thật đi, vẽ visualize ux ui trận và redesign dashboard đánh mới, 2 deck rút bài, luật chơi, ux ui
chain,... vẽ visualize trc rồi vẽ khung = imagegen ... cho input, form, button, frame, card,.... kiểu vẽ 9-slice".

## Order of work
1. **Visualize first**: a UX mockup of the whole match screen (HTML rendered to PNG for the phone) before any art: board,
   both heroes rows, hand, the TWO draw piles (two-source Draw Phase, `docs/ENGINE.md`), mana, turn and phase strip,
   the chain (how links stack, who may answer, Quick window, resolve order), rules the player must see, log. Owner
   approves the layout before step 2.
2. **Paint the UI kit with Codex imagegen as 9-slice pieces**: frames, panels, buttons (states: normal, hover, pressed,
   disabled), inputs, forms, card frames, chips, bars. Each piece painted so its corners stay fixed and its edges and
   centre tile/stretch (9-slice: plain stretchable middle, ornament only in corners and edge centres), with the slice
   insets recorded next to the file. Same painterly family as the card art.
3. Build the screen in Cocos from the approved layout and the kit; then test a real match end to end.

## Team = the player's pick (owner 2026-12-06, "ý là đội hình là bản pick")
Starter decks hold no heroes. The 5-hero lineup is chosen by the player on the pick screen (from the full roster, the
order = which round each hero enters), separate from choosing the deck. The canvas DeckPick screen shows both steps.

## Targeting = tap the hero on the board (owner 2026-12-06)
"phải click vào lá bài trên sân để target chứ": a card selected in hand (also a Quick answer inside a chain) lights its
legal targets on the board; the player taps a hero card there to aim it (gold ring + "MỤC TIÊU"). Only then the button
"Dùng <lá> lên <tướng>" turns on; "Huỷ lá đã chọn" backs out. Never auto-target, never a target list in a side panel.

## Board look = Yu-Gi-Oh standard (owner 2026-12-06, after the first Cocos build: "xấu quá")
The first build (big empty dashed lanes, a centred banner over the board, flat side panels) was rejected as ugly. The
board must read like a Yu-Gi-Oh duel field: one painted mat that fills the screen, card zones drawn INTO the mat (not
dashed boxes), cards sized to the zones, deck/graveyard as real stacks beside the field, nothing big floating over the
cards. Work in a loop: build, screenshot, critique the UX while playing (as a player, not a checklist), fix, repeat.
Built 2026-12-06: art `art/ui/board/` (mat + zone sheet, `paint.sh`, `cut.py`), installed `resources/skin/board/`; loop log
`art/ui/board/LOOP.md`.

## Damage numbers (owner 2026-12-06, LoL-style floating text)
Physical = gold, magic = red, true = white, critical = bigger gold with a starburst. Visualize: art/ui/dmg-numbers/.

## Hands on both sides + icons (owner 2026-12-06: "kiểu hand 2 bên như yugioh ấy, và icon trên tướng và trên sân sao?")
Opponent hand = face-down fan on the TOP edge, ours face-up on the bottom edge (Master Duel). Hero card: role icon
top-left, damage-type icon top-right, worn items down the left edge, statuses above the HP bar with turns-left badges,
shield as a badge on the HP bar. Field: tokens as medallions beside their hero; lasting lane effects as a sigil on the mat.
Mockup: art/ui/board/icons-v/board-icons.png.
Exact placement (owner asked "tìm nơi để bỏ trên từng lá bài cho chuẩn", 2026-12-06): art/ui/board/anatomy/anatomy.png.
Face never covered. 1 role TL, 2 damage type TR, 3 items left edge (3 slots, empty dashed), 4 statuses right edge
(buffs blue rim above, debuffs red rim below, turns badge, max 4 then +N), 5 passive stacks pill above the name,
6 name + HP bar with shield as a pale-blue tail. Hard CC also tints the border. Transient things outside the top edge.
Field effects are per-hero statuses (engine has no lane state): icon on each hero + floor glow on its zone.
CORRECTION (owner 2026-12-06: "câm lặng cấm đánh không cần show off as icon vì nó được lồng ghép vào chiêu rồi ... vfx effect chung không cần khai báo"):
no status icons on hero cards and none to paint. The skill text already says the effect ("Choáng 1 lượt"); the state on the board is the
shared status VFX loop (vfx/cc-looks.ts). Tapping the hero lists active effects in words. Field effects: shared VFX / floor glow, no icon.
REFINED (owner 2026-12-06: "hiệu ứng sân phải có icon"): a lasting spell on a whole side (Thánh Địa, Trăng Máu) = one round
medallion at the left end of that side's row, the spell's card art, gold/red rim, turns badge, short label; affected zone floors
glow. Per-hero statuses still have no icon. Visual: art/ui/board/anatomy/field.png.
FINAL MODEL (owner 2026-12-06: "có hiệu ứng sân, hiệu ứng ô, hiệu ứng tướng, hiệu ứng zone ... orrund là hiệu ứng sân, không phải icon lên 5 con"):
1 sân = one medallion at the row end (Orrund P, Thánh Địa), zones glow, "x2" where doubled; 2 zone = band around the cells
(Orrund Q) with the skill medallion; 3 ô = sigil on that cell's mat; 4 tướng = no icon, shared VFX. Never one icon on every hero.
Visual: art/ui/board/anatomy/layers.png.
CORRECTION (owner 2026-12-06: "cung kiếm khiên là gì, chỉ cần 1 ô ghi rõ roles là gì thôi"): no role/damage-type icons on the
hero card. One top-left tag with the role in words (Đỡ đòn, Đấu sĩ, Xạ thủ, Pháp sư, Hỗ trợ). Icons must never need a legend.
FINAL BOARD (owner asked "vẽ visualize ux ui chốt board", 2026-12-06): art/ui/board/final/board.png + board.html = the reference layout for the Cocos match screen.
FINAL (owner 2026-12-06: "tướng và ô, và zone có 3 loại thôi. mỗi loại có N effect, trên tướng có skills"): 3 layers only,
TƯỚNG / Ô / ZONE. A hero's lasting effect shows the icon of the SKILL/SPELL/ITEM that caused it (+ turns badge), never a
generic status icon; that is what "icon chiêu ghi rõ choáng 1s" meant. Full list: art/ui/board/icon-list/LIST.md.
ICON SLOTS (owner 2026-12-06: "effect ô thì cũng icon không có chữ ... max 3 ô, ví dụ có 4 effect thì 2 ô cộng với +2, hover vào có hướng dẫn"):
every effect group (tướng, ô, cả phe, zone) = icons only, no text, max 3 slots; 4+ effects = 2 icons + "+N". Hover/tap = help
tooltip (icon, name, effect, turns). Cell effects come from any hero. Stress-case reference: art/ui/board/final/board-massive.png.
ROLE ICONS (owner 2026-12-07 "vẽ icon đỡ đòn, đấu sĩ"): role tag = painted icon + role word, art/ui/board/roles/role-*.png (tank shield, fighter axe+sword, assassin curved dagger, mage orb staff, marksman bow, support chalice). CORRECTED same day: "không cần nói đấu sĩ" = icon only, no role word on the card; the word lives in the hover/tap help.
Blender for UI icons (tried 2026-12-07): raw Blender render looks plastic; a crude Blender guide makes imagegen copy broken shapes (axe, bow). Simple emblems (no hands/poses) paint best with imagegen alone; Blender only when the shape must be exact, and then model it properly first.
Role icons v3 (owner 2026-12-07 "nhìn logo AI quá và lệch concept, cùng màu nền"): painted in the locked skill-icon concept (.claude/concepts/art/icon.md: sfumato, soft planar, no glossy medallion), ONE shared background (#0b1020 + warm gold haze) for all six, shapes from locked props (solenne_shield, valbrand_sword, ravessa_kunai, sylvaren_arrow, velvette_goblet). Script art/ui/board/roles/v3/run.sh.

## Match v3 redesign (owner 2026-12-10 "ressign sảnh đấu, ux ui lúc chain, lúc rút bài ... vẽ visualize")
DRAFT until the owner approves. Visualize: `art/ui/match-v3/match.html?s=main|answer|resolve|draw|pick` (`match.js`,
`render.sh` → `out/<state>.jpg` with a numbered legend). Same look as the lobby: painted arena `match-v3/paint/arena.jpg`
(Codex, enemy half crimson-violet, our half teal, gold centre line), lobby kit top bar, tiles, panel and play button,
and the one-frame card family of `.claude/concepts/ui/deck.md` for every card in hand, chain and trays.
Decisions: the chain is a right-column ladder (mini card in the real frame, number, who, target; newest on top;
states chờ / đang giải / xong) plus numbered side-coloured arrows on the board; a one-line banner above the enemy row
says what just happened and asks "Bạn trả lời?"; the log moves behind ☰; one action column (big painted button +
small buttons, 10 s answer ring); Draw Phase (owner 2026-12-10: now automatic, 1 deck card + 1 skill-pile card, no choice, so the panels below are retired; the client shows no draw modal yet) = two lobby panels (Bộ bài 2 lá / Chiêu 1 chiêu + 1 Đánh thường, Q 40 E 40
R 20) with the two piles glowing, then tap a hero and a tray shows that hero's real Q/E/R cards with odds + the sure
basic attack. Not yet repainted in the family: the board hero frame (old `skin/board/frame-*`) and the card back.
DRAW RULE (owner 2026-12-12, match-ux-lock.md §8): draw one card from the deck, generate the additional skill or attack
directly. No second pile and no source picker. On a player's first turn neither action happens.
The old `draw` / `pick` states (choose one source) are superseded.
Card backs (`art/ui/deck/kit/back-one/`) have the card frame's silhouette and size; piles and draw panels use them.
2026-12-10 pass: SHORT cards (art + name only, no rules text; owner "lá bài hơi dài, không cần mô tả"), interim frames in
`art/ui/deck/kit/short/` sliced from the old ones; 3 repainted directions `short/design-{a,b,c}.png` (preview.jpg) wait for
the owner's pick. Draw VFX pass 2 (`art/ui/match-v3/fx/NOTES.md`). New states `target` (aim on the board: red reticles on
valid targets, HP preview, card rides with the cursor, no popup) and `chain` (link badges on units, numbered arrows, gold
chain links between rows in the chain column). 5 board backgrounds `art/ui/match-v3/boards/board-{1..5}` (`?bg=n`).
OWNER PICK 2026-12-10: card design A (`art/ui/deck/kit/short/design-a.png`: slim gold, winged crest, art + name plate only)
and board 5 (Arcane Crystal Grove, `art/ui/match-v3/boards/board-5`). Owner then: "ý là ux ui của các element đặt trên bàn,
sao cho đẹp": the job is the UI ELEMENTS on the board (hero slots, piles, mana, chain panel, buttons, banner, top bar),
not only the background.
OWNER PICK 2026-12-10: on-board UI = mockup 5 "Vàng & thạch anh tím" (`art/ui/match-v3/elements/mock-5.png`): ornate
gold frames with winged crests matching card A, deep violet velvet, amethyst gems; gold-caged amethyst mana orb.
Owner note on it: "thế mình còn bao nhiêu mạng đâu có?": OUR lives must show too (not only the Bot's in the top bar).
Kit: `art/ui/match-v3/kit5/` (paint.sh, cut by scripts/art/ui_kit_split.py).

## 2026-12-10 · chain 4 + interrupts, 5 UX directions (visualize `?s=c4&v=1..5`)
Scenario (Bot turn): 1 Pyrra Q → Lirien · 2 Câm Lặng → Pyrra · 3 Noctua Q → Solenne · 4 Solenne Q stuns Noctua. Resolves 4→1: 3 and 1 fizzle.
Fizzle rules shown (engine game.ts resolveLink): Choáng/chết → every link of that hero fizzles (not trigger links); Câm Lặng → non-attack links; Xích Chân → attack links; Mù → attack resolves, hits cancelled (miss).
Directions: 1 vertical chain cracks + HỤT stamp · 2 predicted outcome while chain is open · 3 chains drawn on board, snap · 4 centre stage, card splits NGẮT · 5 horizontal resolution timeline with cause arcs + rule card. Owner pick pending.
Mana liquid: fx/liquid-*.png painted (Codex), blue via hue-rotate (owner "mana màu xanh đi đừng xài màu tím"), code scrolls/tilts/bobs.
OWNER PICK 2026-12-10: "tất cả đều 4" — every chain resolves on the centre stage (direction 4): board dims, cards fly from the chain column and fan left, each link flies to centre, resolves (side-colour ring) or splits with the NGẮT seal + flare + light shake, then rests in a done stack on the right; status icons pop on the hero when the causing link resolves. Visualize: ?s=c4&v=4&t=<s>, clip out/c4-stage.mp4 (c4clip.sh).

## Hero board card frame B (owner pick 2026-12-10 "Chốt B")
Owner: "thiết kế lại thẻ tướng đi". 3 directions painted (Codex, `art/ui/match-v3/hero-card/paint.sh a|b|c`, mockup `match.html?hc=a|b|c`,
compare.jpg / closeup.jpg): A big portrait, **B arched shrine (PICKED)**, C shield crest. B = arched art window with gold pillars,
winged crest gem (sapphire ours, ruby theirs), base plate with name + HP groove, two gem studs, role socket top-left.
Cocos: `resources/skin/kit5/slots/hero-b-us|en.png` shown 193×290, art clipped by the sprite stencil `hero-b-win.png`
(hero-card/cut.py measures window, HP groove, socket into layout.json). Empty item slots draw nothing (worn items only).
Role icons v6 SIMPLE (owner 2026-12-10 "vẽ lại đơn giản", OWNER PICK **A**): one gold symbol on a dark navy disc with a
thin gold rim (shield, crossed swords, dagger, staff with crescent, bow, goblet), `art/ui/board/roles/v6` (run.sh, cut.py,
preview.jpg; mage redone as a staff, run-mage.sh -> a-mage-2.png). Installed as `cocos/assets/resources/skin/roles/<role>.png`,
drawn as is at 38 px in the frame's socket (no extra disc or crop). Old sets stay in git history.
