/** The board has five lanes, indexed 0 to 4 from left to right. */
export const LANE_COUNT = 5;

/** A lane index on the board. */
export type Lane = 0 | 1 | 2 | 3 | 4;

/** Tells whether a number is a lane index of the board. */
export const isLane = (value: number): value is Lane => Number.isInteger(value) && value >= 0 && value < LANE_COUNT;

/** The AI opponent: legal moves, the Action shape clients send, and the bot levels. */
export * from "./bot/index.ts";
