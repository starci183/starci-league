import type { World } from "../engine/host.ts";
import { RULES } from "../engine/rules.ts";
import { otherSide, type Side } from "../engine/types.ts";

/**
 * Weights of the heuristic. One point is about one HP; the other terms are priced against it. They read only the
 * generic state (HP, shields, lives, mana, cards, the engine's status flags), never a hero id.
 */
export const WEIGHTS = {
  /** A game won (or lost, negated). Dominates every other term. */
  win: 1_000_000,
  /** One life left. A kill also removes the dead unit's presence and HP. */
  life: 400,
  /** A living unit on the board, on top of its HP. */
  presence: 150,
  /** One point of shield, a little less than HP because shields are often temporary. */
  shield: 0.8,
  /** One point of mana in the pool. */
  mana: 0.4,
  /** One card held, up to `handCap` cards: past that a card is close to burning and worth nothing. */
  card: 15,
  handCap: 8,
  /** A living unit that cannot act (a status with `blocksActions`, a stun). */
  stunned: 60,
  /** A living unit that cannot cast (a status with `blocksSkills`, a silence). */
  silenced: 30,
  /** Share of the basic-attack damage a side's units threaten next turn that counts as already dealt (`threat` option). */
  threat: 0.5,
} as const;

/** Options of the evaluation. */
export type EvaluateOptions = {
  /**
   * Also price the basic attacks each side's living, free units could make next (marksmen at any enemy, the rest at the
   * enemy opposite), from AD, the role's attack multiplier and attack speed. Makes lanes and threats matter.
   */
  threat?: boolean;
};

/** The basic-attack damage a side's units threaten now, before mitigation: the best target per unit. */
const threatOf = (world: World, side: Side): number => {
  const { state, host } = world;
  const alive = (u: World["state"]["units"][number]): boolean => u.respawnRound === null;
  const enemies = state.units.filter((u) => u.side !== side && alive(u));
  let total = 0;
  for (const unit of state.units) {
    if (unit.side !== side || !alive(unit)) continue;
    if (unit.statuses.some((s) => host.statuses.get(s.id)?.blocksActions)) continue;
    const reach = unit.role === "marksman" ? enemies : enemies.filter((e) => e.lane === unit.lane);
    if (reach.length === 0) continue;
    const hit = unit.base.ad * RULES.roleAttack[unit.role] * (unit.base.attackSpeed ?? RULES.baseAttackSpeed);
    // The weakest reachable enemy is the one this hit matters most against.
    const weakest = Math.min(...reach.map((e) => e.hp + e.shield));
    total += Math.min(hit, weakest);
  }
  return total;
};

/** The value of one side's half of the board, before the other side's half is taken away. */
const sideValue = (world: World, side: Side): number => {
  const { state, host } = world;
  const player = state.players[side];
  let value = (RULES.lives - player.livesLost) * WEIGHTS.life;
  for (const unit of state.units) {
    if (unit.side !== side || unit.respawnRound !== null) continue;
    // A token (a summon that is no hero) is worth its HP and shield only: it never acts nor costs a life.
    const token = "token" in unit && unit.token === true;
    value += (token ? 0 : WEIGHTS.presence) + unit.hp + unit.shield * WEIGHTS.shield;
    const defs = unit.statuses.map((s) => host.statuses.get(s.id));
    if (defs.some((d) => d?.blocksActions)) value -= WEIGHTS.stunned;
    if (defs.some((d) => d?.blocksSkills)) value -= WEIGHTS.silenced;
  }
  value += player.mana * WEIGHTS.mana;
  // Temporary cards vanish at the end of the turn, so only lasting cards count.
  const cards = player.hand.filter((c) => !(c.kind === "skill" && c.temp)).length;
  value += Math.min(cards, WEIGHTS.handCap) * WEIGHTS.card;
  return value;
};

/**
 * A heuristic score of the state for a side: its own value minus the enemy's (lives, living units with their HP and
 * shields, crowd control on them, mana, hand, optionally the basic attacks they threaten), or ±`WEIGHTS.win` once the game has a winner. Higher is better for `side`.
 */
export const evaluate = (world: World, side: Side, opts: EvaluateOptions = {}): number => {
  const { winner } = world.state;
  if (winner) return winner === side ? WEIGHTS.win : -WEIGHTS.win;
  const base = sideValue(world, side) - sideValue(world, otherSide(side));
  if (!opts.threat) return base;
  return base + WEIGHTS.threat * (threatOf(world, side) - threatOf(world, otherSide(side)));
};
