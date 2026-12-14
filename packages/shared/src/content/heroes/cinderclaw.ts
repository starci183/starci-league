import { dealDamage, isAlive, mitigate } from "../../engine/combat.ts";
import { cardSlots, skillCost } from "../../engine/game.ts";
import type { HeroDef, StatusDef, World } from "../../engine/host.ts";
import { nextId, random, rollCount } from "../../engine/rng.ts";
import type { Card, Side, Unit } from "../../engine/types.ts";
import type { CastContext } from "../../engine/skill.ts";
import { BALANCE } from "../balance.ts";
import { targetedNow } from "../targeting.ts";

/** Scrap: the skill cards in a side's graveyard. Read from the graveyard of whoever casts, so any caster's copy works. */
export const scrapOf = (world: World, side: Side): number => world.state.players[side].grave.filter((c) => c.kind === "skill").length;

const BURN_HIT = "cinderclaw.burn";

const B = BALANCE.cinderclaw;

/** Magma Shell: an enemy hit that breaks the carrier's shield burns its source for a share of the shield it broke. */
export const magmaShell: StatusDef = {
  id: "cinderclaw.magma",
  name: "Vỏ Dung Nham",
  harmful: false,
  beforeHitTaken: (world, carrier, hit) => {
    if (!hit.source || hit.source.side === carrier.side || hit.skillId === BURN_HIT || carrier.shield <= 0) return;
    const broken = Math.min(carrier.shield, Math.round(mitigate(carrier, hit.amount, hit.type)));
    const burn = broken * B.e4;
    if (burn <= 0) return;
    world.state.log.push(`Vỏ Dung Nham: ${hit.source.heroId} bị bỏng ${Math.round(burn)}`);
    dealDamage(world, carrier, hit.source, burn, "magic", BURN_HIT);
  },
};

/**
 * Creates `count` new skill cards straight in a side's graveyard (owner, 2026-12-05: decks hold no skill cards since 2026-12-02,
 * so "vứt chiêu xuống mộ" makes the cards). Each card is a card slot (Q, E or R, `cardSlots`) of one of the side's own heroes
 * on the board, alive or dead; a hero+slot pair the graveyard does not hold yet is preferred (random among those), else any
 * pair at random. Returns the cards made (none when the side has no hero with a card slot).
 */
export const fillGrave = (world: World, side: Side, count: number): Card[] => {
  const player = world.state.players[side];
  // Every hero+slot pair of the side: each hero on the board once (a dead unit still counts), tokens left out.
  const heroIds = [...new Set(world.state.units.filter((u) => u.side === side && !u.token).map((u) => u.heroId))];
  const pairs = heroIds.flatMap((heroId) => {
    const hero = world.host.heroes.get(heroId);
    return hero ? cardSlots(hero).map((slot) => ({ heroId, skillId: hero.skills[slot].id })) : [];
  });
  const made: Card[] = [];
  for (let i = 0; i < count && pairs.length > 0; i++) {
    // Re-read the graveyard each time, so the cards of one cast spread over pairs still missing.
    const inGrave = new Set(player.grave.flatMap((c) => (c.kind === "skill" ? [c.skillId] : [])));
    const fresh = pairs.filter((p) => !inGrave.has(p.skillId));
    const pool = fresh.length > 0 ? fresh : pairs;
    const pair = pool[Math.floor(random(world.state) * pool.length)] as (typeof pairs)[number];
    const card: Card = { cid: nextId(world.state, "c"), kind: "skill", skillId: pair.skillId, heroId: pair.heroId };
    player.grave.push(card);
    made.push(card);
  }
  return made;
};

/**
 * Q, E and R's opening (owner, 2026-12-05): creates `count` skill cards (X,Y, `rollCount`) in the caster's side's graveyard
 * with `fillGrave` and logs it. The caster's side, so a copy (Mirri) or a steal (Clasp) fills its own graveyard with its own
 * team's skills.
 */
export const fillGraveFor = (ctx: CastContext, count: number, name: string): Card[] => {
  const made = fillGrave(ctx.world, ctx.caster.side, rollCount(ctx.world.state, count));
  ctx.log(`${name} vứt ${made.length} lá chiêu xuống mộ`);
  return made;
};

/**
 * The Shell options of a side (passive Scrap Shell, owner 2026-12-05): the Q and E skill cards in its graveyard (never an R,
 * owner 2026-11-30), one card per skill, best first: the most expensive skill (its cost for this caster now, a cost that cannot
 * be paid now counts 0), then E before Q, then by skill id. Ids are graveyard card ids; the Draw Phase skill pile takes the first (no choice since 2026-12-10).
 */
export const shellOptions = (world: World, unit: Unit): string[] => {
  const seen = new Set<string>();
  const rows: { cid: string; cost: number; slot: string; skillId: string }[] = [];
  for (const card of world.state.players[unit.side].grave) {
    if (card.kind !== "skill" || seen.has(card.skillId)) continue;
    const skill = world.host.skills.get(card.skillId);
    if (!skill || (skill.slot !== "Q" && skill.slot !== "E")) continue;
    seen.add(card.skillId);
    rows.push({ cid: card.cid, cost: skillCost(world, skill, unit) ?? 0, slot: skill.slot, skillId: card.skillId });
  }
  rows.sort((a, b) => b.cost - a.cost || (a.slot === b.slot ? 0 : a.slot === "E" ? -1 : 1) || a.skillId.localeCompare(b.skillId));
  return rows.map((r) => r.cid);
};

/**
 * Takes the graveyard card `cid` into the hand as a Shell: a new lasting skill card of that skill, cast by Cinderclaw
 * (`shell: true`, cost − p1, floored at 0, origin "recycled": no crowd control, × `shellPower`). The graveyard card leaves
 * the graveyard (1 Scrap less); the Shell vanishes after use and never goes back.
 */
const takeShell = (world: World, unit: Unit, cid: string): void => {
  const player = world.state.players[unit.side];
  const picked = player.grave.find((c) => c.cid === cid);
  if (!picked || picked.kind !== "skill") return;
  player.grave = player.grave.filter((c) => c !== picked);
  player.hand.push({ cid: nextId(world.state, "c"), kind: "skill", skillId: picked.skillId, heroId: unit.heroId, shell: true, discount: B.p1 });
  world.state.log.push(`Cinderclaw nhặt Vỏ: ${picked.skillId}`);
};

/** A Shell's multiplier (owner, 2026-12-05): 1 + p2 × Scrap of the caster's side, read when the Shell resolves. */
export const shellPower = (world: World, caster: Unit): number => 1 + B.p2 * scrapOf(world, caster.side);

/**
 * Cinderclaw, the Scrap Hermit (docs/heroes/cinderclaw.md). A graveyard mage: every skill card in his side's graveyard is
 * Scrap that strengthens his skills; his Draw Phase skill-pile card takes the best graveyard Q/E as a Shell (cast as `recycled`:
 * cheaper, no crowd control, stronger with Scrap) instead of a new card; Q and E create 1 skill card and R 3 of his
 * side's own heroes straight in its graveyard before they act (owner, 2026-12-05).
 */
export const cinderclaw: HeroDef = {
  id: "cinderclaw",
  name: "Cinderclaw",
  role: "mage",
  damageType: "magic",
  stats: { ...B.stats },
  // Scrap Shell: his Draw Phase skill-pile card takes the best graveyard Q/E as a Shell instead of a new card (none there = the normal
  // roll), and his recycled casts are scaled by Scrap. The old once-a-turn "Nhặt Vỏ" action is gone (owner, 2026-12-05).
  drawPick: { options: shellOptions, take: takeShell },
  recycledPower: shellPower,
  skills: {
    Q: {
      id: "cinderclaw.q",
      slot: "Q",
      name: "Ống Lửa",
      speed: "normal",
      cost: B.q0,
      target: { kind: "upToEnemies", count: B.q1 },
      resolve: (ctx) => {
        // Creates q5 skill cards (X,Y) in the caster's side's graveyard first; Scrap is counted after them.
        fillGraveFor(ctx, B.q5, "Ống Lửa");
        const scrap = scrapOf(ctx.world, ctx.caster.side);
        for (const target of ctx.targets) {
          ctx.deal(target, ctx.power({ base: B.q2 + B.q4 * scrap, terms: [{ stat: "ap", ratio: B.q3 }] }), "magic");
        }
      },
    },
    E: {
      id: "cinderclaw.e",
      slot: "E",
      name: "Vỏ Dung Nham",
      speed: "quick",
      cost: (world, caster) => (targetedNow(world, caster) ? B.e0 : null),
      target: { kind: "self" },
      resolve: (ctx) => {
        // Creates e5 skill cards (X,Y) in the graveyard first; Scrap is counted after them (the E card just played is already there).
        fillGraveFor(ctx, B.e5, "Vỏ Dung Nham");
        const scrap = scrapOf(ctx.world, ctx.caster.side);
        ctx.shield(ctx.caster, ctx.power({ base: B.e1 + B.e3 * scrap, terms: [{ stat: "ap", ratio: B.e2 }] }));
        ctx.status(ctx.caster, magmaShell.id, 1);
      },
    },
    R: {
      id: "cinderclaw.r",
      slot: "R",
      name: "Phun Trào",
      speed: "normal",
      cost: B.r0,
      target: { kind: "allEnemies" },
      resolve: (ctx) => {
        // Creates r1 skill cards (X,Y) in the graveyard first; Scrap is counted after them.
        fillGraveFor(ctx, B.r1, "Phun Trào");
        const scrap = scrapOf(ctx.world, ctx.caster.side);
        for (const target of ctx.targets) {
          ctx.deal(target, ctx.power({ base: B.r2 + B.r4 * scrap, terms: [{ stat: "ap", ratio: B.r3 }] }), "magic");
        }
      },
    },
  },
};
