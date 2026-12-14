# VFX concept: look (locked by the owner, 2026-12-02)

Owner, 2026-12-13: "sửa tiếp đoạn hút máu đi trò, 2 luồng phải tách biệt đến khi hội tụ vào ngực chứ đừng hòa thành 1 đốm sáng giữa đường, giữ atlas 8x8 rồi quay lại thầy xem
sao cais canh nhin mat chat stumufou nhi"

Keep separate paths and visible negative space between the two siphon cores.
Only the chest receives the shared highlight. Check the sfumato in the moving
wing at card size against the R icon, including the outer edge and the ribs.

Owner, 2026-12-13: "vậy sửa tiếp đi trò, cánh vẫn hơi giật với hút máu phải nổi bật hơn nữa, giữ atlas 8x8 rồi quay lại thầy xem"

Check the entire stroke in sequence, especially the change from extension to
downstroke and the final fold. Check the siphon over the river and on red armour.

Owner, 2026-12-13: "rồi vẽ lại vfx nội tại và R của sangrath đi, cánh phải có chuyển động chứ đừng phóng to thu nhỏ, giữ atlas 8x8 và quay lại tự review nhé
và hiệu ứng hút màu nhìn hơi đụt
và hiệu ứng mất máu cũng thế"

For Sangrath, the wing roots stay fixed. Shoulder, elbow, wing fingers and
membranes change pose with staggered timing. Uniform zoom cannot stand in for
a wing stroke. Visually separate the outward cost, the melee hit and the
inward siphon. Inspect the recorded motion and the blocked-hit case.

Owner, 2026-12-13: "và cữ giữ 8x8 đi, sao vfx con sangraph phèn thế? quay lại tự review đi"

Owner, 2026-12-13: "in ra mấy cái hình của sangrath và vfx xem có đáp ứng 8x8 và hiệu ứng phản ứng chuẩn đpẹ và thẩm mĩ vào nhé"

Owner, 2026-12-13: "vẽ visualize nếu trò hiểu 8x8 alats là gì"

Show actual PNGs with a separate grid overlay derived from JSON. Distinguish
the whole-cell reservation from its frame rectangle and any transparent padding.
Keep annotations out of the runtime texture. Label any example that is not packed.

Keep the full 8×8 pages. Judge the moving effect from a recording of the current
Creator build at actual play size, including HP payment, impact and conditional return.

## Fixed atlas pages and the player build (owner, 2026-12-13)

Owner: "với 1x1, 2x2, 1x4 vfx là gì hiểu k? 1 hình png có size 8x8"

Owner: "sao game cocos mà trò trả ra html nhỉ? phải build thì cocos chứ"

Owner: "update rules .claude đi"

One delivered spritesheet PNG is a fixed 8 columns × 8 rows. One cell is 256 × 256 px.
The page is always 2048 × 2048 px, including unused transparent cells. This supersedes
the old 'at most 2048' limit and any trimming of the packed page to occupied bounds.
The footprint is width × height of one piece or one frame on the grid. It does not
specify a frame count, the number of PNGs, or how many effects run together.
Black used as an additive paint key has zero opacity on the exported page, including
inside occupied cells. The assembled effect must leave the card visible through it.

| Footprint | Allocated pixels | Example |
| --- | --- | --- |
| 1×1 | 256 × 256 | Small local pulse |
| 2×2 | 512 × 512 | Shield around a hero |
| 1×4 | 256 × 1024 | Narrow vertical stream |
| 4×1 | 1024 × 256 | Horizontal sweep |
| 4×2 | 1024 × 512 | Spread wings |

Keep the natural aspect ratio. Do not stretch a square painting into a column.
Use whole-cell reservations with no overlap. Each JSON frame uses its actual pixel
rectangle inside its reservation. Reserve each frame separately, even for a strip.
Start another numbered page for overflow. Keep a page per skill and variant, with
its own PNG and JSON. The 8×8 layout is independent of the 8×8 crafting table.

Review the actual Cocos Creator build using the match or its VFX gallery. A browser
can serve Creator's web-desktop output. A hand-written HTML or Canvas reconstruction
is not an implementation or acceptance test of the Cocos game.

## One execution, one visible event (owner, 2026-12-13)

Owner: "ý là mỗi vfx chỉ execute 1 thứ hiểu k"

Owner: "với vẽ lại toàn bộ vfx nhé, với vì nội tại khi chém mất máu trước khi hồi nên phải có vfx trừ máu trc, đánh, sau đấy tới vfx hồi màu.
vfx duration từ 0.3-3s tùy mức độ nhé tránh kéo vfx dài quá."

Owner: "giọt máu phèn quá vẽ 3 bản vfx mới chốt theo độ đẹp nhé, và vfx nhớ size là 1x1,2x2,1x4,... như các tướng khác nhé, đọc kĩ vfx tướng khác và .claude"

Execute one game event per VFX. Finish its fade before the next event begins. Gather,
hit and fade describe the same event. A Sangrath HP cost, melee impact and actual
lifesteal are three separate executions. No healing event means no healing VFX.
No single frame combines payment, cut and return. Separate the shield forming from
the shield breaking. A skipped or negated action never pays or hits. Use 0.3–3 seconds
per execution, superseding the earlier 1–3 seconds. Avoid a floating drop for the cost.
Use real card widths and heights per piece at 256 px per grid unit. Compare the three
variants under the same camera. The rejected static five-column image is not a target.

> Diagram of this concept: `art/refs/vfx-concept/diagram.png`.
> VFX are painted in the SAME concept as the icons (`.claude/concepts/art/icon.md`): the objects a skill throws, grows or
> breaks look exactly like that skill's icon, alive on the board. Code adds the light and the motion. Split rules:
> `split.md`. Technical contract (API, shaders, timing budget, engine events): `docs/VFX.md` §3-5, §11, §12.

## LOCKED: every skill starts at the CENTRE of the caster's card (owner 2026-12-04, all heroes)
Owner: "phải xuất phát từ tâm chứ", "trung tâm mọi tướng nhé". This holds for every hero, every skill (basic, P, Q, E, R)
and every lane:
- The origin of every emission (projectile, beam, ribbon, flame, stream, tether, spirit, shield wave) is the caster
  card's centre (cx, cy). It never starts at a card corner, a card edge, or a point offset toward the target.
- The root is hidden by a painted flare or burst ON the card centre ("Cover every edge with an event").
- The first segment leaves the centre in the mockup's launch direction, unrotated: usually straight up from the ally row,
  straight down from the enemy row. Only the later part (arms, tip, curve) bends toward the real targets, within ±55°
  of that launch direction. Far targets get a painted long or curved variant, never a near-horizontal stretched rope.
- Self effects (shields, auras, P) are centred on the caster card. Hit pieces are centred on the target card plus the
  mockup offset, slid inside the board at the edges.
- Check: in each corner still, print the root's distance from the card centre (must be 6 px or less) and each arm's
  angle. A clip that fails this is not sent.
- **Exception, whole-board skills** (owner 2026-12-04, Clasp R: "mấy chiêu full màn cứ để ở giữa đê"): a skill that hits
  every enemy or the whole board (R ultimates, global auras) is centred on the BOARD centre (river midpoint), not on the
  caster card. Its emblem, rings, pillar or burst sit at the centre and the forks radiate from there. The caster card only
  gets a short flare as the trigger.

## One picture, two makers
- **Painted pieces (sprites)** carry the SHAPE and MATERIAL: the same soft stylized painterly handling as the icon
  (sfumato, soft planar rendering, luminous glow from within, soft lost-and-found edges, no outline, no grain).
- **Code** carries MOTION and timing only (owner 2026-12-04, "Painted only" below wins over older text). Glow, flash,
  fire, water and smoke are painted pieces too. Code moves, scales, rotates, fades and repeats them, lifts and slides
  cards, and draws light pieces additive.
- Together they read like the icon coming to life: icon object + glow + motion. Put a frame of the VFX next to the icon:
  same object, same colour, same softness, or it fails (owner rule: VFX matches the skill icon).

## On the board
- The board is bright; every effect has a white-hot core brighter than the board and a soft darker rim, never a lone
  neutral brown or grey (Riot lesson, `docs/VFX.md` §13).
- Colours come from the skill's own icon (not one flat hero colour): a two-colour skill (Krillmaw's blue + green water,
  Pyrra's orange cannon vs teal rattler) stays two-colour.
- Soft and gentle like the icons: no hard geometric circles, no thick outlines, no gore, creatures cute not creepy.

## Melee heroes hit up close (owner 2026-12-02)
- Fighters, tanks and assassins do NOT shoot projectiles from their card. Their basic attacks and close skills are melee:
  the hero's card STAYS STILL; the effect simply appears right at the target and strikes there: a slash arc, a claw
  rake, the shield slamming in, a weapon shockwave at close range (nothing travels from the hero's card).
- Ranged look (bullets, bolts, beams, lobbed bombs) is only for marksmen, mages and ranged skills that the kit says fly.
- **Decide PER SLOT** (owner 2026-12-04: "mấy tướng cận chiến đừng cố vẽ vfx bắn", then "Clasp đánh là gần mà chiêu thì
  xa, tùy tính chất bộ chiêu"): the basic attack follows the hero's attack range; each P/Q/E/R follows its own nature in
  the kit text. A ranged skill on a melee hero may fly; a close strike never flies, it is painted and played AT the target
  card centre while the caster card stays still or does its own lift/dash. Diagram: `art/vfx-posters/_work/melee-rule/melee-rule-v2.png`.

## Weapons: show the trail, not the weapon (owner 2026-12-03, Brannoch)
- A whole painted weapon sliding or rotating in reads like a paper cutout. Weapon hits are a SMEAR (a curved tapered
  ribbon along the blade's arc, in the weapon's material colours, ~0.1 s), the weapon itself flashing only at contact
  for 2-3 frames, and the HIT as the focus (crack, chips, jolt). Benchmark for feel: Malus v5 (objects that grow and
  bloom at the target, soft light).
- Aim: the thickest point of a smear passes through the CENTRE of the target card; the contact flash and crack sit at
  the centre. Timing: slow enough to read (smear ~0.2 s, contact flash ~0.15 s, a 0.05 s hit-stop at contact). The basic
  attack must still feel forceful (owner 2026-12-03).

## Size and weight references (owner 2026-12-03)
- Approved: **Krillmaw water spray** (krillmaw-v3, the water-shader jets) and **Malus Q roots** (malus-v5). Every hero's effects must be about that big
  on the board (the main shape covers most of the target card and spills a little past it), never a small spark on the card.
- Slightly slow, so a hit feels heavy: a readable wind-up, a short hit-stop at contact, then the burst.

## Three beats, one shot
- **Gather** (short, energy pulled to the caster) -> **HIT** (the biggest, brightest frame, on the target card: flash,
  card jolt, material bursting outward) -> **fade** (soft, slow, low contrast).
- A skill VFX plays ONCE and is gone; lasting states are icons on the card; crowd control uses the shared looks
  (`docs/VFX.md` §12). Every move: the moving card lifts and flies, the swapped card slides flat (§14).
- One main shape per skill, readable in half a second at card size; two skills of one hero never share the main shape.

## Origin and size (owner 2026-12-03, Ravessa review)
- **Origin:** every moving VFX object starts ON THE CASTER, or on the straight line from the caster to the target (close to
  the target for melee). Never start it in or next to ANOTHER unit's slot (a kunai flying out of Zephyra's slot into Noctua
  reads as Zephyra attacking). No effect in a zone that is not the caster's or the target's.
- **Size: a starting guide, NOT a cap** (owner 2026-12-04, Cinderclaw review: "R và P quá nhỏ ... size từng asset không
  nhất thiết phải đồng bộ"). Each asset gets the size that reads best and matches the approved board mockup
  (`imgfx/fx-*.png`); the mockup wins over the chart. Starting guide in card widths W (`art/vfx-posters/_size-chart.png`):
  basic object 0.3 W, hit 0.5 W; P around its card ~1 W; Q / E object 0.45 W, hit 0.8 W; R big, a hero object can
  reach well past 1 W and tower over a whole card (Cinderclaw's geyser rises from the river to the top row). Basic
  stays the smallest and R the biggest; everything else is free per asset.
- **Footprint per asset** (owner 2026-12-04): paint each piece at the grid footprint its skill needs: 1x1 (one card),
  2x2, 1x4, 5x2 (Cinderclaw R: a wide volcano across almost the whole river reaching all 5 enemies) and so on, in cells of
  the board. Never squeeze a wide area effect into a square or a tall column. List the footprint per piece in `assets.tsv`
  and pick the imagegen canvas to fit it (wide pieces 1536x1024 filling the width).
- **Natural, not monolithic** (owner 2026-12-04, Cinderclaw R): VFX reads as several SEPARATE pieces each moving on
  its own path (a slim geyser, rocks flying in arcs, splash crowns on each card), with dark board visible between them
  and every card face readable. Never one big opaque block smeared over a row (the 6 W wide volcano was rejected:
  "nguyên khối"). Big = more reach and more pieces, not one huge solid sprite.
- **Mockup = target, pieces = painted whole** (owner lock 2026-12-04, Cinderclaw R: "chốt R ntn", then "R sao cắt ghép
  v, vẽ lại đi"): when the owner approves a mockup as THE look, never slice the mockup into rectangles. Imagegen the
  mockup's effect alone on magenta (`fx-r-layer.png`) as the style reference, then PAINT each element whole and complete
  (mound, centre fountain, one arc, one splash, rock, embers) at its own footprint; code repeats, mirrors and places them
  so the hit frame looks like the mockup. If the pieces outgrow one sheet, use several pages (`r-1-spritesheet.png`, `r-2-spritesheet.png` ...).
  No glow frame on the caster card (owner: "bỏ cái khung lửa, cứ tung chiêu là được").
- **One spritesheet PER SKILL, true size** (owner 2026-12-04, trial on Cinderclaw + Ravessa, owner locks after review):
  pages are ALWAYS numbered (owner naming): `q-1-spritesheet.png`, `q-2-spritesheet.png` ... `q-5-spritesheet.png`; a
  skill with one page is still `q-1-spritesheet.png`. Every page is painted by imagegen (a kit), each
  exactly 2048 × 2048 px, an 8×8 grid of 256 px cells where **1 cell = 1 card width W**. Every piece is stored at its TRUE
  board size (its width in W from the approved mockup, `sheet-spec.tsv`), never shrunk to fit; code draws at
  scale = card width / 256 and only varies it about ±20% for life. Spec, paint and pack: `sheet-spec.tsv` →
  `scripts/art/vfx_paint.sh` → `scripts/art/vfx_pack.py` → `resources/vfx/<variant>/<skill>-<n>-spritesheet.png/.json`.
- **Natural painting mindset** (owner 2026-12-04, Cinderclaw R mockup: "đó là tư duy vẽ tự nhiên"): an effect is dense
  at its core and THINS OUT as it travels: thick stream → thinner branches → broken cracks → dots → it melts into the
  board (lava veins along the river, embers, haze), never a uniform band that stops at a hard edge. It touches the scene
  (cracks in the river, fire on each card) and stops below the UI line (HP bars, names stay readable). Paint a separate
  thin-detail layer (veins, wisps, specks) for this falloff; code reveals it from the centre outward.
- **Separate pieces, painted together as a KIT** (owner 2026-12-04, Cinderclaw R, final: "tách ra cột lửa, tách ra lúc nó
  phun trào", "không phải cắt", "ghép sao mà vẫn hợp, chứ không phải nhỏ to"): first paint the whole effect as ONE image
  (the look reference), then paint its elements SEPARATELY and WHOLE (mound, fire column stages, one stream, splash
  stages, ground haze + veins, rocks / embers) all on ONE canvas at ONE scale, in rows with empty space between them
  (`scripts/art/vfx_kit_split.py` splits only through the empty space and keeps that shared scale in `w`). Never cut
  through painted art, never paint parts in separate runs (sizes drift: crater wider than the column, rocks too big).
  Code assembles the pieces in time (mound rises, column erupts, streams fly, splashes land). To match the mockup,
  code may apply ONE global factor to all pieces of a skill (they stay in proportion); never resize one piece alone.
  Fixing a kit: repaint ONLY the pieces that are wrong (owner: "chỉ vẽ lại những hình đó thôi"). Paste one kept
  piece into the size guide (boxes measured from the mockup) as the scale anchor, so the new pieces match the kept ones.
  Joins between touching pieces (owner 2026-12-04, Cinderclaw R: "chỗ ghép núi và lửa vẫn thấy sạn cắt ghép"): paint
  the touching pieces in the SAME kit run at the same width (crater = column base), give the piece that grows out of
  another a soft flared base that fades to nothing (never a flat cut bottom), and cover the joint with an additive glow
  piece (crater glow) drawn on top. Rock and solid objects stay dark and contrasted (glow only in cracks), never orange
  all over (that reads cheap: "phèn"). Rock and material
  colours come from the skill icon, with crisp clean silhouettes (a soft purple lumpy mound was rejected as "đụt").
- **Joined pieces fit as one (owner 2026-12-04, Cinderclaw R: "nối hình với nhau thì bỏ vào fit là 1")**: pieces
  that touch on the board (volcano mound + its fountain, a bow + its arrow nock, a body + its trail) are PAINTED TOGETHER
  in ONE image, then cut apart along their natural join with a soft feathered seam (`scripts/art/vfx_join.py`). Every
  part keeps the same scale and an offset from the group's shared origin (json `group`, `offset` in W), so code placing
  the parts at scale 1 and their offsets rebuilds the painted image exactly (fit 1:1), then animates each part (the
  mound rises, the jet grows out of the crater). Never join two pieces painted separately: their rock sizes, brush size
  and widths never match and the seam shows.
- **Glow pieces are painted on BLACK** (2026-12-04, Ravessa review: soft glow keyed off magenta came out pastel with a lavender fringe): anything that is light (slash, swirl, smoke, bloom, flash, trail, spirit) uses key `light` in `sheet-spec.tsv`, is painted on pure black, cut with `vfx_cut.py light`, and drawn ADDITIVE (blend ONE, ONE; json `blend: add`). Solid objects (kunai, rock, shell) stay on magenta.
- **Standard 2D VFX kit** (owner 2026-12-04): three kinds of painted images, all in the skill's sheet:
  - **piece**: one whole object (kunai, fireball, volcano mound), moved, scaled, rotated and faded by code;
  - **particle**: a row of small bits (ember, droplet, chip, spark); code spawns many copies with random speed,
    spin, size, lifetime and fade (a particle system), so one painting gives 30 living bits;
  - **strip**: 4-6 STAGES of a morphing effect (splash, burst, bloom, smoke) painted in ONE image so they match;
    code crossfades stage to stage while scaling up. Never 12-16 hand frames (imagegen drifts, it flickers).
  Glow, flash and white-hot core use ADDITIVE blending of a painted piece; motion comes from easing curves (fast out,
  slow settle, overshoot at the hit), a 0.05 s hit-stop, a card jolt and faint afterimage copies.
- **Lasting state = icon on the card** (marks, stacks, statuses): the VFX plays once (gain burst into the card), then the
  status icon shows; nothing orbits a card for long.
- **Symmetry, case by case** (owner 2026-12-03, still being finalised): the board and cards are symmetric, so an
  aura or area effect that sits ON the lane (Noctua R wings, shields, blooms, rings around a card) usually reads best
  mirrored about the lane axis or the card centre, with a rise / bloom / pulse instead of a lopsided one-way swirl.
  Strikes, throws and travelling objects follow their own path and need not be symmetric. Decide per effect; when unsure,
  sketch both in the poster and let the owner pick.

## Judge the WHOLE, not the pieces (owner 2026-12-04: "ghép lại vfx trò phải đánh giá thẩm mĩ nữa, không phải từng khối đẹp là đẹp, bối cảnh, hình gốc, ghép lại")
- Every review (pieces, kit, clip) is judged ASSEMBLED ON THE BOARD next to the mockup, at the same framing: a piece that
  is pretty alone can still fail. Before handing pieces to code, compose them on `board.png` (offline composite at the
  skill's global factor) and compare with `fx-<skill>.png`; before sending a clip, put its hit frame beside the mockup.
- Check, in this order: 1 silhouette and composition (same big shapes, same flow, same focal point as the mockup);
  2 joins (no seams, no flat cuts, nothing pasted-on); 3 values (dark solids vs bright light, no flat orange/green wash,
  the board still readable around it); 4 scale and fit on the board (cards, HP bars, names readable, nothing off the
  board); 5 polish (soft edges, no key fringe, motion reads in sequence). Fix the worst before sending; name what's left.

## Compositing craft: how pieces join without seams (owner 2026-12-04: "núi nhô lên trước che lửa sau", "nghiên cứu ghép cho đẹp")
- **Hide joins by DEPTH, never by blending two soft edges.** Stack in depth order: back haze/smoke, then emitted
  matter (column, streams), then the SOLID foreground that emits it (mound, ground, weapon, hand), then additive light on
  top. The emitted piece's base reaches deep inside the solid in front, so the join is never on screen. The solid's top
  edge is OPAQUE (a jagged rim or lip), painted side-on to match the board's view, not a bowl seen from above.
  Sink the emitted piece until its brightest spot (the white-hot base) is also behind the rim (Cinderclaw R, owner
  2026-12-04: "dời lửa sâu tí": column +50 px). The light on the rim is PAINTED into the solid itself, as rim light and
  glowing cracks. NO additive glow patch over the solid: even at half strength it washes the rock into a flat bright
  haze (owner 2026-12-04: "vùng đó sáng sáng nhìn lỏ").
- **Covering cards is normal: follow the mockup.** VFX are over in a moment, so effects may cover the target cards
  fully (owner 2026-12-04: "che malus là bth mà?? sao lại ngại??? vfx xong là hết mà"). Draw over the cards exactly as
  the mockup does. Never fade, shrink or hide a piece behind cards just to keep a card readable. Nothing flies off the
  board frame, and the caster's side is not buried.
- **The hit lands ON the card** (owner 2026-12-04: "effect trên thẻ nhé"). Each impact (splash, burst, slash, flash) draws
  IN FRONT of its card, on the card face. It covers about the lower 40–50% for a burst, with bits spraying up across the card. The tip of
  whatever arrives (stream, projectile) shows on the card as well. Only its long body passes behind the cards.
- **Solid bases are soft and long, never cut** (owner 2026-12-04: "chân núi vẽ mềm với dài ra như bản gốc"). A ground
  solid (mound, rock, ice, roots) spreads low and far like the mockup, and its base dissolves softly into lava, glow,
  haze or debris. It never ends in a hard outline or a flat cut. Only its TOP rim, the edge that hides the emitted piece, is opaque.
- **Cover every edge with an event.** A stream's tip ends inside its splash, a beam's end inside a burst, a column's
  foot inside the crater glow and debris burst. An edge you can see is an edge with nothing covering it.
- **Additive is only for light.** Glow, embers, crater light, flashes: additive. Rock, smoke, shells and dark solids: normal
  blend (dark colours vanish in additive). Light goes OVER solids at the join, never under them.
- **Every lane, every corner** (owner 2026-12-04: "E mà đánh tướng ở góc sao? vfx phải đảm bảo chứ"). The mockup
  shows only one pair of lanes, but in a match the caster and target can be in any lane. In code:
  - Path pieces (tether, ribbon, beam, stream, trail) are rotated and scaled from the real caster card to the real target
    card. Their length factor stays within 0.6–1.6 of the mockup; outside that range, use a second painted variant
    (for example a long diagonal) rather than stretching.
  - **How a path covers any distance** (owner 2026-12-04 "áp cho mọi tướng", industry practice: Hearthstone, LoR, LoL),
    in this order of preference:
    1. **Head + trail** (default for projectiles: bolt, kunai, shard, orb, shell): the painted head keeps ONE size and flies
       the caster→target curve; distance only changes the flight time (0.18–0.35 s). Behind it, code drops fading copies of
       a painted trail piece along the path. The head is never stretched.
    2. **Cap + tiled body + cap** (beams, tethers, gusts, ribbons): a painted start cap (on the caster centre), an end cap
       (the hit), and a body piece painted SEAMLESS-TILEABLE along its length (both ends match). Code repeats the body to
       the needed length, never stretches it, and may scroll it along the path. Joins are invisible by construction.
    3. **Start + hit only** for fast strikes: a flare at the caster, a fast streak, the hit on the target.
    4. **One whole piece per column distance** (below) only for big signature shapes that cannot tile (e.g. Cinderclaw Q
       flame arms).
    Never chain pieces that were not painted to tile.
  - **One whole piece per column distance** (owner 2026-12-04, Cinderclaw Q: "vẽ vài cái tia lửa độ dài khác nhau...
    5,4,3,2,1, đấy là vị trí ô"). A path that reaches another column is painted as one whole piece for each distance (0..4
    columns), all in one kit at one scale, and flipped on X for the other side. Code picks it by |caster lane − target lane|
    and only places it (scale ±10% at most). Never build it from chained, sliced or stretched ribbons: the joins show.
  - Every emission starts at the CENTRE of the caster's card, in every lane (owner 2026-12-04: "chiêu bảo tung ở tâm
    tướng r mà"). The root never slides to a card corner or edge. Paths leave the centre in the mockup's launch direction
    (usually up toward the enemy row) and only then curve toward far targets. Don't rotate the whole piece sideways
    from the root.
  - Hit pieces sit on the real target centre plus the mockup offset. If their box would leave the board, mirror the
    offset (flip X) for that lane, or slide the piece inward until it fits. Never crop, never let it fly off the board.
  - At the mockup lanes the result is still 1:1 with the mockup.
  - Test matrix before delivery: record or still-check each skill at the mockup lanes, the left corner (lane 1) and the
    right corner (lane 5), plus the longest diagonal for skills that can target any lane. Fighters hit only the
    opposite lane, so for them the corners are lane 1↔1 and 5↔5.
- **Blockout first, then focal.** Before painting details, place the big shapes (silhouette, value, scale, timing) on
  the board and match the mockup. Then polish the focal piece. Don't polish a piece whose silhouette is wrong.
- **Three beats.** Anticipation (ground cracks glow, mound rises), climax (column, streams, splashes, all at once), then a
  short dissipation (fade, sink, embers). Dissipation stays brief.
- Sources: League of Legends VFX style guide (nexus.leagueoflegends.com); 80.lv "VFX staples: shape, color and motion";
  Game Developer "Creating 2D particle effects in Unity3D" (the beam-end burst hides the plane edge); VFX Apprentice "Animating Small 2D FX".

## Folder architecture (owner lock 2026-12-04: "chốt kiến trúc folder", folders named by the HERO NAME, never a code id)
```
art/<hero>/                         e.g. art/cinderclaw/ (hero name, lower case)
  final/                            icons, card (as before)
  vfx/
    mockup/   fx-basic.png … fx-r.png       approved board looks (the target)
    kit/      <skill>-<n>-kit.png/.json     imagegen kit page + how to split it
    pieces/   <piece>.png                   pieces split from the kits (one shared scale)
    spec.tsv                                piece table: name, skill, kind, frames, w (card widths), kit
    clips/    <skill>.mp4, <skill>-hit.png, compare.jpg
    sealed/   the owner-locked set: final clips, hit stills, a copy of the spritesheets (owner 2026-12-04: "tướng nào chốt thì sealed")
    _work/    logs, drafts, rejected versions
cocos/assets/resources/vfx/<hero>/  <skill>-<n>-spritesheet.png/.json   (always numbered, one page = q-1)
cocos/assets/scripts/vfx/variants/<hero>.ts
```
One kit page = one spritesheet page: `r-1-kit.png` → `r-1-spritesheet.png`. Flow: mockup → kit (imagegen) → pieces
(split only through empty space) → spritesheet → code → clips.

## Painted only, code only moves (owner 2026-12-04, LOCKED)
- Every visual in a VFX is a PAINTED image (Codex imagegen, cut to RGBA): fire, water, lava, wind, light bursts, shells,
  weapon segments, impact flashes, sparks. No procedural/shader-drawn fire or water, no code-drawn shapes.
- Code only MOVES and FADES the painted images: position along a trajectory (straight, arc, spiral), scale, rotation,
  alpha fade-in/out, and REPEATED copies of the same image fading out behind it (afterimage trail that reads as motion).
- The per-skill mockup painted on the real board (e.g. `art/style-test/heroes/cinderclaw/vfx/imgfx/fx-*.png`) is the
  look target; its objects are painted as separate assets, then animated with the moves above.


## Passives play once, no strobing (owner 2026-12-04, Lirien P: "nhấp hơi phèn")
- Several passive procs in one action = the passive VFX plays ONCE, one clean beat. No blinking, strobing or repeated
  pulses. The stack count lives on the card icon, never as repeated flashes or orbiting pieces.

## Card-zone skills show on the real hands and graves (owner 2026-12-04, Noctua: "phải có vfx lên bàn tay")
- A skill that draws, steals, discards, returns or reveals cards plays its VFX ON the real hand fan and grave piles
  (the cards lift, flip, fly between hand, grave and board), not only on the board cards.

## Corners: use the real board rect (bug found 2026-12-04, Aurelle)
- The board is NOT centred at x = 0. Any "slide inside the board" or corner clamp uses the real board rect; a helper that
  assumes x = 0 slides left corners and not right ones.
- Long far-diagonal beams: cap the thickness and stretch only along the beam axis, never one uniform scale.

## Delivery stills (owner OK 2026-12-04: "chụp hình thế đúng r đó")
- With every clip: the hit-vs-mockup still AND a corners contact sheet `<slot>-corners-contact.jpg` (the hit frame in the
  left, middle and right lanes side by side), plus the geometry proof sheet when the slot has a solid (`tools/blender.md`).

## Reflected and copied skills: replay the same VFX, hue-shifted (owner 2026-12-04)
Owner: "phản lại đúng vfx chiêu đó mà ngả tím", then "mấy con phản đòn/copy chiêu thì vẽ lại có đó, có thể đổi màu ...
đổi màu kiểu chỉnh hsl ấy". A skill that reflects, copies, steals or recycles another skill (Lirien E, Mirri, Clasp,
Cinderclaw...) replays THAT skill's existing VFX, unchanged in shape and motion, only recoloured by an HSL adjustment (hue
shift toward the user's colour, saturation/lightness kept close), never a multiply tint and never a new painting.

## Shield skills: two separate VFX moments (owner 2026-12-04)
Owner: "những chiêu có khiên chỉ là vfx xong rồi là xong nhé, không thay đổi output đạn đến", then the example: "tướng có
khiên, vỡ gây dame: hiện vfx để tạo khiên trắng; vfx đạn tới bth, vỡ khiên -> vfx vỡ khiên".
1. CAST (engine event `shielded`): one VFX that forms the shield on the target, plays once, done. The shield amount then
   lives on the card UI (white shield on the hp bar), never as a lingering or pulsing VFX.
2. LATER, when an enemy hits: the attacker's own VFX flies normally to the target it aimed at (a shield never reroutes it).
   Only when the shield BREAKS (a `damageDealt` with `shieldAbsorbed > 0` that empties the shield) a separate shield-break
   VFX plays on that card, and if the kit says the break deals damage or passes the shield on, that effect's own VFX follows.
   The break VFX belongs to the hero who GAVE the shield ("vfx vỡ khiên tùy tướng"): Borvik's ice shield shatters into ice
   shards, Zephyra's wind shield bursts into wind and feathers, Solenne's sun shield cracks into dawn light, and so on. Each
   shield hero paints its own create and break pieces in its own material; the hp-bar segment colour matches that shield. A hit that only dents the shield gets no extra shield VFX.
Only skills whose kit text moves the hit (dodge/swap, reflect, redirect) may bend or reroute it.

## VFX play in order, as simple transitions (owner 2026-12-04)
Owner: "vfx diễn ra theo thứ tự, vfx chỉ đơn giản là transits chứ không sync với nhau". Each engine event gets its own
short VFX, and they play ONE AFTER ANOTHER in event order (cast, then the shot arriving, then the shield break, then the
break damage...). A VFX never waits for, times itself against or blends into another hero's VFX; no cross-VFX syncing.


## Lasting states are card UI, not VFX (owner 2026-12-04)
Owner: "khiên thì khiên trắng, khiên vàng, khiên xanh... hiệu ứng lạ thì có icon và số trên đầu, nếu còn ô đất thì icon vẽ
dưới... choáng, câm lặng thì có hình trạng thái chung áp dụng lên tướng". After a skill's one-shot VFX, what lasts is UI:
- Shields: a coloured segment on the hp bar (white, gold, blue... per shield kind).
- Hero-specific marks and stacks: a small icon + number ABOVE the card.
- Marks placed on a slot (the ground, e.g. Sylvaren's snare/name marks): the icon drawn BELOW the card, on the slot.
- Crowd control (stun, silence, root, charm...): the one shared status look for every hero (`cc-looks.ts`,
  `resources/status/`), never a per-hero lingering VFX.
Tiffany E (owner same day): a whole-board E starts at the board centre too ("phát từ giữa bàn").

## Every lasting state: no block VFX, no stacked VFX (owner 2026-12-05)
Owner: "rules vfx là không có đỡ đòn mà, nếu đã chain train thì vfx cục đá xuất hiện rồi ở trên tướng có icon cục đá chiêu
tới thì resolve, và nếu đổi state thì có vfx đã vỡ ... chứ ko có vfx chồng". The shield rule above holds for EVERY lasting
state (shield, guard rock, barrier, dodge, reflect, taunt wall...), in four separate steps that play one after another:
1. CAST: when the chain resolves the skill, its forming VFX plays once on the card (the rock rises, glows, settles) and ends.
2. LASTING: no VFX at all. Only the state's icon (+ number if it has one) ABOVE the card, per the section above.
3. ENEMY HIT: the attacker's own VFX resolves exactly as it would on any card. NO block VFX, no spark of the state
   catching the blow, no state piece shown again; only the damage number changes.
4. STATE CHANGE (break, expiry, consumed): one end VFX by reason (see below) plays once; the icon goes.
A clip that puts the state piece, the enemy's blow and a block spark in one scene is wrong (Orrund E v4, 2026-12-05).
Diagram: `art/vfx-posters/_state-mechanism.png`.

### Every state change has a VFX; a dent does not (owner 2026-12-05, final)
Owner, in order: "vfx vỡ tùy loại nhé ... effect thì nằm trong tướng nhé"; "nên vfx chỉ khi có critical changes on state";
then the lock: "đá vỡ là có vì sao? vì thay đổi trạng thái icon ... hoặc chốt vfx là khi khiên vỡ có vfx đi".
A critical change = the state appears or disappears (a number change on an icon is NOT one, see below). Each one plays ONE short VFX of the hero who
made the state, in its material, after the hit that caused it; "tùy loại" = the look follows the reason:
- BROKEN by damage (guard rock, any shield incl. the hp-bar shields): strong break, rock cracks and throws shards, ice
  shatters, light cracks. The icon or bar segment goes with it.
- EXPIRED by turns / USED UP: light fade (rock sinks, shield dims), no shards.
- The kit gives the ending an action ("vỡ thì kích A, B, C"): the break and the action as one effect.
- Dodge / reflect: the dodge move or reflected blow is that VFX. Dispelled / stolen: the dispeller's VFX leads, the state
  fades lightly. Detonated mark: the marker's detonation. CC (stun, silence...): shared status look on and off.
- NO VFX: a hit that only dents a state (number lower, bar shorter), the state just lasting, the holder dying (death
  effect only), a refresh that changes nothing.
- Icons never get VFX (owner same evening, replacing the stack-VFX draft: "ở icon không có vfx, tăng hay giảm đổi số hoặc
  mất thôi"): stacks going up or down only change the number on the icon; an icon that ends just disappears. The cause's
  own skill VFX (if it has one) is the only effect.
Code and pieces for every state VFX live in the file of the HERO who made the state (e.g. `vfx/variants/orrund.ts`).
Shared code (`screens/match-fx.ts`) only reports the event and its reason (`<status>_break`, `_expire`, `_consume`,
`_dispel`); a hero registers a key only for an ending its kit gives an action; an unregistered key plays nothing.
Table: `art/vfx-posters/_state-cases.png`. Principle diagram (VFX = the signal that a state CHANGED): `art/vfx-posters/_state-change-signal.png`.

## Targets follow the unit, not the slot (owner 2026-12-04)
Owner: "chiêu target A mà A đổi chỗ thì skill chain dưới thì vẫn giữ target ... kể cả target tướng trước mặt". A skill
keeps its chosen target UNIT even when that unit moved earlier in the chain (swap, dodge, pull), including skills that
target "the hero in front". The VFX reads the target's position when it PLAYS (after the move has played, in order), never
a slot cached at cast time. Every targeted skill takes one of these shapes, all ending on the target's current slot:
(1) acts ON that slot, (2) goes from the caster's card centre to that slot, (3) goes from the board centre to that slot.
Engine (owner 2026-12-05, "Khoá theo tướng"): the engine itself now locks single-unit targets at cast, so VFX and damage
agree; only kits that explicitly redirect (Sylvaren E) move the hit.

## Charm / lasting marks never loop (owner 2026-12-05)
"R rinki không có tym tym duy trì hiểu k đã có vfx r?": a skill that applies a lasting mark (Rinka R Say Mê, any never-expiring
or long debuff) plays its VFX ONCE (ribbon from the caster centre, lotus on the prey) and is gone. The mark afterwards is a small
STATIC icon above the card; no hearts or particles loop over the card. `cc-looks.ts` "charm" is a static icon, not a heart loop.

## Props carry the hero's energy (owner 2026-12-05)
"bản thân cái xẻng phải có vfx hồn hồn xung quanh nhìn xẻng thô chán" (Mordrek basic): a Blender prop (shovel, blade, axe,
needle, clamp...) is never shown bare. Wrap it in the hero's own energy that moves with it (ghost-fire, frost, light, leaves,
lightning...), trailing on the swing and bursting on contact. The prop stays the readable core; the aura makes it magic.

## Past the board edge is fine (owner 2026-12-05, overrides "nothing off the board")
"ý là ngoài hay sát mép bàn cũng được không sao": an effect may touch or go past the board frame (a pillar falling from
above, an axe entering from the top, a tall R). Older lines saying "nothing flies off the board" / "inside the board" no
longer block a clip. Corner clamps still keep HIT pieces centred on their real target card.

## Continuous paths are built from interlocking modules (owner 2026-12-05, Brannoch E: "nhìn sợi xích hơi đứt", "k riêng chất xích mà chiều chất khác nữa")
Applies to EVERY path made of a repeated material, not only chains: chain, rope, vine, root, thorn stem, bead string,
feather or petal stream, scale ribbon, ice or crystal trail, bone spine, water or fire stream, light beam, card stream.
A path must never read as broken: no visible gap, no seam line, no single piece reading as a loose ring or block.
- **Modules, not one stretched strip.** Paint the repeating unit as 2+ variants in ONE kit run (chain: link face-on +
  link edge-on; vine: leaf-left + leaf-right + stem node; beads: big + small; scales: two overlap angles). Code places
  them along the real path at a fixed PITCH smaller than the module (about 0.6 of its length), so each module overlaps or
  interlocks into the previous one. Alternate the variants, never one module repeated alone.
- **Depth order sells the join.** The piece that passes THROUGH or IN FRONT of its neighbour draws on top (edge-on link over
  face-on link, front leaves over the stem, the near bead over the far one).
- **Continuous underlay.** Under the modules run one thin continuous piece of the same material's light (ember glow,
  sap glow, frost mist, water core, beam core) along the whole path, additive for light. No background ever shows through.
- **Length = count, never scale.** A longer path gets more modules; a module is never stretched (only ±10% size jitter
  for life). Curved paths rotate each module to the path tangent.
- **Grow and retract from the root.** Modules spawn from the caster's centre outward behind the travelling tip, and
  despawn back into the root. A gap never opens mid-path. The root flare covers the last module; the tip piece overlaps
  the first.
- **Tips land on the CENTRE of the target card** (owner 2026-12-05: "móc phải lưỡi giáo ở center và nhỏ lại"). A spear,
  hook, fang, arrow or bolt head is small (about 0.35-0.4 W long), sits on the path axis, and its point lands on the
  target card centre, with the latch or impact burst there too. Never a head bigger than the card it strikes.
- Check before sending: a still at mid-flight and at the latch frame, zoomed 2x on the path: any gap, seam or loose
  module fails the clip.

## Impact framework: size, weight and timing by IMPACT KIND (owner lock 2026-12-05: "chốt 1 size thôi ... R brannoch thầy thấy ổn", "tùy vào vũ khí, hình dạng, impact chiêu")
This replaces every older per-slot size line ("size is a guide", "R big, well past 1 W", per-slot caps). The HIT on the
target card (bright core + its debris) is sized by WHAT strikes and HOW, never by the slot. Measured on the hit frame around
the TARGET card centre, in card widths W. Reference: Brannoch R (Last Fell, art/brannoch/vfx/clips/v2/r.mp4) is the approved
HEAVY hit. Chart: art/vfx-posters/_size-chart-impact.png.

| Kind | What strikes | Hit size | Object piece | Hit-stop | Hit life |
|---|---|---|---|---|---|
| Pierce | sword, spear, dagger, arrow, kunai, needle | 0.7 W sharp flash on the centre | TIP only, ~0.6 W | 2-3 frames | 0.3 s |
| Slash | curved blade, claw, whip | 0.9 W, one smear across the card | smear <= 1 W | 3 frames | 0.35 s |
| Magic burst | fire, light, water, poison orb | 1.0 W round bloom | head 0.3-0.45 W | 3-4 frames | 0.45 s |
| Heavy | axe, hammer, fist, falling rock | 1.2 W core, debris to 1.8 W | head flashes only at contact | 5-6 frames | 0.6 s |
| On self | shield, aura, heal | 1.1 W hugging the own card | - | none | 0.5 s |
| Row / board | wide R or P | each card: its material's kind; centre emblem <= 1.6 W | - | per kind | 0.9 s |
Frames are at 60 fps (1 frame = 16.7 ms); hit-stop freezes the striking piece and jolts the target.

**Basic vs Q/E vs R** (Riot: a basic must never look like an ultimate; ultimates stay bound to their gameplay space):
the slot changes intensity, piece count, brightness and shake, plus at most +15% size for R over its kind. Nothing else.

**Force sets the kind, and the VFX scales with the force** (owner 2026-12-05, on Orrund's basic: "nắm đấm to quá, nãy chốt
rules theo size mà??? tùy độ lực mà vfx đồng bộ theo hiệu ứng"): the kind is picked by the weapon AND how hard the kit hits.
- A basic attack is never HEAVY, whatever the weapon: a fist, hammer or axe basic is a blunt strike sized like Slash, with
  a 0.9 W hit, a 3-frame hit-stop and a 0.35 s life. The striking head (fist, hammer head) itself stays <= 0.5 W.
- HEAVY (1.2 W) is only for skills whose kit hit is big (high damage, knock, stun, a falling mass).
- Size, hit-stop, shake and debris all move together with the force: a small hit never gets a big shake or a long freeze.
- Three force tiers (chart `art/vfx-posters/_force-scale.png`): LIGHT (basic, minor hit) 0.9 W, 3 frames, 0.35 s, 2 px shake,
  ~4 debris, core 50%; MEDIUM (Q/E normal damage) 1.0 W, 4 frames, 0.45 s, 4 px, ~8, 75%; HEAVY (big hit, knock, stun, R)
  1.2 W, 6 frames, 0.6 s, 8 px, ~14, 100%. The weapon decides the SHAPE; the force decides the SIZE and WEIGHT.

**Read the skill text first; the VFX must reflect it** (owner 2026-12-05: "đọc kĩ skill trong từng chiêu mà vẽ vfx nhé, nó
phản ánh dc"). Before drawing or coding any slot, read that slot's row in `docs/heroes/<hero>.md` and its engine content
file, and write in the slot's spec line: who it hits, how many, melee or flying (what the text says), the force tier (from
its damage and effects), and every state it applies or ends. The VFX shows exactly that: no travel the text doesn't
describe, no extra targets, no force the numbers don't have, and each applied state follows the state rules above.

**Rules every hit follows** (sources: Riot VFX style guide; VFX Apprentice "10 League of Legends VFX design tips"; League
"Clarity in League"; 80.lv trail/impact breakdowns; Capcom SFV hit-stop column):
- **Weapons show the tip, never the whole weapon** (owner again 2026-12-05: "rules là không vẽ nguyên vũ khí r mà??? sao cứ cãi nhỉ": no full axe, no full sword, not even to match a mockup; icons are the opposite: "Chiêu thì đủ kiếm tay cầm vfx thì partial", see concepts/art/icon.md): only the last third of the blade or head enters, leading its smear,
  and strikes the target card CENTRE. Hilt, shaft and hand stay off screen.
- **Primary vs secondary**: one primary shape (high value, clean silhouette, opaque) plus small, soft, low-opacity
  secondaries. At most 4 layers per hit: core, main shape, debris/particles, glow.
- **Values**: bright core small and in the centre, darker rim; no large pure-white or pure-black area; the leading edge of
  a moving piece is its brightest part.
- **Timing**: short anticipation, the PEAK within the first 25% of the hit's life, then a quick fade. Long dissipation hides
  the card: keep to the "Hit life" column.
- ~~Neighbours stay readable~~ (overridden 2026-12-05: a VFX may cover cards, see the last sections).
- **Readability beats theme** when they conflict.
- Travel parts (chains, beams, streams) may be any length; only the HIT is sized here. Light may spill a little past the
  size, solid painted pieces may not.
- **Check**: on every hit still draw the 1 W box on the target and print the kind, measured size, hit-stop and life. A clip
  off its kind's size by more than 15% is not sent.

## Every VFX moment of a skill, and no nested VFX (owner 2026-12-05)
Owner: "khi ra chiêu, khi apply hiệu ứng, khi bị đánh, khi hiệu ứng drain/mất,..." and "và không có vfx lồng nhau".
Table: `art/vfx-posters/_vfx-moments.png`. VFX only where there is an ACTION or a state CHANGE:
| Moment | VFX | Where | Whose |
|---|---|---|---|
| 1 Cast (chain resolves) | yes, short wind-up | caster's card | caster |
| 2 Travel | yes, continuous from the root | caster to target | caster |
| 3 Impact | yes, size + hit-stop by impact kind | target card | caster |
| 4 Effect applied (shield, rock, poison...) | yes, once | receiving card | effect's maker |
| 5 Effect lasting | no, icon + number | icon | none |
| 6 Hit while the effect lasts | the attacker's VFX only | hit card | attacker |
| 7 Effect tick (poison, drain per turn) | yes, small flicker + hp number; a drain sends a small stream to the drainer | ticked card | effect's maker |
| 8 Stacks up/down | the CAUSE's VFX (skill, passive, standby trigger) plays first, then the number changes; the icon itself gets no VFX | cause, then icon | cause |
| 9 Effect depleted / broken / expired / dispelled | yes, once by reason (break strong, expire light, trigger merged) | carrying card | effect's maker |
| 10 Death / revive | yes, shared match look | that card | shared |
NO NESTED VFX: one VFX per moment; the next starts only after the previous one has ended; no VFX carries another
inside it (no shield spark inside an enemy's hit, no apply effect inside the impact, no tick inside a cast).

### VFX first, state changes after (owner 2026-12-05)
Owner: "cộng dồn đổi số ... bth không có đổi số trừ khi tung skills, nội tại đến standby kích hoạt. mà lúc đó phải có vfx
trc -> mới đổi số", "VFX first, state changes after". Nothing on a card changes by itself: every change of a number, an
icon, an hp or shield bar has a cause (skill, passive, standby trigger, hit, tick, expiry), and the cause's VFX plays FIRST.
Only when it lands does the UI change: the number ticks, the icon appears or goes, the bar moves. Never update the UI
before or during the VFX that explains it.

## Auras: VFX every Standby, an icon on everyone who receives (owner 2026-12-05)
Owner: "vfx mỗi standby và nguyên tắc ai nhận gì sẽ có icon, và cả đội sẽ có icon". A lasting aura or passive that is
(re)applied each Standby (Orrund's Mountain Core...) plays ONE short pulse at that side's Standby: the source lights up, then
the effect settles on every receiver; only after it do the numbers update ("VFX first"). Every unit that receives
anything from a state carries that state's icon (+ number): a whole-team aura puts its icon on every ally, the source too.
No VFX between Standbys except the state changes above.

## Non-damage team scenes follow the mockup, not the hit caps (decided 2026-12-05, owner asked "R orrund nhìn đã sát bản mockup chưa?")
The impact framework sizes HITS on a target card. A skill that deals no damage and sets a whole-team state (Orrund R Núi
Lở) is a SCENE: it follows its approved mockup in size and composition (the mountain may span the river, the rock field may
run across the whole row) as long as it stays BEHIND the cards: every card face, name and HP bar readable, nothing over a
face. Light, shake and hit-stop stay at its force tier (no damage = no hit-stop, no shake).
Owner on R v6: "r gốc đẹp và lực sao R chốt phèn thế??". Lesson: a size or cleanliness rule never makes a slot weaker
or plainer than its approved mockup. Before any slot is proposed as "chốt", put its peak frame SIDE BY SIDE with the
mockup panel; if the mockup reads bigger, richer or more powerful, the slot is not ready, whatever the rules measured.

## Status icon = the skill's own icon by default (owner 2026-12-05)
Owner: "icon mặc định là icon chiêu nhé, còn trường hợp hiệu ứng khác, hiệu lực khác thì vẽ icon khác". The icon a state
shows on a card is, by default, the icon of the skill that made it (P/Q/E/R art from `resources/art/heroes/<hero>/`), with
its number. When one skill makes a second, DIFFERENT effect (Orrund Q: Orrund gains armour = Q icon; the 3 enemies pulled
onto him = a NEW icon), the main effect keeps the skill icon and the other effect gets its own icon (made by `skill-gen`).
Shared crowd control (stun, silence, root) always uses the shared icon in `resources/status/`. Diagram:
`art/vfx-posters/_status-icons.png`.

## Shared effect group: one icon + one VFX for every hero (owner 2026-12-05: "chốt nhóm hiệu ứng chung vfx: choáng, câm lặng, cấm đánh, khóa chân, vết thương sâu, ...")
Table and icons: `art/vfx-posters/_shared-effects.png`. These effects never get per-hero art; the hero's skill VFX lands
first, then the shared apply VFX (~0.4 s, once), then the shared icon + turns; at the end a light shared fade, icon goes.
| Effect | Mechanic | Apply VFX | Icon |
|---|---|---|---|
| Choáng (stun) | cancels pending skill AND basic links; no actions | gold stars circle the head, small card wobble | status/stun |
| Câm Lặng (silence) | cancels pending skill links; no skills | a speech bubble with "..." pops over the head (owner: "câm lặng là có cái chat ba chấm") | NEW: speech bubble with three dots |
| Cấm Đánh (disarm) | cancels pending basic links; no basic attacks (today's "Xích Chân") | a ghost weapon snaps in two | NEW |
| Khóa Chân (root) | cannot move: no swap, dash or dodge (needs an engine flag) | stone shackles lock the card's feet | status/root |
| Khiêu Khích (taunt) | basic attacks must target the taunter (Orrund Q uses this) | red tether pulls toward the taunter | NEW |
| Mù (blind) | basic hits miss (the attack still happens) | mist over the eyes | status/blind (merge into Cấm Đánh: open) |
| Vết Thương Sâu (grievous) | healing taken -50% | red crack across the HP bar | NEW |
No "Rã Giáp" effect and no generic stat icons (owner: "không có rã giáp trò ơi, bị giảm thì có icon", then "nhóm tăng
giảm chỉ số không cần icon gì, có icon là đủ r"): a stat raised or lowered by a skill shows THAT skill's icon only.

### Icon first, a number only when it is really needed (owner 2026-12-05)
Owner: "hiện icon của krillmaw thôi, số chỉ khi thực sự cần như stacks ... vì chỉ có 1 số nên render thật thông minh ...
-20 không dc, chỉ có số 20, 40, user phải tự hiểu, k có số âm. tốt hơn là icon không". A status icon shows NO number by
default (Orrund's P on allies: just the P icon, no +20/+40). It shows ONE small unsigned number only when the count is the
point: stacks, charges, uses left. Never a sign (+/-), never two numbers. Amounts live in the tooltip, not on the card.
The test is DYNAMIC vs STATIC (owner: "khi nào cần thì ghi kiểu dynamic: cộng dồn, stacks, ... chiêu như các chiêu của
sylvaren có số ám chỉ dame ... còn static chiêu ghi rõ hover vô là biết r"):
- DYNAMIC: the number changes during the match and the player must track it: stacks, accumulated counters, a stored
  pool, Sylvaren's slot marks whose number is the damage waiting to fall. Show it.
- STATIC: the amount is fixed by the skill text (Orrund's armour, a flat shield size, a fixed slow). Icon only; hovering
  the icon shows the skill text with the amount.
Mê Hoặc is NOT shared (owner: "hiệu ứng chung làm gì có mê hoặc"): only Rinka makes it, so it is her skill icon.
An effect is shared only when several heroes, spells or items apply it (Khiêu Khích: the Taunt spell, items, Orrund Q). A skill's OWN effect (shield, rock, mark...) uses the skill icon (section above); an effect that belongs to this group
always uses the shared icon, even when one hero's skill applies it.

## A VFX may cover cards (owner 2026-12-05: "vfx che thẻ k vấn đề gì hiểu k???")
While a VFX plays it may cover card faces, names and HP bars, its own target's and its neighbours'. It is short, and the
UI change comes after it anyway ("VFX first"). This overrides "neighbours stay readable (<= 15% of a face)" and "stays
BEHIND the cards" above. Only the settled state (icons,
numbers) must be readable once the VFX has ended. The bar is "đủ wow" (owner: "miễn hiệu ứng đủ wow"): a slot that reads
safe but flat fails, even when every size rule passes.

## VFX draws OVER the cards; the mockup is a reference (owner 2026-12-05: "vfx k nằm sau tướng mà mockup chỉ tham khảo thôi")
Every VFX layer plays IN FRONT of the hero cards, never behind them (no rock field or glow tucked behind a portrait).
The mockup is a reference for spirit, material, colour and wow, not a layout to copy layer by layer; match its impact,
then make the in-game version work on the real board.

## Grounded objects sit at the feet (owner 2026-12-05)
"E của orrnud phải che dưới chân ravessa chứ sao che trên đầu như đội nón". A thing that rises from the ground (stone
wall, rock shield, roots, ice) is anchored at the BOTTOM of the protected card, in front of it, covering the feet and
lower body and rising upward. Never on top of the portrait like a hat. Check where the object is anchored in the peak
still before recording.

## A skill clip shows only that skill (owner 2026-12-05)
"tại sao lại có nội tại trước vfx các chiêu của orrund vậy?". A basic/Q/E/R clip opens on a board already in play:
passive states pre-applied with their icons, no passive pulse before the cast. The passive's own VFX appears only in the
P clips (its real triggers: enter, Standby, end). The real match still plays the passive on its triggers.

## Lessons from the 3-hero round (owner 2026-12-05: "rút kinh nghiệm fixback để hoàn thiện tiếp 3 tướng")
Every owner correction from this round, applied before a hero is sent for review:
- Force tiers shrink only the bright hit core, hitstop and shake. The main painted shape (crescent, axe, sword,
  shield, boulders) keeps its mockup size and position at the peak. Brannoch v6: tiers had shrunk shapes to 0.4–0.66.
- Painted objects must READ on any card colour: silver/white-gold blades on red cards, never pink-red additive.
- Whole-board skills hit EACH target with its own light (Solenne R: 5 beams onto 5 enemies, not one centre column).
- A thrown or slammed object shows its form in motion: the shield seen from above, plunging in, not a flat disc pasted on.
- Ground objects sit at the feet. Skill clips have no passive pulse first. Nothing travels from the caster's card
  unless the text says so.
- Self-check before reporting ready: side-by-side peak vs mockup for every slot; if any slot reads plainer, iterate.
- (owner same evening, Solenne v12) "sao E lệch mịa concept": the peak frame follows the mockup's composition
  (the sword upright, big, tip in the card centre, star burst at the tip), not a thin tilted blade at the card edge.
- "R sao không vẽ lại vfx mà ngồi tô sáng rồi nổ thế? ko lười": a new or changed skill gets NEW painted pieces
  (imagegen sprites of the actual shape, e.g. a flame lotus bursting, a dawn beam with form) animated in frames.
  Code glow, tint and a generic burst on top of old pieces is lazy and rejected.
- (owner same evening) "làm 3 lưỡi kiếm cùng màu chứ vẽ cái kiếm vàng gì đó? chốt luật vfx cho chuẩn hiểu k dc lười":
  COLOUR LAW: every painted object takes its colours from the approved mockup of that skill (fx-e sword = silver-white
  blade, the gold only where the mockup has it), never an invented palette. Repeated hits of one skill (E's 3 stabs,
  R's 2 waves on 5 cards) use the SAME piece in the SAME colours; only position, tilt and scale vary. Before recording,
  sample the mockup's object colour and compare it with the piece; a mismatch is a fail, not a note.
- (owner same evening) "3 lưỡi kiếm thôi làm 3 thanh kiếm chi? sao cứ nhầm nhầm thế nhỉ?": take the owner's words
  literally. "lưỡi kiếm" = blades of light only (no hilt, no guard); "thanh kiếm" = a whole sword. Solenne E = THREE
  BLADES converging on the target. When a skill's picture changes, repaint the mockup first (imagegen), then build to it.
- (owner same evening) Solenne E: "3 mũi kiếm đâm tuần tự": three blade TIPS stab one after another (left, centre,
  right), each with its own star burst and hitstop; never three whole swords, never all standing at once.
- Icons: "vẫn giữ art cũ, chỉ bỏ cái xích cho e": to fix one wrong object, repaint the SAME picture fresh with
  imagegen (same hand, sword, angle, colours), changing only that object. Never replace the whole concept.
- (owner same evening, Brannoch P) "P sao trắng phải theo màu chứ": "brighter" never means "whiter". A core or stroke
  is brightened in the mockup's own hue (sampled), never pushed toward white unless the mockup's core is white.
- (owner same evening, Orrund basic) "orrund chỉ vẽ bàn tay thôi hiểu k???": a punch shows the FIST only. Then: "nắm đấm thôi k có cổ tay": no wrist, no forearm,
  no arm block. Why: the fist is the striking part (like a blade tip); a wrist or arm reads as a limb reaching from
  somewhere, adds a shape that hits nothing, and pulls the eye off the impact.
- (owner same evening, Brannoch R) "nét đức lại như bị cắt ở đáy?? trò hiểu vfx là nguyên khối hiểu k": every VFX
  piece reads as ONE WHOLE shape. No stroke, smear or glow may end in a hard straight cut (sprite box edge, crop,
  mask, card clip or screen edge). Strokes taper and fade on their own, painted that way. Check each peak and the
  frames around it for flat cut edges; a cut is a fail: repaint the piece whole or move/scale it so nothing is clipped.
- (owner same evening, Solenne Q) "Q là hiệu ứng đầu khiên như lưỡi liềm đâm xuống thôi": a shield skill shows only the
  shield's EDGE (a crescent rim chopping down), never the whole shield face. "sao choáng k có vfx nhỉ": every stun
  that lands shows the shared stun VFX (gold flash then stars circling over the head) BEFORE its icon, in every clip.
- (owner same evening) "đầu kiếm sao mà nhọn như vậy được? phải kiểu sao vẽ imagegen đi": a blade tip is a REAL sword
  point painted by imagegen (like the hero's icon blade), never a code needle spike. "khiên đâm xuống phải ngược hướng
  trên": an object chopping down leads with its belly; Solenne Q's crescent curves down (∪), horns up.
- (owner same evening, Solenne) "lúc choáng là có chớp nổ nội tại của solene, và sau đó là vfx choáng là hiệu ứng
  chung": a status caused by a passive plays in order: (1) the hero's own passive VFX (the proc burst), (2) the SHARED
  status VFX (same for every hero), (3) the status icon.
- (owner same evening) "sao trò làm solene rối rối thế nhỉ, vẽ imagegen full vfx bộ chiêu xem sao cho đồng bộ màu sắc
  hiệu ứng chứ?": before building a hero's VFX, paint the FULL KIT mockup set with imagegen in ONE shared palette and
  brush (basic, P, Q, E, R, plus status moments), all from the same prompt block. Build every slot to that set; never
  fix slots one by one with drifting colours.
