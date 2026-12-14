# Skill icon concept (owner-approved 2026-12-02)

## Sangrath, 2026-12-13

Owner: "sao ác quỷ ma lại tay người" / "trò chốt bản nào đấy?" / "bản này ok mà"

Blood Slash uses the first luminous sweep with the dark grip at bottom left.
Keep the original composition in `art/sangrath/final/q-crimson-cleave.png`.
The later study with the enlarged human hand is retired.

Owner: "với cả các skills của sanggraph sao cảm giác nó nhỏ nhỉ??? so với moonbeam và crystal ward nó k bằng"

Owner: "với vfx đạt rồi, còn 4 chiêu nhìn hơi nhỏ và hơi lệch tone so với chiêu khác, đọc kĩ .claude và vẽ lại"

Keep the approved character and combat VFX. Check all four close-up icons
against Moonbeam and Crystal Ward at the same hand size. Fill the square with
the gesture and reflected light, keeping cool shadows between the red forms.

Owner: "rồi h nè nghe thầy feedback
vẽ lại sangrath và 4 chiêu, chứ icon chiêu nhìn hơi to, tham khảo các game khác vẽ icon chiêu, với blender sắn"

Owner: "bám đúng concept trong .claude"

Owner: "với con mắt ở kiếm ghê quá đổi concept đi"

Owner: "với vẽ nền tương phản tí dc không? để tướng còn rõ, tương tự 4 chiêu"

Keep cool contrast without a wide empty margin. Remove the eye motif from the blade and passive.
> Locked by the owner (2026-12-02). Keep every word; for a hero change only the <...> parts. Map: `.claude/README.md`.


The one approved look for every hero's P/Q/E/R icons. Reference set: `art/refs/icon-concept/malus-{p,q,e,r}.png`
(board `art/refs/icon-concept/board.jpg`, bottom row) next to the original icons of each hero.

## Look (art terms the prompt must use)

- **Stylized painterly** fantasy ability icon (League of Legends / Hearthstone family), hand-painted.
- **Sfumato**: colours and light melt softly into each other; no hard outlines.
- **Soft planar rendering**: forms built from a few large, soft planes (never coarse facets).
- **Chiaroscuro**: the glowing subject on a DARK near-black background tinted with the hero colour, darker at the corners.
- **Luminous atmospheric glow**: a soft haze of the hero colour, ribbons of light around the subject, a few motes/petals drifting;
  the picture looks lit from within.
- Forbidden: impasto, grainy or gritty texture, sharp chiselled patches, saturated colour backdrop filling the square,
  full-frame ray burst, background scenery.

## Content

- Each icon shows the skill's **effect**, literally, as the current kit in `docs/heroes/<id>.md` says (e.g. Malus P: the apple
  breaks violet crowd-control chains, heals, pollen drifts). Write the effect in one sentence in the prompt.
- Keep the idea of the hero's original icon where the kit did not change.
- Subject large, filling most of the square; close framing; full bodies only when the action needs legs.
- Anything with 3D form (hands, poses, weapons, shields, bows) is shaped first in Blender (`scripts/art/pose.py`, recurring
  props as one locked model under `art/props/`); Blender gives shape only.
- Female heroes are beautiful (villains beautiful in a villain way). Same palette and props as the hero card.

## Tool

Codex CLI, built-in `$imagegen`, model `gpt-6.1-sol`, reasoning `medium`, ChatGPT login (no API key). One run per icon, the
four icons of a hero in parallel. Attach: the skill's original icon, two of the hero's original icons as paint-handling
references, and the hero card. Never chain edits (each edit repaints the whole picture and loses the look): if an icon fails,
paint it again from scratch with a corrected prompt. Template script: `art/refs/icon-concept/malus-run.sh`.

## Prompt template (VERBATIM: the exact prompt that painted the approved Malus set, `art/refs/icon-concept/malus-run.sh`)

Only the parts in <...> change per hero; every other word stays exactly as written.

```
With the built-in $imagegen paint ONE skill icon for <Hero, title> (card.jpg), 1024x1024. SKILL EFFECT: <slot name (P/Q/E/R)>: <one sentence of what the skill visibly does>. LOOK (must be identical across the four icons, copy the ORIGINAL icons ref-*.png exactly): a soft STYLIZED PAINTERLY fantasy icon: SFUMATO blending (colours and light melt softly into each other, no hard lines), soft PLANAR RENDERING (forms built from a few large soft planes), CHIAROSCURO (the glowing subject against a dark background), LUMINOUS ATMOSPHERIC GLOW (a <hero colour> haze, the whole picture lit from within); NO impasto, NO grainy or gritty texture. SOFT, gentle oil painting: large soft colour planes that blend smoothly into each other (soft facets, never coarse), delicate soft brushwork, smooth light gradients, soft lost-and-found edges, a dreamy soft-focus glow; NOT grainy, NOT coarse impasto, NOT sharp chiselled patches, NOT gritty texture; ribbons of <hero colour> light swirling around the subject; a soft <hero colour> haze glowing on a DARK near-black background that fades at the corners; unified light, <hero colour> rim light on the subject; a few <hero colour> motes drifting. Subject large, filling most of the square. Hand-painted MOBA ability icon, readable at 64 px, no frame, no border, no text. ref-<k>.png is the original icon of this skill (keep its idea); ref-p.png and ref-e.png show the exact soft paint-handling to copy. Save as <k>.png. Reply with the path only.
```

Attach, in this order: `ref-<k>.png ref-p.png ref-e.png card.jpg` (+ a locked prop/pose guide if the playbook asks for one).
Malus's exact values: hero colour = "amber"/"warm golden"/"golden", rim light "golden rim light on leaves and bark", motes
"golden leaf-motes and petals".

## Art terms (locked)

stylized painterly · sfumato · soft planar rendering · chiaroscuro · luminous atmospheric glow · soft lost-and-found edges ·
smooth light gradients · dreamy soft-focus glow · NOT impasto / grain / chiselled patches.

## Icon vs VFX weapon (owner 2026-12-05)
"Chiêu thì đủ kiếm tay cầm vfx thì partial hiểu k". A skill ICON shows the whole weapon with the hand holding it
(the full sword, hilt and hand). In-match VFX shows only part of the weapon (the tip or head entering), never the
whole weapon. Do not carry one rule into the other.
