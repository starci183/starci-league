// Skill text with its formulas worked out for a unit (owner, 2026-11-30: hovering a skill shows the real numbers).
// The synced text (data/skill-text.ts) keeps every formula in braces with the BALANCE numbers already in, e.g.
// "sát thương phép {125 + 50% × Phép}". `explain` evaluates each brace against the caster's stats:
//   full : "181 (125 + 50% × Phép 112)"   (tooltips)
//   short: "181"                           (card text boxes)
// A brace that names something the caster's stats cannot answer (a target's HP, a count on the board) stays as written.
import type { Stats } from "../shared/engine/index";

/** Stat words of the hero sheets and the stats they read. */
const STAT_WORDS: [RegExp, keyof Stats, string][] = [
  [/^Phép$/, "ap", "Phép"],
  [/^Công$/, "ad", "Công"],
  [/^Giáp$/, "armor", "Giáp"],
  [/^Kháng( phép)?$/, "mr", "Kháng"],
  [/^Máu tối đa$/, "maxHp", "Máu tối đa"],
];

/** One term of a sum: a number (a percent is a ratio), optionally times a stat. */
const term = (raw: string, stats: Stats): { value: number; shown: string } | null => {
  const parts = raw.split("×").map((p) => p.trim());
  let value = 1;
  const shown: string[] = [];
  for (const part of parts) {
    const pct = /^(-?\d+(?:[.,]\d+)?)%$/.exec(part);
    const num = /^(-?\d+(?:[.,]\d+)?)$/.exec(part);
    if (pct) {
      value *= Number((pct[1] ?? "0").replace(",", ".")) / 100;
      shown.push(part);
      continue;
    }
    if (num) {
      value *= Number((num[1] ?? "0").replace(",", "."));
      shown.push(part);
      continue;
    }
    const stat = STAT_WORDS.find(([re]) => re.test(part));
    if (!stat) return null;
    const v = Number(stats[stat[1]] ?? 0);
    value *= v;
    shown.push(`${stat[2]} ${Math.round(v)}`);
  }
  return { value, shown: shown.join(" × ") };
};

/** A formula's value for these stats, and the formula with each stat's value written in; null when it cannot be worked out. */
export const evaluateFormula = (expr: string, stats: Stats): { value: number; shown: string } | null => {
  const terms = expr.split("+").map((t) => t.trim()).filter(Boolean);
  let total = 0;
  const shown: string[] = [];
  for (const t of terms) {
    const r = term(t, stats);
    if (!r) return null;
    total += r.value;
    shown.push(r.shown);
  }
  return { value: total, shown: shown.join(" + ") };
};

/**
 * Skill text with its formulas worked out. `full` writes "value (formula)" for formulas that read a stat, `short` only the
 * value; a plain number or percent in braces is written as it is.
 */
export const explain = (text: string | undefined, stats: Stats | null, mode: "full" | "short" = "full"): string => {
  if (!text) return "";
  return text.replace(/\{([^}]+)\}/g, (_, expr: string) => {
    const r = stats ? evaluateFormula(expr, stats) : null;
    const readsStat = /[^\d\s.,%+×-]/.test(expr);
    if (!r || !readsStat) return expr;
    const value = Math.round(r.value);
    return mode === "short" ? String(value) : `${value} (${r.shown})`;
  });
};
