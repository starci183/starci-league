# Deck builder UX/UI (owner 2026-12-09, DRAFT until the owner locks the visualize)
> Map: `.claude/README.md`. Same family as the lobby: `concepts/ui/lobby.md`.

Owner, 2026-12-09: "có trang build deck ... vẽ trang build deck".

## Rules
- Painted in the SAME sfumato concept as the lobby (`concepts/ui/lobby.md`, `concepts/art/icon.md`, `card.md`): every
  frame, plate, chip, gem and button is a painted 9-slice piece used by border-image. No code-drawn frames.
- Reuses the lobby kit (`art/ui/lobby/kit/`: panel, tile, chip, chip-on, tag, play, top-bar) and the lobby background
  (`cocos/assets/resources/bg/lobby.jpg`, darkened). Pieces the lobby kit lacks are painted in `art/ui/deck/kit/`.
- Top bar SLIM, 64 px (owner 2026-12-09 on the lobby: "khung 1 size hẹp thôi nhé").
- Only the deck's real contents appear: basic attacks, spells and item components (`engine/deck.ts`, `RULES.deck` 40
  cards, at most 3 copies of a spell or item, basic attacks unlimited). Owner 2026-12-09 on v1: "20 là gì bài phép đâu tốn
  mana? và bộ này kèm trang bị và lá tấn công chứ?" → spells cost NO mana (engine changed), decks hold basic attacks
  again. So: no mana gem, no mana filter, no mana curve anywhere on this page. Hero skill cards are never in the deck.
- Cards (owner 2026-12-09: "thiết kế card cho đẹp"): one painted frame per kind, same silhouette, the kind read from the
  metal, gems, glow and the crest emblem at the top: Đánh thường silver-steel + crimson + crossed blades; Phép Thường gold
  + emerald + green leaf; Phép Nhanh gold + topaz + the SAME green leaf spell crest with a small yellow bolt badge on its
  right wing (owner 2026-12-09: "nhanh vẫn là bài phép cần logo nhen": a Quick spell is a spell first); Mảnh ghép bronze + amber + anvil. Art window on top, name
  banner, text box with the card's effect (spells) or stats (components), copy-count socket at the bottom.
- ONE frame family for every card (owner 2026-12-10 "biểu tượng khung, frame của 4 lá trên phải y chang dưới"): deck cards use `kit/deck-one-c/{attack,spell,item}.png`, the skill frame's exact silhouette with a gold kind emblem on the crest gem (attack crossed blades on diamond, spell leaf on emerald, item anvil on amber) and NO bottom socket and NO portrait ring ("4 khung ở trên không cần cái khung ở dưới"); a Quick spell is the spell frame plus `kinds/quick-medal.png`; the copy count is a small pill outside the frame's bottom-right. Painter: `paint.sh deck-one -c`. Older kind frames in `kinds/` are superseded.
- Skill cards: ONE shared skill frame (owner 2026-12-09, after a 3-frame try: "Q,E,R cùng 1 khung để chiêu chứ"), the
  frame `kit/skill-one-b/skill-{q,e,r}.png` (owner 2026-12-10 "1 khung nhưng khác màu khác ngọc, khác logo"): identical
  gold silhouette, only the enamel, gems (Q sapphire, E amethyst, R ruby) and the painted gold letter on the crest gem
  change. Circle rule (owner "sao cái hình tròn to nhỏ?"): 4 equal corner gems; the portrait socket (art window
  bottom-right, painted in the frame) and the mana socket (bottom centre) have the SAME diameter and ring; the crest gem
  is the only big circle. The caster's face (`art/<hero>/final/portrait.jpg`) fills the portrait socket. A Quick card,
  spell or skill, carries the SAME bolt medallion at the SAME size (owner "sao quick cái nhỏ cái to"): `kinds/quick-medal.png`,
  cut from the Quick spell frame, on the crest's right wing. Old tries: `kit/_old-skill-3frames/`, `kinds/skill-*.png`.
  Painter: `paint.sh skill-one -b`; board `art/ui/deck/visualize/cards.html` (`cards-board.jpg`). Painter:
  `art/ui/deck/kit/paint.sh kinds-a|kinds-b`.

## Layout (researched from Hearthstone, Legends of Runeterra, Marvel Snap, Master Duel, Clash Royale)
1. Top bar: logo, breadcrumb "Bộ bài của bạn › <deck>", "‹ Về sảnh", profile.
2. Kind filter chips: Tất cả · Đánh thường · Phép · Mảnh ghép, then Nhanh · Thường.
3. Search field (card name), combined with every filter.
4. (was the mana filter, removed 2026-12-09: spells are free) count and sort tags.
5. Collection grid, 6 × 2 portrait cards in their kind frame: art, name, kind, effect text, "n / 3" badge (Đánh thường
   "n"); a card in the deck glows teal; tap adds one copy.
6. Card detail strip: big art, kind, target, effect text (`docs/SPELLS.md`), copies in deck, + Thêm / − Bớt.
7. Deck panel header: editable name, big 40 / 40 (red when wrong), Đánh n · Phép n · Mảnh ghép n.
8. Kind mix (replaces the mana curve): one painted bar per kind, Đánh · Thường · Nhanh · Mảnh.
9. Deck list rows: kind crest, art strip, name, ×copies; Đánh thường first, then spells, then components with their
   stat; tap removes one.
10. Tự điền · LƯU BỘ BÀI (gold, brightest on the right) · Xóa hết; a validity line above.

## Open questions (shown in the legend)
Collection or everything owned; how many decks per player (server has only `GET /decks`, no save API); edit starters
in place or copy first; save an unfinished deck (Runeterra style); a tag for conditional Quick answers.

Files: visualize `art/ui/deck/visualize/deck.html` (+ `deck.png`, `deck.jpg`, `render.sh`), kit `art/ui/deck/kit/`
(`paint.sh`, `layout.json`, `slices.json`; cut by `scripts/art/ui_kit_split.py art/ui/deck/kit`). No Cocos code yet.
