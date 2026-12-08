import { inFront, oppositeOf } from "../../engine/cast.ts";
import { isAlive, pullToLane } from "../../engine/combat.ts";
import type { HeroDef, StatusDef, World } from "../../engine/host.ts";
import { rollCount } from "../../engine/rng.ts";
import type { Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";

const B = BALANCE.brannoch;
/**
 * Momentum belongs to a chain of hits on one opposite hero. A new prey only gets marked in the round it is first hit (0 Momentum); every
 * landed hit of a later round adds p1, without a cap.
 * Changing prey or dying loses p3 of the stored Momentum, rounded down (owner, 2026-12-02).
 */
export const MOMENTUM = "brannoch.momentum";
export const PINNED = "brannoch.pinned";
export const pinned: StatusDef = { id: PINNED, name: "Khóa Đường", harmful: true, crowdControl: true, blocksMovement: true };
/** The prey UID is part of a hidden stack key so the chain survives serialisation; its value is (round of the first hit) + 1. */
const PREY = "brannoch.prey.";
/** Set only while his own Timber Hook drags a hero in front of him: that move is chosen, so it never breaks the chain. */
const HOOKING = "brannoch.hooking";
/**
 * Set while the enemy moved the prey away (not Brannoch): the chain and its Momentum are SUSPENDED until the end of Brannoch's next turn
 * (value = his turn ends left). His E pulling that same hero back opposite resumes it with no loss; otherwise it expires (lose p3).
 */
const SUSPENDED = "brannoch.suspended";

const momentum = (u: Unit): number => (u.heroId === "brannoch" ? (u.stacks[MOMENTUM] ?? 0) : 0);

const loseMomentum = (unit: Unit): void => {
  const m = momentum(unit);
  unit.stacks[MOMENTUM] = m - Math.floor(m * B.p3);
  for (const key of Object.keys(unit.stacks)) if (key.startsWith(PREY)) delete unit.stacks[key];
  delete unit.stacks[SUSPENDED];
};

const preyOf = (unit: Unit): string | undefined => Object.keys(unit.stacks).find((key) => key.startsWith(PREY))?.slice(PREY.length);

/**
 * Keeps the chain honest after anything that may have changed his opposite. The prey standing opposite = fine (and a suspended chain
 * resumes if the enemy brings it back itself). The prey gone: dead, or Brannoch himself moved (`self`) = the chain breaks at once;
 * the ENEMY moved it away alive = the chain is suspended until the end of his next turn. `striking`: he is about to hit the hero
 * opposite, so a suspended chain on a DIFFERENT hero expires now (old rule: lose p3).
 */
const checkPrey = (world: World, unit: Unit, self = false, striking = false): void => {
  if (unit.stacks[HOOKING]) return;
  const tracked = preyOf(unit);
  if (tracked === undefined) { delete unit.stacks[SUSPENDED]; return; }
  const opposite = oppositeOf(world, unit);
  if (tracked === opposite?.uid) { delete unit.stacks[SUSPENDED]; return; }
  const prey = world.state.units.find((u) => u.uid === tracked);
  if (self || !prey || !isAlive(prey)) { loseMomentum(unit); return; }
  if (unit.stacks[SUSPENDED] === undefined) unit.stacks[SUSPENDED] = world.state.turn === unit.side ? 2 : 1;
  else if (striking && opposite) loseMomentum(unit);
};

const addMomentum = (world: World, unit: Unit, amount: number): void => {
  if (unit.heroId !== "brannoch") return; // a borrowed cast feeds nobody
  const gained = rollCount(world.state, amount);
  if (gained > 0) unit.stacks[MOMENTUM] = momentum(unit) + gained;
};

/**
 * Timber Hook's pull (owner, 2026-12-03): drags `target` into the lane opposite `caster` (a living occupant swaps with it, an empty
 * open lane is simply entered). Pulling the SAME hero whose chain was suspended brings it back with no loss and no new first round.
 * Pulling a DIFFERENT hero follows the old rule: the old chain loses p3 and the pulled hero is a new prey that needs its own first
 * round (this hit only marks it). Returns true when `target` now stands opposite.
 */
const hook = (world: World, caster: Unit, target: Unit): boolean => {
  if (caster.token || !isAlive(caster) || !isAlive(target)) return false;
  caster.stacks[HOOKING] = 1;
  const moved = pullToLane(world, target, caster.lane);
  delete caster.stacks[HOOKING];
  if (!moved || oppositeOf(world, caster) !== target) return false;
  const tracked = preyOf(caster);
  if (tracked === target.uid) {
    delete caster.stacks[SUSPENDED]; // the chain continues untouched
    return true;
  }
  if (tracked !== undefined) loseMomentum(caster);
  caster.stacks[PREY + target.uid] = world.state.round + 1;
  return true;
};

/** An own Last Fell kill returns its R card; a non-kill leaves the card in the graveyard. */
const recycleR = (world: World, caster: Unit): void => {
  const player = world.state.players[caster.side];
  const index = player.grave.map((c) => c.kind === "skill" && c.skillId === "brannoch.r").lastIndexOf(true);
  if (index < 0) return;
  const [card] = player.grave.splice(index, 1);
  if (!card) return;
  player.hand.push(card);
  world.state.log.push("Nhát Đốn Cuối hạ gục: lá R về tay");
};

/**
 * Brannoch hunts only the opposite hero: Q sustains his chain, E hooks any enemy hero in front of him and pins it, and R finishes it.
 */
export const brannoch: HeroDef = {
  id: "brannoch",
  name: "Brannoch",
  role: "fighter",
  damageType: "physical",
  stats: { ...B.stats },
  passive: {
    onEvent: (world, carrier, event) => {
      if (event.type === "unitMoved" || event.type === "unitDied" || event.type === "summoned" || event.type === "standby") {
        checkPrey(world, carrier, event.type === "unitMoved" && event.unit === carrier);
      }
      // The window of a suspended chain ends with Brannoch's own turn: it was not brought back, so the old rule applies.
      if (event.type === "turnEnd" && event.side === carrier.side && carrier.stacks[SUSPENDED] !== undefined) {
        if (carrier.stacks[SUSPENDED] <= 1) loseMomentum(carrier);
        else carrier.stacks[SUSPENDED] -= 1;
      }
      // Shielded hits still land; cancelled/missed hits emit no damageDealt. Item damage gives no Momentum.
      if (
        event.type === "damageDealt" && event.source === carrier && event.target === oppositeOf(world, carrier) &&
        (event.skillId === null || world.host.skills.has(event.skillId))
      ) {
        checkPrey(world, carrier, false, true);
        // A NEW prey is only marked (0 Momentum) in the round it is first hit; each landed hit of a LATER round gives p1 (owner, 2026-12-03).
        const key = PREY + event.target.uid;
        const first = carrier.stacks[key];
        const now = world.state.round + 1;
        if (first === undefined) carrier.stacks[key] = now;
        else if (first < now) addMomentum(world, carrier, B.p1);
      }
    },
    // Every Momentum makes every hit he deals to an enemy hurt more (attacks, skills, true damage).
    beforeHitDealt: (world, carrier, hit) => {
      checkPrey(world, carrier, false, hit.target.side !== carrier.side);
      if (hit.target.side === carrier.side) return;
      // Also covers item-granted targeting, attack redirects and the summon slot (which has no opposite). The hero locked in front
      // when the link was cast still counts after it moved (Khoá theo tướng, owner 2026-12-05).
      if (!inFront(world, carrier, hit.target)) {
        hit.cancelled = true;
        return;
      }
      hit.amount *= 1 + B.p2 * momentum(carrier);
    },
    // Dying loses p3 of his Momentum (rounded down).
    onDeath: (_world, carrier) => loseMomentum(carrier),
  },
  skills: {
    Q: {
      id: "brannoch.q",
      slot: "Q",
      name: "Nhát Đốn",
      speed: "normal",
      cost: B.q0,
      target: { kind: "opposite" },
      resolve: (ctx) => {
        for (const target of ctx.targets) {
          if (!ctx.inFront(target)) continue; // the hero locked in front at cast, even if it moved; a redirect off-lane misses
          ctx.deal(target, ctx.power({ base: B.q1, terms: [{ stat: "ad", ratio: B.q2 }] }), "physical");
          // Read after the hit: its Momentum is included, and a lethal hit has already broken the chain.
          const m = momentum(ctx.caster);
          if (m > 0) ctx.heal(ctx.caster, B.q4 * m);
        }
      },
    },
    E: {
      id: "brannoch.e",
      slot: "E",
      name: "Móc Gỗ",
      speed: "normal",
      cost: B.e0,
      // Any one targetable enemy hero (Stealth, untargetable and Taunt are respected by the picker); not yet opposite -> pulled.
      target: { kind: "oneEnemy" },
      resolve: (ctx) => {
        for (const target of ctx.targets) {
          if (!ctx.inFront(target)) {
            // only his own cast pulls; a borrowed or recycled hook still hits the borrower's own opposite only
            if (ctx.origin !== "own" || ctx.caster.heroId !== "brannoch" || !hook(ctx.world, ctx.caster, target)) continue;
          }
          ctx.deal(target, ctx.power({ base: B.e1, terms: [{ stat: "ad", ratio: B.e2 }] }), "physical");
          if (isAlive(target)) {
            ctx.status(target, "root", B.e3);
            ctx.status(target, PINNED, 1);
          }
        }
      },
    },
    R: {
      id: "brannoch.r",
      slot: "R",
      name: "Nhát Đốn Cuối",
      speed: "normal",
      cost: B.r0,
      target: { kind: "opposite" },
      resolve: (ctx) => {
        let killed = false;
        // A borrower has no Momentum: the per-Momentum part reads 0.
        if (ctx.caster.heroId === "brannoch") checkPrey(ctx.world, ctx.caster, false, true);
        const m = momentum(ctx.caster);
        for (const target of ctx.targets) {
          if (!ctx.inFront(target)) continue; // the hero locked in front at cast, even if it moved; a redirect off-lane misses
          const base = ctx.power({ base: B.r1 + B.r4 * m, terms: [{ stat: "ad", ratio: B.r2 }] });
          ctx.deal(target, base, "true");
          if (!isAlive(target)) killed = true;
        }
        if (killed && ctx.origin === "own" && ctx.caster.heroId === "brannoch") recycleR(ctx.world, ctx.caster);
      },
    },
  },
};
