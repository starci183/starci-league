import { isAlive, log, pullToLane } from "../../engine/combat.ts";
import type { HeroDef, World } from "../../engine/host.ts";
import { random, rollCount } from "../../engine/rng.ts";
import { RULES } from "../../engine/rules.ts";
import type { CastContext } from "../../engine/skill.ts";
import { otherSide, type Card, type Side, type Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";

const B = BALANCE.clasp;
/** Stack on Clasp: his Spare Parts, one per card he steals. No cap; each adds armor and MR. */
export const PARTS = "clasp.parts";

/** Spare Parts: only Clasp himself grows from a steal (borrow rule 4); a borrowed cast still steals but nobody gains Parts. */
const gainPart = (thief: Unit): void => {
  if (thief.heroId !== "clasp") return;
  thief.stacks[PARTS] = (thief.stacks[PARTS] ?? 0) + 1;
  thief.base.armor += B.p1;
  thief.base.mr += B.p1;
};

const handCount = (hand: Card[]): number => hand.filter((c) => !(c.kind === "skill" && c.temp)).length;

/**
 * Moves a card taken from `owner` into the thief's hand (owner, 2026-11-29, Q4): a skill card keeps its native skill and becomes
 * the thief's stolen card, an ordinary card joins the hand as it is, a temporary card vanishes. A full hand sends the card back
 * to its owner's graveyard. Every taken card counts as a steal for Spare Parts.
 */
export const takeCard = (world: World, thief: Unit, card: Card, owner: Side): void => {
  gainPart(thief);
  if (card.kind === "skill" && card.temp) {
    log(world, `${thief.heroId} cướp một lá tạm: lá biến mất`);
    return;
  }
  const hand = world.state.players[thief.side].hand;
  if (handCount(hand) >= RULES.handLimit) {
    world.state.players[owner].grave.push(card);
    log(world, `Tay ${thief.side} đầy: lá cướp về mộ ${owner}`);
    return;
  }
  hand.push(card.kind === "skill" ? { cid: card.cid, kind: "skill", skillId: card.skillId, heroId: thief.heroId, stolen: true } : card);
  log(world, `${thief.heroId} cướp một lá của ${owner}`);
};

/** A random index into a list, with the game's seeded generator. */
const pickIndex = (world: World, length: number): number => Math.floor(random(world.state) * length);

/** Applies a status for an X,Y number of turns (nothing when it rolls 0). */
const timed = (ctx: CastContext, target: Unit, id: string, turns: number): void => {
  const rolled = rollCount(ctx.world.state, turns);
  if (rolled > 0) ctx.status(target, id, rolled);
};

/**
 * Clasp, the Brass Golem (docs/heroes/clasp.md). Steals cards: Q pulls a random card from the enemy hand (and the enemy itself,
 * when the card was its own), E snatches an enemy skill card off the chain, negates it and stuns its caster, R silences every
 * enemy and makes the opponent discard. Every stolen card is a Spare Part: armor and MR for good.
 */
export const clasp: HeroDef = {
  id: "clasp",
  name: "Clasp",
  role: "tank",
  damageType: "magic",
  stats: { ...B.stats },
  passive: {
    onDeath: (_world, carrier) => {
      const parts = carrier.stacks[PARTS] ?? 0;
      const lost = Math.floor(parts * B.p2);
      carrier.stacks[PARTS] = parts - lost;
      carrier.base.armor -= B.p1 * lost;
      carrier.base.mr -= B.p1 * lost;
    },
  },
  skills: {
    Q: {
      id: "clasp.q",
      slot: "Q",
      name: "Magnet Grab",
      speed: "normal",
      // Only while the opponent still holds cards.
      cost: (world, caster) => (world.state.players[otherSide(caster.side)].hand.length > 0 ? B.q0 : null),
      target: { kind: "oneEnemy" },
      resolve: (ctx) => {
        const { world, caster } = ctx;
        const foeSide = otherSide(caster.side);
        const foe = world.state.players[foeSide];
        let taken: Card | undefined;
        if (foe.hand.length > 0) {
          [taken] = foe.hand.splice(pickIndex(world, foe.hand.length), 1);
          if (taken) takeCard(world, caster, taken, foeSide);
        }
        for (const target of ctx.targets) {
          ctx.deal(target, ctx.power({ base: B.q1, terms: [{ stat: "armor", ratio: B.q2 }, { stat: "mr", ratio: B.q3 }] }), "magic");
          // The card was the target's own skill: pull it opposite the caster. A recycled cast has no crowd control, so no pull.
          if (taken?.kind === "skill" && taken.heroId === target.heroId && ctx.origin !== "recycled" && isAlive(target)) {
            pullToLane(world, target, caster.lane);
          }
        }
      },
    },
    E: {
      id: "clasp.e",
      slot: "E",
      name: "Overload Clamp",
      speed: "quick",
      // Quick only as an answer to an enemy skill card on top of the chain (an R included; never a basic attack).
      cost: (world, caster) => {
        const top = world.state.chain.at(-1);
        return top && !top.attack && top.side !== caster.side ? B.e0 : null;
      },
      target: { kind: "self" },
      resolve: (ctx) => {
        const { world, caster } = ctx;
        const link = ctx.answered;
        if (!link || link.attack) return;
        ctx.answer({ damageScale: 0, reflect: 0, negate: true });
        // The played card already lies in its owner's graveyard (temp cards, Shells and stolen cards vanished instead).
        if (link.origin === "own") {
          const grave = world.state.players[link.side].grave;
          for (let i = grave.length - 1; i >= 0; i--) {
            const card = grave[i];
            if (card?.kind === "skill" && card.skillId === link.skillId) {
              grave.splice(i, 1);
              takeCard(world, caster, card, link.side);
              break;
            }
          }
        }
        const enemy = world.state.units.find((u) => u.uid === link.casterUid);
        if (enemy) timed(ctx, enemy, "stun", ctx.power({ base: B.e1, terms: [{ stat: "maxHp", ratio: B.e2 }] }));
      },
    },
    R: {
      id: "clasp.r",
      slot: "R",
      name: "Static Burst",
      speed: "normal",
      cost: B.r0,
      target: { kind: "allEnemies" },
      resolve: (ctx) => {
        const { world, caster } = ctx;
        const damage = ctx.power({ base: B.r1, terms: [{ stat: "maxHp", ratio: B.r2 }] });
        const silence = ctx.power({ base: B.r3, terms: [{ stat: "mr", ratio: B.r4 }] });
        for (const target of ctx.targets) {
          ctx.deal(target, damage, "magic");
          timed(ctx, target, "silence", silence);
        }
        const foe = world.state.players[otherSide(caster.side)];
        const discards = rollCount(world.state, B.r5);
        let dropped = 0;
        for (let i = 0; i < discards; i++) {
          const pool = foe.hand.filter((c) => !(c.kind === "skill" && c.temp));
          const card = pool[pickIndex(world, pool.length)];
          if (!card) break;
          foe.hand = foe.hand.filter((c) => c !== card);
          foe.grave.push(card);
          dropped++;
        }
        log(world, `Static Burst: đối thủ bỏ ${dropped} lá`);
      },
    },
  },
};
