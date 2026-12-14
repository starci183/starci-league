# Match UX/UI lock (owner 2026-12-10: "thầy cần 1 bộ chốt ux ui in game chuẩn")

The one reference for how the match screen looks, reads and moves. Visualize: `art/ui/match-v3/match.html`
(`?s=main|target|chain|c1|c4&v=4`, `&t=<seconds>` for animated states). Anything not covered here follows `match.md`.

## 1. Look
- Board 5 (crystal grove), cards design A (short: art + name), kit "Vàng & thạch anh tím" (`art/ui/match-v3/kit5/`).
- Mana: one orb, blue painted liquid filling to mana/200, sloshing (owner: blue, never violet).
- Lives: Bot plate top-left, "Bạn" plate bottom-left; same heart pips, lost lives dark.
- One card back for every face-down card (deck and enemy hand).

## 2. Type (set A)
| Role | Font | Rendering |
|---|---|---|
| Titles, names, buttons, banners | Spectral 700–800, sentence case (never small caps) | gold gradient + dark outline + drop shadow on banners/titles; white + dark outline on plates and buttons |
| Body, hints, logs | Be Vietnam Pro 400–600 | flat light text (#e8dcff / #c8bfdc), no glow |
| Numbers (HP, mana, damage, timers, link numbers) | Saira Condensed 800 | white, thick dark stroke, shadow; damage red-white |
All three cover Vietnamese stacked diacritics and English. Leave ≥1.3 line height on Vietnamese titles.
Copy rules: short sentences; one "·" separator per line at most; say who does what to whom.

## 2b. When text, when animation (owner 2026-12-10: "render quá nhiều text ... hình ảnh đã nói"; "giải chuỗi 4→1 ai chả biết")
Show, don't tell (Hearthstone feedback = prepare · act · emphasis beat; Marvel Snap keeps rules text out of play; Master Duel
chain = card + number + a one-word verdict). On the board during play:
- **Text allowed**: card names (on the card), numbers (damage, heal, HP, mana, counters, timers, link numbers), button labels
  (≤3 words), a prompt that needs the player's input (≤4 words, e.g. "Chọn mục tiêu"), the turn change shown ~1 s
  ("Lượt của bạn"), one-word verdict seals (NGẮT).
- **Never on the board**: narration of what just happened ("Mũi Kim hụt vì…"), the resolve order ("4 → 3 → 2 → 1"),
  rules hints, "chờ / kế tiếp" labels, summaries ("Chuỗi xong"), log lines. These live in the ☰ log and in long-press /
  hover tooltips (the reason line from section 5 is the tooltip text of a fizzled link).
- **Animate instead**: who acts = the caster card lifts/glows; target = reticle; order = cards move one by one; cause →
  effect = the status icon flies from the hero into the link it breaks; outcome = VFX, number, HP bar, ✓/✕ mark on the
  spent card.

### Reference games (owner 2026-12-10 "nghiên cứu các game lớn họ làm đi")
Web write-ups on these UIs are thin; the table is from how the games play, plus the sources noted.
| Game | Card played | Answers / stack | Cancel / counter | Text on the board |
|---|---|---|---|---|
| Yu-Gi-Oh Master Duel | activation cut-in: the card shown big for a beat | each link marked by a big chain number on the card where it sits | negated link: card greys, X/strike, still goes to GY (rules: Yugipedia "Chains") | card name on cut-in, chain numbers, prompts ("Activate?") |
| Legends of Runeterra | card flies to a centre stack | spells pile in the stack, owner by colour; Riot iterated a lot on who-owns-what (devtracker) | countered spell dissolves | Pass/OK button, keyword icons; details on hover |
| MTG Arena | card goes to the stack on the side, arrows to targets | stack fans out, arrows; players complain when they cannot see what targets what (Wizards feedback forum) | countered card goes to the graveyard | prompts ("Choose a target"), Pass/Resolve; full log at the side |
| Hearthstone | played card shown big at the left, then the effect | no stack | Counterspell: the secret pops, the spell card is shown and destroyed | almost none; feedback = prepare · act · emphasis peak, control returns while the tail plays (jboger "Hearthstone" breakdown) |
| Marvel Snap | card flips on reveal, ability animates | none | none | numbers only; Brode: "low complexity, lots of depth" (Guardian interview) |
Common rules taken: show the card big when it acts; targets = arrows; order = motion; a cancel = one visual verdict + sound;
reasons and rules live in hover / long-press and the log; text on the board = prompts, buttons, numbers.

## 3. Wording of a link (chain column and tooltips only)
"<Who> dùng <card> → <target>". Who = the hero for skills and attacks; "Phép của bạn" / "Phép của Bot" for spells.
Every link card carries a face chip: hero portrait (round) for skills, the player's avatar (rounded square) for spells.
Never "Bạn → Pyrra" alone.

## 4. Flows
1. **Aim**: drag or tap card → tap target on the board. Valid targets get a soft reticle, the hovered one shows the HP loss
   ghost and "còn N". No popup.
2. **Play**: the card rides to the caster card, then shrinks into the chain column as link N. Aim line + number badge stay
   on the board.
3. **Answer window**: the other side gets a timer (5 s players, ~1.5 s Bot, owner 2026-12-12). Only legal Quick cards glow. The window always
   appears, even when the other side has nothing (no information leak).
4. **Resolve, chain of 1** (nobody answered): no stage, no dimming. Link resolves on the board: VFX from caster centre to
   target, flare, damage number, HP drops, link leaves the column.
5. **Resolve, chain ≥ 2** (owner pick "tất cả đều 4"): centre stage. Board dims, link cards fly out of the column and fan
   left; each link in 4→1 order flies to the centre (big), resolves with a side-colour ring, or fizzles: flare, card splits,
   red NGẮT seal, light shake. Then it rests in the done stack. Status icons pop on the hero the
   moment the causing link resolves. No banner, no captions; the causing status icon flies from its hero into the card just before it cracks; spent cards rest with a ✓ or ✕ mark.

## 5. What breaks a link (checked when the link resolves, engine `resolveLink`)
- Choáng or dead: every link of that hero fizzles (skills and attacks). Trigger links are not stopped by a stun.
- Câm Lặng: skill links fizzle; attacks still go.
- Xích Chân: attack links fizzle.
- Mù: the attack resolves but every hit misses (0 damage, no on-hit).
- Target dead or gone: that target is dropped; no targets left → the link does nothing.
Reason line (tooltip / log only) format: "<Hero> đang <status> (mắt N) · <what it stops>".

## 6. Status icons
Above the hero card (unit icons above, lane marks below). Pop with a scale-in when applied, stay while the status lasts.
Icons: set A, `cocos/assets/resources/status/badge/<id>.png` (round, painted), red harmful rim, no label; the name is the tooltip. Old object icons `status/<id>.png` stay only for cc-looks.ts.
OWNER PICK 2026-12-10: status icon set **A** (art/status-icons/v3, README there): painted in the skill-icon concept, round,
red harmful rim by code. In game: resources/status/badge/<id>.png.

## 7. Interaction review, 2026-12-12
Owner: "với thầy nói về ux ui của các phần tử bố trí á", "khi đánh thì nhấp bài, ux ui tối lại chọn target, tung chiêu cũng thế, nếu kèm target, và chain link 5s không resovle cũng thế, và highligh bài chain dc", "bình mana là liquid á, trò hiểu k? mana càng cao thì liquid càng dày và có hiệu ứng sóng như hiện tại", "và khung bài/tướng vẽ lại nhé", "và vfx đánh bài, tướng, rút là 100% imagegen kiểu atlas nhé?".

The prototype in `art/ui/match-v4/` compares three layouts on board 5. The layout and the repainted frames await the owner's pick.
Aim dims everything except the active card and its legal choices. Pick an attacker only when several can act. Tap the last
required target to commit. Tapping the dim area cancels. Automatic skills play immediately. A pending Quick choice keeps
the original deadline. Expiry passes priority once. Only two consecutive passes resolve the chain.
The orb's liquid follows mana/200 using the two blue wave strips. Keep the frame, waves and number separate.
Draw, play, summon and link use painted atlas strips. The stage drives timing and compositing. Keep hero and spell hit art
with its original owner. The Cocos screen and prototype both use 5 seconds for a player response.

## 8. One deck per player, 2026-12-12
Owner: "xóa bộ bài chiêu đi, cơ bản nó không cần thiết, nó kiểu dc tạo ra í không phải rút".
Only the physical deck and grave sit beside each row. A deck draw travels from the deck. A skill materializes by its
living hero, a generated attack in hand. The opponent's generated cards reveal no hero or type. No change to draw odds.
Owner: "sao khung bàn đánh và ô tướng k fit và mấy chấm tròn là gì?" The mat has no baked slot outlines.
Use the same centre, width and height for a closed socket and its occupied hero. The v4 visual comparison uses
`art/ui/match-v4/assets/board-clean.png` under every layout.

## 9. Field VFX studies, 2026-12-12
Owner: "ý là ngắt lá bài, hay hiệu ứng con gì đó kéo bài trên tay, hiệu ứng đào mộ, nói chung là vfx của sân hiểu k? nghiên cứu matrix và thiết kế vfx chuẩn"
Owner: "hay hiệu ứng rút bài, discard bài,..."
Owner: "tướng đánh thunogwf cũng có vfx mà? và hiệu ứng ngắt chưa make sense, phải kiểu lá bài đen xé toạc ra??? cắm 1-2 agent nghiên cứu kĩ vfx các game để đủ sáng tạo mà làm vfx cho gaem"

Review the staged field examples in `art/ui/match-v4/matrix.js` and `field.js` alongside the live rules.
Preserve the attacking hero's own basic, skill and spell effects. The field owns the card and its route.
For Phá Phép, match the negated link to counterspell via link.mod.bySkillId, blacken its face, split the paper,
and let the next valid link resolve. A timeout only passes priority. Keep discarded cards intact on the way to
their owner's grave. Temporary expiry dissolves in hand. For steals, hide the face until the viewer may know it.
The 17 motion studies and three layout candidates remain prototypes. See the v4 README for integration notes.

## 10. Effect anchors, equipment and copy review, 2026-12-12
Owner: "với hiệu ứng bài, trang bị hiệu ứng sân hiệu ứng ô thì sao???"
Owner: "mấy cái icon á??? demo các tướng hiệu ứng ô (silvashen), hiệu ứng lên tướng như lirien, hiệu ứng lên sân như orunnd,..."
Owner: "và có giao diện ghép đồ 8x8"
Owner: "ghép đồ đúng r đó, và các mòn đồ máu đang hơi 1 màu, và rename lại theo tiếng anh"
Owner: "tên skills full tướng anh, và ghi theo kiểu yugioh"
Owner: "vẽ khung game chuẩn cho trang ghép đồ"
Owner: "lệch concept r trò" / "đọc kĩ .claude để lấy concept mà"
Owner: "với design kĩ trang ghép đồ, cách gỡ đồ tháo đồ,...."
Owner: "vẽ imagegen kĩ nhé, vẽ phác để chốt ux ui"
Owner: "vẽ đẹp lên thẩm mĩ lên chứ đừng chắp vá ntn? và nhớ 9-slice nhé hiểu k trong ux ui"
Owner: "demo vfx lúc mặc đồ, tháo đồ, ghép đồ,..."

Keep the 8×8 combination interaction. Two distinct component cards yield a single finished item on the hand.
Review art in context against kit5, the Malus sfumato references, and item guides. Use one coherent painted atlas,
with fixed corner insets, straight elastic edges, a separate winged crest and jewel. Resource contract:
`art/ui/match-v4/assets/forge-kit/slices.json`. Preserve native icon aspect. Item names and P/Q/E/R names
use English in the demo. Conditions and targets precede resolution in Vietnamese, following docs/CARD_TEXT.md.

Preview routes at /ux-v4/effects.html: #all shows Sylvaren's slot, Lirien's carrier and Orrund's side.
#card shows status overflow. #proc shows item effects. #gearfx plays the craft, equip and return sequence.
#craft and #unequip are interactive. Proposed return of an intact item to the hand is demo-only.
Live equip is permanent. Duration, costs, damage-state handling and proc persistence for any future change are open.
The concept images, UI skin and new names are review candidates.
Owner: "kiểu như overlay đưa lá bài lui sau xyz hiểu k? kiểu ux ui attact vào"
In the attachment demo the hero and item lift onto a dimmed overlay. The item pivots in perspective, changes depth
off the side of the hero and slides behind the opaque card. The socket takes over at the seating beat. For removal
the card emerges from the same slot before crossing back in front. Leave only one resting item after the overlay.

## 11. Crafting screen and item tiers, 2026-12-12
Owner: "ghéo đồ phải mở giao diện ra hiểu k????"
Owner: "và redesign tất cả đồ với stumafo và luật kĩ trong .claude"
Owner: "đồ cơ bản effect nhạt nhòa hơn đồ ghép nhé trò"

Tap a component to open the 8×8 recipe screen. Highlight its row and a compatible ingredient, show the result
and wait for explicit confirmation before consuming the two cards. Keep an option to wear that component directly.
Films must include opening the screen, selecting the recipe, confirming, receiving the card, targeting, attaching,
then reviewing the proposed return before it leaves the hero. The attachment is a separate move.
Eight components have a restrained painted rim, quiet socket flash and legible silhouette. Reserve the luminous
pedestal, swirling trails and winged seating burst for combined items. Compare /ux-v4/effects.html#tiers.
The v5 trial keeps the 44 original item IDs. Its art is under art/ui/match-v4/assets/items-v5.
Do not promote the review skins or test removal action to the released game without approval.

## 12. Hero inspection and equipment, 2026-12-12

Owner: "bam vao tuong co modal ra che in ra stats chi so skill va co the mac/go do"

Tap a hero on the board to open the hero sheet. While targeting, the tap selects the target.
Show current stats, statuses, P/Q/E/R and the three equipment slots together. Tapping a skill
shows its description. In the playable preview, tap an item in hand to equip or a worn item
to return it to hand. Preview the differences before confirmation. Cancel leaves the board unchanged.
Opposing heroes show public information only. The removal interaction remains a prototype.
Open /ux-v4/hero.html#hero for the Lirien example.

## 13. Whole-screen design first, 2026-12-13

Owner: "vẽ sao ôm 1 trang thôi, và shơ đang đeo thôi"
Owner: "khi trò làm game thì vẽ imagegen tổng thể (cho ai sáng tạo trc) rồi đào sâu vào component"

For game visuals, start with an ImageGen concept of the whole screen. Give the artist room to
invent the composition within the game's visual language. Then refine components, assets and
9-slice frames against that concept. Keep the reference with the implementation.

The hero sheet fits a single viewport. Only show worn equipment on first open. Keep the three-item
limit without rendering empty slots. In the preview a single + opens available items in place of
skill details. Select a worn item to inspect or remove it. Cancel restores the previous skill.
The forge stays on the board. See art/ui/match-v4/hero-concept-v6.png.

## 14. Skill icons, 2026-12-13

Owner: "sao chiêu để hình thoi thế? hình vuông thôi hiểu k?"

Use upright square frames for P/Q/E/R throughout the hero sheet, including the active skill.
Keep the full square artwork and highlight the selected frame in gold. This supersedes the
diamond shape in the v6 concept.

## 15. Three items and stat sources, 2026-12-13

Owner: "quay vid xem, demo lúc gắn 3 đồ"
Owner: "orrund 41 giáp là gì? icon stats ghi rõ ra"

Label the stat icons in Vietnamese. Explain the total armor in the stats panel with the source
skill icon, its name and the bonus from the last actual refresh. Avoid repeating it by the items.
In the Lirien demo her 70 armor includes 29 base and 41 from Orrund's Mountain Core.
Use /ux-v4/hero.html#triple for an empty loadout with three completed items ready in hand.

## 16. Effect density, modal motion and shields, 2026-12-13

Owner: "ý là thiết kế generic ví dụ 10 effect sân, 10 effect tướng 10 effecto ô thì sao?"
Owner: "và hiệu ứng khi mở lên đẹp nhé, ra chất game, khi click vào tướng ấy, thiết kế modals phải thẩm mĩ hoặc đơn giản backdrop hiểu k? ưu tiên thẩm mĩ + tuân thủ ux ui"
Owner: "Khiên hiện tại**0**  với cái này là gì? xóa không đúng?"
Owner: "và trên thanh máu có chi vạch như lol, khi mất máu có hiệu ứng mất máu, và khiên thì như lol có thêm lớp màu trắng/xanh/vàng kế bên "
Owner: "vẽ viusalize để hiểu cơ chế thanh máu và các loại khiên attact vào"

The review scene /ux-v4/hero.html#density uses illustrative records for layout only. Group field
effects by side, hero effects by unit ID and slot effects by side and lane. Preserve the three
item sockets separately. Show two priority icons and a count when a group exceeds three icons.
The square icon grid shows the selected effect's source, recipient, lifetime and stacks.
See art/ui/match-v4/effects-concept-v7.png. Open hero details from the card with a dim backdrop,
a short reveal and reduced-motion support.

One tick per 100 HP in this preview. Show nonzero shield amounts beside the green or red HP fill.
White is general, blue magic and gold physical. Matching typed shields absorb first, followed by
general shields and HP. True damage bypasses the two typed shields. Include a delayed loss trail.

## 17. Unified hero inspection, 2026-12-13

Owner: "sao vfx lỏ vậy, khi click vào tướng phải có vfx kiểu tối màn lại và hiện modal ra sao nó nằm 1 bên và lấy responsive thế? và bấm vô 1 lần là ra hết chứ sao bấm tướng ra tướng bám effect ra effect vị? nghiên cứu phản biện đưa ra 3 hướng ux ui"
Owner: "không nên có dòng hiệu ứng đang có"

Keep the battlefield in place. One tap on the hero or a status on it opens the same centered
dialog above a dark backdrop. Keep all three sources visible at once. Use the existing reading
area for an inspected icon, without a second dialog or a summary strip. Selection during targeting
still takes precedence. The three review options at /ux-v4/inspect.html are A (three columns),
B (central hero and rows) and C (grouped by control and lifetime). No final layout was selected.
Use the data in the review page for numbers, counts and attachment behavior. The ImageGen
concepts in art/ui/match-v4/inspect-concept-{a,b,c}.png guide the art direction only.

Owner, 2026-12-13: "sao cảm giác AI quá? với có thiết kế nào đẹp hơn k? theo dõi các game nào ux ui để học"

Option D at /ux-v4/inspect.html?ux=d&open=1 keeps the single modal and the three groups.
It uses the observatory illustration, fine matte dividers, quieter icons and focused selection.
Study TFT for inspect contents, FFXIV for grouping and League of Legends for visual priority.
This is an additional design for review. The clip and earlier previews still show prior iterations.

## 18. Research for the next inspection review, 2026-12-13

Owner: "nghiên cứu kĩ đi để làm cho chuẩn"
Owner: "CẮM VÀI AGENT GHI VÀO RESEARCH"

Start at [RESEARCH](../../../RESEARCH/README.md) for the four research tracks, the measured A–D
button sizes and a player test plan. Recheck the recorded viewport sizes after changing the layout.
The suggested hierarchy and motion timings are hypotheses for review. No variant is approved yet.

## 19. Approved frame, 2026-12-13

Owner: "chốt mĩ thuật đi"
Owner: "ê chốt frame ntn đi, nhìn đẹp đó, kiểu 9-slice ntn cho ux ui nè"
Owner: "với sửa font chữ luôn"
Owner: "vẽ lại card, frame, ui, lá bìa, tướng,..."

The owner's visual reference is [this frame](../../../art/ui/match-v4/assets/moon/reference.png).
Use one champagne hairline with concave corners, dark indigo, warm ivory lettering, and four
small gold corner marks for selection. No wings or jeweled crown on a modal. A separate X closes it.
The reference takes precedence over the extra decoration in the wide ImageGen study.
Use the same edge language on hero cards, hand cards, mana surround, plates, prompts and turn buttons.
Artwork and dynamic text stay separate. The single violet compass back is shared by both teams.
Use the PNGs at half scale and the top, right, bottom, left pixel insets in
[slices.json](../../../art/ui/match-v4/assets/moon/slices.json). Stretch only the straight middles.

For this skin the implementation uses Alegreya for titles, stats, counters and card labels,
Alegreya Italic for role and skill headings and Be Vietnam Pro for instructions and descriptions.
These font choices implement the reference and supersede set A within the Ánh trăng preview.
The approved change concerns visual styling. The equipment trial, example statuses and new
layout do not change match rules or replace the online client. Hero identities and kit art are retained.

## 20. Inspection alignment and equipment geometry, 2026-12-13

Owner: "sao lệch thế? ráng pixel perfetct đi mà? và ô đồ phải hình vuông chứ"

Equipment uses a true square with straight corners in both the hero modal and the attached
board badge. The add control and the worn icon share one size and one baseline. Keep the
border inside the square. The selector can extend beyond it without changing the layout.
The modal owns its heading, paragraph and button metrics in both hosts. Keep name, class,
health and gear on one left axis and align all four stat rows across the two columns.
Compare the playable page with the three-item example at the same viewport.

## 21. Gear, profile and face-down cards, 2026-12-13

Owner: "mac dinh san 3 slot nhe, khong co nut mac khi mo detals, chi co go.
va keo the do vao tuong de mac"

Owner: "và lá bài làm đẹp hơn nhé, mặt úp nhé. vẽ 2-3 cái mặt úp để test"

Owner: "trò vẽ 10 mẫu deck bài cho chúng nó chọn, hiểu k? nghiên cứu concept vẽ đủ 10 cái, mỗi user gắn liền với 1 mẫu, unlock sẵn 10 cái thích chọn thì chọn"

Owner: "vẽ bằng .claude đó, stumafou đó, soa cứ nhìn ko giống nhỉ"

Owner: "sao thạch anh có lông vũ hơi mâu thuẫn nhỉ?"

Owner: "và cho phép upload avatar hoặc dùng 5 avatar mặc định nhé"

Overrides the earlier equipment examples in sections 12, 13, 19 and 20. Three fixed square
slots, left aligned. Empty slots are inert. Only a worn item offers removal in inspection.
Drag a hand item to an eligible living ally. An invalid drop or a fourth item stays in hand.

Ten face-down designs are unlocked. Pick one per guest. Five default avatars and a custom
crop are independent of roster and card back. Current Moon choices are Sangrath and Thạch anh,
with Nhật thực for the bot. Art direction follows concepts/art/icon.md and card.md, direct
Malus P/E references, sfumato, one silhouette per design. The current crystal study uses
faceted fragments without feathers. See RESEARCH/07-mat-up.md.

## 22. Visible cast and attachment, 2026-12-13

Owner: "với vfx làm đẹp như mặc đồ vào tướng sao, chain sao, cancel phép lá bài đen lại và xé toạc ra gì cơ mà,... sao lần update này mất vfx nhỉ"

Owner: "khi chain link mà lúc excute vfx thì tắt tạm chain để màn sáng lên execute vfx dc k? mỗi vfx phải từ 1-3s dc k"

Overrides section 4.5 during execution. Reveal the next link, clear the fan and dim, play
the main effect on the bright board, then return for the next pending link. Each main cue
lasts 1–3 seconds. Preserve the five-second response rule. A counter blackens and tears
the negated card once. Never play the rejected spell. Show changes at the corresponding
impact. On drag, raise the hero, pivot the item behind the hero and reveal its socket.
Reverse the move on removal. Components stay quieter than finished items.

## 23. Runtime and event playback, 2026-12-13

Owner: "ý là mỗi vfx chỉ execute 1 thứ hiểu k"

Owner: "sao game cocos mà trò trả ra html nhỉ? phải build thì cocos chứ"

The Cocos Creator build is the review target. Follow the newest single-event timing
and fixed page rules in ../vfx/look.md. The duration range is now 0.3–3 s per event,
superseding §22. The answer window stays at 5 seconds. Use the fighter opening and
basic attack targeting rules in ../design/pillars.md. Only marksmen need an enemy tap.

## 24. Match and VFX review, 2026-12-13

Owner: "ux ui sửa lại mà sai vẫn như cũ nhỉ????"

Use the Moon board in the actual Creator match and in the gallery that calls
`buildMatch`. Keep the two mana levels independent. Show a single unlock label
per lane, hide the empty chain and keep gallery controls off the playing area.
Tap a hero to inspect it in the centre. While aiming, that same tap picks the
target. A completed choice resolves without a second confirmation.

Build with Creator content hashes. Check both the public tunnel URL in a previously
opened browser and a normal match. Confirm the current frame, fonts, hand, hero
inspection and chain visibility after the assets load. An updated prototype,
a local build or an HTTP 200 alone does not establish what the player sees.

## 25. Moon button fidelity, 2026-12-13

Owner: "sao nút bấm, ux ui k đẹp như bản html nãy"

Compare against the Moon reference at the same viewport. Check title weight,
baseline, the short rule with its centre diamond, concave portrait clipping and
the fade into the nameplate. Inspect the button at rest, on hover and when pressed.

## 26. Playable chain practice, 2026-12-13

Owner: "ok trò tạm ổn tiếp theo cho thầy đánh thử, test chain link, vfx rút bài, vfx bài đen nứt đôi,... đủ loại vfx tương tác hiểu k??? hqua chốt r."

Use the playable Cocos match with legal actions. Test the chain response,
expiry, countered card and draw flow against art/ui/match-v4/matrix.js.

## 27. Unequip in Cocos, 2026-12-13

Owner: "sao chưa có tháo đồ trò? hqua chốt rồi mà, bấm vào tướng chọn đồ đang mặc để gỡ, có vfx tháo đồ về tay nữa nhé"

Tap the hero, then an occupied square in its three slots. Preview the changed
stats. Hủy restores the selected skill. Gỡ về tay returns that exact card
intact. A single remove cue follows it out from behind the lifted hero and
into its actual hand position. Skip the draw cue. Drag from hand to equip.

## 28. Long chain, 2026-12-13

Owner: "demo cái chain dài đi"

In Cocos `?scenario=chain8`, play Blood Slash, Sanguine Guard, Phá Phép,
then Lá Chắn on Sangrath as the bot answers. Pass at eight links.
Check 8 → 1, with exactly two negations (7 and 4). Keep normal priority
and five-second timers. Choosing a different response can shorten the chain.
