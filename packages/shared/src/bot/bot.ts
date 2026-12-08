import { pass } from "../engine/game.ts";
import { RULES } from "../engine/rules.ts";
import type { World } from "../engine/host.ts";
import { otherSide, type GameState, type Side } from "../engine/types.ts";
import { applyAction, canAct, type Action } from "./action.ts";
import { evaluate, type EvaluateOptions } from "./evaluate.ts";
import { cloneWorld, expandActions, type Expanded } from "./legal-moves.ts";

/**
 * How strong the bot plays.
 * - `easy`: a random legal action.
 * - `normal`: greedy one ply: every legal action is simulated on a clone, the chain it opens is resolved as if both sides
 *   then pass, and the best scoring action is played; the turn ends when nothing beats the current state.
 * - `hard`: as `normal`, but when an action hands priority to the opponent, each Quick answer the opponent could give is
 *   simulated too and the action is scored by its worst case.
 */
export type BotLevel = "easy" | "normal" | "hard";

/** A score margin an action must beat the current state by before the bot plays it instead of ending its turn. */
const MARGIN = 1;

/** A small deterministic generator (mulberry32) for the bot's own choices. It never advances the game's seed. */
const generator = (seed: number): (() => number) => {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/**
 * The bot's generator for this decision, seeded from the state (seed, id counter, round, log, chain) and the side, so a
 * replay of the same game makes the same choices and the engine path never reads `Math.random`.
 */
const botRandom = (state: GameState, side: Side): (() => number) => {
  let h = 0x811c9dc5;
  for (const n of [state.rngSeed, state.nextId, state.round, state.log.length, state.chain.length, side === "A" ? 1 : 2]) {
    h = Math.imul(h ^ n, 0x01000193);
  }
  return generator(h);
};

/** Resolves an open chain as if every side holding priority passes. Mutates the world it is given (a clone). */
export const settle = (world: World): World => {
  const { state } = world;
  while (state.chain.length > 0 && !state.winner && state.priority) pass(world, state.priority);
  return world;
};

/** The worst score for `side` among the opponent's answers on an open chain (pass included), each then settled. */
const worstReply = (after: World, side: Side, seed: number, look: EvaluateOptions): number => {
  const opponent = otherSide(side);
  const replies = expandActions(after, opponent, { seed });
  if (replies.length === 0) return evaluate(settle(after), side, look);
  let worst = Infinity;
  for (const reply of replies) worst = Math.min(worst, evaluate(settle(reply.after), side, look));
  return worst;
};

/** How many of its best candidates the hard bot looks one own move further for. */
const FOLLOW_UP = 4;

/**
 * What the best next own move adds after an action has settled (0 when the side would rather end its turn), with half
 * weight: the follow-up is not certain, the opponent moves in between when the chain opens.
 */
const followUpGain = (settled: World, side: Side, seed: number, look: EvaluateOptions): number => {
  if (settled.state.winner || settled.state.turn !== side || settled.state.chain.length > 0) return 0;
  const now = evaluate(settled, side, look);
  let bestNext = now;
  for (const next of expandActions(settled, side, { seed })) {
    if (next.action.type === "endTurn") continue;
    bestNext = Math.max(bestNext, evaluate(settle(next.after), side, look));
  }
  return (bestNext - now) / 2;
};

/** A simulated summon: the opponent's still-hidden choice is taken as a skip, so the bot never reads it. */
const scoreSummon = (world: World, side: Side, action: Action, seed: number, look: EvaluateOptions): number => {
  const sim = cloneWorld(world, seed);
  const opponent = otherSide(side);
  sim.state.players[opponent].pendingSummon = null;
  applyAction(sim, side, action);
  let score = evaluate(settle(sim), side, look);
  // A unit facing a living enemy can fight at once (only marksmen hit across lanes).
  if (action.type === "summon" && world.state.units.some((u) => u.side === opponent && u.lane === action.lane && u.respawnRound === null)) score += 20;
  return score;
};

/** Below this many lasting skill cards in hand for a living hero, the bot takes the Draw Phase skill choice for it. */
const FEW_SKILL_CARDS = 2;

/**
 * The bot's Draw Phase choice (a forced move, the same at every level): the `skill` choice for the own living hero holding
 * the fewest lasting skill cards when it holds fewer than `FEW_SKILL_CARDS` (or when the deck could not cover the draw),
 * else the `deck`. A hero with several `pick` choices (Cinderclaw's Shell) is listed best first, and a strict `<` keeps the
 * first one seen, so the bot takes its best pick (the most expensive graveyard Q/E).
 */
const drawPick = (world: World, side: Side, options: Expanded[]): Action | null => {
  const player = world.state.players[side];
  const held = (heroId: string): number => player.hand.filter((c) => c.kind === "skill" && !c.temp && c.heroId === heroId).length;
  let pick: { action: Action; held: number } | null = null;
  for (const { action } of options) {
    if (action.type !== "chooseDraw" || action.choice.kind !== "skill") continue;
    const n = held(action.choice.heroId);
    if (!pick || n < pick.held) pick = { action, held: n };
  }
  const deck = options.find((o) => o.action.type === "chooseDraw" && o.action.choice.kind === "deck")?.action ?? null;
  if (pick && (pick.held < FEW_SKILL_CARDS || player.deck.length < RULES.deckDraw)) return pick.action;
  return deck ?? pick?.action ?? null;
};

/** Picks the best scored candidate; ties are broken by the bot's generator. */
const best = (scored: { action: Action; score: number }[], random: () => number): { action: Action; score: number } | null => {
  let top: { action: Action; score: number }[] = [];
  for (const entry of scored) {
    if (top.length === 0 || entry.score > (top[0]?.score ?? -Infinity) + 1e-9) top = [entry];
    else if (Math.abs(entry.score - (top[0]?.score ?? 0)) <= 1e-9) top.push(entry);
  }
  return top[Math.floor(random() * top.length)] ?? null;
};

/**
 * The action the bot plays for a side now, or null when that side may not act. The world is not changed: every try runs
 * on a clone. Simulations use a seed of the bot's own in place of the game's, so the bot does not foresee the real dice.
 */
export const chooseAction = (world: World, side: Side, level: BotLevel = "normal"): Action | null => {
  if (!canAct(world, side)) return null;
  const random = botRandom(world.state, side);
  const seed = Math.floor(random() * 0x7fffffff);
  const options: Expanded[] = expandActions(world, side, { seed });
  if (options.length === 0) return null;
  // The End-Phase discard (hand limit) is a forced move: legalActions lists exactly one, never weighed against ending the turn.
  if (world.state.pendingDiscard) return options[0]?.action ?? null;
  // The Draw Phase choice is forced too: a heuristic, not a simulation.
  if (world.state.step === "draw" && world.state.phase === "main") return drawPick(world, side, options);
  if (level === "easy") return options[Math.floor(random() * options.length)]?.action ?? null;
  // Hard also prices the basic attacks each side threatens, so lanes, threats and focus fire matter to it.
  const look: EvaluateOptions = { threat: level === "hard" };

  if (world.state.phase === "summon") {
    return best(options.map((o) => ({ action: o.action, score: scoreSummon(world, side, o.action, seed, look) })), random)?.action ?? null;
  }

  const baseline = evaluate(world, side, look);
  const ownTurn = world.state.chain.length === 0;
  const scored = options.map(({ action, after }) => {
    // Ending the turn keeps the board as it is now: what the opponent does next is not looked at.
    if (action.type === "endTurn") return { action, score: baseline, after };
    const handsPriority = after.state.chain.length > 0 && after.state.priority === otherSide(side);
    if (level !== "hard") return { action, score: evaluate(settle(after), side, look), after };
    const settled = settle(cloneWorld(after));
    const score = handsPriority ? worstReply(after, side, seed, look) : evaluate(settled, side, look);
    return { action, score, after: settled };
  });
  // Hard looks one own move further on its turn: the best candidates also earn what their best follow-up adds, so a set-up
  // move (a buff, a mark, a hero action) that makes the next card stronger is seen.
  if (level === "hard" && ownTurn) {
    const top = scored.filter((s) => s.action.type !== "endTurn").sort((a, b) => b.score - a.score).slice(0, FOLLOW_UP);
    for (const entry of top) entry.score += followUpGain(entry.after, side, seed, look);
  }
  const pick = best(scored.filter((s) => s.action.type !== "endTurn"), random);
  if (ownTurn && (!pick || pick.score <= baseline + MARGIN)) return { type: "endTurn" };
  return pick?.action ?? scored[0]?.action ?? null;
};

/**
 * One bot move for a side: chooses and applies an action. Returns it, or null when the side may not act now.
 */
export const step = (world: World, side: Side, level: BotLevel = "normal"): Action | null => {
  const action = chooseAction(world, side, level);
  if (action) applyAction(world, side, action);
  return action;
};

/**
 * Keeps acting for a side until it may no longer act (its turn ended, it handed priority over, or the game is over).
 * After `maxActions` moves it ends the turn (or passes on an open chain) so a bot never loops. Returns the moves played.
 */
export const playTurn = (world: World, side: Side, level: BotLevel = "normal", maxActions = 60): Action[] => {
  const played: Action[] = [];
  while (canAct(world, side)) {
    let action: Action | null;
    if (played.length >= maxActions && world.state.phase === "main" && !world.state.pendingDiscard && world.state.step !== "draw") {
      action = world.state.chain.length > 0 ? { type: "pass" } : { type: "endTurn" };
      applyAction(world, side, action);
    } else {
      action = step(world, side, level);
    }
    if (!action) break;
    played.push(action);
  }
  return played;
};
