import { hasStatus, placeSlotMark } from "../../engine/combat.ts";
import type { HeroDef } from "../../engine/host.ts";
import { TOKEN_LANE } from "../../engine/types.ts";
import { BLIND } from "../base.ts";
import { BALANCE } from "../balance.ts";
import { targetedNow, topLinkIsSingleTarget } from "../targeting.ts";

const B = BALANCE.sylvaren;

/** The id the detonation of a basic-attack arrow is tagged with (the passive: the client shows its icon). */
export const SEEDLING_ARROW = "sylvaren.p";

/** The passive's bonus on a mark: p1 × the damage when Sylvaren himself shoots; a copied or stolen Q/R gets no bonus. */
export const markBonus = (heroId: string): number => (heroId === "sylvaren" ? B.p1 : 1);

/** The enemy lanes of Verdant Volley: the lane opposite the caster and the two next to it, inside the five lanes. */
export const volleyLanes = (lane: number): number[] => [lane - 1, lane, lane + 1].filter((l) => l >= 0 && l <= 4);

/**
 * Sylvaren, the Greenwood Archer (docs/heroes/sylvaren.md; owner's design of 2026-11-30). A slow-shot marksman: his basic
 * attacks, his Q and his R deal nothing now; each shot plants an arrow mark on the target's SLOT (an enemy lane), and at the
 * Standby Phase of his side's next turn every mark detonates on whoever stands in that slot then (`placeSlotMark`,
 * `detonateSlotMarks`). Moving out of the slot dodges it, an empty slot fizzles, marks on one slot stack, and his marks still
 * detonate after he has died. E Leafstep is a Quick answer that pushes a hit aimed at him onto another ally, weakened.
 */
export const sylvaren: HeroDef = {
  id: "sylvaren",
  name: "Sylvaren",
  role: "marksman",
  damageType: "physical",
  stats: { ...B.stats },
  passive: {
    // Seedling Arrows: every hit of his basic attack on an enemy hero becomes a mark of p1 × that hit's damage on the hero's slot.
    // It runs first among his hooks, so the mark keeps the raw hit (role multiplier, crit, an answer's scale); item and status
    // boosts of his hits apply when the mark detonates. Blinded, he misses as usual (Blind cancels the hit, no mark). A token
    // stands in no lane: a basic attack on it lands now.
    beforeHitDealt: (world, carrier, hit) => {
      if (hit.cancelled || hit.skillId !== null || hit.target.side === carrier.side) return;
      if (hit.target.token || hit.target.lane === TOKEN_LANE || hasStatus(carrier, BLIND)) return;
      hit.cancelled = true;
      placeSlotMark(world, carrier, hit.target.lane, hit.amount * B.p1, hit.type, SEEDLING_ARROW);
    },
  },
  skills: {
    Q: {
      id: "sylvaren.q",
      slot: "Q",
      name: "Thornshot",
      speed: "normal",
      cost: B.q0,
      target: { kind: "oneEnemy" },
      resolve: (ctx) => {
        // The mark goes on the slot the chosen enemy stands in when the shot resolves.
        for (const target of ctx.targets) ctx.markSlot(target.lane, ctx.power({ base: B.q1, terms: [{ stat: "ad", ratio: B.q2 }] }) * markBonus(ctx.caster.heroId), "physical");
      },
    },
    E: {
      id: "sylvaren.e",
      slot: "E",
      name: "Leafstep",
      speed: "quick",
      // Quick only as an answer to an enemy attack or single-target skill aimed at him, onto another living ally he picks.
      cost: (world, caster, targets) => {
        const ally = targets[0];
        if (!ally || ally === caster || !targetedNow(world, caster) || !topLinkIsSingleTarget(world)) return null;
        return B.e0;
      },
      target: { kind: "oneAlly" },
      resolve: (ctx) => {
        const ally = ctx.targets[0];
        if (!ally || ally === ctx.caster) return ctx.log("Leafstep hụt: không có đồng minh khác để nhận đòn");
        ctx.answer({ damageScale: B.e1, reflect: 0, redirect: true, redirectTo: ally.uid });
        ctx.log(`Leafstep: ${ctx.caster.heroId} lách đi, ${ally.heroId} nhận đòn còn ${Math.round(B.e1 * 100)}%`);
      },
    },
    R: {
      id: "sylvaren.r",
      slot: "R",
      name: "Verdant Volley",
      speed: "normal",
      cost: B.r0,
      target: { kind: "oppositeAndAdjacent" },
      resolve: (ctx) => {
        // The three slots in front of him, empty ones too. A hero standing there that is not among the targets dodged the volley
        // (a partial dodge answer): its slot gets no mark.
        const amount = ctx.power({ base: B.r1, terms: [{ stat: "ad", ratio: B.r2 }] }) * markBonus(ctx.caster.heroId);
        const foes = ctx.world.state.units.filter((u) => !u.token && u.side !== ctx.caster.side && u.respawnRound === null);
        for (const lane of volleyLanes(ctx.caster.lane)) {
          const there = foes.find((u) => u.lane === lane);
          if (there && !ctx.targets.includes(there)) continue;
          ctx.markSlot(lane, amount, "physical");
        }
      },
    },
  },
};

