// VFX variant lirien-v1 "Cinematic Crystal" for Lirien. Every skill plays four readable phases: crystals form facet by facet
// (anticipation), a held beat of tension (quiver, swelling light), a clean release (travel), a big impact, then slow-settling
// glitter (aftermath). Flat cel crystals (dark body, main facet, light facet, white core) over soft glow; no weapon drawn.
// Icons: basic = one small shard from the staff; P = prism crystallising over the hit enemy then shattering; Q = three long
// shards with silk trails; E = ring of crystal spires (the ward wall); R = slanted volley of big shards onto the enemy line.
//
// Timings (seconds, at speed 1): basic ~1.0, P ~0.8, Q ~1.8, E ~2.0 (promise ~1.6, the ward holds and dissolves behind it),
// reflect ~1.1, R ~3.0 (promise ~2.7, glitter drifts behind it). onBeat fires exactly on each landing / the ward closing.
import type { Graphics } from "cc";
import { burst, clamp, ease, emit, fly, flash, over, polar, ring, shift, sparks, star, TAU, UP, wait } from "../helpers";
import { aura, canvas, col, groundWave, impact, orb, softBeam } from "../kit";
import { reflectBack } from "../motifs";
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import { seeded, taper } from "../shape";
import type { Hop, Palette, Pt, VfxCtx } from "../types";
import { defineVariant } from "./index";

const KEY_REFLECT = "lirien_reflect";
type Layer = VfxCtx["layer"];

/** The hops to play: the engine's, else one damage hop per target. */
const hopsOf = (ctx: VfxCtx): Hop[] => ctx.hops ?? (ctx.to.length ? ctx.to : [ctx.from]).map((to) => ({ from: ctx.from, to, kind: "damage" as const }));

const ramp = (v: number, a: number, b: number): number => clamp((v - a) / (b - a), 0, 1);

/**
 * A flat cel crystal along `dir`, built facet by facet: `form` 0..1 = outline and dark body, then main facet, light facet,
 * white core edge, with a thin rim. Opaque layer. The size also grows with `form`.
 */
const drawCrystal = (g: Graphics, c: Pt, dir: number, len0: number, wid0: number, p: Palette, form: number, a = 1): void => {
  const sc = 0.25 + 0.75 * ease.out(clamp(form, 0, 1));
  const len = len0 * sc;
  const wid = wid0 * sc;
  const cs = Math.cos(dir);
  const sn = Math.sin(dir);
  const T = (u: number, v: number): Pt => ({ x: c.x + cs * u * len - sn * v * wid, y: c.y + sn * u * len + cs * v * wid });
  const poly = (pts: Pt[], color: number, al: number): void => {
    if (al <= 0.01) return;
    g.fillColor = col(color, al * a);
    g.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
    g.close();
    g.fill();
  };
  const outline = [T(0.5, 0), T(0.18, 0.5), T(-0.36, 0.32), T(-0.5, 0), T(-0.36, -0.32), T(0.18, -0.5)];
  poly(outline, p.deep, Math.min(1, 0.4 + form * 3));
  poly([T(0.45, 0), T(0.16, 0.38), T(-0.3, 0.24), T(-0.42, 0), T(-0.3, -0.24), T(0.16, -0.38)], p.main, ramp(form, 0.25, 0.5));
  poly([T(0.45, 0), T(0.16, 0.38), T(-0.3, 0.24), T(-0.05, 0)], p.accent, 0.85 * ramp(form, 0.5, 0.75));
  poly([T(0.47, 0), T(0.12, 0.08), T(-0.22, 0), T(0.12, -0.08)], p.core, ramp(form, 0.72, 0.95));
  g.lineWidth = 1.5;
  g.strokeColor = col(p.accent, 0.9 * a);
  g.moveTo(outline[0].x, outline[0].y);
  for (let i = 1; i < outline.length; i++) g.lineTo(outline[i].x, outline[i].y);
  g.close();
  g.stroke();
};

/** Slow-settling glitter: bright dust that hangs and drifts down for about a second. Runs in the background. */
const glitter = (layer: Layer, at: Pt, p: Palette, n: number, spread: number, rise = 0): void => {
  void burst(layer, at, n, { color: p.dust ?? [p.accent, p.main, 0xffffff], kind: "dot", life: [0.9, 1.7], size: [9, 1], alpha: 0.95, speed: [10, 90], drag: 1.7, gravity: rise - 28, spread });
  void burst(layer, at, Math.ceil(n / 3), { color: [p.core, p.accent], kind: "glow", life: [0.6, 1.2], size: [16, 2], alpha: 0.8, speed: [8, 50], drag: 1.5, gravity: rise - 20, spread });
};

/** The big payoff at a contact: core flash, standard impact, a cross star, two shock rings, thrown crystal, glitter. */
const payoff = (layer: Layer, at: Pt, from: Pt, p: Palette, k: number): void => {
  impact(layer, at, p, k, from);
  star(layer, at, 52 * k, [p.core, p.accent], 0.3, 0.6, 0, 0.9);
  ring(layer, at, [p.accent], 30 * k, 190 * k, 0.4, 0.8);
  ring(layer, at, [p.main], 20 * k, 130 * k, 0.55, 0.5);
  const back = Math.atan2(from.y - at.y, from.x - at.x);
  sparks(layer, at, Math.round(8 * k), [p.core, p.accent, p.main], [120, 330], { angle: [back - 1.2, back + 1.2], size: [18, 4], life: [0.25, 0.5] });
  glitter(layer, at, p, Math.round(18 * k), 26);
};

interface CrystalFlight {
  hover: Pt;
  /** Resting direction while it forms (radians). */
  dir0: number;
  target: Pt;
  /** Seconds before it starts forming. */
  delay: number;
  formSecs: number;
  /** Seconds after the call starts when it leaves (>= delay + formSecs). */
  releaseAt: number;
  flySecs: number;
  len: number;
  wid: number;
  bow: number;
  trail: number;
}

/**
 * One crystal's whole life up to contact: it forms facet by facet at `hover`, holds quivering with swelling light (the beat of
 * tension), then flies to `target` with a silk trail. Resolves exactly on contact.
 */
const crystalFlight = async (layer: Layer, p: Palette, o: CrystalFlight): Promise<void> => {
  if (o.delay > 0) await wait(layer, o.delay);
  const body = canvas(layer, false);
  const light = canvas(layer);
  const glow = o.len * 0.8;
  const marks = [0.3, 0.55, 0.8];
  let seen = 0;
  // form: facet by facet, a small flash as each facet lands
  await over(layer, o.formSecs, (t) => {
    body.g.clear();
    light.g.clear();
    const bob = Math.sin(t * 5) * 3;
    const at = shift(o.hover, 0, bob);
    orb(light.g, at, p, glow * (0.3 + 0.7 * t), 0.35 + 0.5 * t);
    drawCrystal(body.g, at, o.dir0 + (1 - t) * 0.9, o.len, o.wid, p, t);
    if (seen < marks.length && t >= marks[seen]) {
      seen++;
      emit(layer, polar(at, o.dir0 + seen * 1.9, o.len * 0.3), { color: [p.core], kind: "glow", life: [0.16, 0.16], size: [o.wid * 1.6, o.wid * 0.4], alpha: 0.9 });
    }
    if (Math.random() < 0.5) emit(layer, polar(at, Math.random() * TAU, o.len * 0.7), { color: [p.accent, p.core], kind: "dot", life: [0.25, 0.35], size: [6, 1], alpha: 0.9, speed: [o.len * 1.2, o.len * 1.6], angle: [0, 0], drag: 2 });
  });
  // hold: the crystal quivers and the light swells (tension)
  const hold = Math.max(0.05, o.releaseAt - o.delay - o.formSecs);
  await over(layer, hold, (t) => {
    body.g.clear();
    light.g.clear();
    const jit = Math.sin(t * 90) * 2.2 * t;
    const at = shift(o.hover, jit, Math.sin(t * 5 + 5) * 3);
    orb(light.g, at, p, glow * (1 + 0.8 * t * t), 0.85 + 0.15 * t);
    drawCrystal(body.g, at, o.dir0, o.len, o.wid, p, 1);
    if (t > 0.6) softBeam(light.g, at, polar(at, o.dir0, o.len * 0.9), p, o.wid * 0.9, (t - 0.6) * 1.5);
  });
  // release: a clean fast flight with a silk trail
  const a = o.hover;
  const dx = o.target.x - a.x;
  const dy = o.target.y - a.y;
  const l = Math.hypot(dx, dy) || 1;
  const path = (t: number): Pt => {
    const off = o.bow * 4 * t * (1 - t);
    return { x: a.x + dx * t - (dy / l) * off, y: a.y + dy * t + (dx / l) * off };
  };
  const pts: Pt[] = [];
  flash(layer, a, [p.core], o.len * 0.6, o.len * 1.6, 0.16, 0.9);
  await fly(layer, path, o.flySecs, (pt, _t, dir) => {
    body.g.clear();
    light.g.clear();
    pts.push(pt);
    if (pts.length > 16) pts.shift();
    if (pts.length > 1) {
      taper(light.g, pts, 0, o.wid * o.trail * 1.5, col(p.main, 0.22));
      taper(light.g, pts, 0, o.wid * o.trail, col(p.accent, 0.4));
      taper(light.g, pts, 0, o.wid * o.trail * 0.35, col(p.core, 0.9));
    }
    orb(light.g, pt, p, glow, 0.9);
    drawCrystal(body.g, pt, dir, o.len, o.wid, p, 1);
    emit(layer, pt, { color: [p.accent, p.core], kind: "dot", life: [0.3, 0.5], size: [6, 1], alpha: 0.9, speed: [10, 50], drag: 2, gravity: -20 });
  }, (t) => t * t);
  body.done();
  light.done();
};

// ---- basic: one shard forms at the staff, a breath, a clean throw ----

const basic = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    const hover = shift(h.from, 24, 40);
    const dir0 = Math.atan2(h.to.y - hover.y, h.to.x - hover.x);
    await crystalFlight(ctx.layer, p, { hover, dir0, target: h.to, delay: 0, formSecs: 0.34, releaseAt: 0.56, flySecs: 0.24, len: 38, wid: 12, bow: 0, trail: 1.1 });
    payoff(ctx.layer, h.to, hover, p, 0.6);
    ctx.onBeat?.(i);
    await wait(ctx.layer, 0.2);
  }
};

// ---- P: a prism forms over the enemy, tension, flare and shatter, glitter falls ----

const passive = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const at = shift(hops[i].to, 52, 66);
    const body = canvas(ctx.layer, false);
    const light = canvas(ctx.layer);
    const orbit = (s: number, alpha: number, r: number): void => {
      for (let k = 0; k < 2; k++) {
        const a0 = s * 4 + k * Math.PI;
        light.g.lineWidth = 2;
        light.g.strokeColor = col(p.accent, alpha);
        for (let j = 0; j <= 10; j++) {
          const q = polar(at, a0 + j * 0.11, r, 0.55);
          if (j === 0) light.g.moveTo(q.x, q.y);
          else light.g.lineTo(q.x, q.y);
        }
        light.g.stroke();
      }
    };
    // form (0.42 s)
    await over(ctx.layer, 0.42, (t) => {
      body.g.clear();
      light.g.clear();
      orb(light.g, at, p, 18 + 24 * t, 0.4 + 0.4 * t);
      drawCrystal(body.g, at, UP + t * 3, 50, 22, p, t);
      orbit(t, 0.8 * t, 22 + 18 * t);
    });
    // tension (0.12 s): it trembles and the light swells
    await over(ctx.layer, 0.12, (t) => {
      body.g.clear();
      light.g.clear();
      const q = shift(at, Math.sin(t * 70) * 2.5, 0);
      orb(light.g, q, p, 42 + 34 * t, 0.9);
      drawCrystal(body.g, q, UP + 3 + t * 0.6, 50, 22, p, 1);
      orbit(1 + t, 0.9, 40 - 10 * t);
    });
    body.done();
    light.done();
    // shatter
    flash(ctx.layer, at, [p.core], 50, 150, 0.2, 1);
    ring(ctx.layer, at, [p.accent], 20, 120, 0.3, 0.85);
    ring(ctx.layer, at, [p.main], 10, 80, 0.45, 0.5);
    void burst(ctx.layer, at, 12, { color: [p.core, p.accent, p.main, p.deep], kind: "blade", life: [0.25, 0.5], size: [24, 6], alpha: 1, speed: [120, 340], drag: 2, spin: [-12, 12], gravity: -120, stretch: 1.1 });
    glitter(ctx.layer, at, p, 22, 22);
    ctx.onBeat?.(i);
    await wait(ctx.layer, 0.25);
  }
};

// ---- Q: three shards form in a fan, a held breath, released one after another with silk trails ----

const shardBolt = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  const n = hops.length;
  const home = shift(ctx.from, 0, 36);
  // anticipation on the caster: light gathers and a soft ground ring turns in
  ring(ctx.layer, shift(ctx.from, 0, -40), [p.accent], 130, 50, 0.7, 0.5);
  void over(ctx.layer, 0.7, (t) => {
    for (let k = 0; k < 2; k++) {
      const a = Math.random() * TAU;
      const r = 90 * (1.2 - t * 0.5);
      emit(ctx.layer, polar(home, a, r), { color: [p.accent, p.core, p.main], kind: "dot", life: [0.2, 0.26], size: [6, 1], alpha: 1, speed: [r * 4, r * 4.5], angle: [a + Math.PI, a + Math.PI] });
    }
  });
  const gap = 0.2;
  await Promise.all(
    hops.map(async (h, i) => {
      const fan = (i - (n - 1) / 2) * 44;
      const hover = shift(h.from, fan, 62 - Math.abs(fan) * 0.2);
      const dir0 = UP + (n > 1 ? -fan * 0.009 : 0);
      const releaseAt = 0.92 + i * gap;
      await crystalFlight(ctx.layer, p, { hover, dir0, target: h.to, delay: i * 0.1, formSecs: 0.5, releaseAt, flySecs: 0.34, len: 72, wid: 18, bow: fan * 0.6, trail: 1.5 });
      payoff(ctx.layer, h.to, hover, p, 0.95);
      ctx.onBeat?.(i);
    }),
  );
  await wait(ctx.layer, 0.3);
};

// ---- E: spires grow from the ground one by one, the ward closes, holds shimmering, then dissolves into glitter ----

const ward = async (ctx: VfxCtx): Promise<void> => {
  const hops = hopsOf(ctx);
  const p = ctx.palette;
  const at = hops[0]?.to ?? ctx.from;
  const feet = shift(at, 0, -62);
  const rnd = seeded(at.x * 7 + at.y);
  const N = 7;
  const spires = Array.from({ length: N }, (_, i) => {
    const a = (i / N) * TAU + 0.3;
    return { x: Math.cos(a) * 84, y: Math.sin(a) * 30, h: 66 + rnd() * 34, lean: (rnd() - 0.5) * 0.3, w: 22 + rnd() * 6, order: i };
  });
  spires.sort((a, b) => b.y - a.y);
  spires.forEach((s, i) => (s.order = i));
  const BUILD = 1.0;
  const TENSION = 0.15;
  const HOLD = 0.45;
  const FADE = 0.4;
  const body = canvas(ctx.layer, false);
  const light = canvas(ctx.layer);
  /** s = seconds since the start of the skill; `fade` 1..0 while dissolving. */
  const draw = (s: number, fade: number): void => {
    body.g.clear();
    light.g.clear();
    const swell = ramp(s, BUILD, BUILD + TENSION);
    for (const sp of spires) {
      const t0 = 0.25 + sp.order * 0.1;
      const form = ramp(s, t0, t0 + 0.4);
      if (form <= 0) continue;
      const h = sp.h * (0.2 + 0.8 * ease.out(form));
      const c = { x: feet.x + sp.x, y: feet.y + sp.y + h * 0.5 };
      const shimmer = s > BUILD + TENSION ? 0.5 + 0.5 * Math.sin(s * 7 + sp.order) : 0;
      orb(light.g, c, p, sp.w * (1.2 + swell * 0.6), (0.3 + 0.35 * form + 0.25 * swell + 0.2 * shimmer) * fade);
      drawCrystal(body.g, c, UP + sp.lean, h * 1.0, sp.w, p, form, 0.9 * fade);
    }
    if (s < BUILD + TENSION) {
      // the ground ring turning in under the ward, drawn as a squashed orbit
      light.g.lineWidth = 2;
      light.g.strokeColor = col(p.accent, 0.6 * Math.min(1, s * 3));
      for (let j = 0; j <= 40; j++) {
        const q = polar(feet, s * 1.2 + (j / 40) * TAU, 96, 0.34);
        if (j === 0) light.g.moveTo(q.x, q.y);
        else light.g.lineTo(q.x, q.y);
      }
      light.g.stroke();
    }
  };
  // anticipation + build: a slow gathering ring and motes rising from the ground while the spires form one by one
  ring(ctx.layer, feet, [p.accent], 220, 90, 0.5, 0.6, true);
  void over(ctx.layer, BUILD, () => {
    const a = Math.random() * TAU;
    emit(ctx.layer, polar(feet, a, 96, 0.34), { color: [p.accent, p.core], kind: "dot", life: [0.5, 0.8], size: [7, 1], alpha: 0.9, speed: [30, 80], angle: [UP - 0.2, UP + 0.2], drag: 0.6 });
  });
  await over(ctx.layer, BUILD + TENSION, (t) => draw(t * (BUILD + TENSION), 1));
  // release: the wall closes, one beat per hop
  flash(ctx.layer, at, [p.core], 60, 200, 0.28, 0.9);
  ring(ctx.layer, at, [p.accent], 230, 70, 0.45, 0.9);
  ring(ctx.layer, feet, [p.main], 40, 220, 0.6, 0.5);
  groundWave(ctx.layer, feet, p, 130, 0.6);
  for (let i = 0; i < Math.max(1, hops.length); i++) ctx.onBeat?.(i);
  // the ward holds shimmering, then dissolves into glitter, behind the promise
  void (async (): Promise<void> => {
    const t0 = BUILD + TENSION;
    await over(ctx.layer, HOLD, (t) => {
      draw(t0 + t * HOLD, 1);
      if (Math.random() < 0.4) emit(ctx.layer, shift(feet, (Math.random() - 0.5) * 170, 30 + Math.random() * 80), { color: [p.core, p.accent], kind: "dot", life: [0.3, 0.5], size: [8, 1], alpha: 0.9, speed: [0, 12], drag: 1 });
    });
    for (const sp of spires) glitter(ctx.layer, { x: feet.x + sp.x, y: feet.y + sp.y + sp.h * 0.5 }, p, 7, 14);
    await over(ctx.layer, FADE, (t) => draw(t0 + HOLD, 1 - t));
    body.done();
    light.done();
    aura(ctx.layer, at, p, 0.7);
  })();
  await wait(ctx.layer, 0.3);
};

// ---- reflect: a mirror crystal flares at the warded unit, then the shared reflect motif ----

const reflect = async (ctx: VfxCtx): Promise<void> => {
  const h = ctx.hops?.[0];
  const at = h?.from ?? ctx.from;
  const back = h?.to ?? ctx.to[0] ?? ctx.from;
  const p = ctx.palette;
  const body = canvas(ctx.layer, false);
  const light = canvas(ctx.layer);
  const dir = Math.atan2(back.y - at.y, back.x - at.x);
  await over(ctx.layer, 0.4, (t) => {
    body.g.clear();
    light.g.clear();
    const c = polar(at, dir, 30);
    orb(light.g, c, p, 30 + 30 * t, 0.4 + 0.5 * t);
    drawCrystal(body.g, c, dir + Math.PI / 2, 64, 26, p, ramp(t, 0, 0.8), 1 - ramp(t, 0.85, 1) * 0.5);
  });
  body.done();
  light.done();
  flash(ctx.layer, at, [p.core], 50, 160, 0.22, 1);
  await wait(ctx.layer, 0.1);
  await reflectBack(ctx.layer, at, back, p, 1.3);
  glitter(ctx.layer, back, p, 14, 22);
  ctx.onBeat?.(0);
  await wait(ctx.layer, 0.25);
};

// ---- R: light gathers, a big slanted shard forms over every enemy, a held breath, then the volley falls ----

const shardfall = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const k = ctx.power;
  const hops = hopsOf(ctx);
  const home = shift(ctx.from, 0, 36);
  const FORM = 1.05;
  const RELEASE = 1.75;
  const GAP = 0.14;
  // the caster: a slow gathering, a ground ring that tightens, a growing light
  ring(ctx.layer, shift(ctx.from, 0, -40), [p.accent], 260, 70, 1.0, 0.55);
  ring(ctx.layer, shift(ctx.from, 0, -40), [p.main], 180, 40, 1.4, 0.4);
  emit(ctx.layer, home, { color: [p.deep], kind: "glow", life: [1.6, 1.6], size: [60, 190], alpha: 0.5 });
  void over(ctx.layer, RELEASE - 0.2, (t) => {
    for (let j = 0; j < 3; j++) {
      const a = Math.random() * TAU;
      const r = 150 * (1.2 - t * 0.5);
      emit(ctx.layer, polar(home, a, r), { color: [p.accent, p.core, p.main], kind: "dot", life: [0.22, 0.3], size: [8, 2], alpha: 1, speed: [r * 3.6, r * 4.2], angle: [a + Math.PI, a + Math.PI] });
    }
    if (Math.random() < 0.3 + t * 0.4) emit(ctx.layer, home, { color: [p.core], kind: "glow", life: [0.2, 0.2], size: [50 + 60 * t, 90 + 90 * t], alpha: 0.5 + 0.4 * t });
  });
  // release moment: a pulse of light leaves the caster
  void (async (): Promise<void> => {
    await wait(ctx.layer, RELEASE);
    flash(ctx.layer, home, [p.core], 90, 300, 0.4, 1);
    ring(ctx.layer, home, [p.accent], 40, 300, 0.5, 0.9);
    void burst(ctx.layer, home, 16, { color: [p.core, p.accent, p.main], kind: "blade", life: [0.35, 0.6], size: [30, 6], alpha: 1, speed: [160, 380], angle: [UP - 1, UP + 1], drag: 1.6, align: true, stretch: 2.4 });
  })();
  await Promise.all(
    hops.map(async (h, i) => {
      const top = { x: h.to.x + 80, y: Math.min(h.to.y + 330, 500) };
      const dir0 = Math.atan2(h.to.y - top.y, h.to.x - top.x);
      // the target is marked by a slowly closing ring, twice
      void (async (): Promise<void> => {
        await wait(ctx.layer, 0.2 + i * 0.1);
        ring(ctx.layer, h.to, [p.accent], 130, 34, 0.9, 0.6);
        await wait(ctx.layer, 0.7);
        ring(ctx.layer, h.to, [p.core], 90, 28, 0.6, 0.8);
      })();
      await crystalFlight(ctx.layer, p, { hover: top, dir0, target: h.to, delay: 0.15 + i * 0.1, formSecs: FORM, releaseAt: RELEASE + i * GAP, flySecs: 0.34, len: 150, wid: 42, bow: 0, trail: 1.3 });
      payoff(ctx.layer, h.to, top, p, k * 0.85);
      groundWave(ctx.layer, shift(h.to, 0, -50), p, 150, 0.6);
      ctx.onBeat?.(i);
    }),
  );
  await wait(ctx.layer, 0.3);
};

const install = (): void => {
  registerSkillVfx(basicKey("lirien"), basic);
  registerSkillVfx(skillKey("lirien", "p"), passive);
  registerSkillVfx(skillKey("lirien", "q"), shardBolt);
  registerSkillVfx(skillKey("lirien", "e"), ward);
  registerSkillVfx(skillKey("lirien", "r"), shardfall);
  registerSkillVfx(KEY_REFLECT, reflect, "Phản chiêu (E)");
};

defineVariant("lirien-v1", "lirien", "Pha lê điện ảnh: kết tinh từng mặt, nín nhịp căng, phóng sạch, nổ lớn rồi bụi sáng rơi chậm", install);
