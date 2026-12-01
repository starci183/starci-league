import { removeStatus, swapLanes } from "../../engine/combat.ts";
import { drawCards } from "../../engine/game.ts";
import type { HeroDef, StatusDef, World } from "../../engine/host.ts";
import { nextId, rollCount } from "../../engine/rng.ts";
import type { CastContext } from "../../engine/skill.ts";
import type { Slot, Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";

const B = BALANCE.ravessa;

/** Status on the caster of a Quick Shadow Step: she takes e1 less damage until the end of the current turn (either side's). */
export const SHADOW_VEIL = "ravessa.shadowVeil";

/**
 * Whether this cast is a Quick play: it answers a link on the chain, or it resolves in the opponent's turn. A card played on an
 * empty chain in the caster's own turn is a normal play (the extra effect of "Quick = thêm hiệu ứng" does not apply).
 */
export const isQuickPlay = (ctx: CastContext): boolean => ctx.answered !== null || ctx.world.state.turn !== ctx.caster.side;

/**
 * Brings a lasting card of `unit`'s own skill `slot` to the hand: the first one in its side's deck when there is one (Brannoch's
 * and Kaszhra's R can put skill cards back into a deck), else a new one. Owner, 2026-12-02: the deck holds no skill cards any
 * more, so the old "a deck with none gives nothing" would have left her passive dead; it now creates the card, like the
 * support's summon cards and Mirri's Wishing Glass.
 */
const fetchFromDeck = (world: World, unit: Unit, slot: Slot): boolean => {
  const player = world.state.players[unit.side];
  const skillId = world.host.heroes.get(unit.heroId)?.skills[slot].id;
  if (!skillId) return false;
  const index = player.deck.findIndex((c) => c.kind === "skill" && c.skillId === skillId && c.heroId === unit.heroId && !c.temp);
  const [card] = index >= 0 ? player.deck.splice(index, 1) : [{ cid: nextId(world.state, "c"), kind: "skill" as const, skillId, heroId: unit.heroId }];
  if (card) player.hand.push(card);
  return true;
};

/** Shadow Veil: the carrier takes e1 less damage of any type; it leaves when the current turn ends (whoever's turn it is). */
export const shadowVeil: StatusDef = {
  id: SHADOW_VEIL,
  name: "Shadow Veil",
  harmful: false,
  beforeHitTaken: (_world, _carrier, hit) => {
    hit.amount *= 1 - B.e1;
  },
  onEvent: (world, carrier, event) => {
    if (event.type === "turnEnd") removeStatus(world, carrier, SHADOW_VEIL);
  },
};

/**
 * Ravessa, the Emerald Blade (docs/heroes/ravessa.md; owner's kit of 2026-11-30). Summoned, she brings her own Q and E (and maybe
 * her R) to the hand (from the deck if one is there, else created). Q and E are Quick: played normally they stab the enemy opposite / swap her with an ally, played
 * as a Quick answer (or in the opponent's turn) they add an extra effect. R Emerald Lotus is a Quick finisher that only fits as
 * chain link 3 or later, slashing the enemy opposite her and those in the two lanes next to it.
 */
export const ravessa: HeroDef = {
  id: "ravessa",
  name: "Ravessa",
  role: "assassin",
  damageType: "physical",
  stats: { ...B.stats },
  passive: {
    onEvent: (world, carrier, event) => {
      // Khi tướng này được gọi ra sân: 1 lá Q và 1 lá E của nàng từ Bộ bài lên tay, rồi với xác suất p1 thêm 1 lá R.
      if (event.type !== "summoned" || event.unit !== carrier) return;
      const fetched: Slot[] = (["Q", "E"] as const).filter((slot) => fetchFromDeck(world, carrier, slot));
      if (rollCount(world.state, B.p1) > 0 && fetchFromDeck(world, carrier, "R")) fetched.push("R");
      if (fetched.length > 0) world.state.log.push(`Fallen Blades: Ravessa lấy ${fetched.join(", ")} lên tay`);
    },
  },
  skills: {
    Q: {
      id: "ravessa.q",
      slot: "Q",
      name: "Blade Toss",
      speed: "quick",
      // Needs an enemy opposite the caster to stab.
      cost: (_world, _caster, targets) => (targets.length > 0 ? B.q0 : null),
      target: { kind: "opposite" },
      resolve: (ctx) => {
        for (const target of ctx.targets) ctx.deal(target, ctx.power({ base: B.q1, terms: [{ stat: "ad", ratio: B.q2 }] }), "physical");
        // Quick = extra effect: the caster's side draws q3 cards (X,Y).
        if (isQuickPlay(ctx)) drawCards(ctx.world, ctx.caster.side, rollCount(ctx.world.state, B.q3));
      },
    },
    E: {
      id: "ravessa.e",
      slot: "E",
      name: "Shadow Step",
      speed: "quick",
      // Needs another living ally to swap with; Quick, so it may answer any link while her side holds priority.
      cost: (_world, caster, targets) => {
        const ally = targets[0];
        return !ally || ally === caster ? null : B.e0;
      },
      target: { kind: "oneAlly" },
      resolve: (ctx) => {
        const ally = ctx.targets[0];
        if (!ally || ally === ctx.caster) return ctx.log("Shadow Step hụt: không có đồng minh để đổi chỗ");
        swapLanes(ctx.world, ctx.caster, ally);
        // Quick = extra effect: she takes e1 less damage until the end of this turn.
        if (isQuickPlay(ctx)) ctx.status(ctx.caster, SHADOW_VEIL, 1);
      },
    },
    R: {
      id: "ravessa.r",
      slot: "R",
      name: "Emerald Lotus",
      speed: "quick",
      // Chain link r3 + 1 or later: the chain must already hold r3 links when it is added (a Mirri copy obeys it too, since
      // Copycat reads this cost when it is played).
      cost: (world) => (world.state.chain.length >= B.r3 ? B.r0 : null),
      target: { kind: "oppositeAndAdjacent" },
      resolve: (ctx) => {
        // Targets are re-read around her lane at resolution: whoever stands opposite or next to it now.
        for (const target of ctx.targets) ctx.deal(target, ctx.power({ base: B.r1, terms: [{ stat: "ad", ratio: B.r2 }] }), "physical");
      },
    },
  },
};
