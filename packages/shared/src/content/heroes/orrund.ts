import { emit, hasStatus, isAlive, removeStatus, removeStatusWhere, statusFlag } from "../../engine/combat.ts";
import type { HeroDef, StatusDef, World } from "../../engine/host.ts";
import { rollCount } from "../../engine/rng.ts";
import type { ChainLink, Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";
import { aimedAtSide } from "../targeting.ts";

const B = BALANCE.orrund;
/** Q Núi Hút on its caster: the extra armour while the pulled enemies must hit him (locked 2026-12-05). */
const PULL = "orrund.pull";
/** On the Q caster: enemy End Phases left before the pull ends (it ends with the enemies' shared "taunted"). */
const PULL_LEFT = "orrund.pullLeft";
/** The shared Khiêu Khích status (spells.ts SPELL_STATUS.taunted): the carrier's basic attacks go to whoever applied it. */
const TAUNTED = "taunted";
const LANDSLIDE = "orrund.landslide";
const WALL = "orrund.wall";
export const ARMOR = "orrund.auraArmor";
/** Visible copies of the aura armour on each receiver: the P icon (Mountain Core, Q) or the R icon while Landslide holds. */
export const SHOW_P = "orrund.coreShown";
export const SHOW_R = "orrund.landslideShown";
/** Visible Q armour on its caster: the Q icon, no number (the amount is in the tooltip). */
export const SHOW_Q = "orrund.pullShown";
const MR = "orrund.auraMr";
/** The aura level on an ally (0 none, 1 on, 2 doubled as Orrund's neighbour): changes emit `auraChanged` for the client VFX. */
const TIER = "orrund.auraTier";
/** Mountain Core's amount on an ally, fixed at the last refresh (neighbour factor included, before the Q/R multiplier). */
const CORE = "orrund.core";
/** On an ally: 1 when it was one of Orrund's two neighbours at the last refresh (its Core is doubled until the next one). */
const NEAR = "orrund.coreNear";
/** On Orrund: 1 while his last refresh holds (cleared on death, so an entry or a revive refreshes at once). */
const LIVE = "orrund.coreLive";
const WALL_PREFIX = "orrund.wall:";

/** Orrund's "Giáp gốc" (locked 2026-12-05): his armour from stats and items, without what his own P/Q/R aura adds to him. */
export const baseArmorOf = (unit: Unit): number => unit.base.armor - (unit.stacks[ARMOR] ?? 0);
/** The P amount a mountain gives: p1 + p3 x its base armour (x p2 for its two neighbours). */
const coreOf = (source: Unit, near: boolean): number => (B.p1 + B.p3 * baseArmorOf(source)) * (near ? B.p2 : 1);
const isNative = (u: Unit): boolean => u.heroId === "orrund" && !u.token;

/**
 * Mountain Core refresh (locked 2026-12-05): at each Standby of Orrund's side and when he enters (revive, respawn), every living
 * allied hero gets p1 + p3 x his base armour, his two neighbours at that moment x p2, until the next refresh. Emits
 * `auraPulse` with what each gets, so the client plays the pulse first and updates the numbers after.
 */
const refreshCore = (world: World, mountain: Unit): void => {
  for (const ally of world.state.units) {
    if (ally.token || ally.side !== mountain.side) continue;
    const helped = isAlive(ally) && (ally === mountain || !statusFlag(world, ally, "blocksAllyHelp"));
    const near = Math.abs(mountain.lane - ally.lane) === 1;
    if (helped) ally.stacks[CORE] = coreOf(mountain, near);
    else delete ally.stacks[CORE];
    if (helped && near) ally.stacks[NEAR] = 1;
    else delete ally.stacks[NEAR];
  }
  mountain.stacks[LIVE] = 1;
  syncMountain(world);
  const given = world.state.units.filter((u) => u.side === mountain.side && !u.token && isAlive(u) && (u.stacks[ARMOR] ?? 0) > 0)
    .map((target) => ({ target, amount: target.stacks[ARMOR] ?? 0 }));
  if (given.length) emit(world, { type: "auraPulse", source: mountain, id: "orrund.mountain", given });
};

/** Orrund died: his Core leaves every ally at once (and refreshes as soon as he is back). */
const loseCore = (world: World, mountain: Unit): void => {
  for (const ally of world.state.units) if (ally.side === mountain.side) {
    delete ally.stacks[CORE];
    delete ally.stacks[NEAR];
  }
  delete mountain.stacks[LIVE];
  syncMountain(world);
};

// Keep only this aura's contribution in serialized bookkeeping, preserving item and other heroes' stat changes. The native
// Core reads the amounts fixed at its last refresh; a borrowed Q/R (no Core of its own) reads its carrier live.
const syncMountain = (world: World): void => {
  const borrowed = world.state.units.filter((u) => !u.token && isAlive(u) && !isNative(u) && hasStatus(u, LANDSLIDE));
  const changes: { source: Unit; target: Unit; from: number; to: number }[] = [];
  for (const ally of world.state.units) {
    if (ally.token) continue;
    let armor = 0;
    let tier = 0;
    let giver: Unit | null = null;
    let fromR = false;
    const native = world.state.units.find((u) => isNative(u) && u.side === ally.side && isAlive(u));
    const amp = (src: Unit): { ultimate: boolean; m: number } => {
      const ultimate = hasStatus(src, LANDSLIDE);
      return { ultimate, m: ultimate ? B.r2 : 1 };
    };
    const core = ally.stacks[CORE] ?? 0;
    if (isAlive(ally) && native && core > 0) {
      const { m, ultimate } = amp(native);
      fromR = ultimate;
      armor = core * m;
      tier = ally.stacks[NEAR] ? 2 : 1;
      giver = native;
    }
    if (isAlive(ally)) for (const source of borrowed) {
      if (source.side !== ally.side || (source !== ally && statusFlag(world, ally, "blocksAllyHelp"))) continue;
      const near = Math.abs(source.lane - ally.lane) === 1;
      const passive = coreOf(source, near);
      const { m, ultimate } = amp(source);
      if (passive * m > armor) fromR = ultimate;
      // A borrowed mountain and a native one supply the strongest flat bonus, never stacking multipliers.
      if (passive * m > armor) [giver, tier] = [source, near ? 2 : 1];
      armor = Math.max(armor, passive * m);
    }
    // Q Núi Hút: its caster alone adds q2 x his own base armour while the pull holds (not an aura, not multiplied by R)
    const pull = isAlive(ally) && hasStatus(ally, PULL) ? B.q2 * (ally.base.armor - (ally.stacks[ARMOR] ?? 0)) : 0;
    delete ally.stacks[SHOW_Q];
    if (pull > 0) ally.stacks[SHOW_Q] = pull;
    armor += pull;
    ally.base.armor += armor - (ally.stacks[ARMOR] ?? 0);
    ally.base.mr -= ally.stacks[MR] ?? 0; // R no longer gives MR: unwind any saved MR bonus
    delete ally.stacks[MR];
    ally.stacks[ARMOR] = armor;
    // the icon players see (owner 2026-12-05: everyone who receives shows the aura's icon and its number): the P icon with
    // the armour it gives, or the R icon with the tripled armour while Landslide holds (R replaces P: one icon, one number)
    delete ally.stacks[SHOW_P];
    delete ally.stacks[SHOW_R];
    if (armor - pull > 0) ally.stacks[fromR ? SHOW_R : SHOW_P] = armor - pull;
    const before = ally.stacks[TIER] ?? 0;
    if (tier !== before) {
      // the unit that gave it (or, when it is gone, the mountain of that side that gave it before, alive or not)
      const source = giver ?? world.state.units.find((u) => u.side === ally.side && isNative(u)) ?? ally;
      changes.push({ source, target: ally, from: before, to: tier });
      if (tier) ally.stacks[TIER] = tier;
      else delete ally.stacks[TIER];
    }
  }
  // emitted after every ally is settled, so the nested syncMountain these events run finds nothing left to change
  for (const c of changes) emit(world, { type: "auraChanged", source: c.source, target: c.target, id: "orrund.mountain", from: c.from, to: c.to });
};

const aura = (id: string, name: string): StatusDef => ({
  id, name, harmful: false, hidden: true, // its armour mark carries the skill icon (owner 2026-12-05: one icon, no number)
  onEvent: syncMountain,
  beforeAnyHit: syncMountain,
  onRemove: syncMountain,
});

/**
 * Q Núi Hút on its caster: extra armour until the enemies' next End Phase, when the pulled enemies' "taunted" ends too
 * (PULL_LEFT counts the enemy End Phases). Hidden: the SHOW_Q mark shows the Q icon. Ends with reason "expire".
 */
export const mountainPull: StatusDef = {
  id: PULL, name: "Núi Hút", harmful: false, hidden: true, permanent: true,
  onEvent: (world, carrier, event) => {
    if (event.type === "turnEnd" && event.side !== carrier.side && hasStatus(carrier, PULL)) {
      carrier.stacks[PULL_LEFT] = (carrier.stacks[PULL_LEFT] ?? 1) - 1;
      if (carrier.stacks[PULL_LEFT] <= 0) {
        delete carrier.stacks[PULL_LEFT];
        removeStatus(world, carrier, PULL, undefined, "expire");
        return;
      }
    }
    syncMountain(world);
  },
  beforeAnyHit: syncMountain,
  onRemove: (world, carrier) => {
    delete carrier.stacks[PULL_LEFT];
    syncMountain(world);
  },
};

/** The enemies Q pulls: the heroes facing the caster's lane and its two neighbours (not tokens). */
const facing = (world: World, caster: Unit): Unit[] =>
  world.state.units.filter((u) => u.side !== caster.side && !u.token && isAlive(u) && Math.abs(u.lane - caster.lane) <= 1);

/** R carries triple team Armor (no MR) and refuses Stun on its caster alone. */
export const landslide: StatusDef = {
  ...aura(LANDSLIDE, "Núi Lở"),
  beforeStatusTaken: (_world, _carrier, status) => {
    if (status.id === "stun") status.cancelled = true;
  },
};

const wallKey = (depth: number, sourceUid: string, skillId: string | null): string =>
  WALL_PREFIX + JSON.stringify([depth, sourceUid, skillId]);

const clearWall = (unit: Unit): void => {
  for (const key of Object.keys(unit.stacks)) if (key.startsWith(WALL_PREFIX)) delete unit.stacks[key];
};

/** E protects one physical hit on its selected hero, tied to the answered link rather than a future attack. */
export const rockWall: StatusDef = {
  id: WALL, name: "Vách Đá", harmful: false,
  beforeHitTaken: (world, carrier, hit) => {
    if (!hit.source || hit.source.side === carrier.side || hit.type !== "physical" || hit.cancelled || hit.amount <= 0) return;
    // The engine pops the resolving link first; its former index is now the remaining chain length.
    const key = wallKey(world.state.chain.length, hit.source.uid, hit.skillId);
    const reduction = carrier.stacks[key];
    if (reduction === undefined) return;
    delete carrier.stacks[key];
    hit.amount = Math.max(0, hit.amount - reduction);
  },
  onEvent: (world, carrier, event) => {
    // the end reason drives the client's end VFX: the guarded hit came (its reduction key was used) = "break", else "expire"
    if (event.type === "chainResolved" || event.type === "turnEnd") {
      const unused = Object.keys(carrier.stacks).some((key) => key.startsWith(WALL_PREFIX));
      removeStatus(world, carrier, WALL, undefined, unused ? "expire" : "break");
    }
  },
  onRemove: (_world, carrier) => clearWall(carrier),
};

const physicalLink = (world: World, side: Unit["side"], link: ChainLink | undefined | null): boolean => {
  if (!link || link.side === side || link.spell || link.trigger) return false;
  const source = world.state.units.find((u) => u.uid === link.casterUid);
  return !!source && isAlive(source) && !source.token && source.damageType === "physical";
};

/** The Living Mountain protects the whole team merely by being alive; none of its skills deals damage. */
export const orrund: HeroDef = {
  id: "orrund", name: "Orrund", role: "tank", damageType: "physical", stats: { ...B.stats },
  passive: {
    onEvent: (world, carrier, event) => {
      // refresh at his side's Standby, and at once when he enters the board (entry, revive, respawn: no live Core yet)
      // (owner 2026-12-05 "vào lun cũng có nhé"); the loss on death is immediate (onDeath)
      if (isAlive(carrier) && ((event.type === "standby" && event.side === carrier.side) || !carrier.stacks[LIVE])) refreshCore(world, carrier);
      else syncMountain(world);
    },
    beforeAnyHit: syncMountain,
    onDeath: (world, carrier) => loseCore(world, carrier),
  },
  skills: {
    Q: {
      // Núi Hút (locked 2026-12-05): Quick; through the enemies' next turn the three enemies facing him and his neighbours
      // must aim their basic attacks at him (shared Khiêu Khích), and he holds q2 x his base armour more
      id: "orrund.q", slot: "Q", name: "Núi Hút", speed: "quick", cost: B.q0,
      target: { kind: "self" },
      resolve: (ctx) => {
        const { world, caster } = ctx;
        // the enemies' next End Phase ends it: one more when cast during the enemies' own turn (as an answer)
        const turns = Math.max(1, Math.round(B.q1)) + (world.state.turn === caster.side ? 0 : 1);
        for (const foe of facing(world, caster)) {
          // the newest taunter wins: another unit's pull on this enemy gives way (one "taunted" per carrier)
          removeStatusWhere(world, foe, (s) => s.id === TAUNTED && s.sourceUid !== caster.uid);
          ctx.status(foe, TAUNTED, turns);
        }
        caster.stacks[PULL_LEFT] = Math.max(caster.stacks[PULL_LEFT] ?? 0, turns);
        ctx.status(caster, PULL, 1);
        syncMountain(world);
      },
    },
    E: {
      id: "orrund.e", slot: "E", name: "Vách Đá", speed: "quick",
      target: { kind: "oneAlly" },
      cost: (world, caster, targets) => {
        const ally = targets[0];
        return physicalLink(world, caster.side, world.state.chain.at(-1)) && ally && !ally.token
          && (ally === caster || !statusFlag(world, ally, "blocksAllyHelp"))
          && aimedAtSide(world, caster.side).includes(ally) ? B.e0 : null;
      },
      resolve: (ctx) => {
        const ally = ctx.targets[0];
        const link = ctx.answered;
        if (!ally || ally.token || ally.side !== ctx.caster.side || !physicalLink(ctx.world, ctx.caster.side, link)
          || !link || (ally !== ctx.caster && statusFlag(ctx.world, ally, "blocksAllyHelp"))) return;
        const depth = ctx.world.state.chain.indexOf(link);
        if (depth < 0) return;
        syncMountain(ctx.world);
        const amount = B.e1 + B.e2 * baseArmorOf(ctx.caster); // locked 2026-12-05: 80 + 1.0 x base armour (no aura bonus)
        const key = wallKey(depth, link.casterUid, link.attack ? null : link.skillId);
        ctx.status(ally, WALL, 1);
        if (hasStatus(ally, WALL)) ally.stacks[key] = Math.max(ally.stacks[key] ?? 0, amount);
      },
    },
    R: {
      id: "orrund.r", slot: "R", name: "Núi Lở", speed: "quick", cost: B.r0, // Quick like Q: plain mana cost, no trigger condition
      target: { kind: "self" },
      resolve: (ctx) => ctx.status(ctx.caster, LANDSLIDE, rollCount(ctx.world.state, B.r1)),
    },
  },
};
