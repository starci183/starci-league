import type { GameEvent } from "./events.ts";
import { getHero, getStatus, type Hit, type UnitHooks, type World } from "./host.ts";
import { RULES } from "./rules.ts";
import { otherSide, type DamageType, type StatusId, type Unit } from "./types.ts";

/** Whether a unit is on the board and alive. Dead units stay in their lane but are never targeted. */
export const isAlive = (unit: Unit): boolean => unit.respawnRound === null;

/** Whether a unit carries a status. */
export const hasStatus = (unit: Unit, id: StatusId): boolean => unit.statuses.some((s) => s.id === id);

/** Whether any status on the unit sets a flag (blocksActions, blocksSkills). */
export const statusFlag = (world: World, unit: Unit, flag: "blocksActions" | "blocksSkills" | "untargetable" | "blocksAllyHelp"): boolean =>
  unit.statuses.some((s) => getStatus(world.host, s.id)[flag] === true);

/** Product of the healing multipliers of the unit's statuses (1 when none applies). */
const healingTaken = (world: World, unit: Unit): number =>
  unit.statuses.reduce((m, s) => m * (getStatus(world.host, s.id).healingTaken ?? 1), 1);

/** Appends a line to the game log. */
export const log = (world: World, text: string): void => {
  world.state.log.push(text);
};

/** Every set of hooks attached to a unit: its hero's passive, then its statuses (items join here once worn). */
export const hooksOf = (world: World, unit: Unit): UnitHooks[] => {
  const list: UnitHooks[] = [];
  const passive = getHero(world.host, unit.heroId).passive;
  if (passive) list.push(passive);
  for (const status of unit.statuses) list.push(getStatus(world.host, status.id));
  return list;
};

/** Sends an event to the hooks of every living unit. Listeners filter for their own carrier. */
export const emit = (world: World, event: GameEvent): void => {
  for (const unit of [...world.state.units]) {
    if (!isAlive(unit)) continue;
    for (const hooks of hooksOf(world, unit)) hooks.onEvent?.(world, unit, event);
  }
};

/** Damage left after armor or magic resist: `amount × 100 / (100 + defense)`. True damage is not reduced. */
export const mitigate = (target: Unit, amount: number, type: DamageType): number => {
  if (type === "true") return amount;
  const defense = type === "physical" ? target.base.armor : target.base.mr;
  return (amount * 100) / (100 + Math.max(0, defense));
};

/** Kills a unit: it stays grey in its lane, its side loses a life, and it respawns RULES.respawnRounds later. */
export const kill = (world: World, unit: Unit, killer: Unit | null): void => {
  if (!isAlive(unit)) return;
  for (const hooks of hooksOf(world, unit)) {
    if (hooks.preventDeath?.(world, unit)) {
      if (unit.hp <= 0) unit.hp = 1;
      log(world, `${unit.heroId} thoát chết`);
      return;
    }
  }
  const { state } = world;
  unit.hp = 0;
  unit.shield = 0;
  unit.statuses = [];
  unit.respawnRound = state.round + RULES.respawnRounds;
  for (const hooks of hooksOf(world, unit)) hooks.onDeath?.(world, unit);
  const player = state.players[unit.side];
  player.livesLost++;
  log(world, `${unit.heroId} bị hạ, hồi sinh ở vòng ${unit.respawnRound}`);
  emit(world, { type: "unitDied", unit, killer });
  if (player.livesLost >= RULES.lives) {
    state.winner = otherSide(unit.side);
    state.phase = "over";
  }
};

/**
 * Deals damage: the source's `beforeHitDealt` hooks and the target's `beforeHitTaken` hooks may change or cancel the hit,
 * then mitigation, shield and HP. Returns the HP the target lost.
 */
export const dealDamage = (
  world: World,
  source: Unit | null,
  target: Unit,
  amount: number,
  type: DamageType,
  skillId: string | null,
): number => {
  if (!isAlive(target) || amount <= 0) return 0;
  const hit: Hit = { source, target, amount, type, skillId, cancelled: false };
  if (source) for (const hooks of hooksOf(world, source)) hooks.beforeHitDealt?.(world, source, hit);
  for (const hooks of hooksOf(world, target)) hooks.beforeHitTaken?.(world, target, hit);
  if (hit.cancelled || hit.amount <= 0) return 0;
  let damage = Math.round(mitigate(target, hit.amount, hit.type));
  const absorbed = Math.min(target.shield, damage);
  target.shield -= absorbed;
  damage -= absorbed;
  const lost = Math.min(target.hp, damage);
  target.hp -= lost;
  emit(world, { type: "damageDealt", source, target, amount: lost, skillId });
  if (target.hp <= 0) kill(world, target, source);
  return lost;
};

/** Heals a unit up to its max HP, scaled by its statuses' healing multiplier. Returns the HP restored. */
export const healUnit = (world: World, target: Unit, amount: number): number => {
  if (!isAlive(target)) return 0;
  const value = Math.round(amount * healingTaken(world, target));
  const restored = Math.min(target.base.maxHp - target.hp, value);
  target.hp += restored;
  return restored;
};

/** Adds a shield to a unit, scaled like healing. */
export const shieldUnit = (world: World, target: Unit, amount: number): void => {
  if (!isAlive(target)) return;
  target.shield += Math.round(amount * healingTaken(world, target));
};

/** Puts a status on a unit, refreshing its duration if it is already there. The status must be registered. */
export const applyStatus = (world: World, target: Unit, id: StatusId, turns: number, sourceUid?: string): void => {
  if (!isAlive(target)) return;
  getStatus(world.host, id);
  const existing = target.statuses.find((s) => s.id === id);
  if (existing) existing.turns = Math.max(existing.turns, turns);
  else target.statuses.push({ id, turns, sourceUid });
};

/** Adds to a counter on a unit and returns the new value. */
export const addStack = (target: Unit, key: string, amount: number): number => {
  target.stacks[key] = (target.stacks[key] ?? 0) + amount;
  return target.stacks[key] ?? 0;
};

/** Swaps the lanes of two living units of the same side (Rinka's Spirit Swap). Returns false when the swap is not allowed. */
export const swapLanes = (world: World, a: Unit, b: Unit): boolean => {
  if (a === b || a.side !== b.side || !isAlive(a) || !isAlive(b)) return false;
  const [la, lb] = [a.lane, b.lane];
  a.lane = lb;
  b.lane = la;
  emit(world, { type: "unitMoved", unit: a, from: la, to: lb });
  emit(world, { type: "unitMoved", unit: b, from: lb, to: la });
  return true;
};

/**
 * Pulls a living unit into a lane on its own side (Rinka's Charm pulls the prey opposite her). If a living unit of that side
 * already stands there, the two swap lanes; a lane held by a dead unit cannot be entered. Returns false when nothing moved.
 */
export const pullToLane = (world: World, unit: Unit, lane: Unit["lane"]): boolean => {
  if (!isAlive(unit) || unit.lane === lane) return false;
  const occupant = world.state.units.find((u) => u.side === unit.side && u.lane === lane);
  if (occupant && !isAlive(occupant)) return false;
  if (occupant) return swapLanes(world, unit, occupant);
  if (!world.state.openLanes.includes(lane)) return false;
  const from = unit.lane;
  unit.lane = lane;
  emit(world, { type: "unitMoved", unit, from, to: lane });
  return true;
};
