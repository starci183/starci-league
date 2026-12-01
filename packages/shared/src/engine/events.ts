import type { GameState, Origin, Unit } from "./types.ts";

/** Events plugins listen to. Each carries the units involved so a listener can filter on "is this me". */
export type GameEvent =
  | { type: "skillResolved"; caster: Unit; skillId: string; origin: Origin; targets: Unit[]; damageDealt: number }
  | { type: "damageDealt"; source: Unit | null; target: Unit; amount: number; skillId: string | null }
  | { type: "basicAttack"; attacker: Unit; target: Unit; damageDealt: number }
  | { type: "unitDied"; unit: Unit; killer: Unit | null }
  /** Engine bookkeeping at the end of a side's Draw Phase (statuses that last "until the next turn" leave here). */
  | { type: "turnStart"; side: GameState["turn"] }
  /** A side's Standby Phase starts: every "Trong Standby Phase của bạn" effect listens to this (filter on the side yourself). */
  | { type: "standby"; side: GameState["turn"] }
  /**
   * A hero entered play by a summon (its first placement from the roster; a respawn is no summon, a token is no hero). Sent once
   * the unit stands in its lane, so its own passive hears it ("khi tướng này được gọi ra sân").
   */
  | { type: "summoned"; unit: Unit }
  /** A unit changed lane (a swap or a pull). */
  | { type: "unitMoved"; unit: Unit; from: number; to: number }
  /** A side paid mana from its shared pool (Aurelle learns from it). */
  | { type: "manaSpent"; side: GameState["turn"]; amount: number }
  /** A unit got HP back (`amount` is what it really restored, after every modifier and the max HP cap). */
  | { type: "healed"; source: Unit | null; target: Unit; amount: number }
  /** A unit got a Shield (`amount` is what was really added, after every modifier). */
  | { type: "shielded"; source: Unit | null; target: Unit; amount: number }
  /** A spell resolved for a side, on these targets. */
  | { type: "spellResolved"; side: GameState["turn"]; spellId: string; targets: Unit[] }
  /** A token left the board: killed (`killer`), expired or replaced (null). Tokens never send `unitDied`. */
  | { type: "tokenGone"; unit: Unit; killer: Unit | null }
  /**
   * A hit MISSED its target: a hook cancelled it as a miss (`Hit.missed`: Blind, Owl Eyes). Sent once per missed hit, so an
   * attack of several hits may send several. `skillId` is null for a basic attack hit.
   */
  | { type: "missed"; source: Unit; target: Unit; skillId: string | null }
  /** A hit landed as a critical strike (`skillId` null for a basic attack hit). */
  | { type: "crit"; source: Unit; target: Unit; skillId: string | null }
  /** A hero put on an item (its stats are already added). */
  | { type: "itemEquipped"; unit: Unit; itemId: string }
  /** A side's turn is ending, before its statuses count down. */
  | { type: "turnEnd"; side: GameState["turn"] };
