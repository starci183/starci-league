import { dealDamage, isAlive, statusFlag } from "../../engine/combat.ts";
import type { HeroDef, World } from "../../engine/host.ts";
import type { Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";
import { aimedAtSide, topLinkIsSingleTarget } from "../targeting.ts";

const B = BALANCE.seluna;
/** Stack on Seluna: Holy Light. No cap (owner, 2026-11-29). */
export const LIGHT = "seluna.light";
/** Stack on Seluna: HP she restored to her side that has not made a whole Holy Light yet. */
export const HEAL_ACC = "seluna.healAcc";
/** Skill id of the passive's extra basic-attack damage. */
const PASSIVE_HIT = "seluna.passive";

/** Every p1 HP her side really restored (`healed` events, any healer) makes one Holy Light; the remainder is kept. */
const gainLight = (seluna: Unit, restored: number): void => {
  const acc = (seluna.stacks[HEAL_ACC] ?? 0) + restored;
  const gained = Math.floor(acc / B.p1);
  seluna.stacks[HEAL_ACC] = acc - gained * B.p1;
  if (gained > 0) seluna.stacks[LIGHT] = (seluna.stacks[LIGHT] ?? 0) + gained;
};

/** E answers an enemy link that selects exactly one champion, when that champion is another ally the caster may heal. */
const exchangeable = (world: World, caster: Unit, target: Unit | undefined): boolean =>
  !!target &&
  target !== caster &&
  topLinkIsSingleTarget(world) &&
  aimedAtSide(world, caster.side).includes(target) &&
  !statusFlag(world, target, "blocksAllyHelp");

/**
 * Seluna, the Starhealer (docs/heroes/seluna.md). A support healer: every HP her side gets back, from any healer, becomes Holy
 * Light, which strengthens every heal her side receives; her side's basic attacks hit harder while the attacker has more HP
 * than its target. Q is a
 * falling star that heals her, E pays her own HP for a big heal on an ally being targeted, R heals the whole team (double below
 * 40% HP). Isolated allies get nothing from her (the engine's `ctx.heal` handles it).
 */
export const seluna: HeroDef = {
  id: "seluna",
  name: "Seluna",
  role: "support",
  damageType: "magic",
  stats: { ...B.stats },
  passive: {
    // Holy Light: every heal her side receives is p2 stronger per Light (each living Seluna on the side multiplies).
    beforeHeal: (_world, carrier, h) => {
      if (h.target.side === carrier.side) h.amount *= 1 + B.p2 * (carrier.stacks[LIGHT] ?? 0);
    },
    onEvent: (world, carrier, event) => {
      if (event.type === "healed") {
        if (event.target.side === carrier.side) gainLight(carrier, event.amount);
        return;
      }
      if (event.type !== "basicAttack") return;
      const { attacker, target } = event;
      if (attacker.side !== carrier.side || target.side === carrier.side) return;
      if (!isAlive(attacker) || !isAlive(target) || attacker.hp <= target.hp) return;
      const bonus = B.p3 + B.p4 * carrier.base.ap;
      dealDamage(world, carrier, target, bonus, attacker.damageType, PASSIVE_HIT);
    },
    onDeath: (_world, carrier) => {
      const light = carrier.stacks[LIGHT] ?? 0;
      carrier.stacks[LIGHT] = light - Math.floor(light * B.p5);
    },
  },
  skills: {
    Q: {
      id: "seluna.q",
      slot: "Q",
      name: "Falling Star",
      speed: "normal",
      cost: B.q0,
      target: { kind: "oneEnemy" },
      resolve: (ctx) => {
        for (const target of ctx.targets) {
          const lost = ctx.deal(target, ctx.power({ base: B.q1, terms: [{ stat: "ap", ratio: B.q2 }] }), "magic");
          if (lost > 0 && isAlive(ctx.caster)) ctx.heal(ctx.caster, ctx.power({ base: B.q3, terms: [{ stat: "ap", ratio: B.q4 }] }));
        }
      },
    },
    E: {
      id: "seluna.e",
      slot: "E",
      name: "Life Exchange",
      speed: "quick",
      // Quick only as an answer (V3): an enemy link aims at exactly one other ally, and that ally is the target.
      cost: (world, caster, targets) => (exchangeable(world, caster, targets[0]) ? B.e0 : null),
      target: { kind: "oneAlly" },
      resolve: (ctx) => {
        const [ally] = ctx.targets;
        if (!ally || ally === ctx.caster) return;
        // The HP is a price, not damage: no shield, no hooks, never below 1.
        ctx.caster.hp -= Math.max(0, Math.min(B.e1, ctx.caster.hp - 1));
        ctx.heal(ally, ctx.power({ base: B.e2, terms: [{ stat: "ap", ratio: B.e3 }] }));
      },
    },
    R: {
      id: "seluna.r",
      slot: "R",
      name: "Constellation Wish",
      speed: "normal",
      cost: B.r0,
      target: { kind: "allAllies" },
      resolve: (ctx) => {
        const amount = ctx.power({ base: B.r1, terms: [{ stat: "ap", ratio: B.r2 }] });
        for (const ally of ctx.targets) {
          const low = ally.hp / ally.base.maxHp < B.r3;
          ctx.heal(ally, low ? amount * B.r4 : amount);
        }
      },
    },
  },
};
