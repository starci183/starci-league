import { aliveOf, oppositeOf } from "../../engine/cast.ts";
import { dealDamage, healUnit, isAlive, log, removeStatus, removeToken, statusFlag, summonToken } from "../../engine/combat.ts";
import { activateTrigger, RuleError } from "../../engine/game.ts";
import { getStatus, type HeroDef, type StatusDef, type TriggerDef, type World } from "../../engine/host.ts";
import { random, rollCount } from "../../engine/rng.ts";
import { otherSide, type Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";
import { aimedAtSide } from "../targeting.ts";

const B = BALANCE.malus;
/** Stack on Malus: Apples (Táo). No cap; he loses p4 of them when he dies. */
export const APPLES = "malus.apples";
/** Stack on Malus: the `turnsTaken` of the own turn in which he last gave an Apple (once per own turn). */
const GAVE_ON = "malus.gaveOn";
/** Status id of the Bloom Shield (Khiên hoa). */
export const BLOOM = "malus.bloom";
/** Stack on the Bloom carrier: the part of its Shield that is still Bloom. */
export const BLOOM_HP = "malus.bloomHp";
/** Stack on the Bloom carrier: the burst damage when the Bloom breaks. */
const BLOOM_BURST = "malus.bloomBurst";
/** Stack on the Bloom carrier: its Shield just before the hit now landing (so the Bloom's share of the absorb is known). */
const BLOOM_PRE = "malus.bloomPre";
/** Token kind of the Orchard Guardian (Cây Hộ Vệ), the tree in the summon slot. */
export const TREE = "malus.tree";
/** Status id on the tree that makes it strike (its `sourceUid` is the planter). */
export const GUARDIAN = "malus.guardian";
/** Stack on the tree: strikes left. */
export const GUARDIAN_STRIKES = "malus.guardianStrikes";
/** Stack on the tree: damage of each strike (the planter's power when it was cast). */
const GUARDIAN_POWER = "malus.guardianPower";
/** Bloom and Guardian end by their own rule (broken, out of strikes), not by a timer: a turn count that never runs out. */
const FOREVER = Number.MAX_SAFE_INTEGER;

const drop = (world: World, unit: Unit, id: string, keys: string[]): void => {
  removeStatus(world, unit, id);
  for (const key of keys) delete unit.stacks[key];
};

/** Removes one harmful status (`StatusDef.harmful`) from the unit, crowd control first. Returns its id, or null when none. */
const cleanseOne = (world: World, unit: Unit): string | null => {
  const bad = unit.statuses.filter((s) => getStatus(world.host, s.id).harmful === true);
  const pick = bad.find((s) => getStatus(world.host, s.id).crowdControl) ?? bad[0];
  if (!pick) return null;
  removeStatus(world, unit, pick.id, pick.sourceUid);
  return pick.id;
};

/**
 * Bloom Shield (docs/heroes/malus.md, E): the top layer of the carrier's Shield. The engine keeps one Shield number, so the
 * status snapshots the Shield before each hit and, once the hit has landed, takes what was absorbed off the Bloom first. When
 * the Bloom is gone it bursts on whoever broke it, dealt by the unit that gave it.
 */
export const bloomShield: StatusDef = {
  id: BLOOM,
  name: "Khiên hoa",
  harmful: false,
  beforeHitTaken: (_world, carrier) => {
    carrier.stacks[BLOOM_PRE] = carrier.shield;
  },
  onEvent: (world, carrier, event) => {
    let bloom = carrier.stacks[BLOOM_HP] ?? 0;
    const pre = carrier.stacks[BLOOM_PRE];
    if (event.type === "damageDealt" && event.target === carrier && pre !== undefined) {
      delete carrier.stacks[BLOOM_PRE];
      bloom -= Math.max(0, pre - carrier.shield);
    }
    // Whatever else took the Shield away (never more Bloom than Shield).
    bloom = Math.min(bloom, carrier.shield);
    carrier.stacks[BLOOM_HP] = bloom;
    if (bloom > 0) return;
    const burst = carrier.stacks[BLOOM_BURST] ?? 0;
    const giverUid = carrier.statuses.find((s) => s.id === BLOOM)?.sourceUid;
    drop(world, carrier, BLOOM, [BLOOM_HP, BLOOM_BURST, BLOOM_PRE]);
    if (event.type !== "damageDealt" || event.target !== carrier) return;
    const breaker = event.source;
    if (!breaker || breaker.side === carrier.side || !isAlive(breaker)) return;
    const giver = world.state.units.find((u) => u.uid === giverUid) ?? null;
    log(world, `Khiên hoa của ${carrier.heroId} nổ vào ${breaker.heroId}`);
    dealDamage(world, giver, breaker, burst, giver?.damageType ?? "magic", "malus.e");
  },
};

/**
 * The enemy the tree strikes: the one opposite its planter (the planter's lane, even while the planter waits to respawn),
 * else a random one (Stealthed enemies cannot be picked).
 */
const guardianTarget = (world: World, tree: Unit, planter: Unit | undefined): Unit | null => {
  const pickable = aliveOf(world, otherSide(tree.side)).filter((u) => !statusFlag(world, u, "untargetable"));
  const opposite = planter ? oppositeOf(world, planter) : null;
  if (opposite && pickable.includes(opposite)) return opposite;
  return pickable[Math.floor(random(world.state) * pickable.length)] ?? null;
};

/** The tree leaves once its strikes are spent (a token leaves the board; a hero carrier just loses the status). */
const spendGuardian = (world: World, carrier: Unit): void => {
  if ((carrier.stacks[GUARDIAN_STRIKES] ?? 0) > 0) return;
  if (carrier.token) removeToken(world, carrier, null);
  else drop(world, carrier, GUARDIAN, [GUARDIAN_STRIKES, GUARDIAN_POWER]);
};

/** Trigger id of the tree's strike (a chain link: it targets an enemy, so the opponent may answer it). */
export const GUARDIAN_STRIKE = "malus.guardianStrike";

/** The tree's strike as a trigger link: the target was chosen in the Standby; the tree leaves after its last strike. */
export const guardianStrike: TriggerDef = {
  id: GUARDIAN_STRIKE,
  name: "Cây Hộ Vệ",
  skillId: "malus.r",
  resolve: (ctx) => {
    for (const target of ctx.targets) ctx.deal(target, ctx.carrier.stacks[GUARDIAN_POWER] ?? 0, ctx.carrier.damageType);
    spendGuardian(ctx.world, ctx.carrier);
  },
};

/**
 * Orchard Guardian (docs/heroes/malus.md, R): the status that makes the tree in the summon slot strike. In each Standby Phase
 * of its side the tree uses one strike and aims it at the enemy opposite its planter (a trigger link the opponent may answer);
 * when its strikes run out it leaves the board after the last one. The tree has its own HP (r4): any basic attack or all-enemy
 * skill may cut it down first.
 */
export const orchardGuardian: StatusDef = {
  id: GUARDIAN,
  name: "Cây Hộ Vệ",
  harmful: false,
  onEvent: (world, carrier, event) => {
    if (event.type !== "standby" || event.side !== carrier.side) return;
    const planterUid = carrier.statuses.find((s) => s.id === GUARDIAN)?.sourceUid;
    const planter = world.state.units.find((u) => u.uid === planterUid);
    const target = guardianTarget(world, carrier, planter);
    carrier.stacks[GUARDIAN_STRIKES] = (carrier.stacks[GUARDIAN_STRIKES] ?? 0) - 1;
    if (target) activateTrigger(world, carrier, GUARDIAN_STRIKE, [target]);
    else spendGuardian(world, carrier);
  },
};

/**
 * Malus, the Orchard Warden (docs/heroes/malus.md). A support gardener: he grows Apples every own turn and gives one per turn to
 * an ally (a small heal and a cleanse), or keeps them so his Q roots Stun more surely. E wraps a targeted ally in a Bloom Shield
 * that bursts on whoever breaks it; R plants a Guardian tree in his summon slot that strikes the enemy opposite him at the
 * start of his next turns.
 */
export const malus: HeroDef = {
  id: "malus",
  name: "Malus",
  role: "support",
  damageType: "magic",
  stats: { ...B.stats },
  actions: [
    {
      id: "giveApple",
      options: (world, unit) => {
        const player = world.state.players[unit.side];
        if ((unit.stacks[APPLES] ?? 0) < 1 || unit.stacks[GAVE_ON] === player.turnsTaken) return [];
        return world.state.units
          .filter((u) => u !== unit && u.side === unit.side && !u.token && isAlive(u) && !statusFlag(world, u, "blocksAllyHelp"))
          .map((u) => [u.uid]);
      },
      name: "Trao Táo",
      // Một lần mỗi lượt, trong Main Phase của bạn.
      step: "main",
      // args: [allyUid]
      run: (world, unit, [allyUid]) => {
        const player = world.state.players[unit.side];
        if ((unit.stacks[APPLES] ?? 0) < 1) throw new RuleError("Malus chưa có Táo");
        if (unit.stacks[GAVE_ON] === player.turnsTaken) throw new RuleError("Mỗi lượt chỉ trao 1 Táo");
        const ally = world.state.units.find((u) => u.uid === allyUid);
        if (!ally || ally === unit || ally.side !== unit.side || !isAlive(ally)) throw new RuleError("Chọn một đồng minh khác còn sống");
        if (statusFlag(world, ally, "blocksAllyHelp")) throw new RuleError("Đồng minh đang bị Cô Lập");
        unit.stacks[APPLES] = (unit.stacks[APPLES] ?? 0) - 1;
        unit.stacks[GAVE_ON] = player.turnsTaken;
        const healed = healUnit(world, unit, ally, B.p2 + B.p3 * ally.base.maxHp);
        const removed = cleanseOne(world, ally);
        log(world, `Malus trao Táo cho ${ally.heroId}: hồi ${healed}${removed ? `, gỡ ${getStatus(world.host, removed).name}` : ""}`);
      },
    },
  ],
  passive: {
    onEvent: (world, carrier, event) => {
      if (event.type !== "standby" || event.side !== carrier.side) return;
      const grown = rollCount(world.state, B.p1);
      if (grown > 0) carrier.stacks[APPLES] = (carrier.stacks[APPLES] ?? 0) + grown;
    },
    onDeath: (_world, carrier) => {
      const apples = carrier.stacks[APPLES] ?? 0;
      carrier.stacks[APPLES] = apples - Math.floor(apples * B.p4);
    },
  },
  skills: {
    Q: {
      id: "malus.q",
      slot: "Q",
      name: "Rootgrasp",
      speed: "normal",
      cost: B.q0,
      target: { kind: "oneEnemy" },
      resolve: (ctx) => {
        // Reads the caster's own Apples (a thief has none) and does not spend them.
        const apples = ctx.caster.stacks[APPLES] ?? 0;
        for (const target of ctx.targets) {
          ctx.deal(target, ctx.power({ base: B.q1, terms: [{ stat: "ap", ratio: B.q2 }] }), "magic");
          const turns = rollCount(ctx.world.state, B.q3 + B.q4 * apples);
          if (turns > 0 && isAlive(target)) ctx.status(target, "stun", turns);
        }
      },
    },
    E: {
      id: "malus.e",
      slot: "E",
      name: "Blossom Ward",
      speed: "quick",
      // Only as an answer: the chosen ally must be what the enemy attack or skill on top of the chain aims at.
      cost: (world, caster, targets) => {
        const ally = targets[0];
        return ally && aimedAtSide(world, caster.side).includes(ally) ? B.e0 : null;
      },
      target: { kind: "oneAlly" },
      resolve: (ctx) => {
        for (const target of ctx.targets) {
          const before = target.shield;
          ctx.shield(target, ctx.power({ base: B.e1, terms: [{ stat: "ap", ratio: B.e2 }] }));
          const gained = target.shield - before;
          if (gained <= 0) continue;
          target.stacks[BLOOM_HP] = (target.stacks[BLOOM_HP] ?? 0) + gained;
          target.stacks[BLOOM_BURST] = ctx.power({ base: B.e3, terms: [{ stat: "ap", ratio: B.e4 }] });
          // A fresh Bloom replaces the giver of an older one.
          removeStatus(ctx.world, target, BLOOM);
          ctx.status(target, BLOOM, FOREVER);
        }
      },
    },
    R: {
      id: "malus.r",
      slot: "R",
      name: "Orchard Guardian",
      speed: "normal",
      cost: B.r0,
      target: { kind: "self" },
      // A tree in the caster's summon slot (it replaces a token already there), with r4 HP and r1 strikes (X,Y).
      resolve: (ctx) => {
        const me = ctx.caster;
        const strikes = rollCount(ctx.world.state, B.r1);
        if (strikes <= 0) return;
        const tree = summonToken(ctx.world, me, { kind: TREE, maxHp: B.r4 });
        tree.stacks[GUARDIAN_STRIKES] = strikes;
        tree.stacks[GUARDIAN_POWER] = ctx.power({ base: B.r2, terms: [{ stat: "ap", ratio: B.r3 }] });
        ctx.status(tree, GUARDIAN, FOREVER);
      },
    },
  },
};
