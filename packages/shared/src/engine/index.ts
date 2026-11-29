/**
 * The rules engine: a content-free host. Heroes, skills, statuses and items arrive as plugins (`loadPlugin`,
 * or `loadPluginSource` for code text). See docs/ENGINE.md.
 */
export { RULES, type Role } from "./rules.ts";
export * from "./types.ts";
export * from "./host.ts";
export * from "./formula.ts";
export type { GameEvent } from "./events.ts";
export type { CastContext, SkillModule, TargetSpec } from "./skill.ts";
export { addStack, applyStatus, dealDamage, healUnit, isAlive, kill, mitigate, pullToLane, shieldUnit, swapLanes } from "./combat.ts";
export { oppositeOf, pickTargets, resolveSkill } from "./cast.ts";
export { rollCount } from "./rng.ts";
export {
  RuleError,
  attack,
  chooseSummon,
  createGame,
  endTurn,
  firstSide,
  freeLanes,
  heroAction,
  pass,
  playSkill,
  summonable,
  type GameSetup,
} from "./game.ts";
