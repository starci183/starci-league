import { pickTargets } from "../../engine/cast.ts";
import { dealDamage, isAlive, mitigate } from "../../engine/combat.ts";
import { RuleError } from "../../engine/game.ts";
import type { HeroDef, StatusDef, World } from "../../engine/host.ts";
import { nextId, random, rollCount } from "../../engine/rng.ts";
import type { Card, Side, Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";

/** Scrap: the skill cards in a side's graveyard. Read from the graveyard of whoever casts, so any caster's copy works. */
export const scrapOf = (world: World, side: Side): number => world.state.players[side].grave.filter((c) => c.kind === "skill").length;

/** Stack on Cinderclaw: the turn number (`turnsTaken`) of his last Shell pick, for the once-per-turn limit. */
const SHELL_TURN = "cinderclaw.shellTurn";
const BURN_HIT = "cinderclaw.burn";

const B = BALANCE.cinderclaw;

/** Magma Shell: an enemy hit that breaks the carrier's shield burns its source for a share of the shield it broke. */
export const magmaShell: StatusDef = {
  id: "cinderclaw.magma",
  name: "Magma Shell",
  beforeHitTaken: (world, carrier, hit) => {
    if (!hit.source || hit.source.side === carrier.side || hit.skillId === BURN_HIT || carrier.shield <= 0) return;
    const broken = Math.min(carrier.shield, Math.round(mitigate(carrier, hit.amount, hit.type)));
    const burn = broken * B.e4;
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
  stats: { ...B.stats },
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
        player.hand.push({ cid: nextId(world.state, "c"), kind: "skill", skillId: picked.skillId, heroId: unit.heroId, shell: true, discount: B.p1 });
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
      cost: B.q0,
      target: { kind: "upToEnemies", count: B.q1 },
      resolve: (ctx) => {
        const scrap = scrapOf(ctx.world, ctx.caster.side);
        for (const target of ctx.targets) {
          ctx.deal(target, ctx.power({ base: B.q2 + B.q4 * scrap, terms: [{ stat: "ap", ratio: B.q3 }] }), "magic");
        }
      },
    },
    E: {
      id: "cinderclaw.e",
      slot: "E",
      name: "Magma Shell",
      speed: "quick",
      cost: (world, caster) => (targetedNow(world, caster) ? B.e0 : null),
      target: { kind: "self" },
      resolve: (ctx) => {
        const scrap = scrapOf(ctx.world, ctx.caster.side);
        ctx.shield(ctx.caster, ctx.power({ base: B.e1 + B.e3 * scrap, terms: [{ stat: "ap", ratio: B.e2 }] }));
        ctx.status(ctx.caster, magmaShell.id, 1);
      },
    },
    R: {
      id: "cinderclaw.r",
      slot: "R",
      name: "Eruption",
      speed: "normal",
      cost: B.r0,
      target: { kind: "allEnemies" },
      resolve: (ctx) => {
        const milled = millSkills(ctx.world, ctx.caster.side, rollCount(ctx.world.state, B.r1));
        ctx.log(`Eruption quăng ${milled.length} lá chiêu xuống mộ`);
        const scrap = scrapOf(ctx.world, ctx.caster.side);
        for (const target of ctx.targets) {
          ctx.deal(target, ctx.power({ base: B.r2 + B.r4 * scrap, terms: [{ stat: "ap", ratio: B.r3 }] }), "magic");
        }
      },
    },
  },
};
