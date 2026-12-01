# Krillmaw: art brief

Identity (`final/card.jpg`): an orange-red shrimp marksman, cream belly plates, big round stalked eyes, long red antennae,
a pink coral sprig on the head, brass bands and rivets on the shell, a fan tail.

## The weapon: the water gun

His right claw hardened into a brass-banded **water cannon** (owner: he shoots a water gun). A rigid object with ONE straight
barrel axis from the wrist knuckle to the muzzle: a barrel of glossy shell plates, 3 identical brass bands at equal spacing
(4 rivets each), a thick brass muzzle lip round a dark bore, and the two pincer fingers (one shape mirrored: fixed finger
above, movable finger below) opening like jaws round the muzzle. The frame is computed in
`scripts/art/guides/krillmaw_lib.py` (gun units in cm); every piece projects that same object.

Water by physics: transparent and refractive, bright specular highlights, droplets round, a jet is one straight (or
ballistic) path. Hue family: coral orange-red shell, brass, aqua-blue water.

## v2 icon ideas (2026-11-30)

Four ideas from what each skill does (`cocos/assets/scripts/shared/content/heroes/krillmaw.ts`), four shape languages; the gun
is the subject of one icon only (E, the attack-like skill). Names kept: each still fits.

| Slot | Name | What it does | Icon idea | Shape language |
|---|---|---|---|---|
| P | Endless Appetite | Hunger every turn and every death, never lost; each Hunger makes his hits eat a share of the target's max HP | a dark maw between two mirrored mandibles drinking in three identical spiral currents of glowing krill motes and bubbles | radial spiral inward |
| Q | Corroding Bubble | a hit plus Shred (armour reduced) | one big glowing acid bubble slamming into a steel shield-plate, the metal pitted and melting where it touches | a round sphere on a diagonal |
| E | Torrent Barrage | for 2 turns every attack also hits every other enemy | Krillmaw as a dark backlit silhouette (aqua rim light) firing his sprayer claw: one straight jet that splits into five straight streams fanned evenly | a diagonal fan |
| R | Depth Charge | one huge hit by the target's max HP, Hunger if it kills | a brass-banded depth-charge canister sinking nose-down, bubbles rising straight above it | a vertical drop |

Owner rules applied (2026-11-30): Codex sketches then paints each icon, composed freely and boldly; nothing cut off by the
frame; ONE flat background colour **#10293A** on all four icons; code then makes the symmetric parts exact (P: mandibles
mirrored, the 3 water arms one unit at 0/120/240 degrees; E: 5 streams evenly fanned) and measures them.
