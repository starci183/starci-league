import { addStack, applyStatus, dealDamage, emit, healUnit, isAlive, kill, log, shieldUnit, statusFlag } from "./combat.ts";
import { evaluate } from "./formula.ts";
import { getSkill, getStatus, heroOfSkill, type World } from "./host.ts";
import type { CastContext, SkillModule, TargetSpec } from "./skill.ts";
import type { ChainLink, Origin, Unit } from "./types.ts";

/** The living enemy standing in the unit's lane, if any. */
export const oppositeOf = (world: World, unit: Unit): Unit | null =>
  world.state.units.find((u) => u.side !== unit.side && u.lane === unit.lane && isAlive(u)) ?? null;

/** Living units of a side. */
export const aliveOf = (world: World, side: Unit["side"]): Unit[] => world.state.units.filter((u) => u.side === side && isAlive(u));

/** Keeps the chosen targets that a spec allows; fills automatic specs (self, opposite, all). */
export const pickTargets = (world: World, caster: Unit, spec: TargetSpec, chosen: Unit[]): Unit[] => {
  const enemies = aliveOf(world, caster.side === "A" ? "B" : "A");
  // Stealthed enemies cannot be picked one by one (all-enemy skills still hit them).
  const pickable = enemies.filter((u) => !statusFlag(world, u, "untargetable"));
  const allies = aliveOf(world, caster.side);
  switch (spec.kind) {
    case "self":
      return [caster];
    case "opposite": {
      const opposite = oppositeOf(world, caster);
      return opposite && pickable.includes(opposite) ? [opposite] : [];
    }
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
  const targets = opts.fixedTargets ? chosen.filter(isAlive) : pickTargets(world, caster, skill.target, chosen.filter(isAlive));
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
    // An Isolated unit gets no heal or shield from its allies (its own still work).
    heal: (target, amount) =>
      target !== caster && target.side === caster.side && statusFlag(world, target, "blocksAllyHelp") ? 0 : healUnit(world, target, amount * amp),
    shield: (target, amount) => {
      if (target !== caster && target.side === caster.side && statusFlag(world, target, "blocksAllyHelp")) return;
      shieldUnit(world, target, amount * amp);
    },
    status: (target, id, turns) => {
      // A recycled cast keeps its damage but loses its crowd control (Cinderclaw's Shell).
      if (origin === "recycled" && getStatus(world.host, id).crowdControl) return;
      applyStatus(world, target, id, turns, caster.uid);
    },
    addStack: (target, key, amount) => addStack(target, key, amount),
    execute: (target) => kill(world, target, caster),
    opposite: (unit) => oppositeOf(world, unit),
    castCopied: (innerId, innerTargets, innerAmp = 1) => {
      dealt += resolveSkill(world, caster, innerId, "copied", innerTargets, [], innerAmp, { damageScale });
    },
    // A copied `spend` skill (Mirri copying Sunbeam) resolves at its minimum spend.
    spent: opts.spent ?? (origin === "copied" ? (skill.spend?.min ?? 0) : 0),
    answered,
    answer: (mod) => {
      if (answered) answered.mod = { ...mod, byUid: caster.uid, bySkillId: skillId };
    },
    log: (text) => log(world, text),
  };
  skill.resolve(ctx);
  emit(world, { type: "skillResolved", caster, skillId, origin, targets, damageDealt: dealt });
  return dealt;
};
