import { dealDamage, isAlive } from "../../engine/combat.ts";
import { RuleError } from "../../engine/game.ts";
import type { HeroDef } from "../../engine/host.ts";
import { rollCount } from "../../engine/rng.ts";
import { RULES } from "../../engine/rules.ts";
import type { Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";
import { otherEnemies, targetedNow } from "../targeting.ts";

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

const addFrenzy = (unit: Unit, amount: number): void => {
  if (amount <= 0) return;
  unit.stacks[FRENZY] = (unit.stacks[FRENZY] ?? 0) + amount;
};

/** The two guns a Standby choice may name. */
const GUN_BY_NAME: Record<string, number> = { rattler: RATTLER, cannon: CANNON };

/**
 * Pyrra, the Mad Gunner (docs/heroes/pyrra.md). Frenzy: hits on low-HP enemies and kills stack it, and every Frenzy makes
 * every hit hurt more. At Standby she picks one of two guns: the Rattler shoots faster, the Drum Cannon splashes; her Q
 * changes form with the gun (Rattle Burst or Drum Shell).
 */
export const pyrra: HeroDef = {
  id: "pyrra",
  name: "Pyrra",
  role: "marksman",
  damageType: "physical",
  // Her base speed is 100%; the Rattler she enters with adds p1 through `attackSpeedBonus`.
  stats: { ...B.stats, attackSpeed: RULES.baseAttackSpeed },
  actions: [
    {
      id: "chooseGun",
      options: () => [["rattler"], ["cannon"]],
      name: "Chọn súng",
      // Only in her side's Standby Phase (the engine checks `step`); while she may choose, the Standby waits for her side.
      step: "standby",
      // args: ["rattler"] or ["cannon"]
      run: (world, unit, [name]) => {
        const gun = GUN_BY_NAME[name ?? ""];
        if (gun === undefined) throw new RuleError("Chọn Súng Ráp hoặc Pháo Trống");
        unit.stacks[GUN] = gun;
        world.state.log.push(`Pyrra đổi sang ${unit.stacks[GUN] === CANNON ? "Pháo Trống" : "Súng Ráp"}`);
      },
    },
  ],
  passive: {
    onEvent: (world, carrier, event) => {
      if (event.type === "damageDealt" && event.source === carrier && event.target.side !== carrier.side) {
        // Frenzy reads the target's HP before the hit.
        const before = event.target.hp + event.amount;
        if (before < event.target.base.maxHp * B.p6) addFrenzy(carrier, rollCount(world.state, B.p5));
      }
      if (event.type === "unitDied" && event.killer === carrier && event.unit.side !== carrier.side) {
        addFrenzy(carrier, rollCount(world.state, B.p7));
      }
      // Drum Cannon: a basic attack bursts onto other enemies.
      if (event.type === "basicAttack" && event.attacker === carrier && gunOf(carrier) === CANNON && event.damageDealt > 0) {
        for (const other of otherEnemies(world, carrier, event.target, rollCount(world.state, B.p3))) {
          dealDamage(world, carrier, other, event.damageDealt * B.p4, carrier.damageType, SPLASH);
        }
      }
    },
    // The Rattler shoots faster: +p1 attack speed on her own attacks.
    attackSpeedBonus: (_world, carrier, attacker) => (attacker === carrier && gunOf(carrier) === RATTLER ? B.p1 : 0),
    // Every Frenzy makes every hit Pyrra deals hurt more (attacks, skills, splashes; any gun).
    beforeHitDealt: (_world, carrier, hit) => {
      hit.amount *= 1 + B.p2 * (carrier.stacks[FRENZY] ?? 0);
    },
    onDeath: (_world, carrier) => {
      const frenzy = carrier.stacks[FRENZY] ?? 0;
      carrier.stacks[FRENZY] = frenzy - Math.floor(frenzy * B.p8);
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
      form: (caster) =>
        gunOf(caster) === CANNON ? { key: "pyrra.q.cannon", name: "Drum Shell" } : { key: "pyrra.q.rattler", name: "Rattle Burst" },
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
      speed: "quick",
      // Owner, 2026-11-29: Quick when Pyrra is shot; the shot is weakened and she fires back.
      cost: (world, caster) => (targetedNow(world, caster) ? B.e0 : null),
      target: { kind: "self" },
      resolve: (ctx) => {
        ctx.answer({ damageScale: B.e1, reflect: B.e2 });
        ctx.log(`Double Barrel: đòn còn ${Math.round(B.e1 * 100)}%, Pyrra bắn trả ${Math.round(B.e2 * 100)}%`);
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
