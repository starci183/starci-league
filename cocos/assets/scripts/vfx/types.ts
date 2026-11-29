// The shapes every VFX file shares: a hero's palette, one play of an effect (VfxCtx) and one engine hit (Hop).
// The rules of how to use them are in docs/VFX.md.
import type { Node } from "cc";
import type { Pt } from "./particles";

export type { Pt } from "./particles";

/** A hero's colours (docs/VFX.md, "Bảng màu"): near-white core, main hue, dark deep hue, accent, optional dust. */
export interface Palette {
  /** The brightest, near white, tinted toward the main hue. */
  core: number;
  /** The hero's main hue: the body of every effect. */
  main: number;
  /** A darker shade: outer haze, dark rim. */
  deep: number;
  /** The secondary hue: sparks, rim light, small details. */
  accent: number;
  /** Colours of the dust that drifts away (default: accent, main, white). */
  dust?: number[];
}

/** One hit, heal or shield the engine applied, in engine order: from where (the caster, or the unit it bounced from) to where. */
export interface Hop {
  from: Pt;
  to: Pt;
  kind: "heal" | "shield" | "damage";
  crit?: boolean;
}

/** The five lane points of each row as seen by the caster (index = lane 0..4), so an area effect covers the real slots. */
export interface Rows {
  ally: Pt[];
  foe: Pt[];
}

/**
 * What an effect needs to know beyond points, for the special forms of docs/VFX.md (section "Dạng đặc biệt"). Every field is
 * optional: an effect falls back to its plain form when a field is missing.
 */
export interface VfxMeta {
  /** A named form of the skill: Pyrra "rattler" | "cannon", Sangrath "demon"... */
  form?: string;
  /** Mana spent on a chosen-cost skill (Aurelle R). */
  spend?: number;
  /** How many things the skill moved: cards burned (Mordrek), daggers... */
  count?: number;
  /** The hero whose skill this really is: Clasp's stolen card, Mirri's copy, a Shell another hero casts. */
  owner?: string;
  /** A hero that swaps places with the caster (swap.ts draws its card sliding). */
  allyHero?: string;
  /** The skill resolves as a Quick answer on the chain: the caller already played motifs.quickRing on the caster. */
  answer?: boolean;
}

/** One play of an effect. */
export interface VfxCtx {
  /** The node the effect draws into (a full-screen layer above the board). */
  layer: Node;
  /** The caster's slot centre. */
  from: Pt;
  /** The targets the engine chose, in engine order; empty for a skill with no target. */
  to: Pt[];
  /** The caster's hero id. */
  hero: string;
  /** The hero's palette (palettes.ts); a form may pick another with paletteOf(hero, form). */
  palette: Palette;
  /** 1 for basic, P, Q, E; about 1.6 for R (tone.ts). */
  power: number;
  /** Both rows of the board, lane by lane. */
  rows: Rows;
  /** Hit i (0, 1, 2...) lands now: the caller shows that hit's number and HP change inside this callback. */
  onBeat?: (i: number) => void;
  /** The real path of every hit in engine order; when present, hit i follows hops[i] and calls onBeat(i). */
  hops?: Hop[];
  meta?: VfxMeta;
}

/** An effect resolves when its last hit has landed (the tail keeps running in the background). */
export type SkillEffect = (ctx: VfxCtx) => Promise<void>;
