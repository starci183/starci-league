import { isAlive, log } from "../../engine/combat.ts";
import type { HeroDef, Hit, StatusDef, World } from "../../engine/host.ts";
import { random } from "../../engine/rng.ts";
import type { Unit } from "../../engine/types.ts";
import { BLIND } from "../base.ts";
import { BALANCE } from "../balance.ts";

const B = BALANCE.noctua;
/** Status id of Bị Chiếu (was "Soi", renamed: "Soi N" is a deck keyword). */
export const LIT = "lit";

/** Whether `source` holds a Bị Chiếu entry on `target`. */
const litBy = (target: Unit, source: Unit): boolean => target.statuses.some((s) => s.id === LIT && s.sourceUid === source.uid);

/** Whether the unit is Lit by anyone (Needle Thrust reads the mark whoever put it there). */
export const isLit = (unit: Unit): boolean => unit.statuses.some((s) => s.id === LIT);

// A target lit by two lighters carries two entries, so the engine calls the hook once per entry: amplify each hit once.
const ampedHits = new WeakSet<Hit>();

/**
 * Bị Chiếu (docs/heroes/noctua.md). It sits on the target and names its lighter (`sourceUid`): the target takes e1 more from
 * that lighter only. Each lighter keeps its own entry, so Noctua and a thief of the E card both get their bonus.
 */
export const lit: StatusDef = {
  id: LIT,
  name: "Bị Chiếu",
  beforeHitTaken: (_world, carrier, hit) => {
    if (!hit.source || ampedHits.has(hit) || !litBy(carrier, hit.source)) return;
    ampedHits.add(hit);
    hit.amount *= 1 + B.e1;
  },
};

/** Lights `target` for `source` for `turns` of the target's side; refreshes the lighter's own entry, keeps the others. */
const applyLit = (world: World, source: Unit, target: Unit, turns: number): void => {
  if (!isAlive(target)) return;
  target.statuses = target.statuses.filter((s) => !(s.id === LIT && s.sourceUid === source.uid));
  target.statuses.push({ id: LIT, turns, sourceUid: source.uid });
  log(world, `${target.heroId} bị Chiếu bởi ${source.heroId}`);
};

/**
 * Noctua, the Moth Lantern (docs/heroes/noctua.md). A fighter who is hard to hit: enemy basic hits on her miss p1 of the time;
 * E lights one enemy so it takes more from her and powers up Q; R blinds every enemy's next basic attack.
 */
export const noctua: HeroDef = {
  id: "noctua",
  name: "Noctua",
  role: "fighter",
  damageType: "physical",
  stats: { ...B.stats },
  passive: {
    // Owl Eyes: each enemy basic hit (a hit without a skill id) on Noctua misses with chance p1, on the seeded generator.
    beforeHitTaken: (world, carrier, hit) => {
      if (hit.cancelled || hit.skillId !== null || !hit.source || hit.source.side === carrier.side) return;
      if (random(world.state) >= B.p1) return;
      hit.cancelled = true;
      log(world, `${hit.source.heroId} đánh trượt ${carrier.heroId} (Owl Eyes)`);
    },
  },
  skills: {
    Q: {
      id: "noctua.q",
      slot: "Q",
      name: "Needle Thrust",
      speed: "normal",
      cost: B.q0,
      target: { kind: "oneEnemy" },
      resolve: (ctx) => {
        for (const target of ctx.targets) {
          const bonus = isLit(target) ? B.q3 : 0;
          ctx.deal(target, ctx.power({ base: B.q1, terms: [{ stat: "ad", ratio: B.q2 + bonus }] }), "physical");
        }
      },
    },
    E: {
      id: "noctua.e",
      slot: "E",
      name: "Lantern Lure",
      speed: "normal",
      cost: B.e0,
      target: { kind: "oneEnemy" },
      resolve: (ctx) => {
        for (const target of ctx.targets) applyLit(ctx.world, ctx.caster, target, B.e2);
      },
    },
    R: {
      id: "noctua.r",
      slot: "R",
      name: "Moth Swarm",
      speed: "normal",
      cost: B.r0,
      target: { kind: "allEnemies" },
      resolve: (ctx) => {
        // Blind is crowd control: ctx.status drops it on a recycled cast.
        for (const target of ctx.targets) ctx.status(target, BLIND, B.r1);
      },
    },
  },
};
