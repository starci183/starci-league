# Mirri, the Looking-Glass Witch: art brief

Identity: `art/mirri/final/card.jpg`. An anthropomorphic white-silver cat woman with violet tiger stripes, short messy
silver-white hair, pink-lined cat ears, amber-gold almond eyes, a sly fanged smile; big purple witch hat with a bent tip,
purple cape and cowl, dark plum leather corset (gold zip), plum belts with gold buckles and a gold chain.
Hue family: violet / purple + silver, amber accent (her eyes). Light from the upper-left.

**Pure spellcaster (owner):** open palm or mirror magic only. Never claws, never slash marks, never claw shards; her
fingertips are soft rounded fur fingers.

## The mirror (her one shared prop, `art/style-test/heroes/mirri/common/mirror.png`)

Regular construction (`scripts/art/guides/mirri_common.py`): the glass is a TRUE ellipse (semi-axes 0.46 x 0.72), the carved
silver baroque scroll band lies between it and the outer rim ellipse (0.57 x 0.83), a small crest ornament on the axis
above the rim, a straight turned silver handle 0.95 long below the rim with three collars (neck, middle, end) and a small
knob. Knob, neck, glass centre and crest are ONE straight axis in every view. Violet arcane glow inside the glass.

## v2 icons (owner 2026-11-30: no new idea approved for Mirri, so the ORIGINAL icons are the compositions)

| Slot | Name (kept) | What it does (code) | Icon (original composition kept) | Exact parts (code, `scripts/art/guides/mirri_icons_v3.py`) |
|---|---|---|---|---|
| P | Wishing Glass (was Afterimage; owner 2026-11-30) | each Q or E she casts herself has a 25% chance to bring one of her R (Copycat) cards to the hand | the ornate hand mirror on the diagonal, a vortex in the glass, light ribbons, shards flying out (`passive-mirror.png`) | glass + rim true ellipses, one straight crest-handle-knob axis, 7 identical kite shards |
| Q | Hex Palm | one enemy anywhere, magic damage | her open hand inside a glowing magic ring (`q-hex-palm.png`), now claw-free, anatomically correct, backlit | the ring: a true ellipse |
| E | Mirror Feast | the enemy opposite, magic damage + %max HP; she heals 40% of the damage | her hand reaching to the upper-right with three streams (`e-mirror-feast.png`); the claws and claw slashes become an open hand casting three straight beams of mirror light, life motes flowing back | 3 identical parallel beams, equal spacing |
| R | Copycat | copies the R of the enemy opposite and casts it at once as her own | her dark silhouette raising an open palm inside golden ribbons of copied magic (`r-copycat.png`) | none |

No rename: the four names already say what the skills do.

Icon rules applied (owner 2026-11-30): background ONE flat colour on all 4 icons, **#24123A** (deep violet), the effects' glow
over it; built in passes (forms -> materials -> light -> finish, 3 takes), each pass checked; nothing cut off; no claws.
Earlier new-idea attempts (diagonal shard stack, frontal hexagon, mirror+beam, mirrored flames) are kept in
`art/style-test/heroes/mirri/icons-v2/new-idea-pass/` and `old-pass/` but were not approved.
