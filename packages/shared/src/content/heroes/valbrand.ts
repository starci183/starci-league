import type { HeroDef, World } from "../../engine/host.ts";
import { isAlive } from "../../engine/combat.ts";
import type { Unit } from "../../engine/types.ts";
import { LANE_COUNT } from "../../index.ts";
import { BALANCE } from "../balance.ts";
import { otherEnemies, targetedNow } from "../targeting.ts";

const B = BALANCE.valbrand;
const ID = "valbrand";
/** Stack on Valbrand: the turn (both sides' `turnsTaken` summed) his cast counters below belong to. */
export const CAST_TURN = "valbrand.castTurn";
/** Stacks on Valbrand: his Q, E and R casts in the turn `CAST_TURN`. */
export const CASTS = { Q: "valbrand.castsQ", E: "valbrand.castsE", R: "valbrand.castsR" } as const;
const LIMITS = { Q: B.q4, E: B.e6, R: B.r4 } as const;
type Slot = keyof typeof CASTS;

/** A number that changes every turn of either side. */
const turnKey = (world: World): number => world.state.players.A.turnsTaken + world.state.players.B.turnsTaken;

/** Casts of a slot Valbrand made this turn. Only Valbrand is limited: a borrowed cast by another hero is not counted. */
const castsThisTurn = (world: World, unit: Unit, slot: Slot): number =>
  unit.stacks[CAST_TURN] === turnKey(world) ? (unit.stacks[CASTS[slot]] ?? 0) : 0;

const limitReached = (world: World, unit: Unit, slot: Slot): boolean =>
  unit.heroId === ID && castsThisTurn(world, unit, slot) >= LIMITS[slot];

/** Counts a resolved cast (a fizzled link is not counted). */
const countCast = (world: World, unit: Unit, slot: Slot): void => {
  if (unit.heroId !== ID) return;
  const key = turnKey(world);
  if (unit.stacks[CAST_TURN] !== key) {
    unit.stacks[CAST_TURN] = key;
    for (const s of Object.values(CASTS)) unit.stacks[s] = 0;
  }
  unit.stacks[CASTS[slot]] = (unit.stacks[CASTS[slot]] ?? 0) + 1;
};

/** Steadfast: Q and E deal +p4 per enemy lane without a living hero (out of all 5). Only Valbrand's own passive. */
export const steadfastAmp = (world: World, caster: Unit): number => {
  if (caster.heroId !== ID) return 1;
  const held = new Set(world.state.units.filter((u) => u.side !== caster.side && isAlive(u)).map((u) => u.lane));
  return 1 + B.p4 * (LANE_COUNT - held.size);
};

/**
 * Valbrand, the Iron Vanguard (docs/heroes/valbrand.md), the old Garen. A fighter whose skills scale on AD with physical damage,
 * so it is the reference case for a mage borrowing an AD skill (borrow rules 1 and 2). Steadfast: bonus max HP for empty item
 * slots, and Q and E hit harder the emptier the enemy board. Q twice, E and R once per turn.
 */
export const valbrand: HeroDef = {
  id: ID,
  name: "Valbrand",
  role: "fighter",
  damageType: "physical",
  // Steadfast max HP: no items exist yet, so every slot is empty and the bonus is applied once to the base stats.
  stats: { ...B.stats, maxHp: Math.round(B.stats.maxHp * (1 + B.p1 + B.p2 * B.p3)) },
  skills: {
    Q: {
      id: "valbrand.q",
      slot: "Q",
      name: "Silencing Strike",
      speed: "normal",
      cost: (world, caster) => (limitReached(world, caster, "Q") ? null : B.q0),
      target: { kind: "opposite" },
      resolve: (ctx) => {
        countCast(ctx.world, ctx.caster, "Q");
        const amp = steadfastAmp(ctx.world, ctx.caster);
        for (const target of ctx.targets) {
          ctx.deal(target, ctx.power({ base: B.q1, terms: [{ stat: "ad", ratio: B.q2 }] }) * amp, "physical");
          ctx.status(target, "silence", B.q3);
        }
      },
    },
    E: {
      id: "valbrand.e",
      slot: "E",
      name: "Iron Whirl",
      speed: "quick",
      // Old Garen E: played on his own turn, or Quick as an answer when an enemy targets him.
      cost: (world, caster) =>
        limitReached(world, caster, "E") ? null : world.state.chain.length === 0 || targetedNow(world, caster) ? B.e0 : null,
      target: { kind: "opposite" },
      resolve: (ctx) => {
        countCast(ctx.world, ctx.caster, "E");
        const amp = steadfastAmp(ctx.world, ctx.caster);
        let lost = 0;
        for (const target of ctx.targets) {
          const full = ctx.power({ base: B.e1, terms: [{ stat: "ad", ratio: B.e2 }] }) * amp;
          const others = otherEnemies(ctx.world, ctx.caster, target, B.e4);
          lost += ctx.deal(target, full, "physical");
          for (const other of others) lost += ctx.deal(other, full * B.e5, "physical");
        }
        if (lost > 0 && isAlive(ctx.caster)) ctx.heal(ctx.caster, lost * B.e3);
      },
    },
    R: {
      id: "valbrand.r",
      slot: "R",
      name: "Vanguard's Verdict",
      speed: "normal",
      cost: (world, caster) => (limitReached(world, caster, "R") ? null : B.r0),
      target: { kind: "oneEnemy" },
      resolve: (ctx) => {
        countCast(ctx.world, ctx.caster, "R");
        for (const target of ctx.targets) {
          const sameLane = target.lane === ctx.caster.lane ? B.r3 : 1;
          ctx.deal(target, ctx.power({ base: B.r1, terms: [{ stat: "targetMaxHp", ratio: B.r2 }] }, target) * sameLane, "true");
        }
      },
    },
  },
};
