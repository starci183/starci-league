import type { GameState, Origin, Unit } from "./types.ts";

/** Events plugins listen to. Each carries the units involved so a listener can filter on "is this me". */
export type GameEvent =
  | { type: "skillResolved"; caster: Unit; skillId: string; origin: Origin; targets: Unit[]; damageDealt: number }
  | { type: "damageDealt"; source: Unit | null; target: Unit; amount: number; skillId: string | null }
  | { type: "basicAttack"; attacker: Unit; target: Unit; damageDealt: number }
  | { type: "unitDied"; unit: Unit; killer: Unit | null }
  | { type: "turnStart"; side: GameState["turn"] }
  /** A unit changed lane (a swap or a pull). */
  | { type: "unitMoved"; unit: Unit; from: number; to: number }
  /** A side paid mana from its shared pool (Aurelle learns from it). */
  | { type: "manaSpent"; side: GameState["turn"]; amount: number };
