import { hasStatus, healUnit, log, removeStatus } from "../../engine/combat.ts";
import type { HeroDef, Hit, StatusDef, World } from "../../engine/host.ts";
import type { Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";
import { targetedNow } from "../targeting.ts";

const B = BALANCE.sangrath;
/** Status on whoever cast Demon Rebirth: the demon form (more AD, one escape from death). */
export const DEMON = "sangrath.demon";
/** Stack on the demon: the AD the form adds, fixed when R was cast. */
export const DEMON_AD = "sangrath.demonAd";

/** Share of max HP the unit is missing (0 to 1). */
const missingFrac = (unit: Unit): number => (unit.base.maxHp > 0 ? Math.max(0, unit.base.maxHp - unit.hp) / unit.base.maxHp : 0);

/** Lifesteal share: p3 at full HP up to p4 at no HP, linear in missing HP. Read on whoever heals (a stolen Q drains on the thief). */
export const lifestealFrac = (unit: Unit): number => B.p3 + (B.p4 - B.p3) * missingFrac(unit);

/**
 * Pays `frac` of the unit's current HP as part of an effect (not damage: no shield, no damage event). Never below 1 HP.
 * Returns the HP paid.
 */
export const payHp = (unit: Unit, frac: number): number => {
  const paid = Math.max(0, Math.min(unit.hp - 1, Math.round(unit.hp * frac)));
  unit.hp -= paid;
  return paid;
};

/** AD Blood Price adds: p1 × base AD × missing HP share. Only Sangrath's own passive (borrow rule 4). */
const passiveAd = (unit: Unit): number => (unit.heroId === "sangrath" ? B.p1 * unit.base.ad * missingFrac(unit) : 0);

/** AD the demon form adds while it lasts. */
const demonAd = (unit: Unit): number => (hasStatus(unit, DEMON) ? (unit.stacks[DEMON_AD] ?? 0) : 0);

/** All AD on top of the base the engine reads: Blood Price and the demon form. */
export const bonusAd = (unit: Unit): number => passiveAd(unit) + demonAd(unit);

/** Whether a hit is the unit's own basic attack on an enemy (basic attacks carry no skill id). */
const ownBasicHit = (unit: Unit, hit: Hit): boolean => hit.source === unit && hit.skillId === null && hit.target.side !== unit.side;

/** Scales a basic hit by effective AD over base AD: the engine's basic attack reads base AD only. */
const scaleBasic = (unit: Unit, hit: Hit): void => {
  if (unit.base.ad > 0) hit.amount *= (unit.base.ad + bonusAd(unit)) / unit.base.ad;
};

/** The enemy that the link this Quick answers comes from (the one targeting the caster), alive. */
const answeredEnemy = (world: World, caster: Unit, casterUid: string | undefined): Unit | null => {
  const unit = world.state.units.find((u) => u.uid === casterUid);
  return unit && unit.side !== caster.side && unit.respawnRound === null ? unit : null;
};

/**
 * Demon form: the carrier's basic attacks read the extra AD, and the first death while it lasts is escaped with r4 of max HP
 * (no life lost, no kill). Carried by whoever cast R, so Mirri's Copycat makes Mirri the demon.
 */
export const demonForm: StatusDef = {
  id: DEMON,
  name: "Dạng Quỷ",
  harmful: false,
  beforeHitDealt: (_world, carrier, hit) => {
    if (ownBasicHit(carrier, hit)) scaleBasic(carrier, hit);
  },
  // However the form ends (expiry, the saved death, a cleanse), its extra AD goes with it.
  onRemove: (_world, carrier) => {
    delete carrier.stacks[DEMON_AD];
  },
  preventDeath: (world, carrier) => {
    carrier.hp = Math.max(1, Math.round(carrier.base.maxHp * B.r4));
    removeStatus(world, carrier, DEMON);
    log(world, `${carrier.heroId} hồi sinh từ dạng quỷ với ${carrier.hp} Máu`);
    return true;
  },
};

/**
 * Sangrath, the Blood Blade (docs/heroes/sangrath.md). Pays HP instead of mana: every skill and basic attack costs a share of
 * his current HP; the lower his HP the higher his AD and the more he drains. R becomes a demon that escapes one death.
 */
export const sangrath: HeroDef = {
  id: "sangrath",
  name: "Sangrath",
  role: "fighter",
  damageType: "physical",
  stats: { ...B.stats },
  passive: {
    // A basic attack pays p2 of current HP first, then hits with the AD that HP loss gives (the demon form scales it instead).
    beforeHitDealt: (_world, carrier, hit) => {
      if (!ownBasicHit(carrier, hit)) return;
      payHp(carrier, B.p2);
      if (!hasStatus(carrier, DEMON)) scaleBasic(carrier, hit);
    },
    onEvent: (world, carrier, event) => {
      if (event.type !== "damageDealt" || event.source !== carrier || event.skillId !== null) return;
      if (event.target.side === carrier.side || event.amount <= 0) return;
      healUnit(world, carrier, carrier, event.amount * lifestealFrac(carrier));
    },
  },
  skills: {
    Q: {
      id: "sangrath.q",
      slot: "Q",
      name: "Crimson Cleave",
      speed: "normal",
      cost: (_world, caster, targets) => (caster.hp > 1 && targets.length > 0 ? B.q0 : null),
      target: { kind: "opposite" },
      resolve: (ctx) => {
        const target = ctx.targets[0];
        if (!target) return;
        const paid = payHp(ctx.caster, B.q1);
        const amount = ctx.power({ base: B.q2, terms: [{ stat: "ad", ratio: B.q3 }] }) + B.q3 * bonusAd(ctx.caster) + B.q4 * paid;
        const lost = ctx.deal(target, amount, "physical");
        if (lost > 0) ctx.heal(ctx.caster, lost * lifestealFrac(ctx.caster));
      },
    },
    E: {
      id: "sangrath.e",
      slot: "E",
      name: "Blood Guard",
      speed: "quick",
      cost: (world, caster) => (caster.hp > 1 && targetedNow(world, caster) ? B.e0 : null),
      target: { kind: "self" },
      resolve: (ctx) => {
        // Strikes the one targeting the caster (AUDIT A6), or the enemy opposite when that one is gone.
        const enemy = answeredEnemy(ctx.world, ctx.caster, ctx.answered?.casterUid) ?? ctx.opposite(ctx.caster);
        if (!enemy) return;
        const paid = payHp(ctx.caster, B.e1);
        const amount = ctx.power({ base: B.e2, terms: [{ stat: "ad", ratio: B.e3 }] }) + B.e3 * bonusAd(ctx.caster) + B.e4 * paid;
        const lost = ctx.deal(enemy, amount, "physical");
        if (lost > 0) ctx.shield(ctx.caster, lost * B.e5);
      },
    },
    R: {
      id: "sangrath.r",
      slot: "R",
      name: "Demon Rebirth",
      speed: "normal",
      cost: (_world, caster) => (caster.hp > 1 && !hasStatus(caster, DEMON) ? B.r0 : null),
      target: { kind: "self" },
      resolve: (ctx) => {
        payHp(ctx.caster, B.r1);
        // r3 of the AD right after paying (a borrowed cast reads adaptive power through ctx.power).
        const extra = ctx.power({ base: 0, terms: [{ stat: "ad", ratio: B.r3 }] }) + B.r3 * passiveAd(ctx.caster);
        ctx.caster.stacks[DEMON_AD] = extra;
        ctx.status(ctx.caster, DEMON, B.r2);
        ctx.log(`${ctx.caster.heroId} hoá quỷ: +${Math.round(extra)} Công`);
      },
    },
  },
};
