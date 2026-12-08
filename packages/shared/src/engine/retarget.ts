import { aliveOf } from "./cast.ts";
import { statusFlag } from "./combat.ts";
import type { World } from "./host.ts";
import { random } from "./rng.ts";
import type { ChainLink, Unit } from "./types.ts";

/** Only basic attacks and single-target hero skills can be turned against their caster's allies. */
export const isSingleTargetLink = (world: World, link: ChainLink): boolean => {
  if (link.spell || link.trigger) return false;
  if (link.attack) return true;
  const target = world.host.skills.get(link.skillId)?.target;
  return target?.kind === "oneEnemy" || target?.kind === "opposite" || target?.kind === "oneAlly"
    || (target?.kind === "upToEnemies" && target.count === 1);
};

/** Hostile retargeting ignores lane range, excludes self/tokens/Stealth, and respects Taunt in the new victim pool. */
export const ownAllyTargets = (world: World, caster: Unit, attack: boolean): Unit[] => {
  const visible = aliveOf(world, caster.side).filter((u) => u !== caster && !statusFlag(world, u, "untargetable"));
  const taunters = visible.filter((u) => statusFlag(world, u, "taunts"));
  if (taunters.length) return taunters;
  const tanks = attack && caster.role === "marksman" ? visible.filter((u) => u.role === "tank") : [];
  return tanks.length ? tanks : visible;
};

/** Pick only at resolution, from the current board and seeded RNG. */
export const randomOwnAlly = (world: World, caster: Unit, attack: boolean): Unit | undefined => {
  const pool = ownAllyTargets(world, caster, attack);
  return pool.length ? pool[Math.floor(random(world.state) * pool.length)] : undefined;
};
