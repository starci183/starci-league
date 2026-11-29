import type { Formula } from "./formula.ts";
import type { World } from "./host.ts";
import type { ChainLink, DamageType, LinkMod, Origin, Slot, StatusId, Unit } from "./types.ts";

/** Who a skill may be aimed at, Yu-Gi-Oh style: by count and side, not by lane (except "opposite"). */
export type TargetSpec =
  | { kind: "self" }
  | { kind: "opposite" }
  | { kind: "oneEnemy" }
  | { kind: "upToEnemies"; count: number }
  | { kind: "allEnemies" }
  | { kind: "oneAlly" }
  | { kind: "allAllies" };

/** Optional tiers of a skill (q0, q1, q2...): points an own cast earns, points per tier, highest tier. */
export type RankSpec = { pointsPerRank: number; maxRank: number };

/** The tools and facts a skill module receives when it resolves. A module changes the game only through these. */
export type CastContext = {
  world: World;
  caster: Unit;
  origin: Origin;
  skillId: string;
  /** The hero the skill belongs to, for log text: modules never read that hero's stats. */
  nativeHeroId: string | null;
  /** The tier to resolve at: the caster's own tier, or the owner's tier snapshot for a borrowed cast. */
  rank: number;
  targets: Unit[];
  /** Targets chosen for a skill cast through this one (a copy skill picks them when it is played). */
  innerTargets: Unit[];
  /** A formula's value against a target, with the borrow rules applied. */
  power: (formula: Formula, target?: Unit | null) => number;
  /** Deals damage; on a borrowed cast physical and magic become the caster's damage type. Returns the HP lost. */
  deal: (target: Unit, amount: number, type: DamageType) => number;
  heal: (target: Unit, amount: number) => number;
  shield: (target: Unit, amount: number) => void;
  status: (target: Unit, id: StatusId, turns: number) => void;
  addStack: (target: Unit, key: string, amount: number) => number;
  /** Kills a unit outright (executes). */
  execute: (target: Unit) => void;
  /** Units on the board, for skills that look around (the enemy opposite, allies...). */
  opposite: (unit: Unit) => Unit | null;
  /**
   * Casts another skill from inside this one as a copied cast, at the owner's rank snapshot. `amp` scales every amount
   * the copy deals, heals or shields (1 = unchanged), for copy skills that strengthen what they copy.
   */
  castCopied: (skillId: string, targets: Unit[], amp?: number) => void;
  /** The chain link this cast answers (a Quick answer), or null. */
  answered: ChainLink | null;
  /** Puts a modifier on the answered link: scale its damage, reflect a share back at its caster. No-op without one. */
  answer: (mod: Pick<LinkMod, "damageScale" | "reflect">) => void;
  log: (text: string) => void;
};

/** A skill as a self-contained module. It never looks up its hero: the context carries the caster. */
export type SkillModule = {
  id: string;
  slot: Slot;
  name: string;
  speed: "normal" | "quick";
  /**
   * Mana cost paid from the side's pool: a number, or computed when played from the caster and the chosen targets
   * (null = cannot be played now).
   */
  cost: number | ((world: World, caster: Unit, targets: Unit[]) => number | null);
  target: TargetSpec;
  ranks?: RankSpec;
  resolve: (ctx: CastContext) => void;
};
