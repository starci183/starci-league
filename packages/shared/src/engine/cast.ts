import { addStack, applyStatus, dealDamage, emit, healUnit, isAlive, kill, log, placeSlotMark, shieldUnit, statusFlag, tokenOf, withDamageAction } from "./combat.ts";
import { evaluate } from "./formula.ts";
import { getSkill, getStatus, heroOfSkill, type World } from "./host.ts";
import type { CastContext, SkillModule, TargetSpec } from "./skill.ts";
import type { ChainLink, Origin, Unit } from "./types.ts";

/** The living enemy hero standing in the unit's lane, if any (a token stands in no lane: it has no opposite). */
export const oppositeOf = (world: World, unit: Unit): Unit | null =>
  unit.token ? null : (world.state.units.find((u) => !u.token && u.side !== unit.side && u.lane === unit.lane && isAlive(u)) ?? null);

/** Living heroes of a side (tokens in the summon slot are left out: see `tokenOf`). */
export const aliveOf = (world: World, side: Unit["side"]): Unit[] =>
  world.state.units.filter((u) => u.side === side && isAlive(u) && !u.token);

/**
 * Whether `target` counts as "the hero in front of" `unit` for a fighter's lane rule (owner 2026-12-05, "Khoá theo tướng"): the
 * hero opposite it now, or the hero that stood opposite it when the link now resolving was put on the chain (`ChainLink.frontUid`,
 * locked at cast: it stays "in front" after a swap, pull or dodge moved it away).
 */
export const inFront = (world: World, unit: Unit, target: Unit): boolean =>
  target === oppositeOf(world, unit) || (!!world.resolving && world.resolving.casterUid === unit.uid && world.resolving.frontUid === target.uid);

/**
 * Keeps the chosen targets that a spec allows; fills automatic specs (self, opposite, all). An enemy token is hit by
 * `allEnemies` and may be chosen by `oneEnemy` / `upToEnemies` only when the skill `targetsTokens`.
 *
 * `locked` (owner 2026-12-05, "Khoá theo tướng"): `chosen` are the units a chain link locked when it was put on the chain. An
 * `opposite` skill then keeps the unit that stood opposite at cast (wherever it stands now) instead of re-reading the lane; a
 * dead, Stealthed or taunt-blocked unit still drops out as for `oneEnemy`. Area kinds ignore it and are re-read.
 */
export const pickTargets = (world: World, caster: Unit, spec: TargetSpec, chosen: Unit[], targetsTokens = false, locked = false): Unit[] => {
  const foeSide = caster.side === "A" ? "B" : "A";
  const heroes = aliveOf(world, foeSide);
  const token = tokenOf(world, foeSide);
  const enemies = token ? [...heroes, token] : heroes;
  // Stealthed enemies cannot be picked one by one (all-enemy skills still hit them); a taunting enemy must be picked.
  const visible = (targetsTokens ? enemies : heroes).filter((u) => !statusFlag(world, u, "untargetable"));
  const taunting = visible.filter((u) => statusFlag(world, u, "taunts"));
  const pickable = taunting.length > 0 ? taunting : visible;
  const allies = aliveOf(world, caster.side);
  switch (spec.kind) {
    case "self":
      return [caster];
    case "opposite": {
      if (locked) return chosen.filter((u) => pickable.includes(u)).slice(0, 1);
      const opposite = oppositeOf(world, caster);
      return opposite && pickable.includes(opposite) ? [opposite] : [];
    }
    case "oppositeAndAdjacent":
      // An area around the caster's lane: no single pick, so Stealth and Taunt do not matter; tokens stand in no lane.
      return caster.token ? [] : heroes.filter((u) => Math.abs(u.lane - caster.lane) <= 1);
    case "allEnemies":
      return enemies;
    case "allAllies":
      return allies;
    case "oneEnemy":
      return chosen.filter((u) => pickable.includes(u)).slice(0, 1);
    case "upToEnemies":
      return chosen.filter((u) => pickable.includes(u)).slice(0, spec.count);
    case "oneAlly":
      return chosen.filter((u) => allies.includes(u)).slice(0, 1);
  }
};

/**
 * Resolves one skill: builds the context with the borrow rules, runs the module, then reports the cast to every passive.
 * Returns the total HP the skill took from enemies.
 */
export const resolveSkill = (
  world: World,
  caster: Unit,
  skillId: string,
  origin: Origin,
  chosen: Unit[],
  innerChosen: Unit[] = [],
  amp = 1,
  opts: {
    damageScale?: number;
    answered?: ChainLink | null;
    spent?: number;
    fixedTargets?: boolean;
    /** `chosen` are a chain link's locked units (`pickTargets` `locked`); absent for a copied cast, which reads the board now. */
    locked?: boolean;
    /** The link's `frontUid`: the hero opposite the caster at cast. Absent for a copied cast (the hero opposite now). */
    frontUid?: string | null;
    onDamageBlocked?: (amount: number) => void;
  } = {},
): number => withDamageAction(world, () => {
  // A recycled cast (a Shell) is scaled by its caster's `recycledPower`, read now (Cinderclaw: 1 + p2 × Scrap at resolution).
  if (origin === "recycled") amp *= world.host.heroes.get(caster.heroId)?.recycledPower?.(world, caster) ?? 1;
  const damageScale = opts.damageScale ?? 1;
  const answered = opts.answered ?? null;
  const skill = getSkill(world.host, skillId);
  // A redirected link (Borvik's Bulwark) keeps the guard as its target, whatever its target spec would pick.
  const targets = opts.fixedTargets ? chosen.filter(isAlive) : pickTargets(world, caster, skill.target, chosen.filter(isAlive), skill.targetsTokens, !!opts.locked);
  const lockedFront = opts.frontUid === undefined ? undefined : world.state.units.find((u) => u.uid === opts.frontUid && isAlive(u));
  const front = opts.frontUid === undefined ? oppositeOf(world, caster) : (lockedFront ?? null);
  let dealt = 0;
  const ctx: CastContext = {
    world,
    caster,
    origin,
    skillId,
    nativeHeroId: heroOfSkill(world.host, skillId),
    targets,
    innerTargets: innerChosen.filter(isAlive),
    power: (formula, target = null) => evaluate(formula, caster, target, origin),
    deal: (target, amount, type) => {
      const converted = origin !== "own" && type !== "true" ? caster.damageType : type;
      // Count the raw portion removed by the answer, independently of mitigation, Shield and remaining HP.
      if (isAlive(target) && target.side !== caster.side && amount > 0) opts.onDamageBlocked?.(amount * amp * Math.max(0, 1 - damageScale));
      const lost = dealDamage(world, caster, target, amount * amp * damageScale, converted, skillId);
      if (target.side !== caster.side) dealt += lost;
      return lost;
    },
    // healUnit / shieldUnit refuse an ally's help to an Isolated unit (its own still works).
    heal: (target, amount) => healUnit(world, caster, target, amount * amp),
    shield: (target, amount, kind) => shieldUnit(world, caster, target, amount * amp, kind),
    status: (target, id, turns) => {
      // A recycled cast keeps its damage but loses its crowd control (Cinderclaw's Shell).
      if (origin === "recycled" && getStatus(world.host, id).crowdControl) return;
      applyStatus(world, target, id, turns, caster.uid, skillId);
    },
    addStack: (target, key, amount) => addStack(target, key, amount, skillId),
    execute: (target) => kill(world, target, caster),
    opposite: (unit) => oppositeOf(world, unit),
    front,
    inFront: (target) => target === front || target === oppositeOf(world, caster),
    castCopied: (innerId, innerTargets, innerAmp = 1) => {
      // The outer cast's scale carries into the copy (a copy skill played from a mage's temporary card stays at its power).
      dealt += resolveSkill(world, caster, innerId, "copied", innerTargets, [], innerAmp * amp, { damageScale, answered, onDamageBlocked: opts.onDamageBlocked });
    },
    // A copied `spend` skill (Mirri copying Sunbeam) resolves at its minimum spend.
    spent: opts.spent ?? (origin === "copied" ? (skill.spend?.min ?? 0) : 0),
    answered,
    answer: ({ exclude, redirectTo, ...mod }) => {
      if (!answered) return;
      answered.mod = { ...mod, byUid: caster.uid, bySkillId: skillId };
      // A weaker shard ward blocks less, so its reflected budget also falls once (not twice).
      if (mod.reflectShards !== undefined) answered.mod.damageScale = Math.max(0, 1 - (1 - mod.damageScale) * amp);
      if (exclude && exclude.length > 0) answered.mod.excludeUids = exclude;
      if (redirectTo) answered.mod.redirectUid = redirectTo;
    },
    markSlot: (lane, amount, type, source) => {
      const converted = origin !== "own" && type !== "true" ? caster.damageType : type;
      const mark = placeSlotMark(world, caster, lane, amount * amp * damageScale, converted, skillId, source);
      if (mark) opts.onDamageBlocked?.(amount * amp * Math.max(0, 1 - damageScale));
    },
    log: (text) => log(world, text),
  };
  skill.resolve(ctx);
  emit(world, { type: "skillResolved", caster, skillId, origin, targets, damageDealt: dealt });
  return dealt;
});
