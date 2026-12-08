import { healUnit, isAlive } from "../../engine/combat.ts";
import type { HeroDef, World } from "../../engine/host.ts";
import type { Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";
import { otherEnemies } from "../targeting.ts";

const B = BALANCE.tiffany;

/** Her OTHER living allies on the field right now (no token): the crowd Grand Concert counts when it resolves. */
const otherLivingAllies = (world: World, caster: Unit): number =>
  world.state.units.filter((u) => u !== caster && u.side === caster.side && !u.token && isAlive(u)).length;

/**
 * Tiffany, the Pop Star (docs/heroes/tiffany.md). A support mage: every damage she deals to an enemy heals her lowest-%HP
 * damaged ally (Fan Love), and her ultimate concert grows with the allies still standing beside her, counted live (owner,
 * 2026-12-05: no Fan stacks, no turn streak).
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
    },
  },
  skills: {
    Q: {
      id: "tiffany.q",
      slot: "Q",
      name: "Nốt Hát Lại",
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
      name: "Khúc Ca Chữa Lành",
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
      name: "Đại Nhạc Hội",
      speed: "normal",
      cost: B.r0,
      target: { kind: "allEnemies" },
      resolve: (ctx) => {
        // Read live at resolution: allies that died on the chain no longer sing. A borrowed copy (Mirri, Cinderclaw) counts the
        // copier's own allies, since `ctx.caster` is the copier.
        const crowd = B.r3 * otherLivingAllies(ctx.world, ctx.caster);
        for (const target of ctx.targets) ctx.deal(target, ctx.power({ base: B.r1 + crowd, terms: [{ stat: "ap", ratio: B.r2 }] }), "magic");
      },
    },
  },
};

