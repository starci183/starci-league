import { swapLanes } from "../../engine/combat.ts";
import type { HeroDef, World } from "../../engine/host.ts";
import { nextId, rollCount } from "../../engine/rng.ts";
import { RULES } from "../../engine/rules.ts";
import type { SkillModule } from "../../engine/skill.ts";
import type { Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";
import { targetedNow } from "../targeting.ts";

const B = BALANCE.ravessa;
export const DAGGER = "ravessa.dagger";
/** Stack on Ravessa: the turn number (`turnsTaken` of her side) in which one of her own Daggers last resolved. */
export const DAGGER_TURN = "ravessa.daggerTurn";

/**
 * Hands `count` Dagger cards to the unit's side. Dagger cards are ordinary skill cards (not temporary), so they count towards
 * the hand limit; one above it burns to the graveyard like an overflowing draw (the engine's own `giveCard` is not exported).
 */
export const giveDaggers = (world: World, unit: Unit, count: number): void => {
  const player = world.state.players[unit.side];
  for (let i = 0; i < count; i++) {
    const card = { cid: nextId(world.state, "c"), kind: "skill" as const, skillId: DAGGER, heroId: unit.heroId };
    const held = player.hand.filter((c) => !(c.kind === "skill" && c.temp)).length;
    if (held >= RULES.handLimit) {
      player.grave.push(card);
      world.state.log.push(`Tay ${player.side} đầy: một lá Dao bị đốt vào mộ`);
    } else player.hand.push(card);
  }
};

/** Whether Ravessa resolved one of her own Daggers during her side's current turn (Emerald Lotus needs it). */
const daggerThisTurn = (world: World, unit: Unit): boolean =>
  unit.stacks[DAGGER_TURN] === world.state.players[unit.side].turnsTaken && world.state.turn === unit.side;

/** The Dagger: a hidden skill (not one of her Q/E/R, never in the deck), only created in the hand by Fallen Blades and Q. */
export const dagger: SkillModule = {
  id: DAGGER,
  slot: "Q",
  name: "Dagger",
  speed: "normal",
  cost: B.p2,
  target: { kind: "oneEnemy" },
  resolve: (ctx) => {
    for (const target of ctx.targets) ctx.deal(target, ctx.power({ base: B.p3, terms: [{ stat: "ad", ratio: B.p4 }] }), "physical");
  },
};

/**
 * Ravessa, the Emerald Blade (docs/heroes/ravessa.md). She hoards Dagger cards (one each turn, one more from Q, no cap) and
 * dumps them in one turn: every Dagger slashes any enemy, and once she has thrown one, R Emerald Lotus cuts up to three enemies.
 * E Shadow Step swaps her with an ally, and dodges the link aimed at her when she is targeted.
 */
export const ravessa: HeroDef = {
  id: "ravessa",
  name: "Ravessa",
  role: "assassin",
  damageType: "physical",
  stats: { ...B.stats },
  passive: {
    onEvent: (world, carrier, event) => {
      if (event.type === "turnStart" && event.side === carrier.side) {
        giveDaggers(world, carrier, rollCount(world.state, B.p1));
        return;
      }
      // Only a Dagger Ravessa herself threw opens Emerald Lotus.
      if (event.type === "skillResolved" && event.skillId === DAGGER && event.caster === carrier) {
        carrier.stacks[DAGGER_TURN] = world.state.players[carrier.side].turnsTaken;
      }
    },
  },
  skills: {
    Q: {
      id: "ravessa.q",
      slot: "Q",
      name: "Blade Toss",
      speed: "normal",
      cost: B.q0,
      target: { kind: "oneEnemy" },
      resolve: (ctx) => {
        for (const target of ctx.targets) ctx.deal(target, ctx.power({ base: B.q1, terms: [{ stat: "ad", ratio: B.q2 }] }), "physical");
        // Daggers belong to her passive: a thief or a recycler only gets the cut.
        if (ctx.caster.heroId === "ravessa") giveDaggers(ctx.world, ctx.caster, rollCount(ctx.world.state, B.q3));
      },
    },
    E: {
      id: "ravessa.e",
      slot: "E",
      name: "Shadow Step",
      speed: "quick",
      // Needs another living ally. On an empty chain it is a normal play in her own turn; on an open chain only when the caster
      // is the one targeted (any caster, a thief included).
      cost: (world, caster, targets) => {
        const ally = targets[0];
        if (!ally || ally === caster) return null;
        if (world.state.chain.length > 0 && !targetedNow(world, caster)) return null;
        return B.e0;
      },
      target: { kind: "oneAlly" },
      resolve: (ctx) => {
        const ally = ctx.targets[0];
        if (!ally || ally === ctx.caster) return ctx.log("Shadow Step hụt: không có đồng minh để đổi chỗ");
        if (!swapLanes(ctx.world, ctx.caster, ally)) return;
        // Dodge: she leaves the targets of the link she answers, anyone else it aims at is still hit (no-op on an empty chain).
        ctx.answer({ damageScale: 1, reflect: 0, exclude: [ctx.caster.uid] });
        const foe = ctx.opposite(ctx.caster);
        if (foe) ctx.deal(foe, ctx.power({ base: B.e1, terms: [{ stat: "ad", ratio: B.e2 }] }), "physical");
      },
    },
    R: {
      id: "ravessa.r",
      slot: "R",
      name: "Emerald Lotus",
      speed: "normal",
      // Ravessa must have thrown a Dagger this turn; a borrowed caster (Mirri's Copycat) skips the condition.
      cost: (world, caster) => (caster.heroId === "ravessa" && !daggerThisTurn(world, caster) ? null : B.r0),
      target: { kind: "upToEnemies", count: B.r1 },
      resolve: (ctx) => {
        const facing = ctx.opposite(ctx.caster);
        for (const target of ctx.targets) {
          const amount = ctx.power({ base: B.r2, terms: [{ stat: "ad", ratio: B.r3 }] });
          ctx.deal(target, target === facing ? amount * B.r4 : amount, "magic");
        }
      },
    },
  },
};
