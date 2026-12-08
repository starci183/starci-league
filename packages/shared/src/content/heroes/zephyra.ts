import { aliveOf } from "../../engine/cast.ts";
import { hasStatus, shieldUnit, statusFlag, totalShield } from "../../engine/combat.ts";
import type { GameEvent } from "../../engine/events.ts";
import type { HeroDef, StatusDef, UnitHooks, World } from "../../engine/host.ts";
import type { CastContext } from "../../engine/skill.ts";
import type { Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";
import { aimedAtSide, topLinkIsSingleTarget } from "../targeting.ts";

const B = BALANCE.zephyra;
/** Legacy mark-catalog identifier only; Zephyra no longer creates, reads or spends this resource. */
export const TAILWIND: string = "zephyra.tailwind";
const STORM = "zephyra.eye";
const SHIELDS = ["shield", "shieldPhysical", "shieldMagic"] as const;

const livingZephyra = (world: World, side: Unit["side"]): Unit | undefined =>
  aliveOf(world, side).find((u) => u.heroId === "zephyra");

// The engine merges grants of each Shield kind. Remember its full granted size, not just the last hit's remainder.
// This is only per-layer bookkeeping, cleared on break; it never increases passive or skill power.
// Serialized counters preserve the eventual transfer size through partial damage and reconnects.
const trackShields = (unit: Unit): Array<number> => {
  const broken: Array<number> = [];
  for (const kind of SHIELDS) {
    const previousKey = `zephyra.${kind}.remaining`;
    const sizeKey = `zephyra.${kind}.size`;
    const previous = unit.stacks[previousKey] ?? 0;
    const current = unit[kind] ?? 0;
    const size = (unit.stacks[sizeKey] ?? previous) + Math.max(0, current - previous);
    if (previous > 0 && current === 0) broken.push(size);
    // Clear all broken layers before emitting new Shield events, avoiding duplicate transfers in nested hooks.
    unit.stacks[previousKey] = current;
    unit.stacks[sizeKey] = current > 0 ? size : 0;
  }
  return broken;
};

const stormCarrier = (world: World, side: Unit["side"]): Unit | undefined =>
  aliveOf(world, side).find((u) => hasStatus(u, STORM));

const stopWatching = (world: World, side: Unit["side"]): void => {
  if (livingZephyra(world, side) || stormCarrier(world, side)) return;
  // No listener can follow Shields while the passive and R are both absent. Do not revive stale pre-death layers.
  for (const unit of world.state.units.filter((u) => u.side === side && !u.token)) {
    for (const kind of SHIELDS) {
      delete unit.stacks[`zephyra.${kind}.remaining`];
      delete unit.stacks[`zephyra.${kind}.size`];
    }
  }
};

const passBrokenShields = (world: World, carrier: Unit, target: Unit): void => {
  const broken = trackShields(target);
  for (const size of broken) {
    const owner = livingZephyra(world, carrier.side);
    const storm = stormCarrier(world, carrier.side);
    const source = storm ?? owner;
    if (!source) continue;
    // Adjacency follows the broken carrier's current lane; dead occupants and the summon slot are never recipients.
    const next = aliveOf(world, carrier.side)
      .filter((u) => u.hp > 0 && Math.abs(u.lane - target.lane) === 1
        && (u === source || !statusFlag(world, u, "blocksAllyHelp")))
      .sort((a, b) => a.hp - b.hp || a.lane - b.lane)[0];
    if (next) shieldUnit(world, source, next, size * (storm ? 1 : B.p4));
  }
};

const observeShields = (world: World, carrier: Unit, event: GameEvent): void => {
  if (event.type === "shielded" && event.target.side === carrier.side && !event.target.token) {
    trackShields(event.target);
  }
  if (event.type === "damageDealt" && event.target.side === carrier.side && !event.target.token) {
    passBrokenShields(world, carrier, event.target);
  }
  if (event.type === "unitDied" && event.unit.side === carrier.side) passBrokenShields(world, carrier, event.unit);
};

const watchHit: NonNullable<UnitHooks["beforeAnyHit"]> = (_world, carrier, hit) => {
  if (!hit.target.token && hit.target.side === carrier.side) trackShields(hit.target);
};

/** R's two-turn team wind, also functional on a copied cast without Zephyra's passive. Keeps its registered export/id. */
export const eyeOfTheStorm: StatusDef = {
  id: STORM,
  name: "Bão Lốc",
  harmful: false,
  beforeAnyHit: watchHit,
  onRemove: (world, carrier) => stopWatching(world, carrier.side),
  onEvent: (world, carrier, event) => {
    // One observer per side, even when every ally carries R and the native passive is also present.
    if (!livingZephyra(world, carrier.side) && stormCarrier(world, carrier.side) === carrier) observeShields(world, carrier, event);
  },
};

const shieldAlly = (ctx: CastContext, base: number, ratio: number): void => {
  const target = ctx.targets[0];
  if (!target || target.side !== ctx.caster.side || target.token) return;
  ctx.shield(target, ctx.power({ base, terms: [{ stat: "ap", ratio }] }));
};

/** Immediate shield support: flat shielded speed, Standby protection and broken Shields passed between adjacent lanes. */
export const zephyra: HeroDef = {
  id: "zephyra",
  name: "Zephyra",
  role: "support",
  damageType: "magic",
  stats: { ...B.stats },
  passive: {
    beforeAnyHit: watchHit,
    onDeath: (world, carrier) => stopWatching(world, carrier.side),
    onEvent: (world, carrier, event) => {
      if (livingZephyra(world, carrier.side) !== carrier) return;
      observeShields(world, carrier, event);
      if (event.type === "standby" && event.side === carrier.side) {
        const ally = aliveOf(world, carrier.side)
          .filter((u) => u === carrier || !statusFlag(world, u, "blocksAllyHelp"))
          .sort((a, b) => a.hp - b.hp || a.lane - b.lane)[0];
        if (ally) shieldUnit(world, carrier, ally, B.p5);
      }
    },
    attackSpeedBonus: (world, carrier, attacker) =>
      livingZephyra(world, carrier.side) === carrier && attacker.side === carrier.side && !attacker.token
        && totalShield(attacker) > 0 && (attacker === carrier || !statusFlag(world, attacker, "blocksAllyHelp"))
        ? B.p3 : 0,
  },
  skills: {
    Q: {
      id: "zephyra.q", slot: "Q", name: "Gió Giật", speed: "normal", cost: B.q0,
      target: { kind: "oneAlly" },
      resolve: (ctx) => shieldAlly(ctx, B.q1, B.q2),
    },
    E: {
      id: "zephyra.e", slot: "E", name: "Mắt Bão", speed: "quick",
      cost: (world, caster, targets) => {
        const top = world.state.chain.at(-1);
        const ally = targets[0];
        return top && !top.trigger && !top.spell && topLinkIsSingleTarget(world)
          && ally && aimedAtSide(world, caster.side).includes(ally) ? B.e0 : null;
      },
      target: { kind: "oneAlly" },
      resolve: (ctx) => shieldAlly(ctx, B.e1, B.e2),
    },
    R: {
      id: "zephyra.r", slot: "R", name: "Bão Lốc", speed: "normal", cost: B.r0,
      target: { kind: "allAllies" },
      resolve: (ctx) => {
        const allies = ctx.targets.filter((u) => u.side === ctx.caster.side && !u.token);
        if (allies.length === 0) return;
        const amount = ctx.power({ base: B.r1, terms: [{ stat: "ap", ratio: B.r2 }] });
        for (const target of allies) ctx.status(target, STORM, B.r3);
        for (const target of allies) ctx.shield(target, amount);
      },
    },
  },
};
