import { oppositeOf } from "../../engine/cast.ts";
import { applyStatus, hasStatus, isAlive, removeStatus } from "../../engine/combat.ts";
import { activateTrigger } from "../../engine/game.ts";
import { getStatus, type HeroDef, type StatusDef, type TriggerDef, type World } from "../../engine/host.ts";
import { nextId, random } from "../../engine/rng.ts";
import { BALANCE } from "../balance.ts";
import { otherEnemies, targetedNow } from "../targeting.ts";

const B = BALANCE.kaszhra;
/** Stack on the E caster: the turn number (`turnsTaken`) of its last Pounce, and how many Pounces it made that turn. */
const POUNCE_TURN = "kaszhra.pounceTurn";
const POUNCE_COUNT = "kaszhra.pounceCount";

/** Cô Lập: the carrier gets no heal or shield from its allies (engine flag). A debuff, not crowd control. */
export const isolated: StatusDef = { id: "isolated", name: "Cô Lập", blocksAllyHelp: true, harmful: true };

/** Tàng Hình: enemies cannot single-target or basic-attack the carrier; it ends as soon as the carrier deals damage. */
export const stealth: StatusDef = {
  id: "stealth",
  name: "Tàng Hình",
  untargetable: true,
  harmful: false,
  onEvent: (world, carrier, event) => {
    if (event.type !== "damageDealt" || event.source !== carrier) return;
    removeStatus(world, carrier, "stealth");
  },
};

/** A debuff is a status its content labels `harmful`; every other status is a buff. */
const isDebuff = (world: World, id: string): boolean => getStatus(world.host, id).harmful === true;

const LEAF_REAP = "kaszhra.q";

/**
 * Kaszhra, the Leaf Reaper (docs/heroes/kaszhra.md). She Isolates her prey (no help from its allies) and cuts Isolated enemies
 * harder: the passive tries the enemy opposite each turn, E Pounce Isolates any enemy, and R Leaf Veil dodges the link aimed at
 * her, hides her in Stealth and hands her a free Leaf Reap.
 */
/** Trigger id of Isolated Prey (a chain link: it targets the enemy opposite, so the opponent may answer it). */
export const ISOLATED_PREY = "kaszhra.isolatedPrey";

/**
 * Isolated Prey as a trigger link: the prey (the enemy opposite) was chosen in Kaszhra's Standby; at resolution a stealthed
 * prey is revealed and surely Isolated, any other one is Isolated by chance.
 */
export const isolatedPrey: TriggerDef = {
  id: ISOLATED_PREY,
  name: "Isolated Prey",
  resolve: ({ world, carrier, targets }) => {
    const prey = targets[0];
    if (!prey) return;
    if (hasStatus(prey, stealth.id)) {
      removeStatus(world, prey, stealth.id);
      applyStatus(world, prey, isolated.id, B.p6, carrier.uid);
      return;
    }
    const debuffed = prey.statuses.some((s) => isDebuff(world, s.id));
    const buffed = prey.statuses.some((s) => !isDebuff(world, s.id));
    const chance = B.p1 + (prey.shield <= 0 && !buffed ? B.p2 : 0) + (debuffed ? B.p3 : 0);
    if (random(world.state) < chance) {
      applyStatus(world, prey, isolated.id, B.p6, carrier.uid);
      world.state.log.push(`Isolated Prey: ${prey.heroId} bị Cô Lập`);
    }
  },
};

export const kaszhra: HeroDef = {
  id: "kaszhra",
  name: "Kaszhra",
  role: "assassin",
  damageType: "physical",
  stats: { ...B.stats },
  passive: {
    onEvent: (world, carrier, event) => {
      // Trong Standby Phase của bạn: the enemy opposite is chosen now; the roll happens when the link resolves.
      if (event.type !== "standby" || event.side !== carrier.side) return;
      const prey = oppositeOf(world, carrier);
      if (prey) activateTrigger(world, carrier, ISOLATED_PREY, [prey]);
    },
    beforeHitDealt: (_world, carrier, hit) => {
      // Only her basic attacks (skill id null) on an Isolated enemy.
      if (hit.skillId !== null || hit.target.side === carrier.side || !hasStatus(hit.target, isolated.id)) return;
      hit.amount += B.p4 + B.p5 * carrier.base.ad;
    },
  },
  skills: {
    Q: {
      id: LEAF_REAP,
      slot: "Q",
      name: "Leaf Reap",
      speed: "normal",
      cost: B.q0,
      target: { kind: "opposite" },
      resolve: (ctx) => {
        for (const target of ctx.targets) {
          let amount = ctx.power({ base: B.q1, terms: [{ stat: "ad", ratio: B.q2 }] });
          if (hasStatus(target, isolated.id)) amount += ctx.power({ base: B.q3, terms: [{ stat: "ad", ratio: B.q4 }] });
          ctx.deal(target, amount, "physical");
        }
      },
    },
    E: {
      id: "kaszhra.e",
      slot: "E",
      name: "Pounce",
      speed: "normal",
      // At most e4 Pounces per turn for each caster.
      cost: (world, caster) => {
        const turn = world.state.players[caster.side].turnsTaken;
        return caster.stacks[POUNCE_TURN] === turn && (caster.stacks[POUNCE_COUNT] ?? 0) >= B.e4 ? null : B.e0;
      },
      target: { kind: "oneEnemy" },
      resolve: (ctx) => {
        const turn = ctx.world.state.players[ctx.caster.side].turnsTaken;
        const count = ctx.caster.stacks[POUNCE_TURN] === turn ? (ctx.caster.stacks[POUNCE_COUNT] ?? 0) : 0;
        ctx.caster.stacks[POUNCE_TURN] = turn;
        ctx.caster.stacks[POUNCE_COUNT] = count + 1;
        for (const target of ctx.targets) {
          ctx.status(target, isolated.id, B.e3);
          ctx.deal(target, ctx.power({ base: B.e1, terms: [{ stat: "ad", ratio: B.e2 }] }), "physical");
        }
      },
    },
    R: {
      id: "kaszhra.r",
      slot: "R",
      name: "Leaf Veil",
      speed: "quick",
      // Kaszhra plays it only when she is targeted; a borrowed caster (Mirri's Copycat) may cast it anytime.
      cost: (world, caster) => (caster.heroId === "kaszhra" && !targetedNow(world, caster) ? null : B.r0),
      target: { kind: "self" },
      resolve: (ctx) => {
        const { world, caster } = ctx;
        // Dodge: she leaves the targets of the link she answers; anyone else it aims at is still hit.
        ctx.answer({ damageScale: 1, reflect: 0, exclude: [caster.uid] });
        ctx.status(caster, stealth.id, B.r1);
        const prey = ctx.opposite(caster) ?? otherEnemies(world, caster, caster, 1)[0] ?? null;
        if (prey && isAlive(prey)) ctx.status(prey, isolated.id, B.r2);
        const player = world.state.players[caster.side];
        player.hand.push({
          cid: nextId(world.state, "c"),
          kind: "skill",
          skillId: LEAF_REAP,
          heroId: caster.heroId,
          temp: true,
          discount: B.q0 - B.r3,
        });
        ctx.log(`Leaf Veil: ${caster.heroId} lặn vào lá`);
        // Her own R card skips the graveyard and goes back into the top r4 cards of her deck.
        if (ctx.origin !== "own" || caster.heroId !== "kaszhra") return;
        const card = [...player.grave].reverse().find((c) => c.kind === "skill" && c.skillId === ctx.skillId && !c.temp && !c.shell);
        if (!card) return;
        player.grave = player.grave.filter((c) => c !== card);
        const spot = Math.floor(random(world.state) * Math.min(B.r4, player.deck.length + 1));
        player.deck.splice(spot, 0, card);
      },
    },
  },
};
