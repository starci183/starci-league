import { healUnit, isAlive } from "../../engine/combat.ts";
import type { HeroDef } from "../../engine/host.ts";
import type { Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";
import { otherEnemies } from "../targeting.ts";

const B = BALANCE.tiffany;
/** Stack on Tiffany: Fan points (Hâm Mộ). No cap. */
export const FANS = "tiffany.fans";
/** Stack on Tiffany: her own turns survived in a row (the encore streak); reset when she dies. */
export const STREAK = "tiffany.streak";

const fans = (u: Unit): number => (u.heroId === "tiffany" ? (u.stacks[FANS] ?? 0) : 0);

/**
 * Tiffany, the Pop Star (docs/heroes/tiffany.md). A support mage: every damage she deals heals her lowest-HP ally (Fan Love),
 * every other hero on the field cheers her each turn (Fan points, no cap), and her ultimate concert grows with them.
 */
export const tiffany: HeroDef = {
  id: "tiffany",
  name: "Tiffany",
  role: "mage",
  damageType: "magic",
  stats: { ...B.stats },
  passive: {
    onEvent: (world, carrier, event) => {
      // Fan Love: p1 of every damage she deals heals her lowest-HP ally (by HP share; she counts too).
      if (event.type === "damageDealt" && event.source === carrier && event.amount > 0 && event.target.side !== carrier.side) {
        const allies = world.state.units.filter((u) => u.side === carrier.side && !u.token && isAlive(u) && u.hp < u.base.maxHp);
        const weakest = allies.sort((a, b) => a.hp / a.base.maxHp - b.hp / b.base.maxHp)[0];
        if (weakest) healUnit(world, carrier, weakest, event.amount * B.p1);
      }
      // Fans: at the start of each of her side's turns, every other living hero on the field gives p2 Fan points, and the longer
      // she keeps singing the more come (owner: "thêm stack hâm mộ theo thời gian"): +p4 per turn of her current streak.
      if (event.type === "turnStart" && event.side === carrier.side) {
        const others = world.state.units.filter((u) => u !== carrier && !u.token && isAlive(u)).length;
        const streak = (carrier.stacks[STREAK] ?? 0) + 1;
        carrier.stacks[STREAK] = streak;
        carrier.stacks[FANS] = (carrier.stacks[FANS] ?? 0) + B.p2 * others + B.p4 * streak;
      }
    },
    onDeath: (_world, carrier) => {
      const f = carrier.stacks[FANS] ?? 0;
      carrier.stacks[FANS] = f - Math.floor(f * B.p3);
      carrier.stacks[STREAK] = 0;
    },
  },
  skills: {
    Q: {
      id: "tiffany.q",
      slot: "Q",
      name: "Encore Note",
      speed: "normal",
      cost: B.q0,
      target: { kind: "oneEnemy" },
      resolve: (ctx) => {
        for (const target of ctx.targets) {
          const amount = ctx.power({ base: B.q1, terms: [{ stat: "ap", ratio: B.q2 }] });
          ctx.deal(target, amount, "magic");
          // The note bounces once to another enemy for q3 of it.
          const [next] = otherEnemies(ctx.world, ctx.caster, target, 1);
          if (next) ctx.deal(next, amount * B.q3, "magic");
        }
      },
    },
    E: {
      id: "tiffany.e",
      slot: "E",
      name: "Healing Ballad",
      speed: "normal",
      cost: B.e0,
      target: { kind: "allEnemies" },
      resolve: (ctx) => {
        for (const target of ctx.targets) ctx.deal(target, ctx.power({ base: B.e1, terms: [{ stat: "ap", ratio: B.e2 }] }), "magic");
      },
    },
    R: {
      id: "tiffany.r",
      slot: "R",
      name: "Grand Concert",
      speed: "normal",
      cost: B.r0,
      target: { kind: "allEnemies" },
      resolve: (ctx) => {
        const bonus = B.r3 * fans(ctx.caster);
        for (const target of ctx.targets) ctx.deal(target, ctx.power({ base: B.r1 + bonus, terms: [{ stat: "ap", ratio: B.r2 }] }), "magic");
      },
    },
  },
};

