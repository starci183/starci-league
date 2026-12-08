import { isAlive } from "../../engine/combat.ts";
import type { HeroDef, World } from "../../engine/host.ts";
import { nextId, rollCount } from "../../engine/rng.ts";
import { otherSide, type Card, type Side, type Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";
import { targetedNow } from "../targeting.ts";

const B = BALANCE.mordrek;
/** Stack on Mordrek: his Souls. No cap. */
export const SOULS = "mordrek.souls";
/** Stack on Mordrek: how many extra R cards his Soul milestones have already given. */
const MILESTONES = "mordrek.milestones";

/** Burns up to `count` cards from the top of a side's deck into that side's graveyard. */
export const burnTop = (world: World, side: Side, count: number): Card[] => {
  const player = world.state.players[side];
  const burnt = player.deck.splice(0, Math.min(count, player.deck.length));
  player.grave.push(...burnt);
  return burnt;
};

/** Mordrek's Souls from burnt cards: AD and max HP grow for good, and every r5 Souls brings one more R card to the hand. */
const gainSouls = (world: World, unit: Unit, burnt: Card[]): number => {
  if (unit.heroId !== "mordrek") return 0; // a borrowed cast burns but nobody gains Souls (borrow rule 4)
  const souls = burnt.reduce((n, c) => n + (c.kind === "skill" ? B.p3 : B.p2), 0);
  if (souls === 0) return 0;
  unit.stacks[SOULS] = (unit.stacks[SOULS] ?? 0) + souls;
  unit.base.ad += B.p4 * souls;
  unit.base.maxHp += B.p5 * souls;
  unit.hp += B.p5 * souls;
  const reached = Math.floor((unit.stacks[SOULS] ?? 0) / B.r5);
  while ((unit.stacks[MILESTONES] ?? 0) < reached) {
    unit.stacks[MILESTONES] = (unit.stacks[MILESTONES] ?? 0) + 1;
    world.state.players[unit.side].hand.push({ cid: nextId(world.state, "c"), kind: "skill", skillId: "mordrek.r", heroId: "mordrek" });
    world.state.log.push(`Mordrek đủ ${reached * B.r5} Hồn: thêm 1 lá Lễ Tiễn Đưa`);
  }
  return souls;
};

/** Burns from the caster's opponent's deck and gives Mordrek his Souls; returns the Souls gained. */
const dig = (world: World, caster: Unit, count: number): number =>
  gainSouls(world, caster, burnTop(world, otherSide(caster.side), rollCount(world.state, count)));

/**
 * Mordrek, the Gravedigger (docs/heroes/mordrek.md). Every hit on the enemy opposite burns the top of the enemy deck; each
 * burnt card becomes Souls that grow his AD and max HP for good. Two win paths: deck-out, or a Soul-scaled R.
 */
export const mordrek: HeroDef = {
  id: "mordrek",
  name: "Mordrek",
  role: "fighter",
  damageType: "physical",
  stats: { ...B.stats },
  passive: {
    onEvent: (world, carrier, event) => {
      // Grave Toll on basic attacks (skills burn their own count, which already includes the passive's card).
      if (event.type === "damageDealt" && event.source === carrier && event.skillId === null && event.target.side !== carrier.side) {
        dig(world, carrier, B.p1);
      }
    },
    onDeath: (_world, carrier) => {
      const souls = carrier.stacks[SOULS] ?? 0;
      const lost = Math.floor(souls * B.p6);
      carrier.stacks[SOULS] = souls - lost;
      carrier.base.ad -= B.p4 * lost;
      carrier.base.maxHp -= B.p5 * lost;
    },
  },
  skills: {
    Q: {
      id: "mordrek.q",
      slot: "Q",
      name: "Nhát Xẻng",
      speed: "normal",
      cost: B.q0,
      target: { kind: "opposite" },
      resolve: (ctx) => {
        for (const target of ctx.targets) {
          ctx.deal(target, ctx.power({ base: B.q2, terms: [{ stat: "ad", ratio: B.q3 }] }), "physical");
          const souls = dig(ctx.world, ctx.caster, B.q1);
          if (souls > 0) ctx.heal(ctx.caster, B.q4 * souls);
        }
      },
    },
    E: {
      id: "mordrek.e",
      slot: "E",
      name: "Chôn Vùi",
      speed: "quick",
      cost: (world, caster) => (targetedNow(world, caster) ? B.e0 : null),
      target: { kind: "opposite" },
      resolve: (ctx) => {
        for (const target of ctx.targets) {
          ctx.deal(target, ctx.power({ base: B.e2, terms: [{ stat: "ad", ratio: B.e3 }] }), "physical");
          ctx.status(target, "shred", B.e4);
        }
        dig(ctx.world, ctx.caster, B.e1);
        ctx.shield(ctx.caster, B.e5 + B.e6 * (ctx.caster.stacks[SOULS] ?? 0));
      },
    },
    R: {
      id: "mordrek.r",
      slot: "R",
      name: "Lễ Tiễn Đưa",
      speed: "normal",
      cost: B.r0,
      target: { kind: "opposite" },
      resolve: (ctx) => {
        dig(ctx.world, ctx.caster, B.r1);
        const souls = ctx.caster.stacks[SOULS] ?? 0;
        for (const target of ctx.targets) {
          ctx.deal(target, ctx.power({ base: B.r2, terms: [{ stat: "ad", ratio: B.r3 }] }), "physical");
          if (isAlive(target) && souls > 0) ctx.deal(target, B.r4 * souls, "true");
        }
      },
    },
  },
};


