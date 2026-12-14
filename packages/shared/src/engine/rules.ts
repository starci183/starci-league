/**
 * Every number of the game rules, in one place. The values are the V3 rules of the old game
 * (`starci-league-2/docs/LUAT_THE_BAI.md`) with the owner's changes noted inline.
 */
export const RULES = {
  /** Chain response timing is independent of the cards in hand (match UX 4.3). */
  chainAnswer: { playerSeconds: 5, botMs: 1500 },
  /** Lives each side has; losing them all loses the game. */
  lives: 7,
  /** Cards in a fresh hand, dealt before the first summon. */
  startHand: 5,
  /**
   * Hand limit, Yu-Gi-Oh style (owner, 2026-11-30: "max 8 lá nếu không endphase phải discard"; was 10 with burn-on-draw;
   * owner, 2026-12-02: 6, was 8): drawing and receiving cards never burn; in its End Phase a side holding more lasting cards
   * than this (temporary cards never count) must discard down to it (`GameState.pendingDiscard`, `discardCards`) before the
   * turn passes.
   */
  handLimit: 6,
  /**
   * The Draw Phase (owner, 2026-12-10: automatic, no choice; it replaced the 2026-12-02 choice between "a skill card plus a
   * basic attack" and "2 deck cards", which replaced "draw 1 per turn"). Every turn except a side's first, the side draws
   * `deckDraw` card from its deck (running out of deck on this draw still loses) AND 1 card of the skill pile: with
   * `skillPileSkillChance` 1 lasting skill card of one of its own living heroes on the board (the hero picked uniformly among
   * those with a card slot, its slot rolled with `skillDrawOdds`), else 1 lasting basic-attack card (both created: the deck
   * holds neither). No living hero with a card slot = the basic attack.
   */
  deckDraw: 1,
  /** The share of skill cards in the Draw Phase skill pile (owner, 2026-12-10: 50% skill card, 50% basic attack). */
  skillPileSkillChance: 0.5,
  /** Odds of the slot of a Draw-Phase skill card (owner, 2026-12-02); a cardless slot gives its share to the others. */
  skillDrawOdds: { Q: 0.4, E: 0.4, R: 0.2 } as const,
  // No reward cards (owner, 2026-11-30: "bỏ cơ chế thưởng đi"): the free basic attack every turn and the item or gold card
  // every 3 turns are gone; items come only from the deck, skill cards and attacks from the Draw Phase skill pile (owner,
  // 2026-12-10). There is no gold card any more (combining needs none).
  // No attack limit (owner, 2026-11-29): attacks are bounded by cards, the fighter's cardless attack and attack speed.
  /** Rounds a dead hero waits before it respawns. Owner, 2026-11-29: 3 (was 2), so a winning team can sweep. */
  respawnRounds: 3,
  /**
   * New heroes are summoned, and a new lane opens, only in these rounds; the other rounds go straight to the card play
   * (respawns still return on their own). Owner, 2026-11-30: 1, 5, 12, 21, 30 (was 1, 3, 6, 10, 15: still too rushed).
   */
  summonRounds: [1, 5, 12, 21, 30] as const,
  /** The order lanes open in, one per summon round: middle first, then outward. */
  laneOrder: [2, 1, 3, 0, 4] as const,
  // No skill cards in the deck any more (owner, 2026-12-02; was `skillCopies` Q 8, E 8, R 2 per hero): skill cards are
  // created by the Draw Phase skill pile, the mage's temporary card and the support's summon cards.
  /**
   * Owner, 2026-12-02: each living mage gets one temporary Q/E card at the start of its side's turn (no R).
   * Preserve the previous Q:E weighting of 2:1;
   * it lasts until the end of the opponent's next turn (so it can also answer on the chain there).
   */
  mageTempOdds: { Q: 2 / 3, E: 1 / 3, R: 0 } as const,
  /**
   * Owner, 2026-12-02: the mage's temporary card costs this much mana instead of its skill's cost (a skill that is not
   * playable now, cost function null, stays unplayable) ...
   */
  mageTempCost: 0,
  /** ... and everything it deals, heals or shields is scaled to this share (owner, 2026-12-02). Statuses are unchanged. */
  mageTempPower: 0.7,
  /**
   * Owner, 2026-12-02: each living marksman gives its side one temporary basic-attack card at the start of its side's turn
   * (right after the mage's cards). Any hero may play it like any attack card; it never counts for the hand limit, vanishes
   * after use and at the end of the opponent's next turn.
   */
  marksmanTempAttack: 1,
  /**
   * Owner, 2026-12-02, "câu chiêu": once per turn (reset at its own side's turn start) a living, targetable tank takes onto
   * itself an enemy single-target skill (`oneEnemy`) played on an ally in a lane next to its own. Not area skills, not
   * spells, not basic attacks (`playSkill`).
   */
  tankPull: true,
  /**
   * A support summoned for the first time brings 1 Q and 1 E card of its own (created: the deck holds no skill cards), and
   * with this chance also 1 R card (owner, 2026-12-02).
   */
  supportRChance: 0.2,
  /** Basic-attack multiplier by role. */
  roleAttack: { fighter: 1, tank: 1, assassin: 2, marksman: 1.5, mage: 1, support: 1 } as const,
  /** Roll once per eligible fighter at the start of its own turn. */
  fighterOpeningChance: 0.5,
  /** One mana pool per side, shared by its heroes. Owner, 2026-11-30: +5 per turn (was +20), so mana is a real choice. */
  mana: { max: 200, start: 80, regen: 5 } as const,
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
  /**
   * A deck (owner, 2026-11-30: "mỗi user dc xếp 10 deck, vô trận chọn 1 deck"): the cards a side brings, spells and item
   * components only (owner, 2026-12-02: no basic attacks and no skill cards; owner, 2026-12-10: still no basic attacks, the
   * 2026-12-09 "attacks in the deck" change is reverted: the Draw Phase skill pile gives them). Exactly `size` cards, at
   * most `maxCopies` of any one spell or item (`validateDeck`).
   */
  deck: { size: 40, maxCopies: 3 } as const,
} as const;

/** A hero's role decides its basic attack and its card economy. */
export type Role = keyof typeof RULES.roleAttack;
