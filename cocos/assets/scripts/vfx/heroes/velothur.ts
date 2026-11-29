// VFX of Velothur, the Abyss Gazer: "Cinematic Crystal" translated into void light (docs/VFX.md, "Phong cách chốt"; docs/heroes/velothur.md).
// Palette: navy base, fire-orange rays, gold accent. Material: a watching eye (an almond lid, iris drawn as thin rays, a slit pupil), thin
// wavering ray threads that split into tines, tentacles of void light with beads of light running along them, ground rifts that crack
// open and erupt upward with navy crystals ringed by flame (the e icon), flickering ember dust. No circles and no expanding rings:
// contact is a crack in the ground, star glints and flame licks. Every skill has four phases: gather (the eye opens, tentacles creep),
// tension (the pupil narrows, light runs along the threads), release (rays / eruption), payoff and aftermath.
// Icons (art/velothur/final): p-unravel = ribbons winding round a unit, q-splitting-ray = one flame stream that forks into tines,
// e-abyss-rift = navy crystals rising ringed by flame, r-gaze-of-the-deep = a huge eye with rays flashing out of it.
//
// Timings (seconds, speed 1; promise resolves 0.3 s after the last beat):
// basic_velothur  ~1.0  a small slit eye opens at the caster, one thin thread, a crack and glints on contact (one beat per hop).
// velothur_p      ~0.8  Unravel: ribbons of light wind round the carrier and tighten, collapse inward, a star flash (played on to[0] else the caster).
// velothur_q      ~1.8  Splitting Ray: an eye forms, the pupil narrows; the main ray (thick, 3 tines) hits hop 0, then each next hop is a thin tine
//                       forking from the previous target (hops decide the path).
// velothur_e      ~2.0  Abyss Rift: cracks creep under every target; per target a ray tears it open (first hop), then the rift erupts upward with
//                       navy crystals and flame (second hop of that target).
// velothur_r      ~3.0  Gaze of the Deep: a huge eye opens over the caster with tentacles creeping out, the pupil narrows and the iris spins up, then
//                       one ray per hop flashes out, quicker as the count grows; the eye closes after the last.
// A hop whose from and to coincide (an Unravel burst reported as a hop) plays an inward collapse and a star flash on that unit.
// Not drawn here (caller): Unravel stack marks, status marks, quick rings, negation.
import type { Graphics } from "cc";
import { angleOf, clamp, dist, ease, emit, flash, lerp, mainOf, mix, over, polar, shift, TAU, tint, UP, wait } from "../helpers";
import { canvas, col, softBeam } from "../kit";
import { registerSkillVfx, basicKey, skillKey } from "../registry";
import { seeded, taper } from "../shape";
import type { Hop, Palette, Pt, VfxCtx } from "../types";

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


// ---- Velothur's own pieces ----

const key = (p: Pt): string => `${Math.round(p.x)},${Math.round(p.y)}`;

/**
 * A watching eye at `c`, half width `w`: an almond lid (dark body, lit inner light), the iris drawn as thin rays that turn, a slit pupil
 * that narrows with `tension`, a thin lid rim with lashes of light and a glint. `open` 0..1. Body layer `gb`, light layer `gl`.
 */
const eyeShape = (gb: Graphics, gl: Graphics, c: Pt, w: number, open: number, tension: number, time: number, p: Palette, a: number): void => {
  if (open <= 0.02 || a <= 0.01) return;
  const h = w * 0.5 * open;
  const top: Pt[] = [];
  const bot: Pt[] = [];
  const N = 14;
  for (let i = 0; i <= N; i++) {
    const x = -1 + (2 * i) / N;
    const f = 1 - x * x;
    top.push({ x: c.x + x * w, y: c.y + h * f });
    bot.push({ x: c.x + x * w, y: c.y - h * f * 0.75 });
  }
  const lens = [...top, ...[...bot].reverse()];
  fillPoly(gb, lens, p.deep, 0.92 * a);
  fillPoly(gl, lens.map((q) => ({ x: c.x + (q.x - c.x) * 0.84, y: c.y + (q.y - c.y) * 0.84 })), p.main, 0.3 * a);
  const R = h * 0.8;
  const spin = time * (0.5 + 2.5 * tension);
  for (let i = 0; i < 18; i++) {
    const ang = spin + (i * TAU) / 18;
    const r1 = R * (0.3 + 0.1 * hash(i, 1));
    const r2 = R * (0.7 + 0.3 * hash(i, 2));
    line(gl, polar(c, ang, r1), polar(c, ang, r2), 0.8, i % 3 === 0 ? p.core : p.accent, 0.7 * a * open);
  }
  const pw = w * 0.08 * (1 - 0.6 * tension);
  const slit = [{ x: c.x, y: c.y + R * 0.85 }, { x: c.x + pw, y: c.y }, { x: c.x, y: c.y - R * 0.85 }, { x: c.x - pw, y: c.y }];
  fillPoly(gl, slit, p.core, 0.95 * a);
  outline(gl, slit, 0.8, p.accent, 0.8 * a);
  lineThrough(gl, top, 1, p.accent, 0.9 * a);
  lineThrough(gl, bot, 0.9, p.accent, 0.7 * a);
  for (let i = 1; i < N; i += 2) {
    const q = top[i];
    line(gl, q, { x: q.x + (q.x - c.x) * 0.06, y: q.y + w * 0.1 * open }, 0.8, p.core, 0.6 * a);
  }
  glint4(gl, polar(c, 2.3, R * 0.7), w * 0.3 * Math.max(0, Math.sin(time * 7)) ** 4, 0.2, p.core, 0.9 * a);
};

/** A tentacle of void light from `base` along `dir`: a dark taper, a thin lit line with beads of light running along it, a glint at the tip. */
const tentacle = (gb: Graphics, gl: Graphics, base: Pt, dir: number, len: number, p: Palette, grow: number, a: number, seed: number, time: number, wid = 7): void => {
  if (grow <= 0.02 || a <= 0.01) return;
  const N = 12;
  const curl = (hash(seed, 1) - 0.5) * 1.4;
  const at = (u: number): Pt => {
    const off = Math.sin(u * 7 + time * 3 + seed) * len * 0.07 * u + curl * u * u * len * 0.3;
    return { x: base.x + Math.cos(dir) * len * u - Math.sin(dir) * off, y: base.y + Math.sin(dir) * len * u + Math.cos(dir) * off };
  };
  const pts: Pt[] = [];
  for (let i = 0; i <= N; i++) pts.push(at((i / N) * grow));
  taper(gb, pts, wid, 0.6, col(p.deep, 0.7 * a));
  lineThrough(gl, pts, 1, p.accent, 0.8 * a);
  lineThrough(gl, pts, 0.6, p.core, 0.5 * a);
  for (let k = 0; k < 3; k++) diamond(gl, at((((time * 0.8 + k / 3) % 1) * grow)), 1.5, p.core, a);
  glint4(gl, pts[pts.length - 1], 10 * Math.max(0, Math.sin(time * 6 + seed)) ** 4, 0.3, p.core, a);
};

/**
 * A thin ray thread a -> b that grows to the target in `secs`: a wavering line (faint haze, accent, near-white core) flanked by two
 * companion threads, small tines forking off it, beads of light running along, a star glint at the head. Resolves on contact.
 */
const rayThread = async (layer: Layer, a: Pt, b: Pt, p: Palette, secs: number, w: number, seed: number, tines = 2): Promise<void> => {
  const c = canvas(layer);
  const rnd = seeded(seed);
  const d = angleOf(a, b);
  const len = Math.max(1, dist(a, b));
  const N = 12;
  const amp = Math.min(16, len * 0.06) + w * 0.6;
  const base: Pt[] = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const off = i === 0 || i === N ? 0 : (rnd() - 0.5) * 2 * amp * Math.sin(t * Math.PI);
    base.push(polar(mix(a, b, t), d + UP, off));
  }
  const tineAt = Array.from({ length: tines }, (_, k) => ({ i: 3 + Math.floor(rnd() * 6) + k, s: rnd() < 0.5 ? -1 : 1, l: 22 + rnd() * 26 }));
  const ww = clamp(w * 0.3, 1, 3.2);
  await over(layer, secs, (t) => {
    const u = ease.out(t);
    const head = u * N;
    const tail = Math.max(0, head - N * 0.65);
    const pts: Pt[] = [];
    for (let i = Math.ceil(tail); i <= Math.floor(head); i++) pts.push(base[i]);
    const lo = Math.floor(head);
    if (lo < N) pts.push(mix(base[lo], base[lo + 1], head - lo));
    c.g.clear();
    if (pts.length < 2) return;
    for (const side of [-1, 1]) {
      const comp = pts.map((q, i) => polar(q, d + UP, side * (w * 0.9 + 2) + Math.sin(i * 1.3 + t * 18 + side) * w * 0.4));
      lineThrough(c.g, comp, 0.8, p.main, 0.55);
    }
    lineThrough(c.g, pts, ww * 2.4, p.main, 0.2);
    lineThrough(c.g, pts, ww * 1.3, p.accent, 0.75);
    lineThrough(c.g, pts, Math.max(0.8, ww * 0.6), p.core, 1);
    for (const tn of tineAt) {
      if (tn.i > head) continue;
      const o = base[tn.i];
      const grow = Math.min(1, (head - tn.i) / 2);
      const tip = polar(o, d + tn.s * 0.65, tn.l * grow);
      lineThrough(c.g, [o, mix(o, tip, 0.5), tip], 1.1, p.accent, 0.8);
      line(c.g, o, tip, 0.6, p.core, 0.9);
      diamond(c.g, tip, 1.6, p.core, grow);
    }
    for (let k = 0; k < 3; k++) diamond(c.g, pts[Math.floor(((t * 3 + k / 3) % 1) * (pts.length - 1))], 1.4, p.core, 0.9);
    const tip = pts[pts.length - 1];
    glint4(c.g, tip, 8 + w * 1.4, d + 0.3, p.core, 0.95);
    if (Math.random() < 0.7) emit(layer, tip, { color: [p.accent, p.main, p.core], kind: "blade", life: [0.2, 0.4], size: [8, 2], alpha: 1, speed: [10, 70], drag: 2, gravity: -40, rotation: Math.random() * TAU });
  });
  c.done();
};

/** A hit: a crack in the ground radiating thin lines, small navy crystals rising ringed by flame, star glints, flickering ember dust. */
const voidHit = (layer: Layer, at: Pt, from: Pt, p: Palette, k: number): void => {
  const body = canvas(layer, false);
  const light = canvas(layer);
  const rnd = seeded(at.x * 2.3 + at.y + 3);
  const back = angleOf(from, at) + Math.PI;
  const veins = Array.from({ length: 4 }, (_, i) => ({ d: (i / 4) * TAU + rnd(), len: (40 + rnd() * 36) * k }));
  const xt = Array.from({ length: 3 }, (_, i) => ({ x: (i - 1) * 22 * k + (rnd() - 0.5) * 10, h: (34 + rnd() * 24) * k, w: (9 + rnd() * 4) * k, lean: (rnd() - 0.5) * 0.4, seed: 150 + i }));
  const DUR = 0.75;
  flash(layer, at, [p.core], 26 * k, 100 * k, 0.12, 1);
  void over(layer, DUR, (t) => {
    body.g.clear();
    light.g.clear();
    const fade = 1 - ramp(t, 0.55, 1);
    for (const v of veins) vein(light.g, at, v.d, v.len, ease.out(ramp(t, 0, 0.45)), v.d * 4, fade, 2, 0.45, p.accent, p.core);
    xt.forEach((x, i) => {
      const form = ramp(t, 0.05 + i * 0.06, 0.4 + i * 0.06);
      const h = x.h * (0.2 + 0.8 * ease.out(form));
      const c = { x: at.x + x.x, y: at.y + h * 0.5 };
      halo(light.g, c, UP + x.lean, h * 0.6, x.w, p, form * fade * 0.7);
      drawForm(body.g, c, UP + x.lean, h, x.w, p, form, fade, { seed: x.seed, dim: 0.7 });
      flameLick(body.g, light.g, shift(c, x.w * 0.6, -h * 0.4), UP + 0.15, h * 0.7, x.w * 1.1, p, ease.out(form), fade * 0.8, x.seed, t * DUR);
    });
  }).then(() => {
    body.done();
    light.done();
  });
  for (let i = 0; i < Math.round(5 * k); i++) {
    const ang = back + (Math.random() - 0.5) * 2;
    emit(layer, at, { color: [p.core, p.accent, p.main], kind: "blade", life: [0.2, 0.4], size: [22, 3], alpha: 1, speed: [140, 340], angle: [ang, ang], drag: 2, align: true, stretch: 1.2, gravity: -60 });
  }
  glints(layer, at, p, Math.round(4 * k), 30 * k, 0.4, 28 * k);
  dustField(layer, at, p, Math.round(14 * k), 30 * k, 1.2, 50);
};

/**
 * The rift of the e icon at `at`: the ground cracks open (a lens of light with thin cracks), navy crystals erupt upward one by one ringed
 * by flame, hold shimmering, then dissolve into dust behind the call. Resolves when the crystals peak (the hit beat).
 */
const riftErupt = async (layer: Layer, at: Pt, p: Palette, k: number): Promise<void> => {
  const feet = shift(at, 0, -50);
  const body = canvas(layer, false);
  const light = canvas(layer);
  const rnd = seeded(at.x + at.y * 3 + 11);
  const N = 7;
  const spires = Array.from({ length: N }, (_, i) => ({ x: (i / (N - 1) - 0.5) * 120 * k + (rnd() - 0.5) * 14, y: (rnd() - 0.5) * 16, h: (70 + rnd() * 50) * k, w: (16 + rnd() * 8) * k, lean: (rnd() - 0.5) * 0.4, seed: 160 + i }));
  const veins = Array.from({ length: 6 }, (_, i) => ({ d: (i / 6) * TAU + rnd(), len: (60 + rnd() * 40) * k }));
  const open = 0.3;
  const draw = (s: number, fade: number): void => {
    body.g.clear();
    light.g.clear();
    const lensOpen = ease.out(ramp(s, 0, open));
    for (const v of veins) vein(light.g, feet, v.d, v.len, ease.out(ramp(s, 0, 0.5)), v.d * 6, 0.9 * fade, 2, 0.34, p.accent, p.core);
    const w = 78 * k * lensOpen;
    const hh = 15 * lensOpen;
    const lens = [{ x: feet.x - w, y: feet.y }, { x: feet.x, y: feet.y + hh }, { x: feet.x + w, y: feet.y }, { x: feet.x, y: feet.y - hh }];
    fillPoly(body.g, lens, p.deep, 0.9 * fade);
    fillPoly(light.g, lens, p.main, 0.3 * fade);
    line(light.g, lens[0], lens[2], 1, p.core, 0.9 * fade);
    outline(light.g, lens, 0.9, p.accent, 0.9 * fade);
    spires.forEach((sp, i) => {
      const t0 = open - 0.05 + i * 0.045;
      const form = ramp(s, t0, t0 + 0.34);
      if (form <= 0) return;
      const h = sp.h * (0.15 + 0.85 * ease.out(form));
      const c = { x: feet.x + sp.x, y: feet.y + sp.y + h * 0.5 };
      halo(light.g, c, UP + sp.lean, h * 0.6, sp.w, p, (0.5 + 0.3 * Math.sin(s * 8 + i)) * fade * form);
      drawForm(body.g, c, UP + sp.lean, h, sp.w, p, form, 0.95 * fade, { seed: sp.seed, dim: 0.7, sweep: s > 0.7 ? ((s - 0.7) * 1.4 + i * 0.13) % 1 : undefined });
      flameLick(body.g, light.g, shift(c, (i % 2 ? 1 : -1) * sp.w * 0.7, -h * 0.5), UP + (i % 2 ? -0.18 : 0.18), h * 0.65, sp.w * 1.3, p, ease.out(form), fade * 0.85, sp.seed, s);
      if (form > 0.9) facetGlints(light.g, c, UP + sp.lean, h, sp.w, p, s + i, i, fade);
    });
  };
  const bg = (async (): Promise<void> => {
    await over(layer, 1.0, (t) => draw(t, 1));
    for (const sp of spires) dustField(layer, { x: feet.x + sp.x, y: feet.y + sp.y + sp.h * 0.5 }, p, 6, 14, 1.0, 40);
    glints(layer, at, p, 6, 70, 0.3, 34);
    await over(layer, 0.3, (t) => draw(1, 1 - t));
    body.done();
    light.done();
  })();
  void bg;
  await wait(layer, 0.28);
  flash(layer, shift(at, 0, -10), [p.core], 40 * k, 150 * k, 0.16, 0.9);
  glints(layer, at, p, Math.round(6 * k), 60 * k, 0.2, 36 * k);
};

/** The Unravel burst as a hop on one unit: thin spokes of light collapse inward, then a star flash and a scatter of diamonds. */
const collapse = async (layer: Layer, at: Pt, p: Palette, k: number): Promise<void> => {
  const c = canvas(layer);
  await over(layer, 0.22, (t) => {
    c.g.clear();
    const e = ease.in(t);
    for (let j = 0; j < 8; j++) {
      const ang = (j * TAU) / 8 + 0.4 + e * 1.4;
      const r = 70 * k * (1 - e) + 4;
      const a0 = polar(at, ang, r + 26 * (1 - e));
      const a1 = polar(at, ang + 0.18, r);
      line(c.g, a0, a1, 1.1, p.accent, 0.9);
      line(c.g, a0, a1, 0.6, p.core, 0.8);
      diamond(c.g, a1, 1.6, p.core, 1);
    }
    glint4(c.g, at, 40 * k * e, 0.2, p.core, e);
  });
  c.done();
  voidHit(layer, at, shift(at, 0, 60), p, k * 0.8);
};

/** Ribbons of light winding round `at` (the p icon), tightening in `secs`; beads of light run along them. */
const wind = async (layer: Layer, at: Pt, p: Palette, secs: number, k: number): Promise<void> => {
  const c = canvas(layer);
  await over(layer, secs, (t) => {
    c.g.clear();
    for (let band = 0; band < 3; band++) {
      const pts: Pt[] = [];
      const turns = 1.4 * clamp(t * 1.6, 0, 1);
      for (let i = 0; i <= 20; i++) {
        const s = i / 20;
        const a = band * (TAU / 3) + s * turns * TAU - t * 3;
        const r = (52 - 26 * t) * k * (0.7 + 0.3 * Math.sin(s * Math.PI));
        pts.push({ x: at.x + Math.cos(a) * r, y: at.y - 34 + s * 68 + Math.sin(a) * r * 0.35 });
      }
      lineThrough(c.g, pts, 3, p.main, 0.2);
      lineThrough(c.g, pts, 1.2, p.accent, 0.85);
      lineThrough(c.g, pts, 0.7, p.core, 1);
      for (let k2 = 0; k2 < 2; k2++) diamond(c.g, pts[Math.floor(((t * 2 + k2 / 2 + band * 0.3) % 1) * 20)], 1.5, p.core, 1);
    }
    glint4(c.g, shift(at, Math.sin(t * 9) * 20, 30 * Math.cos(t * 7)), 14 * Math.max(0, Math.sin(t * 14)) ** 2, 0.3, p.core, 0.9);
  });
  c.done();
};

/** The eye of a skill over its whole life: opens over `openSecs`, tension builds until `fireAt`, stays until `closeAt`, closes in `closeSecs`. */
const eyeLife = async (layer: Layer, at: Pt, w: number, p: Palette, openSecs: number, fireAt: number, closeAt: number, closeSecs: number, tentacles = 0): Promise<void> => {
  const body = canvas(layer, false);
  const light = canvas(layer);
  const arms = Array.from({ length: tentacles }, (_, i) => ({ d: (i / Math.max(1, tentacles - 1) - 0.5) * 2.6 + UP * 2, len: 80 + 50 * hash(i, 1), off: (hash(i, 2) - 0.5) * w }));
  void over(layer, closeAt + closeSecs, (t) => {
    const s = t * (closeAt + closeSecs);
    body.g.clear();
    light.g.clear();
    const tension = ramp(s, openSecs, fireAt);
    const open = ease.out(ramp(s, 0, openSecs)) * (1 - ease.in(ramp(s, closeAt, closeAt + closeSecs)));
    arms.forEach((m, i) => {
      const g0 = ease.out(ramp(s, openSecs * 0.3 + i * 0.07, openSecs + 0.3 + i * 0.07)) * (1 - ramp(s, closeAt, closeAt + closeSecs));
      tentacle(body.g, light.g, shift(at, m.off * 0.6, -w * 0.5), m.d + Math.PI + (m.d > UP ? 0.4 : -0.4), m.len, p, g0, 1, i + 4, s, 6);
    });
    halo(light.g, at, 0, w * 1.1 * open, w * 0.25 * open + 1, p, (0.4 + tension) * open);
    const q = shift(at, Math.sin(s * 70) * 1.5 * tension, 0);
    eyeShape(body.g, light.g, q, w, open, tension, s, p, 1);
  }).then(() => {
    body.done();
    light.done();
  });
};

// ---- basic ----

const basic = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    const dir = angleOf(h.from, h.to);
    const src = polar(h.from, dir, 46);
    if (i === 0) {
      // a small slit eye opens at the caster, a breath, then the thread
      void eyeLife(ctx.layer, src, 24, p, 0.34, 0.5, 0.5, 0.15);
      glints(ctx.layer, src, p, 3, 24, 0.4, 24);
      await wait(ctx.layer, 0.58);
    }
    await rayThread(ctx.layer, src, h.to, p, 0.24, 4, 11 + i, 0);
    voidHit(ctx.layer, h.to, h.from, p, 0.6);
    ctx.onBeat?.(i);
  }
  await wait(ctx.layer, 0.2);
};

// ---- P ----

const unravel = async (ctx: VfxCtx): Promise<void> => {
  const at = mainOf(ctx);
  const p = ctx.palette;
  glints(ctx.layer, at, p, 4, 40, 0.4, 24);
  await wind(ctx.layer, at, p, 0.5, 1);
  await collapse(ctx.layer, at, p, 1);
  flash(ctx.layer, at, [p.core], 30, 120, 0.16, 0.9);
  ctx.onBeat?.(0);
  await wait(ctx.layer, 0.2);
};

// ---- Q ----

const splittingRay = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  const eye = shift(ctx.from, 0, 56);
  const OPEN = 0.6;
  const FIRE = 0.9;
  const secs = clamp(0.55 / hops.length, 0.17, 0.3);
  const total = FIRE + hops.length * secs + 0.3;
  void eyeLife(ctx.layer, eye, 40, p, OPEN, FIRE, total - 0.3, 0.3, 3);
  glints(ctx.layer, eye, p, 6, 50, FIRE, 28);
  await wait(ctx.layer, FIRE);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    if (dist(h.from, h.to) < 20) await collapse(ctx.layer, h.to, p, 1);
    else {
      // the main ray is thick and leaves the eye; the split tines are thin and fork off the previous target
      const src = i === 0 ? eye : h.from;
      await rayThread(ctx.layer, src, h.to, p, i === 0 ? secs * 1.2 : secs, i === 0 ? 10 : 7, 31 + i * 7, i === 0 ? 3 : 1);
      if (i > 0) glints(ctx.layer, h.from, p, 3, 16, 0.1, 30);
      voidHit(ctx.layer, h.to, src, p, i === 0 ? 0.9 : 0.75);
    }
    ctx.onBeat?.(i);
  }
  await wait(ctx.layer, 0.3);
};

// ---- E ----

const abyssRift = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  const eye = shift(ctx.from, 0, 50);
  const targets: Pt[] = [];
  hops.forEach((h) => {
    if (!targets.some((t) => key(t) === key(h.to))) targets.push(h.to);
  });
  const PRE = 0.75;
  const per = clamp(1.0 / hops.length, 0.2, 0.34);
  void eyeLife(ctx.layer, eye, 32, p, 0.5, PRE, PRE + hops.length * per, 0.3, 2);
  // cracks creep under every target while the eye gathers
  void (async (): Promise<void> => {
    const c = canvas(ctx.layer);
    await over(ctx.layer, PRE + hops.length * per, (t) => {
      c.g.clear();
      const s = t * (PRE + hops.length * per);
      targets.forEach((tg, i) => {
        const f = shift(tg, 0, -50);
        for (let j = 0; j < 3; j++) vein(c.g, f, (j / 3) * TAU + i, 46, ease.out(ramp(s, 0.1 + i * 0.08, PRE)), i * 7 + j, 0.7 * (1 - ramp(s, PRE + hops.length * per - 0.2, PRE + hops.length * per)), 1, 0.4, p.accent, p.core);
      });
    });
    c.done();
  })();
  glints(ctx.layer, eye, p, 5, 40, PRE, 26);
  await wait(ctx.layer, PRE);
  const seen = new Set<string>();
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    const k = key(h.to);
    if (!seen.has(k)) {
      // first ray: tears the target open
      seen.add(k);
      const src = i === 0 ? eye : h.from;
      await rayThread(ctx.layer, src, h.to, p, per * 0.8, 9, 51 + i * 5, 2);
      voidHit(ctx.layer, h.to, src, p, 0.9);
    } else {
      // second ray: the rift rises, navy crystals ringed by flame, from the ground under the target
      await riftErupt(ctx.layer, h.to, p, 1);
    }
    ctx.onBeat?.(i);
  }
  await wait(ctx.layer, 0.3);
};

// ---- R ----

const gazeOfTheDeep = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const k = ctx.power;
  const hops = hopsOf(ctx);
  const eye = shift(ctx.from, 0, 120);
  const OPEN = 1.1;
  const FIRE = 1.8;
  const gap = clamp(1.0 / Math.max(1, hops.length), 0.05, 0.2);
  const FLY = 0.22;
  const closeAt = FIRE + (hops.length - 1) * gap + FLY + 0.15;
  void eyeLife(ctx.layer, eye, 96 * Math.min(1.2, k / 1.4), p, OPEN, FIRE, closeAt, 0.4, 7);
  void (async (): Promise<void> => {
    // light is pulled toward the eye while it opens
    await over(ctx.layer, FIRE, (t) => {
      for (let j = 0; j < 2; j++) {
        const a = Math.random() * TAU;
        const r = 180 * (1.1 - t * 0.6);
        emit(ctx.layer, polar(eye, a, r, 0.6), { color: [p.accent, p.core, p.main], kind: "blade", life: [0.2, 0.28], size: [14, 2], alpha: 1, speed: [r * 3.6, r * 4.2], angle: [a + Math.PI, a + Math.PI], rotation: a });
      }
    });
  })();
  glints(ctx.layer, eye, p, 14, 110, FIRE, 40);
  glints(ctx.layer, ctx.from, p, 8, 80, FIRE, 30);
  await wait(ctx.layer, FIRE);
  flash(ctx.layer, eye, [p.core], 80, 240, 0.2, 1);
  await Promise.all(
    hops.map(async (h, i) => {
      await wait(ctx.layer, i * gap);
      if (dist(h.from, h.to) < 20) await collapse(ctx.layer, h.to, p, 1);
      else {
        const src = dist(h.from, ctx.from) < 20 ? eye : h.from;
        await rayThread(ctx.layer, src, h.to, p, FLY, 8 + 3 * (k - 1), 71 + i * 13, 1);
        voidHit(ctx.layer, h.to, src, p, 0.85);
      }
      ctx.onBeat?.(i);
    }),
  );
  await wait(ctx.layer, 0.3);
};

const install = (): void => {
  registerSkillVfx(basicKey("velothur"), basic);
  registerSkillVfx(skillKey("velothur", "p"), unravel);
  registerSkillVfx(skillKey("velothur", "q"), splittingRay);
  registerSkillVfx(skillKey("velothur", "e"), abyssRift);
  registerSkillVfx(skillKey("velothur", "r"), gazeOfTheDeep);
};

install();
