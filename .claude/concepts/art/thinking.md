# Thinking: from a skill to a picture (owner 2026-12-02)

> How to invent the image for a skill so it is literal to what the skill does AND plainly belongs to this hero.
> Do this before writing any prompt; the result is the one effect sentence that goes into `.claude/concepts/art/icon.md`.

## 1. Read the skill as the game plays it

Source of truth: `docs/heroes/<id>.md` and `packages/shared/src/content/heroes/<id>.ts`, never the old icon.
Answer in one line each:
- **Verb**: what does the skill DO on the board? (heal, stun, shield, pull, plant, copy, bounce a chain...)
- **Target**: on whom? (self, an ally, the opposite enemy, a random enemy, the summon slot)
- **Visible result**: what would a player see the instant it lands? (chains break, a seed sprouts, a blade stops)

## 2. Find the hero's source of it (passive-first)

The kit grows from the passive, so the picture does too: ask "with WHAT does this hero do it?"
- Malus does everything through the orchard: apple, roots, blossoms, the guardian tree, golden pollen.
- Borvik through his ice shield; Ravessa through kunai and shadow; Lirien through crystal.
Use only objects the hero card and the other three icons already have (one object = one design, `art/props/`).
No new props, no jewellery the art does not have.

## 3. Pick the ONE moment

The frame where verb + result read at once, usually the instant of impact or transformation, not the wind-up.
- Show the cause AND the effect in the same picture (the blade hits the round shield and STOPS; the seed is in the
  earth AND the tree is rising).
- One focal point, subject 40-60% of the square, close framing; a hand, a weapon or the object instead of a full body
  whenever that tells it.
- Crowd control has a fixed look: violet chains = CC (broken chains = cleanse/immune, chains flying back = reflect).

- **Enough is enough** (owner 2026-12-02, Ravessa): when the effect already reads, add NOTHING more: no extra figures, no
  ghost silhouettes, no enemies to show "multi-target", no second story. Never add anything the effect sentence does not name;
  end every sentence with "nothing else in the picture".

- **Not violent** (owner 2026-12-02, Brannoch): no gore, no chopping or stabbing a body, no victim on the ground; a hit is
  shown on objects or as light (a log splits, a shield cracks). The hero must never look like he hurts himself.
- **Locked weapon shape**: a weapon in an icon matches its master art exactly (e.g. `art/brannoch/final/axe-master.png`).

## 4. Make the four icons a set

- Four DIFFERENT silhouettes (round, vertical, diagonal, burst...) so P/Q/E/R never look alike at 64 px.
- Same palette, same paint handling, same props: copy the hero's original icons.
- The VFX will reuse these objects (docs/VFX.md §15), so the shape and colour you pick here is final for VFX too.

## 5. Write the sentence

`<slot name>: <subject> <verb> <visible result>, <hero objects>, <colour/light detail>.`
Concrete nouns, what each part does, no adjectives about quality ("epic", "beautiful" belongs only to how a female
hero is drawn). Example (approved, Malus R): "Sacred Orchard (R): PLANTING the Guardian Tree: a glowing golden seed has
just been planted in a small mound of dark earth and a young guardian apple tree is RISING from it in a column of golden
light, roots spreading, first red apples and white-pink blossoms opening on its crown; no chains, no fight."

## 6. Decide what needs a guide (see `playbook.md`)

Exact geometry -> code frame (`.claude/tools/frames.md`); hands, poses, weapons -> Blender (`.claude/tools/blender.md`);
recurring props -> the locked model in `art/props/`. Everything else: paint straight from the sentence.

## 7. Check before painting

Say the sentence aloud and ask: would a player who knows the kit name the skill from it? Would someone who sees only
this icon know it is THIS hero? If either is no, go back to step 2 or 3.
