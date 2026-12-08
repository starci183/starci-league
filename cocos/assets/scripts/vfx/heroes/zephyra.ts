// VFX of Zephyra, the Gale Sylph: "Cinematic Wind", the style the owner approved on 2026-11-30 (docs/VFX.md, "Phong cách chốt"),
// translated from Lirien's crystal into wind and swallow feathers. Every skill plays four readable phases: jade-and-mint feathers
// form barb by barb (anticipation), a held beat of tension (the feather quivers, thin gusts curl round it, light runs along its
// edge), a clean release on a gust (travel), a big payoff, then leaf specks drifting down (aftermath). Thin ~1 px lines, three-tone
// feathers with a rachis, fine barbs, inner glint and rim light, 4-point glints, flickering dust. No circles or expanding rings:
// ripples are fans of petals, wind is thin S-curved currents ending in a small curl, funnels are helix lines, shields are feathers
// closing around the card over swirling currents and a gold eye, heals are threads of light climbing. No staff is drawn.
// Icons: basic = a feather riding a gust; P = a feather inside spiralling wind; Q = a green tornado with leaves; E = jade wind loops
// around a gold eye; R = two big feathered wings.
//
// Timings (seconds, speed 1): basic ~1.0, P ~0.8, Q ~1.8 (beat ~1.4, the funnel unwinds behind), E ~2.0 (beat ~1.6), R ~3.0 (promise ~2.8).
// onBeat fires on each landing / shield close / heal rise, in hop order.
import type { Graphics } from "cc";
import "../variants/zephyra";
import "../scenarios/zephyra";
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

// ---- Zephyra's own forms: swallow feathers, thin air currents with curled ends, the wings ----

const feather: Drawer = (g, c, dir, len, wid, p, form, a, o) => drawForm(g, c, dir, len, wid, p, form, a, { ...o, shape: "leaf" });
const PAY: PayoffOpts = { shape: "leaf", mote: "leaf", petals: 9 };

/**
 * One thin air current: a long S-curve along `dir` ending in a small curl (a few segments of a tightening spiral), with a pale
 * core line over a jade line. `time` slides the wave. Additive layer.
 */
const gustLine = (g: Graphics, c: Pt, dir: number, len: number, p: Palette, a: number, time: number): void => {
  if (a <= 0.01 || len < 2) return;
  const at = (u: number): Pt => {
    const o = Math.sin(u * 5 - time * 6) * len * 0.1 * Math.sin(u * Math.PI);
    return { x: c.x + Math.cos(dir) * len * u - Math.sin(dir) * o, y: c.y + Math.sin(dir) * len * u + Math.cos(dir) * o };
  };
  let prev = at(0);
  for (let i = 1; i <= 16; i++) {
    const q = at(i / 16);
    line(g, prev, q, 1, p.main, a * (0.3 + 0.5 * (i / 16)));
    if (i > 6) line(g, prev, q, 0.7, p.core, a * 0.8 * (i / 16));
    prev = q;
  }
  const tip = at(1);
  let r = len * 0.07;
  let ang = dir + UP;
  let pt = tip;
  for (let i = 0; i < 8; i++) {
    ang -= 0.7;
    r *= 0.86;
    const next = polar(pt, ang, r * 2.2);
    line(g, pt, next, 0.9, p.core, a * (1 - i / 9));
    pt = next;
  }
};

/** Three gusts circling `at`, tangent to a small ellipse, turning with `t`. Additive layer. */
const swirl = (g: Graphics, at: Pt, t: number, p: Palette, a: number, k = 1): void => {
  for (let i = 0; i < 3; i++) {
    const ang = t * 5 + (i * TAU) / 3;
    const c = polar(at, ang, 34 * k, 0.55);
    gustLine(g, c, ang + UP, 40 * k, p, a, t * 2 + i);
  }
};

/** Heal hop: pale-green threads climb with leaf specks rising. Beat as the threads rise. */
const healHop = async (ctx: VfxCtx, h: Hop, i: number): Promise<void> => {
  const done = healLight(ctx.layer, h.to, ctx.palette, 1, "leaf", 0.7);
  gust(ctx.layer, shift(h.to, 0, -30), ctx.palette, 0.5);
  await wait(ctx.layer, 0.3);
  ctx.onBeat?.(i);
  await done;
};

/** A gust of rising air lines around `at` (background). */
const gust = (layer: Layer, at: Pt, p: Palette, secs: number): void => {
  const c = canvas(layer);
  void over(layer, secs, (t) => {
    c.g.clear();
    const f = Math.sin(t * Math.PI);
    for (let i = 0; i < 4; i++) gustLine(c.g, shift(at, (i - 1.5) * 24, 0), UP + (i - 1.5) * 0.12, 90 * ease.out(ramp(t, 0, 0.6)), p, 0.8 * f, t + i);
  }).then(() => c.done());
};

/** Shield hop (Eye of the Storm): feathers close around the card while currents swirl in around a gold eye. Beat when closed. */
const shieldHop = async (ctx: VfxCtx, at: Pt, i: number, secs = 0.6): Promise<void> => {
  const p = ctx.palette;
  await plates(ctx.layer, at, p, {
    n: 8, shape: "leaf", len: 88, wid: 30, rx: 56, ry: 20, secs, hold: 0.8, lean: -0.55, mote: "leaf", seed: 4,
    inner: (g, c, u, fade) => {
      swirl(g, shift(c, 0, 24), u * 1.5, p, fade * (0.4 + 0.6 * u), 1.1 - 0.3 * u);
      glint4(g, shift(c, 0, 24), 26 * u, 0.3, p.accent, 0.9 * fade);
      glint4(g, shift(c, 0, 24), 12 * u, 0, p.core, fade);
    },
  });
  ctx.onBeat?.(i);
};

const support = async (ctx: VfxCtx, h: Hop, i: number, shieldSecs = 0.6): Promise<boolean> => {
  if (h.kind === "heal") await healHop(ctx, h, i);
  else if (h.kind === "shield") await shieldHop(ctx, h.to, i, shieldSecs);
  else return false;
  return true;
};

/** Gust lines trailing a feather and curling around it while it forms and holds. */
const deco = (p: Palette): NonNullable<Flight["deco"]> => (g, at, dir, t, phase) => {
  if (phase === "fly") {
    for (let i = -1; i <= 1; i++) gustLine(g, polar(at, dir + UP, i * 9), dir + Math.PI, 70, p, 0.8, t * 4 + i);
  } else swirl(g, at, t + (phase === "hold" ? 1 : 0), p, 0.7 * (phase === "form" ? t : 1), 0.8);
};

/** A feather riding a gust a -> b with the form, hold and release phases. Resolves on contact. */
const featherFlight = (ctx: VfxCtx, from: Pt, to: Pt, o: { hover: Pt; delay?: number; formSecs: number; releaseAt: number; flySecs: number; len: number; wid: number; bow: number; seed: number; sats?: number }): Promise<void> =>
  formFlight(ctx.layer, ctx.palette, { target: to, dir0: Math.atan2(to.y - from.y, to.x - from.x) + 0.2, delay: 0, trail: 1.2, shape: "leaf", sats: 2, deco: deco(ctx.palette), ...o });

// ---- basic: one swallow feather forms in her hand, a gust curls round it, it rides the gust out ----

const basic = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    if (await support(ctx, h, i)) continue;
    const hover = shift(h.from, 24, 40);
    gather(ctx.layer, hover, p, 0.3, 44, 1);
    await featherFlight(ctx, hover, h.to, { hover, formSecs: 0.36, releaseAt: 0.6, flySecs: 0.26, len: 40, wid: 12, bow: 14, seed: 3 + i });
    payoff(ctx.layer, h.to, hover, p, 0.6, PAY);
    ctx.onBeat?.(i);
    await wait(ctx.layer, 0.2);
  }
};

// ---- P Tailwind: a feather spirals up around her in thin currents, flares at the top and sheds down ----

const tailwind = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const at = shift(ctx.from, 0, -20);
  const body = canvas(ctx.layer, false);
  const light = canvas(ctx.layer);
  const spiral = (u: number, lag: number): Pt => {
    const a = (u - lag) * TAU * 0.9;
    return { x: at.x + Math.cos(a) * (54 - (u - lag) * 14), y: at.y + Math.sin(a) * (54 - (u - lag) * 14) * 0.4 + (u - lag) * 100 };
  };
  await over(ctx.layer, 0.45, (t) => {
    body.g.clear();
    light.g.clear();
    const u = ease.inOut(t);
    for (let k = 1; k <= 3; k++) {
      let prev = spiral(Math.max(0, u * 1.6), 0);
      for (let j = 1; j <= 14; j++) {
        const q = spiral(Math.max(0, u * 1.6 - j * 0.035 * k), 0);
        line(light.g, prev, q, 1, k === 1 ? p.core : p.main, 0.85 - j * 0.05);
        prev = q;
      }
    }
    const head = spiral(u * 1.6, 0);
    const a = u * 1.6 * TAU * 0.9;
    halo(light.g, head, a + UP, 30, 10, p, 1);
    drawForm(body.g, head, a + UP, 42, 14, p, ramp(t, 0, 0.5), 1, { seed: 8, shape: "leaf", sweep: t > 0.5 ? (t - 0.5) * 2 : undefined });
    facetGlints(light.g, head, a + UP, 42, 14, p, t * 2, 8, 0.8);
  });
  body.done();
  light.done();
  const top = shift(at, 0, 100);
  flash(ctx.layer, top, [p.core], 24, 80, 0.14, 0.8);
  void bloom(ctx.layer, top, p, 8, 62, { n: 5, secs: 0.5, sq: 0.7, arc: 2.2, rot: UP, alpha: 0.9 });
  glints(ctx.layer, top, p, 4, 30, 0.2, 40);
  dustField(ctx.layer, top, p, 18, 36, 0.8, false, "leaf");
  (ctx.hops ?? []).forEach((_h, i) => ctx.onBeat?.(i));
  await wait(ctx.layer, 0.2);
};

// ---- Q Gale Burst: a feather forms, three gusts curl round it, it is flung at the enemy and a funnel of currents rises ----

/** A funnel of three helix currents with feathers caught in it: it grows, holds, and unwinds (about 0.8 s). */
const funnel = (layer: Layer, base: Pt, p: Palette, k: number): void => {
  const body = canvas(layer, false);
  const light = canvas(layer);
  const H = 130 * k;
  void over(layer, 0.8, (t) => {
    body.g.clear();
    light.g.clear();
    const grow = ease.out(ramp(t, 0, 0.5));
    const fade = 1 - ramp(t, 0.6, 1);
    const spin = t * TAU * 1.6;
    for (let r = 0; r < 3; r++) {
      let prev = base;
      for (let j = 1; j <= 18; j++) {
        const u = (j / 18) * grow;
        const q = polar(base, spin + r * (TAU / 3) + u * 3.4, (8 + 40 * u) * k, 0.4);
        const pt = { x: q.x, y: q.y + u * H };
        line(light.g, prev, pt, 1, r === 0 ? p.core : p.accent, fade * (0.4 + 0.5 * (j / 18)));
        prev = pt;
      }
    }
    for (let i = 0; i < 3; i++) {
      const u = (t * 1.2 + i / 3) % 1;
      const ang = spin * 1.2 + i * 2.1;
      const q = polar(base, ang, (12 + 36 * u) * k, 0.4);
      const pt = { x: q.x, y: q.y + u * H * grow };
      drawForm(body.g, pt, ang + UP, 28, 9, p, 1, fade * 0.95, { seed: 30 + i, shape: "leaf" });
      glint4(light.g, pt, 8 * Math.max(0, Math.sin(t * 20 + i * 2)) ** 4, 0, p.core, fade);
    }
    for (let i = 0; i < 4; i++) gustLine(light.g, polar(base, i * 1.6 + t * 3, 56 * k, 0.4), i * 1.6 + t * 3 + UP, 60 * k, p, fade * 0.7, t * 3 + i);
  }).then(() => {
    body.done();
    light.done();
  });
};

const galeBurst = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    if (await support(ctx, h, i)) continue;
    const hover = shift(h.from, 0, 44);
    gather(ctx.layer, hover, p, 0.7, 80, 1);
    await featherFlight(ctx, hover, h.to, { hover, formSecs: 0.7, releaseAt: 1.1, flySecs: 0.3, len: 66, wid: 20, bow: 30, seed: 20 + i });
    payoff(ctx.layer, h.to, hover, p, 0.95, PAY);
    funnel(ctx.layer, shift(h.to, 0, -50), p, 1);
    ctx.onBeat?.(i);
    await wait(ctx.layer, 0.3);
  }
};

// ---- E Eye of the Storm: a feather forms and streaks to the aimed ally, feathers close around it in a swirl, the eye glints gold ----

const eyeOfTheStorm = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const hops = ctx.hops ?? [{ from: ctx.from, to: ctx.to[0] ?? ctx.from, kind: "shield" as const }];
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    const far = Math.hypot(h.to.x - h.from.x, h.to.y - h.from.y) > 40;
    if (far) {
      const hover = shift(h.from, 0, 44);
      gather(ctx.layer, hover, p, 0.5, 60, 1);
      await featherFlight(ctx, hover, shift(h.to, 0, 20), { hover, formSecs: 0.5, releaseAt: 0.78, flySecs: 0.25, len: 52, wid: 16, bow: 20, seed: 40 + i });
      glints(ctx.layer, shift(h.to, 0, 20), p, 3, 20, 0.15, 40);
    }
    if (h.kind === "heal") await healHop(ctx, h, i);
    else await shieldHop(ctx, h.to, i, 0.6);
  }
  await wait(ctx.layer, 0.3);
};

// ---- R Sky Embrace: great feathered wings unfold feather by feather, hold shimmering, then one gust leaves for each ally ----

/** Five feathers fanned on each side of `at`; each forms in turn (`form` 0..1), then `run` makes light travel along them. */
const wings = (body: Graphics, light: Graphics, at: Pt, p: Palette, form: number, run: number, a: number, k: number): void => {
  const open = ease.out(ramp(form, 0, 0.6));
  for (const side of [-1, 1]) {
    const base = { x: at.x + side * 12, y: at.y + 26 };
    for (let i = 4; i >= 0; i--) {
      const f = ramp(form, i * 0.08, 0.5 + i * 0.1);
      if (f <= 0) continue;
      const ang = UP - side * (0.18 + i * 0.3) * open;
      const len = (150 - i * 14) * k;
      const c = polar(base, ang, len * 0.5 * (0.35 + 0.65 * open));
      halo(light, c, ang, len * 0.5, 28 * k, p, f * a * 0.7);
      drawForm(body, c, ang, len, 34 * k, p, f, a, { seed: i + (side > 0 ? 10 : 0), shape: "leaf", sweep: run > 0 ? (run * 1.3 + i * 0.12) % 1 : undefined });
      if (run > 0) facetGlints(light, c, ang, len, 34 * k, p, run * 2 + i, i, a);
    }
  }
};

const skyEmbrace = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  const caster = shift(ctx.from, 0, 24);
  const FORM = 1.3;
  const RELEASE = 1.75;
  const GAP = Math.min(0.15, 0.6 / Math.max(1, hops.length));
  const END = RELEASE + hops.length * GAP + 0.9;
  const body = canvas(ctx.layer, false);
  const light = canvas(ctx.layer);
  gather(ctx.layer, caster, p, FORM - 0.2, 120, 2);
  void over(ctx.layer, END, (t) => {
    body.g.clear();
    light.g.clear();
    const s = t * END;
    const fade = 1 - ramp(s, END - 0.5, END);
    const run = ramp(s, FORM, RELEASE) > 0 ? s - FORM : 0;
    const shake = Math.sin(s * 70) * 1.8 * ramp(s, FORM, RELEASE);
    wings(body.g, light.g, shift(caster, shake, 0), p, ramp(s, 0, FORM), run, fade, 0.8);
    if (s > FORM) for (let i = 0; i < 3; i++) gustLine(light.g, polar(caster, i * 2.1 + s * 2, 70, 0.5), i * 2.1 + s * 2 + UP, 70, p, fade * 0.7, s * 3 + i);
  }).then(() => {
    body.done();
    light.done();
  });
  await Promise.all(
    hops.map(async (h, i) => {
      const gone = RELEASE - 0.35 + i * GAP;
      const hover = shift(h.from, i % 2 ? 50 : -50, 70);
      await featherFlight(ctx, hover, shift(h.to, 0, 20), { hover, delay: gone, formSecs: 0.25, releaseAt: gone + 0.35, flySecs: 0.3, len: 46, wid: 14, bow: 24 * (i % 2 ? 1 : -1), seed: 70 + i, sats: 0 });
      if (h.kind === "heal") await healHop(ctx, h, i);
      else if (h.kind === "shield") await shieldHop(ctx, h.to, i, 0.45);
      else {
        payoff(ctx.layer, h.to, hover, p, 0.8, PAY);
        ctx.onBeat?.(i);
      }
    }),
  );
  await wait(ctx.layer, 0.3);
};

const install = (): void => {
  registerSkillVfx(basicKey("zephyra"), basic);
  registerSkillVfx(skillKey("zephyra", "p"), tailwind);
  registerSkillVfx(skillKey("zephyra", "q"), galeBurst);
  registerSkillVfx(skillKey("zephyra", "e"), eyeOfTheStorm);
  registerSkillVfx(skillKey("zephyra", "r"), skyEmbrace);
};

defineVariant("zephyra-cinematic", "zephyra", "Bản cũ: lông vũ và gió điện ảnh", install);
VARIANTS.get("zephyra")?.install();
