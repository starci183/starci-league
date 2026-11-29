import { pickTargets } from "../../engine/cast.ts";
import { dealDamage, isAlive } from "../../engine/combat.ts";
import { getSkill, type HeroDef, type World } from "../../engine/host.ts";
import type { Unit } from "../../engine/types.ts";

/** Prisms, stored on the enemy that carries them, so any caster's Shardfall can read them. No cap (owner, 2026-11-29). */
export const PRISM = "lirien.prism";
/** Extra damage per Prism on each skill hit by Lirien: share of the target's max HP. */
export const PRISM_HP = 0.005;
/** Skill id of the passive's extra damage, so it never counts as a new hit. */
const PRISM_HIT = "lirien.passive";

const Q_TIERS = [
  { base: 20, ap: 0.15 },
  { base: 25, ap: 0.18 },
  { base: 30, ap: 0.2 },
] as const;
const R_TIERS = [
  { base: 80, ap: 0.6, perPrism: 15 },
  { base: 100, ap: 0.7, perPrism: 20 },
] as const;
const tier = <T>(tiers: readonly T[], rank: number): T => tiers[Math.min(rank, tiers.length - 1)] as T;

/** Crystal Ward answers a skill that selects exactly one champion, when that champion is on Lirien's side. */
const singleTargetKinds = new Set(["oneEnemy", "opposite"]);
const wardable = (world: World, caster: Unit): boolean => {
  const top = world.state.chain.at(-1);
  if (!top || top.attack || top.side === caster.side) return false;
  const enemy = world.state.units.find((u) => u.uid === top.casterUid);
  if (!enemy) return false;
  const skill = getSkill(world.host, top.skillId);
  if (!singleTargetKinds.has(skill.target.kind)) return false;
  const chosen = top.targetUids.map((uid) => world.state.units.find((u) => u.uid === uid)).filter((u): u is Unit => !!u && isAlive(u));
  const [target] = pickTargets(world, enemy, skill.target, chosen);
  return !!target && target.side === caster.side;
};

/**
 * Lirien, the Crystal Queen (docs/heroes/lirien.md). Every time her skills damage an enemy, that hit deals extra damage per
 * Prism the enemy carries, then adds a Prism. Q fires three shards, R scales with Prisms, E answers a skill aimed at one of
 * her champions: it deals 30% less and she reflects 60% of it at its caster.
 */
export const lirien: HeroDef = {
  id: "lirien",
  name: "Lirien",
  role: "mage",
  damageType: "magic",
  stats: { maxHp: 330, ad: 60, ap: 0, armor: 29, mr: 36 },
  passive: {
    onEvent: (world, carrier, event) => {
      // Prism Shatter listens to Lirien's own skill hits (borrow rule 4): a borrowed cast by Lirien counts, Mirri's copy does not.
      if (event.type === "damageDealt" && event.source === carrier && event.skillId !== null && event.skillId !== PRISM_HIT) {
        const target = event.target;
        if (target.side === carrier.side) return;
        const prisms = target.stacks[PRISM] ?? 0;
        if (prisms > 0 && isAlive(target)) {
          dealDamage(world, carrier, target, target.base.maxHp * PRISM_HP * prisms, "magic", PRISM_HIT);
        }
        if (isAlive(target)) target.stacks[PRISM] = prisms + 1;
      }
      // A carrier that dies loses its Prisms.
      if (event.type === "unitDied" && event.unit.side !== carrier.side) event.unit.stacks[PRISM] = 0;
    },
  },
  skills: {
    Q: {
      id: "lirien.q",
      slot: "Q",
      name: "Shard Bolt",
      speed: "normal",
      cost: 15,
      target: { kind: "oneEnemy" },
      ranks: { pointsPerRank: 3, maxRank: 2 },
      resolve: (ctx) => {
        const t = tier(Q_TIERS, ctx.rank);
        for (const target of ctx.targets) {
          for (let shard = 0; shard < 3 && isAlive(target); shard++) {
            ctx.deal(target, ctx.power({ base: t.base, terms: [{ stat: "ap", ratio: t.ap }] }), "magic");
          }
        }
      },
    },
    E: {
      id: "lirien.e",
      slot: "E",
      name: "Crystal Ward",
      speed: "quick",
      // Owner, 2026-11-29: 80 mana, only as an answer to an enemy skill that selects one champion of Lirien's side.
      cost: (world, caster) => (wardable(world, caster) ? 80 : null),
      target: { kind: "self" },
      resolve: (ctx) => {
        ctx.answer({ damageScale: 0.7, reflect: 0.6 });
        ctx.log("Crystal Ward: chiêu bị giảm 30%, Lirien sẽ phản 60%");
      },
    },
    R: {
      id: "lirien.r",
      slot: "R",
      name: "Shardfall",
      speed: "normal",
      cost: 60,
      target: { kind: "allEnemies" },
      ranks: { pointsPerRank: 1, maxRank: 1 },
      resolve: (ctx) => {
        const t = tier(R_TIERS, ctx.rank);
        for (const target of ctx.targets) {
          const prisms = target.stacks[PRISM] ?? 0;
          ctx.deal(target, ctx.power({ base: t.base + t.perPrism * prisms, terms: [{ stat: "ap", ratio: t.ap }] }), "magic");
        }
      },
    },
  },
};
