import { dealDamage, isAlive, kill } from "../../engine/combat.ts";
import type { HeroDef, StatusDef } from "../../engine/host.ts";

/** Prism marks, stored on the enemy that carries them, so any caster's Shardfall can read them. */
const PRISM = "lirien.prism";

/** Crystal Ward: the carrier reflects half of each enemy hit back to the attacker and takes the other half. */
export const crystalWard: StatusDef = {
  id: "lirien.crystal-ward",
  name: "Crystal Ward",
  beforeHitTaken: (world, carrier, hit) => {
    if (!hit.source || hit.source.side === carrier.side || hit.skillId === "lirien.reflect") return;
    const reflected = hit.amount / 2;
    hit.amount -= reflected;
    world.state.log.push(`Crystal Ward phản ${Math.round(reflected)} về ${hit.source.heroId}`);
    dealDamage(world, carrier, hit.source, reflected, "magic", "lirien.reflect");
  },
};

/**
 * Lirien, the Crystal Queen (docs/heroes/lirien.md). Her passive listens only to damage Lirien deals with a skill
 * (borrow rule 4): a stolen Shardfall in Mirri's hands reads the Prisms but adds none.
 */
export const lirien: HeroDef = {
  id: "lirien",
  name: "Lirien",
  role: "mage",
  damageType: "magic",
  stats: { maxHp: 330, ad: 60, ap: 0, armor: 29, mr: 36 },
  passive: {
    onEvent: (world, carrier, event) => {
      // Prism Shatter: each skill hit by Lirien adds a Prism; an enemy under 5% + 3% per Prism of its max HP is executed.
      // Any skill Lirien casts counts (her own or one she borrowed); basic attacks and the reflect do not.
      if (event.type !== "damageDealt" || event.source !== carrier || event.skillId === null) return;
      if (event.skillId === "lirien.reflect") return;
      const target = event.target;
      const prisms = (target.stacks[PRISM] = (target.stacks[PRISM] ?? 0) + 1);
      if (isAlive(target) && target.hp <= target.base.maxHp * (0.05 + 0.03 * prisms)) {
        world.state.log.push(`Prism Shatter: ${target.heroId} vỡ (${prisms} Lăng Kính)`);
        kill(world, target, carrier);
      }
    },
  },
  skills: {
    Q: {
      id: "lirien.q",
      slot: "Q",
      name: "Shard Bolt",
      speed: "normal",
      cost: 20,
      target: { kind: "oneEnemy" },
      resolve: (ctx) => {
        for (const target of ctx.targets) ctx.deal(target, ctx.power({ base: 60, terms: [{ stat: "ad", ratio: 0.8 }] }), "magic");
      },
    },
    E: {
      id: "lirien.e",
      slot: "E",
      name: "Crystal Ward",
      speed: "quick",
      cost: 30,
      target: { kind: "self" },
      resolve: (ctx) => ctx.status(ctx.caster, crystalWard.id, 1),
    },
    R: {
      id: "lirien.r",
      slot: "R",
      name: "Shardfall",
      speed: "normal",
      cost: 60,
      target: { kind: "allEnemies" },
      resolve: (ctx) => {
        for (const target of ctx.targets) {
          const prisms = target.stacks[PRISM] ?? 0;
          ctx.deal(target, ctx.power({ base: 80 + 25 * prisms, terms: [{ stat: "ad", ratio: 0.6 }] }), "magic");
        }
      },
    },
  },
};
