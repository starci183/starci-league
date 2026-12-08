import { pickTargets } from "../engine/cast.ts";
import { isAlive } from "../engine/combat.ts";
import type { World } from "../engine/host.ts";
import { random } from "../engine/rng.ts";
import type { Unit } from "../engine/types.ts";

/** Whether the top link of the chain is an enemy attack or skill aimed at this unit (for "Quick khi bị nhắm"). */
export const targetedNow = (world: World, unit: Unit): boolean => {
  const top = world.state.chain.at(-1);
  if (!top || top.side === unit.side) return false;
  if (top.attack) return top.targetUids[0] === unit.uid;
  // A trigger link (a Standby trigger) aims at the targets it chose when it triggered.
  if (top.trigger) return top.targetUids.includes(unit.uid) && isAlive(unit);
  const enemy = world.state.units.find((u) => u.uid === top.casterUid);
  const skill = world.host.skills.get(top.skillId);
  if (!enemy || !skill) return false;
  const chosen = top.targetUids.map((uid) => world.state.units.find((u) => u.uid === uid)).filter((u): u is Unit => !!u && isAlive(u));
  // Unit kinds read the units locked at cast (a moved target is still aimed at); area kinds re-read the board.
  return pickTargets(world, enemy, skill.target, chosen, skill.targetsTokens, true).includes(unit);
};

/** Up to `count` living enemies of `caster` other than `except`, picked at random with the game's seeded generator. */
export const otherEnemies = (world: World, caster: Unit, except: Unit, count: number): Unit[] => {
  const pool = world.state.units.filter((u) => u.side !== caster.side && u !== except && isAlive(u));
  const picked: Unit[] = [];
  while (picked.length < count && pool.length > 0) picked.push(...pool.splice(Math.floor(random(world.state) * pool.length), 1));
  return picked;
};

/**
 * The units of `side` that the enemy link on top of the chain aims at (an attack's target, or a skill's targets), for answers
 * such as "Quick khi đồng minh bị nhắm". Empty when the top link is not an enemy's.
 */
export const aimedAtSide = (world: World, side: Unit["side"]): Unit[] => {
  const top = world.state.chain.at(-1);
  if (!top || top.side === side) return [];
  const resolveUnit = (uid: string) => world.state.units.find((u) => u.uid === uid);
  if (top.attack || top.trigger) return top.targetUids.map(resolveUnit).filter((u): u is Unit => !!u && isAlive(u) && u.side === side);
  const enemy = resolveUnit(top.casterUid);
  const skill = world.host.skills.get(top.skillId);
  if (!enemy || !skill) return [];
  const chosen = top.targetUids.map(resolveUnit).filter((u): u is Unit => !!u && isAlive(u));
  return pickTargets(world, enemy, skill.target, chosen, skill.targetsTokens, true).filter((u) => u.side === side);
};

/** Whether the enemy link on top of the chain selects exactly one champion (a basic attack, or a oneEnemy / opposite skill). */
export const topLinkIsSingleTarget = (world: World): boolean => {
  const top = world.state.chain.at(-1);
  if (!top) return false;
  if (top.attack) return true;
  if (top.trigger) return top.targetUids.length === 1;
  const kind = world.host.skills.get(top.skillId)?.target.kind;
  return kind === "oneEnemy" || kind === "opposite";
};
