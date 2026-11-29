import type { GameState } from "./types.ts";

/**
 * Draws the next random number in [0, 1) and advances the seed kept in the state (mulberry32),
 * so a game replays exactly from its seed and its actions.
 */
export const random = (state: GameState): number => {
  state.rngSeed = (state.rngSeed + 0x6d2b79f5) | 0;
  let t = state.rngSeed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/** Shuffles an array in place with the state's generator (Fisher-Yates). */
export const shuffle = <T>(state: GameState, items: T[]): T[] => {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random(state) * (i + 1));
    [items[i], items[j]] = [items[j] as T, items[i] as T];
  }
  return items;
};

/**
 * A count in X,Y units (owner's notation): the whole part is certain and the fraction is the chance of one more.
 * `rollCount(state, 1.2)` is 1, or 2 one time in five.
 */
export const rollCount = (state: GameState, x: number): number => {
  const whole = Math.floor(x);
  const fraction = x - whole;
  return whole + (fraction > 0 && random(state) < fraction ? 1 : 0);
};

/** Hands out the next unique id of the game with a prefix (`u7`, `c42`). */
export const nextId = (state: GameState, prefix: string): string => `${prefix}${state.nextId++}`;
