// VFX of Seluna, the Starhealer: "Cinematic Starlight", the style the owner approved on 2026-11-30 (docs/VFX.md, "Phong cách chốt"),
// translated from Lirien's crystal into starlight. Every skill plays four readable phases: faceted eight-point stars and gold petals
// form facet by facet (anticipation), a held beat of tension (stars quiver, light runs tip to tip, constellation lines draw), a clean
// release (travel), a big payoff, then slow drifting star specks (aftermath). Thin ~1 px lines, three-tone facets with ridge lines,
// inner glint and rim light, 4-point glints, flickering dust. No circles or expanding rings: ripples are fans of petals, links are
// constellation lines, shields are standing star plates, heals are threads of starlight climbing. No staff is drawn.
// Icons: Q = the falling star with a comet tail; E = two hands and a ribbon of gold petals; R = a big star over a sky of small
// stars and a wide pillar of light; P = the faceted eight-point star; basic = a small star bolt (thinner than Q).
//
// Timings (seconds, speed 1): basic ~1.0, P ~0.8, Q ~1.8 (star ~1.35 + wisp and self heal), E ~2.0 (beat ~1.6), R ~3.0 (promise ~2.9).
// onBeat fires on each landing / shield close / heal rise, in hop order.
import type { Graphics } from "cc";
import "../variants/seluna-v1";
import "../scenarios/seluna";
import { defineVariant, VARIANTS } from "../variants/index";
import { clamp, ease, emit, fly, flash, lerp, over, polar, shift, sparks, TAU, tint, UP, wait } from "../helpers";
import { canvas, col, shards, softBeam } from "../kit";
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import { seeded, taper } from "../shape";
import type { Hop, Palette, Pt, VfxCtx } from "../types";

// ---- shared craft (copied into each hero file, in the style of lirien.ts) ----

type Layer = VfxCtx["layer"];
type Mote = "diamond" | "star" | "leaf";
type Shape = "spindle" | "leaf" | "blade";

/** The hops to play: the engine's, else one damage hop per target. */
const hopsOf = (ctx: VfxCtx): Hop[] => ctx.hops ?? (ctx.to.length ? ctx.to : [ctx.from]).map((to) => ({ from: ctx.from, to, kind: "damage" as const }));

const ramp = (v: number, a: number, b: number): number => clamp((v - a) / (b - a), 0, 1);
/** Stable pseudo random 0..1 from numbers (a form keeps its shape between frames). */
const hash = (...n: number[]): number => {
  let s = 0;
  n.forEach((v, i) => (s += v * (12.9898 + i * 7.233)));
  const x = Math.sin(s) * 43758.5453;
  return x - Math.floor(x);
};

const line = (g: Graphics, a: Pt, b: Pt, w: number, color: number, alpha: number): void => {
  if (alpha <= 0.01) return;
  g.lineWidth = w;
  g.strokeColor = col(color, alpha);
  g.moveTo(a.x, a.y);
  g.lineTo(b.x, b.y);
  g.stroke();
};

const fillPoly = (g: Graphics, pts: Pt[], color: number, alpha: number): void => {
  if (alpha <= 0.01) return;
  g.fillColor = col(color, alpha);
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  g.close();
  g.fill();
};

/** A 4-point twinkle (long thin cross) at `c`. */
const glint4 = (g: Graphics, c: Pt, r: number, rot: number, color: number, alpha: number): void => {
  if (r < 0.5 || alpha <= 0.01) return;
  const pts: Pt[] = [];
  for (let i = 0; i < 8; i++) pts.push(polar(c, rot + (i * TAU) / 8, i % 2 === 0 ? r : r * 0.14));
  fillPoly(g, pts, color, alpha);
};

/** A tiny rhombus. */
const diamond = (g: Graphics, c: Pt, r: number, color: number, alpha: number): void => fillPoly(g, [{ x: c.x, y: c.y + r * 1.5 }, { x: c.x + r, y: c.y }, { x: c.x, y: c.y - r * 1.5 }, { x: c.x - r, y: c.y }], color, alpha);

interface FormOpts {
  seed?: number;
  /** 0..1: a bright segment runs once along the rim. */
  sweep?: number;
  shape?: Shape;
}

/**
 * A flat cel form along `dir`, built facet by facet (`form` 0..1): dark body, shaded half, lit half, light facet, sliver
 * facet, ridge line, inner glint, thin bright rim (and fine barbs on a leaf). Opaque layer. Shoulders differ per `seed`.
 */
const drawForm = (g: Graphics, c: Pt, dir: number, len0: number, wid0: number, p: Palette, form: number, a = 1, o: FormOpts = {}): void => {
  const seed = o.seed ?? 0;
  const shape = o.shape ?? "spindle";
  const sc = 0.25 + 0.75 * ease.out(clamp(form, 0, 1));
  const len = len0 * sc;
  const wid = wid0 * sc;
  const cs = Math.cos(dir);
  const sn = Math.sin(dir);
  const T = (u: number, v: number): Pt => ({ x: c.x + cs * u * len - sn * v * wid, y: c.y + sn * u * len + cs * v * wid });
  const h1 = hash(seed, 1);
  const h2 = hash(seed, 2);
  const h3 = hash(seed, 3);
  const h4 = hash(seed, 4);
  let u1 = 0.1 + 0.16 * h1;
  let u2 = -0.3 - 0.12 * h2;
  let wa = 0.5;
  let wb = 0.26 + 0.12 * h3;
  let wc = 0.26 + 0.12 * h4;
  let wd = 0.5;
  if (shape === "leaf") {
    u1 = 0.1 + 0.1 * h1;
    u2 = -0.24 - 0.1 * h2;
    wa = 0.44;
    wb = 0.36 + 0.08 * h3;
    wc = 0.36 + 0.08 * h4;
    wd = 0.44;
  } else if (shape === "blade") {
    u1 = 0.3 + 0.08 * h1;
    u2 = -0.34 - 0.08 * h2;
    wa = 0.3;
    wb = 0.24 + 0.05 * h3;
    wc = 0.24 + 0.05 * h4;
    wd = 0.3;
  }
  const rim = [T(0.5, 0), T(u1, wa), T(u2, wb), T(-0.5, 0), T(u2 + 0.04, -wc), T(u1 + 0.05, -wd)];
  const shade = tint(p.main, p.deep, 0.45);
  const lit = tint(p.main, p.accent, 0.45);
  fillPoly(g, rim, p.deep, Math.min(1, 0.4 + form * 3) * a);
  fillPoly(g, [rim[0], rim[1], rim[2], rim[3]], shade, ramp(form, 0.2, 0.42) * a);
  fillPoly(g, [rim[0], rim[3], rim[4], rim[5]], p.main, ramp(form, 0.32, 0.55) * a);
  fillPoly(g, [rim[0], rim[1], T(0.0, 0.16)], p.accent, 0.9 * ramp(form, 0.5, 0.7) * a);
  fillPoly(g, [rim[0], rim[5], T(0.05, -0.18)], lit, 0.9 * ramp(form, 0.58, 0.78) * a);
  fillPoly(g, [T(-0.1, 0.1), T(-0.34, 0.22), T(-0.46, 0), T(-0.2, 0.02)], tint(p.accent, p.main, 0.4), 0.7 * ramp(form, 0.66, 0.85) * a);
  line(g, T(0.5, 0), T(-0.5, 0), 0.8, p.core, 0.7 * ramp(form, 0.72, 0.92) * a);
  if (shape === "leaf") {
    for (let k = 0; k < 4; k++) {
      const u = 0.32 - k * 0.17;
      const w = 0.34 * (1 - Math.abs(u) * 1.3);
      line(g, T(u, 0), T(u - 0.15, w), 0.7, p.accent, 0.6 * ramp(form, 0.78, 1) * a);
      line(g, T(u, 0), T(u - 0.15, -w), 0.7, p.accent, 0.6 * ramp(form, 0.78, 1) * a);
    }
  }
  fillPoly(g, [T(0.26, 0.2), T(0.22, 0.26), T(0.18, 0.2), T(0.22, 0.14)], p.core, ramp(form, 0.8, 1) * a);
  g.lineWidth = 0.9;
  g.strokeColor = col(p.accent, 0.85 * a);
  g.moveTo(rim[0].x, rim[0].y);
  for (let i = 1; i < rim.length; i++) g.lineTo(rim[i].x, rim[i].y);
  g.close();
  g.stroke();
  if (o.sweep !== undefined && o.sweep > 0 && o.sweep < 1 && form > 0.9) {
    const at = (f: number): Pt => {
      const x = (((f % 1) + 1) % 1) * rim.length;
      const i = Math.floor(x);
      const q = rim[i];
      const r = rim[(i + 1) % rim.length];
      return { x: lerp(q.x, r.x, x - i), y: lerp(q.y, r.y, x - i) };
    };
    const f0 = o.sweep * 1.2;
    for (let k = 0; k < 6; k++) line(g, at(f0 + k * 0.03), at(f0 + (k + 1) * 0.03), 1.5 - k * 0.15, p.core, (1 - k / 6) * a);
  }
};

type Drawer = (g: Graphics, c: Pt, dir: number, len: number, wid: number, p: Palette, form: number, a: number, o: FormOpts) => void;

/** Soft elongated light behind a form (a beam along its axis, not a circle). Additive layer. */
const halo = (g: Graphics, c: Pt, dir: number, len: number, wid: number, p: Palette, k: number): void => {
  softBeam(g, polar(c, dir + Math.PI, len * 0.7), polar(c, dir, len * 0.7), p, wid * 1.8, 0.5 * k);
  softBeam(g, polar(c, dir + UP, wid * 1.4), polar(c, dir - UP, wid * 1.4), p, wid * 0.7, 0.25 * k);
};

/** Twinkles at the tip and shoulder of a form, each on its own beat. Additive layer. */
const facetGlints = (g: Graphics, c: Pt, dir: number, len: number, wid: number, p: Palette, time: number, seed: number, k = 1): void => {
  const spots: [number, number][] = [[0.5, 0], [0.12, 0.4], [-0.3, -0.22]];
  spots.forEach(([u, v], i) => {
    const pulse = Math.max(0, Math.sin(time * 6 + seed * 3 + i * 2.1)) ** 8;
    const at = { x: c.x + Math.cos(dir) * u * len - Math.sin(dir) * v * wid, y: c.y + Math.sin(dir) * u * len + Math.cos(dir) * v * wid };
    glint4(g, at, (6 + len * 0.22) * pulse * k, dir + 0.2, p.core, 0.95 * pulse);
  });
};

/** Thin straight streaks (rays / currents / threads) reaching out from `b`, each ending in a diamond; `pr` 0..1 is the growth. */
const streaks = (g: Graphics, b: Pt, dirs: number[], len: number, pr: number, p: Palette, a: number, sq = 1): void => {
  if (pr <= 0 || a <= 0.01) return;
  dirs.forEach((d, i) => {
    const l = len * (0.6 + 0.4 * hash(i, 5)) * pr;
    const e = polar(b, d, l, sq);
    line(g, polar(b, d, l * 0.12, sq), e, 1, i % 2 ? p.core : p.accent, a * 0.8);
    const m = polar(b, d, l * 0.55, sq);
    line(g, m, polar(m, d + 0.7, l * 0.22, sq), 0.8, p.core, a * 0.55);
    if (pr > 0.9) diamond(g, e, 1.6, p.core, a);
  });
};

interface BloomOpts {
  n?: number;
  secs?: number;
  alpha?: number;
  sq?: number;
  rot?: number;
  /** Total sweep of the fan: TAU is all around; a smaller value fans around `rot`. */
  arc?: number;
  /** Where the petals start (fraction of the radius). */
  from?: number;
}

/**
 * Thin lens petals radiating from `at` (r0 < r1 opening, r0 > r1 closing): each a fill, a 1 px edge, a ridge line and a diamond
 * tip; long and short alternate. The no-circle replacement for a ripple.
 */
const bloom = (layer: Layer, at: Pt, p: Palette, r0: number, r1: number, o: BloomOpts = {}): Promise<void> => {
  const c = canvas(layer);
  const n = o.n ?? 9;
  const secs = o.secs ?? 0.55;
  const arc = o.arc ?? TAU;
  const rot = o.rot ?? 0.3;
  const sq = o.sq ?? 1;
  const alpha = o.alpha ?? 0.85;
  const near = o.from ?? 0.22;
  return over(layer, secs, (t) => {
    const g = c.g;
    g.clear();
    const r = lerp(r0, r1, ease.out(t));
    const fade = Math.min(ramp(t, 0, 0.12), 1 - ramp(t, 0.5, 1)) * alpha;
    for (let i = 0; i < n; i++) {
      const ang = arc >= TAU - 0.01 ? rot + (i / n) * TAU : rot - arc / 2 + (arc * i) / Math.max(1, n - 1);
      const reach = r * (i % 2 ? 0.66 : 1) * (0.88 + 0.12 * hash(i, 8));
      const w = reach * 0.13;
      const b = polar(at, ang, reach * near, sq);
      const tip = polar(at, ang, reach, sq);
      const mid = polar(at, ang, reach * 0.55, sq);
      const l = polar(mid, ang + UP, w, sq);
      const r2 = polar(mid, ang - UP, w, sq);
      fillPoly(g, [b, l, tip, r2], p.main, 0.13 * fade);
      line(g, b, l, 0.9, p.accent, 0.9 * fade);
      line(g, l, tip, 0.9, p.accent, 0.9 * fade);
      line(g, tip, r2, 0.9, p.accent, 0.9 * fade);
      line(g, r2, b, 0.9, p.accent, 0.9 * fade);
      line(g, b, tip, 0.7, p.core, 0.6 * fade);
      diamond(g, tip, 1.3 + reach * 0.015, p.core, fade);
    }
  }).then(() => c.done());
};

/** Star twinkles that pop and fade at random moments within `secs`. */
const glints = (layer: Layer, at: Pt, p: Palette, n: number, spread: number, secs: number, size = 26): void => {
  for (let i = 0; i < n; i++) {
    const pt = { x: at.x + (Math.random() - 0.5) * spread * 2, y: at.y + (Math.random() - 0.5) * spread * 1.4 };
    const s = size * (0.5 + Math.random() * 0.8);
    const rot = (Math.random() - 0.5) * 0.6;
    void (async (): Promise<void> => {
      await wait(layer, Math.random() * secs);
      const life = 0.22 + Math.random() * 0.2;
      for (const [k, w, c] of [[1, 0.1, p.core], [0.55, 0.1, p.accent]] as [number, number, number][]) {
        emit(layer, pt, { color: [c], kind: "blade", life: [life, life], size: [s * k, s * k * w], alpha: 1, rotation: rot });
        emit(layer, pt, { color: [c], kind: "blade", life: [life, life], size: [s * k, s * k * w], alpha: 1, rotation: rot + UP });
      }
      emit(layer, pt, { color: [p.core], kind: "blade", life: [life * 0.8, life * 0.8], size: [s * 0.5, s * 0.05], alpha: 0.8, rotation: rot + 0.785 });
      emit(layer, pt, { color: [p.core], kind: "blade", life: [life * 0.8, life * 0.8], size: [s * 0.5, s * 0.05], alpha: 0.8, rotation: rot - 0.785 });
    })();
  }
};

/** Specks that flicker as they catch the light, hang, and drift down (or rise). Background. */
const dustField = (layer: Layer, at: Pt, p: Palette, n: number, spread: number, secs = 1.3, up = false, mote: Mote = "diamond"): void => {
  const c = canvas(layer);
  const pal = p.dust ?? [p.accent, p.core];
  const bits = Array.from({ length: n }, () => ({
    x: at.x + (Math.random() - 0.5) * spread * 2,
    y: at.y + (Math.random() - 0.5) * spread,
    vx: (Math.random() - 0.5) * 40,
    vy: 20 + Math.random() * 50,
    ph: Math.random() * TAU,
    r: 1.2 + Math.random() * 2.2,
    life: 0.6 + Math.random() * 0.4,
    col: pal[Math.floor(Math.random() * pal.length)],
  }));
  void over(layer, secs, (t) => {
    c.g.clear();
    const time = t * secs;
    for (const b of bits) {
      const u = time / (secs * b.life);
      if (u >= 1) continue;
      const flick = 0.25 + 0.75 * Math.sin(b.ph + time * 11) ** 2;
      const pt = { x: b.x + b.vx * time * (1 - 0.3 * time), y: b.y + (up ? 1 : -1) * b.vy * time * 0.55 };
      const al = flick * (1 - u * u) * 0.95;
      if (mote === "star") glint4(c.g, pt, b.r * 2.4, 0, b.col, al);
      else if (mote === "leaf") line(c.g, pt, polar(pt, b.ph + time * 3, b.r * 3.4), 1, b.col, al);
      else diamond(c.g, pt, b.r, b.col, al);
      if (flick > 0.93) glint4(c.g, pt, b.r * 3.4, 0.2, p.core, 0.9 * (1 - u));
    }
  }).then(() => c.done());
};

/** Small forms thrown from a contact that grow, drift and fade, with thin streaks reaching out. */
const scatter = (layer: Layer, at: Pt, from: Pt, p: Palette, k: number, shape: Shape, draw?: Drawer): void => {
  const body = canvas(layer, false);
  const light = canvas(layer);
  const rnd = seeded(at.x * 3.1 + at.y + 7);
  const back = Math.atan2(from.y - at.y, from.x - at.x);
  const n = Math.max(5, Math.round(7 * k));
  const bits = Array.from({ length: n }, (_, i) => {
    const dir = i < n * 0.6 ? back + (rnd() - 0.5) * 2.6 : rnd() * TAU;
    return { dir, dist: (36 + rnd() * 80) * k, len: (16 + rnd() * 34) * k, wid: (6 + rnd() * 9) * k, seed: i + 1, spin: (rnd() - 0.5) * 1.2 };
  });
  const dirs = Array.from({ length: 6 }, (_, i) => (i / 6) * TAU + rnd());
  void over(layer, 0.8, (t) => {
    body.g.clear();
    light.g.clear();
    const fade = 1 - ramp(t, 0.6, 1);
    for (const b of bits) {
      const pos = polar(at, b.dir, b.dist * ease.out(Math.min(1, t * 1.7)));
      const pt = { x: pos.x, y: pos.y - t * t * 18 };
      const form = ramp(t, 0, 0.3);
      const d = b.dir + b.spin * t;
      halo(light.g, pt, d, b.len * 0.8, b.wid, p, form * fade * 0.8);
      (draw ?? drawForm)(body.g, pt, d, b.len, b.wid, p, form, fade, { seed: b.seed, shape });
    }
    streaks(light.g, at, dirs, 70 * k, ease.out(ramp(t, 0, 0.5)), p, fade, 0.5);
  }).then(() => {
    body.done();
    light.done();
  });
};

interface PayoffOpts {
  shape: Shape;
  mote: Mote;
  draw?: Drawer;
  /** Fan the bloom around this angle instead of all around. */
  fan?: number;
  petals?: number;
}

/** The big payoff at a contact: a small core flash, a bloom of petals, scattered forms, glints, thrown sparks, drifting specks. */
const payoff = (layer: Layer, at: Pt, from: Pt, p: Palette, k: number, o: PayoffOpts): void => {
  flash(layer, at, [p.core], 40 * k, 120 * k, 0.14, 1);
  void bloom(layer, shift(at, 0, -24), p, 24 * k, 120 * k, { n: o.petals ?? 9, secs: 0.55, sq: 0.55, arc: o.fan === undefined ? TAU : 3.2, rot: o.fan ?? 0.3 });
  scatter(layer, at, from, p, k, o.shape, o.draw);
  glints(layer, at, p, Math.round(5 + 3 * k), 40 * k, 0.5, 34 * k);
  const back = Math.atan2(from.y - at.y, from.x - at.x);
  sparks(layer, at, Math.round(8 * k), [p.core, p.accent, p.main], [160, 420], { angle: [back - 1.2, back + 1.2], size: [22, 3], life: [0.22, 0.45] });
  void shards(layer, at, p, Math.round(5 * k), [120, 340], [back - 1.5, back + 1.5], 18);
  dustField(layer, at, p, Math.round(26 * k), 44 * k, 1.4, false, o.mote);
};

interface Flight {
  hover: Pt;
  /** Resting direction while it forms (radians). */
  dir0: number;
  target: Pt;
  delay: number;
  formSecs: number;
  /** Seconds after the call starts when it leaves (>= delay + formSecs). */
  releaseAt: number;
  flySecs: number;
  len: number;
  wid: number;
  bow: number;
  trail: number;
  seed: number;
  shape: Shape;
  draw?: Drawer;
  /** Satellite small forms condensing around the main one (0..3). */
  sats?: number;
  /** Hero decoration on the light layer: phase "form" | "hold" | "fly", t 0..1. */
  deco?: (g: Graphics, at: Pt, dir: number, t: number, phase: "form" | "hold" | "fly") => void;
}

/**
 * One form's whole life up to contact: it forms facet by facet at `hover` (a glint on each new facet, small satellites
 * condensing around it), holds quivering while light runs along its rim (the beat of tension), then flies to `target` with a
 * silk trail. Resolves exactly on contact.
 */
const formFlight = async (layer: Layer, p: Palette, o: Flight): Promise<void> => {
  if (o.delay > 0) await wait(layer, o.delay);
  const draw: Drawer = o.draw ?? ((g, c, d, l, w, pp, f, a, op) => drawForm(g, c, d, l, w, pp, f, a, { ...op, shape: o.shape }));
  const body = canvas(layer, false);
  const light = canvas(layer);
  const marks = [0.3, 0.55, 0.8];
  let seen = 0;
  const nSat = o.sats ?? 3;
  const sat = Array.from({ length: nSat }, (_, i) => ({ a: o.dir0 + (i - 1) * 1.7 + 0.5, r: o.len * (0.55 + 0.2 * hash(o.seed, i)), l: o.len * 0.22, w: o.wid * 0.3 }));
  await over(layer, o.formSecs, (t) => {
    body.g.clear();
    light.g.clear();
    const at = shift(o.hover, 0, Math.sin(t * 5) * 3);
    const dir = o.dir0 + (1 - t) * 0.9;
    halo(light.g, at, dir, o.len * (0.4 + 0.6 * t), o.wid, p, 0.4 + 0.6 * t);
    draw(body.g, at, dir, o.len, o.wid, p, t, 1, { seed: o.seed });
    sat.forEach((s, i) => {
      const f = ramp(t, 0.15 + i * 0.2, 0.55 + i * 0.2);
      draw(body.g, polar(at, s.a + t * 1.2, s.r * (0.5 + 0.5 * f)), s.a + t * 2, s.l, s.w, p, f, 0.9, { seed: o.seed + i + 5 });
    });
    if (seen < marks.length && t >= marks[seen]) {
      const pt = polar(at, o.dir0 + seen * 1.9, o.len * 0.3);
      seen++;
      glints(layer, pt, p, 1, 4, 0.01, o.len * 0.5);
    }
    facetGlints(light.g, at, dir, o.len * t, o.wid, p, t, o.seed, 0.6);
    o.deco?.(light.g, at, dir, t, "form");
  });
  const hold = Math.max(0.05, o.releaseAt - o.delay - o.formSecs);
  await over(layer, hold, (t) => {
    body.g.clear();
    light.g.clear();
    const jit = Math.sin(t * 90) * 2 * t;
    const at = shift(o.hover, jit, Math.sin(t * 5 + 5) * 3);
    halo(light.g, at, o.dir0, o.len, o.wid, p, 1 + 0.8 * t);
    draw(body.g, at, o.dir0, o.len, o.wid, p, 1, 1, { seed: o.seed, sweep: (t * 1.6) % 1 });
    sat.forEach((s, i) => draw(body.g, polar(at, s.a + 1.2 + t * 0.4, s.r), s.a + 2 + t, s.l, s.w, p, 1, 0.9, { seed: o.seed + i + 5 }));
    facetGlints(light.g, at, o.dir0, o.len, o.wid, p, t + 1, o.seed, 1 + t);
    if (t > 0.6) softBeam(light.g, at, polar(at, o.dir0, o.len * 1.1), p, o.wid * 0.9, (t - 0.6) * 1.5);
    o.deco?.(light.g, at, o.dir0, t, "hold");
  });
  const a = o.hover;
  const dx = o.target.x - a.x;
  const dy = o.target.y - a.y;
  const l = Math.hypot(dx, dy) || 1;
  const path = (t: number): Pt => {
    const off = o.bow * 4 * t * (1 - t);
    return { x: a.x + dx * t - (dy / l) * off, y: a.y + dy * t + (dx / l) * off };
  };
  const pts: Pt[] = [];
  glints(layer, a, p, 3, o.len * 0.3, 0.1, o.len * 0.9);
  await fly(layer, path, o.flySecs, (pt, t, dir) => {
    body.g.clear();
    light.g.clear();
    pts.push(pt);
    if (pts.length > 16) pts.shift();
    if (pts.length > 1) {
      taper(light.g, pts, 0, o.wid * o.trail * 1.5, col(p.main, 0.2));
      taper(light.g, pts, 0, o.wid * o.trail, col(p.accent, 0.38));
      taper(light.g, pts, 0, o.wid * o.trail * 0.3, col(p.core, 0.9));
    }
    halo(light.g, pt, dir, o.len, o.wid, p, 1.2);
    draw(body.g, pt, dir, o.len, o.wid, p, 1, 1, { seed: o.seed, sweep: t });
    facetGlints(light.g, pt, dir, o.len, o.wid, p, t * 2, o.seed, 1);
    o.deco?.(light.g, pt, dir, t, "fly");
    if (Math.random() < 0.6) emit(layer, polar(pt, Math.random() * TAU, o.wid * 0.5), { color: [p.accent, p.core], kind: "blade", life: [0.3, 0.5], size: [9, 2], alpha: 0.9, speed: [10, 50], drag: 2, gravity: -20, rotation: Math.random() * 3 });
  }, (t) => t * t);
  body.done();
  light.done();
};

/** Motes pulled in toward `at` while it gathers (anticipation). */
const gather = (layer: Layer, at: Pt, p: Palette, secs: number, r: number, perFrame = 2): void => {
  void over(layer, secs, (t) => {
    for (let k = 0; k < perFrame; k++) {
      const a = Math.random() * TAU;
      const rr = r * (1.2 - t * 0.5);
      emit(layer, polar(at, a, rr), { color: [p.accent, p.core, p.main], kind: "blade", life: [0.2, 0.26], size: [10, 2], alpha: 1, speed: [rr * 4, rr * 4.5], angle: [a + Math.PI, a + Math.PI], rotation: a });
    }
  });
};

/**
 * The heal look: thin threads of light climb from the ground and end in twinkles, specks rise, a faint column glows. Never a
 * flash, never thrown sparks. Resolves after `secs`; the rest rises in the background.
 */
const healLight = (layer: Layer, at: Pt, p: Palette, k: number, mote: Mote, secs = 0.7): Promise<void> => {
  const c = canvas(layer);
  const threads = Array.from({ length: 8 }, (_, i) => ({ x: (i - 3.5) * 9 * k + (hash(i, 1) - 0.5) * 6, h: (60 + hash(i, 2) * 70) * k, d: hash(i, 3) * 0.4, ph: hash(i, 4) * TAU }));
  dustField(layer, at, p, Math.round(18 * k), 34 * k, secs + 0.5, true, mote);
  return over(layer, secs, (t) => {
    c.g.clear();
    const fade = Math.min(ramp(t, 0, 0.2), 1 - ramp(t, 0.7, 1));
    softBeam(c.g, shift(at, 0, -30), shift(at, 0, 90 * k), p, 30 * k, 0.22 * fade);
    for (const th of threads) {
      const u = ramp(t, th.d, th.d + 0.6);
      const top = th.h * ease.out(u);
      const x = at.x + th.x + Math.sin(t * 6 + th.ph) * 2;
      const base = at.y - 40;
      line(c.g, { x, y: base }, { x, y: base + top }, 1, p.accent, 0.55 * fade);
      line(c.g, { x, y: base + top * 0.45 }, { x, y: base + top }, 1, p.core, 0.9 * fade);
      glint4(c.g, { x, y: base + top }, 7 * k * (0.6 + 0.4 * Math.sin(t * 14 + th.ph) ** 2), 0, p.core, fade);
    }
  }).then(() => c.done());
};

interface PlateOpts {
  n: number;
  shape: Shape;
  len: number;
  wid: number;
  /** Final ellipse the plates stand on. */
  rx: number;
  ry: number;
  secs: number;
  hold: number;
  /** Lean toward (negative) or away from (positive) the centre. */
  lean: number;
  mote: Mote;
  seed?: number;
  draw?: Drawer;
  /** Thin inner light (currents, glyph lines) on the light layer. */
  inner?: (g: Graphics, at: Pt, u: number, fade: number) => void;
}

/**
 * The shield look: separate plates (petals, blades, feathers) rise and close in around the card, stand holding with light
 * running along their edges, then dissolve into specks. Resolves when they close; hold and dissolve run in the background.
 */
const plates = async (layer: Layer, at: Pt, p: Palette, o: PlateOpts): Promise<void> => {
  const body = canvas(layer, false);
  const light = canvas(layer);
  const seed = o.seed ?? 3;
  const list = Array.from({ length: o.n }, (_, i) => ({ a: (i / o.n) * TAU + 0.35 + 0.2 * hash(seed, i), s: i, k: 0.85 + 0.3 * hash(seed, i, 1) })).sort((x, y) => Math.sin(y.a) - Math.sin(x.a));
  const draw: Drawer = o.draw ?? ((g, c, d, l, w, pp, f, a, op) => drawForm(g, c, d, l, w, pp, f, a, { ...op, shape: o.shape }));
  const frame = (u: number, fade: number, run: number): void => {
    body.g.clear();
    light.g.clear();
    o.inner?.(light.g, at, u, fade);
    for (const pl of list) {
      const form = ramp(u, pl.s * 0.04, 0.55 + pl.s * 0.04);
      if (form <= 0) continue;
      const rf = 1 + (1 - ease.out(u)) * 1.1;
      const len = o.len * pl.k;
      const c = { x: at.x + Math.cos(pl.a) * o.rx * rf, y: at.y + Math.sin(pl.a) * o.ry * rf - 20 + len * 0.45 * ease.out(form) };
      const dir = UP + o.lean * Math.cos(pl.a);
      halo(light.g, c, dir, len * 0.6, o.wid, p, form * fade * 0.8);
      draw(body.g, c, dir, len, o.wid * pl.k, p, form, 0.92 * fade, { seed: seed + pl.s, sweep: run > 0 ? (run * 1.4 + pl.s * 0.13) % 1 : undefined });
      if (form > 0.9 && run > 0) facetGlints(light.g, c, dir, len, o.wid, p, run * 2 + pl.s, pl.s, fade);
    }
  };
  await over(layer, o.secs, (t) => frame(t, 1, 0));
  flash(layer, at, [p.core], 30, 110, 0.14, 0.7);
  glints(layer, shift(at, 0, 30), p, 6, 60, 0.3, 28);
  void (async (): Promise<void> => {
    await over(layer, o.hold, (t) => {
      frame(1, 1, t);
      if (Math.random() < 0.12) glints(layer, shift(at, (Math.random() - 0.5) * o.rx * 2, 20 + Math.random() * o.len), p, 1, 4, 0.05, 24);
    });
    dustField(layer, shift(at, 0, 20), p, 20, o.rx * 0.9, 1.1, false, o.mote);
    await over(layer, 0.4, (t) => frame(1, 1 - t, 0));
    body.done();
    light.done();
  })();
};

// ---- Seluna's own forms: the faceted eight-point star, constellation lines, the gold petal ----

/**
 * A flat cel eight-point star (long points up/down/left/right, short on the diagonals), built facet by facet: dark silhouette,
 * a shaded and a lit half on every point, an inner star, ridge lines, a thin bright rim; `sweep` runs light tip to tip.
 */
const drawStar = (g: Graphics, c: Pt, rot: number, r0: number, p: Palette, form: number, a = 1, sweep?: number): void => {
  const r = r0 * (0.25 + 0.75 * ease.out(clamp(form, 0, 1)));
  const tips = Array.from({ length: 8 }, (_, i) => polar(c, rot + (i * TAU) / 8, i % 2 === 0 ? r : r * 0.64));
  const vals = Array.from({ length: 8 }, (_, i) => polar(c, rot + ((i + 0.5) * TAU) / 8, r * 0.3));
  const shade = tint(p.main, p.deep, 0.45);
  const lit = tint(p.main, p.accent, 0.45);
  const rim: Pt[] = [];
  for (let i = 0; i < 8; i++) rim.push(tips[i], vals[i]);
  fillPoly(g, rim, p.deep, Math.min(1, 0.4 + form * 3) * a);
  for (let i = 0; i < 8; i++) {
    const f = ramp(form, 0.12 + i * 0.07, 0.4 + i * 0.07);
    fillPoly(g, [c, tips[i], vals[i]], shade, f * a);
    fillPoly(g, [c, vals[(i + 7) % 8], tips[i]], i % 2 === 0 ? lit : p.main, f * a);
  }
  const inner = Array.from({ length: 8 }, (_, i) => polar(c, rot + (i * TAU) / 8, i % 2 === 0 ? r * 0.42 : r * 0.2));
  fillPoly(g, inner, p.accent, 0.9 * ramp(form, 0.6, 0.8) * a);
  for (let i = 0; i < 8; i += 2) line(g, c, tips[i], 0.8, p.core, 0.6 * ramp(form, 0.72, 0.92) * a);
  fillPoly(g, [polar(c, rot, r * 0.14), polar(c, rot + UP, r * 0.14), polar(c, rot + Math.PI, r * 0.14), polar(c, rot - UP, r * 0.14)], p.core, ramp(form, 0.8, 1) * a);
  g.lineWidth = 0.9;
  g.strokeColor = col(p.accent, 0.85 * a);
  g.moveTo(rim[0].x, rim[0].y);
  for (let i = 1; i < rim.length; i++) g.lineTo(rim[i].x, rim[i].y);
  g.close();
  g.stroke();
  if (sweep !== undefined && sweep > 0 && sweep < 1 && form > 0.9) {
    const k = Math.floor(sweep * 8 * 1.2) % 8;
    line(g, c, tips[k], 1.5, p.core, 0.95 * a);
    glint4(g, tips[k], r * 0.3, rot, p.core, 0.9 * a);
  }
};

const starDraw: Drawer = (g, c, dir, len, _wid, p, form, a, o) => drawStar(g, c, dir, len * 0.5, p, form, a, o.sweep);
const PAY: PayoffOpts = { shape: "spindle", mote: "star", petals: 11, draw: starDraw };

/** Thin constellation lines through `pts`, drawn up to `prog` (0..1), with a twinkling star at every node. Additive layer. */
const constellation = (g: Graphics, pts: Pt[], prog: number, p: Palette, a: number, time: number): void => {
  const total = (pts.length - 1) * prog;
  for (let i = 0; i < pts.length - 1; i++) {
    const f = clamp(total - i, 0, 1);
    if (f <= 0) break;
    const e = { x: lerp(pts[i].x, pts[i + 1].x, f), y: lerp(pts[i].y, pts[i + 1].y, f) };
    line(g, pts[i], e, 1, p.accent, 0.7 * a);
    line(g, pts[i], e, 0.6, p.core, 0.5 * a);
  }
  pts.forEach((q, i) => {
    if (i > total + 0.01) return;
    const tw = 0.5 + 0.5 * Math.sin(time * 9 + i * 1.7) ** 2;
    glint4(g, q, 5 + 4 * tw, 0, p.core, a * (0.5 + 0.5 * tw));
  });
};

/** A gold petal (small leaf form) at `c` pointing along `dir`. */
const petal = (g: Graphics, c: Pt, dir: number, len: number, p: Palette, form: number, a: number, seed: number): void => drawForm(g, c, dir, len, len * 0.42, p, form, a, { seed, shape: "leaf" });

/** Heal hop: starlight threads climb with rising star specks. Beat as the threads rise. */
const healHop = async (ctx: VfxCtx, h: Hop, i: number, k = 1): Promise<void> => {
  const done = healLight(ctx.layer, h.to, ctx.palette, k, "star", 0.75);
  glints(ctx.layer, shift(h.to, 0, 40), ctx.palette, 3, 40, 0.5, 26);
  await wait(ctx.layer, 0.3);
  ctx.onBeat?.(i);
  await done;
};

/** Shield hop: star plates stand around the card. */
const shieldHop = async (ctx: VfxCtx, at: Pt, i: number): Promise<void> => {
  await plates(ctx.layer, at, ctx.palette, {
    n: 6, shape: "spindle", len: 84, wid: 26, rx: 58, ry: 20, secs: 0.6, hold: 0.7, lean: -0.3, mote: "star", seed: 5,
    inner: (g, c, u, fade) => constellation(g, [shift(c, -44, 30), shift(c, -14, 62), shift(c, 20, 44), shift(c, 48, 74)], ramp(u, 0.2, 1), ctx.palette, fade, u * 3),
  });
  ctx.onBeat?.(i);
};

const support = async (ctx: VfxCtx, h: Hop, i: number): Promise<boolean> => {
  if (h.kind === "heal") await healHop(ctx, h, i);
  else if (h.kind === "shield") await shieldHop(ctx, h.to, i);
  else return false;
  return true;
};

/** A star falling from the upper right onto `to`; resolves on contact (call payoff right after). */
const fallStar = (ctx: VfxCtx, to: Pt, size: number, formSecs: number, releaseAt: number, seed: number): Promise<void> =>
  formFlight(ctx.layer, ctx.palette, { hover: { x: to.x + 120, y: Math.min(to.y + 280, 420) }, dir0: UP, target: to, delay: 0, formSecs, releaseAt, flySecs: 0.22, len: size * 2, wid: size * 0.5, bow: -20, trail: 1.3, seed, shape: "spindle", draw: starDraw, sats: 2 });

// ---- basic: a small star forms at her hand, a breath, a clean throw ----

const basic = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    if (await support(ctx, h, i)) continue;
    const hover = shift(h.from, 24, 44);
    gather(ctx.layer, hover, p, 0.3, 44, 1);
    await formFlight(ctx.layer, p, { hover, dir0: Math.atan2(h.to.y - hover.y, h.to.x - hover.x), target: h.to, delay: 0, formSecs: 0.36, releaseAt: 0.6, flySecs: 0.26, len: 36, wid: 9, bow: 0, trail: 1.1, seed: 3 + i, shape: "spindle", draw: starDraw, sats: 2 });
    payoff(ctx.layer, h.to, hover, p, 0.6, PAY);
    ctx.onBeat?.(i);
    await wait(ctx.layer, 0.2);
  }
};

// ---- P Holy Light: a twinkle star forms over her and starlight rises; a bonus hit drops a small star ----

const passive = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const top = shift(ctx.from, 0, 70);
  const body = canvas(ctx.layer, false);
  const light = canvas(ctx.layer);
  const nodes = [shift(top, -60, -6), shift(top, -26, 24), shift(top, 22, 18), shift(top, 58, -10)];
  dustField(ctx.layer, shift(ctx.from, 0, -10), p, 16, 40, 0.8, true, "star");
  await over(ctx.layer, 0.42, (t) => {
    body.g.clear();
    light.g.clear();
    halo(light.g, top, 0, 40 * t, 14, p, t);
    drawStar(body.g, top, 0.4 - t * 0.4, 22, p, t, 1, t > 0.7 ? (t - 0.7) * 3 : undefined);
    constellation(light.g, nodes, ramp(t, 0.1, 0.9), p, 1, t);
    glint4(light.g, top, 30 * Math.max(0, Math.sin(t * 9)) ** 4, 0, p.core, 0.9);
  });
  body.done();
  light.done();
  const dmg = (ctx.hops ?? []).map((h, i) => ({ h, i }));
  for (const { h, i } of dmg) {
    if (await support(ctx, h, i)) continue;
    await fallStar(ctx, h.to, 11, 0.12, 0.18, 70 + i);
    payoff(ctx.layer, h.to, top, p, 0.55, PAY);
    ctx.onBeat?.(i);
  }
  await wait(ctx.layer, 0.2);
};

// ---- Q Falling Star: a great star forms in the sky among its small stars, trembles, falls; a gold wisp flies back to heal her ----

/** A gold wisp: a thin curved trail with petals and tiny stars riding it, a -> b. */
const wisp = async (ctx: VfxCtx, a: Pt, b: Pt, secs: number): Promise<void> => {
  const p = ctx.palette;
  const d = Math.atan2(b.y - a.y, b.x - a.x);
  const at = (u: number): Pt => {
    const o = 40 * 4 * u * (1 - u);
    return { x: lerp(a.x, b.x, u) - Math.sin(d) * o, y: lerp(a.y, b.y, u) + Math.cos(d) * o };
  };
  const body = canvas(ctx.layer, false);
  const light = canvas(ctx.layer);
  await over(ctx.layer, secs, (t) => {
    body.g.clear();
    light.g.clear();
    const u = ease.inOut(t);
    let prev = at(Math.max(0, u - 0.3));
    for (let k = 1; k <= 12; k++) {
      const q = at(Math.max(0, u - 0.3) + (0.3 * k) / 12);
      line(light.g, prev, q, 1, p.accent, 0.9 * (k / 12));
      prev = q;
    }
    const head = at(u);
    petal(body.g, head, d + 0.5, 16, p, 1, 1, 4);
    drawStar(body.g, polar(at(Math.max(0, u - 0.12)), d + UP, 6), t * 6, 6, p, 1, 0.9);
    glint4(light.g, head, 12 * (0.6 + 0.4 * Math.sin(t * 30) ** 2), 0, p.core, 0.95);
  });
  body.done();
  light.done();
};

const fallingStar = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  let hit: Pt | undefined;
  let healed = false;
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    if (h.kind === "damage") {
      const top = { x: h.to.x + 130, y: Math.min(h.to.y + 300, 420) };
      const nodes = Array.from({ length: 5 }, (_, k) => polar(top, (k / 5) * TAU + 0.5, 62 + 22 * hash(k, 3), 0.8));
      gather(ctx.layer, top, p, 0.7, 90, 1);
      await formFlight(ctx.layer, p, {
        hover: top, dir0: UP, target: h.to, delay: 0, formSecs: 0.7, releaseAt: 1.05, flySecs: 0.3, len: 66, wid: 18, bow: -30, trail: 1.5, seed: 31 + i, shape: "spindle", draw: starDraw, sats: 3,
        deco: (g, at, _d, t, phase) => constellation(g, nodes.map((n) => shift(n, at.x - top.x, at.y - top.y)), phase === "form" ? t * 0.9 : 1, p, phase === "fly" ? 1 - t : 1, t * 2),
      });
      payoff(ctx.layer, h.to, top, p, 1, PAY);
      ctx.onBeat?.(i);
      hit = h.to;
    } else if (h.kind === "heal") {
      healed = true;
      const src = hit ?? h.from;
      if (Math.hypot(src.x - h.to.x, src.y - h.to.y) > 20) await wisp(ctx, src, h.to, 0.4);
      await healHop(ctx, h, i, 0.9);
    } else {
      await support(ctx, h, i);
    }
  }
  if (!healed && hit) {
    // The engine did not list her self heal as a hop: show it without a beat.
    await wisp(ctx, hit, ctx.from, 0.4);
    void healLight(ctx.layer, ctx.from, p, 0.9, "star", 0.7);
  }
  await wait(ctx.layer, 0.3);
};

// ---- E Life Exchange: petals fan at her hand, two strands carry petals and stars to the ally, a soft heal opens ----

const lifeExchange = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const hops = ctx.hops ?? [{ from: ctx.from, to: ctx.to[0] ?? ctx.from, kind: "heal" as const }];
  const ally = hops[0].to;
  const hand = shift(ctx.from, 0, 44);
  const d = Math.atan2(ally.y - hand.y, ally.x - hand.x);
  const L = Math.hypot(ally.x - hand.x, ally.y - hand.y);
  const at = (u: number, lane: number): Pt => {
    const o = (50 + lane * 26) * Math.sin(u * Math.PI) * Math.sin(u * 5 + lane * 2);
    return { x: lerp(hand.x, ally.x, u) - Math.sin(d) * o, y: lerp(hand.y, ally.y, u) + Math.cos(d) * o };
  };
  const body = canvas(ctx.layer, false);
  const light = canvas(ctx.layer);
  gather(ctx.layer, hand, p, 0.6, 70, 1);
  // forms and tension: a fan of petals opens at her hand, little stars light up between them
  await over(ctx.layer, 0.9, (t) => {
    body.g.clear();
    light.g.clear();
    const shake = Math.sin(t * 80) * 2 * ramp(t, 0.65, 1);
    for (let i = 0; i < 5; i++) {
      const f = ramp(t, 0.05 + i * 0.1, 0.5 + i * 0.1);
      const a = d + (i - 2) * 0.5 + t * 0.4;
      petal(body.g, shift(polar(hand, a, 18 + 14 * f), shake, 0), a, 34, p, f, 1, 10 + i);
      halo(light.g, polar(hand, a, 24), a, 24, 8, p, f * 0.8);
    }
    drawStar(body.g, hand, t * 2, 10, p, ramp(t, 0.4, 1), 1, t > 0.7 ? (t - 0.7) * 3 : undefined);
    glint4(light.g, hand, 18 * Math.max(0, Math.sin(t * 12)) ** 3, 0, p.core, 0.9);
  });
  // the flow: two strands with petals and stars riding them
  const petals = Array.from({ length: 9 }, (_, i) => ({ lane: i % 2 ? 0.8 : -0.8, off: hash(i, 3) }));
  await over(ctx.layer, 0.6, (t) => {
    body.g.clear();
    light.g.clear();
    const head = ease.inOut(t);
    for (const lane of [-0.8, 0.8]) {
      let prev = at(0, lane);
      for (let k = 1; k <= 22; k++) {
        const q = at((k / 22) * head, lane);
        line(light.g, prev, q, 1, lane > 0 ? p.core : p.accent, 0.35 + 0.55 * (k / 22));
        prev = q;
      }
    }
    petals.forEach((pt, i) => {
      const u = Math.min(head, ((t * 1.5 + pt.off) % 1) * head);
      const q = at(u, pt.lane);
      const n = at(Math.min(1, u + 0.02), pt.lane);
      const dir = Math.atan2(n.y - q.y, n.x - q.x);
      if (i % 3 === 0) drawStar(body.g, q, t * 8 + i, 7, p, 1, 0.95);
      else petal(body.g, q, dir, 14 + 4 * (i % 2), p, 1, 0.95, 20 + i);
      glint4(light.g, q, 6 * (0.5 + 0.5 * Math.sin(t * 20 + i) ** 2), 0, p.core, 0.8);
    });
  });
  body.done();
  light.done();
  void L;
  ctx.onBeat?.(0);
  void healLight(ctx.layer, ally, p, 1.1, "star", 0.8);
  glints(ctx.layer, shift(ally, 0, 40), p, 6, 50, 0.5, 30);
  bloom(ctx.layer, shift(ally, 0, 10), p, 14, 70, { n: 7, secs: 0.6, sq: 0.7, arc: 2.6, rot: UP }).catch(() => undefined);
  await wait(ctx.layer, 0.3);
};

// ---- R Constellation Wish: a great star forms in a sky of small stars, lines reach every ally, columns of starlight fall ----

const wish = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const k = ctx.power;
  const hops = ctx.hops ?? (ctx.to.length ? ctx.to : [ctx.from]).map((to) => ({ from: ctx.from, to, kind: "heal" as const }));
  const n = hops.length;
  const cx = hops.reduce((s, h) => s + h.to.x, 0) / Math.max(1, n);
  const sky = { x: cx, y: Math.min(340, Math.max(...hops.map((h) => h.to.y)) + 300) };
  const FORM = 1.2;
  const T = 1.7;
  const GAP = Math.min(0.22, 0.8 / Math.max(1, n));
  const END = T + n * GAP + 0.6;
  const bg = Array.from({ length: 9 }, (_, i) => ({ at: { x: sky.x + (hash(i, 1) - 0.5) * 360, y: sky.y + (hash(i, 2) - 0.4) * 110 }, r: 6 + 6 * hash(i, 3), t0: 0.15 + i * 0.1 })).sort((a, b) => a.at.x - b.at.x);
  const body = canvas(ctx.layer, false);
  const light = canvas(ctx.layer);
  gather(ctx.layer, shift(ctx.from, 0, 40), p, FORM, 120, 1);
  glints(ctx.layer, shift(ctx.from, 0, 40), p, 8, 70, FORM, 28);
  void over(ctx.layer, END, (t) => {
    body.g.clear();
    light.g.clear();
    const s = t * END;
    const form = ramp(s, 0, FORM);
    const fade = 1 - ramp(s, END - 0.4, END);
    const hold = ramp(s, FORM, T);
    const at = shift(sky, Math.sin(s * 70) * 2 * hold, Math.sin(s * 3) * 3);
    halo(light.g, at, 0, 80 * form, 30, p, form * fade * (1 + hold));
    halo(light.g, at, UP, 80 * form, 30, p, form * fade * (1 + hold));
    bg.forEach((b) => drawStar(body.g, b.at, s * 0.6, b.r, p, ramp(s, b.t0, b.t0 + 0.5), fade, undefined));
    constellation(light.g, [...bg.map((b) => b.at).slice(0, 5), at, ...bg.map((b) => b.at).slice(5)], ramp(s, 0.4, FORM), p, fade, s);
    drawStar(body.g, at, 0.15 * Math.sin(s * 6), 54 * k * 0.8, p, form, fade, hold > 0 ? (s * 1.5) % 1 : undefined);
    glint4(light.g, at, 70 * hold * (0.6 + 0.4 * Math.sin(s * 16) ** 2), 0, p.core, fade);
    // thin star lines reach down to every ally
    hops.forEach((h) => {
      const dest = shift(h.to, 0, 70);
      constellation(light.g, [at, { x: lerp(at.x, dest.x, 0.5) + 14, y: lerp(at.y, dest.y, 0.5) }, dest], ease.out(ramp(s, FORM, T)), p, fade, s);
    });
  }).then(() => {
    body.done();
    light.done();
  });
  await wait(ctx.layer, T);
  flash(ctx.layer, sky, [p.core], 50, 150, 0.2, 0.7);
  for (let i = 0; i < n; i++) {
    const h = hops[i];
    // a wide column of starlight: many thin lines and a faint soft beam
    const col2 = canvas(ctx.layer);
    const top = shift(h.to, 0, 280);
    void over(ctx.layer, 0.6, (t) => {
      col2.g.clear();
      const f = Math.sin(t * Math.PI);
      softBeam(col2.g, top, h.to, p, 64 * k * 0.8, 0.4 * f);
      for (let j = -5; j <= 5; j++) line(col2.g, { x: top.x + j * 8, y: top.y }, { x: h.to.x + j * 7, y: h.to.y }, 1, j % 2 ? p.core : p.accent, 0.7 * f);
      glint4(col2.g, shift(h.to, Math.sin(t * 9) * 20, 0), 14 * f, 0, p.core, f);
    }).then(() => col2.done());
    if (h.kind === "heal") void healHop(ctx, h, i, 1.2);
    else if (h.kind === "shield") void shieldHop(ctx, h.to, i);
    else {
      payoff(ctx.layer, h.to, top, p, k * 0.6, PAY);
      ctx.onBeat?.(i);
    }
    await wait(ctx.layer, GAP);
  }
  await wait(ctx.layer, 0.3);
};

const install = (): void => {
  registerSkillVfx(basicKey("seluna"), basic);
  registerSkillVfx(skillKey("seluna", "p"), passive);
  registerSkillVfx(skillKey("seluna", "q"), fallingStar);
  registerSkillVfx(skillKey("seluna", "e"), lifeExchange);
  registerSkillVfx(skillKey("seluna", "r"), wish);
};

defineVariant("seluna-cinematic", "seluna", "Bản cũ: sao rơi và trao đổi sinh lực", install);
VARIANTS.get("seluna-v1")?.install();
