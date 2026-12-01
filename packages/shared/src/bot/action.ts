import type { Lane } from "../index.ts";
import { attack, chooseDraw, chooseSummon, combineItems, discardCards, endStandby, endTurn, equipItem, heroAction, pass, playSkill, playSpell, type DrawChoice } from "../engine/game.ts";
import type { World } from "../engine/host.ts";
import type { Side } from "../engine/types.ts";

/**
 * One move a player makes, as plain JSON. A human client sends the same shape to the server that the bot picks, so one
 * `applyAction` serves both. Every field is an id or a number from the `GameState`; nothing names a hero's rules.
 */
export type Action =
  /** The hidden summon of this round: a hero of the roster into a free open lane. */
  | { type: "summon"; heroId: string; lane: Lane }
  /** Summon nobody this round (only allowed while the side has a living unit). */
  | { type: "skipSummon" }
  /**
   * The Draw Phase choice (owner, 2026-12-02), every turn but the side's first: a skill card and a basic attack for one own
   * living hero (`{ kind: "skill", heroId }`), or `RULES.deckDraw` cards from the deck (`{ kind: "deck" }`).
   */
  | { type: "chooseDraw"; choice: DrawChoice }
  /** Plays a skill card from the hand; `spend` is the chosen mana of a `spend` skill. */
  | { type: "skill"; cardId: string; casterUid: string; targetUids: string[]; innerTargetUids: string[]; spend?: number }
  /** Plays a spell card from the hand on the targets its target kind takes (none for engine-chosen targets). */
  | { type: "spell"; cardId: string; targetUids: string[] }
  /** Wears an item card on one of the side's heroes on the board. */
  | { type: "equip"; cardId: string; unitUid: string }
  /** Combines two component item cards into the finished item they make (no gold). */
  | { type: "combine"; cardIds: [string, string] }
  /** A basic attack with an attack card, or without one (`cardId` null, fighters once per turn). */
  | { type: "attack"; attackerUid: string; targetUid: string; cardId: string | null }
  /** A hero action besides cards (`HeroDef.actions`), with the string arguments its hero reads. */
  | { type: "heroAction"; unitUid: string; actionId: string; args: string[] }
  /** Ends the Standby Phase (when it waited for a Standby choice such as Pyrra's gun) and enters the Main Phase. */
  | { type: "endStandby" }
  /** The End-Phase discard (hand limit 6): exactly the count the engine asks for, lasting cards only. */
  | { type: "discard"; cardIds: string[] }
  /** Passes priority on the open chain; two passes in a row resolve it. */
  | { type: "pass" }
  /** Ends the side's turn. */
  | { type: "endTurn" };

/**
 * Applies an action for a side through the engine. The engine checks every rule and throws a `RuleError` when the action
 * is illegal, so the server can call this with whatever a client sent.
 */
export const applyAction = (world: World, side: Side, action: Action): void => {
  switch (action.type) {
    case "summon":
      return chooseSummon(world, side, { heroId: action.heroId, lane: action.lane });
    case "skipSummon":
      return chooseSummon(world, side, null);
    case "chooseDraw":
      return chooseDraw(world, side, action.choice);
    case "skill":
      return playSkill(world, side, action.cardId, action.casterUid, action.targetUids, action.innerTargetUids, action.spend);
    case "spell":
      return playSpell(world, side, action.cardId, action.targetUids);
    case "equip":
      return equipItem(world, side, action.cardId, action.unitUid);
    case "combine":
      combineItems(world, side, action.cardIds[0], action.cardIds[1]);
      return;
    case "attack":
      return attack(world, side, action.attackerUid, action.targetUid, action.cardId);
    case "heroAction":
      return heroAction(world, side, action.unitUid, action.actionId, action.args);
    case "endStandby":
      return endStandby(world, side);
    case "discard":
      return discardCards(world, side, action.cardIds);
    case "pass":
      return pass(world, side);
    case "endTurn":
      return endTurn(world, side);
  }
};

/**
 * Whether a side may act now: in the summon phase while its hidden choice is still open, in the main phase when it holds
 * priority on an open chain or it is its own turn with an empty chain. Never once the game is over.
 */
export const canAct = (world: World, side: Side): boolean => {
  const { state } = world;
  if (state.phase === "over" || state.winner) return false;
  // The End-Phase discard waits on its side alone.
  if (state.pendingDiscard) return state.pendingDiscard.side === side;
  if (state.phase === "summon") return state.players[side].pendingSummon === undefined;
  if (state.chain.length > 0) return state.priority === side;
  return state.turn === side;
};

/** The sides that may act now (both during an open summon, otherwise at most one). */
export const actingSides = (world: World): Side[] => (["A", "B"] as const).filter((side) => canAct(world, side));
