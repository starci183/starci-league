import { addStack, applyStatus, dealDamage, emit, healUnit, isAlive, kill, log, placeSlotMark, shieldUnit, statusFlag, tokenOf } from "./combat.ts";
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
 * Keeps the chosen targets that a spec allows; fills automatic specs (self, opposite, all). An enemy token is hit by
 * `allEnemies` and may be chosen by `oneEnemy` / `upToEnemies` only when the skill `targetsTokens`.
 */
export const pickTargets = (world: World, caster: Unit, spec: TargetSpec, chosen: Unit[], targetsTokens = false): Unit[] => {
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
  opts: { damageScale?: number; answered?: ChainLink | null; spent?: number; fixedTargets?: boolean } = {},
): number => {
  const damageScale = opts.damageScale ?? 1;
  const answered = opts.answered ?? null;
  const skill = getSkill(world.host, skillId);
  // A redirected link (Borvik's Bulwark) keeps the guard as its target, whatever its target spec would pick.
  const targets = opts.fixedTargets ? chosen.filter(isAlive) : pickTargets(world, caster, skill.target, chosen.filter(isAlive), skill.targetsTokens);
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
    castCopied: (innerId, innerTargets, innerAmp = 1) => {
      // The outer cast's scale carries into the copy (a copy skill played from a mage's temporary card stays at its power).
      dealt += resolveSkill(world, caster, innerId, "copied", innerTargets, [], innerAmp * amp, { damageScale });
    },
    // A copied `spend` skill (Mirri copying Sunbeam) resolves at its minimum spend.
    spent: opts.spent ?? (origin === "copied" ? (skill.spend?.min ?? 0) : 0),
    answered,
    answer: ({ exclude, redirectTo, ...mod }) => {
      if (!answered) return;
      answered.mod = { ...mod, byUid: caster.uid, bySkillId: skillId };
      if (exclude && exclude.length > 0) answered.mod.excludeUids = exclude;
      if (redirectTo) answered.mod.redirectUid = redirectTo;
    },
    markSlot: (lane, amount, type) => {
      const converted = origin !== "own" && type !== "true" ? caster.damageType : type;
      placeSlotMark(world, caster, lane, amount * amp * damageScale, converted, skillId);
    },
    log: (text) => log(world, text),
  };
  skill.resolve(ctx);
  emit(world, { type: "skillResolved", caster, skillId, origin, targets, damageDealt: dealt });
  return dealt;
};
