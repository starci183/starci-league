// VFX of krillmaw, the Bubble Gunner (lobster with a water cannon). Look: turquoise water, coral accent, near-white foam core.
// Art taken from art/krillmaw/final: the card (cannon shooting round bubbles) and the four skill icons. Drawn as cel bubbles
// (dark body, main fill, coral rim, white highlight) over soft glows; no weapon is drawn, only the bubbles and water it throws.
//
// basic_krillmaw  one plain bubble shot (icon of the cannon spitting bubbles), ranged, one bubble per hop, thin and quick.
// krillmaw_p      Endless Appetite: Hunger grows. Coral motes and small bubbles are sucked into the card, a coral glow swells.
// krillmaw_q      Corroding Bubble: one big bubble lobbed at the enemy (hop 0), pops into coral-tinged acid motes that sink
//                 (the armor being eaten; the Shred mark itself is drawn by the caller).
// krillmaw_e      Torrent Barrage: self buff only. A ring of bubbles spirals up around Krillmaw with a water ground wave; it
//                 shows no hit because the engine reports none (the splash hits come later as basic attack hops).
// krillmaw_r      Depth Charge: charge, then a wide column of water falls from above the board onto the target (hop 0),
//                 slams with a big ring and foam; the biggest, brightest effect of the set (ctx.power).
import type { Graphics, Node } from "cc";
import { aura, canvas, col, groundWave, impact, orb, softBeam } from "../kit";
import { burst, drops, emit, flash, gather, motes, over, polar, ring, settle, TAU, UP, wait } from "../helpers";
import { angleOf, dist, ease, mix, rand, type Pt } from "../particles";
import { registerSkillVfx } from "../registry";
import type { Hop, Palette, VfxCtx } from "../types";

/** The hits of this play: the engine's hops, else one per target (or one on the caster when there is no target). */
const hopsOf = (ctx: VfxCtx): Hop[] =>
  ctx.hops ?? (ctx.to.length ? ctx.to : [ctx.from]).map((to) => ({ from: ctx.from, to, kind: "damage" as const }));

/** A cel bubble: dark body, main fill, coral rim, white highlight. Drawn into a normal-blend Graphics. */
const bubble = (g: Graphics, at: Pt, r: number, p: Palette, a = 1): void => {
  g.fillColor = col(p.deep, 0.55 * a);
  g.circle(at.x, at.y, r);
  g.fill();
  g.fillColor = col(p.main, 0.55 * a);
  g.circle(at.x - r * 0.08, at.y + r * 0.08, r * 0.86);
  g.fill();
  g.lineWidth = Math.max(1, r * 0.1);
  g.strokeColor = col(p.accent, 0.9 * a);
  g.circle(at.x, at.y, r * 0.96);
  g.stroke();
  g.fillColor = col(p.core, 0.95 * a);
  g.circle(at.x - r * 0.34, at.y + r * 0.34, Math.max(1, r * 0.2));
  g.fill();
};

/** Small bubbles rising from a point (foam, linger). */
const foam = (layer: Node, at: Pt, p: Palette, n: number, spread: number): void => {
  void burst(layer, at, n, { color: [p.core, p.main, p.dust?.[0] ?? p.core], kind: "ring", life: [0.35, 0.7], size: [8, 16], alpha: 0.8, speed: [30, 120], angle: [UP - 0.8, UP + 0.8], drag: 1.2, spread });
};

/** A bubble flying from -> to in `secs`, growing from r0 to r1, with a small trail; resolves on contact. */
const flyBubble = async (layer: Node, from: Pt, to: Pt, p: Palette, secs: number, r0: number, r1: number, bend: number): Promise<void> => {
  const c = canvas(layer, false);
  const d = angleOf(from, to);
  const at = (u: number): Pt => {
    const m = mix(from, to, u);
    const o = bend * 4 * u * (1 - u);
    return { x: m.x - Math.sin(d) * o, y: m.y + Math.cos(d) * o };
  };
  await over(layer, secs, (t) => {
    const u = ease.inOut(t);
    const head = at(u);
    c.g.clear();
    bubble(c.g, head, r0 + (r1 - r0) * u, p);
    emit(layer, head, { color: [p.main, p.core], kind: "glow", life: [0.18, 0.28], size: [r1 * 2.2, r1 * 0.6], alpha: 0.5 });
    emit(layer, head, { color: [p.core, p.main], kind: "ring", life: [0.25, 0.4], size: [5, 11], alpha: 0.8, speed: [10, 50], angle: [0, TAU], drag: 2 });
  });
  c.done();
};

/** A bubble bursting at `at`: foam flash, ring, droplets thrown back toward `from`, coral motes. k = weight. */
const pop = (layer: Node, at: Pt, from: Pt, p: Palette, k: number): void => {
  const back = angleOf(at, from);
  flash(layer, at, [p.core], 30 * k, 110 * k, 0.16, 0.9);
  flash(layer, at, [p.main], 60 * k, 160 * k, 0.3, 0.6);
  ring(layer, at, [p.accent], 20, 120 * k, 0.28, 0.85);
  ring(layer, at, [p.core], 12, 80 * k, 0.2, 0.9);
  drops(layer, at, Math.round(8 * k), [p.main, p.core, p.accent], { angle: [back - 1.2, back + 1.2], speed: [140, 340] });
  motes(layer, at, Math.round(8 * k), [p.accent, p.core], [90, 240], { angle: [back - 1.1, back + 1.1], life: [0.2, 0.4] });
  foam(layer, at, p, Math.round(6 * k), 20);
};

// ---- basic attack: a thin quick bubble per hop ----
registerSkillVfx("basic_krillmaw", async (ctx) => {
  const hops = hopsOf(ctx);
  const secs = hops.length > 2 ? 0.14 : 0.2;
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    if (dist(h.from, h.to) > 20) await flyBubble(ctx.layer, h.from, h.to, ctx.palette, secs, 7, 11, 0);
    pop(ctx.layer, h.to, h.from, ctx.palette, 0.6);
    ctx.onBeat?.(i);
  }
  await settle(ctx.layer, 0.2);
});

// ---- passive: Hunger grows, motes pulled into the card ----
registerSkillVfx("krillmaw_p", async (ctx) => {
  const p = ctx.palette;
  const at = ctx.from;
  flash(ctx.layer, at, [p.accent], 60, 150, 0.4, 0.45);
  void gather(ctx.layer, at, 90, 0.25, 40, { color: [p.accent, p.core, p.main], kind: "dot", size: [7, 2] });
  const c = canvas(ctx.layer, false);
  const seeds = [0, 1, 2, 3].map((i) => ({ a: (i / 4) * TAU + rand(-0.4, 0.4), r: rand(80, 110) }));
  await over(ctx.layer, 0.4, (t) => {
    c.g.clear();
    const u = ease.in(t);
    for (const s of seeds) bubble(c.g, polar(at, s.a, s.r * (1 - u)), 6 * (1 - u * 0.6), p, 1 - u * 0.4);
  });
  c.done();
  flash(ctx.layer, at, [p.core], 40, 110, 0.15, 0.8);
  ring(ctx.layer, at, [p.accent], 100, 30, 0.22, 0.8);
  await settle(ctx.layer, 0.2);
});

// ---- Q: one corroding bubble ----
registerSkillVfx("krillmaw_q", async (ctx) => {
  const p = ctx.palette;
  const h = hopsOf(ctx)[0];
  await (async () => {
    flash(ctx.layer, h.from, [p.deep], 60, 100, 0.3, 0.5);
    void gather(ctx.layer, h.from, 60, 0.15, 50, { color: [p.main, p.core], kind: "dot" });
    await wait(ctx.layer, 0.15);
  })();
  if (dist(h.from, h.to) > 20) await flyBubble(ctx.layer, h.from, h.to, p, 0.3, 10, 22, 36);
  pop(ctx.layer, h.to, h.from, p, 1.2);
  impact(ctx.layer, h.to, p, 0.8, h.from);
  ctx.onBeat?.(0);
  // acid: coral motes sink off the target, the armor being eaten
  void burst(ctx.layer, h.to, 12, { color: [p.accent, p.main], kind: "dot", additive: false, life: [0.4, 0.7], size: [7, 2], alpha: 0.9, speed: [10, 60], angle: [-UP - 0.9, -UP + 0.9], gravity: -260, drag: 1, spread: 36 });
  await settle(ctx.layer, 0.25);
});

// ---- E: Torrent Barrage, a spiral of bubbles and water around Krillmaw ----
registerSkillVfx("krillmaw_e", async (ctx) => {
  const p = ctx.palette;
  const at = ctx.from;
  groundWave(ctx.layer, at, p, 110, 0.5);
  aura(ctx.layer, at, p, 1.1);
  void gather(ctx.layer, at, 110, 0.3, 50, { color: [p.main, p.core, p.accent], kind: "dot", size: [8, 2] });
  const c = canvas(ctx.layer, false);
  const n = 6;
  await over(ctx.layer, 0.7, (t) => {
    c.g.clear();
    const fade = t < 0.75 ? 1 : 1 - (t - 0.75) / 0.25;
    for (let i = 0; i < n; i++) {
      const u = Math.min(1, t * 1.3 + i * 0.02);
      const a = (i / n) * TAU + t * 7;
      const r = 50 + 40 * ease.out(u);
      const pt = polar({ x: at.x, y: at.y - 40 + 110 * u }, a, r, 0.45);
      bubble(c.g, pt, 7 + (i % 3) * 3, p, fade);
    }
  });
  c.done();
  flash(ctx.layer, at, [p.core], 50, 130, 0.18, 0.7);
  ring(ctx.layer, at, [p.accent], 40, 150, 0.3, 0.8);
  foam(ctx.layer, at, p, 8, 50);
  await settle(ctx.layer, 0.2);
});

// ---- R: Depth Charge, a column of water from above ----
registerSkillVfx("krillmaw_r", async (ctx) => {
  const p = ctx.palette;
  const k = ctx.power;
  const h = hopsOf(ctx)[0];
  const to = h.to;
  flash(ctx.layer, h.from, [p.deep], 90, 170, 0.35, 0.55);
  void gather(ctx.layer, h.from, 110, 0.3, 70, { color: [p.accent, p.core, p.main], kind: "dot", size: [8, 2] });
  await wait(ctx.layer, 0.3);
  // a marker ring closes on the target while the column drops
  ring(ctx.layer, to, [p.accent], 170, 60, 0.3, 0.8);
  const top = { x: to.x, y: to.y + 520 };
  const c = canvas(ctx.layer);
  await over(ctx.layer, 0.3, (t) => {
    const u = ease.in(t);
    const head = { x: to.x, y: top.y + (to.y - top.y) * u };
    c.g.clear();
    softBeam(c.g, top, head, p, 70 * k * (0.5 + 0.5 * t), 0.9);
    orb(c.g, head, p, 44 * k);
  });
  // slam
  c.g.clear();
  softBeam(c.g, top, to, p, 90 * k, 1);
  impact(ctx.layer, to, p, k, top);
  groundWave(ctx.layer, { x: to.x, y: to.y - 20 }, p, 190, 0.5);
  ring(ctx.layer, to, [p.core], 30, 250, 0.3, 0.9);
  drops(ctx.layer, to, 22, [p.main, p.core, p.accent], { speed: [200, 520] });
  foam(ctx.layer, to, p, 14, 60);
  ctx.onBeat?.(0);
  await over(ctx.layer, 0.22, (t) => {
    c.g.clear();
    softBeam(c.g, top, to, p, 90 * k * (1 - t * 0.7), 1 - t);
  });
  c.done();
  await settle(ctx.layer, 0.3);
});
