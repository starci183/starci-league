import { oppositeOf } from "../../engine/cast.ts";
import { dealDamage } from "../../engine/combat.ts";
import type { HeroDef } from "../../engine/host.ts";

/** Counter on Mirri: the bonus her next basic attack deals (30% of the last skill's damage). */
const AFTERIMAGE = "mirri.afterimage";

/**
 * Mirri, the Looking-Glass Witch (docs/heroes/mirri.md). Her R copies the R of the enemy opposite and casts it at once
 * as a copied cast; the copied module runs unchanged, with the borrow rules of docs/ENGINE.md.
 */
export const mirri: HeroDef = {
  id: "mirri",
  name: "Mirri",
  role: "mage",
  damageType: "magic",
  stats: { maxHp: 340, ad: 62, ap: 0, armor: 30, mr: 34 },
  passive: {
    onEvent: (world, carrier, event) => {
      // Afterimage: after Mirri casts a skill (copied ones too), her next basic attack deals 30% of that skill's damage.
      if (event.type === "skillResolved" && event.caster === carrier) {
        carrier.stacks[AFTERIMAGE] = Math.round(event.damageDealt * 0.3);
      }
      if (event.type === "basicAttack" && event.attacker === carrier) {
        const bonus = carrier.stacks[AFTERIMAGE] ?? 0;
        carrier.stacks[AFTERIMAGE] = 0;
        if (bonus > 0) {
          world.state.log.push(`Afterimage: Mirri đánh thêm ${bonus}`);
          dealDamage(world, carrier, event.target, bonus, carrier.damageType, "mirri.passive");
        }
      }
    },
  },
  skills: {
    Q: {
      id: "mirri.q",
      slot: "Q",
      name: "Hex Palm",
      speed: "normal",
      cost: 20,
      target: { kind: "oneEnemy" },
      resolve: (ctx) => {
        for (const target of ctx.targets) ctx.deal(target, ctx.power({ base: 50, terms: [{ stat: "ad", ratio: 1 }] }), "magic");
      },
    },
    E: {
      id: "mirri.e",
      slot: "E",
      name: "Mirror Feast",
      speed: "normal",
      cost: 30,
      target: { kind: "opposite" },
      resolve: (ctx) => {
        for (const target of ctx.targets) {
          const amount = ctx.power({ base: 0, terms: [{ stat: "targetMaxHp", ratio: 0.08 }, { stat: "ad", ratio: 0.3 }] }, target);
          const lost = ctx.deal(target, amount, "magic");
          ctx.heal(ctx.caster, lost * 0.5);
        }
      },
    },
    R: {
      id: "mirri.r",
      slot: "R",
      name: "Copycat",
      speed: "quick",
      // Owner, 2026-11-29: the copied R's mana cost + 20. Unplayable with no enemy opposite, or facing another Copycat
      // (copying a copy would never end; this blocks the recursion, it is not an exclusion list).
      cost: (world, caster) => {
        const opposite = oppositeOf(world, caster);
        const copied = opposite ? world.host.heroes.get(opposite.heroId)?.skills.R : undefined;
        if (!copied || copied.id === "mirri.r") return null;
        const base = typeof copied.cost === "number" ? copied.cost : copied.cost(world, caster);
        return base === null ? null : base + 20;
      },
      target: { kind: "opposite" },
      resolve: (ctx) => {
        const opposite = ctx.targets[0];
        if (!opposite) return ctx.log("Copycat hụt: không có tướng đối diện");
        const copied = ctx.world.host.heroes.get(opposite.heroId)?.skills.R;
        if (!copied || copied.id === "mirri.r") return ctx.log("Copycat hụt: không copy được Copycat");
        ctx.log(`Mirri copy ${copied.name} của ${opposite.heroId}`);
        ctx.castCopied(copied.id, ctx.innerTargets);
      },
    },
  },
};
