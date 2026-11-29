// THE shared intensity of every hero's VFX: helpers.ts and kit.ts emit through here, so every hero has the same density,
// brightness, size caps and ultimate factor. To make the whole game bolder or calmer, change VFX_STD, never a hero file.
import type { EmitOpts } from "./particles";
import type { VfxCtx } from "./types";

export const VFX_STD = {
  /** Particle count factor of bursts and streams. */
  count: 1,
  /** Size and opacity of glows. */
  glow: 1,
  glowAlpha: 1,
  /** Size and opacity of rings. */
  ring: 1,
  ringAlpha: 1,
  /** Time factor of waits and sweeps. */
  time: 1,
  /** Size cap per particle kind (px): nothing big enough to hide a card's portrait (docs/VFX.md, "Cỡ"). */
  cap: { glow: 230, ring: 340, blade: 140, dot: 30 } as Record<string, number>,
  /** ctx.power of an ultimate (R); every other slot is 1. */
  ultimate: 1.6,
};

/** The power of a slot: R is VFX_STD.ultimate, everything else 1. */
export const powerOf = (slot: string): number => (slot.toLowerCase() === "r" ? VFX_STD.ultimate : 1);

/** The power of the effect being played. */
export const stdPower = (ctx: VfxCtx): number => ctx.power;

/** Emit options under the shared tone (getters of the original options survive through Object.create). */
export const stdOpts = (o: EmitOpts): EmitOpts => {
  const kind = o.kind ?? "glow";
  const scale = kind === "glow" ? VFX_STD.glow : kind === "ring" ? VFX_STD.ring : 1;
  const alpha = kind === "glow" ? VFX_STD.glowAlpha : kind === "ring" ? VFX_STD.ringAlpha : 1;
  const cap = VFX_STD.cap[kind] ?? 200;
  const t = Object.create(o) as EmitOpts;
  const sz = o.size ?? [8, 2];
  t.size = [Math.min(cap, sz[0] * scale), Math.min(cap, sz[1] * scale)];
  t.alpha = (o.alpha ?? 1) * alpha;
  return t;
};
