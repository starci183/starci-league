import { applyStatus, hasStatus, isAlive } from "../../engine/combat.ts";
import type { HeroDef, World } from "../../engine/host.ts";
import { random, rollCount } from "../../engine/rng.ts";
import { BALANCE } from "../balance.ts";
import { targetedNow, topLinkIsSingleTarget } from "../targeting.ts";

const B = BALANCE.solenne;

/**
 * The passive's budget counts PER TARGET within each cast or attack (owner 2026-12-05 rework): only the first p5 damaging hits on each
 * enemy hero roll, so E's three stabs all roll and R rolls twice on every enemy (with a per-action count R's ten hits would get three).
 */
const hitsSeen = new WeakMap<World, Map<string, Map<string, number>>>();
const hitIndexOn = (world: World, actionId: string, targetUid: string): number => {
  // counts per action id, so a nested cast (its own action) never resets the outer cast's counts; only the last few actions are kept
  let actions = hitsSeen.get(world);
  if (!actions) hitsSeen.set(world, (actions = new Map()));
  let counts = actions.get(actionId);
  if (!counts) {
    actions.set(actionId, (counts = new Map()));
    if (actions.size > 8) actions.delete(actions.keys().next().value as string);
  }
  const n = (counts.get(targetUid) ?? 0) + 1;
  counts.set(targetUid, n);
  return n;
};

/**
 * Solenne, the Dawn Shield (owner rework 2026-12-05, "Thầy chốt lại"): every allied hit may stun, her own hits at twice the chance;
 * Q is a Quick sure stun on the opposite enemy, E a Quick riposte of three stabs, R two dawn waves over the whole enemy board.
 * Her damage and her passive's bonus scale with her max HP (tank rule: HP and Armor items, never Attack or Magic).
 */
export const solenne: HeroDef = {
  id: "solenne",
  name: "Solenne",
  role: "tank",
  damageType: "physical",
  stats: { ...B.stats },
  passive: {
    onEvent: (world, carrier, event) => {
      if (event.type !== "damageDealt" || !event.source || event.source.token || event.source.side !== carrier.side ||
        event.target.token || event.target.side === carrier.side || event.amount <= 0) return;
      if (hitIndexOn(world, event.actionId, event.target.uid) > B.p5) return;
      // Solenne's own hits roll at p4 times the chance ("solenne dame dc x2 tỉ lệ choáng")
      if (random(world.state) >= B.p1 * (event.source === carrier ? B.p4 : 1)) return;
      const turns = rollCount(world.state, B.p2);
      if (turns > 0 && isAlive(event.target)) applyStatus(world, event.target, "stun", turns, carrier.uid, "solenne.p");
    },
    beforeAnyHit: (_world, carrier, hit) => {
      if (hit.target.token || hit.target.side === carrier.side || !hasStatus(hit.target, "stun")) return;
      hit.amount += B.p3 * carrier.base.maxHp;
    },
  },
  skills: {
    Q: {
      id: "solenne.q",
      slot: "Q",
      name: "Đập Bình Minh",
      speed: "quick",
      cost: B.q0,
      target: { kind: "opposite" },
      // a sure stun, no roll and no damage
      resolve: (ctx) => {
        for (const target of ctx.targets) {
          const turns = rollCount(ctx.world.state, B.q1);
          if (turns > 0) ctx.status(target, "stun", turns);
        }
      },
    },
    E: {
      id: "solenne.e",
      slot: "E",
      name: "Phản Đòn Rạng Đông",
      speed: "quick",
      cost: (world, caster) => {
        const top = world.state.chain.at(-1);
        return top && !top.spell && !top.trigger && targetedNow(world, caster) && topLinkIsSingleTarget(world) ? B.e0 : null;
      },
      target: { kind: "self" },
      // three stabs on the caster of the answered link; each stab is a hit her passive may turn into a stun (a stunned caster's link
      // then fails by the engine's rule)
      resolve: (ctx) => {
        const enemy = ctx.answered ? ctx.world.state.units.find((u) => u.uid === ctx.answered?.casterUid) : undefined;
        if (!enemy || enemy.side === ctx.caster.side) return;
        for (let i = 0; i < B.e1 && isAlive(enemy); i++) ctx.deal(enemy, ctx.power({ base: 0, terms: [{ stat: "maxHp", ratio: B.e2 }] }), "physical");
      },
    },
    R: {
      id: "solenne.r",
      slot: "R",
      name: "Rạng Đông",
      speed: "normal",
      cost: B.r0,
      target: { kind: "allEnemies" },
      // r1 waves over the whole enemy board, each a hit on every living enemy hero; the stuns come only from her passive's rolls
      resolve: (ctx) => {
        for (let wave = 0; wave < B.r1; wave++) {
          for (const target of ctx.targets) if (isAlive(target) && !target.token) ctx.deal(target, ctx.power({ base: 0, terms: [{ stat: "maxHp", ratio: B.r2 }] }), "magic");
        }
      },
    },
  },
};
