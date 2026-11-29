import type { HeroDef } from "../../engine/host.ts";
import type { Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";
import { targetedNow } from "../targeting.ts";

const B = BALANCE.aurelle;
/** Stack on Aurelle: Light. No cap. */
export const LIGHT = "aurelle.light";
/** Stack on Aurelle: mana her side spent that has not made a whole Light yet. */
const STUDY = "aurelle.study";

/** Extra damage from Light, only for Aurelle herself (a borrowed cast has no Light: borrow rule 4). */
const lightBonus = (caster: Unit): number => (caster.heroId === "aurelle" ? B.p2 * (caster.stacks[LIGHT] ?? 0) : 0);

/**
 * Aurelle, the Light Scholar (docs/heroes/aurelle.md). She learns Light from every mana her side spends from the shared pool;
 * Light adds damage to all her skills, E stuns once she has enough, and R Sunbeam lets the player choose how much mana to burn.
 */
export const aurelle: HeroDef = {
  id: "aurelle",
  name: "Aurelle",
  role: "mage",
  damageType: "magic",
  stats: { ...B.stats },
  passive: {
    onEvent: (_world, carrier, event) => {
      if (event.type !== "manaSpent" || event.side !== carrier.side) return;
      const study = (carrier.stacks[STUDY] ?? 0) + event.amount;
      const learnt = Math.floor(study / B.p1);
      carrier.stacks[STUDY] = study - learnt * B.p1;
      if (learnt > 0) carrier.stacks[LIGHT] = (carrier.stacks[LIGHT] ?? 0) + learnt;
    },
    onDeath: (_world, carrier) => {
      const light = carrier.stacks[LIGHT] ?? 0;
      carrier.stacks[LIGHT] = light - Math.floor(light * B.p3);
    },
  },
  skills: {
    Q: {
      id: "aurelle.q",
      slot: "Q",
      name: "Light Bind",
      speed: "quick",
      cost: (world, caster) => (targetedNow(world, caster) ? B.q0 : null),
      target: { kind: "self" },
      resolve: (ctx) => {
        // The band of light binds the one targeting Aurelle (the link this Quick answers).
        const enemy = ctx.answered ? ctx.world.state.units.find((u) => u.uid === ctx.answered?.casterUid) : undefined;
        if (enemy) ctx.deal(enemy, ctx.power({ base: B.q1, terms: [{ stat: "ap", ratio: B.q2 }] }) + lightBonus(ctx.caster), "magic");
        ctx.shield(ctx.caster, ctx.power({ base: B.q3, terms: [{ stat: "ap", ratio: B.q4 }] }));
      },
    },
    E: {
      id: "aurelle.e",
      slot: "E",
      name: "Lucent Orb",
      speed: "normal",
      cost: B.e0,
      target: { kind: "oneEnemy" },
      resolve: (ctx) => {
        const stuns = ctx.caster.heroId === "aurelle" && (ctx.caster.stacks[LIGHT] ?? 0) >= B.e3;
        for (const target of ctx.targets) {
          ctx.deal(target, ctx.power({ base: B.e1, terms: [{ stat: "ap", ratio: B.e2 }] }) + lightBonus(ctx.caster), "magic");
          if (stuns) ctx.status(target, "stun", B.e4);
        }
      },
    },
    R: {
      id: "aurelle.r",
      slot: "R",
      name: "Sunbeam",
      speed: "normal",
      cost: 0,
      spend: { min: B.r0, max: B.r1, step: B.r5 },
      target: { kind: "oneEnemy" },
      resolve: (ctx) => {
        for (const target of ctx.targets) {
          const amount = ctx.power({ base: B.r2 + B.r4 * ctx.spent, terms: [{ stat: "ap", ratio: B.r3 }] }) + lightBonus(ctx.caster);
          ctx.deal(target, amount, "magic");
        }
      },
    },
  },
};
