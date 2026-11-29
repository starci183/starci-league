import { healUnit, isAlive, pullToLane, statusFlag, swapLanes } from "../../engine/combat.ts";
import type { HeroDef, Hit, StatusDef, World } from "../../engine/host.ts";
import { rollCount } from "../../engine/rng.ts";
import { RULES } from "../../engine/rules.ts";
import type { Unit } from "../../engine/types.ts";
import type { GameEvent } from "../../engine/events.ts";
import { BALANCE } from "../balance.ts";

const B = BALANCE.rinka;
/** Stack on Rinka: Essence (Tinh Hoa). No cap. */
export const ESSENCE = "rinka.essence";
/** Status id of Say Mê. */
export const CHARM = "charm";
/** Charm does not expire: a turn count that never runs out and still survives JSON (Infinity would not). */
const FOREVER = Number.MAX_SAFE_INTEGER;

/** Essence only ever helps Rinka herself: a borrowed cast (Mirri, Clasp) gets no bonus (borrow rule 4). */
const essenceOf = (unit: Unit): number => (unit.heroId === "rinka" ? (unit.stacks[ESSENCE] ?? 0) : 0);

/** Extra damage Essence adds to Rinka's Q, E and R. */
const skillBonus = (caster: Unit): number => B.p2 * essenceOf(caster);

/** Attack speed follows Essence: +p4 per Essence on top of the base 100%. */
const syncSpeed = (unit: Unit): void => {
  unit.base.attackSpeed = RULES.baseAttackSpeed + B.p4 * essenceOf(unit);
};

const gainEssence = (world: World, unit: Unit): void => {
  const amount = rollCount(world.state, B.p1);
  if (amount <= 0) return;
  unit.stacks[ESSENCE] = (unit.stacks[ESSENCE] ?? 0) + amount;
  syncSpeed(unit);
};

/** Whether `source` holds a Charm on `prey`. */
const charmedBy = (prey: Unit, source: Unit): boolean => prey.statuses.some((s) => s.id === CHARM && s.sourceUid === source.uid);

// A unit charmed by two charmers carries two Charm entries, so the engine calls the Charm hooks once per entry. Each hit and
// each event is handled once: at most one of the entries can name the unit on the other end.
const reducedHits = new WeakSet<Hit>();
const drainedEvents = new WeakSet<GameEvent>();

/**
 * Say Mê (docs/heroes/rinka.md). It sits on the prey and names its charmer (`sourceUid`); every part of it works for whoever
 * applied it (Rinka, Mirri copying Enthrall, a thief of the R card). The prey deals r3 less to its charmer, the charmer heals
 * r4 of what it deals to the prey. It never expires; it ends when the prey or the charmer dies, or when it is cleansed.
 */
export const charm: StatusDef = {
  id: CHARM,
  name: "Say Mê",
  crowdControl: true,
  beforeHitDealt: (_world, carrier, hit) => {
    if (reducedHits.has(hit) || !charmedBy(carrier, hit.target)) return;
    reducedHits.add(hit);
    hit.amount *= 1 - B.r3;
  },
  onEvent: (world, carrier, event) => {
    if (event.type === "damageDealt" && event.target === carrier && event.source && event.amount > 0) {
      if (drainedEvents.has(event) || !charmedBy(carrier, event.source)) return;
      drainedEvents.add(event);
      healUnit(world, event.source, event.amount * B.r4);
    }
    // The charmer is down: its Charm ends.
    if (event.type === "unitDied" && event.unit !== carrier) {
      carrier.statuses = carrier.statuses.filter((s) => !(s.id === CHARM && s.sourceUid === event.unit.uid));
    }
  },
};

/**
 * Charms `prey` for `source`, then pulls the prey into the lane opposite its charmer (a living occupant swaps with it, a lane
 * held by a dead unit cannot be entered). A charmer holds one prey: charming a new one frees the old one.
 * Not `applyStatus`: that merges statuses by id, and two charmers (Rinka and Mirri) keep two separate Charms on one prey.
 */
export const applyCharm = (world: World, source: Unit, prey: Unit): void => {
  if (!isAlive(prey)) return;
  for (const unit of world.state.units) {
    if (unit !== prey) unit.statuses = unit.statuses.filter((s) => !(s.id === CHARM && s.sourceUid === source.uid));
  }
  if (!charmedBy(prey, source)) prey.statuses.push({ id: CHARM, turns: FOREVER, sourceUid: source.uid });
  pullToLane(world, prey, source.lane);
};

/**
 * Rinka, the Spirit Fox (docs/heroes/rinka.md). Every basic attack card, every skill and every lane change gives her Essence,
 * which makes her skills, her basic hits and her attack speed grow without cap. R charms one enemy and pulls it in front of
 * her; E swaps her with an ally to pick a new opponent or hand the prey to a fighter.
 */
export const rinka: HeroDef = {
  id: "rinka",
  name: "Rinka",
  role: "mage",
  damageType: "magic",
  stats: { ...B.stats, attackSpeed: RULES.baseAttackSpeed },
  passive: {
    onEvent: (world, carrier, event) => {
      if (event.type === "basicAttack" && event.attacker === carrier) gainEssence(world, carrier);
      if (event.type === "skillResolved" && event.caster === carrier) gainEssence(world, carrier);
      if (event.type === "unitMoved" && event.unit === carrier) gainEssence(world, carrier);
    },
    // Every Essence adds p3 magic damage to each basic hit (a basic hit is the one without a skill id).
    beforeHitDealt: (_world, carrier, hit) => {
      if (hit.skillId === null) hit.amount += B.p3 * essenceOf(carrier);
    },
    onDeath: (_world, carrier) => {
      const essence = carrier.stacks[ESSENCE] ?? 0;
      carrier.stacks[ESSENCE] = essence - Math.floor(essence * B.p5);
      syncSpeed(carrier);
    },
  },
  skills: {
    Q: {
      id: "rinka.q",
      slot: "Q",
      name: "Fan Gust",
      speed: "normal",
      cost: B.q0,
      target: { kind: "oneEnemy" },
      resolve: (ctx) => {
        for (const target of ctx.targets) {
          ctx.deal(target, ctx.power({ base: B.q1, terms: [{ stat: "ap", ratio: B.q2 }] }) + skillBonus(ctx.caster), "magic");
          // Then a share of the HP the target is missing (after the gust) as true damage.
          if (isAlive(target)) ctx.deal(target, ctx.power({ base: 0, terms: [{ stat: "targetMissingHp", ratio: B.q3 }] }, target), "true");
        }
      },
    },
    E: {
      id: "rinka.e",
      slot: "E",
      name: "Spirit Swap",
      speed: "normal",
      // Needs another living ally to swap with.
      cost: (_world, caster, targets) => (targets.some((t) => t !== caster) ? B.e0 : null),
      target: { kind: "oneAlly" },
      resolve: (ctx) => {
        const ally = ctx.targets.find((t) => t !== ctx.caster);
        if (!ally) return ctx.log("Spirit Swap hụt: không có đồng minh để đổi chỗ");
        // The Essence the swap itself gives counts from the next skill on.
        const amount = ctx.power({ base: B.e1, terms: [{ stat: "ap", ratio: B.e2 }] }) + skillBonus(ctx.caster);
        if (!swapLanes(ctx.world, ctx.caster, ally)) return;
        const foe = ctx.opposite(ctx.caster);
        if (foe && !statusFlag(ctx.world, foe, "untargetable")) ctx.deal(foe, amount, "magic");
      },
    },
    R: {
      id: "rinka.r",
      slot: "R",
      name: "Enthrall",
      speed: "normal",
      cost: B.r0,
      target: { kind: "oneEnemy" },
      resolve: (ctx) => {
        for (const target of ctx.targets) {
          ctx.deal(target, ctx.power({ base: B.r1, terms: [{ stat: "ap", ratio: B.r2 }] }) + skillBonus(ctx.caster), "magic");
          // A recycled cast (Cinderclaw's Shell) keeps the damage but not the crowd control: no Charm, no pull.
          if (ctx.origin === "recycled" && charm.crowdControl) continue;
          applyCharm(ctx.world, ctx.caster, target);
        }
      },
    },
  },
};
