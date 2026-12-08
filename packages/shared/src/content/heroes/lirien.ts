import { pickTargets } from "../../engine/cast.ts";
import { dealDamage, isAlive } from "../../engine/combat.ts";
import { getSkill, type HeroDef, type World } from "../../engine/host.ts";
import { rollCount } from "../../engine/rng.ts";
import type { Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";

/** Prisms, stored on the enemy that carries them, so any caster's Shardfall can read them. No cap (owner, 2026-11-29). */
export const PRISM = "lirien.prism";
const B = BALANCE.lirien;
/** Skill id of the passive's extra damage, so it never counts as a new hit. */
const PRISM_HIT = "lirien.passive";

/** Crystal Ward answers a skill that selects exactly one champion, when that champion is on Lirien's side. */
const singleTargetKinds = new Set(["oneEnemy", "opposite", "upToEnemies"]);
const wardable = (world: World, caster: Unit): boolean => {
  const top = world.state.chain.at(-1);
  if (!top || top.attack || top.spell || top.trigger || top.side === caster.side) return false;
  const enemy = world.state.units.find((u) => u.uid === top.casterUid);
  if (!enemy) return false;
  const skill = getSkill(world.host, top.skillId);
  if (!singleTargetKinds.has(skill.target.kind)) return false;
  const chosen = top.targetUids.map((uid) => world.state.units.find((u) => u.uid === uid)).filter((u): u is Unit => !!u && isAlive(u));
  const targets = pickTargets(world, enemy, skill.target, chosen, skill.targetsTokens, true);
  return targets.length === 1 && !targets[0]!.token && targets[0]!.side === caster.side;
};

/**
 * Lirien, the Crystal Queen (docs/heroes/lirien.md). Every time her skills damage an enemy, that hit deals extra damage per
 * Prism the enemy carries, then adds a Prism. Q fires three shards, R scales with Prisms, E answers a skill aimed at one of
 * her champions: the blocked damage returns as separate shards at its caster.
 */
export const lirien: HeroDef = {
  id: "lirien",
  name: "Lirien",
  role: "mage",
  damageType: "magic",
  stats: { ...B.stats },
  passive: {
    onEvent: (world, carrier, event) => {
      // Prism Shatter listens to Lirien's own skill hits (borrow rule 4): a borrowed cast by Lirien counts, Mirri's copy does not.
      if (event.type === "damageDealt" && event.source === carrier && event.amount > 0 && event.skillId !== null && world.host.skills.has(event.skillId)) {
        const target = event.target;
        if (target.token || target.side === carrier.side) return;
        const prisms = target.stacks[PRISM] ?? 0;
        if (prisms > 0 && isAlive(target)) {
          dealDamage(world, carrier, target, B.p1 * prisms, "magic", PRISM_HIT);
        }
        if (isAlive(target)) target.stacks[PRISM] = prisms + 1;
      }
      // A carrier that dies loses its Prisms.
      if (event.type === "unitDied" && event.unit.side !== carrier.side) event.unit.stacks[PRISM] = 0;
    },
  },
  skills: {
    Q: {
      id: "lirien.q",
      slot: "Q",
      name: "Mũi Pha Lê",
      speed: "normal",
      cost: B.q0,
      target: { kind: "oneEnemy" },
      resolve: (ctx) => {
        for (const target of ctx.targets) {
          const shards = rollCount(ctx.world.state, B.q1);
          for (let shard = 0; shard < shards && isAlive(target); shard++) {
            ctx.deal(target, ctx.power({ base: B.q2, terms: [{ stat: "ap", ratio: B.q3 }] }), "magic");
          }
        }
      },
    },
    E: {
      id: "lirien.e",
      slot: "E",
      name: "Khiên Pha Lê",
      speed: "quick",
      // Owner, 2026-11-29: only as an answer to an enemy skill that selects one champion of Lirien's side.
      cost: (world, caster) => (wardable(world, caster) ? B.e0 : null),
      target: { kind: "self" },
      resolve: (ctx) => {
        const shards = rollCount(ctx.world.state, B.e2);
        ctx.answer({ damageScale: B.e1, reflect: 0, reflectShards: shards });
        ctx.log(`Khiên Pha Lê: phần sát thương bị chặn sẽ trở lại thành ${shards} mảnh pha lê`);
      },
    },
    R: {
      id: "lirien.r",
      slot: "R",
      name: "Mưa Pha Lê",
      speed: "normal",
      cost: B.r0,
      target: { kind: "allEnemies" },
      resolve: (ctx) => {
        for (const target of ctx.targets) {
          const prisms = target.stacks[PRISM] ?? 0;
          ctx.deal(target, ctx.power({ base: B.r1 + B.r3 * prisms, terms: [{ stat: "ap", ratio: B.r2 }] }), "magic");
        }
      },
    },
  },
};
