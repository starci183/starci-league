import { dealDamage, hasStatus, isAlive, log, removeStatus, statusFlag } from "../../engine/combat.ts";
import { strike } from "../../engine/game.ts";
import type { HeroDef, StatusDef, World } from "../../engine/host.ts";
import { nextId, random } from "../../engine/rng.ts";
import { otherSide, type Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";

const B = BALANCE.noctua;

/** The id the passive's counter damage is tagged with (the client shows the Owl Eyes icon). Not null: it is no basic attack. */
export const OWL_EYES = "noctua.p";

/** The id of Lantern Lure, the card the passive hands out. */
export const LANTERN_LURE = "noctua.e";

/** Status id of Đèn Dụ: on Noctua while she takes an attack she pulled onto herself with E; Owl Eyes misses +e1 more often. */
export const LANTERN = "noctua.lantern";

/** Hidden stack: the turn (see `turnKey`) + 1 in which the passive last gave an E card (the 1-card-per-turn cap). */
const CARD_TURN = "noctua.cardTurn";
/** Hidden stack: enemy turns in a row that ended with no enemy basic attack on Noctua. */
const QUIET = "noctua.quiet";
/** Hidden flag: an enemy basic attack hit at Noctua during the current enemy turn. */
const AIMED = "noctua.aimed";

/** A number unique to the current turn: each round has one turn of each side. */
const turnKey = (world: World): number => world.state.round * 2 + (world.state.turn === "A" ? 0 : 1);

/**
 * Gives Noctua's side 1 temporary Lantern Lure card, at most one per turn (of either side) from the passive. The card lasts until
 * the end of the enemy side's current or next turn (`tempUntil`, like an item's free card): that is when an enemy attack can
 * come for her allies. Returns whether a card was given.
 */
const giveLantern = (world: World, noctua: Unit): boolean => {
  const key = turnKey(world) + 1;
  if (noctua.stacks[CARD_TURN] === key) return false;
  noctua.stacks[CARD_TURN] = key;
  world.state.players[noctua.side].hand.push({
    cid: nextId(world.state, "c"),
    kind: "skill",
    skillId: LANTERN_LURE,
    heroId: noctua.heroId,
    temp: true,
    tempUntil: otherSide(noctua.side),
  });
  log(world, `${noctua.heroId} nhận 1 lá Lantern Lure tạm (Owl Eyes)`);
  return true;
};

/** Đèn Dụ (docs/heroes/noctua.md): only a marker Owl Eyes reads. It leaves after the attack it pulled, or at any turn's end. */
export const lantern: StatusDef = {
  id: LANTERN,
  name: "Đèn Dụ",
  harmful: false,
  onEvent: (world, carrier, event) => {
    if ((event.type === "basicAttack" && event.target === carrier) || event.type === "turnEnd") removeStatus(world, carrier, LANTERN);
  },
};

/** Whether the top link of the chain is an enemy basic attack on one of `unit`'s allied heroes other than `unit` itself. */
const attackOnAnAlly = (world: World, unit: Unit): boolean => {
  const top = world.state.chain.at(-1);
  if (!top?.attack || top.side === unit.side) return false;
  const aimed = world.state.units.find((u) => u.uid === top.targetUids[0]);
  return !!aimed && aimed !== unit && aimed.side === unit.side && !aimed.token && isAlive(aimed);
};

/**
 * Noctua, the Moth Lantern (docs/heroes/noctua.md; owner's kit of 2026-12-01, "phản công cầu may": a lucky counter-attacker).
 * Enemy basic hits on her miss p1 of the time; every miss counters the attacker and may hand her side a temporary E card. E is a
 * Quick answer that pulls an enemy attack off an ally onto her, with a much higher miss chance. R burns the enemy's attack cards
 * and makes each one a forced attack on her: a storm of rolls, each a chance to counter.
 */
export const noctua: HeroDef = {
  id: "noctua",
  name: "Noctua",
  role: "fighter",
  damageType: "physical",
  stats: { ...B.stats },
  passive: {
    // Owl Eyes: each enemy basic hit (a hit without a skill id) on Noctua misses with chance p1, + e1 under Đèn Dụ, on the
    // seeded generator. It is marked `missed`, so the engine sends `missed` and onEvent below counters it.
    beforeHitTaken: (world, carrier, hit) => {
      if (hit.cancelled || hit.skillId !== null || !hit.source || hit.source.side === carrier.side) return;
      const chance = B.p1 + (hasStatus(carrier, LANTERN) ? B.e1 : 0);
      if (random(world.state) >= chance) return;
      hit.cancelled = true;
      hit.missed = true;
      log(world, `${hit.source.heroId} đánh trượt ${carrier.heroId} (Owl Eyes)`);
    },
    onEvent: (world, carrier, event) => {
      // Every enemy basic hit that misses her (Owl Eyes, or the attacker's Mù): she counters at once, then gets an E card
      // (cap 1 per turn). The counter is plain damage tagged OWL_EYES: no attack, no chain link, so it never sets off attack
      // reactions (another Owl Eyes, thorns), hence no loop. Over the cap a miss still counters.
      if (event.type === "missed" && event.target === carrier && event.skillId === null && event.source.side !== carrier.side) {
        if (isAlive(event.source)) dealDamage(world, carrier, event.source, B.p3 + B.p4 * carrier.base.ad, "physical", OWL_EYES);
        giveLantern(world, carrier);
        return;
      }
      // Being left alone: an enemy basic attack aimed at her in an enemy turn (pulled by E included) marks that turn; an enemy
      // turn that ends unmarked counts 1, a marked one resets the count; at the start of her side's turn p2 counted turns give an
      // E card (same cap) and reset it.
      if (event.type === "basicAttack" && event.target === carrier && event.attacker.side !== carrier.side) {
        if (world.state.turn !== carrier.side) carrier.stacks[AIMED] = 1;
      } else if (event.type === "turnEnd" && event.side !== carrier.side) {
        carrier.stacks[QUIET] = carrier.stacks[AIMED] ? 0 : (carrier.stacks[QUIET] ?? 0) + 1;
        carrier.stacks[AIMED] = 0;
      } else if (event.type === "turnStart" && event.side === carrier.side && (carrier.stacks[QUIET] ?? 0) >= B.p2) {
        if (giveLantern(world, carrier)) carrier.stacks[QUIET] = 0;
      }
    },
  },
  skills: {
    Q: {
      id: "noctua.q",
      slot: "Q",
      name: "Needle Thrust",
      speed: "normal",
      cost: B.q0,
      target: { kind: "oneEnemy" },
      resolve: (ctx) => {
        for (const target of ctx.targets) ctx.deal(target, ctx.power({ base: B.q1, terms: [{ stat: "ad", ratio: B.q2 }] }), "physical");
      },
    },
    E: {
      id: LANTERN_LURE,
      slot: "E",
      name: "Lantern Lure",
      speed: "quick",
      // Quick only as an answer to an enemy basic attack on another allied hero: the card is played on herself (`self`).
      cost: (world, caster) => (attackOnAnAlly(world, caster) ? B.e0 : null),
      target: { kind: "self" },
      resolve: (ctx) => {
        // The answered attack now hits the caster (the redirect machinery, as Sylvaren's Leafstep), at full strength; Đèn Dụ
        // makes Owl Eyes miss each of its hits with p1 + e1. A thief or copier (no Owl Eyes) just takes the attack.
        if (!ctx.answered?.attack) return ctx.log("Lantern Lure hụt: không có đòn đánh nào để dụ");
        ctx.answer({ damageScale: 1, reflect: 0, redirect: true, redirectTo: ctx.caster.uid });
        ctx.status(ctx.caster, LANTERN, 1);
        ctx.log(`Lantern Lure: ${ctx.caster.heroId} treo đèn, dụ đòn đánh về mình`);
      },
    },
    R: {
      id: "noctua.r",
      slot: "R",
      name: "Moth Swarm",
      // Normal, not Quick: emptying a hand of attacks and taking a volley is a turn plan, not an answer, and the enemy keeps one
      // window to answer the R itself before its cards burn.
      speed: "normal",
      cost: B.r0,
      target: { kind: "allEnemies" },
      resolve: (ctx) => {
        const { world, caster } = ctx;
        const foe = world.state.players[otherSide(caster.side)];
        // Burn: every basic-attack card in the enemy hand goes to its graveyard.
        const burned = foe.hand.filter((c) => c.kind === "attack");
        foe.hand = foe.hand.filter((c) => c.kind !== "attack");
        foe.grave.push(...burned);
        ctx.log(`Moth Swarm đốt ${burned.length} lá Đánh thường của phe địch`);
        // Each burned card is one basic attack on the caster (attack cards belong to no hero): the enemy heroes able to attack take
        // turns in lane order. They run through `strike`, so every hit can miss and be countered, but they are no chain links.
        // A dead or hidden caster, or no enemy able to attack: the cards are just burned.
        let turn = 0;
        for (let i = 0; i < burned.length; i++) {
          if (!isAlive(caster) || statusFlag(world, caster, "untargetable")) break;
          const able = world.state.units
            .filter((u) => u.side !== caster.side && !u.token && isAlive(u) && !statusFlag(world, u, "blocksActions") && !statusFlag(world, u, "blocksAttacks"))
            .sort((a, b) => a.lane - b.lane);
          if (able.length === 0) break;
          const attacker = able[turn++ % able.length] as Unit;
          ctx.log(`${attacker.heroId} bị bầy bướm lùa vào ${caster.heroId}`);
          strike(world, attacker, caster);
        }
      },
    },
  },
};
