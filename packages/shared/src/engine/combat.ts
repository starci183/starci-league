import type { GameEvent, StatusEndReason } from "./events.ts";
import { getHero, getStatus, type Hit, type Restore, type StatusDef, type StatusLanding, type UnitHooks, type World } from "./host.ts";
import { nextId } from "./rng.ts";
import { RULES } from "./rules.ts";
import { otherSide, TOKEN_LANE, type DamageType, type SlotMark, type SlotMarkSource, type Status, type StatusId, type Unit } from "./types.ts";

/** Whether a unit is on the board and alive. Dead units stay in their lane but are never targeted. */
export const isAlive = (unit: Unit): boolean => unit.respawnRound === null;

/** Whether a unit carries a status. */
export const hasStatus = (unit: Unit, id: StatusId): boolean => unit.statuses.some((s) => s.id === id);

/** Whether any status on the unit sets a flag (blocksActions, blocksSkills). */
/** The boolean flags a status can carry (see `StatusDef`). */
export type StatusFlag = "blocksActions" | "blocksSkills" | "untargetable" | "blocksAllyHelp" | "blocksAttacks" | "blocksMovement" | "taunts" | "cannotDie" | "blocksStatuses";

export const statusFlag = (world: World, unit: Unit, flag: StatusFlag): boolean =>
  unit.statuses.some((s) => getStatus(world.host, s.id)[flag] === true);

/** Product of the healing multipliers of the unit's statuses (1 when none applies). */
const healingTaken = (world: World, unit: Unit): number =>
  unit.statuses.reduce((m, s) => m * (getStatus(world.host, s.id).healingTaken ?? 1), 1);

/** Appends a line to the game log. */
export const log = (world: World, text: string): void => {
  world.state.log.push(text);
};

/**
 * Every set of hooks attached to a unit: its hero's passive (a token has none), then its worn items (each item id once, so
 * two copies of one item run its passive once), then its statuses.
 * A status the unit carries twice (a `perSource` one from two sources) is listed once: hooks receive the carrier, not the
 * entry, and read the entries themselves.
 */
export const hooksOf = (world: World, unit: Unit): UnitHooks[] => {
  const list: UnitHooks[] = [];
  const passive = unit.token ? undefined : getHero(world.host, unit.heroId).passive;
  if (passive) list.push(passive);
  for (const id of new Set(unit.items ?? [])) {
    const item = world.host.items.get(id);
    if (item) list.push(item);
  }
  const seen = new Set<StatusDef>();
  for (const status of unit.statuses) {
    const def = getStatus(world.host, status.id);
    if (seen.has(def)) continue;
    seen.add(def);
    list.push(def);
  }
  return list;
};

/** Every hook set of every living unit, for hooks that see all heals, Shields or attacks (they filter themselves). */
const livingHooks = (world: World): [Unit, UnitHooks][] =>
  world.state.units.filter(isAlive).flatMap((unit) => hooksOf(world, unit).map((hooks): [Unit, UnitHooks] => [unit, hooks]));

/**
 * Takes the status entries matching `match` off a unit, then calls each removed entry's `onRemove` and emits `statusRemoved`
 * with `reason` (why it ends, for the client's end VFX). Every removal of the engine and the content goes through here (or
 * `removeStatus`). Returns how many entries left.
 */
export const removeStatusWhere = (world: World, unit: Unit, match: (status: Status) => boolean, reason: StatusEndReason = "removed"): number => {
  const removed = unit.statuses.filter(match);
  if (removed.length === 0) return 0;
  unit.statuses = unit.statuses.filter((s) => !removed.includes(s));
  for (const status of removed) {
    getStatus(world.host, status.id).onRemove?.(world, unit, status);
    emit(world, { type: "statusRemoved", target: unit, id: status.id, reason });
  }
  return removed.length;
};

/** Removes a status from a unit (only the entry of `sourceUid` when given), calling its `onRemove`. Returns how many left. */
export const removeStatus = (world: World, unit: Unit, id: StatusId, sourceUid?: string, reason: StatusEndReason = "removed"): number =>
  removeStatusWhere(world, unit, (s) => s.id === id && (sourceUid === undefined || s.sourceUid === sourceUid), reason);

/** Attack speed of a unit's basic attacks now: its base (RULES.baseAttackSpeed when missing) plus every `attackSpeedBonus`. */
export const attackSpeedOf = (world: World, attacker: Unit): number =>
  livingHooks(world).reduce(
    (speed, [carrier, hooks]) => speed + (hooks.attackSpeedBonus?.(world, carrier, attacker) ?? 0),
    attacker.base.attackSpeed ?? RULES.baseAttackSpeed,
  );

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

/** The token in a side's summon slot, if any. */
export const tokenOf = (world: World, side: Unit["side"]): Unit | null =>
  world.state.units.find((u) => u.token && u.side === side && isAlive(u)) ?? null;

/** Takes a token off the board (killed, expired or replaced): its statuses leave first, then `tokenGone`. */
export const removeToken = (world: World, token: Unit, killer: Unit | null): void => {
  if (!world.state.units.includes(token)) return;
  removeStatusWhere(world, token, () => true, "death");
  token.hp = 0;
  token.shield = 0;
  token.shieldPhysical = 0;
  token.shieldMagic = 0;
  world.state.units = world.state.units.filter((u) => u !== token);
  log(world, `${token.heroId} rời ô triệu hồi`);
  emit(world, { type: "tokenGone", unit: token, killer });
};

/** What a token is: its kind (log and art key), its stats and how long it lasts. */
export type TokenSpec = {
  kind: string;
  maxHp: number;
  armor?: number;
  mr?: number;
  /** The token's own turns (its side's turn ends) before it leaves; absent = until it dies. */
  expiresTurns?: number;
};

/**
 * Puts a token in the summon slot of `owner`'s side (law: "Ô triệu hồi phụ", one slot per side outside the five lanes). A
 * token already there leaves first. Every role's basic attack may hit a token, single-target skills may not (unless the skill
 * says `targetsTokens`), all-enemy skills hit it. It never acts and never counts for lives. Returns the new token.
 */
export const summonToken = (world: World, owner: Unit, spec: TokenSpec): Unit => {
  const old = tokenOf(world, owner.side);
  if (old) removeToken(world, old, null);
  const token: Unit = {
    uid: nextId(world.state, "u"),
    heroId: spec.kind,
    side: owner.side,
    lane: TOKEN_LANE,
    role: owner.role,
    damageType: owner.damageType,
    base: { maxHp: spec.maxHp, ad: 0, ap: 0, armor: spec.armor ?? 0, mr: spec.mr ?? 0 },
    hp: spec.maxHp,
    shield: 0,
    statuses: [],
    stacks: {},
    respawnRound: null,
    cardlessUsed: true,
    token: true,
    ownerUid: owner.uid,
    ...(spec.expiresTurns === undefined ? {} : { expiresTurns: spec.expiresTurns }),
  };
  world.state.units.push(token);
  log(world, `${owner.heroId} triệu hồi ${spec.kind}`);
  return token;
};

/**
 * Kills a unit: it stays grey in its lane, its side loses a life, and it respawns RULES.respawnRounds later. Its statuses
 * leave (each `onRemove` runs), then its `onDeath` hooks. A token is not killed but leaves the board (no life lost).
 */
export const kill = (world: World, unit: Unit, killer: Unit | null): void => {
  if (!isAlive(unit)) return;
  if (unit.token) return removeToken(world, unit, killer);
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
  unit.shieldPhysical = 0;
  unit.shieldMagic = 0;
  unit.respawnRound = state.round + RULES.respawnRounds;
  removeStatusWhere(world, unit, () => true, "death");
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

/** A cancelled hit deals nothing; when a hook cancelled it as a miss (`Hit.missed`), the `missed` event says so. Returns 0. */
const missedHit = (world: World, hit: Hit): number => {
  if (hit.missed && hit.source) emit(world, { type: "missed", source: hit.source, target: hit.target, skillId: hit.skillId });
  return 0;
};

/** Scopes hit ordinals to one action, restoring the caller's budget after a nested cast or attack, even on failure. */
export const withDamageAction = <T>(world: World, run: () => T): T => {
  const previous = world.damageAction;
  world.damageAction = { id: nextId(world.state, "hit"), hits: new Map() };
  try {
    return run();
  } finally {
    world.damageAction = previous;
  }
};

/**
 * Deals damage through source/target hooks, mitigation, Shield and HP; returns HP lost.
 * Carried damage disables source hooks because its amount already includes those adjustments.
 * An unscoped direct hit opens its own action; reactions inherit the current action's per-source hit counts.
 */
export const dealDamage = (
  world: World,
  source: Unit | null,
  target: Unit,
  amount: number,
  type: DamageType,
  skillId: string | null,
  crit = false,
  applySourceHooks = true,
): number => {
  if (!world.damageAction) return withDamageAction(world, () => dealDamage(world, source, target, amount, type, skillId, crit, applySourceHooks));
  if (!isAlive(target) || amount <= 0) return 0;
  const hit: Hit = { source, target, amount, type, skillId, cancelled: false, crit };
  if (source && applySourceHooks) for (const hooks of hooksOf(world, source)) hooks.beforeHitDealt?.(world, source, hit);
  // A hit its source cancelled (Blind's miss, Sylvaren's Slow Arrow turning it into a slot mark) never reaches the target's hooks.
  if (hit.cancelled) return missedHit(world, hit);
  for (const hooks of hooksOf(world, target)) hooks.beforeHitTaken?.(world, target, hit);
  for (const [carrier, hooks] of livingHooks(world)) hooks.beforeAnyHit?.(world, carrier, hit);
  if (hit.cancelled) return missedHit(world, hit);
  if (hit.amount <= 0) return 0;
  let damage = Math.round(mitigate(target, hit.amount, hit.type));
  // A typed Shield matching the damage type absorbs first, then the plain Shield; true damage only meets the plain one.
  const typed = hit.type === "physical" ? "shieldPhysical" : hit.type === "magic" ? "shieldMagic" : null;
  if (typed) {
    const first = Math.min(target[typed] ?? 0, damage);
    if (first > 0) target[typed] = (target[typed] ?? 0) - first;
    damage -= first;
  }
  const absorbed = Math.min(target.shield, damage);
  target.shield -= absorbed;
  damage -= absorbed;
  // Undying: the carrier never drops below 1 HP while the status is on it.
  const floor = statusFlag(world, target, "cannotDie") ? 1 : 0;
  const lost = Math.max(0, Math.min(target.hp - floor, damage));
  target.hp -= lost;
  const action = world.damageAction;
  const eligible = source && !source.token && !target.token && source.side !== target.side && lost > 0;
  const hitIndex = eligible ? (action.hits.get(source.uid) ?? 0) + 1 : 0;
  if (eligible) action.hits.set(source.uid, hitIndex);
  emit(world, { type: "damageDealt", source, target, amount: lost, skillId, actionId: action.id, hitIndex, shieldAbsorbed: absorbed });
  if (hit.crit && source) emit(world, { type: "crit", source, target, skillId });
  if (target.hp <= 0) kill(world, target, source);
  return lost;
};

/**
 * Puts a delayed hit on an enemy slot (see `SlotMark`): `owner`'s side's Standby Phase detonates it on whoever stands in `lane`
 * of the other side then. `amount` is the damage before mitigation, fixed now. `source` opts into summed source waves;
 * omitted marks retain independent hits. Lanes outside 0..4 are ignored. Returns the mark.
 */
export const placeSlotMark = (
  world: World,
  owner: Unit,
  lane: number,
  amount: number,
  type: DamageType,
  skillId: string,
  source?: SlotMarkSource,
): SlotMark | null => {
  if (!Number.isInteger(lane) || lane < 0 || lane > 4 || amount <= 0) return null;
  const mark: SlotMark = { id: nextId(world.state, "m"), ownerUid: owner.uid, side: owner.side, lane, amount, type, skillId, ...(source === undefined ? {} : { source }) };
  (world.state.slotMarks ??= []).push(mark);
  log(world, `${owner.heroId} đặt dấu tên ${Math.round(amount)} lên ô đường ${lane} của phe ${otherSide(owner.side)}`);
  return mark;
};

/**
 * Detonates `side`'s pending marks at its Standby: sums each source stack, then resolves passive -> Q -> R as separate hits.
 * Owner, skill and damage type stay distinct for borrowed casts. Untagged marks retain individual hits after tagged waves.
 * Each wave re-reads its slot's living occupant; a downed occupant makes it fizzle. The owner may be dead (or absent: null).
 * Remove pending marks first so marks created by reactions wait for the next Standby.
 */
export const detonateSlotMarks = (world: World, side: Unit["side"]): void => {
  const { state } = world;
  const marks = (state.slotMarks ?? []).filter((m) => m.side === side);
  if (marks.length === 0) return;
  state.slotMarks = (state.slotMarks ?? []).filter((m) => m.side !== side);
  const waves = new Map<string, SlotMark>();
  for (const mark of marks) {
    const key = mark.source === undefined ? mark.id : JSON.stringify([mark.lane, mark.ownerUid, mark.skillId, mark.type, mark.source]);
    const wave = waves.get(key);
    if (wave) wave.amount += mark.amount;
    else waves.set(key, { ...mark });
  }
  const order: Record<SlotMarkSource, number> = { passive: 0, Q: 1, R: 2 };
  const ordered = [...waves.values()].sort((a, b) => (a.source === undefined ? 3 : order[a.source]) - (b.source === undefined ? 3 : order[b.source]));
  for (const mark of ordered) {
    if (state.winner) return;
    const target = state.units.find((u) => !u.token && u.side !== side && u.lane === mark.lane && isAlive(u)) ?? null;
    const owner = state.units.find((u) => u.uid === mark.ownerUid) ?? null;
    const damageDealt = target ? withDamageAction(world, () => dealDamage(world, owner, target, mark.amount, mark.type, mark.skillId)) : 0;
    if (!target) log(world, `Đợt dấu tên ở đường ${mark.lane} tan vì không có tướng còn sống`);
    emit(world, {
      type: "slotMarkDetonated", source: owner, markSource: mark.source ?? null, side, lane: mark.lane,
      target, amount: mark.amount, damageType: mark.type, skillId: mark.skillId, damageDealt,
    });
  }
};

/** An Isolated unit gets no heal or Shield from its allies; its own and its enemies' still land. */
const blockedHelp = (world: World, source: Unit | null, target: Unit): boolean =>
  !!source && source !== target && source.side === target.side && statusFlag(world, target, "blocksAllyHelp");

/** Runs a heal or Shield through every living unit's `beforeHeal` / `beforeShield`, then the target's healing multiplier. */
const restoreAmount = (world: World, r: Restore, hook: "beforeHeal" | "beforeShield"): number => {
  for (const [carrier, hooks] of livingHooks(world)) hooks[hook]?.(world, carrier, r);
  return Math.max(0, Math.round(r.amount * healingTaken(world, r.target)));
};

/**
 * Heals a unit up to its max HP. `source` is who heals (null for no one); every living unit's `beforeHeal` may change the
 * amount, then the target's statuses' healing multiplier applies. Emits `healed` with the HP really restored and returns it.
 */
export const healUnit = (world: World, source: Unit | null, target: Unit, amount: number): number => {
  if (!isAlive(target) || amount <= 0 || blockedHelp(world, source, target)) return 0;
  const value = restoreAmount(world, { source, target, amount }, "beforeHeal");
  const restored = Math.min(target.base.maxHp - target.hp, value);
  if (restored <= 0) return 0;
  target.hp += restored;
  emit(world, { type: "healed", source, target, amount: restored });
  return restored;
};

/** Which damage a Shield absorbs: any (plain), only physical, or only magic. */
export type ShieldKind = "all" | "physical" | "magic";

/** All Shield a unit holds, of every kind. */
export const totalShield = (unit: Unit): number => unit.shield + (unit.shieldPhysical ?? 0) + (unit.shieldMagic ?? 0);

/**
 * Adds a Shield to a unit, through `beforeShield` and the healing multiplier like a heal. `kind` limits what it absorbs
 * (default: any damage). Emits `shielded`; returns the Shield added.
 */
export const shieldUnit = (world: World, source: Unit | null, target: Unit, amount: number, kind: ShieldKind = "all"): number => {
  if (!isAlive(target) || amount <= 0 || blockedHelp(world, source, target)) return 0;
  const value = restoreAmount(world, { source, target, amount }, "beforeShield");
  if (value <= 0) return 0;
  if (kind === "physical") target.shieldPhysical = (target.shieldPhysical ?? 0) + value;
  else if (kind === "magic") target.shieldMagic = (target.shieldMagic ?? 0) + value;
  else target.shield += value;
  emit(world, { type: "shielded", source, target, amount: value });
  return value;
};

/**
 * Puts a status on a unit, refreshing its duration if it is already there (for a `perSource` status: already there from the
 * same source), then emits `statusApplied`. The status must be registered.
 */
export const applyStatus = (world: World, target: Unit, id: StatusId, turns: number, sourceUid?: string, skillId?: string): boolean => {
  if (!isAlive(target)) return false;
  const def = getStatus(world.host, id);
  // Stone form: no harmful status lands on the carrier.
  if (def.harmful && statusFlag(world, target, "blocksStatuses")) return false;
  const landing: StatusLanding = { target, id, turns, sourceUid, skillId, cancelled: false };
  for (const hooks of hooksOf(world, target)) hooks.beforeStatusTaken?.(world, target, landing);
  if (landing.cancelled) return false;
  const existing = target.statuses.find((s) => s.id === id && (!def.perSource || s.sourceUid === sourceUid));
  let landed = existing;
  if (existing) {
    existing.turns = Math.max(existing.turns, turns);
    if (skillId) existing.skillId = skillId;
  } else {
    landed = skillId ? { id, turns, sourceUid, skillId } : { id, turns, sourceUid };
    target.statuses.push(landed);
  }
  emit(world, {
    type: "statusApplied",
    target,
    id,
    turns: landed?.turns ?? turns,
    ...(sourceUid === undefined ? {} : { sourceUid }),
    ...(skillId === undefined ? {} : { skillId }),
  });
  return !!landed && target.statuses.includes(landed);
};

/** Adds to a counter on a unit and returns the new value. */
export const addStack = (target: Unit, key: string, amount: number, skillId?: string): number => {
  target.stacks[key] = (target.stacks[key] ?? 0) + amount;
  if (skillId) target.stackSkills = { ...target.stackSkills, [key]: skillId };
  return target.stacks[key] ?? 0;
};

/** Swaps the lanes of two living units of the same side (Rinka's Spirit Swap). Returns false when the swap is not allowed. */
export const swapLanes = (world: World, a: Unit, b: Unit): boolean => {
  if (a === b || a.side !== b.side || !isAlive(a) || !isAlive(b) || a.token || b.token) return false;
  if (statusFlag(world, a, "blocksMovement") || statusFlag(world, b, "blocksMovement")) return false;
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
  if (!isAlive(unit) || unit.token || lane === TOKEN_LANE || unit.lane === lane) return false;
  if (statusFlag(world, unit, "blocksMovement")) return false;
  const occupant = world.state.units.find((u) => u.side === unit.side && u.lane === lane);
  if (occupant && !isAlive(occupant)) return false;
  if (occupant) return swapLanes(world, unit, occupant);
  if (!world.state.openLanes.includes(lane)) return false;
  const from = unit.lane;
  unit.lane = lane;
  emit(world, { type: "unitMoved", unit, from, to: lane });
  return true;
};
