/**
 * The rules engine: a content-free host. Heroes, skills, statuses and items arrive as plugins (`loadPlugin`,
 * or `loadPluginSource` for code text). See docs/ENGINE.md.
 */
export { RULES, type Role } from "./rules.ts";
export * from "./types.ts";
export * from "./host.ts";
export * from "./formula.ts";
export type { GameEvent, LinkFizzleCause, StatusEndReason } from "./events.ts";
export type { CastContext, SkillModule, TargetSpec } from "./skill.ts";
export {
  addStack,
  applyStatus,
  attackSpeedOf,
  dealDamage,
  detonateSlotMarks,
  healUnit,
  isAlive,
  kill,
  mitigate,
  placeSlotMark,
  pullToLane,
  removeStatus,
  removeStatusWhere,
  removeToken,
  shieldUnit,
  statusFlag,
  type StatusFlag,
  totalShield,
  type ShieldKind,
  summonToken,
  swapLanes,
  tokenOf,
  type TokenSpec,
} from "./combat.ts";
export { oppositeOf, pickTargets, resolveSkill } from "./cast.ts";
export { rollCount } from "./rng.ts";
export { deckCounts, validateDeck, type DeckCard } from "./deck.ts";
export {
  RuleError,
  activateTrigger,
  attack,
  attackTargets,
  cardSlots,
  drawSkillPile,
  drawHeroSkill,
  chooseSummon,
  createGame,
  discardCards,
  endStandby,
  endTurn,
  firstSide,
  freeLanes,
  heroAction,
  pass,
  playSkill,
  playSpell,
  drawCards,
  spellCandidates,
  spellUsable,
  SPELL_PICKS,
  summonable,
  type GameSetup,
} from "./game.ts";
export type { SpellContext, SpellDef, SpellTarget } from "./spell.ts";
export { combineItems, equipItem, unequipItem, recipeResult } from "./game.ts";
export { addItemStats, critChanceOf, itemsOf, wearsAnyTarget, wornStats } from "./items.ts";
