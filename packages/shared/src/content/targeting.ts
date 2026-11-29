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
  const enemy = world.state.units.find((u) => u.uid === top.casterUid);
  const skill = world.host.skills.get(top.skillId);
  if (!enemy || !skill) return false;
  const chosen = top.targetUids.map((uid) => world.state.units.find((u) => u.uid === uid)).filter((u): u is Unit => !!u && isAlive(u));
  return pickTargets(world, enemy, skill.target, chosen).includes(unit);
};

/** Up to `count` living enemies of `caster` other than `except`, picked at random with the game's seeded generator. */
export const otherEnemies = (world: World, caster: Unit, except: Unit, count: number): Unit[] => {
  const pool = world.state.units.filter((u) => u.side !== caster.side && u !== except && isAlive(u));
  const picked: Unit[] = [];
  while (picked.length < count && pool.length > 0) picked.push(...pool.splice(Math.floor(random(world.state) * pool.length), 1));
  return picked;
};
