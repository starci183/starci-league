# Brannoch, the Woodcutter: art brief (v2, 2026-11-30)

Identity (from `final/card.jpg`): a big broad-shouldered woodcutter, about 35. Copper-red thick swept-back hair, a full
copper-red beard ending in two thick braids, each braid held by a gold ring stamped with a small fir-tree mark; green eyes,
a fierce grin; a thin pale scar across the left cheek and the bridge of the nose. Face in the Korean character-concept
manner (docs/ART.md 3): clean strong jawline under the beard, almond eyes, clear skin, polished, still rugged.

Outfit: a moss-green chunky-knit wool sweater with the sleeves pushed up; a grey wolf pelt over the RIGHT shoulder (the
wolf's head resting on the shoulder blade/chest side, eyes closed); a brown leather work apron with criss-cross stitching,
held by a leather strap over the left shoulder with a brass buckle and a round brass stud; a wide brown leather belt with a
square brass buckle, a leather pouch on the left hip; brown leather bracers over white-grey cloth wraps on both forearms;
dark brown trousers, heavy leather boots. Palette: forest green, ochre/brown leather, copper-red hair, grey fur, brass.

## The weapon (one rigid object: common/weapon.png, frame `scripts/art/guides/brannoch_weapon.py`)

ONE long-handled felling axe (`final/axe-master.png`): a straight ash haft 90 cm long, round, about 4 cm thick, a slightly
swollen butt knob; a dark forged steel head: flat square poll at the back, a long straight top line out to the toe, a
straight cutting edge 20 cm long running PARALLEL to the haft (the bit square to the haft), a curved beard sweeping back to
the eye. Wedge section: 5 cm thick at the eye, a thin bright honed bevel along the edge. The haft passes straight through
the eye; nothing bends. No runes, no gems, no second blade.

## v2 icon ideas (owner 2026-11-30: four ideas, four shape languages, the axe the subject of at most one)

| Slot | Name | What the skill does (game code) | Icon idea | Shape language |
|---|---|---|---|---|
| P | Momentum (Đà) (was Deep Notch) | (owner 2026-11-30: no more bleeding, "càng đánh càng lực") every attack or cast that hurts an enemy hero gives him Momentum; every Momentum makes all his damage hurt more | (owner) the axe lodged in a real felling notch: a V bite in the trunk (flat lower face, 45-degree upper face, straight apex, fresh pale wood, bark rim), the bit seated on the 45-degree face, 2-3 thin curled shavings, at most one thin trail; NO sap, no red, nothing like blood (refs: art/style-test/heroes/brannoch/icons-v2/p-reference.md; frame scripts/art/guides/brannoch_p_notch.py) | one hard diagonal into a vertical mass |
| Q | Felling Arc | one cleave on the foe opposite, adds Momentum and heals on it | (owner) ONE horizontal axe sweep: a blazing green-gold crescent on one flat perspective ellipse around the shoulders, the axe head huge at its leading end, haft one straight line | a sweeping flat crescent |
| E | Timber Hook | hook a foe from any lane into the lane facing him, damage, root | no axe: an iron timber hook yanked straight at the viewer, the claw huge in front, a taut chain of identical links in one straight line to the vanishing point, speed streaks converging on it | one straight line in depth (vanishing point) |
| R | Last Fell | true-damage felling blow that grows with his Momentum; back to the hand on a kill | no figure, no axe: a giant tree crashing down on a steep diagonal, cut through at the base, the cut glowing white-gold at the hinge, chips and leaves bursting | a falling mass rotating about a hinge |

Names: the passive is now Momentum (Đà) (owner, replaces Deep Notch); Felling Arc, Timber Hook, Last Fell kept.
Icon background (owner rule): one flat colour for all four, #1F3326 (deep forest green).
Process: frames by code were made first (scripts/art/guides/brannoch_{weapon,p,q,e,r}.py, icons-v2/<k>/<k>-guide.png + step1 sketches, all overlay PASS) but the owner then ruled that Codex composes each icon freely and boldly; the bold takes are icons-v2/<k>/<k>-bold-*.png, code only checks the symmetric parts inside them.
