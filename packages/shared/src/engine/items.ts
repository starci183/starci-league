import type { ItemDef, World } from "./host.ts";
import { RULES } from "./rules.ts";
import type { Stats, Unit } from "./types.ts";

/** The definitions of the items a unit wears, each id once (two copies of one item run its passive once). */
export const itemsOf = (world: World, unit: Unit): ItemDef[] =>
  [...new Set(unit.items ?? [])].map((id) => world.host.items.get(id)).filter((d): d is ItemDef => !!d);

/** Whether a worn item lets the unit's basic attack pick any enemy, like a marksman (Rapid Firecannon). */
export const wearsAnyTarget = (world: World, unit: Unit): boolean => itemsOf(world, unit).some((d) => d.anyTarget === true);

/** Crit chance of a unit's hits, 0 to 1: its `base.crit` (items add to it), 0 for a hero that never crits (Krillmaw). */
export const critChanceOf = (world: World, unit: Unit): number => {
  if (unit.token || world.host.heroes.get(unit.heroId)?.noCrit) return 0;
  return Math.min(1, Math.max(0, unit.base.crit ?? 0));
};

/** The stats an item really adds when worn: its HP scaled by RULES.itemScale, the rest as written. */
export const wornStats = (item: ItemDef): Partial<Stats> => {
  const out: Partial<Stats> = { ...item.stats };
  if (out.maxHp !== undefined) out.maxHp = Math.round(out.maxHp * RULES.itemScale.maxHp);
  return out;
};

/**
 * Adds an item's worn stats to a unit's base stats (so every formula and hero hook that reads `base` sees them). Max HP rises
 * with current HP; attack speed and crit start from their defaults when the hero has none.
 */
export const addItemStats = (unit: Unit, item: ItemDef, direction: 1 | -1 = 1): void => {
  const s = wornStats(item);
  if (direction === -1) {
    for (const key of Object.keys(s) as (keyof Stats)[]) s[key] = -(s[key] ?? 0);
  }
  const b = unit.base;
  b.maxHp += s.maxHp ?? 0;
  unit.hp += s.maxHp ?? 0;
  b.ad += s.ad ?? 0;
  b.ap += s.ap ?? 0;
  b.armor += s.armor ?? 0;
  b.mr += s.mr ?? 0;
  if (s.attackSpeed) b.attackSpeed = (b.attackSpeed ?? RULES.baseAttackSpeed) + s.attackSpeed;
  if (s.crit) b.crit = (b.crit ?? 0) + s.crit;
};
