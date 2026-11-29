import { hasStatus } from "../../engine/combat.ts";
import type { CastContext } from "../../engine/skill.ts";
import type { HeroDef, StatusDef } from "../../engine/host.ts";
import { rollCount } from "../../engine/rng.ts";
import type { Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";
import { targetedNow } from "../targeting.ts";

const B = BALANCE.solenne;
/** Status and stack on the carrier of Dawn Riposte's armor: the status times it, the stack holds how much armor it gives. */
export const DAWNGUARD = "solenne.dawnguard";

/** The unit's armor with Dawn Riposte's temporary armor while it lasts (base armor already holds Dawnplate for Solenne). */
export const armorOf = (unit: Unit): number => unit.base.armor + (hasStatus(unit, DAWNGUARD) ? (unit.stacks[DAWNGUARD] ?? 0) : 0);

/** `base + ratio × armor` for the caster, counting Dawnguard armor too (the engine's `armor` term reads base armor only). */
const byArmor = (ctx: CastContext, base: number, ratio: number): number =>
  ctx.power({ base, terms: [{ stat: "armor", ratio }] }) + ratio * (armorOf(ctx.caster) - ctx.caster.base.armor);

/** Stun turns in X,Y units: the whole part sure, the fraction a chance of one more turn. */
const stun = (ctx: CastContext, target: Unit, turns: number): void => {
  const rolled = rollCount(ctx.world.state, turns);
  if (rolled > 0) ctx.status(target, "stun", rolled);
};

/** Dawn Riposte's armor: physical hits on the carrier land as if its armor were higher by the stored amount. */
export const dawnguard: StatusDef = {
  id: DAWNGUARD,
  name: "Giáp Bình Minh",
  harmful: false,
  beforeHitTaken: (_world, carrier, hit) => {
    if (hit.type !== "physical") return;
    const armor = Math.max(0, carrier.base.armor);
    hit.amount *= (100 + armor) / (100 + Math.max(0, armorOf(carrier)));
  },
};

/**
 * Solenne, the Dawn Shield (docs/heroes/solenne.md). Every skill scales on armor. Q stuns the enemy opposite, E answers the
 * one targeting her (stunned, its link fizzles) and thickens her armor, R hits every enemy and stuns the one opposite long.
 */
export const solenne: HeroDef = {
  id: "solenne",
  name: "Solenne",
  role: "tank",
  damageType: "physical",
  // Dawnplate: +p1 of her base armor, always on.
  stats: { ...B.stats, armor: B.stats.armor * (1 + B.p1) },
  skills: {
    Q: {
      id: "solenne.q",
      slot: "Q",
      name: "Sunrise Bash",
      speed: "normal",
      cost: B.q0,
      target: { kind: "opposite" },
      resolve: (ctx) => {
        for (const target of ctx.targets) {
          ctx.deal(target, byArmor(ctx, B.q1, B.q2), "physical");
          stun(ctx, target, byArmor(ctx, B.q3, B.q4));
        }
      },
    },
    E: {
      id: "solenne.e",
      slot: "E",
      name: "Dawn Riposte",
      speed: "quick",
      cost: (world, caster) => (targetedNow(world, caster) ? B.e0 : null),
      target: { kind: "self" },
      resolve: (ctx) => {
        // The sword strikes the one whose link this answers; stunned at resolution, that link fizzles.
        const enemy = ctx.answered ? ctx.world.state.units.find((u) => u.uid === ctx.answered?.casterUid) : undefined;
        const stunTurns = byArmor(ctx, B.e3, B.e4);
        if (enemy && enemy.side !== ctx.caster.side) {
          ctx.deal(enemy, byArmor(ctx, B.e1, B.e2), "magic");
          stun(ctx, enemy, stunTurns);
        }
        const bonus = byArmor(ctx, B.e5, B.e6);
        ctx.caster.stacks[DAWNGUARD] = bonus;
        ctx.status(ctx.caster, DAWNGUARD, B.e7);
      },
    },
    R: {
      id: "solenne.r",
      slot: "R",
      name: "Daybreak",
      speed: "normal",
      cost: B.r0,
      target: { kind: "allEnemies" },
      resolve: (ctx) => {
        const damage = byArmor(ctx, B.r1, B.r2);
        const stunTurns = byArmor(ctx, B.r3, B.r4);
        const opposite = ctx.opposite(ctx.caster);
        for (const target of ctx.targets) {
          ctx.deal(target, damage, "magic");
          if (target === opposite) stun(ctx, target, stunTurns);
        }
      },
    },
  },
};
