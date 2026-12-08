import type { Formula } from "./formula.ts";
import type { ShieldKind } from "./combat.ts";
import type { World } from "./host.ts";
import type { ChainLink, DamageType, LinkMod, Origin, Slot, SlotMarkSource, StatusId, Unit } from "./types.ts";

/**
 * Who a skill may be aimed at, Yu-Gi-Oh style: by count and side, not by lane (except "opposite"). Unit kinds (self, opposite,
 * oneEnemy, upToEnemies, oneAlly) lock their units when the link is put on the chain; area kinds (oppositeAndAdjacent, allEnemies,
 * allAllies) are re-read at resolution (owner 2026-12-05, "Khoá theo tướng": see docs/ENGINE.md, Targeting).
 */
export type TargetSpec =
  | { kind: "self" }
  | { kind: "opposite" }
  /** The enemy heroes in the caster's lane and the two lanes next to it (each that holds one): picked by the engine, no choice. */
  | { kind: "oppositeAndAdjacent" }
  | { kind: "oneEnemy" }
  | { kind: "upToEnemies"; count: number }
  | { kind: "allEnemies" }
  | { kind: "oneAlly" }
  | { kind: "allAllies" };

/** The tools and facts a skill module receives when it resolves. A module changes the game only through these. */
export type CastContext = {
  world: World;
  caster: Unit;
  origin: Origin;
  skillId: string;
  /** The hero the skill belongs to, for log text: modules never read that hero's stats. */
  nativeHeroId: string | null;
  targets: Unit[];
  /** Targets chosen for a skill cast through this one (a copy skill picks them when it is played). */
  innerTargets: Unit[];
  /** A formula's value against a target, with the borrow rules applied. */
  power: (formula: Formula, target?: Unit | null) => number;
  /** Deals damage; on a borrowed cast physical and magic become the caster's damage type. Returns the HP lost. */
  deal: (target: Unit, amount: number, type: DamageType) => number;
  /** Heals through `healUnit` (every `beforeHeal`, then the `healed` event). Returns the HP restored. */
  heal: (target: Unit, amount: number) => number;
  /** Shields through `shieldUnit` (every `beforeShield`, then the `shielded` event). Returns the Shield added. */
  shield: (target: Unit, amount: number, kind?: ShieldKind) => number;
  status: (target: Unit, id: StatusId, turns: number) => void;
  addStack: (target: Unit, key: string, amount: number) => number;
  /** Kills a unit outright (executes). */
  execute: (target: Unit) => void;
  /** Units on the board, for skills that look around (the enemy opposite, allies...). */
  opposite: (unit: Unit) => Unit | null;
  /**
   * "The hero in front" this cast locked (owner 2026-12-05, "Khoá theo tướng"): the enemy hero that stood opposite the caster when
   * the link was put on the chain, still alive, wherever it stands now; for a copied cast (no link of its own) the one opposite
   * now. null when none.
   */
  front: Unit | null;
  /** Whether `target` is `front` or the hero opposite the caster now: a fighter's "only the hero in front" rule. */
  inFront: (target: Unit) => boolean;
  /**
   * Casts another skill from inside this one as a copied cast. `amp` scales every amount
   * the copy deals, heals or shields (1 = unchanged), for copy skills that strengthen what they copy.
   */
  castCopied: (skillId: string, targets: Unit[], amp?: number) => void;
  /** Mana the player chose to spend on a `spend` skill (0 for other skills). */
  spent: number;
  /** The chain link this cast answers (a Quick answer), or null. */
  answered: ChainLink | null;
  /**
   * Puts a modifier on the answered link: scale damage, reflect a share (or blocked damage as `reflectShards` hits), negate, redirect, or
   * `exclude` some units from its targets (a partial dodge: the rest of the link still lands). No-op without one.
   */
  answer: (
    mod: Pick<LinkMod, "damageScale" | "reflect" | "reflectShards" | "redirectToOwnAlly"> & { negate?: boolean; redirect?: boolean; redirectTo?: string; exclude?: string[] },
  ) => void;
  /**
   * Puts a delayed hit on the slot of `lane` on the caster's enemy side (`placeSlotMark`, Sylvaren's arrows): it detonates in the
   * caster's side's next Standby on whoever stands there then. The amount gets the same scales as `deal` (a copy's `amp`, an
   * answer's `damageScale`) and a borrowed cast's damage type. `source` opts into a summed passive/Q/R stack; omitted marks
   * keep individual hits. `redirectTo` on `answer` (with `redirect`) names the unit the
   * answered link is pushed onto instead of the answering unit.
   */
  markSlot: (lane: number, amount: number, type: DamageType, source?: SlotMarkSource) => void;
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
  /** A single-target skill (`oneEnemy`, `upToEnemies`) that may also pick the enemy token in the summon slot. */
  targetsTokens?: boolean;
  /**
   * A chosen mana cost (Aurelle's Sunbeam): the player picks how much to spend, from `min` to `max` in steps of `step`; the
   * module reads it as `ctx.spent`. A copy (Mirri) spends `min`.
   */
  spend?: { min: number; max: number; step: number };
  /** A skill that changes with its caster's state (Pyrra's Q by gun): the name and icon key the client shows now. */
  form?: (caster: Unit) => { key: string; name: string };
  resolve: (ctx: CastContext) => void;
};
