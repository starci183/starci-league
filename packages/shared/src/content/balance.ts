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
} as const;
