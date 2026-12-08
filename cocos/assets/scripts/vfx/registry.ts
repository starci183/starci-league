// VFX per skill: EVERY slot (a hero's P, Q, E, R and basic attack) has its own effect, looked up by key. A hero file calls
// registerSkillVfx(key, effect) for its slots; a slot without one plays the default (a palette bolt and the standard
// impact, one beat per target), so the game never waits on a missing effect. Callers only use playSkill.
import type { Node } from "cc";
import { bolt, impact } from "./kit";
import { paletteOf } from "./palettes";
import { powerOf } from "./tone";
import { anchorsFor } from "./types";
import type { Hop, Pt, Rows, SkillEffect, VfxCtx, VfxMeta } from "./types";

export type { Hop, Pt, Rows, SkillEffect, VfxCtx, VfxMeta } from "./types";

export type Slot = "p" | "q" | "e" | "r";

/** The key of a skill slot: "<hero>_<p|q|e|r>". */
export const skillKey = (hero: string, slot: string): string => `${hero}_${slot.toLowerCase()}`;
/** The key of a hero's basic attack: "basic_<hero>". */
export const basicKey = (hero: string): string => `basic_${hero}`;

/**
 * Skill keys whose effect plays the link's lane change ITSELF (Brannoch's Timber Hook drags the hooked card to the opposite slot as
 * part of the hit). The board then applies that link's moves silently (no second swap animation) when the first beat lands.
 */
export const SELF_MOVING = new Set<string>();
/** Heroes whose own VFX shows their dodge (owner 2026-12-03): the shared negate motif is skipped when they dodge. */
export const OWN_DODGE = new Set<string>(["noctua", "ravessa", "kaszhra"]);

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
    anchors: anchorsFor((rows.ally[0]?.y ?? 0) <= (rows.foe[0]?.y ?? 0)),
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

/**
 * Hooks played BEFORE a basic attack aimed at a hero (owner 2026-12-03, Noctua R: one discarded card burns before each forced attack).
 * match-fx.ts awaits the target hero's hook with the attacker's slot and the target's slot, then plays the attack itself.
 */
const ATTACKED_HOOKS = new Map<string, (layer: Node, attacker: Pt, target: Pt) => Promise<void>>();
export const setAttackedHook = (hero: string, hook: (layer: Node, attacker: Pt, target: Pt) => Promise<void>): void => {
  ATTACKED_HOOKS.set(hero, hook);
};
export const attackedHook = (hero: string): ((layer: Node, attacker: Pt, target: Pt) => Promise<void>) | undefined => ATTACKED_HOOKS.get(hero);
/**
 * A hero's own dodge (OWN_DODGE, owner 2026-12-05): match-fx awaits it when a link aimed at that hero resolves dodged/negated, with
 * the link's caster slot and the hero's slot now, instead of the shared negate motif.
 */
const DODGE_HOOKS = new Map<string, (layer: Node, attacker: Pt, target: Pt) => Promise<void>>();
export const setDodgeHook = (hero: string, hook: (layer: Node, attacker: Pt, target: Pt) => Promise<void>): void => {
  DODGE_HOOKS.set(hero, hook);
};
export const dodgeHook = (hero: string): ((layer: Node, attacker: Pt, target: Pt) => Promise<void>) | undefined => DODGE_HOOKS.get(hero);

/**
 * Skills that make enemies basic-attack their OWN allies inside their resolve (Velvette Q/R, owner 2026-12-05): the engine emits those
 * forced attacks before the skill's own skillResolved, so match-fx moves the skill in front of them (cause first), passes their hops as
 * `meta.forced`, then plays each forced attack as the attacker's own basic on the target the engine named.
 */
export const LEADS_FORCED = new Set<string>(["velvette_q", "velvette_r"]);
/**
 * Redirect hooks (Velvette P, owner 2026-12-05): match-fx awaits a living hero's hook BEFORE an enemy basic attack that lands on the
 * attacker's own ally with no Quick answer and no forcing skill behind it (a passive turned it), with the attacker's slot, the slot of
 * the unit the engine really hit, and the hook owner's slot.
 */
const REDIRECT_HOOKS = new Map<string, (layer: Node, attacker: Pt, target: Pt, owner: Pt) => Promise<void>>();
export const setRedirectHook = (hero: string, hook: (layer: Node, attacker: Pt, target: Pt, owner: Pt) => Promise<void>): void => {
  REDIRECT_HOOKS.set(hero, hook);
};
export const redirectHook = (hero: string): ((layer: Node, attacker: Pt, target: Pt, owner: Pt) => Promise<void>) | undefined => REDIRECT_HOOKS.get(hero);
