import { oppositeOf } from "../../engine/cast.ts";
import { dealDamage, isAlive } from "../../engine/combat.ts";
import { getSkill, type HeroDef, type World } from "../../engine/host.ts";
import type { Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";

const B = BALANCE.mirri;

/** Stack on Mirri: the Mirror, the total damage her skills have stored since her last Q or E released it. */
export const MIRROR = "mirri.mirror";

/** The R a unit carries, unless it is Copycat itself (copying a copy would never end: not an exclusion list). */
const copyableR = (world: World, source: Unit | null) => {
  const copied = source ? world.host.heroes.get(source.heroId)?.skills.R : undefined;
  return copied && copied.id !== "mirri.r" ? copied : null;
};

/**
 * Mirri, the Looking-Glass Witch (docs/heroes/mirri.md). A mage who copies the enemy's wide R to charge her Mirror, then
 * releases it through a Q poke or her frontal E. Her R copies an enemy R and casts it at once with the borrow rules of
 * docs/ENGINE.md.
 */
export const mirri: HeroDef = {
  id: "mirri",
  name: "Mirri",
  role: "mage",
  damageType: "magic",
  stats: { ...B.stats },
  passive: {
    onEvent: (world, carrier, event) => {
      // Afterimage: every skill Mirri casts stores its total damage in the Mirror (a copy is counted once, by Copycat).
      // Her next Q or E releases p1 of the Mirror on its target; the released damage is not stored again.
      if (event.type !== "skillResolved" || event.caster !== carrier || event.origin === "copied") return;
      const slot = getSkill(world.host, event.skillId).slot;
      const stored = carrier.stacks[MIRROR] ?? 0;
      if ((slot === "Q" || slot === "E") && stored > 0) {
        const target = event.targets.find((t) => t.side !== carrier.side && isAlive(t));
        if (target) {
          const bonus = Math.round(stored * B.p1);
          carrier.stacks[MIRROR] = 0;
          world.state.log.push(`Afterimage: Gương của Mirri xả thêm ${bonus}`);
          dealDamage(world, carrier, target, bonus, carrier.damageType, "mirri.passive");
        }
      }
      carrier.stacks[MIRROR] = (carrier.stacks[MIRROR] ?? 0) + event.damageDealt;
    },
    onDeath: (_world, carrier) => {
      carrier.stacks[MIRROR] = 0;
    },
  },
  skills: {
    Q: {
      id: "mirri.q",
      slot: "Q",
      name: "Hex Palm",
      speed: "normal",
      cost: B.q0,
      target: { kind: "oneEnemy" },
      resolve: (ctx) => {
        for (const target of ctx.targets) ctx.deal(target, ctx.power({ base: B.q1, terms: [{ stat: "ap", ratio: B.q2 }] }), "magic");
      },
    },
    E: {
      id: "mirri.e",
      slot: "E",
      name: "Mirror Feast",
      speed: "normal",
      cost: B.e0,
      target: { kind: "opposite" },
      resolve: (ctx) => {
        for (const target of ctx.targets) {
          const amount = ctx.power({ base: B.e1, terms: [{ stat: "ap", ratio: B.e2 }, { stat: "targetMaxHp", ratio: B.e3 }] }, target);
          ctx.heal(ctx.caster, ctx.deal(target, amount, "magic") * B.e4);
        }
      },
    },
    R: {
      id: "mirri.r",
      slot: "R",
      name: "Copycat",
      speed: "quick",
      target: { kind: "opposite" },
      // Owner, 2026-11-29: the copied R's mana cost + r0. Unplayable with nothing to copy.
      cost: (world, caster) => {
        const copied = copyableR(world, oppositeOf(world, caster));
        if (!copied) return null;
        const base = typeof copied.cost === "number" ? copied.cost : copied.cost(world, caster, []);
        return base === null ? null : base + (copied.spend?.min ?? 0) + B.r0;
      },
      resolve: (ctx) => {
        const source = ctx.targets[0] ?? null;
        if (!source) return ctx.log("Copycat hụt: không có tướng để copy");
        const copied = copyableR(ctx.world, source);
        if (!copied) return ctx.log("Copycat hụt: không copy được Copycat");
        ctx.log(`Mirri copy ${copied.name} của ${source.heroId}`);
        ctx.castCopied(copied.id, ctx.innerTargets);
      },
    },
  },
};
