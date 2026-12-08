import { dealDamage, hasStatus, isAlive, removeStatus } from "../../engine/combat.ts";
import type { HeroDef, Hit, StatusDef, World } from "../../engine/host.ts";
import { rollCount } from "../../engine/rng.ts";
import type { Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";
import { aimedAtSide, topLinkIsSingleTarget } from "../targeting.ts";

const B = BALANCE.borvik;
/** Every landed hit adds uncapped armor and magic resist to Borvik alone. */
export const TWIN_ARMOR = "borvik.twinArmor";
/** Q's Khiên Băng on one ally: its Shield lasts until the caster's next turn, and each hit it absorbs gives the caster Song Giáp. */
export const ICE_SHIELD = "borvik.iceShield";
/** The part of the ally's Shield that is still Khiên Băng (the ally may hold other Shield too). */
const ICE_SHIELD_LEFT = "borvik.iceShieldLeft";
/** The caster carries all other allies' enemy hits and cannot fall below 1 HP until their next turn. */
export const ICE_FORTRESS = "borvik.iceFortress";

// A carried hit is already intercepted: another protector cannot carry it again.
const carrying = new WeakSet<World>();
// A passive and its Q/R status hooks can see the same hit; only one protection applies.
const protectedHits = new WeakSet<Hit>();

/** One hit reached Borvik, or was absorbed by his Khiên Băng: X,Y Song Giáp (uncapped), each +p4 armor and MR to him alone. */
const gainTwinArmor = (world: World, borvik: Unit): void => {
  const amount = rollCount(world.state, B.p3);
  borvik.stacks[TWIN_ARMOR] = (borvik.stacks[TWIN_ARMOR] ?? 0) + amount;
  borvik.base.armor += B.p4 * amount;
  borvik.base.mr += B.p4 * amount;
};

const protect = (world: World, carrier: Unit, hit: Hit): void => {
  if (carrying.has(world) || protectedHits.has(hit) || hit.cancelled || hit.amount <= 0 || hit.target.token
    || hit.target.side !== carrier.side || !isAlive(carrier)) return;
  // Source-less offensive spell hits retain their spell id; HP payments are not hits.
  const hostile = hit.source ? hit.source.side !== carrier.side : !!hit.skillId && world.host.spells.has(hit.skillId);
  if (!hostile) return;
  const guards = world.state.units.filter((u) => u.side === carrier.side && !u.token && isAlive(u));
  // R supersedes the adjacent passive protection; the selected guard's own hit stays theirs.
  const guard = guards.find((u) => hasStatus(u, ICE_FORTRESS))
    ?? guards.find((u) => u.heroId === "borvik" && Math.abs(u.lane - hit.target.lane) === 1);
  if (guard !== carrier || hit.target === carrier) return;
  const fortress = hasStatus(carrier, ICE_FORTRESS);
  const ratio = fortress ? B.r1 : B.p1;
  const share = hit.amount * ratio;
  hit.amount *= fortress ? 0 : 1 - ratio;
  protectedHits.add(hit);
  // The share already includes the attacker's hooks. Keep attribution and damage type, and apply the guard's defenses once.
  carrying.add(world);
  try {
    dealDamage(world, hit.source, carrier, share, hit.type, hit.skillId, false, false);
  } finally {
    carrying.delete(world);
  }
};

const protection = (id: string, name: string, cannotDie = false): StatusDef => ({
  id, name, harmful: false, cannotDie,
  beforeAnyHit: protect,
  onEvent: (world, carrier, event) => {
    if (event.type === "turnStart" && event.side === carrier.side) removeStatus(world, carrier, id);
  },
});

/**
 * Q's Khiên Băng, carried by the shielded ally (so it follows the caster's side when Q is stolen or copied). The stacks it gives
 * are counted by Borvik's passive, so a hit that kills the ally still counts and a dead Borvik gets none.
 */
export const iceShield: StatusDef = {
  id: ICE_SHIELD, name: "Khiên Băng", harmful: false,
  onEvent: (world, carrier, event) => {
    // Same expiry as R: the caster's own turnStart, before Standby. Two own End Phases is only a fallback.
    if (event.type === "turnStart" && event.side === carrier.side) removeStatus(world, carrier, ICE_SHIELD);
  },
  // Whatever is left of the Khiên Băng goes with it; other Shield on the ally stays.
  onRemove: (_world, carrier) => {
    carrier.shield = Math.max(0, carrier.shield - (carrier.stacks[ICE_SHIELD_LEFT] ?? 0));
    delete carrier.stacks[ICE_SHIELD_LEFT];
  },
};
/** R's transferable aura and HP floor, including when Mirri copies it. */
export const iceFortress: StatusDef = protection(ICE_FORTRESS, "Pháo Đài Băng", true);

/** Borvik protects allies in every lane; his skills deal no damage and apply no crowd control. */
export const borvik: HeroDef = {
  id: "borvik",
  name: "Borvik",
  role: "tank",
  damageType: "magic",
  stats: { ...B.stats },
  passive: {
    beforeAnyHit: protect,
    onEvent: (world, carrier, event) => {
      // The event also fires for a fully shielded hit or a hit held at R's HP floor, but never for a miss/cancel.
      if (event.type !== "damageDealt") return;
      if (event.target === carrier) gainTwinArmor(world, carrier);
      // His Khiên Băng on an ally absorbed part of this hit. The event fires before the ally dies, so a lethal hit counts too.
      const ice = event.target.statuses.some((st) => st.id === ICE_SHIELD && st.sourceUid === carrier.uid);
      const left = event.target.stacks[ICE_SHIELD_LEFT] ?? 0;
      if (!ice || event.shieldAbsorbed <= 0 || left <= 0) return;
      event.target.stacks[ICE_SHIELD_LEFT] = Math.max(0, left - event.shieldAbsorbed);
      gainTwinArmor(world, carrier);
    },
    onDeath: (_world, carrier) => {
      const stacks = carrier.stacks[TWIN_ARMOR] ?? 0;
      const lost = Math.floor(stacks * B.p5);
      carrier.stacks[TWIN_ARMOR] = stacks - lost;
      carrier.base.armor -= B.p4 * lost;
      carrier.base.mr -= B.p4 * lost;
    },
  },
  skills: {
    Q: {
      id: "borvik.q", slot: "Q", name: "Tường Băng", speed: "normal",
      // One other ally hero in any lane: not Borvik himself, not a summon token.
      cost: (_world, caster, targets) => targets[0] && targets[0] !== caster && !targets[0].token ? B.q0 : null,
      target: { kind: "oneAlly" },
      resolve: (ctx) => {
        const ally = ctx.targets[0];
        if (!ally || ally === ctx.caster || ally.token) return;
        // A recast replaces the old Khiên Băng (and its leftover Shield) instead of stacking a second one.
        removeStatus(ctx.world, ally, ICE_SHIELD);
        // Snapshot of the caster's own Song Giáp now: 0 for a thief or Copycat, so they give only q1.
        const added = ctx.shield(ally, B.q1 + B.q2 * (ctx.caster.stacks[TWIN_ARMOR] ?? 0));
        if (added <= 0) return;
        ally.stacks[ICE_SHIELD_LEFT] = added;
        ctx.status(ally, ICE_SHIELD, 2);
      },
    },
    E: {
      id: "borvik.e", slot: "E", name: "Đứng Sau Tôi", speed: "quick",
      cost: (world, caster) => {
        const top = world.state.chain.at(-1);
        if (!top || top.spell || top.trigger || !topLinkIsSingleTarget(world)) return null;
        const aimed = aimedAtSide(world, caster.side);
        return aimed.length === 1 && aimed[0] !== caster && !aimed[0]?.token ? B.e0 : null;
      },
      target: { kind: "self" },
      resolve: (ctx) => {
        ctx.answer({ damageScale: B.e1, reflect: 0, redirect: true });
        ctx.shield(ctx.caster, ctx.power({
          base: B.e2, terms: [{ stat: "maxHp", ratio: B.e3 }, { stat: "armor", ratio: B.e4 }],
        }));
        ctx.log(`Đứng Sau Tôi: ${ctx.caster.heroId} nhận thay đòn, chịu ${Math.round(B.e1 * 100)}%`);
      },
    },
    R: {
      id: "borvik.r", slot: "R", name: "Pháo Đài Băng", speed: "normal", cost: B.r0,
      target: { kind: "self" },
      resolve: (ctx) => ctx.status(ctx.caster, ICE_FORTRESS, 2),
    },
  },
};
