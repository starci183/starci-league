import { aliveOf } from "../../engine/cast.ts";
import { dealDamage, isAlive, statusFlag } from "../../engine/combat.ts";
import type { HeroDef, World } from "../../engine/host.ts";
import type { CastContext } from "../../engine/skill.ts";
import type { Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";
import { aimedAtSide, topLinkIsSingleTarget } from "../targeting.ts";

const B = BALANCE.seluna;
/** Stack on Seluna: Holy Light. No cap (owner, 2026-11-29). */
export const LIGHT = "seluna.light";
/** Stack on Seluna: HP she restored to her side that has not made a whole Holy Light yet. */
export const HEAL_ACC = "seluna.healAcc";
/** Skill id of the passive's extra basic-attack damage. */
const PASSIVE_HIT = "seluna.passive";

/**
 * Healing multiplier from Holy Light for a unit: every living Seluna on its side adds p2 per Light. Read by side, so a Mirri on
 * Seluna's side copying the R gets it too, an enemy Mirri does not.
 */
export const lightMult = (world: World, target: Unit): number =>
  aliveOf(world, target.side)
    .filter((u) => u.heroId === "seluna")
    .reduce((m, u) => m * (1 + B.p2 * (u.stacks[LIGHT] ?? 0)), 1);

/**
 * Heals through Seluna's Holy Light, then (only when Seluna herself casts: borrow rule 4) turns the HP restored to her side
 * into Holy Light, one per p1 HP, keeping the remainder.
 */
const starHeal = (ctx: CastContext, target: Unit, amount: number): number => {
  const restored = ctx.heal(target, amount * lightMult(ctx.world, target));
  const me = ctx.caster;
  if (me.heroId === "seluna" && target.side === me.side && restored > 0) {
    const acc = (me.stacks[HEAL_ACC] ?? 0) + restored;
    const gained = Math.floor(acc / B.p1);
    me.stacks[HEAL_ACC] = acc - gained * B.p1;
    if (gained > 0) me.stacks[LIGHT] = (me.stacks[LIGHT] ?? 0) + gained;
  }
  return restored;
};

/** E answers an enemy link that selects exactly one champion, when that champion is another ally the caster may heal. */
const exchangeable = (world: World, caster: Unit, target: Unit | undefined): boolean =>
  !!target &&
  target !== caster &&
  topLinkIsSingleTarget(world) &&
  aimedAtSide(world, caster.side).includes(target) &&
  !statusFlag(world, target, "blocksAllyHelp");

/**
 * Seluna, the Starhealer (docs/heroes/seluna.md). A support healer: the HP she restores to her side becomes Holy Light, which
 * strengthens every heal she gives; her side's basic attacks hit harder while the attacker has more HP than its target. Q is a
 * falling star that heals her, E pays her own HP for a big heal on an ally being targeted, R heals the whole team (double below
 * 40% HP). Isolated allies get nothing from her (the engine's `ctx.heal` handles it).
 */
export const seluna: HeroDef = {
  id: "seluna",
  name: "Seluna",
  role: "support",
  damageType: "magic",
  stats: { ...B.stats },
  passive: {
    onEvent: (world, carrier, event) => {
      if (event.type !== "basicAttack") return;
      const { attacker, target } = event;
      if (attacker.side !== carrier.side || target.side === carrier.side) return;
      if (!isAlive(attacker) || !isAlive(target) || attacker.hp <= target.hp) return;
      const bonus = B.p3 + B.p4 * carrier.base.ap;
      dealDamage(world, carrier, target, bonus, attacker.damageType, PASSIVE_HIT);
    },
    onDeath: (_world, carrier) => {
      const light = carrier.stacks[LIGHT] ?? 0;
      carrier.stacks[LIGHT] = light - Math.floor(light * B.p5);
    },
  },
  skills: {
    Q: {
      id: "seluna.q",
      slot: "Q",
      name: "Falling Star",
      speed: "normal",
      cost: B.q0,
      target: { kind: "oneEnemy" },
      resolve: (ctx) => {
        for (const target of ctx.targets) {
          const lost = ctx.deal(target, ctx.power({ base: B.q1, terms: [{ stat: "ap", ratio: B.q2 }] }), "magic");
          if (lost > 0 && isAlive(ctx.caster)) starHeal(ctx, ctx.caster, ctx.power({ base: B.q3, terms: [{ stat: "ap", ratio: B.q4 }] }));
        }
      },
    },
    E: {
      id: "seluna.e",
      slot: "E",
      name: "Life Exchange",
      speed: "quick",
      // Quick only as an answer (V3): an enemy link aims at exactly one other ally, and that ally is the target.
      cost: (world, caster, targets) => (exchangeable(world, caster, targets[0]) ? B.e0 : null),
      target: { kind: "oneAlly" },
      resolve: (ctx) => {
        const [ally] = ctx.targets;
        if (!ally || ally === ctx.caster) return;
        // The HP is a price, not damage: no shield, no hooks, never below 1.
        ctx.caster.hp -= Math.max(0, Math.min(B.e1, ctx.caster.hp - 1));
        starHeal(ctx, ally, ctx.power({ base: B.e2, terms: [{ stat: "ap", ratio: B.e3 }] }));
      },
    },
    R: {
      id: "seluna.r",
      slot: "R",
      name: "Constellation Wish",
      speed: "normal",
      cost: B.r0,
      target: { kind: "allAllies" },
      resolve: (ctx) => {
        const amount = ctx.power({ base: B.r1, terms: [{ stat: "ap", ratio: B.r2 }] });
        for (const ally of ctx.targets) {
          const low = ally.hp / ally.base.maxHp < B.r3;
          starHeal(ctx, ally, low ? amount * B.r4 : amount);
        }
      },
    },
  },
};
