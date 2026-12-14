import type { HeroDef, World } from "../../engine/host.ts";
import { isAlive } from "../../engine/combat.ts";
import { inFront } from "../../engine/cast.ts";
import { RULES } from "../../engine/rules.ts";
import type { Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";
import { targetedNow } from "../targeting.ts";

const B = BALANCE.valbrand;
const ID = "valbrand";
/** Whether the previous own turn earned the next basic attack's flat bonus (0 or 1, never accumulated). */
export const ATTACK_READY = "valbrand.attackReady";
export const EMPTY_HP = "valbrand.emptyHp";
export const EMPTY_AD = "valbrand.emptyAd";
const SKILL_TURN = "valbrand.skillTurn";
/** Stack on Valbrand: the turn (both sides' `turnsTaken` summed) his cast counters below belong to. */
export const CAST_TURN = "valbrand.castTurn";
/** Stacks on Valbrand: his Q, E and R casts in the turn `CAST_TURN`. */
export const CASTS = { Q: "valbrand.castsQ", E: "valbrand.castsE", R: "valbrand.castsR" } as const;
const LIMITS = { Q: B.q4, E: B.e6, R: B.r4 } as const;
type Slot = keyof typeof CASTS;

/** A number that changes every turn of either side. */
const turnKey = (world: World): number => world.state.players.A.turnsTaken + world.state.players.B.turnsTaken;

/** Casts of a slot Valbrand made this turn. Only Valbrand is limited: a borrowed cast by another hero is not counted. */
const castsThisTurn = (world: World, unit: Unit, slot: Slot): number =>
  unit.stacks[CAST_TURN] === turnKey(world) ? (unit.stacks[CASTS[slot]] ?? 0) : 0;

const limitReached = (world: World, unit: Unit, slot: Slot): boolean =>
  unit.heroId === ID && castsThisTurn(world, unit, slot) >= LIMITS[slot];

/** Counts a resolved cast (a fizzled link is not counted). */
const countCast = (world: World, unit: Unit, slot: Slot): void => {
  if (unit.heroId !== ID) return;
  const key = turnKey(world);
  if (unit.stacks[CAST_TURN] !== key) {
    unit.stacks[CAST_TURN] = key;
    for (const s of Object.values(CASTS)) unit.stacks[s] = 0;
  }
  unit.stacks[CASTS[slot]] = (unit.stacks[CASTS[slot]] ?? 0) + 1;
};

/** Only the passive grants these stats; a borrowed Verdict reads the borrower's own granted bonuses, normally zero. */
const syncEmptySlots = (unit: Unit, grantHp = true): void => {
  const empty = Math.max(0, RULES.itemSlots - (unit.items?.length ?? 0));
  const hp = empty * B.p1;
  const ad = empty * B.p2;
  const hpDelta = hp - (unit.stacks[EMPTY_HP] ?? 0);
  unit.base.maxHp += hpDelta;
  unit.base.ad += ad - (unit.stacks[EMPTY_AD] ?? 0);
  unit.hp = Math.min(unit.base.maxHp, unit.hp + (grantHp ? Math.max(0, hpDelta) : 0));
  unit.stacks[EMPTY_HP] = hp;
  unit.stacks[EMPTY_AD] = ad;
};

/** Empty slots grant HP/AD; a skill-free own turn empowers the next basic attack. Every attack and skill hits opposite only. */
export const valbrand: HeroDef = {
  id: ID,
  name: "Valbrand",
  role: "fighter",
  damageType: "physical",
  stats: B.stats,
  passive: {
    onEvent: (world, unit, event) => {
      if ((event.type === "summoned" || event.type === "itemEquipped") && event.unit === unit) syncEmptySlots(unit);
      if (event.type === "itemUnequipped" && event.unit === unit) syncEmptySlots(unit, false);
      // Resolved borrowed skills count too. chainResolved also sees played cards that were negated, dodged or fizzled.
      if (event.type === "skillResolved" && event.caster === unit) unit.stacks[SKILL_TURN] = turnKey(world);
      if (event.type === "chainResolved" && event.links.some((link) =>
        link.casterUid === unit.uid && !link.attack && !link.spell && !link.trigger,
      )) unit.stacks[SKILL_TURN] = turnKey(world);
      if (event.type === "turnEnd" && event.side === unit.side) {
        unit.stacks[ATTACK_READY] = unit.stacks[SKILL_TURN] !== turnKey(world) ? 1 : 0;
      }
      // One attack may contain several hits; consume only after the whole attack resolves, including a miss.
      if (event.type === "basicAttack" && event.attacker === unit) unit.stacks[ATTACK_READY] = 0;
    },
    onDeath: (_world, unit) => { unit.stacks[ATTACK_READY] = 0; },
    beforeHitDealt: (world, unit, hit) => {
      if (hit.source !== unit || hit.skillId !== null) return;
      // The shared attack picker also permits tokens, item reach and taunts. None can make this fighter hit off-lane. The hero
      // that stood in front when the attack was declared stays "in front" after it moves (Khoá theo tướng, owner 2026-12-05).
      if (!inFront(world, unit, hit.target)) {
        hit.cancelled = true;
        return;
      }
      if (unit.stacks[ATTACK_READY] === 1) hit.amount *= 1 + B.p3;
    },
  },
  skills: {
    Q: {
      id: "valbrand.q",
      slot: "Q",
      name: "Đòn Câm Lặng",
      speed: "normal",
      cost: (world, caster) => (limitReached(world, caster, "Q") ? null : B.q0),
      target: { kind: "opposite" },
      resolve: (ctx) => {
        countCast(ctx.world, ctx.caster, "Q");
        for (const target of ctx.targets) {
          if (!ctx.inFront(target)) continue; // the hero locked in front at cast, even if it moved; a redirect off-lane misses
          ctx.deal(target, ctx.power({ base: B.q1, terms: [{ stat: "ad", ratio: B.q2 }] }), "physical");
          ctx.status(target, "silence", B.q3);
        }
      },
    },
    E: {
      id: "valbrand.e",
      slot: "E",
      name: "Lốc Thép",
      speed: "quick",
      cost: (world, caster) =>
        limitReached(world, caster, "E") ? null :
          (world.state.chain.length === 0 && world.state.turn === caster.side) || targetedNow(world, caster) ? B.e0 : null,
      target: { kind: "opposite" },
      resolve: (ctx) => {
        countCast(ctx.world, ctx.caster, "E");
        let lost = 0;
        for (const target of ctx.targets) {
          if (!ctx.inFront(target)) continue; // the hero locked in front at cast, even if it moved; a redirect off-lane misses
          const full = ctx.power({ base: B.e1, terms: [{ stat: "ad", ratio: B.e2 }] });
          lost += ctx.deal(target, full, "physical");
        }
        if (lost > 0 && isAlive(ctx.caster)) ctx.heal(ctx.caster, lost * B.e3);
      },
    },
    R: {
      id: "valbrand.r",
      slot: "R",
      name: "Phán Quyết Tiên Phong",
      speed: "normal",
      cost: (world, caster) => (limitReached(world, caster, "R") ? null : B.r0),
      target: { kind: "opposite" },
      resolve: (ctx) => {
        countCast(ctx.world, ctx.caster, "R");
        for (const target of ctx.targets) {
          if (!ctx.inFront(target)) continue; // the hero locked in front at cast, even if it moved; a redirect off-lane misses
          const bonusHp = ctx.caster.stacks[EMPTY_HP] ?? 0;
          const bonusAd = ctx.caster.stacks[EMPTY_AD] ?? 0;
          ctx.deal(target, B.r1 + B.r2 * bonusHp + B.r3 * bonusAd, "true");
        }
      },
    },
  },
};
