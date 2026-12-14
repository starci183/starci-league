import type { World } from "./host.ts";
import type { ShieldKind } from "./combat.ts";
import type { ChainLink, DamageType, Side, StatusId, Unit } from "./types.ts";

/**
 * Who a spell is aimed at. Spells are played by a side, not by a hero, so their targets are chosen from the board:
 * one or two own heroes, one or two enemy heroes (stealthed ones excluded, a taunting one forced), every own or enemy
 * hero, a dead own hero (to bring back), a side's token in its summon slot, or nothing.
 */
export type SpellTarget =
  | "none"
  | "oneAlly"
  | "twoAllies"
  | "oneEnemy"
  | "twoEnemies"
  | "allAllies"
  | "allEnemies"
  | "deadAlly"
  | "enemyToken"
  | "ownToken";

/** What a spell module receives when it resolves. Damage, heals and Shields from a spell have no source unit. */
export type SpellContext = {
  world: World;
  side: Side;
  spellId: string;
  /** The targets still valid at resolution (dead ones for `deadAlly`). */
  targets: Unit[];
  /** The link this spell answers, for a Quick spell played on an open chain. */
  answered: ChainLink | null;
  deal: (target: Unit, amount: number, type: DamageType) => number;
  heal: (target: Unit, amount: number) => number;
  shield: (target: Unit, amount: number, kind?: ShieldKind) => number;
  /** Applies a status; it records the spell as its source, so the client shows the spell's icon. */
  status: (target: Unit, id: StatusId, turns: number) => void;
  log: (text: string) => void;
};

/** A spell as content (art/spells/BRIEF.md): normal (own turn, empty chain) or Quick (also an answer on the chain). */
export type SpellDef = {
  id: string;
  name: string;
  speed: "normal" | "quick";
  /**
   * Spells cost no mana (owner, 2026-12-09). A spell with this check can be played only while it returns true (a Quick
   * answer's condition: something to answer); without it the spell is always playable.
   */
  usable?: (world: World, side: Side, targets: Unit[]) => boolean;
  target: SpellTarget;
  resolve: (ctx: SpellContext) => void;
};
