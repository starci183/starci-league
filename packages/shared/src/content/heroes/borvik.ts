import { applyStatus, isAlive, removeStatus } from "../../engine/combat.ts";
import type { HeroDef, StatusDef } from "../../engine/host.ts";
import type { Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";
import { aimedAtSide, topLinkIsSingleTarget } from "../targeting.ts";

const B = BALANCE.borvik;
/** Status on an enemy: Borvik's Frostmark. `sourceUid` is whoever placed it, so a thief's mark helps the thief's allies. */
export const FROSTMARK = "borvik.frostmark";
/** Stack on Borvik: Twin Armor, each adding armor and magic resist. No cap. */
export const TWIN_ARMOR = "borvik.twinArmor";

/** Twin Armor only grows on Borvik himself (borrow rule 4); armor and MR grow with it. */
const gainTwinArmor = (unit: Unit, amount: number): void => {
  if (unit.heroId !== "borvik" || amount <= 0) return;
  unit.stacks[TWIN_ARMOR] = (unit.stacks[TWIN_ARMOR] ?? 0) + amount;
  unit.base.armor += B.p4 * amount;
  unit.base.mr += B.p4 * amount;
};

/**
 * Dấu Băng: when an ally of the unit that placed it (not that unit itself) hits the carrier, the carrier is Stunned and the
 * mark is consumed; Borvik gains Twin Armor when the mark was his. The hook lives on the carrier, so it still works after the
 * placer has died. Flagged as crowd control: a recycled Glacier Toss does not place it.
 */
export const frostmark: StatusDef = {
  id: FROSTMARK,
  name: "Dấu Băng",
  crowdControl: true,
  harmful: true,
  onEvent: (world, carrier, event) => {
    if (event.type !== "damageDealt" || event.target !== carrier || !event.source) return;
    const mark = carrier.statuses.find((s) => s.id === FROSTMARK);
    if (!mark) return;
    const placer = world.state.units.find((u) => u.uid === mark.sourceUid);
    if (!placer || event.source === placer || event.source.side !== placer.side) return;
    removeStatus(world, carrier, FROSTMARK, mark.sourceUid);
    if (isAlive(carrier)) applyStatus(world, carrier, "stun", B.p1, event.source.uid);
    gainTwinArmor(placer, B.p2);
    world.state.log.push(`Dấu Băng vỡ: ${carrier.heroId} bị Choáng`);
  },
};

/**
 * Borvik, the Glacier Bear (docs/heroes/borvik.md). Q marks an enemy so an ally's hit Stuns it, E pulls a link aimed at one
 * other ally onto Borvik at 60% with a shield, every enemy basic attack on him adds Twin Armor, R Stuns every enemy.
 */
export const borvik: HeroDef = {
  id: "borvik",
  name: "Borvik",
  role: "tank",
  damageType: "magic",
  stats: { ...B.stats },
  passive: {
    onEvent: (_world, carrier, event) => {
      if (event.type === "basicAttack" && event.target === carrier && event.attacker.side !== carrier.side) gainTwinArmor(carrier, B.p3);
    },
    onDeath: (_world, carrier) => {
      const stacks = carrier.stacks[TWIN_ARMOR] ?? 0;
      const lost = Math.floor(stacks * B.p5);
      carrier.stacks[TWIN_ARMOR] = stacks - lost;
      carrier.base.armor -= B.p4 * lost;
      carrier.base.mr -= B.p4 * lost;
    },
  },
  skills: {
    Q: {
      id: "borvik.q",
      slot: "Q",
      name: "Glacier Toss",
      speed: "normal",
      cost: B.q0,
      target: { kind: "oneEnemy" },
      resolve: (ctx) => {
        for (const target of ctx.targets) {
          ctx.deal(target, ctx.power({ base: B.q1, terms: [{ stat: "maxHp", ratio: B.q2 }] }), "magic");
          if (isAlive(target)) ctx.status(target, FROSTMARK, B.q3);
        }
      },
    },
    E: {
      id: "borvik.e",
      slot: "E",
      name: "Bulwark",
      speed: "quick",
      // Only as an answer to an enemy link that selects exactly one champion, and that champion is another ally.
      cost: (world, caster) => {
        if (!topLinkIsSingleTarget(world)) return null;
        const aimed = aimedAtSide(world, caster.side);
        return aimed.length === 1 && aimed[0] !== caster ? B.e0 : null;
      },
      target: { kind: "self" },
      resolve: (ctx) => {
        ctx.answer({ damageScale: B.e1, reflect: 0, redirect: true });
        gainTwinArmor(ctx.caster, B.e5);
        ctx.shield(
          ctx.caster,
          ctx.power({ base: B.e2, terms: [{ stat: "maxHp", ratio: B.e3 }, { stat: "armor", ratio: B.e4 }] }),
        );
        ctx.log(`Bulwark: ${ctx.caster.heroId} nhận thay đòn, chịu ${Math.round(B.e1 * 100)}%`);
      },
    },
    R: {
      id: "borvik.r",
      slot: "R",
      name: "Avalanche",
      speed: "normal",
      cost: B.r0,
      target: { kind: "allEnemies" },
      resolve: (ctx) => {
        const opposite = ctx.opposite(ctx.caster);
        for (const target of ctx.targets) {
          ctx.deal(target, ctx.power({ base: B.r1, terms: [{ stat: "maxHp", ratio: B.r2 }] }), "magic");
          ctx.status(target, "stun", target === opposite ? B.r3 : B.r4);
        }
      },
    },
  },
};
