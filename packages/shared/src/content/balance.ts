/**
 * Every number of every hero, in one place (the owner's balance table). Buff or nerf by changing a value here only.
 *
 * Names follow the old game's balance files: `p1, p2...` are the passive's numbers, `q0` / `e0` / `r0` the mana cost of Q / E / R,
 * then `q1, q2...` each number of that skill's text in order (docs/heroes/<id>.md lists what each one means). A count (cards,
 * shards, targets) is in X,Y units: the whole part is certain, the fraction is the chance of one more (`rollCount`).
 * Ratios are fractions: 0.6 = 60% of the stat.
 */
export const BALANCE = {
  orrund: {
    stats: { maxHp: 500, ad: 64, ap: 0, armor: 35, mr: 34 },
    /** Mountain Core (locked 2026-12-05): refreshed each own Standby and on entry, team armor p1 + p3 x Orrund's base armor
     *  (stats + items, without his own aura bonus); his two neighbours at the refresh get p2 times it. */
    p1: 10, p2: 2, p3: 0.3,
    /** Núi Hút (locked 2026-12-05): q0 mana; for q1 enemy turn(s) the 3 enemies facing Orrund and his neighbours must basic-attack
     *  him (shared Khiêu Khích); he gains q2 x his base armor meanwhile. Refreshes, never stacks. */
    q0: 25, q1: 1, q2: 1,
    /** Vách Đá: e0 mana, reduce one answered physical hit by e1 + e2 × Orrund's base armor before mitigation. */
    e0: 25, e1: 80, e2: 1,
    /** Núi Lở: r0 mana, r1 own turns (X,Y), passive Armor multiplied by r2 (Armor only, no MR: owner 2026-12-05); caster cannot be Stunned. */
    r0: 60, r1: 2, r2: 3,
  },
  velvette: {
    stats: { maxHp: 360, ad: 60, ap: 0, armor: 30, mr: 34 },
    /** Lật Kèo: while alive, p1 chance each resolving enemy basic attack hits its own ally. */
    p1: 0.15,
    /** Đổi Vận: immediately spend up to q1 + q2 × AP enemy hand attack cards on their own allies (X,Y). */
    q0: 25, q1: 1, q2: 0.001,
    /** Đổi Hướng: redirect one enemy attack/single-target skill to one of its own allies. */
    e0: 25,
    /** Chầu Cuối: every enemy hero immediately makes r1 + r2 × AP basic attacks on its own allies (X,Y). */
    r0: 60, r1: 1, r2: 0.01,
  },
  mirri: {
    stats: { maxHp: 340, ad: 62, ap: 0, armor: 30, mr: 34 },
    /** Passive Wishing Glass: p1 R cards (X,Y) each time Mirri finishes casting her own Q or E (owner, 2026-12-02). */
    p1: 0.25,
    /** Q Hex Palm: q0 mana, damage {q1 + q2 × AP}. Cheap and light: played to fish for R (owner, 2026-11-30). */
    q0: 5, q1: 70, q2: 0.28,
    /** E Mirror Feast: e0 mana, damage {e1 + e2 × AP}, heals e4 of HP actually lost. Damage + healing equals Q before rounding. */
    e0: 10, e1: 50, e2: 0.2, e4: 0.4,
    /** R Copycat: costs the copied R's mana + r0. */
    r0: 20,
  },
  lirien: {
    stats: { maxHp: 330, ad: 60, ap: 0, armor: 29, mr: 36 },
    /** p1: flat bonus magic damage per Prism on each damaging skill hit (no cap). */
    p1: 2,
    /** Q Shard Bolt: q0 mana, q1 shards (X,Y), each {q2 + q3 × AP}. */
    q0: 25, q1: 3, q2: 36, q3: 0.15,
    /** E Crystal Ward: e0 mana, retains e1 damage; the blocked amount returns in e2 shards (X,Y). */
    e0: 25, e1: 0.67, e2: 3,
    /** R Shardfall: r0 mana, {r1 + r2 × AP} + r3 per Prism on each enemy. */
    r0: 60, r1: 95, r2: 0.6, r3: 15,
  },
  valbrand: {
    stats: { maxHp: 450, ad: 75, ap: 0, armor: 36, mr: 30 },
    /** Steadfast: each empty item slot grants p1 max HP and p2 AD; after a skill-free own turn,
     *  the next basic attack deals +p3 damage. Flat, consumed by that attack, never accumulated. */
    p1: 15, p2: 10, p3: 0.1,
    /** Q Silencing Strike: q0 mana, {q1 + q2 × AD}, Silence q3 turns; at most q4 casts per turn. */
    q0: 0, q1: 56, q2: 1.4, q3: 1, q4: 2,
    /** E Iron Whirl: e0 mana, Quick when targeted or on an empty own-turn chain; opposite only,
     *  {e1 + e2 × AD}, heals e3 of HP lost; at most e6 casts per turn. Q damage = E damage + full healing before rounding. */
    e0: 0, e1: 40, e2: 1, e3: 0.4, e6: 1,
    /** R Vanguard's Verdict: r0 mana, opposite only, true {r1 + r2 × empty-slot HP bonus + r3 × empty-slot AD bonus};
     *  at most r4 casts per turn. Borrowers without Steadfast get the base, not the original hero's bonuses. */
    r0: 0, r1: 120, r2: 0.8, r3: 3, r4: 1,
  },
  cinderclaw: {
    stats: { maxHp: 330, ad: 60, ap: 0, armor: 30, mr: 32 },
    /** Passive Scrap Shell (owner, 2026-12-05): his Draw Phase skill-pile card takes a Q/E skill card from his side's graveyard
     *  as a Shell instead of a new card. A Shell costs p1 less mana (floored at 0) and deals, shields and heals
     *  × (1 + p2 × Scrap). */
    p1: 25, p2: 0.02,
    /** Q Flame Pipe: q0 mana, creates q5 skill cards (X,Y) of his side's heroes in its graveyard first, then up to q1 enemies,
     *  each {q2 + q3 × AP} + q4 per Scrap. */
    q0: 15, q1: 3, q2: 30, q3: 0.25, q4: 1, q5: 1,
    /** E Magma Shell: e0 mana, creates e5 skill cards (X,Y) in the graveyard first, then shield {e1 + e2 × AP} + e3 per Scrap, burns e4 of
     *  the shield an attacker breaks. */
    e0: 30, e1: 65, e2: 0.6, e3: 3, e4: 0.3, e5: 1,
    /** R Eruption: r0 mana, creates r1 skill cards (X,Y) in the graveyard, then {r2 + r3 × AP} + r4 per Scrap on every enemy. */
    r0: 60, r1: 3, r2: 60, r3: 0.6, r4: 3,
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
    /**
     * Passive Lumen Study (owner, 2026-12-01): every p1 mana her side pays from the shared pool (leftover kept) gives her p2
     * Ability Power for good; dying keeps it ("vĩnh viễn"). The pool starts at 80 and refills only 5 a turn (RULES.mana), so a
     * side spends ~230 mana in a 30-turn game: ~90 AP by the end at 2 per 5 mana, about one big AP item. p2 1 would give
     * ~45 AP over a whole game, too little to be her identity. Each Sunbeam she casts teaches her 48 AP itself.
     */
    p1: 5, p2: 2,
    /**
     * Q Light Bind (v2, owner 2026-12-02), Quick at any time: q0 mana, {q1 + q2 × AP} magic on 1 enemy, then Root (Xích Chân)
     * q3 turns (X,Y) if it lives. Q and E are equal in power: Q 110 (83 after 32 MR, 20%) plus a Root that makes a pending
     * basic attack of the target miss; E alone 115, after a 45-mana team turn 160.
     */
    q0: 15, q1: 110, q2: 0.5, q3: 1,
    /**
     * E Lucent Orb (v2): e0 mana, {e1 + e2 × AP + e3 × M} magic on 1 enemy, M = mana her side paid since its turn started
     * (`Player.manaSpentThisTurn`, its own cost, Quick answers and Sunbeam included). The finisher of a turn the team pours mana
     * into: 115 alone (e0 25 counts), 160 after 45 more; no cap, the pool refills only 5 a turn so big turns are rare.
     */
    e0: 25, e1: 90, e2: 0.5, e3: 1,
    /**
     * R Sunbeam, the cardless button, once per own turn: a fixed r0 mana (owner: 120), {r2 + r3 × AP} magic on 1 enemy.
     * v2 (owner 2026-12-02): r2 300 → 260 so a mage stays under the marksmen: 303 at 48 AP (its own 120 mana teaches her 48
     * AP first), 230 after 32 MR = 55% of the 420-HP reference.
     */
    r0: 120, r2: 260, r3: 0.9,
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
    /** Passive Hồ Ly Lướt (owner, 2026-12-05; replaces the Essence stacks): a lane change gives one charge (never more than
     *  one); her next Q, E or R spends it for +p1 damage. 35%: one charged skill a round (~125-150 raw) adds about what Essence
     *  added to her two skills a round at rounds 3-6 (+36 → +72, mean ~54), and a charged R (285 → 385, 69% of the 420
     *  reference after MR) stays inside the R band's 70% top edge (docs/heroes/rinka.md). */
    p1: 0.35,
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
    q0: 25, q1: 150, q2: 0.6, q3: 2,
    /** E Torrent Barrage: e0 mana, e1 turns of his side: every attack hit also hits every other enemy for e3 of it; each hit
     *  adds e2 × that enemy's max HP. */
    e0: 30, e1: 2, e2: 0.01, e3: 0.1,
    /** R Depth Charge: r0 mana, {r1 + r2 × AD} + (r3 + r4 per Hunger) × target max HP; a kill gives r5 Hunger (X,Y). */
    r0: 60, r1: 175, r2: 0.8, r3: 0.1, r4: 0.005, r5: 3,
  },
  zephyra: {
    stats: { maxHp: 350, ad: 67, ap: 0, armor: 28, mr: 29 },
    /** Tailwind has no pool: shielded allies gain flat p3 attack speed. Broken Shields pass p4 to an adjacent ally;
     * each own Standby grants p5 flat Shield to the lowest-HP eligible ally. */
    p3: 0.08, p4: 0.25, p5: 15,
    /** Q Gale Burst: immediate q1 + q2 AP Shield, with no accumulated resource required. */
    q0: 25, q1: 120, q2: 0.6,
    /** E: same value as Q, Quick only against an enemy attack or single-target skill aimed at the chosen ally. */
    e0: 25, e1: 120, e2: 0.6,
    /** R Bao Loc: r1 + r2 AP Shield per ally; broken Shields pass 100% for r3 own turns. */
    r0: 60, r1: 70, r2: 0.6, r3: 2,
  },
  seluna: {
    stats: { maxHp: 375, ad: 66, ap: 0, armor: 28, mr: 30 },
    /** Each own Standby heals the lowest-current-HP eligible ally for p3, with no accumulated resource. */
    p3: 15,
    /** Q: q0 mana, heal q1 + q2 × missing HP at full strength from summon onward. */
    q0: 25, q1: 60, q2: 0.35,
    /** E: same heal/cost as Q, Quick to rescue an ally below e3 HP or threatened below it by the pending enemy link. */
    e0: 25, e1: 60, e2: 0.35, e3: 0.3,
    /** Full Moon: heal each ally r1 + r2 × missing HP;
     *  overhealing becomes uncapped Star Blood for r3 own-side turn ends. */
    r0: 60, r1: 70, r2: 0.35, r3: 2,
  },
  solenne: {
    stats: { maxHp: 500, ad: 64, ap: 0, armor: 35, mr: 33 },
    /** Passive Dawnlight (owner rework 2026-12-05): each allied hero hit on an enemy hero has p1 chance to Stun p2 turns, Solenne's
     *  own hits p1 x p4; only the first p5 hits of each cast or attack roll (Solenne's own: per target). A Stunned enemy hero takes
     *  +p3 x Solenne's max HP from every hit. */
    p1: 0.15, p2: 1, p3: 0.02, p4: 2, p5: 3,
    /** Q Sunrise Bash: Quick, q0 mana, a sure Stun of q1 turns (X,Y) on the opposite hero, no damage. */
    q0: 25, q1: 1,
    /** E Dawn Riposte: Quick against an attack/single-target skill aimed at the caster; e0 mana, e1 physical stabs on that link's
     *  caster, each e2 x the caster's max HP (each stab may roll the passive). */
    e0: 25, e1: 3, e2: 0.03,
    /** R Daybreak: r0 mana, r1 magic waves over every enemy hero, each r2 x the caster's max HP; no sure Stun (the passive rolls). */
    r0: 60, r1: 2, r2: 0.04,
  },
  borvik: {
    stats: { maxHp: 500, ad: 64, ap: 0, armor: 35, mr: 34 },
    /** Always carry p1 of enemy hits on allies in the two adjacent lanes; Q/R supersede this share. */
    p1: 0.2,
    /** Twin Armor: every landed hit grants p3 stacks, each +p4 armor and MR, uncapped; death loses p5 of the stacks. */
    p3: 1, p4: 1.5, p5: 0.5,
    /** Q Ice Wall (one other ally hero, any lane): q0 mana; shield {q1 + q2 × Borvik's Song Giáp now} on that ally until the next own
     *  turn. Each enemy hit it absorbs gives Borvik p3 Song Giáp. First pass, Q = E: 100 + 4 × 10 stacks = 140 (E saves 144 for 25 mana). */
    q0: 25, q1: 100, q2: 4,
    /** E Bulwark (Quick when exactly one other ally is targeted): e0 mana, the link moves onto Borvik at e1 of its damage,
     *  shield {e2 + e3 × max HP + e4 × armor} before the hit. No stacks just for casting. */
    e0: 25, e1: 0.6, e2: 40, e3: 0.06, e4: 0.5,
    /** R Ice Fortress: r0 mana; carry every enemy hit on another ally at r1 damage, HP floor 1 until next own turn. */
    r0: 55, r1: 0.5,
  },
  sangrath: {
    stats: { maxHp: 420, ad: 74, ap: 0, armor: 30, mr: 29 },
    /** Passive Blood Price: +p1 × base AD × missing HP share; a basic attack pays p2 of current HP, then drains p3 (full HP) to
     *  p4 (no HP) of the damage dealt, linear in missing HP. Paying HP never goes below 1. */
    p1: 1, p2: 0.1, p3: 0.1, p4: 1,
    /** Q Crimson Cleave: q0 mana, pays q1 of current HP, {q2 + q3 × AD} + q4 × HP paid on the enemy opposite, drains p3 → p4. */
    q0: 0, q1: 0.2, q2: 20, q3: 0.9, q4: 1,
    /** E Blood Guard, Quick when an enemy attack or single-target skill targets the caster: pays e1 of current HP,
     *  shields HP paid × [e5 + (e6 - e5) × missing HP share after payment], the passive's linear curve. No damage.
     *  Full HP: 138 Shield vs Q 139 through 32 armor; half HP: 123 vs 128. */
    e0: 0, e1: 0.2, e5: 1, e6: 4.2,
    /** R Demon Rebirth: r0 mana, pays r1 of current HP, demon r2 turns with +r3 of AD; dying as a demon leaves r4 of max HP. */
    r0: 0, r1: 0.5, r2: 2, r3: 0.5, r4: 0.3,
  },
  noctua: {
    stats: { maxHp: 440, ad: 72, ap: 0, armor: 32, mr: 30 },
    /**
     * Passive Owl Eyes (owner's kit of 2026-12-02): each enemy basic attack on Noctua is rolled when it joins the chain: dodged with
     * chance {p1 + p2 × AD} (no cap; 0.2 + 0.001 × 72 = 27%). A dodge counter-stabs the enemy opposite for {p3 + p4 × AD} physical
     * (20 + 0.3 × 72 = 42, a sting, not an attack). Each roll gives 1 temporary Q with chance p5 and 1 temporary E with chance p6
     * (X,Y units; start 1 = certain).
     */
    p1: 0.2, p2: 0.001, p3: 20, p4: 0.3, p5: 1, p6: 1,
    /**
     * Q Needle Thrust, Quick only after a dodge: q0 mana, the counter-stab gets {q1 + q2 × AD} more physical (50 + 0.9 × 72 = 115,
     * about 87 through 32 Armor; the stab itself is 32). Measured as damage, like every Q.
     */
    q0: 20, q1: 50, q2: 0.9,
    /**
     * E Night Glide, Quick only when Owl Eyes failed against the enemy opposite: e0 mana, the dodge becomes certain (e1 = 1) and the
     * counter-stab follows. Measured as damage prevented plus the stab: a 80-Attack hit is 61 through 32 Armor + the stab 32 = 93.
     */
    e0: 30, e1: 1,
    /**
     * R Moonlit Ball: r0 mana, the opposite enemy attacks her with every basic-attack card in its hand, one after another; each hit
     * on her adds r1 to her dodge chance for the rest of the ball. Utility R floor 50 (docs/BALANCE.md band 50-70).
     */
    r0: 50, r1: 0.1,
  },
  malus: {
    stats: { maxHp: 380, ad: 62, ap: 0, armor: 32, mr: 33 },
    /** Passive Harvest (no stockpile, owner 2026-12-02): reset to p1 = 1 Apple each own Standby; unused Apples expire at round end.
     *  The first crowd control an ally hero (Malus included) receives in a turn, while Malus is alive with an Apple, is eaten: 1 Apple, the
     *  status leaves, the ally heals {p2 + p3 × its max HP}; the enemy unit that applied it gets Pollen (Phấn Hoa) for p4 turns. */
    p1: 1, p2: 25, p3: 0.04, p4: 2,
    /** Q Bùng Phấn: q0 mana, {q1 + q2 × AP} magic on one enemy; a Pollen carrier loses the mark and is Silenced q3 turns (X,Y). */
    q0: 20, q1: 120, q2: 1.3, q3: 1,
    /** E Blossom Ward (Quick when an ally is targeted): e0 mana and 1 Apple, Bloom Shield {e1 + e2 × AP} on it; when it breaks, the one who
     *  broke it takes {e3 + e4 × AP} magic. Shares the round's only Apple with Harvest. At 0/100 AP, net HP after the lost
     *  43-HP Apple heal is about 92/190 versus Q's 91/189 against 32 MR (within 2%). */
    e0: 25, e1: 90, e2: 0.6, e3: 60, e4: 0.5,
    /** R Vườn Thiêng: r0 mana, a Guardian tree (a token in the summon slot, r2 HP, no armor or MR) for r1 own turns (X,Y): while
     *  it stands each crowd control an Apple eats bounces back onto the enemy that cast it (a bounced one never bounces again). */
    r0: 60, r1: 3, r2: 150,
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
    /** Passive Fallen Blades: any chain reaching link p1 grants p4 Jade Edge marks (X,Y), once per chain, kept through death;
     *  she holds at most p5 marks (owner 2026-12-05; gains beyond it are lost). Her next basic attack spends all marks for +p3
     *  physical damage each. Resolving a chain where she played a card at link p1+ still grants p2 lasting skill cards (X,Y),
     *  rolled with RULES.skillDrawOdds. */
    p1: 3, p2: 1, p3: 30, p4: 1, p5: 2,
    /** Q Blade Toss (Quick): q0 mana, {q1 + q3 × links below it on the chain + q2 × AD} physical on the enemy opposite her
     *  (proposed: q1 35 → 60, q2 0.55 → 0.8, q3 = bonus per link below). */
    q0: 20, q1: 60, q2: 0.8, q3: 30,
    /** E Shadow Step (Quick): e0 mana (proposed 25 → 30), she swaps lanes with her living ally opposite the chosen enemy and
     *  leaves a Shadow that negates the first enemy skill or attack landing on her before the end of the current turn. */
    e0: 30,
    /** R Emerald Lotus (Quick): only as chain link r3 or later; r0 mana, {r1 + r2 × AD} physical (2x on the enemy opposite her, owner 2026-12-03) on the enemy opposite her and
     *  on each enemy in the two lanes next to it. */
    r0: 60, r1: 40, r2: 0.8, r3: 3,
  },
  brannoch: {
    stats: { maxHp: 460, ad: 74, ap: 0, armor: 33, mr: 30 },
    /** Momentum: each landed attack/skill hit on the same opposite hero adds p1 (X,Y), uncapped; all damage +p2 per stack.
     *  Changing prey or being downed loses floor(p3 × Momentum). Owner-approved 2026-12-02; p1 1 -> 1.5 on 2026-12-03 (Momentum starts from round 2). */
    p1: 1.5, p2: 0.03, p3: 0.5,
    /** Q: opposite takes q1 + q2 × AD, then heal q4 per remaining Momentum (including this hit). */
    q0: 25, q1: 76, q2: 1, q4: 1,
    /** E: opposite takes e1 + e2 × AD, Root e3 turns and cannot change lanes for 1 turn. */
    e0: 25, e1: 40, e2: 1, e3: 1,
    /** R: opposite takes true r1 + r2 × AD + r4 × Momentum. An own kill returns the card; otherwise it stays in the grave. */
    r0: 60, r1: 150, r2: 0.8, r4: 6,
  },
  tiffany: {
    stats: { maxHp: 340, ad: 60, ap: 0, armor: 28, mr: 32 },
    /** Passive Fan Love: p1 of every damage she deals to an enemy heals her lowest-%HP damaged ally (owner, 2026-12-05: the
     *  Fan stacks and the turn streak are gone; only the heal stays). */
    p1: 0.3,
    /** Q Encore Note: q0 mana, {q1 + q2 × AP} on one enemy, then it bounces to another enemy for q3 of it. */
    q0: 15, q1: 70, q2: 0.5, q3: 0.6,
    /** E Healing Ballad: e0 mana, {e1 + e2 × AP} on every enemy. */
    e0: 30, e1: 75, e2: 0.5,
    /** R Grand Concert: r0 mana, {r1 + r2 × AP + r3 × her OTHER living allies, counted when it resolves} on every enemy
     *  (owner, 2026-12-05; was r1 110 + 3 per Fan point). r1 110 → 140, r3 3/Fan → 45/ally: with 1 ally (the 2v2 rounds 5-11)
     *  it is 185, between the old round-5 and round-6 values (176, 203); alone 140, a full side of 4 allies 320. */
    r0: 60, r1: 140, r2: 0.6, r3: 45,
  },
  sylvaren: {
    /** A marksman like Pyrra and Krillmaw, a little more AD (his damage is late and dodgeable), a little less HP. */
    stats: { maxHp: 330, ad: 82, ap: 0, armor: 28, mr: 30 },
    /** Passive Seedling Arrows: every mark HE places (basic attack, Q, E, R) carries p1 × its damage (owner, 2026-11-30: "bắn chậm
     *  nhưng sát thương tăng 30%"): the price of a shot that lands a turn late and can be dodged. */
    p1: 1.3,
    /** Q Thornshot: q0 mana, a mark of {q1 + q2 × AD} on the slot of one enemy hero. Bigger than Pyrra's Q (65 + 0.6 × AD): it lands a
     *  turn late and moving out of the slot dodges it. */
    q0: 25, q1: 115, q2: 0.8,
    /** E Leafstep: swap with a chosen ally, who receives e1 of the answered hit; trap the attacker's slot with one passive arrow.
     *  At 82 AD / 32 armor, Q = 178 HP; E = 121 trap + 56 saved against the standard 140 true hit (within 1%). */
    e0: 25, e1: 0.6,
    /** R Verdant Volley: r0 mana, one {r1 + r2 × AD} R-source mark in each opposite/adjacent slot; no control effects. */
    r0: 60, r1: 120, r2: 0.7,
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
