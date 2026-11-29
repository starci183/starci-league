import type { HeroDef } from "../../engine/host.ts";
import { BALANCE } from "../balance.ts";

const B = BALANCE.valbrand;

/**
 * Valbrand, the Iron Vanguard (docs/heroes/valbrand.md). A fighter whose skills scale on AD with physical damage, so it is
 * the reference case for a mage borrowing an AD skill (borrow rules 1 and 2).
 */
export const valbrand: HeroDef = {
  id: "valbrand",
  name: "Valbrand",
  role: "fighter",
  damageType: "physical",
  stats: { ...B.stats },
  skills: {
    Q: {
      id: "valbrand.q",
      slot: "Q",
      name: "Silencing Strike",
      speed: "normal",
      cost: B.q0,
      target: { kind: "opposite" },
      resolve: (ctx) => {
        for (const target of ctx.targets) {
          ctx.deal(target, ctx.power({ base: B.q1, terms: [{ stat: "ad", ratio: B.q2 }] }), "physical");
          ctx.status(target, "silence", B.q3);
        }
      },
    },
    E: {
      id: "valbrand.e",
      slot: "E",
      name: "Iron Whirl",
      speed: "quick",
      cost: B.e0,
      target: { kind: "opposite" },
      resolve: (ctx) => {
        for (const target of ctx.targets) {
          const lost = ctx.deal(target, ctx.power({ base: B.e1, terms: [{ stat: "ad", ratio: B.e2 }] }), "physical");
          ctx.heal(ctx.caster, lost * B.e3);
        }
      },
    },
    R: {
      id: "valbrand.r",
      slot: "R",
      name: "Vanguard's Verdict",
      speed: "normal",
      cost: B.r0,
      target: { kind: "oneEnemy" },
      resolve: (ctx) => {
        for (const target of ctx.targets) {
          const sameLane = target.lane === ctx.caster.lane ? B.r3 : 1;
          ctx.deal(target, ctx.power({ base: B.r1, terms: [{ stat: "targetMaxHp", ratio: B.r2 }] }, target) * sameLane, "true");
        }
      },
    },
  },
};
