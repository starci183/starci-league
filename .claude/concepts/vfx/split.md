# VFX concept: what is painted, what is code (locked by the owner, 2026-12-02)

## Decide per part (write the table before any work)

| Part of the effect | Maker | How |
|---|---|---|
| The hero's own object from the icon (apple, kunai, shield, lotus, tree, mirror, axe, note, bubble with flames) | **Painted, full colour** | cut from the icon if clean, else painted with the icon attached as the must-match reference |
| Material pieces with their own shape (petal, leaf, feather, ice/crystal shard, ember flake, fan blade, music note, card) | **Painted, greyscale** | one piece per file, tinted in code by a gradient map from the skill icon's colours (`fx/ramps.ts`) |
| Creatures and summons (a pest, moths, the guardian tree crown) | **Painted, full colour** | cute, simple, same look; one sprite per pose |
| Light: glow, white-hot core, rim light, flash on the card, bloom, god rays, sparkle stars | **Code** | `kit.ts` (`softBeam`, `orb`, `impact`, `charge`, `aura`), helpers (`flash`, `star`, `motes`) |
| Fluids and air: water, waves, splashes, droplets, smoke, mist, wind, fire licks | **Code** | particles + `flowPath` (UV-scrolled strip), `groundWave`, `flames`, `drops`, `smoke`; a painted droplet or ember sprite only as a particle texture |
| Paths: trails, beams, vines and roots growing, slash arcs, chains | **Code** (+ greyscale strip texture) | `flowPath` with `reveal`/`cut`, `slashArc`, `bolt` |
| Breaking and vanishing: shield shatter, roots withdrawing, CC breaking | **Code** | `dissolver` (noise eat with glowing edge) on the painted piece |
| Motion: card lift and fly, swapped card slide, card jolt, screen shake, timing of the three beats | **Code** | `swap.ts`, `kit.impact`, the `docs/VFX.md` §3 budget |
| Numbers, status icons, CC looks | **Code / shared** | match screen (`cc-looks.ts`, `resources/status/`) |

Rule of thumb: if it has a SHAPE you would draw (a petal, an apple) it is painted; if it is LIGHT, FLOW or MOTION it is
code. Never paint a whole wave, a whole burst or a whole trail: code arranges many small painted pieces.

## Sprite prompt (VERBATIM; change only the <...> parts)

```
With the built-in $imagegen paint ONE VFX sprite piece for <Hero, title> (card.jpg); ref-icon.png is the skill icon and
shows the exact object, 1024x1024. PIECE: <one piece, e.g. "one single white-pink apple blossom petal, slightly curled">.
LOOK: the same paint handling as the icon: a soft STYLIZED PAINTERLY piece: SFUMATO blending (colours and light melt softly
into each other, no hard lines), soft PLANAR RENDERING (a few large soft planes), LUMINOUS glow from within, soft
lost-and-found edges, smooth light gradients, a dreamy soft-focus glow; NO impasto, NO grainy or gritty texture, NO outline.
The piece ALONE, centred, filling about 70% of the square, on <a FLAT PURE MAGENTA background (#FF00FF, nothing else: no
haze, no motes, no ground, no shadow, no magenta inside the piece) | a PURE BLACK background (#000000, nothing else: no haze,
no motes, no ground, no shadow)> so it can be cut out. <FULL COLOUR exactly as on the icon | GREYSCALE LUMINANCE ONLY:
white-hot centre fading to dark grey at the edges, no hue>. Save as <name>.png. Reply with the path only.
```

Background by kind: FULL COLOUR objects on flat magenta (solid cut keeps their dark shading opaque); GREYSCALE light pieces on
black (alpha = brightness, for additive blending). Cut with `python scripts/art/vfx_cut.py <in.png> <out.png> solid|light`.
Gate: a piece with a hand, a body or any made object (weapon, tool, shield, card...) is shaped in Blender first, with a\ngeometry proof sheet; natural random shapes (crystal, rock, shard, leaf) skip it (`.claude/tools/blender.md`).

## Code toolbox for light, fluids and air (owner, 2026-12-02)

Painted pieces keep the SHAPE; everything alive is one of these, shared by all heroes (each hero picks the ones that fit
its material):

| Need | Technique | State |
|---|---|---|
| Light that really glows | additive blend + **Bloom** in the Cocos 3.8 post-process pipeline | Bloom: to add |
| Water surface, flowing water | shader: **flow map + scrolling normal** (ripples moving along a direction) | to add (`fx/`) |
| Smoke, mist, fading away | shader: **noise texture scroll + dissolve** | dissolve exists (`fx/dissolve.ts`); smoke scroll to add |
| Wind, heat haze, speed | shader: **UV distortion** (warp) or a strip of thin streaks drifting with the wind | to add |
| Strips that grow: vines, roots, trails, water jets | `flowPath` (UV-scrolled strip, reveal/cut) | exists (`fx/flow.ts`) |
| Tinting greyscale pieces | `gradientMap` + `ramps.ts` | exists |
| Fire, smoke puffs, water splashes with real motion | **flipbook** sprite sheets rendered in **Blender** (Mantaflow smoke/fire/liquid, free), played by the ParticleSystem Texture Animation module | to add per material |
| Crystal, ice, metal that must shine | shader: a moving **specular band** sweeping across the painted piece + additive **bounce light** spilled on nearby cards (owner: Lirien "ánh sáng phản chiếu") | exists (`fx/shine.ts`) |

Not used: **Effekseer** (no official Cocos Creator 3 runtime; porting it costs too much); shader packs from the Cocos
Store (uneven quality; read them to learn, never drop them into the game).

### Shared FX modules (owner, 2026-12-02: "đóng gói thành lửa, nước, ánh sáng... truyền mảng màu và tham số, con khác xài lại")

Every toolbox technique ships as ONE reusable module in `cocos/assets/scripts/vfx/fx/` (effect file + material + loader entry
+ typed wrapper + fallback). No hero colour is hard-coded inside a module: every call takes `{ ramp: string[] (2-5 hex,
dark -> light), ...params }` with defaults documented at the top of the file. Heroes only pass their ramp and numbers.

| Module | Functions (planned) | Key params |
|---|---|---|
| `fx/water.ts` | `waterStream`, `waterSplash`, `waterColumn` | ramp, width, speed, foam, noiseScale, distortion, glint |
| `fx/fire.ts` | `fireBurst`, `fireTrail`, `flameLick` | ramp, size, speed, turbulence, embers, heat |
| `fx/smoke.ts` | `smokePuff`, `mist` | ramp, size, drift, density, dissolve |
| `fx/wind.ts` | `windStreaks`, `warp` | ramp, length, speed, strength |
| `fx/light.ts` | `glow`, `flash`, `godRays`, `bloom` toggle | ramp, radius, intensity, rays |
| `fx/shine.ts` (DONE) | `specularSweep`, `bounceLight`, `shine` | ramp, angle, width, speed, bounce |
| `fx/motion.ts` | `motionTrail` (afterimage ghosts + speed streak + stretch for thrown objects: kunai, arrows, shells) | ramp, ghosts, spacing, streak, stretch |
| existing | `dissolver`, `gradientMap`, `flowPath` | edge, ramp, reveal, cut, scroll |
