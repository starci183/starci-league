import { dealDamage, isAlive } from "../../engine/combat.ts";
import { RuleError } from "../../engine/game.ts";
import type { HeroDef } from "../../engine/host.ts";
import { rollCount } from "../../engine/rng.ts";
import { RULES } from "../../engine/rules.ts";
import type { Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";
import { otherEnemies } from "../targeting.ts";

const B = BALANCE.pyrra;
/** Stack on Pyrra: the gun she holds, 0 = Rattler (minigun), 1 = Drum Cannon. */
export const GUN = "pyrra.gun";
export const RATTLER = 0;
export const CANNON = 1;
/** Stack on Pyrra: Frenzy. No cap. */
export const FRENZY = "pyrra.frenzy";
/** Skill id of splash damage, so a splash is never boosted or splashed again. */
const SPLASH = "pyrra.splash";

/** The gun a caster holds: only Pyrra holds guns; anyone else casting her skills fires a plain shot. */
const gunOf = (unit: Unit): number | null => (unit.heroId === "pyrra" ? (unit.stacks[GUN] ?? RATTLER) : null);

/** Attack speed follows the gun: the Rattler adds p1 and p2 per Frenzy. */
const syncSpeed = (unit: Unit): void => {
  const frenzy = unit.stacks[FRENZY] ?? 0;
  unit.base.attackSpeed = RULES.baseAttackSpeed + (gunOf(unit) === RATTLER ? B.p1 + B.p2 * frenzy : 0);
};

const addFrenzy = (unit: Unit, amount: number): void => {
  if (amount <= 0) return;
  unit.stacks[FRENZY] = (unit.stacks[FRENZY] ?? 0) + amount;
  syncSpeed(unit);
};

/**
 * Pyrra, the Mad Gunner (docs/heroes/pyrra.md). Two guns swapped at Standby: the Rattler turns Frenzy into attack speed, the
 * Drum Cannon into splash damage. Frenzy comes from hits on low-HP enemies and from kills.
 */
export const pyrra: HeroDef = {
  id: "pyrra",
  name: "Pyrra",
  role: "marksman",
  damageType: "physical",
  // She enters holding the Rattler.
  stats: { ...B.stats, attackSpeed: RULES.baseAttackSpeed + B.p1 },
  actions: [
    {
      id: "swapGun",
      name: "Đổi súng",
      run: (world, unit) => {
        if (world.state.players[unit.side].actsThisTurn > 0) throw new RuleError("Chỉ đổi súng ở Standby, trước lá hay đòn đầu tiên");
        unit.stacks[GUN] = gunOf(unit) === RATTLER ? CANNON : RATTLER;
        syncSpeed(unit);
        world.state.log.push(`Pyrra đổi sang ${unit.stacks[GUN] === CANNON ? "Pháo Trống" : "Súng Ráp"}`);
      },
    },
  ],
  passive: {
    onEvent: (world, carrier, event) => {
      if (event.type === "damageDealt" && event.source === carrier && event.target.side !== carrier.side) {
        // Frenzy reads the target's HP before the hit.
        const before = event.target.hp + event.amount;
        if (before < event.target.base.maxHp * B.p7) addFrenzy(carrier, rollCount(world.state, B.p6));
      }
      if (event.type === "unitDied" && event.killer === carrier && event.unit.side !== carrier.side) {
        addFrenzy(carrier, rollCount(world.state, B.p8));
      }
      // Drum Cannon: a basic attack bursts onto other enemies.
      if (event.type === "basicAttack" && event.attacker === carrier && gunOf(carrier) === CANNON && event.damageDealt > 0) {
        for (const other of otherEnemies(world, carrier, event.target, rollCount(world.state, B.p3))) {
          dealDamage(world, carrier, other, event.damageDealt * B.p4, carrier.damageType, SPLASH);
        }
      }
    },
    beforeHitDealt: (_world, carrier, hit) => {
      if (hit.skillId === null && gunOf(carrier) === CANNON) hit.amount *= 1 + B.p5 * (carrier.stacks[FRENZY] ?? 0);
    },
    onDeath: (_world, carrier) => {
      const frenzy = carrier.stacks[FRENZY] ?? 0;
      carrier.stacks[FRENZY] = frenzy - Math.floor(frenzy * B.p9);
      syncSpeed(carrier);
    },
  },
  skills: {
    Q: {
      id: "pyrra.q",
      slot: "Q",
      name: "Loose Cannon",
      speed: "normal",
      cost: B.q0,
      target: { kind: "oneEnemy" },
      resolve: (ctx) => {
        const gun = gunOf(ctx.caster);
        for (const target of ctx.targets) {
          const amount = ctx.power({ base: B.q1, terms: [{ stat: "ad", ratio: B.q2 }] });
          if (gun === RATTLER) {
            const shots = Math.max(1, rollCount(ctx.world.state, B.q3));
            for (let i = 0; i < shots && isAlive(target); i++) ctx.deal(target, amount / shots, "physical");
          } else {
            ctx.deal(target, amount, "physical");
            if (gun === CANNON) {
              for (const other of otherEnemies(ctx.world, ctx.caster, target, rollCount(ctx.world.state, B.q4))) {
                ctx.deal(other, amount * B.q5, "physical");
              }
            }
          }
        }
      },
    },
    E: {
      id: "pyrra.e",
      slot: "E",
      name: "Double Barrel",
      speed: "normal",
      cost: B.e0,
      target: { kind: "oneEnemy" },
      resolve: (ctx) => {
        for (const target of ctx.targets) {
          const shots = rollCount(ctx.world.state, B.e1);
          for (let i = 0; i < shots && isAlive(target); i++) {
            ctx.deal(target, ctx.power({ base: B.e2, terms: [{ stat: "ad", ratio: B.e3 }] }), "physical");
          }
          const shell = ctx.power({ base: B.e4, terms: [{ stat: "ad", ratio: B.e5 }] });
          ctx.deal(target, shell, "physical");
          for (const other of otherEnemies(ctx.world, ctx.caster, target, rollCount(ctx.world.state, B.e6))) {
            ctx.deal(other, shell * B.e7, "physical");
          }
        }
      },
    },
    R: {
      id: "pyrra.r",
      slot: "R",
      name: "Grand Finale",
      speed: "normal",
      cost: B.r0,
      target: { kind: "oneEnemy" },
      resolve: (ctx) => {
        const gun = gunOf(ctx.caster);
        for (const target of ctx.targets) {
          const missing = gun === RATTLER ? B.r4 : B.r3;
          const amount = ctx.power({ base: B.r1, terms: [{ stat: "ad", ratio: B.r2 }, { stat: "targetMissingHp", ratio: missing }] }, target);
          ctx.deal(target, amount, "physical");
          if (gun === CANNON) {
            for (const other of ctx.world.state.units) {
              if (other.side !== ctx.caster.side && other !== target && isAlive(other)) ctx.deal(other, amount * B.r5, "physical");
            }
          }
        }
      },
    },
  },
};
