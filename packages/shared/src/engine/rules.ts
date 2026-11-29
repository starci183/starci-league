/**
 * Every number of the game rules, in one place. The values are the V3 rules of the old game
 * (`starci-league-2/docs/LUAT_THE_BAI.md`) with the owner's changes noted inline.
 */
export const RULES = {
  /** Lives each side has; losing them all loses the game. */
  lives: 7,
  /** Cards in a fresh hand, dealt before the first summon. */
  startHand: 5,
  /** Hand limit; a card drawn above it is burnt to the graveyard. */
  handLimit: 10,
  /** Cards drawn at the start of every turn except a side's first. */
  drawPerTurn: 1,
  /** From a side's second turn, it receives one free basic-attack card every turn. */
  freeBasicEvery: 1,
  /** Attacks a side may make per turn, across all its heroes. */
  attackLimit: 3,
  /** Rounds a dead hero waits before it respawns. Owner, 2026-11-29: 3 (was 2), so a winning team can sweep. */
  respawnRounds: 3,
  /** The order lanes open in, one per round: middle first, then outward. */
  laneOrder: [2, 1, 3, 0, 4] as const,
  /** Skill cards each hero brings into the deck. */
  skillCopies: { Q: 8, E: 8, R: 2 } as const,
  /** Basic-attack multiplier by role. */
  roleAttack: { fighter: 1, tank: 1, assassin: 2, marksman: 1.5, mage: 1, support: 1 } as const,
  /** A fighter's cardless attack: share of its basic attack, once per turn per fighter. */
  fighterCardlessMult: 0.66,
  /** Mage mana: maximum, starting value and regeneration at the start of each own turn. */
  mage: { max: 100, start: 100, regen: 10 } as const,
  /** Borrowed casts (copied or stolen) read AD and AP terms as the caster's adaptive power. */
  borrowAdaptive: true,
} as const;

/** A hero's role decides its basic attack and its card economy. */
export type Role = keyof typeof RULES.roleAttack;
