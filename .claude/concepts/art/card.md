# Hero card art concept (owner-approved 2026-12-02)

## Sangrath, 2026-12-13

Owner: "cái này sao làm art tướng được???? phải là dáng chứ"

Owner: "và cái hình trò vẽ ngầu quá, nhưng mà cắt lên card chỉ cận mặt thôi nên vẽ lại cận mặt thôi nhé, như syvarren và sangrath"

Use an action pose for character art in inspection. Use the close-up portrait on the
board card and avatar. Never use the ultimate icon as the hero illustration.
> Locked by the owner (2026-12-02). Keep every word; for a hero change only the <...> parts. Map: `.claude/README.md`.


Owner: "concept art phải chốt nữa, cứ như chiêu con cây là được". The hero card (`art/<id>/final/card.jpg`, 1024x1024,
the art in the card's square window) is painted in the SAME look as the approved skill icons
(`.claude/concepts/art/icon.md`, reference set `art/refs/icon-concept/malus-{p,q,e,r}.png`), so card and icons read
as one family.

## Look

- Soft **stylized painterly** fantasy art: **sfumato** (colours and light melt softly, no hard outlines), **soft planar
  rendering** (forms from a few large soft planes), **chiaroscuro** (the lit hero against a darker background),
  **luminous atmospheric glow** (a haze in the hero colour, the picture lit from within), rim light on the hero, a few motes.
- Background: a soft dark haze in the hero colour, darker at the corners; no scenery, no saturated flat backdrop, no ray burst.
- Forbidden: impasto, grain or gritty texture, sharp chiselled patches, anime cel shading.

## Content

- Identity from the hero's current `card.jpg`: same face, outfit, palette, props, pose idea. Recurring props from
  `art/props/<prop>/` (locked 3D model); hard poses blocked out in Blender (`scripts/art/pose.py`), shape only.
- TIGHT PORTRAIT framing (owner 2026-12-02: "vẽ nhỏ thôi sát mặt"): the face fills most of the square; head, neck, top of shoulders; body small or out of frame.
- Sweet, not lewd: female faces gentle and friendly, never sultry or suggestive (owner 2026-12-02, Rinka and Tiffany).
- Female heroes genuinely beautiful (villains beautiful in a villain way).

## Tool

Same as icons: Codex `$imagegen`, `gpt-6.1-sol`, medium, one fresh run per card, no edit chains. Attach the current
`card.jpg`, two of the hero's new icons (paint-handling reference) and `art/refs/icon-concept/malus-p.png`.

## Prompt template

```
With the built-in $imagegen repaint the hero card art for <Hero, title> (card.jpg = identity), 1024x1024. Keep the same character, face, outfit, palette, props and pose idea as card.jpg. LOOK (copy the paint handling of the attached skill icons exactly): a soft STYLIZED PAINTERLY fantasy illustration: SFUMATO blending (colours and light melt softly into each other, no hard lines), soft PLANAR RENDERING (forms built from a few large soft planes), CHIAROSCURO (the lit hero against a dark background), LUMINOUS ATMOSPHERIC GLOW (a <hero colour> haze, the whole picture lit from within); NO impasto, NO grainy or gritty texture. SOFT, gentle oil painting: large soft colour planes that blend smoothly into each other (soft facets, never coarse), delicate soft brushwork, smooth light gradients, soft lost-and-found edges, a dreamy soft-focus glow; NOT grainy, NOT coarse impasto, NOT sharp chiselled patches, NOT gritty texture, NOT anime cel shading; ribbons of <hero colour> light swirling around the hero; a soft <hero colour> haze glowing on a DARK near-black background that fades at the corners, no scenery; unified light, <hero colour> rim light on the hero; a few <hero colour> motes drifting. Framing like the other hero cards: a TIGHT PORTRAIT, the FACE fills most of the square (head, neck and the top of the shoulders only), body small or out of frame. If the hero is female she is genuinely beautiful. Save as card.png. Reply with the path only.
```
