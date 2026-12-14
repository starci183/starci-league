import type { Lane } from "../index.ts";
import type { Role } from "./rules.ts";

/** The two players. */
export type Side = "A" | "B";

/** The other side. */
export const otherSide = (side: Side): Side => (side === "A" ? "B" : "A");

/** How damage is mitigated: physical by armor, magic by magic resist, true not at all. */
export type DamageType = "physical" | "magic" | "true";

/** The base stats of a hero; AP is always 0 at base and only comes from items. */
export type Stats = {
  maxHp: number;
  ad: number;
  ap: number;
  armor: number;
  mr: number;
  /** 1 = 100%. Optional in hero data; the engine reads RULES.baseAttackSpeed when it is missing. */
  attackSpeed?: number;
  /** Critical strike chance, 0 to 1 (from items later; Krillmaw turns it into Hunger instead of damage). */
  crit?: number;
};

/** A status on a unit with the rounds it has left (turn ends count down). */
/** A status on a unit: its turns left, who applied it and with which skill (the client shows that skill's icon). */
export type Status = { id: StatusId; turns: number; sourceUid?: string; skillId?: string };

/** A status id. Statuses are content: each is defined by a plugin (`StatusDef`), the engine only reads their flags and hooks. */
export type StatusId = string;

/** A skill slot on a card. */
export type Slot = "Q" | "E" | "R";

/** The lane of a token: the side's summon slot, outside the five lanes (no lane-based lookup ever finds it). */
export const TOKEN_LANE = -1;

/**
 * A hero on the board: alive in a lane, or dead and waiting to respawn in the same lane. A token (a summon in the side's extra
 * summon slot, `token: true`, `lane: TOKEN_LANE`) is a unit too, but no hero: it has no passive, never acts, never counts for
 * lives, leaves the board when it dies, and may expire after `expiresTurns` of its side's turns.
 */
export type Unit = {
  uid: string;
  /** The hero id, or for a token the token kind (for log text and art only). */
  heroId: string;
  side: Side;
  lane: Lane | typeof TOKEN_LANE;
  role: Role;
  /** Native damage type of the hero's own attacks and the type borrowed skills convert to. */
  damageType: Exclude<DamageType, "true">;
  base: Stats;
  hp: number;
  /** Shield that absorbs any damage (white on the HP bar). */
  shield: number;
  /** Shield that absorbs only physical damage, before the plain Shield (yellow on the HP bar). */
  shieldPhysical?: number;
  /** Shield that absorbs only magic damage, before the plain Shield (blue on the HP bar). */
  shieldMagic?: number;
  statuses: Status[];
  /** Counters stored on this unit, keyed by name and owned by the plugin that writes them. Marks live on the unit that carries them. */
  stacks: Record<string, number>;
  /** The skill that last added to each stack, when a skill did (the client shows its icon); a passive's stacks have none. */
  stackSkills?: Record<string, string>;
  /** Round number in which a dead unit comes back; null while alive. */
  respawnRound: number | null;
  /** Whether this fighter has already had its opening roll this turn, including a miss. */
  cardlessUsed: boolean;
  /**
   * Whether this tank pulled an enemy skill this turn ("câu chiêu", owner 2026-12-02; see `playSkill`): set on the pull, cleared
   * at the start of its own side's turn like `cardlessUsed`. Absent = not used.
   */
  pullUsed?: boolean;
  /** A summon in the side's extra summon slot (see `summonToken`). */
  token?: boolean;
  /** A token's own turns left: its side's turn ends count down, at 0 it leaves the board. Absent = until it dies. */
  expiresTurns?: number;
  /** The unit that summoned the token. */
  ownerUid?: string;
  /** Item ids the hero wears (at most RULES.itemSlots); they stay through death and respawn (see `equipItem`). */
  items?: string[];
  /** Physical card ids, indexed by the same slots as items. */
  itemCardIds?: string[];
};

/** A card in a deck, hand or graveyard. */
export type Card =
  | {
      cid: string;
      kind: "skill";
      skillId: string;
      /** The hero that casts the card: the skill's owner, or the recycler for a Shell. */
      heroId: string;
      temp?: boolean;
      /** A temporary card that lasts until the end of this side's turn (a mage's card: the opponent's next turn). */
      tempUntil?: Side;
      /** A Shell: a graveyard card the hero recycled. Cast as `recycled` and vanishes after use. */
      shell?: boolean;
      /** A card taken from an enemy hand (Clasp): `heroId` is the thief, the skill stays native, cast as `stolen`. */
      stolen?: boolean;
      /** Mana this card costs less than its skill, floored at 0 (a Shell's discount, set by the hero that made it). */
      discount?: number;
      /**
       * Mana this card costs instead of its skill's cost (and of any chosen spend), when the skill is playable at all (a cost
       * function returning null still refuses it): the mage's temporary card, `RULES.mageTempCost` (owner, 2026-12-02).
       */
      fixedCost?: number;
      /** Scale of every amount the cast deals, heals or shields (the mage's temporary card: `RULES.mageTempPower`). Absent = 1. */
      power?: number;
    }
  | {
      cid: string;
      kind: "attack";
      /** A temporary attack card (the marksman's, owner 2026-12-02): never counts for the hand limit, vanishes after use. */
      temp?: boolean;
      /** The side whose End Phase removes it (the opponent: it lasts through the opponent's next turn). */
      tempUntil?: Side;
    }
  | { cid: string; kind: "spell"; spellId: string }
  | { cid: string; kind: "item"; itemId: string; passiveState?: Record<string, number> };

/** Whether a card is temporary (a skill or an attack card with `temp`): it never counts for the hand limit and vanishes. */
export const isTempCard = (card: Card): boolean => (card.kind === "skill" || card.kind === "attack") && !!card.temp;

/** One player's cards and counters. */
export type Player = {
  side: Side;
  /** Heroes picked for this game, in pick order; each is summoned once and then respawns. */
  roster: string[];
  deck: Card[];
  hand: Card[];
  grave: Card[];
  livesLost: number;
  /** The side's shared mana pool, paid by every hero's skills. */
  mana: number;
  turnsTaken: number;
  /** Cards, attacks and item equips this side has played in its current turn (a counter only: the step is `GameState.step`). */
  actsThisTurn: number;
  /**
   * Mana this side has paid from its pool (skills, spells, Quick answers, hero actions) since its current turn started; reset
   * at its turn start, and payments in the opponent's turn are not counted (Aurelle's Lucent Orb reads it, owner 2026-12-02).
   */
  manaSpentThisTurn: number;
  /** The hidden summon choice for this round, revealed when both sides have chosen. */
  pendingSummon: { heroId: string; lane: Lane } | null | undefined;
};

/**
 * Where a cast comes from: the hero's own card, a copy cast through another skill (Mirri R), a card taken from a hand,
 * or a card recycled from a graveyard (Cinderclaw's Shell: no crowd control).
 */
export type Origin = "own" | "copied" | "stolen" | "recycled";

/** One link of the chain: a played card waiting to resolve. */
export type ChainLink = {
  side: Side;
  casterUid: string;
  skillId: string;
  origin: Origin;
  /**
   * The units the link aims at, locked when it was put on the chain (owner 2026-12-05, "Khoá theo tướng"): a unit-target skill
   * (self, opposite, oneEnemy, upToEnemies, oneAlly) and an attack keep these units even after they move; area skills re-read.
   */
  targetUids: string[];
  /**
   * The enemy hero standing opposite the caster when the link was put on the chain (skills and attacks with a caster). It stays
   * "the hero in front" for this link after it moves (`inFront`), so a fighter's lane rule still lets the hit land.
   */
  frontUid?: string;
  /** Targets for a skill cast through this one (a copy skill picks the copied skill's targets when played). */
  innerTargetUids?: string[];
  /** Set when the link is a basic attack instead of a skill; `cardless` is a fighter's attack without a card. */
  attack?: { cardless: boolean };
  /** Mana chosen for a `spend` skill. */
  spent?: number;
  /** Scale of every amount the skill deals, heals or shields (the mage's temporary card's `power`); absent = 1. */
  amp?: number;
  /** Index of the link this one answers (the top of the chain when it was played); absent for the first link. */
  answers?: number;
  /** Changes a Quick answer put on this link before it resolves (see `LinkMod`). */
  mod?: LinkMod;
  /** The card played for this link (absent for a cardless attack); Clasp's Overload Clamp takes exactly that card. */
  cardCid?: string;
  /** A spell link: `skillId` is the spell id and `casterUid` is empty (a spell is played by the side, not a hero). */
  spell?: boolean;
  /**
   * A trigger link (`activateTrigger`): a passive's, a status's or an item's effect that chose its targets when it triggered
   * (a Standby trigger aimed at an enemy). `skillId` is the `TriggerDef` id, `casterUid` the unit whose effect it is.
   */
  trigger?: boolean;
  /**
   * A link pushed by content while the chain is resolving (`pushForcedAttack`): when it is on top after a link resolved, `pass`
   * stops resolving and gives both sides priority on it, so Quick answers fit (Noctua's Moonlit Ball).
   */
  window?: boolean;
};

/**
 * How an answer changes the link it answers: its damage is scaled, and once it has resolved a share of the damage it
 * would have dealt (before the scale) is dealt back to its caster by the answering unit, tagged with the answering skill.
 */
export type LinkMod = {
  damageScale: number;
  reflect: number;
  /** Opt-in: split damage removed before mitigation/Shield into this many skill hits instead of legacy reflect. Already rolled. */
  reflectShards?: number;
  byUid: string;
  bySkillId: string;
  /** The link is dodged: it does nothing. */
  negate?: boolean;
  /** The link's targets are replaced by the answering unit (it takes the hit, at `damageScale`, in place of its ally). */
  redirect?: boolean;
  /**
   * With `redirect`: the unit the link is redirected onto instead of the answering unit (Sylvaren's Leafstep pushes the hit onto
   * another ally). When it is no longer alive at resolution the link keeps its own targets, as for a fallen guard.
   */
  redirectUid?: string;
  /** Choose a living, targetable ally of the attacker at resolution; no ally leaves the original target unchanged. */
  redirectToOwnAlly?: boolean;
  /**
   * A partial dodge: these units are taken out of the link's targets (resolved from its target spec at resolution, so an
   * all-enemy skill still hits everyone else); the rest of the link resolves normally.
   */
  excludeUids?: string[];
};

/** Source stacks resolve in this order: passive/basic attacks, Q, then R. */
export type SlotMarkSource = "passive" | "Q" | "R";

/**
 * A delayed hit waiting on an enemy SLOT (a lane of the enemy side), not on a unit (Sylvaren's arrows, `placeSlotMark`). At the
 * start of the Standby Phase of its owner's side (`detonateSlotMarks`) it hits whoever then stands in that slot (the living enemy
 * hero in `lane`; a downed occupant: nothing) and is removed. Marks with the same source, owner, skill and damage type on a slot
 * sum into one wave; untagged marks keep their individual hits. Its owner dying does not remove it. Public: both players see it.
 */
export type SlotMark = {
  id: string;
  /** The unit that placed it (dealt from at detonation, even when it is dead by then). */
  ownerUid: string;
  /** The owner's side: the mark sits on the other side's slot and detonates in this side's Standby. */
  side: Side;
  lane: number;
  /** Damage before mitigation, fixed when the mark was placed (every scale of the cast already applied). */
  amount: number;
  type: DamageType;
  /** The skill (or passive) id the detonation is tagged with (client icon, VFX key). */
  skillId: string;
  /** Opts into source stacks; absent preserves independent detonation for existing callers. */
  source?: SlotMarkSource;
};

/** The phase of the game flow: the hidden summon of a round, the sides' turns, or the end of the game. */
export type Phase = "summon" | "main" | "over";

/**
 * The step of a side's turn while `phase` is "main" (docs/CARD_TEXT.md, Yu-Gi-Oh style): Draw Phase (the automatic draw,
 * mana, mage cards), Standby Phase ("Trong Standby Phase của bạn" effects, Pyrra's gun), Main Phase (normal cards, attacks,
 * items, hero actions), End Phase (statuses count down, temporary cards vanish). The Draw Phase never waits (owner,
 * 2026-12-10: no draw choice any more); "draw" is only left standing when its deck draw lost the game. A turn rests in
 * "standby" or "main" (and "end" while a discard is pending).
 */
export type TurnStep = "draw" | "standby" | "main" | "end";

/** The whole game, serialisable: the server keeps it and sends each player their view. */
export type GameState = {
  round: number;
  turn: Side;
  phase: Phase;
  /** The step of `turn`'s turn (see `TurnStep`); null outside a turn (the summon phase). */
  step: TurnStep | null;
  /**
   * The End-Phase discard (RULES.handLimit): `side` holds more lasting cards than the limit and must discard `count` of them
   * with `discardCards` before its turn passes. null when no discard is pending.
   */
  pendingDiscard: { side: Side; count: number } | null;
  openLanes: Lane[];
  players: Record<Side, Player>;
  units: Unit[];
  /** Delayed hits on enemy slots (see `SlotMark`); absent or empty when none waits. */
  slotMarks?: SlotMark[];
  chain: ChainLink[];
  /** The side that may act on the chain now; null when no chain is open. */
  priority: Side | null;
  /** Consecutive passes on the open chain; two in a row resolve it. */
  passes: number;
  rngSeed: number;
  nextId: number;
  log: string[];
  winner: Side | null;
};
