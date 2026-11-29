import { hasStatus, isAlive, removeStatus, statusFlag } from "../../engine/combat.ts";
import type { HeroDef, StatusDef, World } from "../../engine/host.ts";
import { rollCount } from "../../engine/rng.ts";
import type { Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";
import { aimedAtSide } from "../targeting.ts";

const B = BALANCE.zephyra;
/** Stack on Zephyra: Tailwind (Gió Thuận). No cap; she loses p4 of it when she dies. */
export const TAILWIND = "zephyra.tailwind";
/** Stack on Zephyra: Shield her side received that has not yet made a whole Tailwind. */
export const SHIELD_ACC = "zephyra.shieldAcc";
/** Status id of Eye of the Storm (Mắt Bão). */
export const EYE = "zephyra.eye";
/** Stack on the Eye carrier: the AD and AP the Eye currently adds to its base stats (so it can be taken back exactly). */
export const EYE_BONUS = "zephyra.eyeBonus";
/** The Eye lasts until the Shield breaks: a turn count that never runs out and still survives JSON. */
const FOREVER = Number.MAX_SAFE_INTEGER;

/** Takes the Eye's AD/AP bonus back off the base stats. */
const clearEyeBonus = (unit: Unit): void => {
  const applied = unit.stacks[EYE_BONUS] ?? 0;
  unit.base.ad -= applied;
  unit.base.ap -= applied;
  delete unit.stacks[EYE_BONUS];
};

/**
 * Keeps the Eye's AD/AP bonus equal to e3 × the carrier's current Shield. The bonus lives on the base stats as a tracked delta
 * (like Mordrek's Souls), so it adds up with other stat changes. No Shield or dead: the Eye ends, and its `onRemove` takes the
 * bonus back.
 */
export const syncEye = (world: World, unit: Unit): void => {
  if (!hasStatus(unit, EYE)) return;
  if (!isAlive(unit) || unit.shield <= 0) {
    removeStatus(world, unit, EYE);
    return;
  }
  const bonus = Math.round(B.e3 * unit.shield);
  const applied = unit.stacks[EYE_BONUS] ?? 0;
  if (bonus === applied) return;
  unit.base.ad += bonus - applied;
  unit.base.ap += bonus - applied;
  unit.stacks[EYE_BONUS] = bonus;
};

/** Eye of the Storm (docs/heroes/zephyra.md): +AD and +AP equal to e3 × the carrier's current Shield, until the Shield breaks. */
export const eyeOfTheStorm: StatusDef = {
  id: EYE,
  name: "Mắt Bão",
  harmful: false,
  // Every event may have moved the Shield (a hit, a new Shield): follow it.
  onEvent: (world, carrier) => syncEye(world, carrier),
  // However the Eye ends (the Shield breaks, the carrier dies, a cleanse), the bonus goes with it.
  onRemove: (_world, carrier) => clearEyeBonus(carrier),
};

/**
 * Zephyra, the Gale Sylph (docs/heroes/zephyra.md). Every Shield her side receives feeds Tailwind, which makes later Shields
 * thicker and shielded allies attack faster (engine hooks `beforeShield`, `shielded` and `attackSpeedBonus`). Q turns her side's Shields into damage and a Stun, E answers an enemy aiming at an
 * ally with a Shield and Eye of the Storm, R answers it with a Shield and a heal on the whole team.
 */
export const zephyra: HeroDef = {
  id: "zephyra",
  name: "Zephyra",
  role: "support",
  damageType: "magic",
  stats: { ...B.stats },
  passive: {
    // Tailwind thickens every Shield her side receives by p2 per Tailwind (an Isolated ally only gets its own Shields, plain).
    beforeShield: (world, carrier, s) => {
      const { target } = s;
      if (target.side !== carrier.side || (target !== carrier && statusFlag(world, target, "blocksAllyHelp"))) return;
      s.amount *= 1 + B.p2 * (carrier.stacks[TAILWIND] ?? 0);
    },
    // Every p1 of Shield her side receives, the Tailwind bonus included, makes one more Tailwind.
    onEvent: (_world, carrier, event) => {
      if (event.type !== "shielded" || event.target.side !== carrier.side) return;
      const acc = (carrier.stacks[SHIELD_ACC] ?? 0) + event.amount;
      const made = Math.floor(acc / B.p1);
      carrier.stacks[SHIELD_ACC] = acc - made * B.p1;
      if (made > 0) carrier.stacks[TAILWIND] = (carrier.stacks[TAILWIND] ?? 0) + made;
    },
    // A shielded ally attacks p3 faster per Tailwind.
    attackSpeedBonus: (_world, carrier, attacker) =>
      attacker.side === carrier.side && attacker.shield > 0 ? B.p3 * (carrier.stacks[TAILWIND] ?? 0) : 0,
    onDeath: (_world, carrier) => {
      const wind = carrier.stacks[TAILWIND] ?? 0;
      carrier.stacks[TAILWIND] = wind - Math.floor(wind * B.p4);
    },
  },
  skills: {
    Q: {
      id: "zephyra.q",
      slot: "Q",
      name: "Gale Burst",
      speed: "normal",
      cost: B.q0,
      target: { kind: "oneEnemy" },
      resolve: (ctx) => {
        // Reads the caster's side (a thief reads its own team) and does not spend the Shields.
        const shields = ctx.world.state.units.filter((u) => u.side === ctx.caster.side && isAlive(u)).reduce((sum, u) => sum + u.shield, 0);
        for (const target of ctx.targets) {
          ctx.deal(target, ctx.power({ base: B.q1, terms: [{ stat: "ap", ratio: B.q2 }] }) + B.q3 * shields, "magic");
          const turns = rollCount(ctx.world.state, ctx.power({ base: B.q4, terms: [{ stat: "ap", ratio: B.q5 }] }));
          if (turns > 0 && isAlive(target)) ctx.status(target, "stun", turns);
        }
      },
    },
    E: {
      id: "zephyra.e",
      slot: "E",
      name: "Eye of the Storm",
      speed: "quick",
      // Only as an answer: the chosen ally must be what the enemy attack or skill on top of the chain aims at.
      cost: (world, caster, targets) => {
        const ally = targets[0];
        return ally && aimedAtSide(world, caster.side).includes(ally) ? B.e0 : null;
      },
      target: { kind: "oneAlly" },
      resolve: (ctx) => {
        for (const target of ctx.targets) {
          ctx.shield(target, ctx.power({ base: B.e1, terms: [{ stat: "ap", ratio: B.e2 }] }));
          if (target.shield <= 0) continue;
          ctx.status(target, EYE, FOREVER);
          syncEye(ctx.world, target);
        }
      },
    },
    R: {
      id: "zephyra.r",
      slot: "R",
      name: "Sky Embrace",
      speed: "quick",
      // A team save: only while an enemy attack or skill on top of the chain aims at one of the caster's allies.
      cost: (world, caster) => (aimedAtSide(world, caster.side).length > 0 ? B.r0 : null),
      target: { kind: "allAllies" },
      resolve: (ctx) => {
        const amount = ctx.power({ base: B.r1, terms: [{ stat: "ap", ratio: B.r2 }] });
        for (const target of ctx.targets) {
          ctx.shield(target, amount);
          ctx.heal(target, amount * B.r3);
        }
      },
    },
  },
};
