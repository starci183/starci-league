import { oppositeOf } from "../../engine/cast.ts";
import { healUnit } from "../../engine/combat.ts";
import type { HeroDef, World } from "../../engine/host.ts";
import { nextId, rollCount } from "../../engine/rng.ts";
import type { Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";

const B = BALANCE.mirri;

/** The R a unit carries, unless it is Copycat itself (copying a copy would never end: not an exclusion list). */
const copyableR = (world: World, source: Unit | null) => {
  const copied = source ? world.host.heroes.get(source.heroId)?.skills.R : undefined;
  return copied && copied.id !== "mirri.r" ? copied : null;
};

/**
 * Wishing Glass: brings one of Mirri's own R cards (Copycat) to her side's hand. Taken from the deck when one is there (a lasting
 * card of hers, not a temporary one), else created, like the support privilege (engine/game.ts `supportCards`): the chance is
 * the rule, so an R already drawn or spent never makes the roll a blank.
 */
const fetchCopycat = (world: World, mirri: Unit): void => {
  const player = world.state.players[mirri.side];
  const index = player.deck.findIndex((c) => c.kind === "skill" && c.skillId === "mirri.r" && c.heroId === mirri.heroId && !c.temp);
  const [card] = index >= 0 ? player.deck.splice(index, 1) : [{ cid: nextId(world.state, "c"), kind: "skill" as const, skillId: "mirri.r", heroId: mirri.heroId }];
  if (card) player.hand.push(card);
  world.state.log.push(`Gương Ước: Mirri nhận 1 lá Bắt Chước (${index >= 0 ? "rút từ bộ" : "tạo mới"})`);
};

/**
 * Mirri, the Looking-Glass Witch (docs/heroes/mirri.md). A mage who spams cheap, light Q and E to fish for her R (Wishing
 * Glass), then copies the enemy's R with Copycat and casts it at once with the borrow rules of docs/ENGINE.md.
 */
export const mirri: HeroDef = {
  id: "mirri",
  name: "Mirri",
  role: "mage",
  damageType: "magic",
  stats: { ...B.stats },
  passive: {
    onEvent: (world, carrier, event) => {
      // Wishing Glass (owner, 2026-12-02): each time Mirri herself finishes casting her own Q or E, with chance p1 (X,Y count)
      // one of her R cards comes to her side's hand. A borrowed cast (another hero casting her card, or a copy) never rolls.
      if (event.type !== "skillResolved" || event.caster !== carrier || event.origin !== "own") return;
      if (event.skillId !== "mirri.q" && event.skillId !== "mirri.e") return;
      for (let i = rollCount(world.state, B.p1); i > 0; i--) fetchCopycat(world, carrier);
    },
  },
  skills: {
    Q: {
      id: "mirri.q",
      slot: "Q",
      name: "Chưởng Bùa",
      speed: "normal",
      cost: B.q0,
      target: { kind: "oneEnemy" },
      resolve: (ctx) => {
        for (const target of ctx.targets) ctx.deal(target, ctx.power({ base: B.q1, terms: [{ stat: "ap", ratio: B.q2 }] }), "magic");
      },
    },
    E: {
      id: "mirri.e",
      slot: "E",
      name: "Tiệc Gương",
      speed: "normal",
      cost: B.e0,
      target: { kind: "opposite" },
      resolve: (ctx) => {
        for (const target of ctx.targets) {
          const amount = ctx.power({ base: B.e1, terms: [{ stat: "ap", ratio: B.e2 }] });
          // The hit already includes the card's power: do not scale its healing share a second time on a mage temp card.
          healUnit(ctx.world, ctx.caster, ctx.caster, ctx.deal(target, amount, "magic") * B.e4);
        }
      },
    },
    R: {
      id: "mirri.r",
      slot: "R",
      name: "Bắt Chước",
      speed: "quick",
      target: { kind: "opposite" },
      // Owner, 2026-11-29: the copied R's mana cost + r0. Unplayable with nothing to copy.
      cost: (world, caster) => {
        const copied = copyableR(world, oppositeOf(world, caster));
        if (!copied) return null;
        const base = typeof copied.cost === "number" ? copied.cost : copied.cost(world, caster, []);
        return base === null ? null : base + (copied.spend?.min ?? 0) + B.r0;
      },
      resolve: (ctx) => {
        // Redirects may change the link's targets, but never which enemy ultimate Copycat can borrow: the hero locked in front at
        // cast, even if it moved since (Khoá theo tướng, owner 2026-12-05).
        const source = ctx.targets.length > 0 ? ctx.front : null;
        if (!source) return ctx.log("Bắt Chước hụt: không có tướng để copy");
        const copied = copyableR(ctx.world, source);
        if (!copied) return ctx.log("Bắt Chước hụt: không copy được Bắt Chước");
        ctx.log(`Mirri copy ${copied.name} của ${source.heroId}`);
        ctx.castCopied(copied.id, ctx.innerTargets);
      },
    },
  },
};
