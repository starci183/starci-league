import { pickTargets } from "../../engine/cast.ts";
import { dealDamage, isAlive, mitigate } from "../../engine/combat.ts";
import { RuleError } from "../../engine/game.ts";
import type { HeroDef, StatusDef, World } from "../../engine/host.ts";
import { nextId, random } from "../../engine/rng.ts";
import type { Card, Side, Unit } from "../../engine/types.ts";

/** Scrap: the skill cards in a side's graveyard. Read from the graveyard of whoever casts, so any caster's copy works. */
export const scrapOf = (world: World, side: Side): number => world.state.players[side].grave.filter((c) => c.kind === "skill").length;

/** Stack on Cinderclaw: the turn number (`turnsTaken`) of his last Shell pick, for the once-per-turn limit. */
const SHELL_TURN = "cinderclaw.shellTurn";
/** Stack on Cinderclaw: the burn rate of his Magma Shell, in percent of the shield an attacker breaks. */
const BURN = "cinderclaw.burn";
const BURN_HIT = "cinderclaw.burn";

const Q_TIERS = [
  { base: 20, ap: 0.25, perScrap: 1 },
  { base: 25, ap: 0.28, perScrap: 1.5 },
  { base: 30, ap: 0.3, perScrap: 2 },
] as const;
const E_TIERS = [
  { base: 60, ap: 0.6, perScrap: 4, burn: 30 },
  { base: 75, ap: 0.65, perScrap: 5, burn: 40 },
  { base: 90, ap: 0.7, perScrap: 6, burn: 50 },
] as const;
const R_TIERS = [
  { mill: 3, base: 80, ap: 0.6, perScrap: 4 },
  { mill: 4, base: 100, ap: 0.7, perScrap: 5 },
] as const;
const tier = <T>(tiers: readonly T[], rank: number): T => tiers[Math.min(rank, tiers.length - 1)] as T;

/** Magma Shell: an enemy hit that breaks the carrier's shield burns its source for a share of the shield it broke. */
export const magmaShell: StatusDef = {
  id: "cinderclaw.magma",
  name: "Magma Shell",
  beforeHitTaken: (world, carrier, hit) => {
    if (!hit.source || hit.source.side === carrier.side || hit.skillId === BURN_HIT || carrier.shield <= 0) return;
    const broken = Math.min(carrier.shield, Math.round(mitigate(carrier, hit.amount, hit.type)));
    const burn = broken * ((carrier.stacks[BURN] ?? 30) / 100);
    if (burn <= 0) return;
    world.state.log.push(`Magma Shell: ${hit.source.heroId} bị bỏng ${Math.round(burn)}`);
    dealDamage(world, carrier, hit.source, burn, "magic", BURN_HIT);
  },
};

/** Whether the top link of the chain is an enemy attack or skill aimed at this unit. */
const targetedNow = (world: World, unit: Unit): boolean => {
  const top = world.state.chain.at(-1);
  if (!top || top.side === unit.side) return false;
  if (top.attack) return top.targetUids[0] === unit.uid;
  const enemy = world.state.units.find((u) => u.uid === top.casterUid);
  const skill = world.host.skills.get(top.skillId);
  if (!enemy || !skill) return false;
  const chosen = top.targetUids.map((uid) => world.state.units.find((u) => u.uid === uid)).filter((u): u is Unit => !!u && isAlive(u));
  return pickTargets(world, enemy, skill.target, chosen).includes(unit);
};

/** Moves up to `count` skill cards from a side's deck to its graveyard, preferring skills the graveyard does not hold yet. */
export const millSkills = (world: World, side: Side, count: number): Card[] => {
  const player = world.state.players[side];
  const milled: Card[] = [];
  for (let i = 0; i < count; i++) {
    const inGrave = new Set(player.grave.flatMap((c) => (c.kind === "skill" ? [c.skillId] : [])));
    const skills = player.deck.filter((c) => c.kind === "skill");
    const fresh = skills.filter((c) => c.kind === "skill" && !inGrave.has(c.skillId));
    const pool = fresh.length > 0 ? fresh : skills;
    const card = pool[Math.floor(random(world.state) * pool.length)];
    if (!card) break;
    player.deck = player.deck.filter((c) => c !== card);
    player.grave.push(card);
    milled.push(card);
  }
  return milled;
};

/**
 * Cinderclaw, the Scrap Hermit (docs/heroes/cinderclaw.md). A graveyard mage: every skill card in his side's graveyard is
 * Scrap that strengthens his skills, once a turn he trades a card in hand for a graveyard skill as a Shell (cast as
 * `recycled`: cheaper, no crowd control), and his R mills his own deck before it erupts.
 */
export const cinderclaw: HeroDef = {
  id: "cinderclaw",
  name: "Cinderclaw",
  role: "mage",
  damageType: "magic",
  stats: { maxHp: 330, ad: 60, ap: 0, armor: 30, mr: 32 },
  actions: [
    {
      id: "pickShell",
      name: "Nhặt Vỏ",
      // args: [cid of a skill card in hand to discard, cid of another skill card in the graveyard to pick]
      run: (world, unit, [discardCid, graveCid]) => {
        const player = world.state.players[unit.side];
        if (unit.stacks[SHELL_TURN] === player.turnsTaken) throw new RuleError("Lượt này đã nhặt Vỏ");
        const discard = player.hand.find((c) => c.cid === discardCid);
        if (!discard || discard.kind !== "skill" || discard.temp || discard.shell) throw new RuleError("Cần vứt 1 lá chiêu trên tay");
        const picked = player.grave.find((c) => c.cid === graveCid);
        if (!picked || picked.kind !== "skill") throw new RuleError("Cần chọn 1 lá chiêu khác trong mộ");
        player.hand = player.hand.filter((c) => c !== discard);
        player.grave = player.grave.filter((c) => c !== picked);
        player.grave.push(discard);
        player.hand.push({ cid: nextId(world.state, "c"), kind: "skill", skillId: picked.skillId, heroId: unit.heroId, shell: true });
        unit.stacks[SHELL_TURN] = player.turnsTaken;
        world.state.log.push(`Cinderclaw nhặt Vỏ: ${picked.skillId}`);
      },
    },
  ],
  skills: {
    Q: {
      id: "cinderclaw.q",
      slot: "Q",
      name: "Flame Pipe",
      speed: "normal",
      cost: 15,
      target: { kind: "upToEnemies", count: 3 },
      ranks: { pointsPerRank: 3, maxRank: 2 },
      resolve: (ctx) => {
        const t = tier(Q_TIERS, ctx.rank);
        const scrap = scrapOf(ctx.world, ctx.caster.side);
        for (const target of ctx.targets) {
          ctx.deal(target, ctx.power({ base: t.base + t.perScrap * scrap, terms: [{ stat: "ap", ratio: t.ap }] }), "magic");
        }
      },
    },
    E: {
      id: "cinderclaw.e",
      slot: "E",
      name: "Magma Shell",
      speed: "quick",
      cost: (world, caster) => (targetedNow(world, caster) ? 30 : null),
      target: { kind: "self" },
      ranks: { pointsPerRank: 3, maxRank: 2 },
      resolve: (ctx) => {
        const t = tier(E_TIERS, ctx.rank);
        const scrap = scrapOf(ctx.world, ctx.caster.side);
        ctx.shield(ctx.caster, ctx.power({ base: t.base + t.perScrap * scrap, terms: [{ stat: "ap", ratio: t.ap }] }));
        ctx.caster.stacks[BURN] = t.burn;
        ctx.status(ctx.caster, magmaShell.id, 1);
      },
    },
    R: {
      id: "cinderclaw.r",
      slot: "R",
      name: "Eruption",
      speed: "normal",
      cost: 60,
      target: { kind: "allEnemies" },
      ranks: { pointsPerRank: 1, maxRank: 1 },
      resolve: (ctx) => {
        const t = tier(R_TIERS, ctx.rank);
        const milled = millSkills(ctx.world, ctx.caster.side, t.mill);
        ctx.log(`Eruption quăng ${milled.length} lá chiêu xuống mộ`);
        const scrap = scrapOf(ctx.world, ctx.caster.side);
        for (const target of ctx.targets) {
          ctx.deal(target, ctx.power({ base: t.base + t.perScrap * scrap, terms: [{ stat: "ap", ratio: t.ap }] }), "magic");
        }
      },
    },
  },
};
