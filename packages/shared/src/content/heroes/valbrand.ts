import type { HeroDef } from "../../engine/host.ts";

/**
 * Valbrand, the Iron Vanguard (docs/heroes/valbrand.md). A fighter whose skills scale on AD with physical damage, so it is
 * the reference case for a mage borrowing an AD skill (borrow rules 1 and 2).
 */
export const valbrand: HeroDef = {
  id: "valbrand",
  name: "Valbrand",
  role: "fighter",
  damageType: "physical",
  stats: { maxHp: 450, ad: 75, ap: 0, armor: 36, mr: 30 },
  skills: {
    Q: {
      id: "valbrand.q",
      slot: "Q",
      name: "Silencing Strike",
      speed: "normal",
      cost: 0,
      target: { kind: "opposite" },
      resolve: (ctx) => {
        for (const target of ctx.targets) {
          ctx.deal(target, ctx.power({ base: 20, terms: [{ stat: "ad", ratio: 0.9 }] }), "physical");
          ctx.status(target, "silence", 1);
        }
      },
    },
    E: {
      id: "valbrand.e",
      slot: "E",
      name: "Iron Whirl",
      speed: "quick",
      cost: 0,
      target: { kind: "opposite" },
      resolve: (ctx) => {
        for (const target of ctx.targets) {
          const lost = ctx.deal(target, ctx.power({ base: 15, terms: [{ stat: "ad", ratio: 0.8 }] }), "physical");
          ctx.heal(ctx.caster, lost * 0.4);
        }
      },
    },
    R: {
      id: "valbrand.r",
      slot: "R",
      name: "Vanguard's Verdict",
      speed: "normal",
      cost: 0,
      target: { kind: "oneEnemy" },
      resolve: (ctx) => {
        for (const target of ctx.targets) {
          const sameLane = target.lane === ctx.caster.lane ? 2 : 1;
          ctx.deal(target, ctx.power({ base: 60, terms: [{ stat: "targetMaxHp", ratio: 0.12 }] }, target) * sameLane, "true");
        }
      },
    },
  },
};
