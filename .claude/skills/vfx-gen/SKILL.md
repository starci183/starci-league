---
name: vfx-gen
description: Make a hero's in-match VFX (basic attack, P, Q, E, R) for starci-league in the locked concept: painted sprite pieces + code for light, flow and motion. Use when asked to make, redo or fix VFX ("vfx", "hiệu ứng chiêu", "vfx-gen <hero>").
---

# vfx-gen: in-match VFX for a hero

Before making the poster or sheets, read the dated single-event rule in
`.claude/concepts/vfx/look.md`. Split each skill into ordered, conditional executions
in the spec. Check the last frame of each and the first frame of the next on the real
board. Include a test where an optional event is absent.
Read the fixed-page rule in the same file. Verify physical PNG width and height,
cell size, transparent unused space, JSON bounds, non-overlap and aspect ratio.
Paint sheets and mockups are inputs. Verify the result in a Cocos Creator build
after synchronizing the shared rules, art and runtime variant. Check both the URL
and the actual loaded scene. Record which build and variant the owner is seeing.
Inspect alpha inside every light tile as well as the unused cells. Use the light key
from `scripts/art/vfx_cut.py`. Check the effect on a bright portrait at peak intensity
to catch opaque black rectangles even when the JSON declares additive blend.

**Gate list (owner lock 2026-12-04): every job passes `.claude/concepts/art/checklist.md`: concept, identity, references, geometry, Blender, paint, depth and fit, technical checks, aesthetic critique, fix, deliver, install.**


Map: `.claude/README.md`. Read first, in order:
0. `.claude/refs/external.md` section **Art and VFX** and `docs/VFX.md` §13 (Riot lessons).
1. `.claude/concepts/vfx/look.md`: one picture, two makers; three beats; one shot; KIT painting; Compositing craft
   (depth order hides joins); Judge the WHOLE; Folder architecture.
2. `.claude/concepts/vfx/split.md`: painted vs code per part, the VERBATIM sprite prompt.
3. The hero's icons (`art/<id>/final/`) and kit (`docs/heroes/<id>.md`): the VFX object = the icon object.
4. `.claude/tools/vfx-code.md`: the code helpers, shaders, preview and recording.

## Flow
-1. **Read every slot's skill text first** (owner 2026-12-05: "đọc kĩ skill trong từng chiêu mà vẽ vfx nhé"): per slot, from
   `docs/heroes/<hero>.md` + the engine content file, write targets, melee/flying, force tier, states applied/ended into
   `spec.tsv`. Rules: look.md "Read the skill text first", "Force sets the kind", the state rules. Everything below follows it.
0. **One poster first** (owner 2026-12-03, the locked formula): paint ONE big Codex imagegen poster for the hero, a grid of
   5 panels (basic, P, Q, E, R), each panel = the target card with the hero's VFX object drawn at several moments along its
   path so the motion, direction and acceleration read at a glance, with a one-line label per panel. Every hero's poster is
   SAVED in `art/vfx-posters/<hero>.png` (script `art/vfx-posters/run_poster.sh <hero>`, one Codex run at a time): it is
   the living spec, refined panel by panel as the VFX is tuned (owner 2026-12-03). Example:
   `art/style-test/heroes/brannoch/vfx/concept2/sheet-4.png` (script `run-sheet.sh` there). Attach the hero's card and
   installed icons; the VFX object = the icon object, same shape and colour. Basic, Q and E must look DIFFERENT (direction,
   size, motion). Owner approves the poster; per-slot storyboard diagrams (`run-4.sh`) only when a slot needs more detail.
   When a motion or look is unclear, look it up online first (`.claude/refs/external.md`: Riot/MOBA VFX breakdowns, real
   weapon motion) instead of guessing. After approval the worker builds it from painted assets + code (below).
   PAINTED ONLY (owner 2026-12-04): every visual is a painted asset (fire and water too); code only moves, scales,
   rotates and fades them, plus repeated fading copies along the trajectory (see look.md "Painted only"). Step 0b:
   paint one mockup per skill on the real board (`run.sh` in `art/style-test/heroes/cinderclaw/vfx/imgfx/`).
   Locked standards (owner-approved heroes: Malus `malus-v5`, Krillmaw `krillmaw-v3`, Brannoch `brannoch-vc`):
   - melee (decided PER SLOT, look.md "Melee heroes hit up close"): the card stays still, the effect appears AT the target centre; the weapon is a painted SEGMENT (e.g. Brannoch's
     `axeseg`: head + short haft stub, no hand) flown by code;
   - every swing/thrust ACCELERATES: ease-in, afterimage ghosts spaced wider near the hit, speed streaks (greyscale `accel`
     sprite tinted) growing longer, a small pressure wave just before contact kept BEHIND the object, edge sparks; then a
     bright hit + hit-stop (0.07 s basic, ~0.12 s ult) and a soft fade; nothing stays on the board;
   - size refs: Krillmaw water spray and Malus Q roots; slightly slow so the hit is seen.
   - origin on the caster or on the caster->target line, never from another unit's slot; sizes from the one scale in
     `.claude/concepts/vfx/look.md` (chart `art/vfx-posters/_size-chart.png`); lasting marks/stacks = card icon, not orbiting VFX.
1. **Layer plan** per skill, from the approved mockup `fx-<skill>.png`, in DEPTH order (look.md "Compositing craft"):
   back haze/smoke -> emitted matter (column, streams, projectile) -> the SOLID that emits it (mound, ground, weapon) ->
   additive light -> events on the targets (splash, hit). Each piece: name | kind (single, particle N, strip N) | blend
   (normal for solids and smoke, add for light only) | which event covers its edges. Show the plan (a visualize sketch)
   when the hero is new or the owner asked for a redo.
2. **Layer separation from the approved mockup (preferred for the big shapes)**: one Codex edit per layer,
   `bash scripts/art/vfx_layer_sep.sh <fx-skill.png> <out dir> <name> "<keep text>"`, which keeps ONE element at
   the same canvas position, turns everything else magenta and repaints the hidden parts. The layer is placed back with
   `vfx_layer_place.py` (full-<name>.png), so the layers restack 1:1 into the mockup. Restack and compare with
   `python scripts/art/vfx_stack.py board.png fx-skill.png out.jpg full-a.png full-b.png:0,50 glow.png:add0.5`. Solids
   are asked for side-on with an opaque rim. Small repeated bits (sparks, rocks, droplets) come from a kit instead.
   **Kit painting** (look.md "Separate pieces, painted together as a KIT"): all pieces of one skill painted whole on ONE
   1536x1024 canvas at ONE scale, in rows on flat magenta (`scripts/art/vfx_kit_paint.sh`), split only through empty
   space (`scripts/art/vfx_kit_split.py`, anchor piece sets w). Solids painted side-on like the board, with an OPAQUE top
   rim; emitted pieces with a plain base that will sit inside the solid. One kit page = one spritesheet page:
   `<skill>-<n>-kit.png` -> `cocos/assets/resources/vfx/<hero>/<skill>-<n>-spritesheet.png/.json` (always numbered,
   `q-1` even when there is one page; `scripts/art/vfx_pack.py`). A wrong piece: repaint ONLY that piece with a kept piece
   pasted in as the scale anchor, and overwrite it in its sheet. Gate: bodies and made objects via Blender first, with a\n   geometry proof sheet; natural random shapes skip it (`.claude/tools/blender.md`).
3. **Blockout composite before code**: compose the pieces on `board.png` in depth order at ONE global factor G per skill
   (`scripts/art/vfx_compose_r.py` pattern) beside `fx-<skill>.png`. Check silhouette and composition, then joins
   (every edge covered by depth or by an event), then values, scale, and polish. Fix the worst piece and repeat. Only when the
   still matches the mockup does code start.
4. **Code**: `cocos/assets/scripts/vfx/variants/<hero>.ts`: per-piece size = card width / 256 x json scale x G (never
   resize one piece alone); draw order = the layer plan; three beats (anticipation, climax together, short dissipation);
   code only moves, scales, rotates, fades and repeats painted pieces; `npm run typecheck` green.
   Every emission starts at the CENTRE of the caster's card in every lane, and the first segment is unrotated
   (look.md "LOCKED: every skill starts at the CENTRE"). Paths and hits anchor to the real caster and targets, and the
   corner lanes are tested (look.md "Every lane, every corner").
5. **Review**: record clips (`node scripts/art/record_vfx.mjs ...`), put the HIT frame beside the mockup at the same
   framing and judge the WHOLE (look.md "Judge the WHOLE") with the required **Aesthetic critique** in
   `.claude/tools/review.md`: written, argued against, fixed before the owner sees anything, sent along with the clip.
   Build, sync and record only through `bash tmp/with-lock.sh <hero> <script>` (`.claude/tools/vfx-code.md`).
6. **Deliver**: per slot as soon as it exists: clip, hit-vs-mockup still, corners contact sheet, geometry proof (look.md
   "Delivery stills"); passives play once, card-zone skills on the real hands/graves. Then wire the variant as the default after the owner's OK.
   Folders (look.md "Folder architecture", hero NAMES): `art/<hero>/vfx/{mockup,kit,pieces,spec.tsv,clips,_work}`,
   `cocos/assets/resources/vfx/<hero>/`, `cocos/assets/scripts/vfx/variants/<hero>.ts`.
