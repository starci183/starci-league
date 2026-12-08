import { applyStatus, dealDamage, healUnit, isAlive, log, removeStatus, statusFlag, summonToken, tokenOf } from "../../engine/combat.ts";
import { getStatus, type HeroDef, type StatusDef, type World } from "../../engine/host.ts";
import { firstSide } from "../../engine/game.ts";
import { rollCount } from "../../engine/rng.ts";
import type { Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";
import { aimedAtSide } from "../targeting.ts";

const B = BALANCE.malus;
/** Round resource on Malus: one Apple (Táo), refreshed each own Standby and shared by Harvest and E. */
export const APPLES = "malus.apples";
/** Stack on an ally hero: the turn number (`turnNumber` + 1) in which it last ate an Apple (one per ally per turn). */
export const ATE_ON = "malus.ateOn";
/** Status id of Phấn Hoa (Pollen): on the enemy whose crowd control an Apple ate; Malus's Q consumes it to Silence. */
export const POLLEN = "malus.pollen";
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
/** Status id on the tree that marks it as the reflector (its `sourceUid` is the planter). */
export const GUARDIAN = "malus.guardian";
/**
 * Skill id a bounced crowd control carries. A status that lands with it was reflected by a Guardian tree and never bounces
 * again (the Malus-vs-Malus loop guard); it also gives the status the R icon.
 */
export const BOUNCE_SKILL = "malus.r";
/** Bloom and the tree's marker end by their own rule (broken, the tree gone), not by a timer: a turn count that never runs out. */
const FOREVER = Number.MAX_SAFE_INTEGER;

const drop = (world: World, unit: Unit, id: string, keys: string[]): void => {
  removeStatus(world, unit, id);
  for (const key of keys) delete unit.stacks[key];
};

/**
 * The crowd control an Apple eats (docs/heroes/malus.md): a harmful status that is flagged crowd control or blocks actions,
 * skills or basic attacks. Today: Choáng (stun), Câm Lặng (silence), Xích Chân (root), Mù (blind), Say Mê (Rinka's charm),
 * Dấu Băng (Borvik's frostmark). Not Cô Lập, Vết Thương Sâu, Rã Giáp, Buốt, Kiệt Sức, Thiêu Đốt (debuffs, not control), nor
 * Hóa Đá (a buff the carrier chose).
 */
export const isCrowdControl = (def: StatusDef): boolean =>
  def.harmful === true && (def.crowdControl === true || def.blocksActions === true || def.blocksSkills === true || def.blocksAttacks === true);

/** A number that changes once per turn of either side ("mỗi lượt", whichever side's turn it is). */
const turnNumber = (world: World): number => world.state.players.A.turnsTaken + world.state.players.B.turnsTaken;

/**
 * Turns for a reflected status: the same count, plus one when the enemy's side is acting now, so the part of the current turn
 * does not eat it (the "until the end of the target's next turn" rule of the spells).
 */
const reflectedTurns = (world: World, enemy: Unit, turns: number): number => (world.state.turn === enemy.side ? turns + 1 : turns);

/**
 * Harvest's reaction (docs/heroes/malus.md, passive): a crowd control just landed on `ally`. The first one in a turn that an
 * Apple can eat is eaten: the status leaves, the ally heals, the enemy unit that applied it gets Pollen and, while a Guardian
 * tree stands on Malus's side, the same status bounces onto that enemy (unless it is itself a bounce).
 */
const harvest = (world: World, malus: Unit, ally: Unit, id: string, sourceUid: string | undefined, skillId: string | undefined): void => {
  if (ally.side !== malus.side || ally.token || !isAlive(ally)) return;
  const def = getStatus(world.host, id);
  if (!isCrowdControl(def)) return;
  const entry = ally.statuses.find((s) => s.id === id && (!def.perSource || s.sourceUid === sourceUid));
  if (!entry) return;
  const source = sourceUid === undefined ? null : (world.state.units.find((u) => u.uid === sourceUid) ?? null);
  // Only the enemy's control (a spell has no source unit and is the enemy's too); an ally's own status is left alone.
  if (source && source.side === malus.side) return;
  if ((malus.stacks[APPLES] ?? 0) < 1) return;
  const now = turnNumber(world) + 1;
  if (ally.stacks[ATE_ON] === now) return;
  // Isolation (Kaszhra) blocks an ally's help: an Isolated ally cannot eat (Malus himself still can).
  if (ally !== malus && statusFlag(world, ally, "blocksAllyHelp")) return;
  malus.stacks[APPLES] = (malus.stacks[APPLES] ?? 0) - 1;
  ally.stacks[ATE_ON] = now;
  const turns = entry.turns;
  removeStatus(world, ally, id, def.perSource ? entry.sourceUid : undefined);
  const healed = healUnit(world, malus, ally, B.p2 + B.p3 * ally.base.maxHp);
  log(world, `${ally.heroId} ăn Táo: gỡ ${def.name}, hồi ${healed}`);
  if (!source || source.token || !isAlive(source)) return;
  applyStatus(world, source, POLLEN, B.p4, malus.uid);
  const tree = tokenOf(world, malus.side);
  const guardian = tree?.heroId === TREE ? tree.statuses.find((s) => s.id === GUARDIAN) : undefined;
  if (!tree || !guardian || skillId === BOUNCE_SKILL) return;
  if (statusFlag(world, source, "untargetable")) return;
  log(world, `Vườn Thiêng dội ${def.name} về ${source.heroId}`);
  applyStatus(world, source, id, reflectedTurns(world, source, turns), guardian.sourceUid ?? malus.uid, BOUNCE_SKILL);
};

/** Phấn Hoa: a plain mark (no hooks). It counts down on its carrier's turns; Malus's Q consumes it. */
export const pollen: StatusDef = { id: POLLEN, name: "Phấn Hoa", harmful: true };

/** Vườn Thiêng's marker on the tree: the tree itself does nothing, Harvest reads it to bounce what an Apple eats. */
export const orchardGuardian: StatusDef = { id: GUARDIAN, name: "Cây Hộ Vệ", harmful: false };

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
 * Malus, the Orchard Warden (docs/heroes/malus.md): one fresh Apple each own Standby, with no carryover between rounds. The first
 * crowd control each ally receives in a turn is eaten by an Apple (cleansed, small heal) and marks its caster with Pollen. His
 * Q pulls the Pollen out of an enemy as a Silence, E turns one Apple into a targeted ally's Bloom Shield that bursts on its breaker,
 * R plants a Guardian tree that bounces every eaten crowd control back onto its caster.
 */
export const malus: HeroDef = {
  id: "malus",
  name: "Malus",
  role: "support",
  damageType: "magic",
  stats: { ...B.stats },
  passive: {
    // A dead carrier hears no round-end event; discard its Apple so it cannot survive into a later respawn.
    onDeath: (_world, carrier) => { carrier.stacks[APPLES] = 0; },
    onEvent: (world, carrier, event) => {
      if (event.type === "standby" && event.side === carrier.side) {
        carrier.stacks[APPLES] = B.p1;
        return;
      }
      if (event.type === "turnEnd" && event.side !== firstSide(world.state.round)) {
        carrier.stacks[APPLES] = 0;
        return;
      }
      if (event.type === "statusApplied") harvest(world, carrier, event.target, event.id, event.sourceUid, event.skillId);
    },
  },
  skills: {
    Q: {
      id: "malus.q",
      slot: "Q",
      name: "Bùng Phấn",
      speed: "normal",
      cost: B.q0,
      target: { kind: "oneEnemy" },
      resolve: (ctx) => {
        for (const target of ctx.targets) {
          ctx.deal(target, ctx.power({ base: B.q1, terms: [{ stat: "ap", ratio: B.q2 }] }), "magic");
          // Any Pollen counts, whoever placed it. A recycled cast has no crowd control: it leaves the mark for a real Q.
          if (!isAlive(target) || ctx.origin === "recycled" || !target.statuses.some((s) => s.id === POLLEN)) continue;
          removeStatus(ctx.world, target, POLLEN);
          const turns = rollCount(ctx.world.state, B.q3);
          if (turns > 0) ctx.status(target, "silence", turns);
        }
      },
    },
    E: {
      id: "malus.e",
      slot: "E",
      name: "Khiên Hoa",
      speed: "quick",
      // Only as an answer: the chosen ally must be what the enemy attack or skill on top of the chain aims at.
      cost: (world, caster, targets) => {
        if ((caster.stacks[APPLES] ?? 0) < 1) return null;
        const ally = targets[0];
        return ally && aimedAtSide(world, caster.side).includes(ally) ? B.e0 : null;
      },
      target: { kind: "oneAlly" },
      resolve: (ctx) => {
        // Harvest may have eaten the last Apple while this answer waited on the chain.
        const apples = ctx.caster.stacks[APPLES] ?? 0;
        if (apples < 1 || ctx.targets.length === 0) return;
        ctx.caster.stacks[APPLES] = apples - 1;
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
      name: "Vườn Thiêng",
      speed: "normal",
      cost: B.r0,
      target: { kind: "self" },
      // A tree in the caster's summon slot (it replaces a token already there), r2 HP, for r1 own turns (X,Y).
      resolve: (ctx) => {
        const turns = rollCount(ctx.world.state, B.r1);
        if (turns <= 0) return;
        const tree = summonToken(ctx.world, ctx.caster, { kind: TREE, maxHp: B.r2, expiresTurns: turns });
        ctx.status(tree, GUARDIAN, FOREVER);
      },
    },
  },
};
