# Hero and skill art: the rules (owner, 2026-11-30)

**Concept chốt (thầy, 02/12/2026): see `.claude/README.md`: card art = `.claude/concepts/card.md`, skill icons = `.claude/concepts/icon.md`, how to think a skill into art = `.claude/concepts/thinking.md` (one soft painterly look, like Malus). They override older look/background rules below.**

This is the one rulebook for making the art of a hero, so a new hero can be generated ("vibe") the same way every time.
It replaces the scattered notes in `art/style-test/` (`pop-rules.md`, `icon-rules.md`, `SKILL-PIPELINE.md`); where they
disagree, this file wins. Every rule here was set by the owner while reviewing Mirri, Lirien and the first batch.

## 0. Tool

- Images are drawn with **Codex CLI image generation, signed in with ChatGPT** (never the OpenAI API, never a key):
  `codex exec -m gpt-6.1-sol -c model_reasoning_effort=<high|max> --image=<ref>... "<prompt>" < /dev/null`.
  - `gpt-6.2-sol` (the config default) is refused on a ChatGPT account: pass `-m gpt-6.1-sol`.
  - Attach references with `--image=<file>` (the `-i <file>` form swallows the prompt); feed stdin from `/dev/null`.
  - Sketches run at `high`, every final painting at **`max`** (owner). Codex inspects its own result against the rules
    and regenerates up to 3 times.
- Run in parallel: one hero's pieces run side by side, several heroes run side by side (`scripts/art/hero-full.sh`).
- Reference images live in `art/style-test/` (local, not committed: some are third-party icons the owner sent as style
  references): `icon-style-ref.png` (the target paint look), `popout-sketch.png` and `square-popout-note.png` (the
  board-piece format).

## 1. What a hero needs

| Piece | Format | Used in |
|---|---|---|
| Board piece | 1024×1024, transparent outside; a frontal square card with the hero rising out of it | the board (the hero's slot on the map) |
| Splash | 1024×1024 square, face close-up, soft light background | the ban/pick screen (the square art window of the hero card) |
| 4 skill icons | painted at 1024×1024, delivered at **256×256** (owner, 2026-11-30: for printing on the card), square, full bleed (P, Q, E, R); judged at 256 and 64 px | cards, inspector, effect badges |
| VFX references | in-match keyframes on the real board | coding `cocos/assets/scripts/vfx/heroes/<id>.ts` |

New art **follows the hero's current art closely** (`art/<id>/final/`: `card.jpg`, the skill icons): same identity, same
skill ideas, same composition unless the owner asks for a new one.

**A hero is complete (owner, 2026-11-30) when its folder `art/style-test/heroes/<id>/` holds all of:**
1. `common/`: face, outfit, weapon (and any other shared prop), each with its frame/sketch.
2. The 4 skills (P, Q, E, R): frame + sketch + final icon for each.
3. VFX for the 4 skills, each = **painted PNG sprites + effects by code** (owner): frame + sketch + in-match keyframes;
   the sprites (shard, trail, impact, glow... transparent PNG) in `cocos/assets/resources/vfx/<id>/`; the code that moves,
   scales, fades and tints them (plus particles and light) in `cocos/assets/scripts/vfx/heroes/<id>.ts`.
4. The board piece: the hero rising out of the square (frame + sketch + final).
5. The splash for ban/pick (frame + sketch + final).
All of them drawn from `common/`, in that order, with the frame loop of section 2.

### 1b. Common sheets: the shared context of a hero (owner, 2026-11-30)

Every hero has `art/style-test/heroes/<id>/common/` and **every painting of that hero (board, splash, icons, VFX) is drawn
from it**, attached as references, so the face and the weapon never drift between pieces:

| Sheet | What it shows |
|---|---|
| `face.png` | the same head in front, three-quarter and profile at one scale and eye height, plus 3 expressions; flat light |
| `weapon.png` | the signature weapon alone (no hand): front, edge, three-quarter and a foreshortened view; one straight axis |
| `outfit.png` | full body front and back, neutral stand, every outfit piece clear |
| more when the hero needs it | e.g. a pet, a mirror, a crown |

- **Order (owner): common sheets first, then the 4 skill icons, the board piece and the splash**, every one of them
  drawn from the common sheets.
- **100% Codex**: one Codex run makes the whole set by itself; no shell scripts, no Blender, no local models.
- Each sheet is drawn in **3 to 5 takes** (`face-1.png` ...), Codex compares them with `card.jpg` and these rules and copies
  the best to `face.png`, writing why in `face-pick.txt`.
- `card.jpg` (`art/<id>/final/`) is the identity; `art/<id>/brief.md` gives the weapon's exact shape.

## 2. Two passes: geometry first, paint second

Every piece is drawn twice. The paint never decides the geometry. The sketch must be **geometrically sound in relative
terms (owner)**: sizes, distances, angles and perspective consistent with each other in one space, even when not measured.
**Regular things are drawn regular (owner, 2026-11-30: "đã vẽ hình học thì ráng đều")**: anything symmetric (a flower,
a ring, a fan, a pinwheel, repeated blades) is constructed first: its circle as a perspective ellipse with the centre
marked, the spokes at EQUAL angles (3 parts = 120°, 4 = 90°...), and every repeated part identical in shape and size,
only foreshortened by the ellipse. No free-hand petals of different sizes.
**The guides are computed, not decoration (owner, 2026-11-30: "phải chuẩn chứ không phải tự ý vẽ rồi để hình học thế cho
đẹp").** Lines added on top of a free drawing to look technical are forbidden. The work runs as a **frame loop**:
0. **Composition and soul come first (owner, 2026-11-30: "Q gì phèn vậy, mấy cái này hình học làm gì").** Codex designs
   the shot freely: close and big, a strong diagonal, motion, dramatic light, a reason to look, like the best current
   icons. Geometry never decides the composition; an icon that is correct but dull ("phèn") is rejected before anything
   else. Claude's code only corrects the symmetric parts INSIDE Codex's composition, afterwards.
0. **Keep the original icon's concept, scale and fullness (owner, 2026-11-30: "lệch concept, nhìn nhỏ xíu").** Unless the
   owner approved a new idea for a skill, the current icon in `art/<id>/final/` IS the composition: same idea, layout,
   subject scale and frame fullness. The new pass changes only what the rules ask (materials and colours, flat
   background, exact geometry, paint quality). An icon must never look sparse or small: the SUBJECT fills the square.
   **Effects stay gentle ALWAYS (owner, 2026-11-30: "sao trò cứ vẽ hiệu ứng sặc sỡ vậy trong khi đã chốt rồi")**: never
   copy the original's busy effects. At most 2-3 thin soft wisps or trails that belong to the action, at most a few
   glints, no sparkle confetti, no swirling ribbons filling the frame, little bloom; the flat background stays visible
   around the subject. Fullness comes from the subject's size, not from effects.
0c. **Hard actions are researched first (owner, 2026-11-30: "mấy cái hành động như đốn cây, chém ngang khó quá, lên mạng
   tham khảo").** Before sketching any physical action (chopping a tree, a horizontal slash, a stab, a throw, a swing,
   a shot, a cast pose) look up real references on the web: body mechanics (stance, weight shift, grip, which hand
   leads, where the weapon is at that instant), the object's real result (a V notch in a trunk, the arc a blade traces,
   a water jet's shape) and how good game/illustration art stages it. Write the findings in `<piece>-reference.md`
   (with source links) and put the concrete details into the Codex prompt. Never let the painter improvise a motion.
0a. **Two kinds of part, two workflows (owner, 2026-11-30: "tự do thì codex phác rồi vẽ, còn hoa văn thì claude vẽ bằng hình,
   rồi codex loop để hoàn thiện, chứ không phải làm phát ăn ngay").**
   - Free parts (poses, composition, cloth, effects): Codex sketches, then paints.
   - Patterns (anything symmetric or repeated): Claude draws them as exact shapes; then Codex LOOPS: each pass takes the
     previous pass + the pattern and refines one step (forms -> materials -> light -> finish), Claude checks every pass by
     overlay and by eye, and only then the next pass starts. Never one shot to the final.
0b. **Only where symmetry or regularity matters (owner, 2026-11-30: "con gì cần đối xứng claude mới vẽ phác")**: radial or
   bilateral symmetry, repeated identical parts, rings, ellipses, polygons, a symmetric weapon (kunai, sceptre head, mirror
   rim). Faces, outfits, poses, cloth, hair, effects and everything organic: Codex sketches them itself, no Claude frame.
   For symmetric VFX sprites and icon elements (bursts, glints, rings, fans, repeated shards), Codex paints ONE unit and
   code places the exact rotated or mirrored copies (plus a computed core/bloom); a free-hand burst with uneven rays is
   never accepted.
1. **Claude builds the frame** with code and exact maths (e.g. `scripts/art/guide_lotus.py`): camera, horizon, vanishing
   points, perspective ellipses, equal-angle spokes, the weapon's straight axis, flight paths, the outlines of repeated
   parts; saved as `<piece>-guide.png` plus every number in `<piece>-guide.json`.
2. **Codex draws ONE step on the frame** (volumes, then details, then colour), the frame attached.
3. **Claude checks** by overlaying the frame on the step (`scripts/art/guide_check.py`): every contour within a few
   pixels of its computed line, repeated parts the same size. Off: Codex redraws that step. Passed: next step.
4. The last step is the final painting: smooth and alive, no construction line visible.

**Pass 1, construction sketch** (light paper, thin lines, simple solids, one accent colour for axes):
1. One camera: horizon line and vanishing points marked; perspective guides converge to them.
2. Every rigid object (staff, sceptre, blade, axe, mirror handle) is ONE straight centre line from end to end. The hand is a
   block on that line and the part beyond the hand continues the same line: extend the part below the hand through the
   hand and it must meet the part above. No bend, no offset.
3. Projectiles and beams fly on a straight 3D path from source to target; the projectile sits on that line, its long axis
   along the path; nearer is larger, farther is smaller.
4. Volumes (walls, plates, spears, prisms, the board square) follow the vanishing points; repeated objects shrink with
   distance. An axe held back has a smaller head than one held forward.
5. One key-light arrow from the **upper-left**; lit planes white, shadow planes grey. Every hero and icon uses this light.
6. Composition: square frame, main diagonal, crop, subject size.
7. Heroes: gesture line, mannequin blocks (head with centre and eye lines, ribcage, pelvis, limb cylinders, hand blocks),
   the reaching arm foreshortened.

**Component list (owner):** every sketch comes with a written list of its components, and each component names its
real material and its final form, e.g. `crystal spears: ice crystal, keep hard facets` · `soldiers: people in steel armour,
smooth organic bodies, rounded armour plates, NOT blocks` · `beam: light, emissive` · `ground: snow, soft`. The painter
paints component by component from that list, so a block in the sketch never survives as a block unless the list says
"faceted". Save it beside the sketch as `<sketch>.txt`.

**The sketch is scaffolding.** The final is smooth and organic: a round head, rounded shoulders and arms, flowing cloth,
soft hair. Nothing in the final looks like the blocks; only things that really are faceted (crystal, gems, blades) keep
facets.

**Pass 2, paint** over the sketch: keep every position, size, angle, axis, path, vanishing point and crop; add only
material, light and effect.

**Keep every sketch next to its final (owner):** each piece has its own sketch, saved beside the painting so they can be
compared and fixed later. The splash gets its own close-up sketch (not the board pose). Layout per hero, in
`art/style-test/heroes/<id>/`:

| Final | Its sketch |
|---|---|
| `board.png` | `geo/pose.png` |
| `splash.png` | `geo/splash.png` |
| `icons/<skill>.png` | `icons/geo-<skill>.png` (and `icons/src-<skill>.png`, the old icon it follows) |
| `vfx/<skill>-*.png` | `vfx/geo-<skill>.png` |

## 3. The look

- **Cleanliness standard (owner approved, 2026-11-30):** Lirien's repainted icons (sketch-first, component by component): only
  what the action needs, clear facets, light only where something emits, soft background, PLUS a bit more soul than the
  bare version (owner): visible gouache brushwork, a soft atmospheric glow and depth, a faint wisp or mist following the
  motion at about half the strength of the old busy icons, light that blooms and bounces. Clean, but alive. Every hero
  matches this level.

- **Hand-painted digital gouache**, like `icon-style-ref.png`: confident soft brush strokes, clean colour masses, painted
  rim light. Not busy anime linework, not flat cel/vector, not low-poly.
- **Korean character concept (owner, 2026-11-30)**: heroes are designed like Korean game character art: refined Korean
  faces (soft clean jawline, almond eyes, clear luminous skin), polished elegant styling, each hero's identity kept.
- **Render each material by its physics:**
  - Light (beams, rays, bolts, glows) is emissive: a near-white hot core, colour toward the edges, soft falloff and bloom,
    and it lights and tints what it touches. Never a flat polygon.
  - Crystal, ice, glass: transparent and refractive, see-through facets, bright facet edges.
  - Metal: sharp reflections, clear highlight. Cloth and skin: soft diffuse shading.
- **Effects are gentle**: waves, wisps, swirls, glow and sparkles are thin, soft, few and clearly behind the subject; the
  background (icons) is ONE flat colour, never louder than the subject. Gentle does not mean dead: the subject keeps a bright core.
- One hue family per hero across all its pieces.

**Weapon size is proportional to the body (owner, 2026-11-30).** Wherever a hero holds a weapon (board piece, splash,
VFX keyframes, any icon with the hero), its size follows the real proportion to the body, taken from the weapon sheet's
own measure: e.g. a kunai is about forearm length (blade about a hand long), a felling axe's haft reaches from the floor
to about the hip, a sceptre about shoulder height. Perspective may enlarge a weapon held toward the viewer, but only as
much as the hand holding it is enlarged. Never an oversized prop for drama. This holds in the hero art AND in every skill icon and VFX that shows the weapon
(owner, 2026-11-30: "kích thước cái giáo với người phải có tỉ lệ, kể cả art lẫn skill"): a weapon shown alone in an icon
keeps the scale it would have next to the hero's silhouette or hand in that same icon.

## 3b. Accessory audit before any art is final (owner, 2026-11-30: "audit tất cả item, vương miện, phụ kiện xem có đúng hướng ánh sáng không")

Every piece showing the hero (board, splash, common sheets, icons with the hero) is checked item by item: crown, tiara,
earrings, necklace, jewels, buckles, straps, belts, holsters, weapon, shield.
- **Light**: every item is lit from the SAME upper-left key light as the face: highlights on its upper-left facets and
  edges, shade on the lower-right, cast shadows falling down-right; gems and metal show their speculars on the upper-left.
- **Perspective**: anything that goes around the body (crown, circlet, collar, belt, bracelet) follows the ellipse of
  that body part at the head/body angle: the far side smaller and partly hidden, side pieces foreshortened and turned.
  A crown's points stand on that ellipse, evenly spaced (regular: framed by code), never a flat strip glued to the face.
- **Axes (owner: "tất cả vật phẩm trên con tướng phải theo hướng trục đúng, mặt hơi nghiêng thì vương miện cũng nghiêng
  theo")**: every item inherits the axes of the body part it sits on. Tilt the head and the crown tilts by the same angle,
  its ellipse centred on the head's axis; turn the torso and the belt, straps and necklace turn with it; tilt the
  forearm and the bracelet tilts with it. Only hanging things (earrings, chains, tassels) hang straight down with gravity.
- **Size: EVERY item proportional to the body, everywhere (owner, 2026-11-30: "vật phẩm tỉ lệ thuận cơ thể xuyên suốt,
  tất cả vật phẩm").** Not only weapons: crowns, hats, earrings, jewels, shoulder pieces, belts, pouches, beard rings,
  brass bands, mirrors, books keep their real size relative to the head and body, and the SAME size across every piece
  (common sheets, board, splash, icons, VFX). Take each item's size from the common sheets (in heads); perspective changes
  it only as much as the body part next to it.
- **Pairs and sides**: paired items match (both earrings the same), and each item stays on its side from the sheets.
Any item that fails is fixed before the piece is called final.

## 4. Board piece: DROPPED (owner, 2026-11-30: "giữ splash, bỏ quân cờ đi")
No board-piece art is made any more; the splash is the hero's art. (Older board files are kept only as history.)

## 4. Board piece (the hero on the map)

**No background, no frame (owner, 2026-11-30: "xóa nền ... bỏ luôn cái viền để tự gắn viền bằng code").** The PNG holds
ONLY the hero: no fill, no colour wash, no frame line; everything else is fully transparent. The square still decides the
layout (the body is cut straight at its bottom edge, the head and prop rise above its top) and its exact pixel box is
saved beside the art as `board.json` (`{"square": [x0, y0, x1, y1], "size": 1024}`), so the game draws the slot frame
by code in the right place.

- The card is a **frontal, flat square** facing the viewer (never a rhombus on the floor). It is the hero's slot on the
  board: it keeps the 5 lanes aligned, anchors the HP bar, the slot-effect row and the hit area, and makes 20 different
  silhouettes one set.
- The body (waist, chest, arms) sits inside the square; the head, hat or crown and the top of the weapon/prop **rise above
  the top edge**; the prop may cross a side edge. The body is cut by a straight horizontal line exactly at the square's
  bottom edge.
- The square: thin dark-gold frame, soft dark fill behind the figure. Outside the square and the figure: transparent.
- Canvas 1024×1024 with the square in the lower ~75%, centred, leaving room above for the head and prop.

## 5. Splash (ban/pick)

**Splash pose (owner, 2026-11-30):** with the board piece dropped, the splash follows the hero's ORIGINAL art pose
(`art/<id>/final/card.jpg` or the original splash) as a close-up, with the common sheets' face and proportional items.
(Earlier rule, now void: "splash dáng và hình card là 1".) The board piece and the splash
show the SAME pose: draw the pose once (board piece), then the splash is the close-up framing of that same pose (same head
angle, same arm and weapon position, same expression), never a different pose.

**Background: ONE flat colour (owner, 2026-11-30: "tướng gốc vẽ nền tương tự, 1 màu")**, the same hero colour as its icons
(no wash, no gradient, no texture); only the hero's own light may glow over it.

Square 1:1. Face and shoulders close-up, face about half the frame, eyes on the upper third, centred; the signature prop
partly at an edge; (see background rule above), nothing busy.

## 6. Skill icons

- **One concrete action** per icon (a shard leaving the sceptre, a spear hitting the ground, a ward bending one beam). One
  main subject, at most 1–2 supporting pieces. If removing an element does not change what the action says, remove it.
  No decorative swirls, no scattered sparkles or mini-shards, no second idea.
- **No hero by default.** Projectile, beam, shield, wall and zone skills show only the spell or the weapon. Only a skill
  that truly needs the hero (dash, leap, transformation, stance, some ultimates) shows it, and then only as a **dark
  backlit silhouette** with one thin rim light in the skill's colour: no face, no rendered body.
- Big and close: the subject fills 40–60% of the square (owner, 2026-11-30), often on a diagonal and cropped by an edge; readable at 64 px in
  black and white. The four icons of a hero differ in silhouette.
- **Four ideas, not one weapon four times (owner, 2026-11-30).** Each icon is drawn from what the skill DOES in the
  game (its code), not from the weapon. The signature weapon is the subject of at most one icon (the plain attack-like
  skill); the others show the mechanic (a supply, a dodge, a swap, a bloom...). Give the four icons four different shape
  languages, e.g. a diagonal line, a vertical drift, a figure, a radial bloom.
- **Background: ONE flat colour (owner, 2026-11-30).** A single solid colour per hero (its dark key tone, e.g. Ravessa
  deep emerald), no texture, no brush wash, no gradient, no smoke, no vignette. Only the subject's own light (glow, bloom)
  may sit over it. Same colour on all 4 icons of a hero.
- **A weapon skill shows the hand that wields it (owner, 2026-11-30: "phải có người cầm như E chứ").** A slash, swing or
  shot shows the hero as the dark backlit silhouette holding the weapon (proportional size), not a floating weapon. The
  cutting edge or tip LEADS the motion and the trail follows its path; never butt-first.
- **When to use an aura (owner, 2026-11-30: "ở center như này không có aura thì rất khó nhìn")**: a subject that sits in
  the centre and fills only 30-60% of the square MUST have a soft aura around it (it fills the empty field, pulls the eye
  in and separates the subject from the dark background so it reads at 64 px). A subject that fills or bleeds off the
  frame needs little or none. A subject releasing force (a shot, a slash, a burst) gets its aura at the source and along
  the path, not around the whole frame. Aura is always soft light hugging the shape, never confetti. **Just enough, never overdone (owner: "vẽ aura đúng chứ không phải aura lố, tránh vẽ lố để lấp đầy tranh gây khó nhìn")**: a thin halo close to the silhouette; the flat background must stay clearly visible; never a big bloom, a wash over the whole frame or stacked layers.
- **Skill icon principles (owner, 2026-11-30, from the one approved icon, Lirien E)**: (1) one ACTION moment with cause
  and effect, never a lone object; (2) one brightest focal point (impact/source) on centre or a third, everything leads
  the eye into it; (3) big shapes that fill and bleed off the frame on a diagonal, with foreground and background depth;
  (4) only 2-3 big shapes with strong value contrast so it reads at 64 px; (5) a link to the hero (material,
  silhouette); (6) one palette and accent colour shared by the hero's 4 icons.
- **Avoid drawing the weapon head (owner: "hạn chế vẽ đầu trượng vì rối")**: a sceptre/staff head with its small parts
  clutters a small icon; show the magic it releases instead, and the hero's material, not the tool.
- **Nothing is cut off** by the icon frame: every tip, petal, ray and blade end complete, with a margin.
- **Always sketch then paint, and show both** (owner): the sketch is saved next to the final and reviewed with it.
- A specific mage rule: **Mirri is a pure spellcaster** (open palm or mirror magic): no claws, no slash marks, ever.

## 7. VFX references (in-match)

- Drawn on the real board (`art/vfx-refs/match-ref.png`, `board-ref.png`), the caster in a bottom-row slot, the target in
  the top row. Prefer one large moment per image around the two slots involved over a small 2×2 of the whole board.
- Four phases for the coder: charge on the caster → straight travel → impact ON the target card with its number →
  afterglow. Same light, materials and gentleness rules as above; no circles or round shockwaves (docs/VFX.md).

## 8. Approval

The owner approves the sketches (space) before paint when time allows; in a parallel batch the paint follows the sketch
automatically and the owner reviews the results side by side (old art, sketch, new paint).
