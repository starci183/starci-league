import type { Origin, Unit } from "./types.ts";
import { RULES } from "./rules.ts";

/** A stat a formula term can scale on. `target*` reads the unit being hit, the rest read the caster. */
export type ScaleStat = "ad" | "ap" | "maxHp" | "missingHp" | "armor" | "mr" | "targetMaxHp" | "targetMissingHp" | "targetHp";

/** A scaling formula: `base + Σ ratio × stat`, for example Valbrand Q `20 + 90% AD`. */
export type Formula = { base: number; terms?: { stat: ScaleStat; ratio: number }[] };

/** A formula with only a base value. */
export const flat = (base: number): Formula => ({ base });

/** The caster's effective AD and AP (base stats; items add to these once items exist). */
export const casterPower = (caster: Unit) => ({ ad: caster.base.ad, ap: caster.base.ap });

/**
 * The caster's adaptive power: the larger of AD and AP. A borrowed skill reads every AD and AP term as this value,
 * so a mage copying a fighter's AD skill scales on her own strength (docs/ENGINE.md, borrow rule 1).
 */
export const adaptivePower = (caster: Unit): number => {
  const { ad, ap } = casterPower(caster);
  return Math.max(ad, ap);
};

/**
 * Evaluates a formula for a caster, a target and a cast origin.
 * Own casts read AD and AP as written; copied and stolen casts read both as the caster's adaptive power.
 */
export const evaluate = (formula: Formula, caster: Unit, target: Unit | null, origin: Origin): number => {
  const borrowed = origin !== "own" && RULES.borrowAdaptive;
  const { ad, ap } = casterPower(caster);
  const read = (stat: ScaleStat): number => {
    switch (stat) {
      case "ad":
        return borrowed ? adaptivePower(caster) : ad;
      case "ap":
        return borrowed ? adaptivePower(caster) : ap;
      case "maxHp":
        return caster.base.maxHp;
      case "missingHp":
        return caster.base.maxHp - caster.hp;
      case "armor":
        return caster.base.armor;
      case "mr":
        return caster.base.mr;
      case "targetMaxHp":
        return target?.base.maxHp ?? 0;
      case "targetMissingHp":
        return target ? target.base.maxHp - target.hp : 0;
      case "targetHp":
        return target?.hp ?? 0;
    }
  };
  return formula.base + (formula.terms ?? []).reduce((sum, term) => sum + term.ratio * read(term.stat), 0);
};
