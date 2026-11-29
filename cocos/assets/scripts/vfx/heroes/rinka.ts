// VFX of Rinka, the Spirit Fox (docs/heroes/rinka.md, art/rinka/final). Her only light is fox fire (hitodama): a red-vermilion
// teardrop flame with a near-white core and a tapering tail, plus gold sparks. No fan, no tails drawn: only their traces.
//
// basic_rinka  magic basic, ranged: one small fox flame per hit (hops = the 1 to 3 shots Essence gives), each lands and beats at once.
// rinka_p      Essence gained (art p-essence): a small fox flame rises from her and winks out in a gold ring; no target, no hit.
// rinka_q      Fan Gust (art q-fan-gust): a fan of three wind crescents sweeps from her to the opposite foe (hop 0, magic);
//              if a second hop exists (the missing-HP true damage) thin pale wisps are drawn out of the target (hop 1), no new bolt.
// rinka_e      Spirit Swap (art e-spirit-swap): a fox-fire swirl closes on her and a twin flash marks the ally's slot; the swap itself
//              is drawn by the caller (swapUnits). Then one flame to the foe opposite her new place (hop 0). No foe: only the swirl.
// rinka_r      Enthrall (art r-enthrall): the biggest flame of the set flies in, hits (beat), then fox fires circle the prey and
//              close in on it, the sign of the charm. The pull to her lane is drawn by the caller (moveUnit), and the status mark too.
import { bent, ease, emit, fly, flash, motes, over, polar, ring, settle, sparks, straight, wait, type Path } from "../helpers";
import { charge, impact, orb, softBeam } from "../kit";
import { angleOf, dist, mix, type Pt } from "../particles";
import { registerSkillVfx, basicKey, skillKey } from "../registry";
import { canvas, col, TAU, UP } from "../shape";
import { taper } from "../shape";
import type { Hop, Palette, VfxCtx } from "../types";
import type { Node } from "cc";

/** The hops of a play: the engine's, else one per target (or one onto the caster when there is none). */
const hopsOf = (ctx: VfxCtx): Hop[] => ctx.hops ?? (ctx.to.length ? ctx.to : [ctx.from]).map((to) => ({ from: ctx.from, to, kind: "damage" as const }));

/** A fox flame flying a path: dark teardrop body, main body, bright core, glow head. Resolves when it arrives. */
const foxFire = async (layer: Node, path: Path, p: Palette, secs: number, r: number): Promise<void> => {
  const body = canvas(layer, false);
  const glow = canvas(layer);
  const trail: Pt[] = [];
  await fly(
    layer,
    path,
    secs,
    (pt) => {
      trail.push(pt);
      if (trail.length > 9) trail.shift();
      body.g.clear();
      glow.g.clear();
      if (trail.length > 1) {
        taper(body.g, trail, 1, r * 1.6, col(p.deep, 0.75));
        taper(body.g, trail, 1, r * 1.1, col(p.main, 0.95));
        taper(glow.g, trail, 1, r * 0.55, col(p.core, 0.9));
      }
      orb(glow.g, pt, p, r * 2);
      emit(layer, pt, { color: [p.accent, p.main], kind: "dot", life: [0.15, 0.3], size: [5, 1], alpha: 0.9, speed: [10, 50], angle: [0, TAU], drag: 2 });
    },
    ease.inOut,
  );
  body.done();
  glow.done();
};

/** A fox flame landing: the standard impact thrown back along the shot. */
const land = (ctx: VfxCtx, h: Hop, k: number): void => impact(ctx.layer, h.to, ctx.palette, k, h.from);

/** A wisp swirl closing in on `at` (anticipation): gold motes pulled in and a closing ring. */
const swirlIn = async (layer: Node, at: Pt, p: Palette, secs: number, size: number): Promise<void> => {
  ring(layer, at, [p.accent], size * 2.2, size * 0.6, secs + 0.05, 0.8);
  await over(layer, secs, (t) => {
    for (let i = 0; i < 2; i++) {
      const a = t * TAU * 1.5 + i * Math.PI;
      const r = size * (1.5 - t);
      emit(layer, polar(at, a, r), { color: [p.core, p.accent, p.main], kind: "dot", life: [0.12, 0.18], size: [8, 2], alpha: 1, speed: [r * 3, r * 4], angle: [a + Math.PI / 2 + 0.8, a + Math.PI / 2 + 0.8] });
    }
  });
  flash(layer, at, [p.core], size * 0.6, size * 1.3, 0.12, 0.9);
};

// ---- basic: one small flame per shot ----
registerSkillVfx(basicKey("rinka"), async (ctx) => {
  const hops = hopsOf(ctx);
  const per = Math.min(0.14, 0.42 / hops.length);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    flash(ctx.layer, h.from, [ctx.palette.core], 20, 50, 0.1, 0.8);
    if (dist(h.from, h.to) > 20) await foxFire(ctx.layer, bent(h.from, h.to, i % 2 ? -26 : 26), ctx.palette, per, 6);
    land(ctx, h, 0.55);
    ctx.onBeat?.(i);
  }
  await settle(ctx.layer, 0.1);
});

// ---- P: Essence gained ----
registerSkillVfx(skillKey("rinka", "p"), async (ctx) => {
  const p = ctx.palette;
  const top = { x: ctx.from.x, y: ctx.from.y + 70 };
  const c = canvas(ctx.layer);
  await fly(
    ctx.layer,
    straight({ x: ctx.from.x, y: ctx.from.y - 10 }, top),
    0.4,
    (pt, t) => {
      c.g.clear();
      orb(c.g, pt, p, 16 * (1 - 0.4 * t), 1 - 0.5 * t);
      emit(ctx.layer, pt, { color: [p.accent, p.core], kind: "dot", life: [0.2, 0.35], size: [6, 1], alpha: 0.9, speed: [10, 40], angle: [0, TAU], drag: 2 });
    },
    ease.out,
  );
  c.done();
  ring(ctx.layer, top, [p.accent], 20, 90, 0.2, 0.85);
  flash(ctx.layer, top, [p.core], 20, 60, 0.12, 0.9);
  motes(ctx.layer, top, 6, [p.core, p.accent], [40, 120], { life: [0.2, 0.3] });
  await wait(ctx.layer, 0.1);
});

// ---- Q: Fan Gust ----
/** Three wind crescents in a fan shape, drawn at `pt` facing `dir`. */
const gustFan = (layer: Node, pt: Pt, dir: number, p: Palette): void => {
  for (let k = -1; k <= 1; k++) {
    const side = dir + UP;
    const at = { x: pt.x + Math.cos(side) * k * 26 - Math.cos(dir) * Math.abs(k) * 12, y: pt.y + Math.sin(side) * k * 26 - Math.sin(dir) * Math.abs(k) * 12 };
    emit(layer, at, { color: [p.main, p.accent], kind: "blade", life: [0.12, 0.2], size: [46, 8], alpha: 0.9, rotation: side + k * 0.35, stretch: 1.6 });
    emit(layer, at, { color: [p.core], kind: "blade", life: [0.08, 0.14], size: [28, 3], alpha: 1, rotation: side + k * 0.35, stretch: 1.6 });
  }
};

registerSkillVfx(skillKey("rinka", "q"), async (ctx) => {
  const hops = hopsOf(ctx);
  const p = ctx.palette;
  const h0 = hops[0];
  // anticipation: a quick sweep of the fan at her
  void swirlIn(ctx.layer, h0.from, p, 0.12, 40);
  await wait(ctx.layer, 0.12);
  const dir = angleOf(h0.from, h0.to);
  if (dist(h0.from, h0.to) > 20) {
    const c = canvas(ctx.layer);
    await fly(
      ctx.layer,
      straight(h0.from, h0.to),
      0.28,
      (pt, t) => {
        c.g.clear();
        softBeam(c.g, mix(h0.from, pt, Math.max(0, t - 0.4) / Math.max(0.01, 1 - Math.max(0, t - 0.4))), pt, p, 14, 0.5);
        gustFan(ctx.layer, pt, dir, p);
      },
      ease.in,
    );
    c.done();
  }
  land(ctx, h0, 1);
  ctx.onBeat?.(0);
  // hop 1: the missing-HP true damage, pulled out of the target as pale wisps, no new bolt
  for (let i = 1; i < hops.length; i++) {
    const h = hops[i];
    await wait(ctx.layer, 0.1);
    ring(ctx.layer, h.to, [p.core], 90, 20, 0.2, 0.9);
    motes(ctx.layer, h.to, 10, [p.core, p.accent], [50, 150], { angle: [UP - 0.9, UP + 0.9], life: [0.25, 0.45], size: [7, 1], gravity: 40 });
    flash(ctx.layer, h.to, [p.core], 20, 80, 0.14, 0.9);
    ctx.onBeat?.(i);
  }
  await settle(ctx.layer, 0.2);
});

// ---- E: Spirit Swap ----
registerSkillVfx(skillKey("rinka", "e"), async (ctx) => {
  const p = ctx.palette;
  const hops = ctx.hops ?? [];
  const ally = ctx.to[0];
  void swirlIn(ctx.layer, ctx.from, p, 0.15, 50);
  if (ally) {
    ring(ctx.layer, ally, [p.accent], 130, 30, 0.22, 0.7);
    flash(ctx.layer, ally, [p.main], 40, 110, 0.25, 0.6);
  }
  await wait(ctx.layer, 0.15);
  if (!hops.length) {
    motes(ctx.layer, ctx.from, 8, [p.core, p.accent], [60, 160], { life: [0.2, 0.4] });
    await settle(ctx.layer, 0.2);
    return;
  }
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    await foxFire(ctx.layer, bent(h.from, h.to, 30), p, 0.26, 11);
    land(ctx, h, 1);
    ctx.onBeat?.(i);
  }
  await settle(ctx.layer, 0.2);
});

// ---- R: Enthrall ----
registerSkillVfx(skillKey("rinka", "r"), async (ctx) => {
  const p = ctx.palette;
  const k = ctx.power;
  const hops = hopsOf(ctx);
  await charge(ctx.layer, ctx.from, p, 0.28, 60);
  let last: Pt = hops[0].to;
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    if (dist(h.from, h.to) > 20) await foxFire(ctx.layer, bent(h.from, h.to, 40), p, 0.34, 20);
    land(ctx, h, k);
    ctx.onBeat?.(i);
    last = h.to;
  }
  // the charm: fox fires circle the prey and close in, then wink out in a gold flash
  const c = canvas(ctx.layer);
  await over(ctx.layer, 0.45, (t) => {
    c.g.clear();
    const rad = 85 * (1 - ease.in(t)) + 6;
    for (let n = 0; n < 5; n++) {
      const a = t * TAU * 1.4 + (n * TAU) / 5;
      const at = polar(last, a, rad, 0.8);
      orb(c.g, at, p, 11 * (1 - 0.3 * t));
    }
  });
  c.done();
  ring(ctx.layer, last, [p.accent], 100, 30, 0.2, 0.9);
  flash(ctx.layer, last, [p.core], 30, 110, 0.16, 0.9);
  sparks(ctx.layer, last, 8, [p.core, p.accent], [120, 280], { life: [0.15, 0.3] });
  await settle(ctx.layer, 0.2);
});
