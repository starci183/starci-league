import { pickTargets } from "../../engine/cast.ts";
import { isAlive, statusFlag } from "../../engine/combat.ts";
import { playSkill, RuleError } from "../../engine/game.ts";
import type { HeroAction, HeroDef, World } from "../../engine/host.ts";
import { nextId } from "../../engine/rng.ts";
import { otherSide, type Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";

const B = BALANCE.aurelle;

/**
 * Stack on Aurelle: the Ability Power (Phép) Lumen Study has given her so far. Public as a mark; the AP itself already sits in
 * `unit.base.ap`, this count only shows it. No cap, never lost.
 */
export const LUMEN = "aurelle.lumen";
/** Stack on Aurelle: mana her side spent that has not made a whole study step (p1 mana) yet. */
const STUDY = "aurelle.study";
/** Stack on Aurelle: the turn number (`turnsTaken`) of her side's turn she last cast Sunbeam from the button, for 1 per turn. */
const SUNBEAM_TURN = "aurelle.sunbeamTurn";

/** Skill id of Sunbeam: the R module below, cast through the `sunbeam` hero action, never from a deck card. */
const SUNBEAM = "aurelle.r";

/**
 * Lumen Study: `amount` mana her side just paid from the shared pool. Every whole p1 mana (leftover kept for next time) is one
 * step, and every step adds p2 AP to her base stats for good.
 */
export const study = (unit: Unit, amount: number): number => {
  const total = (unit.stacks[STUDY] ?? 0) + amount;
  const steps = Math.floor(total / B.p1);
  unit.stacks[STUDY] = total - steps * B.p1;
  if (steps <= 0) return 0;
  const ap = steps * B.p2;
  unit.base.ap += ap;
  unit.stacks[LUMEN] = (unit.stacks[LUMEN] ?? 0) + ap;
  return ap;
};

/** The enemies Sunbeam may pick now (the same rules as any one-enemy skill: Stealth hides, Taunt forces). */
export const sunbeamTargets = (world: World, unit: Unit): Unit[] =>
  world.state.units.filter((u) => u.side === otherSide(unit.side) && pickTargets(world, unit, { kind: "oneEnemy" }, [u]).length === 1);

/** Why Sunbeam cannot be cast from the button now, or null when it can (the engine still checks the rest in `playSkill`). */
const sunbeamBlock = (world: World, unit: Unit): string | null => {
  const { state } = world;
  const player = state.players[unit.side];
  if (unit.heroId !== "aurelle") return "Chỉ Aurelle có nút Sunbeam";
  if (state.phase !== "main" || state.turn !== unit.side || state.chain.length > 0) return "Sunbeam: chỉ dùng trong Main Phase của bạn";
  if (state.step !== "standby" && state.step !== "main") return "Sunbeam: chỉ dùng trong Main Phase của bạn";
  if (!isAlive(unit)) return "Tướng đang chờ hồi sinh";
  if (statusFlag(world, unit, "blocksActions") || statusFlag(world, unit, "blocksSkills")) return "Tướng đang bị khống chế";
  if (unit.stacks[SUNBEAM_TURN] === player.turnsTaken) return "Lượt này đã dùng Sunbeam";
  if (player.mana < B.r0) return `Thiếu mana (cần ${B.r0}, còn ${player.mana})`;
  return null;
};

/**
 * The Sunbeam button (owner, 2026-12-01: "R lux có thể dùng với 120 Mana với UX đặc biệt không cần thẻ", option "Nút riêng,
 * 1 lần/lượt"). Once per own turn, in her side's Main Phase, with at least r0 mana in the pool: pick 1 enemy. It plays a
 * temporary Sunbeam card through `playSkill`, so the chain (the opponent may answer), the mana payment, the `manaSpent` event
 * (Lumen Study learns from it too) and the logs all work as for any skill; the card is taken back if the engine refuses.
 */
const sunbeamAction: HeroAction = {
  id: "sunbeam",
  name: "Sunbeam",
  step: "main",
  // Every [enemy uid] Sunbeam may hit now; empty when the button is not usable this moment.
  options: (world, unit) => (sunbeamBlock(world, unit) ? [] : sunbeamTargets(world, unit).map((u) => [u.uid])),
  // args: [uid of the enemy hero to hit]
  run: (world, unit, [targetUid]) => {
    const block = sunbeamBlock(world, unit);
    if (block) throw new RuleError(block);
    if (!targetUid || !sunbeamTargets(world, unit).some((u) => u.uid === targetUid)) throw new RuleError("Sunbeam: chọn 1 tướng địch");
    const player = world.state.players[unit.side];
    const card = { cid: nextId(world.state, "c"), kind: "skill" as const, skillId: SUNBEAM, heroId: unit.heroId, temp: true, tempUntil: unit.side };
    player.hand.push(card);
    try {
      playSkill(world, unit.side, card.cid, unit.uid, [targetUid]);
    } catch (error) {
      player.hand = player.hand.filter((c) => c.cid !== card.cid);
      throw error;
    }
    unit.stacks[SUNBEAM_TURN] = player.turnsTaken;
  },
};

/**
 * Aurelle, the Light Scholar (docs/heroes/aurelle.md; owner's kit of 2026-12-01). A mage who studies the shared mana pool: every
 * mana her side spends gives her Ability Power for good. Q is a small Quick bolt she can fire at any time, E the main bolt,
 * and R Sunbeam needs no card: a button, once per turn, for a fixed 120 mana.
 */
export const aurelle: HeroDef = {
  id: "aurelle",
  name: "Aurelle",
  role: "mage",
  damageType: "magic",
  stats: { ...B.stats },
  // Her R is the cardless Sunbeam button: no R card in the deck, and none as a mage temporary card or an item's free card.
  deckCopies: { R: 0 },
  passive: {
    // Every mana her side pays (any ally, her too, Sunbeam included) is study; the enemy's spending never counts.
    // No onDeath: the owner said "vĩnh viễn", the AP she learnt stays when she falls.
    onEvent: (_world, carrier, event) => {
      if (event.type !== "manaSpent" || event.side !== carrier.side) return;
      study(carrier, event.amount);
    },
  },
  actions: [sunbeamAction],
  skills: {
    Q: {
      id: "aurelle.q",
      slot: "Q",
      name: "Light Bind",
      // Quick at any time: in the opponent's turn too, or as an answer to any link (not only when she is targeted).
      speed: "quick",
      cost: B.q0,
      target: { kind: "oneEnemy" },
      resolve: (ctx) => {
        for (const target of ctx.targets) ctx.deal(target, ctx.power({ base: B.q1, terms: [{ stat: "ap", ratio: B.q2 }] }), "magic");
      },
    },
    E: {
      id: "aurelle.e",
      slot: "E",
      name: "Lucent Orb",
      speed: "normal",
      cost: B.e0,
      target: { kind: "oneEnemy" },
      resolve: (ctx) => {
        for (const target of ctx.targets) ctx.deal(target, ctx.power({ base: B.e1, terms: [{ stat: "ap", ratio: B.e2 }] }), "magic");
      },
    },
    R: {
      id: SUNBEAM,
      slot: "R",
      name: "Sunbeam",
      speed: "normal",
      // A fixed r0 (owner: 120 mana); Aurelle casts it from the button, a copy (Mirri) pays it as any R.
      cost: B.r0,
      target: { kind: "oneEnemy" },
      resolve: (ctx) => {
        for (const target of ctx.targets) ctx.deal(target, ctx.power({ base: B.r2, terms: [{ stat: "ap", ratio: B.r3 }] }), "magic");
      },
    },
  },
};
