/**
 * Every number of every hero, in one place (the owner's balance table). Buff or nerf by changing a value here only.
 *
 * Names follow the old game's balance files: `p1, p2...` are the passive's numbers, `q0` / `e0` / `r0` the mana cost of Q / E / R,
 * then `q1, q2...` each number of that skill's text in order (docs/heroes/<id>.md lists what each one means). A count (cards,
 * shards, targets) is in X,Y units: the whole part is certain, the fraction is the chance of one more (`rollCount`).
 * Ratios are fractions: 0.6 = 60% of the stat.
 */
export const BALANCE = {
  mirri: {
    stats: { maxHp: 340, ad: 62, ap: 0, armor: 30, mr: 34 },
    /** p1: share of the Mirror a Q or E releases. */
    p1: 0.25,
    /** Q Hex Palm: q0 mana, damage {q1 + q2 × AP}. */
    q0: 15, q1: 125, q2: 0.5,
    /** E Mirror Feast: e0 mana, damage {e1 + e2 × AP} + e3 × target max HP, heals e4 of the damage dealt. */
    e0: 30, e1: 140, e2: 0.6, e3: 0.08, e4: 0.4,
    /** R Copycat: costs the copied R's mana + r0. */
    r0: 20,
  },
  lirien: {
    stats: { maxHp: 330, ad: 60, ap: 0, armor: 29, mr: 36 },
    /** p1: extra damage per Prism on each skill hit, as a share of the target's max HP. */
    p1: 0.005,
    /** Q Shard Bolt: q0 mana, q1 shards (X,Y), each {q2 + q3 × AP}. */
    q0: 15, q1: 3, q2: 36, q3: 0.15,
    /** E Crystal Ward: e0 mana, the answered skill deals e1 of its damage, Lirien reflects e2 of it. */
    e0: 80, e1: 0.7, e2: 0.6,
    /** R Shardfall: r0 mana, {r1 + r2 × AP} + r3 per Prism on each enemy. */
    r0: 60, r1: 95, r2: 0.6, r3: 15,
  },
  valbrand: {
    stats: { maxHp: 450, ad: 75, ap: 0, armor: 36, mr: 30 },
    /** Passive Steadfast: +p1 max HP, +p2 more per empty item slot (p3 slots, no items yet); Q and E deal +p4 per enemy lane
     *  without a living hero (all 5 lanes count, unopened and dead ones included). */
    p1: 0.03, p2: 0.02, p3: 3, p4: 0.03,
    /** Q Silencing Strike: q0 mana, {q1 + q2 × AD}, Silence q3 turns; at most q4 casts per turn. */
    q0: 0, q1: 35, q2: 0.9, q3: 1, q4: 2,
    /** E Iron Whirl: e0 mana, Quick when Valbrand is targeted, {e1 + e2 × AD} on the enemy opposite and e5 of it on up to e4
     *  other enemies, heals e3 of the total damage dealt; at most e6 casts per turn. */
    e0: 0, e1: 40, e2: 0.95, e3: 0.4, e4: 2, e5: 0.3, e6: 1,
    /** R Vanguard's Verdict: r0 mana, true {r1 + r2 × target max HP}, × r3 on the enemy opposite; at most r4 casts per turn. */
    r0: 0, r1: 60, r2: 0.12, r3: 2, r4: 1,
  },
  cinderclaw: {
    stats: { maxHp: 330, ad: 60, ap: 0, armor: 30, mr: 32 },
    /** Passive Scrap Shell: a Shell costs p1 less mana (floored at 0). */
    p1: 15,
    /** Q Flame Pipe: q0 mana, up to q1 enemies, each {q2 + q3 × AP} + q4 per Scrap. */
    q0: 15, q1: 3, q2: 40, q3: 0.25, q4: 1,
    /** E Magma Shell: e0 mana, shield {e1 + e2 × AP} + e3 per Scrap, burns e4 of the shield an attacker breaks. */
    e0: 30, e1: 85, e2: 0.6, e3: 4, e4: 0.3,
    /** R Eruption: r0 mana, mills r1 skill cards (X,Y), then {r2 + r3 × AP} + r4 per Scrap on every enemy. */
    r0: 60, r1: 3, r2: 80, r3: 0.6, r4: 4,
  },
  mordrek: {
    stats: { maxHp: 450, ad: 70, ap: 0, armor: 34, mr: 30 },
    /** Passive Grave Toll: a basic attack burns p1 cards (X,Y); p2 Souls per card burnt, p3 if it was a skill card;
     *  each Soul +p4 AD and +p5 max HP; dying loses p6 of the Souls. */
    p1: 1, p2: 1, p3: 2, p4: 1, p5: 5, p6: 0.5,
    /** Q Shovel Strike: q0 mana, burns q1 cards (X,Y), {q2 + q3 × AD}, heals q4 per Soul gained. */
    q0: 15, q1: 3, q2: 60, q3: 0.8, q4: 10,
    /** E Bury: e0 mana, burns e1 cards (X,Y), {e2 + e3 × AD}, Armor Shred e4 turns, shield e5 + e6 per Soul. */
    e0: 30, e1: 3.5, e2: 75, e3: 1, e4: 2, e5: 40, e6: 3,
    /** R Last Rites: r0 mana, burns r1 cards (X,Y), {r2 + r3 × AD} + r4 true per Soul; one more R card every r5 Souls. */
    r0: 60, r1: 5, r2: 185, r3: 1, r4: 2.5, r5: 25,
  },
  pyrra: {
    stats: { maxHp: 340, ad: 85, ap: 0, armor: 28, mr: 30 },
    /** Rattler: +p1 attack speed. Every Frenzy: +p2 damage on every hit (attacks and skills, both guns). Drum Cannon: a basic
     *  attack splashes p3 other enemies (X,Y) for p4 of it. Frenzy: +p5 (X,Y) per hit on an enemy under p6 HP, +p7 (X,Y) per
     *  kill; dying loses p8 of it. */
    p1: 0.6, p2: 0.02, p3: 2, p4: 0.5, p5: 1, p6: 0.5, p7: 3, p8: 0.5,
    /** Q, two forms by gun: q0 mana, {q1 + q2 × AD}; Rattle Burst (Rattler) splits it into q3 shots (X,Y); Drum Shell (Drum
     *  Cannon) splashes q4 others for q5. */
    q0: 15, q1: 65, q2: 0.6, q3: 3, q4: 2, q5: 0.5,
    /** E Double Barrel, Quick when Pyrra is shot (an attack or a skill aimed at her): e0 mana, the hit deals e1 of its damage,
     *  Pyrra fires back e2 of the full hit at the shooter (a Pyrra hit: Frenzy applies). */
    e0: 30, e1: 0.6, e2: 0.5,
    /** R Grand Finale: r0 mana, {r1 + r2 × AD} + r3 × target missing HP; Rattler: r4 instead of r3; Drum Cannon: splashes
     *  every other enemy for r5. */
    r0: 60, r1: 215, r2: 0.8, r3: 0.2, r4: 0.4, r5: 0.5,
  },
  aurelle: {
    stats: { maxHp: 320, ad: 60, ap: 0, armor: 28, mr: 34 },
    /** Passive Lumen Study: 1 Light per p1 mana her side spends; every Light +p2 damage on her skills; dying loses p3 of it. */
    p1: 5, p2: 1, p3: 0.5,
    /** Q Light Bind, Quick when Aurelle is targeted: q0 mana, {q1 + q2 × AP} on the one targeting her, shield {q3 + q4 × AP}. */
    q0: 15, q1: 50, q2: 0.5, q3: 50, q4: 0.4,
    /** E Lucent Orb: e0 mana, {e1 + e2 × AP}; from e3 Light it stuns e4 turns. */
    e0: 30, e1: 135, e2: 0.6, e3: 40, e4: 1,
    /** R Sunbeam: spend r0 to r1 mana in steps of r5; {r2 + r3 × AP} + r4 per mana spent. */
    r0: 40, r1: 120, r2: 150, r3: 0.7, r4: 1.7, r5: 10,
  },
  kaszhra: {
    stats: { maxHp: 320, ad: 80, ap: 0, armor: 28, mr: 28 },
    /** Passive Isolated Prey: at the start of her side's turn the enemy opposite is Isolated p6 turns with chance p1, +p2 if it
     *  has no shield and no buff, +p3 if it carries a debuff; her basic attack on an Isolated enemy deals +{p4 + p5 × AD}. */
    p1: 0.25, p2: 0.3, p3: 0.3, p4: 15, p5: 0.2, p6: 1,
    /** Q Leaf Reap: q0 mana, {q1 + q2 × AD} on the enemy opposite, +{q3 + q4 × AD} if it is Isolated. */
    q0: 15, q1: 40, q2: 0.6, q3: 30, q4: 0.4,
    /** E Pounce: e0 mana, Isolates one enemy e3 turns then {e1 + e2 × AD}; at most e4 times per turn. */
    e0: 30, e1: 80, e2: 1, e3: 1, e4: 1,
    /** R Leaf Veil, Quick when Kaszhra is targeted: r0 mana, dodges the link, Stealth r1 turns, Isolates the enemy opposite r2
     *  turns, a temporary Leaf Reap costing r3 mana; her own R card goes back into the top r4 cards of her deck. */
    r0: 50, r1: 1, r2: 1, r3: 0, r4: 5,
  },
  rinka: {
    stats: { maxHp: 340, ad: 70, ap: 0, armor: 28, mr: 30 },
    /** Passive Essence: +p1 Essence (X,Y) per basic attack card, per skill she casts and per lane change; every Essence +p2
     *  damage on Q, E, R, +p3 magic damage on each basic hit and +p4 attack speed; dying loses p5 of it. */
    p1: 1, p2: 2, p3: 1, p4: 0.03, p5: 0.5,
    /** Q Fan Gust: q0 mana, {q1 + q2 × AP} magic, then q3 × target missing HP as true damage. */
    q0: 15, q1: 110, q2: 0.5, q3: 0.05,
    /** E Spirit Swap: e0 mana, swaps lanes with another ally, then {e1 + e2 × AP} magic on the enemy opposite her new lane. */
    e0: 30, e1: 150, e2: 0.6,
    /** R Enthrall: r0 mana, {r1 + r2 × AP} magic, then Charm (no expiry): the prey deals r3 less to its charmer, the charmer
     *  heals r4 of the damage it deals to the prey. */
    r0: 60, r1: 285, r2: 0.7, r3: 0.4, r4: 0.2,
  },
  velothur: {
    stats: { maxHp: 330, ad: 60, ap: 0, armor: 28, mr: 30 },
    /** Passive Unravel: every ray adds 1 Unravel to the enemy hit; at p1 it spends p1 and bursts {p2 + p3 × AP} + p4 × the
     *  carrier's max HP true damage, then spreads p5 (X,Y, always < p1) to another random enemy; a dying carrier loses p6. */
    p1: 3, p2: 40, p3: 0.3, p4: 0.05, p5: 1, p6: 1,
    /** Q Splitting Ray: q0 mana, {q1 + q2 × AP} on the target, then q3 (X,Y) split rays on other enemies, {q4 + q5 × AP} each. */
    q0: 15, q1: 30, q2: 0.4, q3: 2, q4: 60, q5: 0.5,
    /** E Abyss Rift: e0 mana, up to e1 enemies; ray 1 {e2 + e3 × AP}, ray 2 e4 × missing HP (read after ray 1). */
    e0: 30, e1: 3, e2: 60, e3: 0.6, e4: 0.25,
    /** R Gaze of the Deep: r0 mana, r1 rays (X,Y) on random living enemies (repeats allowed), {r2 + r3 × AP} each. */
    r0: 60, r1: 10, r2: 25, r3: 0.2,
  },
  krillmaw: {
    stats: { maxHp: 340, ad: 77, ap: 0, armor: 28, mr: 28 },
    /** Passive Endless Appetite: +p1 Hunger (X,Y) each start of his side's turn on the board, +p2 when another hero dies; each
     *  Hunger: every basic attack hit deals p3 × target max HP + p4 more; Hunger gained × (1 + p5 × crit); dying: +p6, none lost. */
    p1: 1, p2: 1, p3: 0.005, p4: 2, p5: 2, p6: 3,
    /** Q Corroding Bubble: q0 mana, {q1 + q2 × AD}, Armor Shred q3 turns. */
    q0: 15, q1: 70, q2: 0.6, q3: 2,
    /** E Torrent Barrage: e0 mana, e1 turns of his side: every attack hit also hits every other enemy for e3 of it; each hit
     *  adds e2 × that enemy's max HP. */
    e0: 30, e1: 2, e2: 0.04, e3: 0.2,
    /** R Depth Charge: r0 mana, {r1 + r2 × AD} + (r3 + r4 per Hunger) × target max HP; a kill gives r5 Hunger (X,Y). */
    r0: 60, r1: 175, r2: 0.8, r3: 0.1, r4: 0.005, r5: 3,
  },
  zephyra: {
    stats: { maxHp: 350, ad: 67, ap: 0, armor: 28, mr: 29 },
    /** Passive Tailwind: every p1 Shield her side receives gives 1 Tailwind (no cap); each Tailwind: new Shields on her side
     *  +p2, her allies that still have a Shield +p3 attack speed; dying loses p4 of it. */
    p1: 150, p2: 0.06, p3: 0.08, p4: 0.5,
    /** Q Gale Burst: q0 mana, {q1 + q2 × AP} + q3 × her side's total Shield (not spent) magic, Stun {q4 + q5 × AP} turns (X,Y). */
    q0: 25, q1: 40, q2: 0.4, q3: 0.25, q4: 0.6, q5: 0.002,
    /** E Eye of the Storm (Quick when an ally is targeted): {e1 + e2 × AP} Shield on it, and Eye of the Storm: +AD and +AP equal
     *  to e3 × its current Shield while it has one. */
    e0: 25, e1: 90, e2: 0.6, e3: 0.3,
    /** R Sky Embrace (Quick when an ally is targeted): every ally gains {r1 + r2 × AP} Shield, then heals r3 of that Shield. */
    r0: 60, r1: 60, r2: 0.6, r3: 0.5,
  },
  seluna: {
    stats: { maxHp: 375, ad: 66, ap: 0, armor: 28, mr: 30 },
    /** Passive Starlight Grace: 1 Holy Light per p1 HP she restores to her side; every Light +p2 on the heals she gives; her
     *  side's basic attack, when the attacker still has more HP than its target, deals {p3 + p4 × AP} more; dying loses p5. */
    p1: 150, p2: 0.03, p3: 12, p4: 0.12, p5: 0.5,
    /** Q Falling Star: q0 mana, {q1 + q2 × AP} magic; if it dealt damage the caster heals {q3 + q4 × AP}. */
    q0: 15, q1: 75, q2: 0.5, q3: 30, q4: 0.3,
    /** E Life Exchange, Quick when an enemy targets exactly one other ally: e0 mana, the caster pays e1 HP (never below 1), the
     *  ally heals {e2 + e3 × AP}. */
    e0: 25, e1: 40, e2: 100, e3: 0.7,
    /** R Constellation Wish: r0 mana, every ally heals {r1 + r2 × AP}, × r4 for those under r3 of their max HP. */
    r0: 60, r1: 70, r2: 0.7, r3: 0.4, r4: 2,
  },
  solenne: {
    stats: { maxHp: 500, ad: 64, ap: 0, armor: 35, mr: 33 },
    /** Passive Dawnplate: +p1 of her base armor; every skill scales on armor (Dawn Riposte's temporary armor included). */
    p1: 0.25,
    /** Q Sunrise Bash: q0 mana, {q1 + q2 × armor} physical on the enemy opposite, Stun {q3 + q4 × armor} turns (X,Y). */
    q0: 20, q1: 20, q2: 0.8, q3: 1, q4: 0.004,
    /** E Dawn Riposte, Quick when Solenne is targeted: e0 mana, {e1 + e2 × armor} magic on the one targeting her, Stun
     *  {e3 + e4 × armor} turns (X,Y, so its link fizzles), and {e5 + e6 × armor} armor for e7 turns. */
    e0: 25, e1: 35, e2: 0.6, e3: 1, e4: 0.003, e5: 10, e6: 0.4, e7: 2,
    /** R Daybreak: r0 mana, {r1 + r2 × armor} magic on every enemy; only the enemy opposite is Stunned {r3 + r4 × armor} turns. */
    r0: 60, r1: 70, r2: 0.9, r3: 2, r4: 0.005,
  },
  borvik: {
    stats: { maxHp: 500, ad: 64, ap: 0, armor: 35, mr: 34 },
    /** Passive Frostmark · Twin Armor: an ally (not the placer) hitting a Frostmarked enemy Stuns it p1 turns and gives Borvik p2
     *  Twin Armor (his own mark); each enemy basic attack on Borvik +p3 Twin Armor; each Twin Armor +p4 armor and MR; dying loses p5. */
    p1: 1, p2: 2, p3: 1, p4: 1.5, p5: 0.5,
    /** Q Glacier Toss: q0 mana, {q1 + q2 × max HP} magic, Frostmark q3 turns. */
    q0: 25, q1: 65, q2: 0.1, q3: 2,
    /** E Bulwark (Quick when exactly one other ally is targeted): e0 mana, the link moves onto Borvik at e1 of its damage,
     *  shield {e2 + e3 × max HP + e4 × armor}, e5 Twin Armor. */
    e0: 25, e1: 0.6, e2: 40, e3: 0.06, e4: 0.5, e5: 2,
    /** R Avalanche: r0 mana, {r1 + r2 × max HP} magic on every enemy, Stun r3 turns on the enemy opposite, r4 on the others. */
    r0: 55, r1: 50, r2: 0.08, r3: 2, r4: 1,
  },
  sangrath: {
    stats: { maxHp: 420, ad: 74, ap: 0, armor: 30, mr: 29 },
    /** Passive Blood Price: +p1 × base AD × missing HP share; a basic attack pays p2 of current HP, then drains p3 (full HP) to
     *  p4 (no HP) of the damage dealt, linear in missing HP. Paying HP never goes below 1. */
    p1: 1, p2: 0.1, p3: 0.1, p4: 1,
    /** Q Crimson Cleave: q0 mana, pays q1 of current HP, {q2 + q3 × AD} + q4 × HP paid on the enemy opposite, drains p3 → p4. */
    q0: 0, q1: 0.2, q2: 20, q3: 0.9, q4: 1,
    /** E Blood Guard, Quick when targeted: e0 mana, pays e1 of current HP, {e2 + e3 × AD} + e4 × HP paid on the one targeting
     *  the caster, shield e5 of the damage dealt. */
    e0: 0, e1: 0.2, e2: 30, e3: 1, e4: 1, e5: 0.5,
    /** R Demon Rebirth: r0 mana, pays r1 of current HP, demon r2 turns with +r3 of AD; dying as a demon leaves r4 of max HP. */
    r0: 0, r1: 0.5, r2: 2, r3: 0.5, r4: 0.3,
  },
  noctua: {
    stats: { maxHp: 440, ad: 72, ap: 0, armor: 32, mr: 30 },
    /** Passive Owl Eyes: each enemy basic hit on Noctua misses with chance p1 (seeded rng). Provisional ("tính sau"). */
    p1: 0.2,
    /** Q Needle Thrust: q0 mana, {q1 + q2 × AD} physical on one enemy; + q3 × AD more if it is Lit (by anyone). */
    q0: 15, q1: 65, q2: 0.7, q3: 0.5,
    /** E Lantern Lure: e0 mana, one enemy is Lit: takes e1 more damage from whoever lit it, for e2 turns of its side. */
    e0: 25, e1: 0.3, e2: 2,
    /** R Moth Swarm: r0 mana, every enemy is Blind (next basic attack misses) for r1 turn of its side. */
    r0: 50, r1: 1,
  },
  malus: {
    stats: { maxHp: 380, ad: 62, ap: 0, armor: 32, mr: 33 },
    /** Passive Harvest: p1 Apples (X,Y) at the start of each own turn, no cap; once per own turn give 1 to another ally: it heals
     *  {p2 + p3 × its max HP} and loses one harmful status (crowd control first); dying loses p4 of the Apples. */
    p1: 1, p2: 25, p3: 0.04, p4: 1,
    /** Q Rootgrasp: q0 mana, {q1 + q2 × AP} magic, Stun {q3 + q4 × Apples held} turns (X,Y); the Apples are not spent. */
    q0: 20, q1: 40, q2: 0.4, q3: 0.4, q4: 0.1,
    /** E Blossom Ward (Quick when an ally is targeted): e0 mana, Bloom Shield {e1 + e2 × AP} on it; when it breaks, the one who
     *  broke it takes {e3 + e4 × AP} magic. */
    e0: 25, e1: 80, e2: 0.6, e3: 60, e4: 0.5,
    /** R Orchard Guardian: r0 mana, a Guardian tree (a token in the summon slot, r4 HP, no armor or MR) strikes r1 times (X,Y),
     *  once at the start of each own turn, {r2 + r3 × AP} magic on the enemy opposite Malus (else a random enemy), then withers. */
    r0: 60, r1: 2, r2: 145, r3: 0.6, r4: 120,
  },
  clasp: {
    stats: { maxHp: 500, ad: 64, ap: 0, armor: 34, mr: 33 },
    /** Passive Spare Parts: each card Clasp steals is 1 Part, +p1 armor and +p1 MR; dying loses p2 of the Parts. */
    p1: 2, p2: 0.5,
    /** Q Magnet Grab: q0 mana, steals 1 random card from the enemy hand, {q1 + q2 × armor + q3 × MR} magic on one enemy. */
    q0: 25, q1: 50, q2: 0.5, q3: 0.5,
    /** E Overload Clamp, Quick on an enemy skill card: e0 mana, negates and steals it, Stun {e1 + e2 × max HP} turns (X,Y). */
    e0: 30, e1: 1, e2: 0.0006,
    /** R Static Burst: r0 mana, {r1 + r2 × max HP} magic on every enemy, Silence {r3 + r4 × MR} turns (X,Y), r5 discards (X,Y). */
    r0: 60, r1: 40, r2: 0.1, r3: 1, r4: 0.003, r5: 2,
  },
  ravessa: {
    stats: { maxHp: 320, ad: 76, ap: 0, armor: 28, mr: 28 },
    /** Passive Fallen Blades: p1 Dagger cards (X,Y) in each own Standby Phase, no cap (a hand above the limit discards in the End Phase).
     *  A Dagger card: p2 mana, {p3 + p4 × AD} physical on one enemy; not a basic attack. */
    p1: 1, p2: 0, p3: 18, p4: 0.35,
    /** Q Blade Toss: q0 mana, {q1 + q2 × AD} physical on one enemy, then Ravessa gets q3 Dagger cards (X,Y). */
    q0: 20, q1: 35, q2: 0.55, q3: 1,
    /** E Shadow Step (Quick when the caster is targeted): e0 mana, swaps lanes with another ally, dodges the link aimed at her,
     *  then {e1 + e2 × AD} physical on the enemy opposite her new lane. */
    e0: 25, e1: 70, e2: 0.9,
    /** R Emerald Lotus (only after Ravessa played a Dagger this turn; borrowed casts skip it): r0 mana, up to r1 enemies,
     *  {r2 + r3 × AD} magic each, × r4 on the enemy opposite. */
    r0: 60, r1: 3, r2: 40, r3: 0.8, r4: 1.5,
  },
  brannoch: {
    stats: { maxHp: 460, ad: 74, ap: 0, armor: 33, mr: 30 },
    /** Passive Deep Notch: each hit cuts p1 Notches (X,Y); his basic attacks deal +p2 per Notch on the target; Notches bleed p3
     *  true damage each at the start of the carrier's turn. No cap; lost when the carrier dies. */
    p1: 1, p2: 3, p3: 4,
    /** Q Felling Arc: q0 mana, the enemy opposite takes {q1 + q2 × AD}, q3 more Notches (X,Y), he heals q4 per Notch on it. */
    q0: 15, q1: 40, q2: 1, q3: 2, q4: 6,
    /** E Timber Hook: e0 mana, one enemy is hooked opposite him, takes {e1 + e2 × AD} and is rooted e3 turns. */
    e0: 30, e1: 60, e2: 1, e3: 1,
    /** R Last Fell: r0 mana, true {r1 + r2 × AD + r3 × target max HP} + r4 per Notch, × (1 + r5 × the target's missing HP share);
     *  a kill sends the card back to the hand, otherwise it goes into the top r6 cards of the deck. */
    r0: 60, r1: 120, r2: 0.8, r3: 0.06, r4: 15, r5: 0.5, r6: 5,
  },
  tiffany: {
    stats: { maxHp: 340, ad: 60, ap: 0, armor: 28, mr: 32 },
    /** Passive Fan Love: p1 of every damage she deals heals her lowest-HP ally; every other living hero gives p2 Fan points at
     *  the start of each of her side's turns, plus p4 per turn of her current alive streak (no cap); dying loses p3 of them and
     *  resets the streak. */
    p1: 0.3, p2: 1, p3: 0.5, p4: 1,
    /** Q Encore Note: q0 mana, {q1 + q2 × AP} on one enemy, then it bounces to another enemy for q3 of it. */
    q0: 15, q1: 70, q2: 0.5, q3: 0.6,
    /** E Healing Ballad: e0 mana, {e1 + e2 × AP} on every enemy. */
    e0: 30, e1: 75, e2: 0.5,
    /** R Grand Concert: r0 mana, {r1 + r2 × AP} + r3 per Fan point on every enemy. */
    r0: 60, r1: 110, r2: 0.6, r3: 3,
  },
} as const;

/**
 * Every number of every item (content/items.ts, docs/ITEMS.md). Buff or nerf by changing a value here only.
 *
 * Same naming as the heroes: `stats` are the flat stats the item adds when worn (maxHp is the raw value: it counts
 * × RULES.itemScale.maxHp = 0.4 on the hero, law V2; attackSpeed 0.2 = +20%; crit 0.5 = 50% chance), then `p1, p2...` each
 * number of the item's effect text in order. Ratios and chances are fractions (0.15 = 15%); turns count the wearer's own turns.
 * Values are the old game's card-mode items (starci-league-2 `balance/items.json`, 01/11/2026).
 */
export const ITEM_BALANCE = {
  // ---- the 8 components (stats only; Tear's skill damage is its p1) ----
  "long-sword": { stats: { ad: 15 } },
  "oversized-rod": { stats: { ap: 30 } },
  "recurve-bow": { stats: { attackSpeed: 0.2 } },
  glove: { stats: { crit: 0.15 } },
  "chain-vest": { stats: { armor: 30 } },
  cloak: { stats: { mr: 30 } },
  "giants-belt": { stats: { maxHp: 80 } },
  /** p1: the wearer's skill damage +p1. */
  tear: { stats: {}, p1: 0.15 },

  // ---- Long Sword row ----
  /** No passive. */
  kiem_tu_than: { stats: { ad: 70 } },
  /** p1: share of the damage the wearer deals to enemies healed back. */
  sung_hextech: { stats: { ad: 35, ap: 40 }, p1: 0.15 },
  /** p1: attack speed gained per basic attack hit on an enemy hero, p2: cap of that bonus (kept through death). */
  cuong_dao: { stats: { ad: 35, attackSpeed: 0.3 }, p1: 0.05, p2: 1 },
  /** p1: armor of the target a critical hit ignores. */
  vo_cuc_kiem: { stats: { ad: 40, crit: 0.5 }, p1: 20 },
  /** p1: HP kept when the wearer would die (once per game). */
  ao_choang_bong_toi: { stats: { ad: 35, armor: 35 }, p1: 1 },
  /** p1: HP threshold crossed downward, p2: magic Shield gained, p3: cooldown in the wearer's turns. */
  dao_tim: { stats: { ad: 35, mr: 35 }, p1: 0.5, p2: 120, p3: 5 },
  /** p1: step of missing max HP, p2: AD per step (recomputed from missing HP). */
  sterak: { stats: { ad: 30, maxHp: 150 }, p1: 0.1, p2: 3 },
  /** p1: team mana per basic attack hit on an enemy hero, p2: chance of a free Q/E card, p3: chance of a free R card. */
  giao_shojin: { stats: { ad: 40 }, p1: 5, p2: 0.2, p3: 0.08 },

  // ---- Oversized Rod row ----
  /** p1: the wearer's total AP +p1. */
  mu_rabadon: { stats: { ap: 90 }, p1: 0.3 },
  /** p1: extra magic damage per basic attack hit, × AP. */
  nanh_nashor: { stats: { ap: 50, attackSpeed: 0.3 }, p1: 0.4 },
  /** No number: the wearer's skill hits crit with its crit chance (× RULES.critDamage). */
  gang_bao_thach: { stats: { ap: 55, crit: 0.5 } },
  /** p1: physical Shield on the wearer's first skill each turn. */
  vuong_mien: { stats: { ap: 50, armor: 40 }, p1: 60 },
  /** p1: turns of Grievous Wounds a damaging skill applies. */
  quy_thu: { stats: { ap: 50, mr: 35 }, p1: 1 },
  /** p1: Ashes burn per turn start of the target, × its max HP (magic), p2: turns of Ashes. */
  mat_na_liandry: { stats: { ap: 40, maxHp: 150 }, p1: 0.03, p2: 2 },
  /** p1: chance of a free Q/E card per skill the wearer casts, p2: chance of a free R card. */
  truong_truong_sinh: { stats: { ap: 60 }, p1: 0.2, p2: 0.08 },

  // ---- Recurve Bow row ----
  /** No number: the wearer's basic attack may pick any enemy (Taunt still applies). */
  dai_bac: { stats: { attackSpeed: 0.6 } },
  /** p1: more damage of attacks and skills on enemy heroes with higher max HP than the wearer. */
  diet_khong_lo: { stats: { attackSpeed: 0.3, crit: 0.5 }, p1: 0.25 },
  /** p1: less basic attack damage dealt to your heroes by the enemies in the wearer's lane and the two beside it. */
  tim_bang: { stats: { armor: 45, attackSpeed: 0.25 }, p1: 0.15 },
  /** p1: the hit in a row on one enemy hero in a turn that procs, p2 + p3 × AD: its extra true damage. */
  sat_thu_kraken: { stats: { attackSpeed: 0.3, mr: 35 }, p1: 3, p2: 40, p3: 0.3 },
  /** p1: extra physical damage per basic attack hit, × the wearer's max HP. */
  y_chi_titan: { stats: { maxHp: 200, attackSpeed: 0.3 }, p1: 0.04 },
  /** p1: team mana on the next basic attack hit after a skill, p2: chance of a free Q/E card per skill. */
  than_kiem_manamune: { stats: { ad: 35, attackSpeed: 0.25 }, p1: 15, p2: 0.2 },

  // ---- Sparring Gloves row ----
  /** p1: more damage of attacks and skills on enemy heroes at most, × the target's missing HP share. */
  ke_thu_thap: { stats: { ad: 40, crit: 0.5 }, p1: 0.5 },
  /** p1: share of max HP the wearer stands back up with, once per game. */
  giap_thien_than: { stats: { armor: 45, crit: 0.5 }, p1: 0.4 },
  /** p1: cooldown, in the wearer's turns, of the crowd control it cancels. */
  khan_giai_thuat: { stats: { mr: 45, crit: 0.5 }, p1: 3 },
  /** p1: max HP gained for good on the first critical hit of each turn. */
  tim_khong_than: { stats: { maxHp: 200, crit: 0.5 }, p1: 20 },
  /** p1: team mana per critical hit, p2: chance of a free Q/E card per critical hit. */
  ban_dong_hanh_luden: { stats: { ap: 45, crit: 0.5 }, p1: 10, p2: 0.15 },

  // ---- Chain Vest row ----
  /** p1 + p2 × armor: magic damage back to an enemy whose basic attack hits the wearer. */
  ao_choang_gai: { stats: { armor: 90 }, p1: 15, p2: 0.25 },
  /** p1: armor and MR per different enemy hero that damaged the wearer this turn (until the turn ends). */
  giap_gargoyle: { stats: { armor: 50, mr: 50 }, p1: 5 },
  /** p1: magic damage at your turn start to the enemies in the wearer's lane and the two beside it, × the wearer's max HP. */
  ao_choang_lua: { stats: { maxHp: 200, armor: 40 }, p1: 0.03 },
  /** p1: team mana at your turn start, p2: chance of a free Q/E card. */
  loi_the_ho_ve: { stats: { armor: 60 }, p1: 10, p2: 0.2 },

  // ---- Negatron Cloak row ----
  /** p1: heal at the end of your turn, × the wearer's max HP. */
  vuot_rong: { stats: { mr: 100 }, p1: 0.05 },
  /** p1: more damage the enemy opposite takes from the wearer's other allies. */
  khien_hu_vo: { stats: { maxHp: 200, mr: 50 }, p1: 0.15 },
  /** p1: team mana when an enemy skill hits the wearer, p2: chance of a free Quick card. */
  mu_thich_nghi: { stats: { mr: 60 }, p1: 10, p2: 0.25 },

  // ---- Giant's Belt / Tear ----
  /** p1: heal at your turn start if the wearer lost no HP in the enemy turn, × its max HP. */
  giap_warmog: { stats: { maxHp: 500 }, p1: 0.1 },
  /** p1: team mana when the wearer's skill heals or shields an ally (once per skill), p2: chance of a free Q/E card. */
  day_chuyen_chuoc_toi: { stats: { maxHp: 200 }, p1: 8, p2: 0.15 },
  /** p1: team mana regen at your turn start, p2: chance of a free Q/E card, p3: chance of a free R card. */
  bua_lam: { stats: {}, p1: 15, p2: 0.25, p3: 0.1 },
} as const;
