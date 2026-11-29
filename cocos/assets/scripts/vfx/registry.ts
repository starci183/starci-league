// VFX per skill: EVERY slot (a hero's P, Q, E, R and basic attack) has its own effect, looked up by key. A hero file calls
// registerSkillVfx(key, effect) for its slots; a slot without one plays the default (a palette bolt and the standard
// impact, one beat per target), so the game never waits on a missing effect. Callers only use playSkill.
import type { Node } from "cc";
import { bolt, impact } from "./kit";
import { paletteOf } from "./palettes";
import { powerOf } from "./tone";
import type { Hop, Rows, SkillEffect, VfxCtx, VfxMeta } from "./types";

export type { Hop, Pt, Rows, SkillEffect, VfxCtx, VfxMeta } from "./types";

export type Slot = "p" | "q" | "e" | "r";

/** The key of a skill slot: "<hero>_<p|q|e|r>". */
export const skillKey = (hero: string, slot: string): string => `${hero}_${slot.toLowerCase()}`;
/** The key of a hero's basic attack: "basic_<hero>". */
export const basicKey = (hero: string): string => `basic_${hero}`;

const REGISTRY = new Map<string, SkillEffect>();
const LABELS = new Map<string, string>();

/**
 * Registers the effect of one key; a second registration of the same key replaces the first. An extra key of a hero
 * ("<hero>_<name>" besides p/q/e/r, e.g. "lirien_reflect", "malus_guardian") passes a Vietnamese `label` for the gallery.
 */
export const registerSkillVfx = (key: string, fx: SkillEffect, label?: string): void => {
  REGISTRY.set(key, fx);
  if (label) LABELS.set(key, label);
};

/** The extra keys a hero file registered with a label, as [key, label]. */
export const extraKeys = (hero: string): [string, string][] => [...LABELS].filter(([key]) => key.startsWith(`${hero}_`) && !/_[pqer]$/.test(key));

/** The default effect: one palette bolt per hop (or per target), the standard impact and its beat on contact. */
export const defaultEffect: SkillEffect = async (ctx) => {
  const hops: Hop[] = ctx.hops ?? (ctx.to.length ? ctx.to : [ctx.from]).map((to) => ({ from: ctx.from, to, kind: "damage" as const }));
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    if (Math.hypot(h.to.x - h.from.x, h.to.y - h.from.y) > 20) await bolt(ctx.layer, h.from, h.to, ctx.palette, 0.28, 12 * ctx.power);
    impact(ctx.layer, h.to, ctx.palette, ctx.power, h.from);
    ctx.onBeat?.(i);
  }
};

/** The effect of a key; the default when no hero file registered it. */
export const effectOf = (key: string): SkillEffect => REGISTRY.get(key) ?? defaultEffect;

/** Whether a hero file registered its own effect for this key. */
export const hasCustom = (key: string): boolean => REGISTRY.has(key);

/** The slot of a key ("p" | "q" | "e" | "r" | "basic"). */
const slotOf = (key: string): string => (key.startsWith("basic_") ? "basic" : key.slice(key.lastIndexOf("_") + 1));
/** The hero of a key. */
const heroOf = (key: string): string => (key.startsWith("basic_") ? key.slice(6) : key.slice(0, key.lastIndexOf("_")));

export type PlayOptions = { onBeat?: (i: number) => void; hops?: Hop[]; meta?: VfxMeta };

/**
 * Plays the effect of `key` from `from` to `to`. The palette and power follow the key (R is stronger); `meta.form` picks a
 * form palette. A failing effect never blocks the caller: it resolves, and every beat it skipped is still reported.
 */
export const playSkill = async (layer: Node, key: string, from: VfxCtx["from"], to: VfxCtx["to"], rows: Rows, opts: PlayOptions = {}): Promise<void> => {
  const hero = heroOf(key);
  const beats = opts.hops?.length ?? Math.max(1, to.length);
  let reported = -1;
  const ctx: VfxCtx = {
    layer,
    from,
    to,
    hero,
    rows,
    palette: paletteOf(hero, opts.meta?.form),
    power: powerOf(slotOf(key)),
    hops: opts.hops,
    meta: opts.meta,
    onBeat: (i) => {
      reported = Math.max(reported, i);
      opts.onBeat?.(i);
    },
  };
  try {
    await effectOf(key)(ctx);
  } catch (err) {
    console.warn(`[vfx] ${key} failed`, err);
  }
  for (let i = reported + 1; i < beats; i++) opts.onBeat?.(i);
};
