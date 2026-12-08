# Spell card art concept (DRAFT 2026-12-03, waiting for the owner's lock)
> Draft by the spells lane. Becomes locked only when the owner approves the samples in `art/spells/v2/`. Map: `.claude/README.md`.

Owner (2026-12-03): spell art looks like **Yu-Gi-Oh spell/trap card art**: a small illustrated **SCENE** with a clear setting
(a place, its light, one story moment), so a spell never looks like an item icon or a skill icon (those are one object on a
dark background). The finish is the locked painterly look of `icon.md` / `card.md` (sfumato, soft planar rendering,
chiaroscuro, luminous atmospheric glow), so spells still belong to the same family. The single-object icon-style take is
rejected (kept in `art/spells/v2/_rejected-icon/`).

## Rules

- **A scene, not an icon**: a background environment (forest, ruins, battlefield, sanctum, night sky, cave...), ONE clear
  focal event that is the spell's effect, foreground/midground/background depth, a light source that tells the mood.
  Square 1024 crop that sits in the card's art box; the focal event in the centre third, big enough to read at card size
  (and still as a blob of colour at 64 px).
- **Scene sentence**: the scene line of `art/spells/DESIGN.md` (setting + what happens + which soldiers or heroes are in it and what the spell does to them), ending
  "nothing else in the picture".
- **No text** anywhere: no letters, numbers or readable runes, no frame, no border, no card UI.
- **Two kinds, picked per spell (owner 2026-12-06, "tùy cái có cảnh only (nhà cửa suối thiêng) hoặc người (background +
  cảnh/người)")**:
  1. **Scene only**: a place or object IS the spell (a sacred spring, a shrine, a cracked spell card on an altar, a trap
     in the ground); no people. For spells that act on a place, the deck, tokens or the chain.
  2. **With people**: background + 2-4 nameless soldiers (or heroes) the spell acts on, showing what it does to them:
     allies (steel armour, blue tabards) for a buff, enemies (dark iron armour, dark red cloth) for a debuff. Faces may hide
     under helmets; no gore, no wound. Needs Blender guides (GATE). For spells that change what a hero does or suffers.
  A landscape with only flags or debris where people are needed is rejected (`art/spells/v2/_rejected-nopeople/`). The kind
  of each spell is listed in `art/spells/v2/kinds.tsv`.
- **Heroes may appear** to sell the combo (the hero the spell combos with), drawn on-model from `art/<hero>/final/card.jpg`
  (attached). At most four figures in all, soldiers included.
- **GATE (Blender)**: any scene with a hand, a body, a pose or a weapon is shaped first in Blender (`.claude/tools/blender.md`,
  `scripts/art/pose.py`) and the guide is attached; the runner `art/spells/v2/spell_one.sh` refuses gated ids without a
  guide (table `art/spells/v2/gate.tsv`), like `scripts/art/icon_one.sh`.
- **Female heroes genuinely pretty**, gentle and friendly; never lewd or sultry.
- **Not violent**: no gore, no wound, no blow landing on a body, no victim; harm is shown on objects, armour or as light.
- **Colour from the kind and the element**: the scene's key light and haze use the spell's colour (heal green, fire orange,
  frost ice-blue, holy white-gold, shadow violet, blood crimson...). The kind (Thường green, Nhanh yellow bolt) is the card
  badge, never painted. Crowd control keeps its fixed look: violet chains = CC.
- Our own designs: nothing from Riot's summoner-spell icons or Konami's card art.

## Tool

Codex CLI, built-in `$imagegen`, `gpt-6.1-sol`, reasoning `medium`, ChatGPT login; never Astra. One fresh run per spell, never
edit chains. Runner `art/spells/v2/spell_one.sh <id>` (jobs `art/spells/v2/jobs.tsv`). Attach: `art/refs/icon-concept/malus-p.png`
and `malus-e.png` as `ref-p.png`, `ref-e.png` (paint handling), the hero card(s) in the scene, and any guide. Output
`art/spells/v2/<id>.png`; after the owner's OK install as `art/spells/<id>.png` + `-256.png` (Lanczos), old files to
`art/spells/_old-<date>/`.

## Prompt template (only the <...> parts change)

```
With the built-in $imagegen paint ONE square card illustration for the spell card <Tên (English name)>, 1024x1024, like the art of a Yu-Gi-Oh spell card: a small illustrated SCENE, not an icon. SCENE: <scene sentence: setting + focal event + who is in it>; nothing else in the picture. COMPOSITION: a clear environment with foreground, midground and background depth; the focal event large in the centre third, readable at card size; one key light source. LOOK (copy the paint handling of ref-p.png and ref-e.png exactly): a soft STYLIZED PAINTERLY fantasy illustration: SFUMATO blending (colours and light melt softly into each other, no hard lines), soft PLANAR RENDERING (forms built from a few large soft planes), CHIAROSCURO (the lit focal event against a darker surrounding), LUMINOUS ATMOSPHERIC GLOW (a <spell colour> haze, the scene lit from within by the spell); NO impasto, NO grainy or gritty texture. SOFT, gentle oil painting: large soft colour planes that blend smoothly into each other (soft facets, never coarse), delicate soft brushwork, smooth light gradients, soft lost-and-found edges, a dreamy soft-focus glow; NOT grainy, NOT coarse impasto, NOT sharp chiselled patches, NOT gritty texture, NOT anime cel shading; ribbons of <spell colour> light around the focal event; a few <spell colour> motes drifting; the edges of the scene fall into soft darker atmosphere. <If a hero is in the scene: the hero is drawn exactly as on <hero>-card.jpg (face, outfit, palette); if female she is genuinely beautiful, gentle, never suggestive.> Not violent: no gore, no wound. No text, no letters, no frame, no border. Save as s.png. Reply with the path only.
```

## Art terms (from icon.md, locked)

stylized painterly · sfumato · soft planar rendering · chiaroscuro · luminous atmospheric glow · soft lost-and-found edges ·
smooth light gradients · dreamy soft-focus glow · NOT impasto / grain / chiselled patches.

## Poses and contact (owner 2026-12-06, "sao dáng người lạ v? sao đâm xuyên qua khiên và tư thế tăng tốc hài v")
- A pose is copied from a real action, never invented: look up a real reference (fencing lunge, shield wall brace,
  sprinter, HEMA guard) and match its joint angles in the Blender guide. Weight sits over the feet, the torso follows the
  hips, no twisted or mirrored "puppet" stances; two figures never strike the same mirrored pose.
- Contact is physical: a spear, sword or arrow that meets a shield STOPS on its face (sparks, a dent, a snapped shaft,
  a glance off); nothing passes through a shield, a barrier or a body. Say it in the scene sentence.
- Check every guide and every painted result at FULL size (1024), not on a contact sheet thumbnail, before calling it OK.
- Draw what the spell DOES, not what its name suggests (owner 2026-12-06 "nếu k có tăng tốc đừng cố vẽ tăng tốc, vẽ thêm
  tốc đánh đi"): Liên Kích (renamed from Tăng Tốc; Tốc Biến -> Hoán Vị, Dịch Chuyển -> Hồi Sinh, owner 2026-12-06) gives one extra attack, so it shows a double strike (two slash arcs), not a runner. And the
  chosen moment must read strongly (owner "tăng tốc nhìn hơi đụt"): the most dynamic real moment of the action, never a
  static stance with faint ghosts.
- Not League of Legends (owner 2026-12-06 "k nhất thiết bê LOL qua"): several spells began as LoL summoner spells
  (Flash, Ghost, Teleport...). Never draw the LoL idea (blink, run, recall); draw OUR card's effect from docs/SPELLS.md.
