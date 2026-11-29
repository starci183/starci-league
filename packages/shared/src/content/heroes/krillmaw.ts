import { dealDamage, isAlive } from "../../engine/combat.ts";
import type { HeroDef, StatusDef, World } from "../../engine/host.ts";
import { rollCount } from "../../engine/rng.ts";
import { RULES } from "../../engine/rules.ts";
import type { Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";

const B = BALANCE.krillmaw;
/** Stack on Krillmaw: Hunger. No cap, kept on death. */
export const HUNGER = "krillmaw.hunger";
/** Status on the caster of Torrent Barrage: its basic attacks also hit every other enemy. */
export const TORRENT = "krillmaw.torrent";
/** Skill id of a Torrent splash hit, so a splash never splashes again. */
const SPLASH = "krillmaw.torrent.splash";

/** Krillmaw never crits: every Hunger he gains is multiplied by (1 + p5 × crit), then rolled as an X,Y count. */
const gainHunger = (world: World, unit: Unit, amount: number): void => {
  if (unit.heroId !== "krillmaw") return; // a borrowed cast feeds nobody (borrow rule 4)
  const gained = rollCount(world.state, amount * (1 + B.p5 * (unit.base.crit ?? 0)));
  if (gained > 0) unit.stacks[HUNGER] = (unit.stacks[HUNGER] ?? 0) + gained;
};

/** A basic attack hit, or a Torrent splash hit, on an enemy. */
const isAttackHit = (skillId: string | null): boolean => skillId === null || skillId === SPLASH;

/**
 * Torrent Barrage (E): for e1 turns of the carrier's side, every basic attack hit also hits every other living enemy for e3
 * of the basic attack (150% AD for a marksman), and every such hit, on each enemy, adds e2 of that enemy's max HP.
 */
export const torrent: StatusDef = {
  id: TORRENT,
  name: "Torrent Barrage",
  harmful: false,
  beforeHitDealt: (_world, carrier, hit) => {
    if (isAttackHit(hit.skillId) && hit.target.side !== carrier.side) hit.amount += B.e2 * hit.target.base.maxHp;
  },
  onEvent: (world, carrier, event) => {
    if (event.type !== "damageDealt" || event.source !== carrier || event.skillId !== null || event.target.side === carrier.side) return;
    const amount = B.e3 * carrier.base.ad * RULES.roleAttack[carrier.role];
    for (const other of world.state.units) {
      if (other.side !== carrier.side && other !== event.target && isAlive(other)) {
        dealDamage(world, carrier, other, amount, carrier.damageType, SPLASH);
      }
    }
  },
};

/**
 * Krillmaw, the Bubble Gunner (docs/heroes/krillmaw.md). Hunger grows every turn of his side on the board and on every death;
 * every Hunger makes each basic attack hit deal more, by the target's max HP, so tanks suffer most. He never loses Hunger.
 */
export const krillmaw: HeroDef = {
  id: "krillmaw",
  name: "Krillmaw",
  role: "marksman",
  damageType: "physical",
  stats: { ...B.stats },
  noCrit: true,
  passive: {
    onEvent: (world, carrier, event) => {
      if (event.type === "turnStart" && event.side === carrier.side) gainHunger(world, carrier, B.p1);
      if (event.type === "unitDied" && event.unit !== carrier) gainHunger(world, carrier, B.p2);
    },
    // Each Hunger: every basic attack hit (and Torrent splash hit) deals p3 of the target's max HP + p4 more.
    beforeHitDealt: (_world, carrier, hit) => {
      const hunger = carrier.stacks[HUNGER] ?? 0;
      if (hunger > 0 && isAttackHit(hit.skillId) && hit.target.side !== carrier.side) {
        hit.amount += hunger * (B.p3 * hit.target.base.maxHp + B.p4);
      }
    },
    // Owner, 2026-11-29: Hunger is kept on death, and dying feeds p6 more.
    onDeath: (world, carrier) => gainHunger(world, carrier, B.p6),
  },
  skills: {
    Q: {
      id: "krillmaw.q",
      slot: "Q",
      name: "Corroding Bubble",
      speed: "normal",
      cost: B.q0,
      target: { kind: "oneEnemy" },
      resolve: (ctx) => {
        for (const target of ctx.targets) {
          ctx.deal(target, ctx.power({ base: B.q1, terms: [{ stat: "ad", ratio: B.q2 }] }), "physical");
          ctx.status(target, "shred", B.q3);
        }
      },
    },
    E: {
      id: "krillmaw.e",
      slot: "E",
      name: "Torrent Barrage",
      speed: "normal",
      cost: B.e0,
      target: { kind: "self" },
      resolve: (ctx) => {
        ctx.status(ctx.caster, TORRENT, B.e1);
        ctx.log(`Torrent Barrage: ${B.e1} lượt đòn đánh trúng mọi địch`);
      },
    },
    R: {
      id: "krillmaw.r",
      slot: "R",
      name: "Depth Charge",
      speed: "normal",
      cost: B.r0,
      target: { kind: "oneEnemy" },
      resolve: (ctx) => {
        // A borrower has no Hunger stack: the per-Hunger part reads 0.
        const hunger = ctx.caster.stacks[HUNGER] ?? 0;
        for (const target of ctx.targets) {
          const amount = ctx.power(
            { base: B.r1, terms: [{ stat: "ad", ratio: B.r2 }, { stat: "targetMaxHp", ratio: B.r3 + B.r4 * hunger }] },
            target,
          );
          ctx.deal(target, amount, "physical");
          if (!isAlive(target)) gainHunger(ctx.world, ctx.caster, B.r5);
        }
      },
    },
  },
};
