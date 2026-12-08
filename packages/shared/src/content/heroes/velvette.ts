import { aliveOf } from "../../engine/cast.ts";
import { isAlive } from "../../engine/combat.ts";
import { forceAttackOwnAlly } from "../../engine/game.ts";
import type { HeroDef } from "../../engine/host.ts";
import { isSingleTargetLink, ownAllyTargets, randomOwnAlly } from "../../engine/retarget.ts";
import { random, rollCount } from "../../engine/rng.ts";
import { otherSide } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";
import { aimedAtSide } from "../targeting.ts";

const B = BALANCE.velvette;

/** Velvette, the Tavern Queen: a support whose victims supply the damage by turning on their own team. */
export const velvette: HeroDef = {
  id: "velvette", name: "Velvette", role: "support", damageType: "magic", stats: { ...B.stats },
  passive: {
    // Lật Kèo: while she is alive, each enemy basic attack has p1 chance to hit a random ally of its own attacker instead.
    retargetOpponentLink: (world, _carrier, caster, link) => {
      if (!link.attack || !ownAllyTargets(world, caster, true).length) return undefined;
      return random(world.state) < B.p1 ? randomOwnAlly(world, caster, true) : undefined;
    },
  },
  skills: {
    Q: {
      id: "velvette.q", slot: "Q", name: "Đổi Vận", speed: "normal", cost: B.q0,
      target: { kind: "self" },
      resolve: (ctx) => {
        const side = otherSide(ctx.caster.side);
        const player = ctx.world.state.players[side];
        const count = rollCount(ctx.world.state, ctx.power({ base: B.q1, terms: [{ stat: "ap", ratio: B.q2 }] }));
        // Snapshot the hand: on-hit draws cannot add cards to this cast's budget.
        const cards = player.hand.filter((card) => card.kind === "attack").slice(0, count);
        for (const card of cards) {
          if (ctx.world.state.winner) break;
          player.hand = player.hand.filter((held) => held !== card);
          player.grave.push(card);
          const attackers = aliveOf(ctx.world, side);
          const attacker = attackers[Math.floor(random(ctx.world.state) * attackers.length)];
          if (attacker) forceAttackOwnAlly(ctx.world, attacker);
        }
      },
    },
    E: {
      id: "velvette.e", slot: "E", name: "Đổi Hướng", speed: "quick",
      target: { kind: "oneAlly" },
      cost: (world, caster, targets) => {
        const link = world.state.chain.at(-1);
        const enemy = link && world.state.units.find((u) => u.uid === link.casterUid);
        const ally = targets[0];
        return link && isSingleTargetLink(world, link) && enemy && isAlive(enemy)
          && ally && aimedAtSide(world, caster.side).includes(ally)
          && ownAllyTargets(world, enemy, !!link.attack).length > 0 ? B.e0 : null;
      },
      resolve: (ctx) => {
        const link = ctx.answered;
        if (!link || link.side === ctx.caster.side || !isSingleTargetLink(ctx.world, link) || !ctx.targets.length) return;
        ctx.answer({ damageScale: 1, reflect: 0, redirectToOwnAlly: true });
      },
    },
    R: {
      id: "velvette.r", slot: "R", name: "Chầu Cuối", speed: "normal", cost: B.r0,
      target: { kind: "allEnemies" },
      resolve: (ctx) => {
        // Snapshot participants; each living hero rolls its own X,Y attack count, without marks or a cap.
        const victims = ctx.targets.filter((u) => !u.token && u.side !== ctx.caster.side);
        const count = ctx.power({ base: B.r1, terms: [{ stat: "ap", ratio: B.r2 }] });
        for (const unit of victims) {
          if (!isAlive(unit) || ctx.world.state.winner) continue;
          const attacks = rollCount(ctx.world.state, count);
          for (let i = 0; i < attacks; i++) if (!forceAttackOwnAlly(ctx.world, unit)) break;
        }
      },
    },
  },
};
