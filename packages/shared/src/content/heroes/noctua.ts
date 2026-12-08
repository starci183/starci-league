import { oppositeOf } from "../../engine/cast.ts";
import { dealDamage, isAlive, log } from "../../engine/combat.ts";
import { pushForcedAttack } from "../../engine/game.ts";
import type { HeroDef, World } from "../../engine/host.ts";
import { nextId, random } from "../../engine/rng.ts";
import { isTempCard, otherSide, type Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";

const B = BALANCE.noctua;

/** The id the passive's counter-stab is tagged with (the client shows the Owl Eyes icon). Not null: it is no basic attack. */
export const OWL_EYES = "noctua.p";
/** Card ids of her Q and E (also the temporary cards the passive hands out). */
export const NEEDLE_THRUST = "noctua.q";
export const NIGHT_GLIDE = "noctua.e";

/** Hidden stack: Owl Eyes' roll for the enemy basic attack now on the chain: 1 = dodge, 2 = no dodge (E may still turn it). 0 = none. */
export const ROLL = "noctua.roll";
/** Hidden flag: Owl Eyes dodged the attack being resolved (a Blind miss never sets it). */
const DODGED = "noctua.dodged";
/** Hidden flag: the counter-stab of the attack being resolved already happened (one per attack, not per hit). */
const COUNTERED = "noctua.countered";
/** Hidden stack: damage Needle Thrust adds to the next counter-stab. */
const BONUS = "noctua.bonus";
/** Hidden stacks of Moonlit Ball: forced attacks still to come, dodge chance gained so far, and whether the ball is on. */
const R_LEFT = "noctua.rLeft";
const R_RAMP = "noctua.rRamp";
const R_ON = "noctua.rOn";

/** An X,Y count (owner): the whole part is certain, the fraction is the chance of one more. */
const countOf = (world: World, value: number): number => {
  const whole = Math.floor(value);
  const frac = value - whole;
  return whole + (frac > 0 && random(world.state) < frac ? 1 : 0);
};

/** Her dodge chance now: p1 + p2 × Attack (no cap) plus what Moonlit Ball's hits have added. */
export const dodgeChance = (noctua: Unit): number => B.p1 + B.p2 * noctua.base.ad + (noctua.stacks[R_RAMP] ?? 0);

/** The passive resolving on a hit: chance p5 / p6 for 1 temporary Q / E card (lasts to the end of the enemy's next turn). */
const giveTempCards = (world: World, noctua: Unit): void => {
  for (const [skillId, units] of [[NEEDLE_THRUST, B.p5], [NIGHT_GLIDE, B.p6]] as const) {
    const n = countOf(world, units);
    for (let i = 0; i < n; i++) {
      world.state.players[noctua.side].hand.push({
        cid: nextId(world.state, "c"), kind: "skill", skillId, heroId: noctua.heroId, temp: true, tempUntil: otherSide(noctua.side),
      });
    }
    if (n > 0) log(world, `${noctua.heroId} nhận ${n} lá ${skillId === NEEDLE_THRUST ? "Q" : "E"} tạm (Mắt Cú)`);
  }
};

const clearRound = (noctua: Unit): void => {
  for (const key of [ROLL, DODGED, COUNTERED, BONUS, R_LEFT, R_RAMP, R_ON]) noctua.stacks[key] = 0;
};

/**
 * A Quick window on an enemy basic attack from the enemy opposite her: Owl Eyes has rolled for it (`want` 1 = dodged, 2 = not) and
 * that attack link is still on the chain.
 */
const windowOpen = (world: World, noctua: Unit, want: 1 | 2): boolean => {
  if (noctua.stacks[ROLL] !== want) return false;
  const link = world.state.chain.find((l) => l.attack && l.side !== noctua.side && l.targetUids[0] === noctua.uid);
  return !!link && oppositeOf(world, noctua)?.uid === link.casterUid;
};

/** Moonlit Ball: the next forced attack on her from the enemy opposite (a real chain link, so Quick cards answer it). */
const nextForcedAttack = (world: World, noctua: Unit): void => {
  if (!noctua.stacks[R_ON]) return;
  const foe = oppositeOf(world, noctua);
  if ((noctua.stacks[R_LEFT] ?? 0) <= 0 || !isAlive(noctua) || !foe || !pushForcedAttack(world, foe, noctua)) {
    noctua.stacks[R_ON] = 0;
    noctua.stacks[R_RAMP] = 0;
    noctua.stacks[R_LEFT] = 0;
    return;
  }
  noctua.stacks[R_LEFT] = (noctua.stacks[R_LEFT] ?? 0) - 1;
};

/**
 * Noctua, the Moth Lantern (docs/heroes/noctua.md; owner's kit of 2026-12-02): a fighter who lives on being attacked. Owl Eyes rolls
 * a dodge for each enemy basic attack the moment it joins the chain, so her Quick cards can answer the result: Q after a dodge
 * (more counter-stab), E after a failure (a certain dodge). R forces the enemy opposite to attack her with every attack card.
 */
export const noctua: HeroDef = {
  id: "noctua",
  name: "Noctua",
  role: "fighter",
  damageType: "physical",
  stats: { ...B.stats },
  passive: {
    beforeHitTaken: (world, carrier, hit) => {
      if (hit.cancelled || hit.skillId !== null || !hit.source || hit.source.side === carrier.side) return;
      let dodge = carrier.stacks[ROLL];
      // An attack that never joined the chain (a compelled `strike`): roll now, per hit.
      if (!dodge) {
        dodge = random(world.state) < dodgeChance(carrier) ? 1 : 2;
        giveTempCards(world, carrier);
      }
      if (dodge !== 1) return;
      hit.cancelled = true;
      hit.missed = true;
      carrier.stacks[DODGED] = 1;
      log(world, `${hit.source.heroId} đánh trượt ${carrier.heroId} (Mắt Cú)`);
    },
    onEvent: (world, carrier, event) => {
      if (event.type === "chainLinkAdded") {
        const { link } = event;
        if (!link.attack || link.side === carrier.side || link.targetUids[0] !== carrier.uid) return;
        carrier.stacks[ROLL] = random(world.state) < dodgeChance(carrier) ? 1 : 2;
        giveTempCards(world, carrier);
        return;
      }
      // The counter-stab: once per dodged attack, only on the enemy opposite her. Plain damage tagged OWL_EYES: no attack, no
      // chain link, so it never sets off attack reactions and cannot loop. Needle Thrust's bonus is spent here.
      if (event.type === "missed" && event.target === carrier && event.skillId === null && carrier.stacks[DODGED] && !carrier.stacks[COUNTERED]) {
        carrier.stacks[COUNTERED] = 1;
        const bonus = carrier.stacks[BONUS] ?? 0;
        carrier.stacks[BONUS] = 0;
        if (isAlive(event.source) && oppositeOf(world, carrier) === event.source) {
          dealDamage(world, carrier, event.source, B.p3 + B.p4 * carrier.base.ad + bonus, "physical", OWL_EYES);
        }
        return;
      }
      if (event.type === "basicAttack" && event.target === carrier && event.attacker.side !== carrier.side) {
        const dodged = !!carrier.stacks[DODGED];
        carrier.stacks[ROLL] = 0;
        carrier.stacks[DODGED] = 0;
        carrier.stacks[COUNTERED] = 0;
        carrier.stacks[BONUS] = 0;
        if (carrier.stacks[R_ON]) {
          if (!dodged) carrier.stacks[R_RAMP] = (carrier.stacks[R_RAMP] ?? 0) + B.r1;
          nextForcedAttack(world, carrier);
        }
        return;
      }
      if (event.type === "chainResolved" || event.type === "turnEnd") clearRound(carrier);
    },
  },
  skills: {
    Q: {
      id: NEEDLE_THRUST,
      slot: "Q",
      name: "Mũi Kim",
      speed: "quick",
      // Only in the window right after Owl Eyes dodged an attack of the enemy opposite her, once per attack.
      cost: (world, caster) => (windowOpen(world, caster, 1) && !world.state.chain.some((l) => l.skillId === NEEDLE_THRUST) ? B.q0 : null),
      target: { kind: "self" },
      resolve: (ctx) => {
        const { caster } = ctx;
        if (caster.stacks[ROLL] !== 1) return ctx.log("Mũi Kim hụt: Mắt Cú không né đòn nào");
        caster.stacks[BONUS] = ctx.power({ base: B.q1, terms: [{ stat: "ad", ratio: B.q2 }] });
        ctx.log(`Mũi Kim: đòn phản của ${caster.heroId} nặng thêm ${Math.round(caster.stacks[BONUS])}`);
      },
    },
    E: {
      id: NIGHT_GLIDE,
      slot: "E",
      name: "Lướt Đêm",
      speed: "quick",
      // Only when Owl Eyes failed to dodge an attack of the enemy opposite her and it is about to land.
      cost: (world, caster) => (windowOpen(world, caster, 2) ? B.e0 : null),
      target: { kind: "self" },
      resolve: (ctx) => {
        const { caster, world } = ctx;
        if (caster.stacks[ROLL] !== 2) return ctx.log("Lướt Đêm hụt: đòn đánh đã bị né hoặc đã xong");
        // e1 is the chance the glide works (1 = certain, the first numbers; a nerf lowers it).
        if (B.e1 >= 1 || random(world.state) < B.e1) {
          caster.stacks[ROLL] = 1;
          ctx.log(`Lướt Đêm: ${caster.heroId} lướt khỏi đòn đánh`);
        } else ctx.log("Lướt Đêm trượt: không né kịp");
      },
    },
    R: {
      id: "noctua.r",
      slot: "R",
      name: "Vũ Hội Trăng",
      // Normal: a turn plan; the enemy keeps one window to answer the R before its cards are spent.
      speed: "normal",
      cost: B.r0,
      target: { kind: "opposite" },
      resolve: (ctx) => {
        const { world, caster } = ctx;
        const foe = world.state.players[otherSide(caster.side)];
        // Every basic-attack card of the opposite enemy's side is spent (a temporary one just vanishes).
        const burned = foe.hand.filter((c) => c.kind === "attack");
        foe.hand = foe.hand.filter((c) => c.kind !== "attack");
        foe.grave.push(...burned.filter((c) => !isTempCard(c)));
        ctx.log(`Vũ Hội Trăng: ${burned.length} lá Đánh thường của phe địch bị dùng hết`);
        // A dead or hidden Noctua, or nobody opposite able to attack: the cards are just burned.
        caster.stacks[R_LEFT] = burned.length;
        caster.stacks[R_RAMP] = 0;
        caster.stacks[R_ON] = 1;
        nextForcedAttack(world, caster);
      },
    },
  },
};
