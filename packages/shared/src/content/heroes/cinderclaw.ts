import { dealDamage, isAlive, mitigate } from "../../engine/combat.ts";
import { RuleError } from "../../engine/game.ts";
import type { HeroDef, StatusDef, World } from "../../engine/host.ts";
import { nextId, random, rollCount } from "../../engine/rng.ts";
import type { Card, Side, Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";
import { targetedNow } from "../targeting.ts";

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
  harmful: false,
  beforeHitTaken: (world, carrier, hit) => {
    if (!hit.source || hit.source.side === carrier.side || hit.skillId === BURN_HIT || carrier.shield <= 0) return;
    const broken = Math.min(carrier.shield, Math.round(mitigate(carrier, hit.amount, hit.type)));
    const burn = broken * B.e4;
    if (burn <= 0) return;
    world.state.log.push(`Magma Shell: ${hit.source.heroId} bị bỏng ${Math.round(burn)}`);
    dealDamage(world, carrier, hit.source, burn, "magic", BURN_HIT);
  },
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
      // Every [hand skill card to discard, other Q/E graveyard skill card to pick] pair allowed now.
      options: (world, unit) => {
        const player = world.state.players[unit.side];
        if (unit.stacks[SHELL_TURN] === player.turnsTaken) return [];
        const discards = player.hand.filter((c) => c.kind === "skill" && !c.temp && !c.shell);
        const picks = player.grave.filter((c) => c.kind === "skill" && world.host.skills.get(c.skillId)?.slot !== "R");
        return discards.flatMap((d) => picks.map((g) => [d.cid, g.cid]));
      },
      name: "Nhặt Vỏ",
      // args: [cid of a skill card in hand to discard, cid of another skill card in the graveyard to pick]
      run: (world, unit, [discardCid, graveCid]) => {
        const player = world.state.players[unit.side];
        if (unit.stacks[SHELL_TURN] === player.turnsTaken) throw new RuleError("Lượt này đã nhặt Vỏ");
        const discard = player.hand.find((c) => c.cid === discardCid);
        if (!discard || discard.kind !== "skill" || discard.temp || discard.shell) throw new RuleError("Cần vứt 1 lá chiêu trên tay");
        const picked = player.grave.find((c) => c.cid === graveCid);
        if (!picked || picked.kind !== "skill") throw new RuleError("Cần chọn 1 lá chiêu khác trong mộ");
        // Owner, 2026-11-30: a Shell can never be an ultimate.
        if (world.host.skills.get(picked.skillId)?.slot === "R") throw new RuleError("Không nhặt được chiêu cuối (R)");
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
