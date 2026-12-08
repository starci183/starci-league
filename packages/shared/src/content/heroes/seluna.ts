import { aliveOf } from "../../engine/cast.ts";
import { healUnit, isAlive, statusFlag } from "../../engine/combat.ts";
import { pass } from "../../engine/game.ts";
import type { HeroDef, World } from "../../engine/host.ts";
import type { CastContext } from "../../engine/skill.ts";
import type { Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";

const B = BALANCE.seluna;
/** Legacy mark registration key; the flat kit never creates or reads this counter. */
export const LIGHT = "seluna.light";

const canHeal = (world: World, caster: Unit, target: Unit): boolean =>
  isAlive(target) && !target.token && target.side === caster.side
  && (target === caster || !statusFlag(world, target, "blocksAllyHelp"));

// Use the actual chain on a disposable state, so armor, shields, redirects, multi-hits and guards stay authoritative.
const needsRescue = (world: World, ally: Unit): boolean => {
  const threshold = B.e3 * ally.base.maxHp;
  if (ally.hp < threshold) return true;
  if (world.state.chain.length === 0 || !world.state.priority) return false;
  const hero = world.host.heroes.get(ally.heroId);
  if (!hero) return false;
  let threatened = false;
  const heroes = new Map(world.host.heroes);
  heroes.set(hero.id, {
    ...hero,
    passive: {
      ...hero.passive,
      onEvent: (sim, carrier, event) => {
        if (event.type === "damageDealt" && event.target.uid === ally.uid && event.target.hp < threshold) threatened = true;
        hero.passive?.onEvent?.(sim, carrier, event);
      },
    },
  });
  const sim: World = { host: { ...world.host, heroes }, state: structuredClone(world.state) };
  sim.state.passes = 1;
  pass(sim, world.state.priority);
  return threatened;
};

const healOne = (ctx: CastContext, flat: number, missingRatio: number): void => {
  const [ally] = ctx.targets;
  if (!ally || !canHeal(ctx.world, ctx.caster, ally)) return;
  ctx.heal(ally, flat + missingRatio * Math.max(0, ally.base.maxHp - ally.hp));
};

/** Large direct heals work from summon onward, without accumulated resources or HP payments. */
export const seluna: HeroDef = {
  id: "seluna", name: "Seluna", role: "support", damageType: "magic", stats: { ...B.stats },
  passive: {
    onEvent: (world, carrier, event) => {
      if (event.type === "standby" && event.side === carrier.side) {
        const ally = aliveOf(world, carrier.side).filter((u) => canHeal(world, carrier, u))
          .sort((a, b) => a.hp - b.hp)[0];
        if (ally) healUnit(world, carrier, ally, B.p3);
      }
    },
  },
  skills: {
    Q: {
      id: "seluna.q", slot: "Q", name: "Ánh Trăng", speed: "normal", cost: B.q0,
      target: { kind: "oneAlly" },
      resolve: (ctx) => healOne(ctx, B.q1, B.q2),
    },
    E: {
      id: "seluna.e", slot: "E", name: "Trăng Chở Che", speed: "quick",
      cost: (world, caster, targets) => {
        const [ally] = targets;
        return ally && canHeal(world, caster, ally) && needsRescue(world, ally) ? B.e0 : null;
      },
      target: { kind: "oneAlly" },
      resolve: (ctx) => healOne(ctx, B.e1, B.e2),
    },
    R: {
      id: "seluna.r", slot: "R", name: "Trăng Tròn", speed: "normal", cost: B.r0,
      target: { kind: "allAllies" },
      resolve: (ctx) => {
        const allies = ctx.targets.filter((u) => canHeal(ctx.world, ctx.caster, u));
        if (allies.length === 0) return;
        for (const ally of allies) ctx.heal(ally, B.r1 + B.r2 * Math.max(0, ally.base.maxHp - ally.hp));
      },
    },
  },
};
