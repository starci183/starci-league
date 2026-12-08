// VFX of Aurelle, the Light Scholar. The basic attack keeps the procedural "Cinematic Light" (docs/VFX.md, "Phong cách chốt"):
// thin three-tone ray blades, 4-point glints, gold dust, no circles or rings. P, Q, E and R are the hybrid form (owner,
// 2026-11-30, docs/ART.md 7): hand-painted light sprites (assets/resources/vfx/aurelle/) performed by code on the keyframes of
// the keyframe sheets (deleted 2026-12-02; sprites live in assets/resources/vfx/aurelle/): P five motes rise on one vertical line and condense into a star that sinks
// into her card; Q a ribbon of light runs straight to the enemy who targeted her and three bands cinch across its card (then the shield hop
// stands three petals of light around her); E a true sphere of light flies straight with a short tail and bursts on the card;
// R the sun of her staff rises and fires ONE straight beam (width and glow grow with meta.spend 40..120).
//
// Timings (seconds, speed 1): basic ~1.0, P ~1.5, Q ~1.3 per damage hop + ~0.85 shield hop, E ~1.7, R ~2.4.
// onBeat fires on each landing / shield close / heal rise, in hop order.
import { gfx, Sprite, UIOpacity, type Graphics, type Node } from "cc";
import { image } from "../../ui/kit";
import { clamp, ease, emit, fly, flash, lerp, over, polar, shift, sparks, TAU, tint, UP, wait } from "../helpers";
import { canvas, col, shards, softBeam } from "../kit";
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import { angleOf, dist, mix } from "../particles";
import { seeded, taper } from "../shape";
import type { Hop, Palette, Pt, VfxCtx } from "../types";
import "../variants/aurelle-v2";
import { defineVariant, VARIANTS } from "../variants/index";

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

// ---- Aurelle's own forms: sun rays, glyph lines, the ray-sun ----

/** A small learning glyph: angular strokes through four grid nodes, written stroke by stroke (`prog` 0..1). Additive layer. */
const glyph = (g: Graphics, c: Pt, s: number, seed: number, p: Palette, prog: number, a: number): void => {
  if (prog <= 0 || a <= 0.01) return;
  const used: number[] = [];
  const nodes: Pt[] = [];
  for (let i = 0; nodes.length < 4 && i < 20; i++) {
    const cell = Math.floor(hash(seed, i) * 9);
    if (used.includes(cell)) continue;
    used.push(cell);
    nodes.push({ x: c.x + ((cell % 3) - 1) * s, y: c.y + (Math.floor(cell / 3) - 1) * s });
  }
  const total = (nodes.length - 1) * prog;
  for (let i = 0; i < nodes.length - 1; i++) {
    const f = clamp(total - i, 0, 1);
    if (f <= 0) break;
    const e = { x: lerp(nodes[i].x, nodes[i + 1].x, f), y: lerp(nodes[i].y, nodes[i + 1].y, f) };
    line(g, nodes[i], e, 1, p.accent, 0.85 * a);
    line(g, nodes[i], e, 0.7, p.core, 0.6 * a);
  }
  nodes.forEach((n, i) => i <= total && diamond(g, n, 1.2, p.core, a));
  glint4(g, nodes[Math.min(nodes.length - 1, Math.floor(total))], 5 * s * 0.25, 0, p.core, 0.8 * a * (0.5 + 0.5 * Math.sin(prog * 20)));
};

/**
 * The sun as light rays: twelve blade rays of two lengths around a faceted kite core, grown one by one. `rot` turns it.
 * Opaque layer; `len` is the full diameter.
 */
const sunStar = (g: Graphics, c: Pt, rot: number, len: number, p: Palette, form: number, a = 1, seed = 0, sweep?: number): void => {
  const r = len * 0.5;
  const n = 12;
  for (let i = 0; i < n; i++) {
    const f = ramp(form, i * 0.035, 0.5 + i * 0.035);
    if (f <= 0) continue;
    const ang = rot + (i / n) * TAU;
    const l = r * (i % 2 ? 0.62 : 1) * (0.9 + 0.1 * hash(seed, i));
    drawForm(g, polar(c, ang, l * 0.52 + r * 0.12), ang, l, r * 0.2, p, f, a, { seed: seed + i, shape: "blade", sweep: sweep === undefined ? undefined : (sweep * 1.3 + i * 0.07) % 1 });
  }
  const k = r * 0.3 * ease.out(clamp(form * 2, 0, 1));
  const kite = [polar(c, rot, k), polar(c, rot + UP, k * 0.7), polar(c, rot + Math.PI, k), polar(c, rot - UP, k * 0.7)];
  fillPoly(g, kite, p.deep, a);
  fillPoly(g, [kite[0], kite[1], c], p.accent, 0.95 * a);
  fillPoly(g, [kite[2], kite[3], c], p.main, a);
  fillPoly(g, [kite[0], kite[3], c], tint(p.main, p.accent, 0.5), 0.9 * a);
  g.lineWidth = 0.9;
  g.strokeColor = col(p.core, 0.9 * a);
  g.moveTo(kite[0].x, kite[0].y);
  kite.slice(1).forEach((q) => g.lineTo(q.x, q.y));
  g.close();
  g.stroke();
  glint4(g, c, r * 0.4, rot, p.core, 0.9 * a * ramp(form, 0.6, 1));
};

const PAY: PayoffOpts = { shape: "blade", mote: "diamond", petals: 11 };

/** Heal hop: threads of gold light climb, no flash. Beat as the threads rise. */
const healHop = async (ctx: VfxCtx, h: Hop, i: number): Promise<void> => {
  const done = healLight(ctx.layer, h.to, ctx.palette, 1, "diamond", 0.7);
  await wait(ctx.layer, 0.3);
  ctx.onBeat?.(i);
  await done;
};

/** Shield hop: light petals close around the card and stand, runes writing between them. Beat when they close. */
const shieldHop = async (ctx: VfxCtx, at: Pt, i: number, secs = 0.6): Promise<void> => {
  await plates(ctx.layer, at, ctx.palette, {
    n: 7, shape: "leaf", len: 92, wid: 26, rx: 64, ry: 22, secs, hold: 0.8, lean: -0.35, mote: "diamond", seed: 7,
    inner: (g, c, u, fade) => glyph(g, shift(c, 0, 34), 9, 3, ctx.palette, ramp(u, 0.3, 1), fade),
  });
  ctx.onBeat?.(i);
};

/** A hop that is not damage: heal or shield (returns false for damage). */
const support = async (ctx: VfxCtx, h: Hop, i: number, shieldSecs = 0.6): Promise<boolean> => {
  if (h.kind === "heal") await healHop(ctx, h, i);
  else if (h.kind === "shield") await shieldHop(ctx, h.to, i, shieldSecs);
  else return false;
  return true;
};

// ---- basic: one thin ray of light forms at her hand, a breath, a clean throw ----

const basic = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    if (await support(ctx, h, i)) continue;
    const hover = shift(h.from, 30, 50);
    gather(ctx.layer, hover, p, 0.3, 46, 1);
    await formFlight(ctx.layer, p, { hover, dir0: Math.atan2(h.to.y - hover.y, h.to.x - hover.x), target: h.to, delay: 0, formSecs: 0.36, releaseAt: 0.6, flySecs: 0.26, len: 46, wid: 11, bow: 0, trail: 1.1, seed: 3 + i, shape: "blade", sats: 2 });
    payoff(ctx.layer, h.to, hover, p, 0.6, PAY);
    ctx.onBeat?.(i);
    await wait(ctx.layer, 0.2);
  }
};

// ---- P, Q, E, R: painted sprites performed by code (owner, 2026-11-30, docs/ART.md 7) ----
// The pieces are hand-painted with Codex on Claude's computed frames (the keyframe sheets (deleted 2026-12-02; sprites live in assets/resources/vfx/aurelle/), the keyframes
// <slot>-keys.png on the real board) and live in assets/resources/vfx/aurelle/, each painted pointing RIGHT (0 degrees).
// This code only performs them: the straight path, the timing, scale, rotation, fade and additive light, plus a few glints.
// Sizes are the board-ref sizes of the keyframe frames (a portrait card is about 120 px wide).

/** One painted piece on the VFX layer; `additive` adds light (beams, glows, flashes) instead of covering. */
type Piece = { node: Node; op: UIOpacity };

const piece = (layer: Layer, name: string, w: number, h: number, at: Pt, additive = true): Piece => {
  const node = image(layer, `vfx/aurelle/${name}`, w, h, at.x, at.y);
  // Sprite keeps these blend factors at runtime; the 3.8 typings do not declare them (as in particles.ts and lirien-paint.ts).
  const blend = node.getComponent(Sprite) as unknown as { srcBlendFactor: number; dstBlendFactor: number };
  blend.srcBlendFactor = gfx.BlendFactor.SRC_ALPHA;
  blend.dstBlendFactor = additive ? gfx.BlendFactor.ONE : gfx.BlendFactor.ONE_MINUS_SRC_ALPHA;
  const op = node.addComponent(UIOpacity);
  op.opacity = 0;
  return { node, op };
};

/** Places a piece: centre, rotation in radians (0 = pointing right), scale along and across its axis, opacity 0..1. */
const pose = (p: Piece, at: Pt, rad: number, sx: number, sy: number, alpha: number): void => {
  if (!p.node.isValid) return;
  p.node.setPosition(at.x, at.y);
  p.node.angle = (rad * 180) / Math.PI;
  p.node.setScale(sx, sy);
  p.op.opacity = Math.round(255 * clamp(alpha, 0, 1));
};

const drop = (...ps: Piece[]): void => ps.forEach((p) => p.node.isValid && p.node.destroy());

/** Warm white-gold glints for the few gentle sparks at a contact. */
const GOLD = [0xffffff, 0xfff4d0, 0xffd36a];

/**
 * P Lumen Study (keyframes p-keys.png): 1 a soft glow wakes on her card and the first motes leave it; 2 five motes rise on
 * ONE vertical axis, growing as they climb; 3 they condense into one four-point star above the card; 4 the star sinks
 * into the card and the glow fades (she has learnt the Light).
 */
const passive = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const c = ctx.from;
  const top = shift(c, 0, 120);
  const glow = piece(layer, "glow", 130, 130, c);
  const motes = [0, 1, 2, 3, 4].map((k) => piece(layer, "mote", 14 + 4 * k, 14 + 4 * k, c));
  const star = piece(layer, "star", 92, 92, top);
  const halo = piece(layer, "glow", 120, 120, top);
  // 1 + 2: the motes rise one after another on the axis, each slowing as it reaches the star
  await over(layer, 0.7, (t) => {
    pose(glow, c, 0, 0.6 + 0.4 * ease.out(t), 0.6 + 0.4 * ease.out(t), 0.7 * ease.out(Math.min(1, t * 2)));
    motes.forEach((m, k) => {
      const u = clamp((t - k * 0.09) / 0.55, 0, 1);
      pose(m, mix(shift(c, 0, -10), top, ease.out(u)), 0, 1, 1, u > 0 ? Math.sin(Math.min(1, u * 1.15) * Math.PI * 0.95) + 0.1 : 0);
    });
  });
  drop(...motes);
  // 3: the star condenses (long arm up), a breath of bloom
  sparks(layer, top, 3, GOLD, [30, 70]);
  await over(layer, 0.3, (t) => {
    const f = ease.out(t);
    pose(star, top, Math.PI / 2, 0.3 + 0.7 * f, 0.3 + 0.7 * f, f);
    pose(halo, top, 0, 0.5 + 0.5 * f, 0.5 + 0.5 * f, 0.6 * f);
  });
  (ctx.hops ?? []).forEach((_h, i) => ctx.onBeat?.(i));
  // 4: it sinks into her card and fades
  await over(layer, 0.45, (t) => {
    const f = ease.in(t);
    const at = mix(top, shift(c, 0, 40), f);
    pose(star, at, Math.PI / 2, 1 - 0.45 * f, 1 - 0.45 * f, 1 - f * 0.9);
    pose(halo, at, 0, 1 - 0.4 * f, 1 - 0.4 * f, 0.6 * (1 - f));
    pose(glow, c, 0, 1, 1, 0.7 * (1 - t));
  });
  drop(glow, star, halo);
};

/** Q's shield hop: three standing petals of light rise around her card (left, right, over), hold, and fade. */
const wardHop = async (ctx: VfxCtx, at: Pt, i: number): Promise<void> => {
  const { layer } = ctx;
  const spots: [Pt, number][] = [[shift(at, -52, 0), Math.PI / 2], [shift(at, 52, 0), Math.PI / 2], [shift(at, 0, 58), 0]];
  const wards = spots.map(([p]) => piece(layer, "ward", 110, 46, p));
  await over(layer, 0.3, (t) => {
    const f = ease.out(t);
    wards.forEach((w, k) => pose(w, shift(spots[k][0], 0, -14 * (1 - f)), spots[k][1], 0.5 + 0.5 * f, 1, f));
  });
  ctx.onBeat?.(i);
  await wait(layer, 0.25);
  await over(layer, 0.3, (t) => wards.forEach((w, k) => pose(w, spots[k][0], spots[k][1], 1, 1 - 0.5 * t, 1 - t)));
  drop(...wards);
};

/**
 * Q Light Bind (keyframes q-keys.png): 1 her card flares as the enemy's aim arrives and a ribbon of light unfurls toward
 * it; 2 the ribbon runs on ONE straight line to the enemy; 3 three bands of the ribbon cinch across the enemy's card at exact
 * 60-degree steps (a binding star, never a ring: docs/VFX.md) (the damage);
 * 4 the shield hop stands petals of light around her.
 */
const lightBind = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    if (h.kind === "shield") {
      await wardHop(ctx, h.to, i);
      continue;
    }
    if (await support(ctx, h, i, 0.55)) continue;
    const dir = angleOf(h.from, h.to);
    const len = dist(h.from, h.to);
    const glow = piece(layer, "glow", 130, 130, h.from);
    const ribbon = piece(layer, "ribbon", len, 26, h.from);
    // three bands wound across the card at equal spacing, alternately tilted (keyframe q-keys.png panel 3)
    const BANDS = [0, 1, 2].map((k) => ({ p: piece(layer, "ribbon", 150, 22, h.to), a: (k % 2 ? -1 : 1) * 0.12, dy: (k - 1) * 22 }));
    const flare = piece(layer, "glow", 150, 150, h.to);
    // 1 charge: the card flares, the ribbon's first span unfurls
    await over(layer, 0.3, (t) => {
      pose(glow, h.from, 0, 0.6 + 0.4 * t, 0.6 + 0.4 * t, 0.75 * ease.out(t));
      const span = 0.12 * ease.out(t);
      pose(ribbon, mix(h.from, h.to, span / 2), dir, span, 0.6 + 0.4 * t, t);
    });
    // 2 travel: the ribbon runs out on the straight line
    await over(layer, 0.28, (t) => {
      const span = 0.12 + 0.88 * ease.in(t);
      pose(ribbon, mix(h.from, h.to, span / 2), dir, span, 1, 1);
      pose(glow, h.from, 0, 1, 1, 0.75 * (1 - t));
    });
    // 3 impact: the ribbon is drawn into three bands that cinch across the card
    ctx.onBeat?.(i);
    sparks(layer, h.to, 4, GOLD, [40, 110]);
    await over(layer, 0.4, (t) => {
      const f = ease.out(t);
      BANDS.forEach((b, k) => pose(b.p, shift(h.to, 0, b.dy), b.a, 1.4 - 0.4 * f, 1, Math.min(1, t * 3 - k * 0.3)));
      pose(flare, h.to, 0, 0.6 + 0.4 * f, 0.6 + 0.4 * f, 0.8 * (1 - t));
      const span = 1 - f;
      pose(ribbon, mix(h.from, h.to, 1 - span / 2), dir, span, 1 - 0.5 * f, 1 - f);
    });
    // 4 afterglow: the bands hold a breath and fade
    await over(layer, 0.3, (t) => BANDS.forEach((b) => pose(b.p, shift(h.to, 0, b.dy), b.a, 1, 1 - 0.4 * t, 1 - t)));
    drop(glow, ribbon, flare, ...BANDS.map((b) => b.p));
  }
  await wait(layer, 0.2);
};

/**
 * E Lucent Orb (keyframes e-keys.png): 1 a sphere of light forms over her card in a soft glow; 2 it flies on ONE straight
 * line to the enemy, a short tail of light behind it; 3 it bursts ON the enemy's card (the number); 4 a soft afterglow.
 */
const lucent = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    if (await support(ctx, h, i, 0.6)) continue;
    const hover = shift(h.from, 0, 82);
    const dir = angleOf(hover, h.to);
    const glow = piece(layer, "glow", 120, 120, hover);
    const orb = piece(layer, "orb", 56, 56, hover);
    const tail = piece(layer, "tail", 170, 46, hover);
    const burst = piece(layer, "burst", 170, 170, h.to);
    const flare = piece(layer, "glow", 170, 170, h.to);
    // 1 charge: the orb grows in its glow, breathing
    await over(layer, 0.6, (t) => {
      const f = ease.out(t);
      const breath = 1 + 0.05 * Math.sin(t * 18) * f;
      pose(glow, hover, 0, 0.4 + 0.6 * f, 0.4 + 0.6 * f, 0.75 * f);
      pose(orb, hover, dir, (0.3 + 0.7 * f) * breath, (0.3 + 0.7 * f) * breath, f);
    });
    // 2 travel: straight, accelerating; the tail trails behind the orb along the same line
    await over(layer, 0.3, (t) => {
      const f = ease.in(t);
      const at = mix(hover, h.to, f);
      pose(orb, at, dir, 1.05, 1.05, 1);
      const tl = Math.min(1, 0.3 + 1.6 * t);
      pose(tail, { x: at.x - Math.cos(dir) * 85 * tl, y: at.y - Math.sin(dir) * 85 * tl }, dir, tl, 1, 0.9);
      pose(glow, hover, 0, 1 - 0.5 * f, 1 - 0.5 * f, 0.75 * (1 - f));
    });
    drop(orb, glow);
    // 3 impact ON the card
    ctx.onBeat?.(i);
    sparks(layer, h.to, 5, GOLD, [50, 140]);
    const tailEnd: Pt = { x: h.to.x - Math.cos(dir) * 85, y: h.to.y - Math.sin(dir) * 85 };
    await over(layer, 0.45, (t) => {
      const f = ease.out(t);
      pose(burst, h.to, dir, 0.6 + 0.6 * f, 0.6 + 0.6 * f, 1 - t);
      pose(flare, h.to, 0, 0.5 + 0.5 * f, 0.5 + 0.5 * f, 0.9 * (1 - t * 0.6));
      pose(tail, mix(tailEnd, h.to, f), dir, 1 - f, 1 - 0.5 * f, 0.9 * (1 - f));
    });
    // 4 afterglow
    await over(layer, 0.35, (t) => pose(flare, h.to, 0, 1 - 0.3 * t, 1 - 0.3 * t, 0.36 * (1 - t)));
    drop(tail, burst, flare);
  }
};

/**
 * R Sunbeam (keyframes r-keys.png): 1 the sun of her staff rises over her card, its rays turning, its glow growing with the
 * mana she burns (meta.spend 40..120); 2 ONE straight beam shoots from its core to the enemy; 3 the beam holds and flares ON
 * the enemy's card (the number); 4 the beam thins to a thread and fades with the sun.
 */
const sunbeam = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const hops = hopsOf(ctx);
  const spend = ctx.meta?.spend;
  // 0 at the minimum spend (40), 1 at the maximum (120); unknown spend plays the middle.
  const s = spend === undefined ? 0.5 : clamp((spend - 40) / 80, 0, 1);
  const home = shift(ctx.from, 0, 92);
  const sun = piece(layer, "sun", 110, 110, home);
  const glow = piece(layer, "glow", 170, 170, home);
  // 1 charge: the sun rises from the card and turns, its glow growing with the spend
  await over(layer, 0.9, (t) => {
    const f = ease.out(t);
    const at = mix(shift(ctx.from, 0, 30), home, f);
    pose(sun, at, -0.8 * t, (0.4 + 0.6 * f) * (0.9 + 0.2 * s), (0.4 + 0.6 * f) * (0.9 + 0.2 * s), f);
    pose(glow, at, 0, (0.5 + 0.5 * f) * (0.85 + 0.35 * s), (0.5 + 0.5 * f) * (0.85 + 0.35 * s), 0.55 + 0.25 * s * f);
  });
  await Promise.all(
    hops.map(async (h, i) => {
      if (await support(ctx, h, i, 0.6)) return;
      const dir = angleOf(home, h.to);
      const len = dist(home, h.to);
      const width = 54 + 44 * s;
      const beam = piece(layer, "beam", len, width, home);
      const flare = piece(layer, "flare", 190, 190, h.to);
      const bloomAt = piece(layer, "glow", 170, 170, h.to);
      await wait(layer, i * 0.12);
      // 2 travel: the beam shoots out on the straight line (its source end stays on the core)
      await over(layer, 0.16, (t) => {
        const span = ease.in(t);
        pose(beam, mix(home, h.to, span / 2), dir, span, 0.7, 1);
      });
      // 3 impact: it holds, breathing, and flares on the card
      ctx.onBeat?.(i);
      sparks(layer, h.to, 4 + Math.round(3 * s), GOLD, [60, 150]);
      await over(layer, 0.5, (t) => {
        const f = ease.out(Math.min(1, t * 2.5));
        pose(beam, mix(home, h.to, 0.5), dir, 1, 0.8 + 0.25 * Math.sin(t * 20) * (1 - t) + 0.2 * f, 1);
        pose(flare, h.to, dir, 0.6 + 0.5 * f, 0.6 + 0.5 * f, 1 - 0.4 * t);
        pose(bloomAt, h.to, 0, 0.7 + 0.4 * f, 0.7 + 0.4 * f, 0.8 * f);
      });
      // 4 afterglow: the beam thins to a thread and fades
      await over(layer, 0.45, (t) => {
        pose(beam, mix(home, h.to, 0.5), dir, 1, 1 - 0.85 * ease.out(t), 1 - t);
        pose(flare, h.to, dir, 1.1, 1.1, 0.6 * (1 - t));
        pose(bloomAt, h.to, 0, 1.1, 1.1, 0.8 * (1 - t));
      });
      drop(beam, flare, bloomAt);
    }),
  );
  await over(layer, 0.3, (t) => {
    pose(sun, home, -0.8 - 0.3 * t, 1 - 0.3 * t, 1 - 0.3 * t, 1 - t);
    pose(glow, home, 0, 1, 1, 0.7 * (1 - t));
  });
  drop(sun, glow);
};


const install = (): void => {
  registerSkillVfx(basicKey("aurelle"), basic);
  registerSkillVfx(skillKey("aurelle", "p"), passive);
  registerSkillVfx(skillKey("aurelle", "q"), lightBind);
  registerSkillVfx(skillKey("aurelle", "e"), lucent);
  registerSkillVfx(skillKey("aurelle", "r"), sunbeam);
  registerSkillVfx("aurelle_study", passive, "Học ánh sáng · mana đồng đội");
};

// Preserve the previous painted set for comparison; only v2 consumes the newly sealed icons and current kit.
defineVariant("aurelle-v1", "aurelle", "Bản cũ · ánh sáng điện ảnh, icon trước niêm phong", install);
VARIANTS.get("aurelle-v2")?.install();
