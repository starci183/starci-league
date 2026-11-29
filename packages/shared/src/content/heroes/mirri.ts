import { oppositeOf } from "../../engine/cast.ts";
import { dealDamage, isAlive } from "../../engine/combat.ts";
import { getSkill, type HeroDef, type World } from "../../engine/host.ts";
import type { Unit } from "../../engine/types.ts";

/** Stack on Mirri: the Mirror, the total damage her skills have stored since her last Q or E released it. */
export const MIRROR = "mirri.mirror";
/** Share of the Mirror her next Q or E deals as extra damage. */
export const MIRROR_RELEASE = 0.25;
/** Copycat at q1: every amount of the copied skill is multiplied by this. */
const COPYCAT_Q1_AMP = 1.2;

/** Q Hex Palm, E Mirror Feast numbers by tier q0, q1, q2 (docs/heroes/mirri.md). Q stays weaker than E at every tier. */
const Q_TIERS = [
  { base: 70, ap: 0.5 },
  { base: 80, ap: 0.55 },
  { base: 90, ap: 0.6 },
] as const;
const E_TIERS = [
  { base: 70, ap: 0.6, hp: 0.08, heal: 0.4 },
  { base: 85, ap: 0.65, hp: 0.09, heal: 0.5 },
  { base: 100, ap: 0.7, hp: 0.1, heal: 0.6 },
] as const;

const tier = <T>(tiers: readonly T[], rank: number): T => tiers[Math.min(rank, tiers.length - 1)] as T;

/** The enemy whose R Copycat copies: the enemy opposite at q0, the chosen enemy at q1. */
const copySource = (world: World, caster: Unit, rank: number, targets: Unit[]): Unit | null =>
  rank >= 1 ? (targets[0] ?? null) : oppositeOf(world, caster);

/** The R a source unit carries, unless it is Copycat itself (copying a copy would never end: not an exclusion list). */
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
  stats: { maxHp: 340, ad: 62, ap: 0, armor: 30, mr: 34 },
  passive: {
    onEvent: (world, carrier, event) => {
      // Afterimage: every skill Mirri casts stores its total damage in the Mirror (a copy is counted once, by Copycat).
      // Her next Q or E releases 25% of the Mirror on its target; the released damage is not stored again.
      if (event.type !== "skillResolved" || event.caster !== carrier || event.origin === "copied") return;
      const slot = getSkill(world.host, event.skillId).slot;
      const stored = carrier.stacks[MIRROR] ?? 0;
      if ((slot === "Q" || slot === "E") && stored > 0) {
        const target = event.targets.find((t) => t.side !== carrier.side && isAlive(t));
        if (target) {
          const bonus = Math.round(stored * MIRROR_RELEASE);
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
      cost: 15,
      target: { kind: "oneEnemy" },
      ranks: { pointsPerRank: 3, maxRank: 2 },
      resolve: (ctx) => {
        const t = tier(Q_TIERS, ctx.rank);
        for (const target of ctx.targets) ctx.deal(target, ctx.power({ base: t.base, terms: [{ stat: "ap", ratio: t.ap }] }), "magic");
      },
    },
    E: {
      id: "mirri.e",
      slot: "E",
      name: "Mirror Feast",
      speed: "normal",
      cost: 30,
      target: { kind: "opposite" },
      ranks: { pointsPerRank: 3, maxRank: 2 },
      resolve: (ctx) => {
        const t = tier(E_TIERS, ctx.rank);
        for (const target of ctx.targets) {
          const amount = ctx.power({ base: t.base, terms: [{ stat: "ap", ratio: t.ap }, { stat: "targetMaxHp", ratio: t.hp }] }, target);
          const wanted = ctx.deal(target, amount, "magic") * t.heal;
          const healed = ctx.heal(ctx.caster, wanted);
          // q2: the heal that overflows max HP becomes a shield.
          if (ctx.rank >= 2 && wanted > healed) ctx.shield(ctx.caster, wanted - healed);
        }
      },
    },
    R: {
      id: "mirri.r",
      slot: "R",
      name: "Copycat",
      speed: "quick",
      // q0 copies the enemy opposite; q1 (after the first Copycat) copies any chosen enemy at +20%.
      target: { kind: "oneEnemy" },
      ranks: { pointsPerRank: 1, maxRank: 1 },
      // Owner, 2026-11-29: the copied R's mana cost + 20. Unplayable with nothing to copy.
      cost: (world, caster, targets) => {
        const copied = copyableR(world, copySource(world, caster, caster.skills["mirri.r"]?.rank ?? 0, targets));
        if (!copied) return null;
        const base = typeof copied.cost === "number" ? copied.cost : copied.cost(world, caster, []);
        return base === null ? null : base + 20;
      },
      resolve: (ctx) => {
        const source = copySource(ctx.world, ctx.caster, ctx.rank, ctx.targets);
        if (!source) return ctx.log("Copycat hụt: không có tướng để copy");
        const copied = copyableR(ctx.world, source);
        if (!copied) return ctx.log("Copycat hụt: không copy được Copycat");
        ctx.log(`Mirri copy ${copied.name} của ${source.heroId}`);
        ctx.castCopied(copied.id, ctx.innerTargets, ctx.rank >= 1 ? COPYCAT_Q1_AMP : 1);
      },
    },
  },
};
