import { dealDamage, isAlive } from "../../engine/combat.ts";
import { evaluate } from "../../engine/formula.ts";
import type { HeroDef, World } from "../../engine/host.ts";
import { random, rollCount } from "../../engine/rng.ts";
import type { CastContext } from "../../engine/skill.ts";
import type { Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";
import { otherEnemies } from "../targeting.ts";

const B = BALANCE.velothur;
/** Unravel, stored on the enemy that carries it (borrow rule 5). No cap. */
export const UNRAVEL = "velothur.unravel";
/** Skill id of the burst: true damage, not a ray, so it never adds Unravel itself. */
const BURST = "velothur.burst";

/**
 * Adds Unravel to an enemy. At p1 it spends p1 stacks and bursts for {p2 + p3 × AP} + p4 × the carrier's max HP true damage,
 * then spreads p5 (X,Y) Unravel to one other random living enemy, which may burst in turn. p5 < p1, so a chain always stops.
 */
const unravel = (world: World, velothur: Unit, target: Unit, amount: number): void => {
  if (amount <= 0 || !isAlive(target)) return;
  const stacks = (target.stacks[UNRAVEL] ?? 0) + amount;
  target.stacks[UNRAVEL] = stacks;
  if (stacks < B.p1) return;
  target.stacks[UNRAVEL] = stacks - B.p1;
  const burst = evaluate({ base: B.p2, terms: [{ stat: "ap", ratio: B.p3 }, { stat: "targetMaxHp", ratio: B.p4 }] }, velothur, target, "own");
  dealDamage(world, velothur, target, burst, "true", BURST);
  world.state.log.push(`Unravel nổ trên ${target.heroId}`);
  for (const other of otherEnemies(world, velothur, target, 1)) unravel(world, velothur, other, rollCount(world.state, B.p5));
};

/**
 * One ray: its magic damage, then 1 Unravel on the enemy hit (and any burst and spread), before the next ray.
 * Only Velothur's own rays mark (borrow rule 4): a copied or stolen ray deals its damage and adds nothing.
 */
const ray = (ctx: CastContext, target: Unit, amount: number): void => {
  if (!isAlive(target)) return;
  ctx.deal(target, amount, "magic");
  if (ctx.caster.heroId === "velothur" && target.side !== ctx.caster.side) unravel(ctx.world, ctx.caster, target, 1);
};

/**
 * Velothur, the Abyss Gazer (docs/heroes/velothur.md). Every ray of his skills seeds Unravel on the enemy it hits; at p1
 * stacks the carrier bursts for true damage on its max HP and Unravel spreads to another enemy, which can chain.
 */
export const velothur: HeroDef = {
  id: "velothur",
  name: "Velothur",
  role: "mage",
  damageType: "magic",
  stats: { ...B.stats },
  passive: {
    onEvent: (_world, carrier, event) => {
      // A carrier that dies loses p6 of its Unravel.
      if (event.type === "unitDied" && event.unit.side !== carrier.side) {
        const stacks = event.unit.stacks[UNRAVEL] ?? 0;
        event.unit.stacks[UNRAVEL] = stacks - Math.floor(stacks * B.p6);
      }
    },
  },
  skills: {
    Q: {
      id: "velothur.q",
      slot: "Q",
      name: "Splitting Ray",
      speed: "normal",
      cost: B.q0,
      target: { kind: "oneEnemy" },
      resolve: (ctx) => {
        for (const target of ctx.targets) {
          ray(ctx, target, ctx.power({ base: B.q1, terms: [{ stat: "ap", ratio: B.q2 }] }));
          // The split rays go to other enemies, never the same one twice.
          for (const other of otherEnemies(ctx.world, ctx.caster, target, rollCount(ctx.world.state, B.q3))) {
            ray(ctx, other, ctx.power({ base: B.q4, terms: [{ stat: "ap", ratio: B.q5 }] }));
          }
        }
      },
    },
    E: {
      id: "velothur.e",
      slot: "E",
      name: "Abyss Rift",
      speed: "normal",
      cost: B.e0,
      target: { kind: "upToEnemies", count: B.e1 },
      resolve: (ctx) => {
        for (const target of ctx.targets) ray(ctx, target, ctx.power({ base: B.e2, terms: [{ stat: "ap", ratio: B.e3 }] }));
        // The rift rises: missing HP is read now, after every first ray and its bursts.
        for (const target of ctx.targets) {
          if (isAlive(target)) ray(ctx, target, ctx.power({ base: 0, terms: [{ stat: "targetMissingHp", ratio: B.e4 }] }, target));
        }
      },
    },
    R: {
      id: "velothur.r",
      slot: "R",
      name: "Gaze of the Deep",
      speed: "normal",
      cost: B.r0,
      target: { kind: "allEnemies" },
      resolve: (ctx) => {
        const rays = rollCount(ctx.world.state, B.r1);
        for (let i = 0; i < rays; i++) {
          // Each ray picks a living enemy at random, repeats allowed; it stops when nobody is left.
          const alive = ctx.world.state.units.filter((u) => u.side !== ctx.caster.side && isAlive(u));
          if (alive.length === 0) break;
          const target = alive[Math.floor(random(ctx.world.state) * alive.length)] as Unit;
          ray(ctx, target, ctx.power({ base: B.r2, terms: [{ stat: "ap", ratio: B.r3 }] }));
        }
      },
    },
  },
};
