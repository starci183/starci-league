/**
 * The AI opponent. Content-free like the engine: it finds legal moves by trying them on clones of the state and scores
 * states with a generic heuristic, so a new hero needs no bot code.
 */
export { actingSides, applyAction, canAct, type Action } from "./action.ts";
export { cloneWorld, expandActions, legalActions, tryAction, type Expanded } from "./legal-moves.ts";
export { evaluate, WEIGHTS } from "./evaluate.ts";
export { chooseAction, playTurn, settle, step, type BotLevel } from "./bot.ts";
