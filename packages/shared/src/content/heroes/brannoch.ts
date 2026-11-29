import { dealDamage, isAlive, pullToLane } from "../../engine/combat.ts";
import type { HeroDef, World } from "../../engine/host.ts";
import { random, rollCount } from "../../engine/rng.ts";
import type { Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";

const B = BALANCE.brannoch;
/** Mark on the enemy: Deep Notches. Every hit Brannoch lands adds one; no cap; lost when the carrier dies. */
export const NOTCH = "brannoch.notch";
/** Skill id of the bleed tick and of the basic-attack bonus, so they never add a Notch themselves. */
const BLEED = "brannoch.bleed";

const notches = (u: Unit): number => u.stacks[NOTCH] ?? 0;

/** Last Fell: the R card that just resolved goes back to the hand on a kill, otherwise into the top r6 cards of the deck. */
const recycleR = (world: World, caster: Unit, killed: boolean): void => {
  const player = world.state.players[caster.side];
  const index = player.grave.map((c) => c.kind === "skill" && c.skillId === "brannoch.r").lastIndexOf(true);
  if (index < 0) return;
  const [card] = player.grave.splice(index, 1);
  if (!card) return;
  if (killed) {
    player.hand.push(card);
    world.state.log.push("Last Fell hạ gục: lá R về tay");
  } else {
    const depth = Math.min(player.deck.length, Math.max(0, Math.floor(random(world.state) * B.r6)));
    player.deck.splice(depth, 0, card);
    world.state.log.push(`Last Fell không hạ được: lá R nằm ở lá thứ ${depth + 1} của bộ`);
  }
};

/**
 * Brannoch, the Woodcutter (docs/heroes/brannoch.md). An axe fighter in the old Darius mould: every hit cuts a Deep Notch into
 * the enemy, Notches bleed every turn and feed his attacks, Q cleaves and heals on Notches, E hooks a foe from any lane in front
 * of him and roots it, R is a true-damage felling blow that comes back to the hand when it kills.
 */
export const brannoch: HeroDef = {
  id: "brannoch",
  name: "Brannoch",
  role: "fighter",
  damageType: "physical",
  stats: { ...B.stats },
  passive: {
    onEvent: (world, carrier, event) => {
      // Every hit Brannoch lands on an enemy hero (basic attack or his skills, not the bleed itself) cuts one Notch.
      if (event.type === "damageDealt" && event.source === carrier && event.target.side !== carrier.side && !event.target.token) {
        if (event.skillId !== BLEED && isAlive(event.target)) event.target.stacks[NOTCH] = notches(event.target) + rollCount(world.state, B.p1);
      }
      // Notches bleed in the Standby Phase of the side that carries them (no target is chosen: off the chain).
      if (event.type === "standby") {
        for (const foe of world.state.units) {
          if (foe.side !== event.side || foe.side === carrier.side || !isAlive(foe) || notches(foe) <= 0) continue;
          dealDamage(world, carrier, foe, B.p3 * notches(foe), "true", BLEED);
        }
      }
      // A carrier that dies loses its Notches.
      if (event.type === "unitDied" && event.unit.side !== carrier.side) event.unit.stacks[NOTCH] = 0;
    },
    // His basic attacks deal p2 more per Notch on the target.
    beforeHitDealt: (_world, carrier, hit) => {
      if (hit.skillId === null && hit.target.side !== carrier.side) hit.amount += B.p2 * notches(hit.target);
    },
  },
  skills: {
    Q: {
      id: "brannoch.q",
      slot: "Q",
      name: "Felling Arc",
      speed: "normal",
      cost: B.q0,
      target: { kind: "opposite" },
      resolve: (ctx) => {
        for (const target of ctx.targets) {
          ctx.deal(target, ctx.power({ base: B.q1, terms: [{ stat: "ad", ratio: B.q2 }] }), "physical");
          if (!isAlive(target)) continue;
          // The cleave cuts q3 more Notches (the hit itself already cut one through the passive), then heals on them.
          if (ctx.caster.heroId === "brannoch") target.stacks[NOTCH] = notches(target) + rollCount(ctx.world.state, B.q3);
          ctx.heal(ctx.caster, B.q4 * notches(target));
        }
      },
    },
    E: {
      id: "brannoch.e",
      slot: "E",
      name: "Timber Hook",
      speed: "normal",
      cost: B.e0,
      target: { kind: "oneEnemy" },
      resolve: (ctx) => {
        for (const target of ctx.targets) {
          // Hook the foe into the lane opposite the caster (a swap with whoever stands there), then root it.
          pullToLane(ctx.world, target, ctx.caster.lane);
          ctx.deal(target, ctx.power({ base: B.e1, terms: [{ stat: "ad", ratio: B.e2 }] }), "physical");
          if (isAlive(target)) ctx.status(target, "root", B.e3);
        }
      },
    },
    R: {
      id: "brannoch.r",
      slot: "R",
      name: "Last Fell",
      speed: "normal",
      cost: B.r0,
      target: { kind: "oneEnemy" },
      resolve: (ctx) => {
        let killed = false;
        for (const target of ctx.targets) {
          const missing = 1 - target.hp / target.base.maxHp;
          const base = ctx.power({ base: B.r1 + B.r4 * notches(target), terms: [{ stat: "ad", ratio: B.r2 }, { stat: "targetMaxHp", ratio: B.r3 }] }, target);
          ctx.deal(target, base * (1 + B.r5 * missing), "true");
          if (!isAlive(target)) killed = true;
        }
        if (ctx.origin === "own") recycleR(ctx.world, ctx.caster, killed);
      },
    },
  },
};
