// VFX of Sangrath, the Blood Blade: "Cinematic Crystal" translated into blood as a liquid (docs/VFX.md, "Phong cách chốt"; docs/heroes/sangrath.md).
// Palette: crimson on near-black, a hot red accent, pale pink core. Material: blood drops (dark body, lit half, glint, rim), thin liquid
// ribbons that pull together and flow, crimson crescent cuts (dark / crimson / bright edge tones with a white-pink edge line), pools that
// spread under a hit, splatter that arcs and falls, veins that pulse, bone-sharp horns and torn bat wings for the demon. No circles and no
// expanding rings: ripples are pools and splatter, light is star glints, a light that runs along the cut edge, and flickering blood mist.
// The sword itself is never drawn, only the crescent it leaves. Every skill has four phases: pay and gather (blood pulled together),
// tension (quiver, edge light, drops shaken loose), release (the cut), payoff and aftermath (splatter, pooling, mist settling).
// Icons (art/sangrath/final): p = a heartbeat of blood on his card, q = one wide crimson crescent with drops, e = a heavier guard cut,
// r = the demon rebirth.
//
// Every hop is one beat in engine order: damage = crescent cut + splatter, heal = blood flowing up into the card (no flash, nothing
// thrown), shield = blood-glass plates closing round the card (never impact).
// Timings (seconds, speed 1; promise resolves 0.3 s after the last beat):
// basic_sangrath  ~1.0  a drop of blood forms and quivers at the blade side, one crescent cut on the opposite foe, splatter and a pool.
// sangrath_p      ~0.8  Blood Price: a heartbeat of veins on his card (two pulses), drops fall and pool, embers rise; then the engine's hops.
// sangrath_q      ~1.8  Crimson Cleave: blood is paid (drops fall), liquid ribbons pull into a crescent that forms facet by facet, holds shaking drops
//                       loose, flies, cuts; splatter and a pool.
// sangrath_e      ~2.0  Blood Guard: blood is paid, two crescents form crossing and cut the one targeting him; blood-glass plates close round his card.
// sangrath_r      ~3.0  Demon Rebirth: blood spills and pools, a column of blood rises, bursts into horns, torn wings and two red eye slits, then
//                       rains back down. Self only.
import type { Graphics } from "cc";
import { angleOf, clamp, ease, emit, flash, lerp, mix, over, polar, shift, TAU, tint, UP, wait } from "../helpers";
import { canvas, col, softBeam } from "../kit";
import { paletteOf } from "../palettes";
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import { seeded } from "../shape";
import type { Hop, Palette, Pt, VfxCtx } from "../types";
import "../variants/sangrath-v1";
import "../scenarios/sangrath";
import { VARIANTS } from "../variants/index";

// ---- shared style helpers (copied from heroes/lirien.ts and adapted to this hero's material; docs/VFX.md "Phong cách chốt") ----

type Layer = VfxCtx["layer"];

/** The hops to play: the engine's, else one damage hop per target. */
const hopsOf = (ctx: VfxCtx): Hop[] => ctx.hops ?? (ctx.to.length ? ctx.to : [ctx.from]).map((to) => ({ from: ctx.from, to, kind: "damage" as const }));

const ramp = (v: number, a: number, b: number): number => clamp((v - a) / (b - a), 0, 1);
/** Stable pseudo random 0..1 from numbers (a shape keeps its form between frames). */
const hash = (...n: number[]): number => {
  let s = 0;
  n.forEach((v, i) => (s += v * (12.9898 + i * 7.233)));
  const x = Math.sin(s) * 43758.5453;
  return x - Math.floor(x);
};

/** A thin line (about 1 px). */
const line = (g: Graphics, a: Pt, b: Pt, w: number, color: number, alpha: number): void => {
  if (alpha <= 0.01) return;
  g.lineWidth = w;
  g.strokeColor = col(color, alpha);
  g.moveTo(a.x, a.y);
  g.lineTo(b.x, b.y);
  g.stroke();
};

/** A thin line through several points. */
const lineThrough = (g: Graphics, pts: Pt[], w: number, color: number, alpha: number): void => {
  if (alpha <= 0.01 || pts.length < 2) return;
  g.lineWidth = w;
  g.strokeColor = col(color, alpha);
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  g.stroke();
};

const fillPoly = (g: Graphics, pts: Pt[], color: number, alpha: number): void => {
  if (alpha <= 0.01 || pts.length < 3) return;
  g.fillColor = col(color, alpha);
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  g.close();
  g.fill();
};

/** A thin closed outline. */
const outline = (g: Graphics, pts: Pt[], w: number, color: number, alpha: number): void => {
  if (alpha <= 0.01 || pts.length < 3) return;
  g.lineWidth = w;
  g.strokeColor = col(color, alpha);
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  g.close();
  g.stroke();
};

/** A 4-point twinkle (long thin cross) at `c`. */
const glint4 = (g: Graphics, c: Pt, r: number, rot: number, color: number, alpha: number): void => {
  if (r < 0.5 || alpha <= 0.01) return;
  const pts: Pt[] = [];
  for (let i = 0; i < 8; i++) pts.push(polar(c, rot + (i * TAU) / 8, i % 2 === 0 ? r : r * 0.14));
  fillPoly(g, pts, color, alpha);
};

/** A tiny rhombus (a spark, a bead of dust). */
const diamond = (g: Graphics, c: Pt, r: number, color: number, alpha: number): void => fillPoly(g, [{ x: c.x, y: c.y + r * 1.5 }, { x: c.x + r, y: c.y }, { x: c.x, y: c.y - r * 1.5 }, { x: c.x - r, y: c.y }], color, alpha);

/** A point on the bowed path a -> b. */
const arcPath = (a: Pt, b: Pt, bow: number): ((t: number) => Pt) => {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const l = Math.hypot(dx, dy) || 1;
  return (t) => {
    const off = bow * 4 * t * (1 - t);
    return { x: a.x + dx * t - (dy / l) * off, y: a.y + dy * t + (dx / l) * off };
  };
};

interface FormOpts {
  seed?: number;
  /** 0..1: a bright segment runs once along the rim. */
  sweep?: number;
  /** 0..1: how much the body is darkened toward `deep` (matte stone, deep void). */
  dim?: number;
  /** 0..1: a jagged glowing crack along the axis. */
  crack?: number;
}

/**
 * A flat cel form along `dir`, built facet by facet (`form` 0..1): dark body, shaded half, lit half, light facet, sliver facet,
 * ridge line, inner glint, thin bright rim. Opaque layer. Shoulders differ per `seed`, so no two forms match.
 */
const drawForm = (g: Graphics, c: Pt, dir: number, len0: number, wid0: number, p: Palette, form: number, a = 1, o: FormOpts = {}): void => {
  const seed = o.seed ?? 0;
  const dim = o.dim ?? 0;
  const sc = 0.25 + 0.75 * ease.out(clamp(form, 0, 1));
  const len = len0 * sc;
  const wid = wid0 * sc;
  const cs = Math.cos(dir);
  const sn = Math.sin(dir);
  const T = (u: number, v: number): Pt => ({ x: c.x + cs * u * len - sn * v * wid, y: c.y + sn * u * len + cs * v * wid });
  const u1 = 0.1 + 0.16 * hash(seed, 1);
  const u2 = -0.3 - 0.12 * hash(seed, 2);
  const w2 = 0.26 + 0.12 * hash(seed, 3);
  const w3 = 0.26 + 0.12 * hash(seed, 4);
  const rim = [T(0.5, 0), T(u1, 0.5), T(u2, w2), T(-0.5, 0), T(u2 + 0.04, -w3), T(u1 + 0.05, -0.5)];
  const body = tint(p.main, p.deep, 0.45 + 0.5 * dim);
  const shade = tint(p.main, p.deep, 0.45 + 0.4 * dim);
  const side = tint(p.main, p.deep, 0.2 + 0.5 * dim);
  const lit = tint(p.main, p.accent, 0.45);
  fillPoly(g, rim, p.deep, Math.min(1, 0.4 + form * 3) * a);
  fillPoly(g, [rim[0], rim[1], rim[2], rim[3]], shade, ramp(form, 0.2, 0.42) * a);
  fillPoly(g, [rim[0], rim[3], rim[4], rim[5]], side, ramp(form, 0.32, 0.55) * a);
  fillPoly(g, [rim[0], rim[1], T(0.0, 0.16)], dim > 0.4 ? body : p.accent, 0.9 * ramp(form, 0.5, 0.7) * a);
  fillPoly(g, [rim[0], rim[5], T(0.05, -0.18)], lit, 0.9 * ramp(form, 0.58, 0.78) * a);
  fillPoly(g, [T(-0.1, 0.1), T(-0.34, 0.22), T(-0.46, 0), T(-0.2, 0.02)], tint(p.accent, p.main, 0.4), 0.55 * ramp(form, 0.66, 0.85) * a);
  line(g, T(0.5, 0), T(-0.5, 0), 0.8, p.core, 0.7 * ramp(form, 0.72, 0.92) * a);
  fillPoly(g, [T(0.26, 0.2), T(0.22, 0.26), T(0.18, 0.2), T(0.22, 0.14)], p.core, ramp(form, 0.8, 1) * a);
  if (o.crack && o.crack > 0 && form > 0.5) {
    const zig: Pt[] = [];
    for (let i = 0; i <= 6; i++) zig.push(T(0.46 - (i / 6) * 0.92, (hash(seed, i, 9) - 0.5) * 0.3 * (i === 0 || i === 6 ? 0 : 1)));
    lineThrough(g, zig, 1.1, p.accent, 0.9 * o.crack * a);
    lineThrough(g, zig, 0.6, p.core, 0.9 * o.crack * a);
  }
  outline(g, rim, 0.9, p.accent, 0.85 * a);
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

/**
 * A flame tongue from `base` along `dir`, S-curved and licking (`time` in seconds): outer haze (body layer `gb`), then main, accent
 * and near-white core tongues (light layer `gl`) and one thin bright rim. `grow` 0..1.
 */
const flameLick = (gb: Graphics, gl: Graphics, base: Pt, dir: number, len: number, wid: number, p: Palette, grow: number, a: number, seed: number, time: number): void => {
  if (grow <= 0.02 || a <= 0.01) return;
  const L = len * grow;
  const cs = Math.cos(dir);
  const sn = Math.sin(dir);
  const spine = (u: number): Pt => {
    const sway = Math.sin(time * 9 + u * 5 + seed * 2) * wid * 0.32 * u + Math.sin(time * 5 + seed) * wid * 0.15 * u * u;
    return { x: base.x + cs * L * u - sn * sway, y: base.y + sn * L * u + cs * sway };
  };
  const half = (u: number, k: number): number => wid * 0.5 * k * Math.sin(Math.min(1, u * 3.2) * UP) * (1 - u) ** 0.85;
  const tongue = (k: number, lk: number): Pt[] => {
    const left: Pt[] = [];
    const right: Pt[] = [];
    for (let i = 0; i <= 8; i++) {
      const u = (i / 8) * lk;
      const s = spine(u);
      const w = half(u / lk, k);
      left.push({ x: s.x - sn * w, y: s.y + cs * w });
      right.push({ x: s.x + sn * w, y: s.y - cs * w });
    }
    return [...left, ...right.reverse()];
  };
  fillPoly(gb, tongue(1.15, 1), p.deep, 0.75 * a);
  fillPoly(gl, tongue(1, 0.95), p.main, 0.75 * a);
  fillPoly(gl, tongue(0.62, 0.8), p.accent, 0.85 * a);
  fillPoly(gl, tongue(0.28, 0.58), p.core, 0.95 * a);
  outline(gl, tongue(1, 0.95), 0.8, p.accent, 0.6 * a);
};

/** A teardrop (drip) with its point toward `rot`: dark body, lit half, a glint and a thin rim. */
const dropShape = (g: Graphics, c: Pt, s: number, rot: number, p: Palette, a: number): void => {
  if (a <= 0.01 || s < 0.4) return;
  const pts: Pt[] = [polar(c, rot, s * 2)];
  for (let i = 0; i <= 10; i++) pts.push(polar(c, rot + 2 + (i / 10) * (TAU - 4), s));
  fillPoly(g, pts, p.deep, a);
  fillPoly(g, [pts[0], ...pts.slice(1, 7), c], p.main, 0.95 * a);
  fillPoly(g, [pts[0], pts[1], pts[2], pts[3], polar(c, rot + 0.6, s * 0.35)], p.accent, 0.6 * a);
  diamond(g, polar(c, rot + 2.5, s * 0.45), Math.max(0.6, s * 0.16), p.core, a);
  outline(g, pts, 0.8, p.accent, 0.7 * a);
};

/**
 * A branching jagged line (vein, crack, rift, root) from `b` along `d`; `pr` 0..1 is the growth, `sq` flattens it onto the
 * ground. Thin lines, hot nodes at the tips. `c1` is the outer line colour, `c2` the inner one.
 */
const vein = (g: Graphics, b: Pt, d: number, len: number, pr: number, seed: number, a: number, depth: number, sq: number, c1: number, c2: number, jag = 0.2): void => {
  if (pr <= 0 || a <= 0.01) return;
  const at = (q: Pt): Pt => ({ x: q.x, y: b.y + (q.y - b.y) * sq });
  const walk = (o: Pt, dd: number, l: number, g0: number, dp: number, id: number): void => {
    let prev = o;
    const steps = 3;
    for (let s = 1; s <= steps; s++) {
      const f = s / steps;
      if (f > g0 + 0.01) break;
      const j = (hash(seed, id, s) - 0.5) * l * jag;
      const q = polar(o, dd, l * Math.min(f, g0));
      const e = { x: q.x - Math.sin(dd) * j, y: q.y + Math.cos(dd) * j };
      line(g, at(prev), at(e), dp === depth ? 1.2 : 0.8, c1, a * (0.55 + 0.35 * (dp / (depth + 1))));
      line(g, at(prev), at(e), 0.5, c2, a * 0.9);
      prev = e;
    }
    if (g0 > 0.95) diamond(g, at(prev), 1.4 + dp * 0.5, c2, a);
    if (dp <= 0) return;
    for (const f of [0.4, 0.72]) {
      const sub = ramp(g0, f, 1);
      if (sub <= 0) continue;
      const bp = polar(o, dd, l * f);
      for (const side of [-1, 1]) {
        const ang = dd + side * (0.6 + 0.5 * hash(seed, id, f, side));
        walk(bp, ang, l * (0.36 + 0.16 * hash(seed, id + 1, f)), sub, dp - 1, id * 3 + (side > 0 ? 1 : 2));
      }
    }
  };
  walk(b, d, len, pr, depth, 1);
};

/** Star twinkles (4-point glints) that pop and fade at random moments within `secs`. */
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

/** Tiny beads of dust that flicker as they catch the light, hang, and drift (`lift` > 0 rises like embers, else they fall). Background. */
const dustField = (layer: Layer, at: Pt, p: Palette, n: number, spread: number, secs = 1.3, lift = 0): void => {
  const c = canvas(layer);
  const cols = p.dust ?? [p.accent, p.core];
  const bits = Array.from({ length: n }, () => ({
    x: at.x + (Math.random() - 0.5) * spread * 2,
    y: at.y + (Math.random() - 0.5) * spread,
    vx: (Math.random() - 0.5) * 40,
    vy: lift > 0 ? lift * (0.5 + Math.random()) : -(10 + Math.random() * 40),
    ph: Math.random() * TAU,
    r: 1.2 + Math.random() * 2.2,
    life: 0.6 + Math.random() * 0.4,
    col: cols[Math.floor(Math.random() * cols.length)],
  }));
  void over(layer, secs, (t) => {
    c.g.clear();
    const time = t * secs;
    for (const b of bits) {
      const u = time / (secs * b.life);
      if (u >= 1) continue;
      const flick = 0.25 + 0.75 * Math.sin(b.ph + time * 11) ** 2;
      const pt = { x: b.x + b.vx * time * (1 - 0.3 * time), y: b.y + b.vy * time };
      diamond(c.g, pt, b.r, b.col, flick * (1 - u * u) * 0.95);
      if (flick > 0.93) glint4(c.g, pt, b.r * 3.4, 0.2, p.core, 0.9 * (1 - u));
    }
  }).then(() => c.done());
};


// ---- Sangrath's own pieces ----

/** A pool of blood on the ground: a wobbly squashed shape (never a circle), dark body, lit core, thin rim, a glint. `w` half width. */
const pool = (gb: Graphics, gl: Graphics, c: Pt, w: number, time: number, p: Palette, a: number, seed: number): void => {
  if (w < 2 || a <= 0.01) return;
  const pts: Pt[] = [];
  for (let i = 0; i < 16; i++) {
    const ang = (i * TAU) / 16;
    const r = w * (0.85 + 0.25 * hash(seed, i) + 0.04 * Math.sin(time * 6 + i));
    pts.push({ x: c.x + Math.cos(ang) * r, y: c.y + Math.sin(ang) * r * 0.28 });
  }
  fillPoly(gb, pts, p.deep, 0.92 * a);
  fillPoly(gl, pts.map((q) => ({ x: c.x + (q.x - c.x) * 0.7, y: c.y + (q.y - c.y) * 0.62 })), p.main, 0.5 * a);
  lineThrough(gl, [...pts, pts[0]], 0.9, p.accent, 0.8 * a);
  lineThrough(gl, [{ x: c.x - w * 0.4, y: c.y + w * 0.08 }, { x: c.x - w * 0.1, y: c.y + w * 0.12 }], 1, p.core, 0.8 * a);
  glint4(gl, { x: c.x + w * 0.25, y: c.y + w * 0.06 }, w * 0.25 * Math.max(0, Math.sin(time * 7 + seed)) ** 4, 0.1, p.core, a);
};

/**
 * A crimson crescent cut with its apex toward `dir` at `apex`, radius `R`, width `W`, opening `span` radians: three tones (dark body,
 * crimson, bright edge), a near-white edge line, an edge light that runs along it (`sweep` 0..1) and tip glints. `form` 0..1 grows the width.
 */
const crescent = (gb: Graphics, gl: Graphics, apex: Pt, dir: number, R: number, W: number, span: number, p: Palette, form: number, a: number, sweep?: number): void => {
  if (form <= 0.02 || a <= 0.01) return;
  const C = polar(apex, dir + Math.PI, R);
  const N = 14;
  const outer: Pt[] = [];
  for (let i = 0; i <= N; i++) outer.push(polar(C, dir + (i / N - 0.5) * span, R));
  const poly = (k: number): Pt[] => {
    const inner: Pt[] = [];
    for (let i = N; i >= 0; i--) {
      const th = (i / N - 0.5) * span;
      inner.push(polar(C, dir + th, R - W * form * k * Math.cos((th / span) * Math.PI)));
    }
    return [...outer, ...inner];
  };
  fillPoly(gb, poly(1), p.deep, 0.92 * a);
  fillPoly(gl, poly(0.62), p.main, 0.85 * a);
  fillPoly(gl, poly(0.28), p.accent, 0.9 * a);
  lineThrough(gl, outer, 1, p.core, a);
  if (sweep !== undefined && sweep > 0 && sweep < 1) {
    const i0 = Math.floor(sweep * (N - 3));
    lineThrough(gl, outer.slice(i0, i0 + 4), 2.2, p.core, a);
  }
  glint4(gl, outer[0], 12 * form * Math.max(0, Math.sin(sweep ? sweep * 20 : 0)) ** 2, dir + 0.3, p.core, a);
  glint4(gl, outer[N], 12 * form * Math.max(0, Math.cos(sweep ? sweep * 20 : 0)) ** 2, dir - 0.3, p.core, a);
};

/** A curved bone spike (horn) from `base` along `dir` bending by `bend`: dark body, lit side, ridge line, thin rim. `grow` 0..1. */
const horn = (gb: Graphics, gl: Graphics, base: Pt, dir: number, len: number, wid: number, bend: number, p: Palette, grow: number, a: number): void => {
  if (grow <= 0.02 || a <= 0.01) return;
  const L = len * grow;
  const N = 10;
  const spine = (u: number): Pt => {
    const ang = dir + bend * u;
    return { x: base.x + Math.cos(dir) * L * u * 0.8 + Math.cos(ang) * L * u * 0.2 + Math.cos(dir + UP) * bend * L * u * u * 0.35, y: base.y + Math.sin(dir) * L * u * 0.8 + Math.sin(ang) * L * u * 0.2 + Math.sin(dir + UP) * bend * L * u * u * 0.35 };
  };
  const left: Pt[] = [];
  const right: Pt[] = [];
  const mid: Pt[] = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const s = spine(u);
    const d = dir + bend * u * 0.6;
    const w = wid * 0.5 * (1 - u) ** 0.9;
    left.push({ x: s.x - Math.sin(d) * w, y: s.y + Math.cos(d) * w });
    right.push({ x: s.x + Math.sin(d) * w, y: s.y - Math.cos(d) * w });
    mid.push(s);
  }
  fillPoly(gb, [...left, ...[...right].reverse()], p.deep, 0.95 * a);
  fillPoly(gl, [...mid, ...[...right].reverse()], p.main, 0.7 * a);
  lineThrough(gl, mid, 0.8, p.accent, 0.9 * a);
  lineThrough(gl, left, 0.8, p.accent, 0.7 * a);
  diamond(gl, mid[Math.floor(N * 0.35)], 1.3, p.core, a);
};

/** A torn bat wing from `root` out to one `side`: dark ragged membrane, thin bone fingers with a bright rim, a glint at the tips. `open` 0..1. */
const wing = (gb: Graphics, gl: Graphics, root: Pt, side: number, span: number, p: Palette, open: number, a: number, time: number): void => {
  if (open <= 0.02 || a <= 0.01) return;
  const s = span * open;
  const E = { x: root.x + side * s * 0.5, y: root.y + s * 0.5 };
  const tips: Pt[] = [0, 1, 2, 3].map((j) => ({ x: root.x + side * s * (1.0 - 0.14 * j) + Math.sin(time * 4 + j) * 3, y: root.y + s * (0.3 - 0.3 * j) }));
  const edge: Pt[] = [root, E];
  tips.forEach((t, j) => {
    edge.push(t);
    if (j < tips.length - 1) edge.push(mix(mix(t, tips[j + 1], 0.5), E, 0.28 + 0.1 * hash(j, 3)));
  });
  edge.push({ x: root.x + side * s * 0.12, y: root.y - s * 0.25 });
  fillPoly(gb, edge, p.deep, 0.9 * a);
  fillPoly(gl, [root, E, tips[0], tips[1], tips[2]], p.main, 0.18 * a);
  lineThrough(gl, [root, E, tips[0]], 1.2, p.accent, 0.9 * a);
  tips.forEach((t) => {
    line(gl, E, t, 0.8, p.accent, 0.8 * a);
    diamond(gl, t, 1.4, p.core, a);
  });
  outline(gl, edge, 0.7, p.core, 0.4 * a);
};

/** Blood drops falling from `from` onto a floor `drop` px lower; on landing each leaves a tiny lens that fades. Fire and forget. */
const fallingDrops = (layer: Layer, from: Pt, n: number, p: Palette, k: number, secs = 0.7, drop = 90): void => {
  const body = canvas(layer, false);
  const light = canvas(layer);
  const bits = Array.from({ length: n }, (_, i) => ({ x: from.x + (hash(i, 1) - 0.5) * 80 * k, delay: hash(i, 2) * 0.25, s: (2.4 + hash(i, 3) * 2.4) * Math.min(1.3, k), vx: (hash(i, 4) - 0.5) * 30 }));
  void over(layer, secs, (t) => {
    body.g.clear();
    light.g.clear();
    const time = t * secs;
    for (const b of bits) {
      const u = time - b.delay;
      if (u < 0) continue;
      const dy = 0.5 * 900 * u * u;
      const y = from.y - dy;
      if (dy < drop) dropShape(body.g, { x: b.x + b.vx * u, y }, b.s, UP, p, 1);
      else {
        const f = clamp((u - Math.sqrt((2 * drop) / 900)) / 0.2, 0, 1);
        const c = { x: b.x + b.vx * u, y: from.y - drop };
        const lens = [{ x: c.x - b.s * 3 * (0.4 + f), y: c.y }, { x: c.x, y: c.y + b.s * 0.6 }, { x: c.x + b.s * 3 * (0.4 + f), y: c.y }, { x: c.x, y: c.y - b.s * 0.6 }];
        fillPoly(body.g, lens, p.main, 0.9 * (1 - f));
        outline(light.g, lens, 0.8, p.accent, 0.8 * (1 - f));
      }
    }
  }).then(() => {
    body.done();
    light.done();
  });
};

/** Splatter at a cut: blood arcing out and falling in thin trails, a pool spreading under the hit, crossed cut marks, glints, blood mist. */
const splatter = (layer: Layer, at: Pt, from: Pt, p: Palette, k: number): void => {
  const body = canvas(layer, false);
  const light = canvas(layer);
  const rnd = seeded(at.x * 1.7 + at.y + 9);
  const away = angleOf(from, at);
  const drops = Array.from({ length: Math.max(6, Math.round(9 * k)) }, () => ({ a: away + (rnd() - 0.5) * 2.2 + 0.3, sp: (140 + rnd() * 260) * Math.min(1.4, k), s: (2 + rnd() * 2.6) * Math.min(1.4, k) }));
  const DUR = 1.0;
  const floor = at.y - 46;
  flash(layer, at, [p.core], 26 * k, 96 * k, 0.12, 1);
  void over(layer, DUR, (t) => {
    body.g.clear();
    light.g.clear();
    const sec = t * DUR;
    const fade = 1 - ramp(t, 0.6, 1);
    // cut marks: two crossed thin lines with glints, flashing first
    const m = 1 - ramp(t, 0, 0.35);
    if (m > 0) {
      const ca = away + 0.5;
      for (const sgn of [1, -1]) line(light.g, polar(at, ca * sgn + (sgn < 0 ? 0.8 : 0), -46 * k), polar(at, ca * sgn + (sgn < 0 ? 0.8 : 0), 46 * k), 1, p.core, m);
      glint4(light.g, at, 40 * k * m, away, p.core, m);
    }
    for (const d of drops) {
      const vx = Math.cos(d.a) * d.sp;
      const vy = Math.sin(d.a) * d.sp - 700 * sec;
      const x = at.x + Math.cos(d.a) * d.sp * sec;
      const y = at.y + Math.sin(d.a) * d.sp * sec - 350 * sec * sec;
      if (y < floor - 10) continue;
      line(light.g, { x, y }, { x: x - vx * 0.05, y: y - vy * 0.05 }, 1, p.accent, 0.7 * fade);
      dropShape(body.g, { x, y }, d.s, Math.atan2(-vy, -vx), p, fade);
    }
    pool(body.g, light.g, { x: at.x, y: floor }, 74 * k * ease.out(ramp(t, 0.1, 0.6)), sec, p, 1 - ramp(t, 0.7, 1), 3);
  }).then(() => {
    body.done();
    light.done();
  });
  glints(layer, at, p, Math.round(3 + 2 * k), 30 * k, 0.3, 28 * k);
  dustField(layer, at, p, Math.round(14 * k), 30 * k, 1.2);
};

/** Liquid ribbons pulled into `at` (anticipation): thin curved lines of blood converge with beads on them. Fire and forget. */
const pullIn = (layer: Layer, at: Pt, p: Palette, r: number, secs: number, n = 6): void => {
  const c = canvas(layer);
  void over(layer, secs, (t) => {
    c.g.clear();
    for (let i = 0; i < n; i++) {
      const a0 = (i * TAU) / n + hash(i, 1);
      const u = ramp(t, i * 0.05, 0.9);
      const pts: Pt[] = [];
      for (let j = 0; j <= 10; j++) {
        const f = j / 10;
        const rr = r * (1 - u * 0.85) * (1 - f * 0.7) + 4;
        pts.push(polar(at, a0 + f * 1.1 + u * 0.8, rr, 0.8));
      }
      lineThrough(c.g, pts, 2.2, p.main, 0.22 * (1 - u));
      lineThrough(c.g, pts, 1, p.accent, 0.8 * (1 - u * 0.5));
      diamond(c.g, pts[Math.floor(u * 8)], 1.6, p.core, 1 - u * 0.5);
    }
  }).then(() => c.done());
};

/** The blood the hero pays (not damage): veins flare on his card, drops fall and spatter a small pool. */
const pay = (ctx: VfxCtx, p: Palette, k = 1): void => {
  const at = ctx.from;
  const c = canvas(ctx.layer);
  void over(ctx.layer, 0.55, (t) => {
    c.g.clear();
    const fade = 1 - ramp(t, 0.6, 1);
    for (let i = 0; i < 5; i++) vein(c.g, shift(at, (i - 2) * 22, 20), UP + (i - 2) * 0.5, 44 * k, ease.out(ramp(t, 0, 0.5)), i * 3 + 1, fade, 1, 1, p.accent, p.core);
  }).then(() => c.done());
  fallingDrops(ctx.layer, shift(at, 0, -30), Math.round(7 * k), p, k, 0.7, 70);
};

/** Heal hop: blood flows up into the card as thin streams of rising drops with a soft glow; no flash, nothing thrown. Resolves as the first drops arrive. */
const healFx = async (ctx: VfxCtx, h: Hop, p: Palette): Promise<void> => {
  const body = canvas(ctx.layer, false);
  const light = canvas(ctx.layer);
  const at = h.to;
  const streams = Array.from({ length: 6 }, (_, i) => ({ x: (i - 2.5) * 22, d: hash(i, 1) * 0.3, s: 2.4 + hash(i, 2) * 2 }));
  await over(ctx.layer, 0.5, (t) => {
    body.g.clear();
    light.g.clear();
    const fade = 1 - ramp(t, 0.75, 1);
    halo(light.g, shift(at, 0, 0), UP, 90 * Math.sin(t * Math.PI), 40, p, 0.5 * Math.sin(t * Math.PI));
    for (const s of streams) {
      const u = clamp((t - s.d) / 0.7, 0, 1);
      const pt = { x: at.x + s.x * (1 - 0.5 * u) + Math.sin(u * 9 + s.x) * 5, y: at.y - 100 + 180 * ease.out(u) };
      line(light.g, shift(pt, 0, -26 * u), pt, 0.9, p.accent, 0.6 * fade * (1 - u));
      dropShape(body.g, pt, s.s, -UP, p, fade * (1 - u * 0.4));
    }
  });
  body.done();
  light.done();
  dustField(ctx.layer, at, p, 12, 40, 0.9, 50);
  glints(ctx.layer, at, p, 2, 30, 0.2, 18);
};

/** Shield hop: blood-glass plates close round the card (a closing shell, never an impact); the plates then shimmer and cool into mist behind the call. */
const shieldFx = async (ctx: VfxCtx, h: Hop, p: Palette, secs = 0.6): Promise<void> => {
  const body = canvas(ctx.layer, false);
  const light = canvas(ctx.layer);
  const at = h.to;
  const N = 6;
  const draw = (t: number, fade: number): void => {
    body.g.clear();
    light.g.clear();
    const close = ease.inOut(ramp(t, 0.05, 0.85));
    for (let i = 0; i < N; i++) {
      const a = (i * TAU) / N + 0.4 + (1 - close) * 1.2;
      const r = lerp(150, 70, close);
      const c = polar(at, a, r, 0.9);
      const form = ramp(t, i * 0.05, i * 0.05 + 0.5);
      halo(light.g, c, a + UP, 36, 14, p, form * 0.7 * fade);
      drawForm(body.g, c, a + UP, 72, 24, p, form, 0.95 * fade, { seed: 200 + i, sweep: t > 0.8 ? ((t - 0.8) * 4 + i * 0.12) % 1 : undefined });
      if (close > 0.9) {
        const nx = polar(at, a + TAU / N, r, 0.9);
        line(light.g, c, nx, 0.8, p.core, 0.6 * fade);
        dropShape(body.g, shift(c, 0, -30 - 8 * hash(i, 1)), 2.4, -UP, p, fade * 0.9);
      }
    }
  };
  await over(ctx.layer, secs, (t) => draw(t, 1));
  flash(ctx.layer, at, [p.main], 40, 130, 0.2, 0.5);
  glints(ctx.layer, at, p, 6, 70, 0.2, 28);
  void (async (): Promise<void> => {
    await over(ctx.layer, 0.45, () => draw(1, 1));
    dustField(ctx.layer, at, p, 14, 60, 1.0);
    await over(ctx.layer, 0.3, (t) => draw(1, 1 - t));
    body.done();
    light.done();
  })();
};

/**
 * A crescent forms at `apex` over `formSecs` (liquid ribbons pulled in, facet by facet), holds shaking drops loose (`holdSecs`), then flies
 * to `to` in `flySecs` with a blood ribbon trail and a wake of drops. `cross` mirrors the bow, for the second blade of a cross cut.
 * Resolves on contact.
 */
const crescentFlight = async (layer: Layer, apex: Pt, to: Pt, p: Palette, formSecs: number, holdSecs: number, flySecs: number, size: number, cross = 1): Promise<void> => {
  const body = canvas(layer, false);
  const light = canvas(layer);
  const dir0 = angleOf(apex, to);
  const R = size;
  const W = size * 0.32;
  pullIn(layer, apex, p, size * 1.8, formSecs, 6);
  await over(layer, formSecs, (t) => {
    body.g.clear();
    light.g.clear();
    halo(light.g, apex, dir0 + UP, R * 0.8 * t, 10, p, t);
    crescent(body.g, light.g, shift(apex, 0, Math.sin(t * 5) * 3), dir0, R, W, 1.9, p, ease.out(t), 1);
  });
  await over(layer, holdSecs, (t) => {
    body.g.clear();
    light.g.clear();
    const q = shift(apex, Math.sin(t * 90) * 2 * t, Math.sin(t * 5 + 5) * 3);
    halo(light.g, q, dir0 + UP, R * 0.8, 12, p, 1 + t);
    crescent(body.g, light.g, q, dir0, R, W, 1.9, p, 1, 1, (t * 1.6) % 1);
    if (Math.random() < 0.3 * (1 + t)) dropShape(body.g, polar(q, dir0 + (Math.random() < 0.5 ? 1 : -1) * 0.9, R * 0.6), 2.4, -UP, p, 1);
  });
  const path = arcPath(apex, to, 14 * cross);
  const pts: Pt[] = [];
  glints(layer, apex, p, 3, R * 0.4, 0.1, 30);
  await over(layer, flySecs, (t) => {
    body.g.clear();
    light.g.clear();
    const u = ease.in(t);
    const pt = path(u);
    const dir = angleOf(path(Math.max(0, u - 0.02)), path(Math.min(1, u + 0.02)));
    pts.push(pt);
    if (pts.length > 14) pts.shift();
    lineThrough(light.g, pts, 3, p.main, 0.25);
    lineThrough(light.g, pts, 1.1, p.accent, 0.8);
    halo(light.g, pt, dir + UP, R * 0.8, 14, p, 1.3);
    crescent(body.g, light.g, pt, dir, R, W, 1.9, p, 1, 1, t);
    if (Math.random() < 0.6) emit(layer, polar(pt, dir + (Math.random() < 0.5 ? 1 : -1) * 1.2, R * 0.7), { color: [p.main, p.accent], kind: "blade", life: [0.25, 0.4], size: [8, 3], alpha: 0.9, speed: [10, 60], gravity: -80, rotation: Math.random() * 3 });
  });
  body.done();
  light.done();
};

/** Plays every hop in engine order; `hit` draws a damage hop up to its contact frame; one onBeat per hop on the contact frame. */
const run = async (ctx: VfxCtx, hit: (h: Hop, i: number) => Promise<void>): Promise<void> => {
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    if (h.kind === "heal") await healFx(ctx, h, ctx.palette);
    else if (h.kind === "shield") await shieldFx(ctx, h, ctx.palette);
    else await hit(h, i);
    ctx.onBeat?.(i);
  }
};

// ---- basic: a drop forms and quivers, one crescent cut ----

const basic = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  let first = true;
  await run(ctx, async (h) => {
    const dir = angleOf(h.from, h.to);
    if (first) {
      first = false;
      // a drop of blood forms at the blade side, swells, quivers and stretches into a streak
      const body = canvas(ctx.layer, false);
      const light = canvas(ctx.layer);
      const at = polar(h.from, dir, 46);
      pullIn(ctx.layer, at, p, 60, 0.4, 4);
      await over(ctx.layer, 0.5, (t) => {
        body.g.clear();
        light.g.clear();
        const q = shift(at, Math.sin(t * 80) * 1.5 * ramp(t, 0.7, 1), 0);
        halo(light.g, q, dir, 26 * t, 8, p, t);
        dropShape(body.g, q, 3 + 8 * ease.out(Math.min(1, t * 1.4)), dir + UP * (1 - ramp(t, 0.7, 1)) * 2, p, 1);
        facetGlints(light.g, q, dir, 22 * t, 8, p, t * 2, 1, 0.8);
      });
      body.done();
      light.done();
    }
    // the cut: the crescent appears on the foe and its edge light runs along it
    const body = canvas(ctx.layer, false);
    const light = canvas(ctx.layer);
    await over(ctx.layer, 0.2, (t) => {
      body.g.clear();
      light.g.clear();
      const e = ease.out(t);
      crescent(body.g, light.g, polar(h.to, dir, 30), dir + (t - 0.5) * 0.5, 54, 16, 2.0, p, e, 1 - ramp(t, 0.7, 1), t);
    });
    body.done();
    light.done();
    splatter(ctx.layer, h.to, h.from, p, 0.7);
    fallingDrops(ctx.layer, shift(h.to, 0, 30), 3, p, 0.7, 0.6, 70);
  });
  await wait(ctx.layer, 0.2);
};

// ---- P: a heartbeat of veins on his card, drops fall and pool, embers rise ----

const bloodPrice = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const at = ctx.from;
  const c = canvas(ctx.layer);
  const body = canvas(ctx.layer, false);
  const roots = Array.from({ length: 7 }, (_, i) => ({ x: (i - 3) * 20 + (hash(i, 1) - 0.5) * 12, d: UP + (i - 3) * 0.28 + (hash(i, 2) - 0.5) * 0.3, len: 60 + 40 * hash(i, 3) }));
  fallingDrops(ctx.layer, shift(at, 0, -40), 6, p, 1, 0.7, 60);
  dustField(ctx.layer, shift(at, 0, -30), p, 12, 40, 0.9, 70);
  await over(ctx.layer, 0.55, (t) => {
    c.g.clear();
    body.g.clear();
    // two beats: lub at 0.2, dub at 0.38
    const beat = Math.exp(-(((t - 0.2) / 0.07) ** 2)) + 0.7 * Math.exp(-(((t - 0.38) / 0.06) ** 2));
    const fade = 1 - ramp(t, 0.8, 1);
    roots.forEach((r, i) => {
      const base = shift(at, r.x, -70);
      vein(c.g, base, r.d, r.len * (0.8 + 0.4 * beat), ease.out(ramp(t, 0, 0.5)), i * 5 + 2, (0.6 + 0.4 * beat) * fade, 2, 1, p.accent, p.core);
    });
    halo(c.g, at, UP, 100 * beat, 36, p, 0.7 * beat);
    pool(body.g, c.g, shift(at, 0, -88), 70 * ease.out(ramp(t, 0.15, 0.7)), t, p, 1 - ramp(t, 0.8, 1), 5);
  });
  c.done();
  body.done();
  glints(ctx.layer, at, p, 3, 40, 0.15, 26);
  await wait(ctx.layer, 0.12);
  await run(ctx, async () => {});
};

// ---- Q: Crimson Cleave ----

const crimsonCleave = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  pay(ctx, p);
  let first = true;
  await run(ctx, async (h) => {
    const dir = angleOf(h.from, h.to);
    const apex = polar(h.from, dir, 70);
    await crescentFlight(ctx.layer, apex, h.to, p, first ? 0.75 : 0.25, first ? 0.4 : 0.05, 0.28, 76);
    first = false;
    // the cut lands: a second bright crescent flashes across the foe, then splatter and a pool
    const body = canvas(ctx.layer, false);
    const light = canvas(ctx.layer);
    void over(ctx.layer, 0.22, (t) => {
      body.g.clear();
      light.g.clear();
      crescent(body.g, light.g, polar(h.to, dir, 36), dir + (t - 0.5) * 0.4, 66, 20, 2.1, p, ease.out(t), 1 - ramp(t, 0.6, 1), t);
    }).then(() => {
      body.done();
      light.done();
    });
    splatter(ctx.layer, h.to, h.from, p, 1);
  });
  await wait(ctx.layer, 0.3);
};

// ---- E: Blood Guard ----

const bloodGuard = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  pay(ctx, p, 1.1);
  let first = true;
  await run(ctx, async (h) => {
    const dir = angleOf(h.from, h.to);
    const apex = polar(h.from, dir, 70);
    // two crescents form crossing and cut the one targeting him
    const form = first ? 0.65 : 0.25;
    const hold = first ? 0.35 : 0.05;
    first = false;
    await Promise.all([
      crescentFlight(ctx.layer, shift(apex, 0, 24), h.to, p, form, hold, 0.26, 82, 1),
      crescentFlight(ctx.layer, shift(apex, 0, -24), h.to, p, form, hold, 0.26, 82, -1),
    ]);
    const body = canvas(ctx.layer, false);
    const light = canvas(ctx.layer);
    void over(ctx.layer, 0.26, (t) => {
      body.g.clear();
      light.g.clear();
      const e = ease.out(t);
      const f = 1 - ramp(t, 0.6, 1);
      crescent(body.g, light.g, polar(h.to, dir, 40), dir + 0.5 + (t - 0.5) * 0.3, 72, 22, 2.1, p, e, f, t);
      crescent(body.g, light.g, polar(h.to, dir, 40), dir - 0.5 - (t - 0.5) * 0.3, 72, 22, 2.1, p, e, f, 1 - t);
    }).then(() => {
      body.done();
      light.done();
    });
    splatter(ctx.layer, h.to, h.from, p, 1.25);
  });
  await wait(ctx.layer, 0.3);
};

// ---- R: Demon Rebirth ----

const demonRebirth = async (ctx: VfxCtx): Promise<void> => {
  const p = paletteOf("sangrath", "demon");
  const at = ctx.from;
  const k = Math.min(1.2, ctx.power / 1.3);
  const floor = shift(at, 0, -96);
  const body = canvas(ctx.layer, false);
  const light = canvas(ctx.layer);
  const GATHER = 1.2;
  const RISE = 1.1;
  const BURST = 0.6;
  const TAIL = 0.4;
  const rnd = seeded(at.x + at.y + 5);
  const roots = Array.from({ length: 8 }, (_, i) => ({ d: (i / 8) * TAU + rnd() * 0.4, len: 90 + rnd() * 70 }));
  const total = GATHER + RISE + BURST + TAIL;
  // the blood paid: a rain of heavy drops from the card, pulled-in ribbons, veins crawling across the ground
  fallingDrops(ctx.layer, shift(at, 0, -20), 14, p, 1.4, GATHER, 76);
  pullIn(ctx.layer, shift(at, 0, 20), p, 220, GATHER, 9);
  glints(ctx.layer, at, p, 8, 70, GATHER + RISE, 34);
  let fired = false;
  let dusted = false;
  const life = over(ctx.layer, total, (t) => {
    const s = t * total;
    body.g.clear();
    light.g.clear();
    const gather = ramp(s, 0.1, GATHER);
    const rise = ease.out(ramp(s, GATHER, GATHER + RISE));
    const burst = ramp(s, GATHER + RISE, GATHER + RISE + BURST);
    const tail = ramp(s, GATHER + RISE + BURST, total);
    const fade = 1 - tail;
    // the pool spreads and veins crawl out of it
    pool(body.g, light.g, floor, 150 * k * ease.out(gather) * (1 + 0.2 * burst), s, p, fade, 7);
    for (const r of roots) vein(light.g, floor, r.d, r.len * k, ease.out(ramp(s, 0.2, GATHER + 0.4)), r.d * 7, fade * 0.9, 2, 0.28, p.accent, p.core);
    // the column of blood: wavy edges, three tones, a bright core line, shaking, drops spiralling off it
    if (rise > 0 && burst < 1) {
      const H = 240 * k * rise * (1 - 0.1 * burst);
      const W = (46 + 12 * Math.sin(s * 5)) * k * (1 - 0.5 * burst);
      const left: Pt[] = [];
      const right: Pt[] = [];
      for (let i = 0; i <= 14; i++) {
        const u = i / 14;
        const wob = Math.sin(u * 9 - s * 12) * 5 + Math.sin(u * 4 + s * 7) * 3;
        const w = W * 0.5 * (1 - 0.3 * u) * (1 + 0.15 * Math.sin(u * 6 + s * 8));
        left.push({ x: at.x - w + wob, y: floor.y + H * u });
        right.push({ x: at.x + w + wob, y: floor.y + H * u });
      }
      const colPoly = [...left, ...[...right].reverse()];
      fillPoly(body.g, colPoly, p.deep, 0.92 * (1 - burst));
      fillPoly(light.g, [...left.map((q) => ({ x: lerp(q.x, at.x, 0.35), y: q.y })), ...right.map((q) => ({ x: lerp(q.x, at.x, 0.35), y: q.y })).reverse()], p.main, 0.5 * (1 - burst));
      lineThrough(light.g, left, 0.9, p.accent, 0.85 * (1 - burst));
      lineThrough(light.g, right, 0.9, p.accent, 0.85 * (1 - burst));
      lineThrough(light.g, left.map((q) => ({ x: lerp(q.x, at.x, 0.5), y: q.y })), 0.7, p.core, 0.7 * (1 - burst));
      for (let j = 0; j < 4; j++) {
        const u = (s * 0.9 + j / 4) % 1;
        const a = s * 6 + j * 1.6;
        dropShape(body.g, { x: at.x + Math.cos(a) * W * 0.9, y: floor.y + H * u }, 2.6, UP, p, 0.9 * (1 - burst));
      }
    }
    if (burst > 0) {
      if (!fired) {
        fired = true;
        flash(ctx.layer, shift(at, 0, 40), [p.core], 80, 260, 0.22, 1);
        glints(ctx.layer, shift(at, 0, 60), p, 12, 90, 0.3, 50);
        for (let i = 0; i < 14; i++) {
          const a = UP + (hash(i, 8) - 0.5) * 2.4;
          emit(ctx.layer, shift(at, 0, 20), { color: [p.main, p.accent, p.core], kind: "blade", life: [0.4, 0.8], size: [26, 4], alpha: 1, speed: [160, 420], angle: [a, a], drag: 1.2, align: true, stretch: 1.4, gravity: -240 });
        }
      }
      const f = ease.out(burst);
      // two curved horns, torn wings, two eye slits
      for (const side of [-1, 1]) {
        horn(body.g, light.g, shift(at, side * 26, 70), UP + side * 0.5, 80 * k, 20, -side * 1.0, p, ramp(f, 0, 0.6), fade);
        wing(body.g, light.g, shift(at, side * 34, 40), side, 150 * k, p, ramp(f, 0.1, 1), fade, s);
        const ex = at.x + side * 17;
        const ey = at.y + 40;
        const e = ramp(f, 0.5, 1);
        const slit = [{ x: ex - 14 * e, y: ey + 2 }, { x: ex + side * 2, y: ey + 5 * e }, { x: ex + 14 * e, y: ey - 3 }, { x: ex, y: ey - 4 * e }];
        fillPoly(light.g, slit, p.accent, 0.9 * e * fade);
        line(light.g, slit[0], slit[2], 1.1, p.core, e * fade);
        glint4(light.g, { x: ex, y: ey }, 22 * e * Math.max(0, Math.sin(s * 9)) ** 2, 0.1, p.core, e * fade);
      }
      halo(light.g, shift(at, 0, 30), UP, 150 * Math.sin(burst * Math.PI), 50, p, 0.8 * Math.sin(burst * Math.PI));
    }
    if (tail > 0 && !dusted) {
      dusted = true;
      dustField(ctx.layer, shift(at, 0, 40), p, 24, 80, 1.2);
    }
  }).then(() => {
    body.done();
    light.done();
  });
  // the rebirth lands when the column bursts; the wings, horns and rain of blood keep running behind the promise
  await wait(ctx.layer, GATHER + RISE + 0.05);
  ctx.hops?.forEach((_, i) => ctx.onBeat?.(i));
  if (!ctx.hops?.length) ctx.onBeat?.(0);
  void life;
  await wait(ctx.layer, 0.3);
};

const install = (): void => {
  registerSkillVfx(basicKey("sangrath"), basic);
  registerSkillVfx(skillKey("sangrath", "p"), bloodPrice);
  registerSkillVfx(skillKey("sangrath", "q"), crimsonCleave);
  registerSkillVfx(skillKey("sangrath", "e"), bloodGuard);
  registerSkillVfx(skillKey("sangrath", "r"), demonRebirth);
};

install();

// Default since 2026-12-02: variants/sangrath-v1.ts "Crimson price" (docs/VFX.md sections 13, 15; E is now the blood shield)
// replaces the effects above; they stay in this file as the earlier "Cinematic" set (gallery scenarios: vfx/scenarios/sangrath.ts).
VARIANTS.get("sangrath-v1")?.install();
