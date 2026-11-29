// VFX of kaszhra, the Leaf Reaper (docs/heroes/kaszhra.md, docs/VFX.md). Clean anime leaf-blade look: flat cel leaves (dark body,
// main green, cream rim) over a soft glow with a near-white core. No weapon is drawn, only the trail of her two scythe claws
// (always two crossing cuts) and leaves. Status marks (Isolated, Stealth) and the dodge ring are the caller's, not drawn here.
//
// basic_kaszhra  Two quick claw cuts (X) right on the opposite enemy behind a short leaf streak, one hit. Thin, 0.35 s.
// kaszhra_p      icon p-isolated-prey: four big leaves sweep in from four sides and close on the prey (the passive's try, no damage).
// kaszhra_q      icon q-leaf-reap: one leaf-blade crescent flies across the board in a curve, then a big leaf slash on the
//                opposite enemy (Leaf Reap hits only the opposite enemy, once), leaves scatter.
// kaszhra_e      icon e-pounce: she leaps in a high arc to ANY enemy (leaf streak along the lob), lands with two crossed claw cuts,
//                one hit. No lane change, so nothing moves on the board.
// kaszhra_r      icon r-leaf-veil: a leaf whirl wraps her (anticipation), blooms and she dissolves into falling leaves (the dodge),
//                a few leaves linger and rise (Stealth, Isolated on the prey and the free Leaf Reap are shown by the caller).
import type { Node } from "cc";
import { registerSkillVfx, basicKey, skillKey } from "../registry";
import type { Hop, VfxCtx } from "../registry";
import { arc, burst, emit, flash, fly, motes, over, ring, settle, slashArc, vortex, wait, angleOf, ease, mix, rand, bent, oppositeOf, shift, sparks, slashLine } from "../helpers";
import { charge, impact, orb, canvas, polar, TAU, UP, softBeam } from "../kit";
import type { Palette, Pt } from "../types";

/** The real hits (engine order), else one per target. */
const hitsOf = (ctx: VfxCtx): Hop[] => ctx.hops ?? ctx.to.map((to) => ({ from: ctx.from, to, kind: "damage" as const }));

/** A flat cel leaf (not additive): dark body, main green, cream rim line; `rot` points along its length. Redrawn by the caller. */
const leaf = (layer: Node, at: Pt, rot: number, size: number, p: Palette, life = 0.07, alpha = 1): void => {
  emit(layer, at, { color: [p.deep], kind: "blade", additive: false, life: [life, life], size: [size * 1.15, size * 0.55], alpha, rotation: rot, stretch: 1.9 });
  emit(layer, at, { color: [p.main], kind: "blade", additive: false, life: [life, life], size: [size, size * 0.42], alpha, rotation: rot, stretch: 1.9 });
  emit(layer, at, { color: [p.accent], kind: "blade", life: [life, life], size: [size * 0.8, size * 0.1], alpha: 0.9 * alpha, rotation: rot, stretch: 2.2 });
};

/** Leaves thrown out and falling slowly (dissolve, scatter). */
const leafFall = (layer: Node, at: Pt, n: number, p: Palette, speed: [number, number], angle: [number, number] = [0, TAU], size = 18): void => {
  void burst(layer, at, n, { color: [p.main, p.accent, p.core, p.deep], kind: "blade", additive: false, life: [0.5, 0.9], size: [size, size * 0.5], alpha: 0.95, speed, angle, drag: 1.8, spin: [-9, 9], stretch: 1.9, gravity: -150 });
};

/** A leaf-blade crescent bulging forward at `head`, heading `dir`: soft haze under a near-white core. */
const crescent = (layer: Node, head: Pt, dir: number, r: number, p: Palette): void => {
  arc(layer, polar(head, dir + Math.PI, r * 0.55), r, dir - 1.0, dir + 1.0, r * 0.5, [p.deep], 0.08, 0.5, 12);
  arc(layer, polar(head, dir + Math.PI, r * 0.55), r, dir - 0.95, dir + 0.95, r * 0.3, [p.main, p.accent], 0.08, 0.95, 12);
  arc(layer, polar(head, dir + Math.PI, r * 0.55), r, dir - 0.9, dir + 0.9, Math.max(2, r * 0.08), [p.core], 0.08, 1, 12);
};

/** The two scythe claws: two crossing cuts through `at` (an X), white core; one after the other. */
const clawCross = async (layer: Node, at: Pt, dir: number, len: number, p: Palette, k = 1): Promise<void> => {
  const cols = [p.main, p.accent];
  void slashLine(layer, at, dir + 0.75, len, 12 * k, cols, 0.06, 0.26, p.core);
  await wait(layer, 0.06);
  void slashLine(layer, at, dir - 0.75, len, 12 * k, cols, 0.06, 0.26, p.core);
  await wait(layer, 0.05);
};

registerSkillVfx(basicKey("kaszhra"), async (ctx) => {
  const { layer, palette: p } = ctx;
  const hits = hitsOf(ctx);
  for (let i = 0; i < hits.length; i++) {
    const h = hits[i];
    const dir = angleOf(h.from, h.to);
    // a short leaf streak across, then the two claws land on the target
    await fly(layer, bent(h.from, h.to, 14), 0.1, (pt, _t, d) => {
      leaf(layer, pt, d, 18, p, 0.06, 0.9);
    });
    void clawCross(layer, h.to, dir, 60, p);
    await wait(layer, 0.08);
    flash(layer, h.to, [p.core], 20, 70, 0.14, 0.8);
    sparks(layer, h.to, 5, [p.core, p.accent, p.main], [160, 320], { angle: [dir + Math.PI - 0.9, dir + Math.PI + 0.9] });
    leafFall(layer, h.to, 4, p, [60, 160], [0, TAU], 12);
    ctx.onBeat?.(i);
  }
  await settle(layer, 0.1);
}, "Đánh thường");

registerSkillVfx(skillKey("kaszhra", "p"), async (ctx) => {
  const { layer, palette: p } = ctx;
  const prey = ctx.to[0] ?? oppositeOf(ctx);
  // four big leaves sweep in from the four sides and close on the prey
  const dirs = [0.5, 0.5 + TAU / 4, 0.5 + TAU / 2, 0.5 + (TAU * 3) / 4];
  const closing = dirs.map((a) =>
    fly(layer, (t) => polar(prey, a + (1 - t) * 0.9, 120 * (1 - t) + 14), 0.34, (pt, _t, d) => leaf(layer, pt, d + 0.3, 30, p, 0.07), ease.inOut),
  );
  flash(layer, prey, [p.deep], 50, 120, 0.34, 0.5, false);
  await Promise.all(closing);
  flash(layer, prey, [p.core], 20, 80, 0.16, 0.85);
  ring(layer, prey, [p.accent], 90, 24, 0.18, 0.8);
  leafFall(layer, prey, 6, p, [50, 140], [0, TAU], 14);
  hitsOf(ctx).forEach((_h, i) => ctx.onBeat?.(i));
  await settle(layer, 0.2);
}, "Nội tại (Con mồi bị Cô Lập)");

registerSkillVfx(skillKey("kaszhra", "q"), async (ctx) => {
  const { layer, palette: p } = ctx;
  const hits = hitsOf(ctx);
  for (let i = 0; i < hits.length; i++) {
    const h = hits[i];
    await charge(layer, h.from, p, 0.12, 36);
    // one crescent of a leaf blade flies in a curve across the board
    const c = canvas(layer);
    await fly(layer, bent(h.from, h.to, 40), 0.26, (pt, t, d) => {
      c.g.clear();
      orb(c.g, pt, p, 16 + 6 * t, 0.7);
      crescent(layer, pt, d, 30 + 14 * t, p);
      emit(layer, pt, { color: [p.accent, p.main], kind: "blade", additive: false, life: [0.3, 0.5], size: [12, 5], alpha: 0.9, speed: [20, 90], angle: [0, TAU], spin: [-8, 8], stretch: 1.9, drag: 2 });
    });
    c.done();
    // the big slash on the enemy
    const dir = angleOf(h.from, h.to);
    void slashArc(layer, polar(h.to, dir + Math.PI, 18), 46, dir + UP + 1.1, -2.2, 16, [p.main, p.accent], 0.08, 0.3, p.core);
    impact(layer, h.to, p, 0.85, h.from);
    leafFall(layer, h.to, 9, p, [120, 300], [dir + Math.PI - 1.2, dir + Math.PI + 1.2], 18);
    ctx.onBeat?.(i);
  }
  await settle(layer, 0.2);
}, "Leaf Reap (Q)");

registerSkillVfx(skillKey("kaszhra", "e"), async (ctx) => {
  const { layer, palette: p } = ctx;
  const hits = hitsOf(ctx);
  for (let i = 0; i < hits.length; i++) {
    const h = hits[i];
    await charge(layer, h.from, p, 0.1, 34);
    // a high leap: a streak of leaves along the lob, a soft glow riding at the head
    const path = (t: number): Pt => {
      const m = mix(h.from, h.to, t);
      return { x: m.x, y: m.y + 90 * 4 * t * (1 - t) };
    };
    const c = canvas(layer);
    leafFall(layer, h.from, 5, p, [60, 160], [0, TAU], 14);
    await fly(layer, path, 0.3, (pt, _t, d) => {
      c.g.clear();
      orb(c.g, pt, p, 20, 0.8);
      leaf(layer, pt, d, 26, p, 0.1);
      leaf(layer, shift(pt, rand(-6, 6), rand(-6, 6)), d + 0.5, 18, p, 0.12, 0.8);
    }, ease.inOut);
    c.done();
    // lands with the two crossed claws
    const dir = angleOf(h.from, h.to);
    void clawCross(layer, h.to, dir, 92, p, 1.3);
    await wait(layer, 0.08);
    impact(layer, h.to, p, 1, h.from);
    ring(layer, shift(h.to, 0, -20), [p.accent], 20, 110, 0.28, 0.7);
    leafFall(layer, h.to, 10, p, [120, 320], [0, TAU], 18);
    ctx.onBeat?.(i);
  }
  await settle(layer, 0.2);
}, "Pounce (E)");

registerSkillVfx(skillKey("kaszhra", "r"), async (ctx) => {
  const { layer, from, palette: p, power } = ctx;
  // anticipation: a leaf whirl wraps her
  const whirl = vortex(layer, from, 120 * power * 0.8, 0.28, 70, [p.main, p.accent, p.core], { kind: "blade", additive: false, size: [22, 10], stretch: 1.9, align: true });
  flash(layer, from, [p.deep], 70, 200, 0.5, 0.6, false);
  await whirl;
  // she blooms and dissolves into falling leaves: two rings of leaves flung out in a spiral, a bright core
  flash(layer, from, [p.core], 40, 240 * power * 0.7, 0.22, 0.9);
  flash(layer, from, [p.main], 80, 280 * power * 0.7, 0.45, 0.6);
  ring(layer, from, [p.accent], 40, 220, 0.3, 0.8);
  const c = canvas(layer);
  void over(layer, 0.5, (t) => {
    c.g.clear();
    softBeam(c.g, shift(from, 0, -60 + 40 * t), shift(from, 0, 80 + 120 * t), p, 36 * power * (1 - t), 0.5 * (1 - t));
  }).then(() => c.done());
  for (let k = 0; k < 3; k++) leafFall(layer, from, 14, p, [80 + k * 70, 200 + k * 90], [0, TAU], 22 + k * 4);
  motes(layer, from, 14, [p.core, p.accent], [40, 200], { gravity: 80, life: [0.5, 0.9] });
  // she is gone: leaves keep rising where she hid (Stealth); the dodge ring and marks are the caller's
  void burst(layer, shift(from, 0, -20), 10, { color: [p.accent, p.core], kind: "blade", life: [0.5, 0.8], size: [14, 5], alpha: 0.9, speed: [50, 120], angle: [UP - 0.5, UP + 0.5], spread: 50, spin: [-6, 6], stretch: 1.9 });
  hitsOf(ctx).forEach((_h, i) => ctx.onBeat?.(i));
  await wait(layer, 0.45);
}, "Leaf Veil (R)");
