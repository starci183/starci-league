# Lirien skill icon brief

Model `gpt-image-2.6-sunburst`, the card `art/lirien/final/card.jpg` as the character reference, LoL-style ability icon: the effect is
the subject, ice blue and silver (violet only for an enemy hit), dark background, no frame, no text. The key mechanic is the biggest
thing in the square, and the geometry is logical. Like Q: ONE single eye-catching element, but richly detailed (owner 2026-11-29: a bare crystal on an empty background is too plain): mist swirls, splinters and light around the subject; no filigree or patterns on the subject itself (icons are tiny). No runes, no characters.

| Slot | Name | What the icon shows |
|---|---|---|
| Passive | Prism Shatter | One upright hexagonal prism in the center with clear plain facets, glowing cracks from a bright core, a ring of frost mist; nothing else around it (owner: no orbiting shards) |
| Q | Shard Bolt | One sharp crystal shard with clear plain facets flying diagonally, a spiraling frost-mist trail and ice splinters |
| E | Crystal Ward | Owner's layout: a crystal wall on the right with a simple light silhouette of Lirien inside; a violet beam enters from the upper left, hits the wall, and reflects back to the lower left as ice blue, a sideways V (<) |
| R | Shardfall | A volley of ice-blue shards flying diagonally from the upper left into a group of small dark enemy soldiers at the lower right (owner, 2026-11-29: hits every enemy) |

**Locked 2026-11-29 (owner).** All four icons are Leonardo Seedream 5.5: E as first picked, R as a shard volley into soldiers, P and Q redrawn with plain facets and no decorative bits. Finals live in `final/`, the contact sheet is `final/lirien-final.jpg`.

**Queen set 2026-11-29 (owner).** Lirien is now the Crystal Queen: card and all four icons redrawn on `gpt-image-2.5-sunburst`, each icon from its approved layout (image 2) with the queen card as image 1; E shows the queen's crowned silhouette.

## v2 icon ideas (2026-11-30, frame loop, docs/ART.md 6: four ideas, four shape languages)

Crystal is IVORY WHITE (owner), never blue; light is emissive and lights what it touches; gentle effects. Frames by
`scripts/art/guides/lirien_icons.py`, final art in `art/style-test/heroes/lirien/sealed/` (working folders deleted 2026-12-02). Names kept: all four still fit. Icon background (owner rule, ART.md 6): one flat solid `#2B2540` (deep lavender night) on all four, only the subject's own glow over it.

| Slot | Name | What the skill does (code) | Icon idea | Shape language |
|---|---|---|---|---|
| P | Prism Shatter | each skill hit adds a Prism to the enemy and deals extra damage per Prism already there | one upright hexagonal prism cracking from a bright ivory core, six identical fragments leaving it on 60-degree spokes | radial bloom |
| Q | Shard Bolt | one enemy, three shard hits in a row | the sceptre's crystal (lower-left, the only icon with the weapon) fires three identical shards up one straight diagonal path, nearer larger | diagonal line |
| E | Crystal Ward | answers an enemy skill aimed at one ally: it deals 30% less and 60% is reflected at its caster | a faceted ivory pane on the right takes a violet beam from the upper-left and sends it back to the lower-left as ivory light (equal angles), a sideways V; no hero | figure (V) |
| R | Shardfall | every enemy takes a hit that grows with its Prisms | a receding row of five identical great shards falling straight down, each onto a flat hexagonal Prism mark | vertical drift |
