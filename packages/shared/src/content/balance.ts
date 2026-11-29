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
    q0: 15, q1: 70, q2: 0.5,
    /** E Mirror Feast: e0 mana, damage {e1 + e2 × AP} + e3 × target max HP, heals e4 of the damage dealt. */
    e0: 30, e1: 70, e2: 0.6, e3: 0.08, e4: 0.4,
    /** R Copycat: costs the copied R's mana + r0. */
    r0: 20,
  },
  lirien: {
    stats: { maxHp: 330, ad: 60, ap: 0, armor: 29, mr: 36 },
    /** p1: extra damage per Prism on each skill hit, as a share of the target's max HP. */
    p1: 0.005,
    /** Q Shard Bolt: q0 mana, q1 shards (X,Y), each {q2 + q3 × AP}. */
    q0: 15, q1: 3, q2: 20, q3: 0.15,
    /** E Crystal Ward: e0 mana, the answered skill deals e1 of its damage, Lirien reflects e2 of it. */
    e0: 80, e1: 0.7, e2: 0.6,
    /** R Shardfall: r0 mana, {r1 + r2 × AP} + r3 per Prism on each enemy. */
    r0: 60, r1: 80, r2: 0.6, r3: 15,
  },
  valbrand: {
    stats: { maxHp: 450, ad: 75, ap: 0, armor: 36, mr: 30 },
    /** Q Silencing Strike: q0 mana, {q1 + q2 × AD}, Silence q3 turns. */
    q0: 0, q1: 20, q2: 0.9, q3: 1,
    /** E Iron Whirl: e0 mana, {e1 + e2 × AD}, heals e3 of the damage dealt. */
    e0: 0, e1: 15, e2: 0.8, e3: 0.4,
    /** R Vanguard's Verdict: r0 mana, true {r1 + r2 × target max HP}, × r3 on the enemy opposite. */
    r0: 0, r1: 60, r2: 0.12, r3: 2,
  },
  cinderclaw: {
    stats: { maxHp: 330, ad: 60, ap: 0, armor: 30, mr: 32 },
    /** Passive Scrap Shell: a Shell costs p1 less mana (floored at 0). */
    p1: 15,
    /** Q Flame Pipe: q0 mana, up to q1 enemies, each {q2 + q3 × AP} + q4 per Scrap. */
    q0: 15, q1: 3, q2: 20, q3: 0.25, q4: 1,
    /** E Magma Shell: e0 mana, shield {e1 + e2 × AP} + e3 per Scrap, burns e4 of the shield an attacker breaks. */
    e0: 30, e1: 60, e2: 0.6, e3: 4, e4: 0.3,
    /** R Eruption: r0 mana, mills r1 skill cards (X,Y), then {r2 + r3 × AP} + r4 per Scrap on every enemy. */
    r0: 60, r1: 3, r2: 80, r3: 0.6, r4: 4,
  },
  mordrek: {
    stats: { maxHp: 450, ad: 70, ap: 0, armor: 34, mr: 30 },
    /** Passive Grave Toll: a basic attack burns p1 cards (X,Y); p2 Souls per card burnt, p3 if it was a skill card;
     *  each Soul +p4 AD and +p5 max HP; dying loses p6 of the Souls. */
    p1: 1, p2: 1, p3: 2, p4: 1, p5: 5, p6: 0.5,
    /** Q Shovel Strike: q0 mana, burns q1 cards (X,Y), {q2 + q3 × AD}, heals q4 per Soul gained. */
    q0: 15, q1: 3, q2: 30, q3: 0.8, q4: 10,
    /** E Bury: e0 mana, burns e1 cards (X,Y), {e2 + e3 × AD}, Armor Shred e4 turns, shield e5 + e6 per Soul. */
    e0: 30, e1: 3.5, e2: 40, e3: 1, e4: 2, e5: 40, e6: 3,
    /** R Last Rites: r0 mana, burns r1 cards (X,Y), {r2 + r3 × AD} + r4 true per Soul; one more R card every r5 Souls. */
    r0: 60, r1: 5, r2: 80, r3: 1, r4: 3, r5: 25,
  },
  pyrra: {
    stats: { maxHp: 340, ad: 85, ap: 0, armor: 28, mr: 30 },
    /** Rattler: +p1 attack speed. Every Frenzy: +p2 damage on every hit (attacks and skills, both guns). Drum Cannon: a basic
     *  attack splashes p3 other enemies (X,Y) for p4 of it. Frenzy: +p5 (X,Y) per hit on an enemy under p6 HP, +p7 (X,Y) per
     *  kill; dying loses p8 of it. */
    p1: 0.6, p2: 0.02, p3: 2, p4: 0.5, p5: 1, p6: 0.5, p7: 3, p8: 0.5,
    /** Q, two forms by gun: q0 mana, {q1 + q2 × AD}; Rattle Burst (Rattler) splits it into q3 shots (X,Y); Drum Shell (Drum
     *  Cannon) splashes q4 others for q5. */
    q0: 15, q1: 40, q2: 0.6, q3: 3, q4: 2, q5: 0.5,
    /** E Double Barrel, Quick when Pyrra is shot (an attack or a skill aimed at her): e0 mana, the hit deals e1 of its damage,
     *  Pyrra fires back e2 of the full hit at the shooter (a Pyrra hit: Frenzy applies). */
    e0: 30, e1: 0.6, e2: 0.5,
    /** R Grand Finale: r0 mana, {r1 + r2 × AD} + r3 × target missing HP; Rattler: r4 instead of r3; Drum Cannon: splashes
     *  every other enemy for r5. */
    r0: 60, r1: 100, r2: 0.8, r3: 0.2, r4: 0.4, r5: 0.5,
  },
  aurelle: {
    stats: { maxHp: 320, ad: 60, ap: 0, armor: 28, mr: 34 },
    /** Passive Lumen Study: 1 Light per p1 mana her side spends; every Light +p2 damage on her skills; dying loses p3 of it. */
    p1: 5, p2: 1, p3: 0.5,
    /** Q Light Bind, Quick when Aurelle is targeted: q0 mana, {q1 + q2 × AP} on the one targeting her, shield {q3 + q4 × AP}. */
    q0: 15, q1: 40, q2: 0.5, q3: 50, q4: 0.4,
    /** E Lucent Orb: e0 mana, {e1 + e2 × AP}; from e3 Light it stuns e4 turns. */
    e0: 30, e1: 80, e2: 0.6, e3: 40, e4: 1,
    /** R Sunbeam: spend r0 to r1 mana in steps of r5; {r2 + r3 × AP} + r4 per mana spent. */
    r0: 40, r1: 120, r2: 70, r3: 0.7, r4: 1.6, r5: 10,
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
    q0: 15, q1: 45, q2: 0.5, q3: 0.05,
    /** E Spirit Swap: e0 mana, swaps lanes with another ally, then {e1 + e2 × AP} magic on the enemy opposite her new lane. */
    e0: 30, e1: 80, e2: 0.6,
    /** R Enthrall: r0 mana, {r1 + r2 × AP} magic, then Charm (no expiry): the prey deals r3 less to its charmer, the charmer
     *  heals r4 of the damage it deals to the prey. */
    r0: 60, r1: 180, r2: 0.7, r3: 0.4, r4: 0.2,
  },
  velothur: {
    stats: { maxHp: 330, ad: 60, ap: 0, armor: 28, mr: 30 },
    /** Passive Unravel: every ray adds 1 Unravel to the enemy hit; at p1 it spends p1 and bursts {p2 + p3 × AP} + p4 × the
     *  carrier's max HP true damage, then spreads p5 (X,Y, always < p1) to another random enemy; a dying carrier loses p6. */
    p1: 3, p2: 40, p3: 0.3, p4: 0.05, p5: 1, p6: 1,
    /** Q Splitting Ray: q0 mana, {q1 + q2 × AP} on the target, then q3 (X,Y) split rays on other enemies, {q4 + q5 × AP} each. */
    q0: 15, q1: 30, q2: 0.4, q3: 2, q4: 60, q5: 0.5,
    /** E Abyss Rift: e0 mana, up to e1 enemies; ray 1 {e2 + e3 × AP}, ray 2 e4 × missing HP (read after ray 1). */
    e0: 30, e1: 3, e2: 70, e3: 0.6, e4: 0.25,
    /** R Gaze of the Deep: r0 mana, r1 rays (X,Y) on random living enemies (repeats allowed), {r2 + r3 × AP} each. */
    r0: 60, r1: 10, r2: 25, r3: 0.2,
  },
  krillmaw: {
    stats: { maxHp: 340, ad: 77, ap: 0, armor: 28, mr: 28 },
    /** Passive Endless Appetite: +p1 Hunger (X,Y) each start of his side's turn on the board, +p2 when another hero dies; each
     *  Hunger: every basic attack hit deals p3 × target max HP + p4 more; Hunger gained × (1 + p5 × crit); dying: +p6, none lost. */
    p1: 1, p2: 1, p3: 0.005, p4: 2, p5: 2, p6: 3,
    /** Q Corroding Bubble: q0 mana, {q1 + q2 × AD}, Armor Shred q3 turns. */
    q0: 15, q1: 40, q2: 0.6, q3: 2,
    /** E Torrent Barrage: e0 mana, e1 turns of his side: every attack hit also hits every other enemy for e3 of it; each hit
     *  adds e2 × that enemy's max HP. */
    e0: 30, e1: 2, e2: 0.04, e3: 0.4,
    /** R Depth Charge: r0 mana, {r1 + r2 × AD} + (r3 + r4 per Hunger) × target max HP; a kill gives r5 Hunger (X,Y). */
    r0: 60, r1: 80, r2: 0.8, r3: 0.1, r4: 0.005, r5: 3,
  },
} as const;
