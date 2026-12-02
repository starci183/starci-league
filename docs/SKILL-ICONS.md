# Skill icons: the rules (owner-approved, 2026-11-30)

> **Concept chốt (thầy, 02/12/2026): `.claude/concepts/icon.md`.** Nó thay các luật 15, 29, 31, 32 về aura, nền và mật độ: icon vẽ kiểu stylized painterly mềm (sfumato, khối mặt phẳng mềm, chiaroscuro trên nền tối, glow không khí), mỗi icon tả rõ effect của chiêu, vẽ bằng Codex imagegen gpt-6.1-sol, mỗi icon một lượt mới, không sửa chồng.

The one rulebook for the square skill icons printed on cards. Approved references: Lirien E
(`art/style-test/heroes/lirien/sealed/e.png`) and Krillmaw Q (`art/style-test/heroes/krillmaw/sealed/q.png`).
The workflow is the `skill-gen` skill (`.claude/skills/skill-gen/SKILL.md`).

## A. Concept first
1. **Each hero has `art/<id>/skill-concepts.md`, approved by the owner before any sketch.** Per skill: the in-game effect
   (from code/docs), the moment shown, the focal point, the 2-3 big shapes, palette and accent, aura or effect.
2. **Show the skill; any staging is allowed** (owner, 2026-12-02: "cho phép cầm, vẽ kiểu gì cũng được, nhưng phải thực tế"): hands, weapons, the hero's body are all allowed (hands may hold the weapon) as long as it is physically real: true anatomy, real grip, real perspective and trajectories. Anything spatial (a pose, a grip, a weapon, a path in depth) is blocked out in Blender first (rule 28).
3. **True to the hero's context.** Show what her magic does to the world (e.g. Lirien turns enemies to crystal, then
   shatters or reflects them).
4. **Literal, not a riddle.** If it needs explaining, it is wrong.

## B. Composition
5. **One action moment with cause and effect** (release or impact), never a lone object.
6. **One brightest focal point** on the centre or a third; every line leads into it.
7. **Only 2-3 big shapes**, on a diagonal, with foreground and background.
8. **No painted background scenery; the aura fills the space** (owner, 2026-12-02: "đừng vẽ nền, coverage tự fill bằng aura và tùy tính chất; 40-60 là tượng trưng thôi"). Draw only the subject (hero, hand, weapon, projectile, the skill's own object); no ground planes, rooms, landscapes or props for filling. The empty square is filled by the aura of rule 29 in the skill's nature (light, water, leaves, shadow...). 40-60% subject coverage is only a rough guide, not a measured gate.
9. **Nothing cut off** by the frame (tips, points, petals).
10. **No even rows or wallpaper repetition**; repeated things vary in size and depth.

## C. Value and colour
11. **Value before colour**: the subject clearly lighter or darker than the background, no mid-tone mush; it must read
    in greyscale.
12. **Per hero: one flat background colour, one accent colour, 3-5 colours total, shared by all four icons.**
13. **The four icons of a hero differ in silhouette** but belong to one family.
14. **Light only where something emits**: near-white core, colour falloff, it lights what it touches; key light from
    the upper-left.

## D. Aura and effect
15. **Aura** = a radiant glow around the subject in the hero colour (white-hot core, rays, motes, light spilling on the background), in the LoL style of rule 29 (coloured backdrop, backlit burst, crisp rim) (owner, 2026-12-02; replaces "thin static halo").
16. **Effect** = action cues (trail, speed streak, impact flash, a few sparks) along the path and at the source.
17. **Effects stay readable**: the subject stays sharp under the aura; no confetti, no swirl that hides the subject.

## E. Shape and physics
18. **Materials by physics**: crystal faceted and transparent, metal reflective, water clear with drops.
19. **Natural first (owner, 2026-11-30: "ưu tiên yếu tố tự nhiên, trừ khi vẽ hoa văn hay đối xứng")**: everything is
    organic and varied like nature (different sizes, angles, spacing, irregular breaks, uneven flying pieces). Exact,
    code-built regularity ONLY for real patterns or symmetric objects (a flower, a rune, a sigil, a crown).
20a. **Proportions follow the hero's original art (owner, 2026-11-30)**: whenever the hero, the weapon or a worn item
    (crown, armour, cannon, mirror...) appears in a skill icon, its shape and its size relative to the body match the
    hero's approved art exactly (measure on the art; no oversized or shrunken props).
20b. **Patterns and convergent structures: Claude frames, Codex paints in a loop (owner, 2026-11-30)**. Pattern = a
    motif repeated by rule or a symmetric object (lotus, hexagon sigil, crown, a sun disc with N rays, a rune ring).
    Convergent structure = several parts aimed at ONE point (rays from a centre, shards converging on a target, a slash
    arc around an axis, perspective lines to a vanishing point). For these: (1) Claude builds the frame by code (centre,
    convergence point, equal-angle spokes, perspective ellipses, part positions) as `<slot>-frame.png/.json`; (2) Codex
    paints over it in successive passes (forms -> materials -> light -> finish), each pass taking the previous pass plus
    the frame; (3) Claude overlays the frame after every pass and has the pass redone if it drifts. The frame's guide
    lines (latitude rings, spokes, letters) are construction only: every brief says so, or the painter turns them into
    objects (Malus E v1, 2026-12-02: the rings became a branch cage). Man-made objects with exact geometry ALWAYS get a frame,
    whether or not they repeat: playing cards (one 5:7 rectangle in one perspective), a kunai or blade (one straight axis),
    a book, a ring, a dome (owner, 2026-12-02: "bộ bài bị lệch... phác hình học chuẩn vào"; Ravessa P and Q).
20c. **One object, one design across the set (owner, 2026-12-01: "mũi tên không đồng bộ")**: a weapon or projectile that
    appears in several icons (an arrow, a kunai) is copied from ONE reference (the best icon or `common/`) with the same
    parts, colours and decoration (e.g. Sylvaren's arrow always has its vine). Anything stuck in something sits at an
    oblique angle in depth (foreshortened, the shaft coming toward the viewer), never flat across the surface.
20. **Items and silhouettes proportional to the body** when they appear.

## F. Workflow and review
21. Concept -> **five sketch sheets, each with all four** (rule 27) -> owner picks one -> **paint all four in one run**
    (consistency).
21b. **Anatomy and object sanity check (owner, 2026-11-30: "sao R không có tay? sách nhiều trang thế?")**: count limbs,
    fingers and heads on every figure (two arms, two legs unless hidden by the pose); objects look like the real thing
    (an open book = two facing pages on a closed block of paper, not a fan of dozens of loose pages). Fix before showing.
21d. **Enemies are stylised dark figures, not realistic soldiers (owner, 2026-11-30: "phi vật lý, bỏ tả thực đi")**: an
    enemy in an icon is a dark painted figure with a thin rim light (anatomy complete, pose clear), like the approved
    Lirien/Aurelle icons; never a detailed realistic soldier. Several enemies stand on the same ground at different
    depths (smaller farther), never stacked floating in the air.
21c. **Describe figures and objects fully in every brief (owner, 2026-11-30: "đừng ghi bóng người, ghi đủ tay chân làm
    gì, các vật phẩm thế nào mô tả kĩ")**: never just "an enemy silhouette". Write who it is (build, armour/clothes), the
    pose, and what EACH limb does (left arm raised to shield the face, right arm flung back, left leg braced, right leg
    lifted...), the head and gaze; and for every object its parts, shape, material, size against the body and state
    (e.g. "an open leather-bound spell book, two facing pages on a thick closed block of paper, gold-edged cover, about
    two hand-spans wide, pages glowing at the gutter").
22. **Check at 256 px (card size), 64 px, greyscale and a black-fill silhouette**; if it turns into a blob, simplify.
23. **The four side by side**: same accent, value range and subject size; compare with the two approved references.
24. **Deliver 256x256**, background exactly the hero's flat colour.
25. **Machine-readable style guide (owner, 2026-12-02)**: every hero has `art/<id>/style.json` (schema
    `art/style.schema.json`): identity references, the exact palette, face/build musts and nevers, props with size against
    the body, style modifiers and negatives, and per slot the one-line subject, `frame` and hard `geometry`. Write it with
    the concept table; `python scripts/art/style_brief.py <id> [slots]` prints the `--image=` refs and the fixed half of
    every Codex brief from it, so batches never retype (and never drift from) the identity.
26. **Drift checklist after every paint pass (owner, 2026-12-02)**: run `python scripts/art/drift_check.py <id> <icon>...`.
    The measured half fails the icon: background within the hero hex, subject coverage, colours on the palette,
    greyscale contrast (border cut-off is a WARN to look at). The eye half is answered yes/no for every line the script
    prints from `style.json`: face, build and proportions match the identity reference; every must and never; each prop is
    the same design and size; limb and finger count; style has not drifted to photoreal, 3D or anime; it reads at 64 px;
    and each `geometry` line, checked on the frame overlay in `<icon>-drift.png` when the slot has a frame. A fail or a no
    = one targeted fix run that names that line; nothing goes to the owner with a fail or a no left.
    Every icon with a hand also runs `scripts/art/hand_check.py <icon> --expect N` (MediaPipe Hands, setup in its header): an
    unreadable hand or a WARN on finger segments is fixed before showing (owner, 2026-12-02: "bàn tay nhìn dị dạng").
    Hands that hold something follow a real photo reference of that grip (`art/style-test/heroes/<id>/refs/`).
27. **Five sketch sheets per hero, judged twice (owner, 2026-12-02)**: the sketch step draws FIVE sheets of P/Q/E/R, each
    a different direction (moment, camera, composition), not five takes of one prompt. Every sheet is judged on two
    levels: (a) **each skill alone**: the action reads at 64 px, one focal point, 40-60%, anatomy and true geometry,
    literal to what the skill does; (b) **the set as a whole**, the four laid side by side next to the hero's art: one
    family (palette, value range, light, brushwork), four distinct silhouettes, the same prop designs, and plainly THIS
    hero. `python scripts/art/sketch_board.py <id> <sheet>...` lays the hero art and the five sheets on one board with
    a score grid. A sheet that wins (a) but fails (b) is not chosen; the owner picks the sheet, and may swap at most one
    skill in from another sheet only if (b) still holds.

## Conclusions from research
- League of Legends: readability comes from a clean silhouette and a distinct silhouette/palette per icon; Riot's newer
  icons read better because their silhouettes are simpler.
- Yu-Gi-Oh: the frame and card colour say what kind of card it is, so the art only tells one moment of the effect; in
  our game the card frame and the hero palette carry "whose and what kind".
- General icon design: high contrast, few fine details, test at small size, design the set not single icons.

Sources: [Uppsala case study of LoL ability icons](https://uu.diva-portal.org/smash/get/diva2:1769355/FULLTEXT01.pdf) ·
[Riot dev on clarity](https://www.sportskeeda.com/esports/riot-dev-talks-clarity-league-legends) ·
[LoL item icon update](https://happygamer.com/new-icons-arrived-on-the-public-beta-environment-of-league-of-legends-following-riots-announcement-of-the-visual-updates-89655/) ·
[Samuel Thompson, LoL ability icons](https://www.artstation.com/artwork/nQWZmX) ·
[Icon design rules](https://gamedeveloper.com/design/icon-design-rules-you-should-know) ·
[Reducing visual confusion](https://gamedeveloper.com/design/how-to-reduce-visual-confusion-in-your-game) ·
[How to make an iconic icon](https://mobilegamer.biz/how-to-make-an-iconic-icon/) ·
[Game icon design](https://madegooddesigns.com/?p=5494) ·
[Icon usability](https://www.toptal.com/designers/ui/icon-usability-and-design) ·
[GW2 skill icon](https://wiki.guildwars2.com:443/wiki/Skill_icon) ·
[Yugipedia card layout](https://yugipedia.com/wiki/Card_Layout) ·
[Spell Card basics](https://yugioh.fandom.com/wiki/Basics_of_Spell_Cards)

28. **Hình khối 3D dựng trong Blender trước khi vẽ** (thầy chốt cho mọi tướng, 02/12/2026). Tay, chân, cả dáng người (nhất là dáng chuyển động khó: lao, nhảy, xoay người, vung chém) và vũ khí
    (dao, kunai, kiếm, cung, khiên...) không bao giờ để Codex tự nghĩ ra từ ảnh chụp hay lời tả. Dựng phác trong Blender bằng
    script (người ma-nơ-canh có khớp đặt góc bằng số, vũ khí dựng theo số đo), đặt đúng góc máy của icon, chụp ra ảnh xám kèm bản tô
    màu từng ngón hoặc từng chi, rồi đưa ảnh đó cho Codex vẽ đè lên, giữ nguyên mọi đường viền và khớp. Chuyển động (đường bay, nhát
    chém) dựng thành quỹ đạo trong Blender rồi chụp làm khung. Sau khi vẽ: khoá lại vật bằng code (rule 20b) và kiểm bằng
    `hand_check.py`. Script dựng: `scripts/art/hand_pose.py` (sẽ mở rộng ra cả người và vũ khí).
    **Blender chỉ cho dáng** (thầy, 02/12/2026): khung Blender quyết định hình dáng, tư thế, góc xoay, cỡ và bố cục cho vừa khung
    icon. Mọi thứ còn lại do AI vẽ: chất liệu (thép kunai bóng thật, vải, da), nét riêng của bàn tay (tay nữ thon mảnh khác tay nam),
    ánh sáng, aura. Không dán màu hay chất liệu của ảnh Blender vào icon; khoá bằng code chỉ giữ đường viền và trục của vật.

29. **Aura kiểu icon LoL (kiểu B)** (thầy chốt, 02/12/2026, sau khi so A aura mỏng với B; mẫu `art/style-test/heroes/aura-pass/aura-A-vs-B.jpg`, nghiên cứu `art/vfx-refs/lol-icons/lol-icons-sheet.jpg`).
    Nền phủ cả khung bằng màu đậm của tướng và chiêu, tối dần về góc; một chùm sáng nổ PHÍA SAU vật như đèn ngược; vật có viền sáng
    mảnh, sắc ở mép; tương phản mạnh để đọc rõ ở 64 px. Vật giữ nguyên hình và màu; không chép nội dung icon LoL.
30. **Tránh vẽ cả người nếu không cần** (thầy, 02/12/2026: "tránh vẽ full nếu không cần thiết"; "đơn giản là chém, đâm, hoá quỷ, nửa người thôi"). Mặc định khung gần: bàn tay, cánh tay, nửa người từ eo trở lên, hoặc chỉ vật của chiêu. Chỉ vẽ cả người khi động tác cần chân (lao, nhảy, bước né, xoay cả thân). Mỗi icon một động tác rõ, không nhồi nhiều người.

31. **Mật độ nét chuẩn 10%** (thầy chốt 10%, vẽ bằng Images 2.6 như bộ gốc, một lượt cả bộ; trước đó thử 12% và 7%, 02/12/2026, "7% mà chất liệu như original"; cũ: (thầy chốt, 02/12/2026). Mật độ nét = lượng chi tiết trên diện tích (nét nhỏ, mặt cắt, vết nứt, vân, hạt
    li ti), đo bằng phần trăm điểm ảnh là đường viền ở cỡ 256 px: `python art/style-test/heroes/density-12/dens.py <icon>`. Mọi icon
    chiêu nhắm 9,5–10% (thầy chốt khoảng này, 02/12/2026), giữ chất liệu và cách vẽ của bộ icon gốc (nền tối, glow mềm). Dày quá thì gộp chi tiết vụn thành ít khối lớn; thưa quá thì thêm viền rõ, vài đường trong,
    tia mảnh, đốm nhỏ. Mẫu nhìn: Lirien Q.

32. **Aura: nhạt mà glow, nền tối** (thầy, 02/12/2026, thay kiểu B ở luật 29). Nền tối trung tính gần đen, không phủ màu đậm cả khung;
    vật phát sáng mềm, quầng glow nhạt toả ra vừa phải, màu tướng chỉ ở vật và quầng sáng. Mẫu: hàng "cũ" của Cinderclaw P, Q
    (`art/style-test/heroes/cinderclaw/sweep/old/`) và khiên tròn E cũ của Malus (`art/malus/final/e-blossom-ward.png`).
