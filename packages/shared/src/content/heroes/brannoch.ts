import { isAlive, pullToLane } from "../../engine/combat.ts";
import type { HeroDef, World } from "../../engine/host.ts";
import { random, rollCount } from "../../engine/rng.ts";
import type { Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";

const B = BALANCE.brannoch;
/**
 * Stack on Brannoch: Momentum (Đà). Owner, 2026-11-30: no more bleeding, "càng đánh càng lực": every basic attack or cast of
 * his that damages an enemy hero adds p1; each makes all his damage +p2. No cap; dying loses p3 of them (rounded down).
 */
export const MOMENTUM = "brannoch.momentum";
/** Hidden flag on Brannoch: the current attack or cast already gave its Momentum (cleared when it ends). */
const COUNTED = "brannoch.counted";

const momentum = (u: Unit): number => (u.heroId === "brannoch" ? (u.stacks[MOMENTUM] ?? 0) : 0);

const addMomentum = (world: World, unit: Unit, amount: number): void => {
  if (unit.heroId !== "brannoch") return; // a borrowed cast feeds nobody
  const gained = rollCount(world.state, amount);
  if (gained > 0) unit.stacks[MOMENTUM] = momentum(unit) + gained;
};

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
 * Brannoch, the Woodcutter (docs/heroes/brannoch.md). An axe fighter who grows with every blow: each attack or cast that hurts
 * an enemy hero gives him Momentum, and every Momentum makes all his damage hurt more. Q cleaves the foe opposite, adds Momentum
 * and heals on it, E hooks a foe from any lane in front of him and roots it, R is a true-damage felling blow that grows with his
 * Momentum and comes back to the hand when it kills.
 */
export const brannoch: HeroDef = {
  id: "brannoch",
  name: "Brannoch",
  role: "fighter",
  damageType: "physical",
  stats: { ...B.stats },
  passive: {
    onEvent: (world, carrier, event) => {
      // A basic attack hit or a skill hit he lands on an enemy hero gives p1 Momentum, once per attack or cast (item procs
      // and other off-cast damage give none).
      if (
        event.type === "damageDealt" && event.source === carrier && event.amount > 0 && event.target.side !== carrier.side &&
        !event.target.token && (event.skillId === null || world.host.skills.has(event.skillId)) && !carrier.stacks[COUNTED]
      ) {
        carrier.stacks[COUNTED] = 1;
        addMomentum(world, carrier, B.p1);
      }
      // The attack or cast is over: the next one may give Momentum again.
      // (Turn boundaries clear it too, so damage outside any attack or cast never blocks the next one.)
      if (
        (event.type === "skillResolved" && event.caster === carrier) || (event.type === "basicAttack" && event.attacker === carrier) ||
        event.type === "standby" || event.type === "turnEnd"
      ) {
        delete carrier.stacks[COUNTED];
      }
    },
    // Every Momentum makes every hit he deals to an enemy hurt more (attacks, skills, true damage).
    beforeHitDealt: (_world, carrier, hit) => {
      if (hit.target.side !== carrier.side) hit.amount *= 1 + B.p2 * momentum(carrier);
    },
    // Dying loses p3 of his Momentum (rounded down).
    onDeath: (_world, carrier) => {
      const m = momentum(carrier);
      carrier.stacks[MOMENTUM] = m - Math.floor(m * B.p3);
      delete carrier.stacks[COUNTED];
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
          // The cleave gives q3 more Momentum (the hit itself already gave p1 through the passive), then heals q4 per Momentum.
          addMomentum(ctx.world, ctx.caster, B.q3);
          const m = momentum(ctx.caster);
          if (m > 0) ctx.heal(ctx.caster, B.q4 * m);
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
        // A borrower has no Momentum: the per-Momentum part reads 0.
        const m = momentum(ctx.caster);
        for (const target of ctx.targets) {
          const missing = 1 - target.hp / target.base.maxHp;
          const base = ctx.power({ base: B.r1 + B.r4 * m, terms: [{ stat: "ad", ratio: B.r2 }, { stat: "targetMaxHp", ratio: B.r3 }] }, target);
          ctx.deal(target, base * (1 + B.r5 * missing), "true");
          if (!isAlive(target)) killed = true;
        }
        if (ctx.origin === "own") recycleR(ctx.world, ctx.caster, killed);
      },
    },
  },
};
