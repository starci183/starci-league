import { addStack, isAlive, log, removeStatus, swapLanes } from "../../engine/combat.ts";
import { pickTargets } from "../../engine/cast.ts";
import { grantSkillCard } from "../../engine/game.ts";
import { getHero, getSkill, type HeroDef, type StatusDef, type World } from "../../engine/host.ts";
import { rollCount } from "../../engine/rng.ts";
import type { ChainLink, Slot, Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";

const B = BALANCE.ravessa;

/** R Emerald Lotus: the enemy opposite the caster takes this many times the plain amount (the two adjacent lanes take 1x). */
const R_CENTRE_MULT = 2;
/** R Emerald Lotus lands as this many hits per target, thrown one by one 1-2-3 x3 (owner 2026-12-04: "tổng 9 lần dame"); same total. */
export const R_HITS = 3;

/** Jade Edge marks, at most BALANCE.ravessa.p5 (gains beyond it are lost); kept through death until her next basic attack spends them. */
export const JADE_EDGE = "ravessa.jadeEdge";

/**
 * Status Shadow (Bóng), left by Shadow Step: the first enemy skill or basic-attack link that would land on the carrier before
 * the end of the current turn (either side's) lands on the Shadow instead: the carrier is taken out of that link (a link aimed
 * at her alone does nothing). The engine asks it through `dodgeLink` at the link's resolution, so a Shadow placed by an E that
 * answers a link aimed at her negates that very link (the answer resolves first).
 */
export const SHADOW = "ravessa.shadow";

const heroName = (world: World, unit: Unit): string => world.host.heroes.get(unit.heroId)?.name ?? unit.heroId;

export const shadow: StatusDef = {
  id: SHADOW,
  name: "Bóng",
  harmful: false,
  dodgeLink: (world, carrier, link, caster) => {
    removeStatus(world, carrier, SHADOW);
    const what = link.attack ? "đòn đánh" : getSkill(world.host, link.skillId).name;
    log(world, `Bóng của ${heroName(world, carrier)} đỡ ${what} của ${heroName(world, caster)}`);
    return true;
  },
  onEvent: (world, carrier, event) => {
    // Lasts until the end of the turn it was left in, whoever's turn that is.
    if (event.type === "turnEnd") removeStatus(world, carrier, SHADOW);
  },
};

/** Her own-side hero standing in `enemy`'s lane (living or dead: no lane is ever empty), or null. */
const allyFacing = (world: World, caster: Unit, enemy: Unit): Unit | null =>
  world.state.units.find((u) => !u.token && u.side === caster.side && u.lane === enemy.lane) ?? null;

/** Whether Shadow Step may move `caster` in front of `enemy`: the ally there is alive and is not herself. */
const canStepTo = (world: World, caster: Unit, enemy: Unit | undefined): boolean => {
  const ally = enemy ? allyFacing(world, caster, enemy) : null;
  return !!ally && ally !== caster && isAlive(ally);
};

/**
 * The units an enemy skill or basic-attack link would land on if it resolved now (unit kinds: the units locked at cast; area
 * kinds: the spec re-read, as the engine does); empty for spells, trigger links and a caster that is gone.
 */
const landingOf = (world: World, link: ChainLink): Unit[] => {
  if (link.spell || link.trigger) return [];
  const caster = world.state.units.find((u) => u.uid === link.casterUid);
  if (!caster || !isAlive(caster)) return [];
  const chosen = link.targetUids.map((uid) => world.state.units.find((u) => u.uid === uid)).filter((u): u is Unit => !!u && isAlive(u));
  if (link.attack) return chosen.slice(0, 1);
  const skill = getSkill(world.host, link.skillId);
  return pickTargets(world, caster, skill.target, chosen, skill.targetsTokens, true);
};

/**
 * Ravessa, the Emerald Blade (docs/heroes/ravessa.md, v3 approved by the owner 2026-12-02): the assassin of the chain. Fallen
 * Blades gives her side a skill card of hers whenever a chain where she played a card as link p1 or later finishes resolving.
 * Q Blade Toss grows with every link below it; E Shadow Step moves her in front of a chosen enemy and leaves a Shadow that eats
 * the first enemy skill or attack aimed at her this turn; R Emerald Lotus only fits as link r3 or later.
 */
export const ravessa: HeroDef = {
  id: "ravessa",
  name: "Ravessa",
  role: "assassin",
  damageType: "physical",
  stats: { ...B.stats },
  passive: {
    beforeHitDealt: (world, carrier, hit) => {
      if (hit.skillId !== null) return;
      const marks = carrier.stacks[JADE_EDGE] ?? 0;
      if (marks <= 0) return;
      // Add the bonus once, before armor; extra attack-speed hits do not spend it again.
      carrier.stacks[JADE_EDGE] = 0;
      hit.amount += marks * B.p3;
      log(world, `Lưỡi Ngọc: ${heroName(world, carrier)} tiêu ${marks} dấu, +${marks * B.p3} sát thương vật lý`);
    },
    onEvent: (world, carrier, event) => {
      if (event.type === "chainLinkAdded" && event.length === B.p1) {
        // Capped at p5 marks (owner 2026-12-05): the part of the gain above the cap is lost.
        const held = carrier.stacks[JADE_EDGE] ?? 0;
        addStack(carrier, JADE_EDGE, Math.max(0, Math.min(rollCount(world.state, B.p4), B.p5 - held)), "ravessa.p");
      }
      // Khi một Chuỗi mà tướng này đã đánh một lá ở mắt xích {p1} trở đi giải quyết xong: phe bạn nhận {p2} lá chiêu của tướng này.
      if (event.type !== "chainResolved") return;
      const deep = event.links.some(
        (link, index) => index + 1 >= B.p1 && link.casterUid === carrier.uid && !link.spell && !link.trigger && !link.attack?.cardless,
      );
      if (!deep) return;
      const given: Slot[] = [];
      for (let i = rollCount(world.state, B.p2); i > 0; i--) {
        const slot = grantSkillCard(world, carrier.side, carrier.heroId);
        if (slot) given.push(slot);
      }
      if (given.length > 0) log(world, `Lá Bài Rơi: phe ${carrier.side} nhận lá ${given.join(", ")} của ${getHero(world.host, carrier.heroId).name}`);
    },
  },
  skills: {
    Q: {
      id: "ravessa.q",
      slot: "Q",
      name: "Chém Ngọc",
      speed: "quick",
      // Needs a living enemy opposite the caster to stab.
      cost: (_world, _caster, targets) => (targets.length > 0 ? B.q0 : null),
      target: { kind: "opposite" },
      resolve: (ctx) => {
        // The chain is resolved last link first and each link leaves it before it resolves: what is left are the links below.
        const below = ctx.world.state.chain.length;
        const base = B.q1 + B.q3 * below;
        for (const target of ctx.targets) ctx.deal(target, ctx.power({ base, terms: [{ stat: "ad", ratio: B.q2 }] }), "physical");
        if (below > 0) ctx.log(`Chém Ngọc: +${B.q3 * below} sát thương gốc nhờ ${below} mắt xích bên dưới`);
      },
    },
    E: {
      id: "ravessa.e",
      slot: "E",
      name: "Bước Bóng",
      speed: "quick",
      // Refused when the ally opposite the chosen enemy is dead or is herself (she already faces that enemy).
      cost: (world, caster, targets) => (canStepTo(world, caster, targets[0]) ? B.e0 : null),
      target: { kind: "oneEnemy" },
      resolve: (ctx) => {
        // Played as an answer to an enemy link that lands on her: the Shadow takes that link now (read before she moves; a unit
        // skill stays locked on her anyway, so the ally who takes her lane is never hit by it). Aimed at her alone it is negated;
        // an area link only loses her.
        const answered = ctx.answered;
        const aimed = answered && answered.side !== ctx.caster.side ? landingOf(ctx.world, answered) : [];
        const shadowSpent = aimed.includes(ctx.caster);
        if (answered && shadowSpent) {
          if (aimed.length === 1) ctx.answer({ damageScale: 1, reflect: 0, negate: true });
          else ctx.answer({ damageScale: 1, reflect: 0, exclude: [ctx.caster.uid] });
          const what = answered.attack ? "đòn đánh" : getSkill(ctx.world.host, answered.skillId).name;
          ctx.log(`Bóng của ${heroName(ctx.world, ctx.caster)} đỡ ${what} đang nhắm nàng`);
        }
        const enemy = ctx.targets[0];
        const ally = enemy ? allyFacing(ctx.world, ctx.caster, enemy) : null;
        if (enemy && ally && ally !== ctx.caster && swapLanes(ctx.world, ctx.caster, ally)) {
          ctx.log(`Bước Bóng: ${heroName(ctx.world, ctx.caster)} đổi chỗ với ${heroName(ctx.world, ally)}, đứng trước ${heroName(ctx.world, enemy)}`);
        } else ctx.log("Bước Bóng không đổi chỗ được: đồng minh ở đường đó đã gục, hoặc là chính nàng");
        // Otherwise the Shadow is left on her (even when the swap failed): it waits for the first enemy link that lands on her
        // before this turn ends.
        if (!shadowSpent) ctx.status(ctx.caster, SHADOW, 1);
      },
    },
    R: {
      id: "ravessa.r",
      slot: "R",
      name: "Sen Ngọc",
      speed: "quick",
      // Only as chain link r3 or later: the chain already holds r3 - 1 links when it is added (a Mirri copy obeys it too, since
      // Copycat reads this cost when it is played).
      cost: (world) => (world.state.chain.length >= B.r3 - 1 ? B.r0 : null),
      target: { kind: "oppositeAndAdjacent" },
      resolve: (ctx) => {
        // Targets are re-read around her lane at resolution: whoever stands opposite or next to it now.
        // The enemy opposite her (same lane) takes double (owner 2026-12-03); the two adjacent lanes take the plain amount.
        // The amount lands as R_HITS equal hits per target, round by round across the targets (1-2-3, 1-2-3, 1-2-3: owner 2026-12-04),
        // so the total is unchanged; a target that falls stops taking the rest.
        const amounts = ctx.targets.map((target) => (ctx.power({ base: B.r1, terms: [{ stat: "ad", ratio: B.r2 }] }) * (target.lane === ctx.caster.lane ? R_CENTRE_MULT : 1)) / R_HITS);
        for (let round = 0; round < R_HITS; round++) {
          ctx.targets.forEach((target, i) => {
            if (isAlive(target)) ctx.deal(target, amounts[i]!, "physical");
          });
        }
      },
    },
  },
};
