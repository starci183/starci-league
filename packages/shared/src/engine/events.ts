import type { ChainLink, DamageType, GameState, Origin, SlotMarkSource, Unit } from "./types.ts";

/** Why a status entry left its unit (event `statusRemoved`). */
export type StatusEndReason = "break" | "expire" | "consume" | "dispel" | "death" | "removed";

/** Why a link did nothing when it resolved (event `linkFizzled`). */
export type LinkFizzleCause = "negated" | "dodged" | "dead" | "noTarget" | "status";

/** Events plugins listen to. Each carries the units involved so a listener can filter on "is this me". */
export type GameEvent =
  /** A life cost is paid directly, never absorbed by shields or counted as damage. */
  | { type: "hpPaid"; unit: Unit; amount: number; remaining: number }
  | { type: "chainLinkAdded"; link: ChainLink; length: number }
  | { type: "skillResolved"; caster: Unit; skillId: string; origin: Origin; targets: Unit[]; damageDealt: number }
  /** `amount` is the HP lost; `shieldAbsorbed` is what the target's plain Shield took from this hit (0 when none). */
  | { type: "damageDealt"; source: Unit | null; target: Unit; amount: number; skillId: string | null; actionId: string; hitIndex: number; shieldAbsorbed: number }
  /** One slot-mark wave resolved, including a fizzle (null target). Amount is the raw sum; damageDealt is HP lost. */
  | { type: "slotMarkDetonated"; source: Unit | null; markSource: SlotMarkSource | null; side: GameState["turn"]; lane: number; target: Unit | null; amount: number; damageType: DamageType; skillId: string; damageDealt: number }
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
  | { type: "itemUnequipped"; unit: Unit; itemId: string; cardId: string; slot: number }
  /**
   * A status landed on a unit (new or refreshed), after every `beforeStatusTaken` hook let it through. `turns` is the entry's
   * duration now; `sourceUid` / `skillId` are what `applyStatus` received. Malus's Harvest eats crowd control here.
   */
  | { type: "statusApplied"; target: Unit; id: string; turns: number; sourceUid?: string; skillId?: string }
  /**
   * A status entry left a unit, after its `onRemove`. `reason` says WHY, so the client can play the right end VFX (look.md "The
   * end VFX depends on WHY the state ends"): "break" emptied by damage, "expire" turns ran out, "consume" a one-use trigger
   * fired, "dispel" cleansed or stolen, "death" the holder died or left, "removed" any other content removal.
   */
  | { type: "statusRemoved"; target: Unit; id: string; reason: StatusEndReason }
  /** A passive aura's level on `target` changed (0 none, 1 on, 2 strong, e.g. Orrund's doubled neighbours), with the unit that
   *  gives it; emitted only when the level changes, never on a multiplier refresh. For the client's aura VFX. */
  | { type: "auraChanged"; source: Unit; target: Unit; id: string; from: number; to: number }
  /** A Standby aura (re)applied at its side's Standby (look.md "Auras: VFX every Standby"): the giver and what each receiver
   *  gets now, read by the client for the pulse; the amounts come from the engine, never from client constants. */
  | { type: "auraPulse"; source: Unit; id: string; given: { target: Unit; amount: number }[] }
  /**
   * A whole chain finished resolving (both sides passed in a row and every link resolved; not sent when the game ended on it).
   * `links` is the chain as it stood, in link order (index 0 = link 1), with each link's answer mods. Ravessa's Fallen Blades.
   */
  | { type: "chainResolved"; links: ChainLink[] }
  /**
   * One link of the chain starts resolving (sent before any of its own events): `n` is its link number (1 = the bottom link).
   * The client cuts a chain's events into links with it (match UX lock: the centre stage of a chain of 2+ links).
   */
  | { type: "linkResolving"; link: ChainLink; n: number }
  /**
   * A link did nothing when it resolved (match UX lock section 5): `cause` says why: "negated" an answer cancelled it,
   * "dodged" every target dodged it, "dead" its caster is gone, "noTarget" an attack's target is gone, "status" a status of its caster stopped it (`statusId`, the
   * first status carrying the blocking flag: stun, silence, root...). `byLink` = the number of the chain link that put that
   * status on, when it is in this chain. `reason` is the log / tooltip line.
   */
  | { type: "linkFizzled"; link: ChainLink; n: number; cause: LinkFizzleCause; statusId?: string; byLink?: number; reason: string }
  /** A side's turn is ending, before its statuses count down. */
  | { type: "turnEnd"; side: GameState["turn"] };
