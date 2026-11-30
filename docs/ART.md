# Hero and skill art: the rules (owner, 2026-11-30)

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
| 4 skill icons | 1024×1024 square, full bleed (P, Q, E, R) | cards, inspector, effect badges |
| VFX references | in-match keyframes on the real board | coding `cocos/assets/scripts/vfx/heroes/<id>.ts` |

New art **follows the hero's current art closely** (`art/<id>/final/`: `card.jpg`, the skill icons): same identity, same
skill ideas, same composition unless the owner asks for a new one.

## 2. Two passes: geometry first, paint second

Every piece is drawn twice. The paint never decides the geometry.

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
- **Faces lean slightly East Asian**: soft features, slightly narrower almond eyes, gentle anime-influenced proportions,
  each hero's identity kept.
- **Render each material by its physics:**
  - Light (beams, rays, bolts, glows) is emissive: a near-white hot core, colour toward the edges, soft falloff and bloom,
    and it lights and tints what it touches. Never a flat polygon.
  - Crystal, ice, glass: transparent and refractive, see-through facets, bright facet edges.
  - Metal: sharp reflections, clear highlight. Cloth and skin: soft diffuse shading.
- **Effects are gentle**: waves, wisps, swirls, glow and sparkles are thin, soft, few and clearly behind the subject; the
  background is a soft wash, never louder than the subject. Gentle does not mean dead: the subject keeps a bright core.
- One hue family per hero across all its pieces.

## 4. Board piece (the hero on the map)

- The card is a **frontal, flat square** facing the viewer (never a rhombus on the floor). It is the hero's slot on the
  board: it keeps the 5 lanes aligned, anchors the HP bar, the slot-effect row and the hit area, and makes 20 different
  silhouettes one set.
- The body (waist, chest, arms) sits inside the square; the head, hat or crown and the top of the weapon/prop **rise above
  the top edge**; the prop may cross a side edge. The body is cut by a straight horizontal line exactly at the square's
  bottom edge.
- The square: thin dark-gold frame, soft dark fill behind the figure. Outside the square and the figure: transparent.
- Canvas 1024×1024 with the square in the lower ~75%, centred, leaving room above for the head and prop.

## 5. Splash (ban/pick)

Square 1:1. Face and shoulders close-up, face about half the frame, eyes on the upper third, centred; the signature prop
partly at an edge; a soft light painted background in the hero's colours, nothing busy.

## 6. Skill icons

- **One concrete action** per icon (a shard leaving the sceptre, a spear hitting the ground, a ward bending one beam). One
  main subject, at most 1–2 supporting pieces. If removing an element does not change what the action says, remove it.
  No decorative swirls, no scattered sparkles or mini-shards, no second idea.
- **No hero by default.** Projectile, beam, shield, wall and zone skills show only the spell or the weapon. Only a skill
  that truly needs the hero (dash, leap, transformation, stance, some ultimates) shows it, and then only as a **dark
  backlit silhouette** with one thin rim light in the skill's colour: no face, no rendered body.
- Big and close: the subject fills 60–90% of the square, often on a diagonal and cropped by an edge; readable at 64 px in
  black and white. The four icons of a hero differ in silhouette.
- A specific mage rule: **Mirri is a pure spellcaster** (open palm or mirror magic): no claws, no slash marks, ever.

## 7. VFX references (in-match)

- Drawn on the real board (`art/vfx-refs/match-ref.png`, `board-ref.png`), the caster in a bottom-row slot, the target in
  the top row. Prefer one large moment per image around the two slots involved over a small 2×2 of the whole board.
- Four phases for the coder: charge on the caster → straight travel → impact ON the target card with its number →
  afterglow. Same light, materials and gentleness rules as above; no circles or round shockwaves (docs/VFX.md).

## 8. Approval

The owner approves the sketches (space) before paint when time allows; in a parallel batch the paint follows the sketch
automatically and the owner reviews the results side by side (old art, sketch, new paint).
