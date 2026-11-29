import { dealDamage, hasStatus, isAlive, statusFlag } from "../../engine/combat.ts";
import type { HeroDef, StatusDef, World } from "../../engine/host.ts";
import { rollCount } from "../../engine/rng.ts";
import { RULES } from "../../engine/rules.ts";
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

/** Per ally, the Shield this Zephyra last saw on it: a rise is Shield received, a drop is Shield spent. */
const seenKey = (zephyra: Unit): string => `zephyra.seen.${zephyra.uid}`;

/**
 * Keeps the Eye's AD/AP bonus equal to e3 × the carrier's current Shield. The bonus lives on the base stats as a tracked delta
 * (like Mordrek's Souls), so it adds up with other stat changes. No Shield, no Eye, or dead: the bonus is taken back and the
 * Eye ends.
 */
export const syncEye = (unit: Unit): void => {
  const active = isAlive(unit) && hasStatus(unit, EYE) && unit.shield > 0;
  const bonus = active ? Math.round(B.e3 * unit.shield) : 0;
  const applied = unit.stacks[EYE_BONUS] ?? 0;
  if (bonus !== applied) {
    unit.base.ad += bonus - applied;
    unit.base.ap += bonus - applied;
    unit.stacks[EYE_BONUS] = bonus;
  }
  if (!active && hasStatus(unit, EYE)) unit.statuses = unit.statuses.filter((s) => s.id !== EYE);
};

/** Syncs every Eye on the board, dead carriers included (a death clears statuses without calling their hooks). */
const syncEyes = (world: World): void => {
  for (const unit of world.state.units) if (unit.stacks[EYE_BONUS] || hasStatus(unit, EYE)) syncEye(unit);
};

/**
 * Watches the Shields of Zephyra's side. The engine has no "shield given" event, so the passive compares each ally's Shield
 * with the last value it saw, on every event: a rise is Shield received. Tailwind thickens it right away (+p2 per Tailwind),
 * and every p1 received, bonus included, makes one more Tailwind.
 */
const trackShields = (world: World, zephyra: Unit): void => {
  const key = seenKey(zephyra);
  for (const ally of world.state.units) {
    if (ally.side !== zephyra.side || !isAlive(ally)) continue;
    const seen = ally.stacks[key] ?? 0;
    if (ally.shield > seen) {
      const gained = ally.shield - seen;
      const isolated = ally !== zephyra && statusFlag(world, ally, "blocksAllyHelp");
      const bonus = isolated ? 0 : Math.round(gained * B.p2 * (zephyra.stacks[TAILWIND] ?? 0));
      ally.shield += bonus;
      const acc = (zephyra.stacks[SHIELD_ACC] ?? 0) + gained + bonus;
      const made = Math.floor(acc / B.p1);
      zephyra.stacks[SHIELD_ACC] = acc - made * B.p1;
      if (made > 0) zephyra.stacks[TAILWIND] = (zephyra.stacks[TAILWIND] ?? 0) + made;
    }
    ally.stacks[key] = ally.shield;
  }
};

/**
 * Tailwind's attack speed: an ally that still has a Shield attacks p3 faster per Tailwind. The engine reads `base.attackSpeed`,
 * which Rinka and Pyrra overwrite, so the bonus is rolled as its own extra hits right after the attack (same average hits).
 */
const tailwindHits = (world: World, zephyra: Unit, attacker: Unit, target: Unit): void => {
  if (attacker.side !== zephyra.side || !isAlive(attacker) || attacker.shield <= 0) return;
  const hits = rollCount(world.state, B.p3 * (zephyra.stacks[TAILWIND] ?? 0));
  for (let i = 0; i < hits && isAlive(target) && isAlive(attacker); i++) {
    dealDamage(world, attacker, target, attacker.base.ad * RULES.roleAttack[attacker.role], attacker.damageType, null);
  }
};

/** Eye of the Storm (docs/heroes/zephyra.md): +AD and +AP equal to e3 × the carrier's current Shield, until the Shield breaks. */
export const eyeOfTheStorm: StatusDef = {
  id: EYE,
  name: "Mắt Bão",
  onEvent: (world) => syncEyes(world),
};

/**
 * Zephyra, the Gale Sylph (docs/heroes/zephyra.md). Every Shield her side receives feeds Tailwind, which makes later Shields
 * thicker and shielded allies attack faster. Q turns her side's Shields into damage and a Stun, E answers an enemy aiming at an
 * ally with a Shield and Eye of the Storm, R answers it with a Shield and a heal on the whole team.
 */
export const zephyra: HeroDef = {
  id: "zephyra",
  name: "Zephyra",
  role: "support",
  damageType: "magic",
  stats: { ...B.stats },
  passive: {
    onEvent: (world, carrier, event) => {
      if (event.type === "basicAttack") tailwindHits(world, carrier, event.attacker, event.target);
      trackShields(world, carrier);
      syncEyes(world);
    },
    onDeath: (world, carrier) => {
      const wind = carrier.stacks[TAILWIND] ?? 0;
      carrier.stacks[TAILWIND] = wind - Math.floor(wind * B.p4);
      syncEyes(world);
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
          syncEye(target);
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
