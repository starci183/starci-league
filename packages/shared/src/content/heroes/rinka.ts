import { applyStatus, hasStatus, healUnit, isAlive, pullToLane, removeStatus, statusFlag, swapLanes } from "../../engine/combat.ts";
import type { HeroDef, StatusDef, World } from "../../engine/host.ts";
import { RULES } from "../../engine/rules.ts";
import type { CastContext } from "../../engine/skill.ts";
import type { Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";

const B = BALANCE.rinka;
/** Status id of Hồ Ly Lướt: the one charge Rinka holds after a lane change (a flag, never a counter). */
export const FOX_DASH = "rinka.foxDash";
/** Icon key of the charge on her card: her passive (the UI team draws the art). */
export const FOX_DASH_ICON = "rinka.p";
/** Status id of Say Mê. */
export const CHARM = "charm";
/** Charm does not expire: a turn count that never runs out and still survives JSON (Infinity would not). */
const FOREVER = Number.MAX_SAFE_INTEGER;

/**
 * Hồ Ly Lướt (docs/heroes/rinka.md): a buff with no count and no expiry. It lands when Rinka changes lane and leaves when her
 * next Q, E or R spends it; like every status it leaves when she dies. Not harmful, so a cleanse does not take it.
 */
export const foxDash: StatusDef = { id: FOX_DASH, name: "Hồ Ly Lướt", harmful: false, permanent: true };

/** Whether the charge helps this caster: only Rinka's own casts; a borrowed cast (Mirri, Clasp, Cinderclaw) never reads it. */
const charged = (caster: Unit): boolean => caster.heroId === "rinka" && hasStatus(caster, FOX_DASH);

/** Spends the charge, if this caster holds one, and returns the damage multiplier of the cast (1 + p1, or 1). */
const spendCharge = (ctx: CastContext): number => {
  if (!charged(ctx.caster)) return 1;
  removeStatus(ctx.world, ctx.caster, FOX_DASH);
  return 1 + B.p1;
};

/** Whether `source` holds a Charm on `prey`. */
const charmedBy = (prey: Unit, source: Unit): boolean => prey.statuses.some((s) => s.id === CHARM && s.sourceUid === source.uid);

/**
 * Say Mê (docs/heroes/rinka.md). It sits on the prey and names its charmer (`sourceUid`); every part of it works for whoever
 * applied it (Rinka, Mirri copying Enthrall, a thief of the R card). The prey deals r3 less to its charmer, the charmer heals
 * r4 of what it deals to the prey. It never expires; it ends when the prey or the charmer dies, or when it is cleansed.
 */
export const charm: StatusDef = {
  id: CHARM,
  name: "Say Mê",
  crowdControl: true,
  harmful: true,
  // Two charmers (Rinka and Mirri) keep two separate Charms on one prey; the hooks run once per prey and read the entries.
  perSource: true,
  beforeHitDealt: (_world, carrier, hit) => {
    if (charmedBy(carrier, hit.target)) hit.amount *= 1 - B.r3;
  },
  onEvent: (world, carrier, event) => {
    if (event.type === "damageDealt" && event.target === carrier && event.source && event.amount > 0) {
      if (charmedBy(carrier, event.source)) healUnit(world, event.source, event.source, event.amount * B.r4);
    }
    // The charmer is down: its Charm ends.
    if (event.type === "unitDied" && event.unit !== carrier) removeStatus(world, carrier, CHARM, event.unit.uid);
  },
};

/**
 * After `source` has charmed `prey`: a charmer holds one prey (its Charm on any other unit ends), and the prey is pulled into
 * the lane opposite its charmer (a living occupant swaps with it, a lane held by a dead unit cannot be entered).
 */
const holdPrey = (world: World, source: Unit, prey: Unit): void => {
  for (const unit of world.state.units) if (unit !== prey) removeStatus(world, unit, CHARM, source.uid);
  pullToLane(world, prey, source.lane);
};

/**
 * Rinka, the Spirit Fox (docs/heroes/rinka.md). Every lane change gives her one Hồ Ly Lướt charge (a second move while she
 * holds it does nothing); her next Q, E or R spends it for +p1 damage. R charms one enemy and pulls it in front of her; E swaps
 * her with an ally to pick a new opponent or hand the prey to a fighter.
 */
export const rinka: HeroDef = {
  id: "rinka",
  name: "Rinka",
  role: "mage",
  damageType: "magic",
  stats: { ...B.stats, attackSpeed: RULES.baseAttackSpeed },
  passive: {
    // Hồ Ly Lướt: any lane change (her E, Hoán Vị, an ally's swap, an enemy's pull) gives one charge; holding one, a move adds
    // nothing. Death clears it (statuses leave a dying unit).
    onEvent: (world, carrier, event) => {
      if (event.type === "unitMoved" && event.unit === carrier && !hasStatus(carrier, FOX_DASH)) {
        applyStatus(world, carrier, FOX_DASH, 1, carrier.uid, FOX_DASH_ICON);
      }
    },
  },
  skills: {
    Q: {
      id: "rinka.q",
      slot: "Q",
      name: "Gió Quạt",
      speed: "normal",
      cost: B.q0,
      target: { kind: "oneEnemy" },
      resolve: (ctx) => {
        // The charge boosts both parts of the gust.
        const boost = spendCharge(ctx);
        for (const target of ctx.targets) {
          ctx.deal(target, ctx.power({ base: B.q1, terms: [{ stat: "ap", ratio: B.q2 }] }) * boost, "magic");
          // Then a share of the HP the target is missing (after the gust) as true damage.
          if (isAlive(target)) ctx.deal(target, ctx.power({ base: 0, terms: [{ stat: "targetMissingHp", ratio: B.q3 }] }, target) * boost, "true");
        }
      },
    },
    E: {
      id: "rinka.e",
      slot: "E",
      name: "Hoán Hồn",
      speed: "normal",
      // Needs another living ally to swap with.
      cost: (_world, caster, targets) => (targets.some((t) => t !== caster) ? B.e0 : null),
      target: { kind: "oneAlly" },
      resolve: (ctx) => {
        const ally = ctx.targets.find((t) => t !== ctx.caster);
        if (!ally) return ctx.log("Hoán Hồn hụt: không có đồng minh để đổi chỗ");
        // Only a charge she held BEFORE the swap boosts the swap's damage; the charge this swap creates waits for her next skill
        // (the less snowbally choice: E alone never feeds itself). Holding one, the swap spends it and the move gives a fresh
        // one at once, so the status simply stays. A refused swap spends nothing.
        const boost = charged(ctx.caster) ? 1 + B.p1 : 1;
        const amount = ctx.power({ base: B.e1, terms: [{ stat: "ap", ratio: B.e2 }] }) * boost;
        if (!swapLanes(ctx.world, ctx.caster, ally)) return;
        const foe = ctx.opposite(ctx.caster);
        if (foe && !statusFlag(ctx.world, foe, "untargetable")) ctx.deal(foe, amount, "magic");
      },
    },
    R: {
      id: "rinka.r",
      slot: "R",
      name: "Mê Hoặc",
      speed: "normal",
      cost: B.r0,
      target: { kind: "oneEnemy" },
      resolve: (ctx) => {
        const boost = spendCharge(ctx);
        for (const target of ctx.targets) {
          ctx.deal(target, ctx.power({ base: B.r1, terms: [{ stat: "ap", ratio: B.r2 }] }) * boost, "magic");
          // A recycled cast (Cinderclaw's Shell) keeps the damage but not the crowd control: `ctx.status` puts no Charm, so no pull.
          ctx.status(target, CHARM, FOREVER);
          if (charmedBy(target, ctx.caster)) holdPrey(ctx.world, ctx.caster, target);
        }
      },
    },
  },
};
