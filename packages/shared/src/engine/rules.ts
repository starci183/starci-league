/**
 * Every number of the game rules, in one place. The values are the V3 rules of the old game
 * (`starci-league-2/docs/LUAT_THE_BAI.md`) with the owner's changes noted inline.
 */
export const RULES = {
  /** Lives each side has; losing them all loses the game. */
  lives: 7,
  /** Cards in a fresh hand, dealt before the first summon. */
  startHand: 5,
  /**
   * Hand limit, Yu-Gi-Oh style (owner, 2026-11-30: "max 8 lá nếu không endphase phải discard"; was 10 with burn-on-draw):
   * drawing and receiving cards never burn; in its End Phase a side holding more lasting cards than this (temporary cards
   * never count) must discard down to it (`GameState.pendingDiscard`, `discardCards`) before the turn passes.
   */
  handLimit: 8,
  /** Cards drawn at the start of every turn except a side's first. */
  drawPerTurn: 1,
  /** Owner, 2026-11-29: from its second turn, a side receives one free basic-attack card every turn. */
  freeBasicEvery: 1,
  /** The first own turn that receives reward cards (owner, 2026-11-29: from turn 2). */
  rewardsFromTurn: 2,
  /** Owner, 2026-11-29: every this many turns a side also receives one item component or gold card. */
  rewardItemEvery: 3,
  // No attack limit (owner, 2026-11-29): attacks are bounded by cards, the fighter's cardless attack and attack speed.
  /** Rounds a dead hero waits before it respawns. Owner, 2026-11-29: 3 (was 2), so a winning team can sweep. */
  respawnRounds: 3,
  /**
   * Owner, 2026-11-30 (the game felt rushed): new heroes are summoned, and a new lane opens, only in these rounds; the other
   * rounds go straight to the card play (respawns still return on their own).
   */
  summonRounds: [1, 3, 6, 10, 15] as const,
  /** The order lanes open in, one per summon round: middle first, then outward. */
  laneOrder: [2, 1, 3, 0, 4] as const,
  /** Skill cards each hero brings into the deck. */
  skillCopies: { Q: 8, E: 8, R: 2 } as const,
  /**
   * Owner, 2026-11-30: each living mage gets one temporary skill card at the start of its side's turn, Q 60%, E 30%, R 10%;
   * it lasts until the end of the opponent's next turn (so it can also answer on the chain there).
   */
  mageTempOdds: { Q: 0.6, E: 0.3, R: 0.1 } as const,
  /** Basic-attack multiplier by role. */
  roleAttack: { fighter: 1, tank: 1, assassin: 2, marksman: 1.5, mage: 1, support: 1 } as const,
  /** A fighter's cardless attack: share of its basic attack, once per turn per fighter. */
  fighterCardlessMult: 0.66,
  /** Owner, 2026-11-29: one mana pool per side, shared by its heroes (numbers still to be tuned). */
  mana: { max: 200, start: 80, regen: 20 } as const,
  /** Attack speed 1 = 100%: one sure hit; every extra 100% is one more sure hit, the remainder is the chance of one more. */
  baseAttackSpeed: 1,
  /** Borrowed casts (copied or stolen) read AD and AP terms as the caster's adaptive power. */
  borrowAdaptive: true,
  /** Item slots of a hero (law V2: at most 3 items, kept through death). */
  itemSlots: 3,
  /** Item HP counts as written (owner, 2026-11-30: no ×0.4, the item numbers are already the card-mode ones). */
  itemScale: { maxHp: 1 } as const,
  /** A critical hit deals this many times its damage (old `RULES.critBase`). */
  critDamage: 2.25,
} as const;

/** A hero's role decides its basic attack and its card economy. */
export type Role = keyof typeof RULES.roleAttack;
