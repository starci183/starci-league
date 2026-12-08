// VFX of Valbrand, the Iron Vanguard (docs/heroes/valbrand.md, docs/VFX.md): "Cinematic Steel", the style the owner approved on
// 2026-11-30 for every hero ("Phong cách chốt"), translated into steel, sparks and gold light. Icons: art/valbrand/final/*.png.
// Blue sword-wind with a white core for the blade skills, gold (Steadfast, the Verdict). No sword is drawn for the normal cuts
// (the card has it): only the thin traces of its cuts. The Verdict's falling blade of light is the spell itself, so it is drawn.
// Every skill plays four readable phases: wind lines and steel filings are pulled in (anticipation), a held beat of tension
// (a seal is drawn line by line, plates quiver, light runs along the edges), a clean release (the cut / the fall), a big
// payoff (sparks, steel chips, star glints) and slowly settling dust. Flat cel forms with 3 tones, a ridge line, an inner glint
// and a 1 px bright rim. No circles: the whirl is a set of sweeping crescents, the silence is a drawn seal, the shield a kite of
// plates, the heal is threads of light rising.
//
// Timings (seconds, speed 1): basic ~1.0 per hit, P ~0.8, Q ~1.8, E ~2.0 (+0.35 per extra foe), R ~3.0 with two foes.
//  basic_valbrand  wind gathers on a trace (0.4), a held beat (0.1), one crescent cut (0.18), sparks and steel chips. One hit per hop.
//  valbrand_p      Steadfast (icon p-steadfast): gold plates fly in and lock into a kite shield over his card, light runs round
//                  its edge, then it dims into rising motes (max HP, no hit, no beat).
//  valbrand_q      Silencing Strike (icon q: blue flame-like tendrils around a blade): sword-wind gathers, a seal is drawn line by
//                  line over the foe, a big diagonal crescent plus a thin straight cut land, the seal slams shut and shatters. One hit.
//  valbrand_e      Iron Whirl (icon e): crescents of steel sweep around Valbrand faster and faster, then a cut streak flies to the
//                  opposite foe and (smaller) to each other foe, in engine order; the last hop is the heal on himself (threads of
//                  light rising, no flash).
//  valbrand_r      Vanguard's Verdict (icon r: gold light pillar over a plunged blade): gold light gathers, a blade of light forms
//                  over every foe with a thin gold shaft down to it, holds, then falls one after another; the biggest payoff of the set.
import type { Graphics } from "cc";
import { angleOf, clamp, ease, emit, flash, lerp, mix, over, polar, shift, sparks, TAU, tint, UP, wait } from "../helpers";
import { canvas, col, softBeam } from "../kit";
import { basicKey, effectOf, registerSkillVfx, skillKey } from "../registry";
import "../variants/valbrand-v1";
import "../scenarios/valbrand";
import { defineVariant, VARIANTS } from "../variants/index";
import { seeded } from "../shape";
import type { Hop, Palette, Pt, VfxCtx } from "../types";

type Layer = VfxCtx["layer"];
type Tones = [number, number, number];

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

/** A thin open polyline. */
const strokePath = (g: Graphics, pts: Pt[], w: number, color: number, alpha: number): void => {
  if (alpha <= 0.01 || pts.length < 2) return;
  g.lineWidth = w;
  g.strokeColor = col(color, alpha);
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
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

/** A tiny rhombus of dust. */
const diamond = (g: Graphics, c: Pt, r: number, color: number, alpha: number): void => fillPoly(g, [{ x: c.x, y: c.y + r * 1.5 }, { x: c.x + r, y: c.y }, { x: c.x, y: c.y - r * 1.5 }, { x: c.x - r, y: c.y }], color, alpha);

/** A point `f` (0..1, wraps) along a closed outline. */
const along = (pts: Pt[], f: number): Pt => {
  const x = (((f % 1) + 1) % 1) * pts.length;
  const i = Math.floor(x);
  const q = pts[i];
  const r = pts[(i + 1) % pts.length];
  return { x: lerp(q.x, r.x, x - i), y: lerp(q.y, r.y, x - i) };
};

/** Rotated rectangle around `c` along `dir`: `len` long, `wid` wide. */
const rect = (c: Pt, dir: number, len: number, wid: number): Pt[] => {
  const cs = Math.cos(dir);
  const sn = Math.sin(dir);
  const T = (u: number, v: number): Pt => ({ x: c.x + cs * u * len - sn * v * wid, y: c.y + sn * u * len + cs * v * wid });
  return [T(0.5, 0.5), T(-0.5, 0.5), T(-0.5, -0.5), T(0.5, -0.5)];
};

/** A flat polygon of `n` corners, each radius a little different per seed. */
const poly = (c: Pt, r: number, rot: number, n: number, seed: number, jitter = 0.18, sq = 1): Pt[] =>
  Array.from({ length: n }, (_, i) => polar(c, rot + (i * TAU) / n, r * (1 - jitter / 2 + jitter * hash(seed, i)), sq));

interface SolidOpts {
  /** Direction the light comes from (radians). */
  light?: number;
  seed?: number;
  /** 0..1: the faces appear one by one. */
  form?: number;
  /** 0..1: a bright segment runs once along the rim. */
  sweep?: number;
  rim?: number;
  /** Draw the ridge line and the inner glint (default true). */
  detail?: boolean;
}

/**
 * A flat faceted cel solid: dark body, then every face toned by how it faces the light (dark, body, lit), a thin ridge line
 * toward the brightest corner, an inner glint, a thin bright rim and an optional light running along the rim. Opaque layer.
 */
const solid = (g: Graphics, pts: Pt[], tones: Tones, core: number, a = 1, o: SolidOpts = {}): void => {
  if (a <= 0.01) return;
  const form = o.form ?? 1;
  const seed = o.seed ?? 0;
  const light = o.light ?? -2.3;
  const n = pts.length;
  const c = { x: pts.reduce((s, q) => s + q.x, 0) / n, y: pts.reduce((s, q) => s + q.y, 0) / n };
  fillPoly(g, pts, tones[0], Math.min(1, 0.4 + form * 3) * a);
  let best = 0;
  let bestK = -9;
  for (let i = 0; i < n; i++) {
    const q = pts[i];
    const r = pts[(i + 1) % n];
    const ang = Math.atan2((q.y + r.y) / 2 - c.y, (q.x + r.x) / 2 - c.x);
    const k = Math.cos(ang - light) + (hash(seed, i) - 0.5) * 0.5;
    if (k > bestK) {
      bestK = k;
      best = i;
    }
    const tone = k > 0.35 ? tones[2] : k > -0.25 ? tones[1] : tones[0];
    fillPoly(g, [c, q, r], tone, ramp(form, 0.15 + (i / n) * 0.45, 0.4 + (i / n) * 0.45) * a);
  }
  if (o.detail !== false) {
    const hi = pts[best];
    const lo = pts[(best + 1) % n];
    const tip = { x: (hi.x + lo.x) / 2, y: (hi.y + lo.y) / 2 };
    line(g, c, tip, 0.8, core, 0.7 * ramp(form, 0.7, 0.9) * a);
    const gl = { x: lerp(c.x, tip.x, 0.55), y: lerp(c.y, tip.y, 0.55) };
    const gr = Math.hypot(tip.x - c.x, tip.y - c.y) * 0.09 + 0.8;
    diamond(g, gl, gr, core, ramp(form, 0.8, 1) * a);
  }
  g.lineWidth = 0.9;
  g.strokeColor = col(o.rim ?? tones[2], 0.85 * a);
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < n; i++) g.lineTo(pts[i].x, pts[i].y);
  g.close();
  g.stroke();
  if (o.sweep !== undefined && o.sweep > 0 && o.sweep < 1 && form > 0.9) {
    const f0 = o.sweep * 1.2;
    for (let k = 0; k < 6; k++) line(g, along(pts, f0 + k * 0.03), along(pts, f0 + (k + 1) * 0.03), 1.5 - k * 0.15, core, (1 - k / 6) * a);
  }
};

/** A soft elongated light along an axis (a beam, not a circle). Additive layer. */
const halo = (g: Graphics, c: Pt, dir: number, len: number, wid: number, p: Palette, k: number): void => {
  softBeam(g, polar(c, dir + Math.PI, len * 0.7), polar(c, dir, len * 0.7), p, wid * 1.8, 0.5 * k);
  softBeam(g, polar(c, dir + UP, wid * 1.4), polar(c, dir - UP, wid * 1.4), p, wid * 0.7, 0.25 * k);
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

/** Tiny bits of dust that flicker as they catch the light, hang, and drift (down, or up when `rise` > 0). Background. */
const dustField = (layer: Layer, at: Pt, p: Palette, n: number, spread: number, secs = 1.3, rise = 0): void => {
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
      const pt = { x: b.x + b.vx * time * (1 - 0.3 * time), y: b.y + (rise > 0 ? rise * time * (0.6 + b.r * 0.2) : -b.vy * time * 0.55) };
      diamond(c.g, pt, b.r, b.col, flick * (1 - u * u) * 0.95);
      if (flick > 0.93) glint4(c.g, pt, b.r * 3.4, 0.2, p.core, 0.9 * (1 - u));
    }
  }).then(() => c.done());
};

/** Flat faceted chips thrown from `at` (broken plates, clods, steel): each is a small `solid` that spins, falls and fades. */
const chips = (layer: Layer, at: Pt, dir: number, spread: number, n: number, tones: Tones, core: number, k = 1, secs = 0.75): void => {
  const c = canvas(layer, false);
  const rnd = seeded(at.x * 1.7 + at.y * 3.1 + n);
  const bits = Array.from({ length: n }, (_, i) => ({
    a: dir + (rnd() - 0.5) * spread * 2,
    v: (120 + rnd() * 260) * k,
    r: (3 + rnd() * 6) * k,
    rot: rnd() * TAU,
    spin: (rnd() - 0.5) * 14,
    sides: 3 + Math.floor(rnd() * 3),
    seed: i + 1,
  }));
  void over(layer, secs, (t) => {
    c.g.clear();
    const f = 1 - ramp(t, 0.55, 1);
    for (const b of bits) {
      const d = (b.v * (1 - Math.exp(-3 * t))) / 3;
      const pt = { x: at.x + Math.cos(b.a) * d, y: at.y + Math.sin(b.a) * d - t * t * 140 * k };
      solid(c.g, poly(pt, b.r, b.rot + b.spin * t, b.sides, b.seed, 0.5), tones, core, f, { seed: b.seed, detail: false });
    }
  }).then(() => c.done());
};

/** A jagged thin current a -> b (1 px, with one fork). `tick` changes the shape (flicker), `seed` picks the family. */
const zig = (g: Graphics, a: Pt, b: Pt, p: Palette, alpha: number, tick: number, seed: number, jag = 14, fork = true): void => {
  if (alpha <= 0.01) return;
  const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const ux = (b.x - a.x) / d;
  const uy = (b.y - a.y) / d;
  const n = Math.max(4, Math.round(d / 16));
  const pts: Pt[] = [a];
  for (let i = 1; i < n; i++) {
    const u = i / n;
    const o = (hash(seed, tick, i) - 0.5) * 2 * jag * Math.sin(u * Math.PI) ** 0.6;
    pts.push({ x: lerp(a.x, b.x, u) - uy * o, y: lerp(a.y, b.y, u) + ux * o });
  }
  pts.push(b);
  strokePath(g, pts, 1.2, p.main, 0.55 * alpha);
  strokePath(g, pts, 0.8, p.core, alpha);
  if (fork && pts.length > 4) {
    const i = 1 + Math.floor(hash(seed, tick, 99) * (pts.length - 3));
    const side = hash(seed, tick, 98) > 0.5 ? 1 : -1;
    const q = pts[i];
    const e1 = { x: q.x + (-uy * side * 0.6 + ux * 0.5) * d * 0.14, y: q.y + (ux * side * 0.6 + uy * 0.5) * d * 0.14 };
    const e2 = { x: e1.x - uy * side * d * 0.05 + ux * 6, y: e1.y + ux * side * d * 0.05 + uy * 6 };
    strokePath(g, [q, e1, e2], 0.8, p.accent, 0.8 * alpha);
    diamond(g, e2, 1.1, p.core, alpha);
  }
};

// ---- valbrand materials ----

/** The gold set (Steadfast, Verdict): the palette's accent as body, blue as the outer haze. */
const goldOf = (p: Palette): Palette => ({ core: p.core, main: p.accent, deep: p.main, accent: p.core, dust: [p.accent, p.core] });
/** Blue steel tones: dark, body, lit. */
const steel = (p: Palette): Tones => [tint(p.deep, p.main, 0.35), tint(p.main, p.core, 0.3), p.core];
/** Gold tones: dark, body, lit. */
const gold = (p: Palette): Tones => [tint(p.accent, p.deep, 0.6), p.accent, tint(p.accent, p.core, 0.55)];

/** Points of a quadratic curve a -> b bent through `c`. */
const bez = (a: Pt, c: Pt, b: Pt, n = 20): Pt[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    return { x: (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * c.x + t * t * b.x, y: (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * c.y + t * t * b.y };
  });

/** Points on an arc of radius `r` around `c` from angle `a0` sweeping `sweep` (`sq` squashes it vertically). */
const arcPts = (c: Pt, r: number, a0: number, sweep: number, n = 24, sq = 1): Pt[] => Array.from({ length: n + 1 }, (_, i) => polar(c, a0 + (sweep * i) / n, r, sq));

/** A 1 px multi-line trace along `pts`: a bright core line, two accent lines, two faint outer lines, converging at both ends. */
const swoosh = (g: Graphics, pts: Pt[], w: number, p: Palette, a: number): void => {
  const n = pts.length;
  if (n < 2 || a <= 0.01) return;
  const normal = (i: number): Pt => {
    const q = pts[Math.min(n - 1, i + 1)];
    const o = pts[Math.max(0, i - 1)];
    const d = Math.atan2(q.y - o.y, q.x - o.x);
    return { x: -Math.sin(d), y: Math.cos(d) };
  };
  const rows: [number, number, number, number][] = [[-2, 0.7, p.main, 0.35], [-1, 0.9, p.accent, 0.7], [0, 1.2, p.core, 1], [1, 0.9, p.accent, 0.7], [2, 0.7, p.main, 0.35]];
  for (const [k, wd, color, al] of rows) {
    const side = pts.map((q, i) => {
      const o = k * w * 0.22 * Math.sin((Math.PI * i) / (n - 1));
      const nm = normal(i);
      return { x: q.x + nm.x * o, y: q.y + nm.y * o };
    });
    strokePath(g, side, wd, color, al * a);
  }
};

/** A cut drawn in light along `pts` in `secs` (a bright comet with a star glint at its head); resolves at the end, the tail fades behind. */
const cutTrace = async (layer: Layer, pts: Pt[], p: Palette, secs: number, w: number): Promise<void> => {
  const c = canvas(layer);
  const tail = Math.round(pts.length * 0.6);
  await over(layer, secs, (t) => {
    c.g.clear();
    const head = Math.max(2, Math.round(ease.out(t) * (pts.length - 1)) + 1);
    const part = pts.slice(Math.max(0, head - tail), head);
    swoosh(c.g, part, w, p, 1);
    glint4(c.g, part[part.length - 1], w * 1.4, 0.3, p.core, 0.9);
  });
  void over(layer, 0.22, (t) => {
    c.g.clear();
    swoosh(c.g, pts.slice(-tail), w, p, 1 - t);
  }).then(() => c.done());
};

/** Sword-wind: thin curved lines streaming along `dir` through `c`, flickering dashes and lit leaves running on them. Additive. */
const windLines = (g: Graphics, c: Pt, dir: number, len: number, p: Palette, k: number, time: number, seed: number): void => {
  if (k <= 0.01) return;
  const nx = -Math.sin(dir);
  const ny = Math.cos(dir);
  for (let i = 0; i < 5; i++) {
    const off = (i - 2) * len * 0.09;
    const sway = Math.sin(time * 5 + i * 1.3 + seed) * len * 0.07;
    const a = polar(c, dir + Math.PI, len * 0.5);
    const b = polar(c, dir, len * 0.5);
    const pts = bez({ x: a.x + nx * off * 0.4, y: a.y + ny * off * 0.4 }, { x: c.x + nx * (off * 2.2 + sway), y: c.y + ny * (off * 2.2 + sway) }, { x: b.x + nx * off * 0.3, y: b.y + ny * off * 0.3 }, 14);
    const shown = pts.slice(0, Math.max(2, Math.ceil(pts.length * clamp(k, 0, 1))));
    const fl = 0.4 + 0.6 * Math.sin(time * 8 + i * 2 + seed) ** 2;
    strokePath(g, shown, i === 2 ? 1.1 : 0.8, i === 2 ? p.core : p.accent, (0.3 + 0.5 * fl) * k);
    const idx = Math.floor((((time * 0.9 + i * 0.21 + seed * 0.1) % 1) * (shown.length - 1)));
    diamond(g, shown[Math.max(0, idx)], 1.3, p.core, fl * k);
  }
};

/** Steel filings pulled toward `at` from around it. */
const pullIn = (layer: Layer, at: Pt, p: Palette, r: number, n = 2): void => {
  for (let j = 0; j < n; j++) {
    const a = Math.random() * TAU;
    const rr = r * (0.7 + Math.random() * 0.5);
    emit(layer, polar(at, a, rr), { color: [p.accent, p.core, p.main], kind: "blade", life: [0.2, 0.26], size: [9, 1.5], alpha: 1, speed: [rr * 4, rr * 4.5], angle: [a + Math.PI, a + Math.PI], rotation: a });
  }
};

/** A blade of light along `dir`: lit half, dark half, a sliver facet, ridge line, inner glint, thin rim; grows with `form` 0..1. */
const bladeForm = (g: Graphics, c: Pt, dir: number, len0: number, wid0: number, tones: Tones, core: number, form: number, a = 1, sweep?: number): void => {
  const sc = 0.25 + 0.75 * ease.out(clamp(form, 0, 1));
  const len = len0 * sc;
  const wid = wid0 * sc;
  const cs = Math.cos(dir);
  const sn = Math.sin(dir);
  const T = (u: number, v: number): Pt => ({ x: c.x + cs * u * len - sn * v * wid, y: c.y + sn * u * len + cs * v * wid });
  const rim = [T(0.5, 0), T(0.2, 0.5), T(-0.5, 0.42), T(-0.5, -0.42), T(0.2, -0.5)];
  fillPoly(g, rim, tones[0], Math.min(1, 0.4 + form * 3) * a);
  fillPoly(g, [rim[0], rim[1], rim[2], T(-0.5, 0)], tones[1], ramp(form, 0.2, 0.45) * a);
  fillPoly(g, [rim[0], T(-0.5, 0), rim[3], rim[4]], tones[0], ramp(form, 0.3, 0.5) * a);
  fillPoly(g, [rim[0], rim[1], T(0.05, 0.14)], tones[2], 0.9 * ramp(form, 0.5, 0.7) * a);
  fillPoly(g, [T(0.3, 0), T(-0.35, 0.08), T(-0.35, -0.08)], tint(tones[2], tones[1], 0.4), 0.6 * ramp(form, 0.6, 0.8) * a);
  line(g, T(0.5, 0), T(-0.5, 0), 0.8, core, 0.8 * ramp(form, 0.7, 0.9) * a);
  diamond(g, T(0.3, 0.12), 1.1 + wid * 0.04, core, ramp(form, 0.8, 1) * a);
  g.lineWidth = 0.9;
  g.strokeColor = col(tones[2], 0.9 * a);
  g.moveTo(rim[0].x, rim[0].y);
  for (let i = 1; i < rim.length; i++) g.lineTo(rim[i].x, rim[i].y);
  g.close();
  g.stroke();
  if (sweep !== undefined && sweep > 0 && sweep < 1 && form > 0.9) {
    const f0 = sweep * 1.2;
    for (let k = 0; k < 6; k++) line(g, along(rim, f0 + k * 0.03), along(rim, f0 + (k + 1) * 0.03), 1.5 - k * 0.15, core, (1 - k / 6) * a);
  }
};

/** The part (0..1) of a closed outline, as a polyline. */
const portion = (pts: Pt[], f: number): Pt[] => {
  const n = Math.max(2, Math.round(f * 36) + 1);
  return Array.from({ length: n }, (_, i) => along(pts, (f * i * 0.9999) / (n - 1)));
};

/** The silence seal: a kite-shaped diamond drawn line by line (draw 0..1), an inner outline, a bar through it, rune ticks. Opaque + additive. */
const sealForm = (body: Graphics, light: Graphics, c: Pt, rot: number, size: number, p: Palette, draw: number, a: number, time: number, lock = 0): void => {
  const corners = (s: number): Pt[] => [0, 1, 2, 3].map((i) => polar(c, rot + (i * Math.PI) / 2, size * s * (i % 2 === 0 ? 1.15 : 0.85)));
  const outer = corners(1);
  solid(body, outer, steel(p), p.core, 0.5 * a * ramp(draw, 0.5, 1), { form: ramp(draw, 0.4, 1), detail: false, seed: 4 });
  strokePath(light, portion(outer, ramp(draw, 0, 0.6)), 1, p.core, 0.95 * a);
  strokePath(light, portion(corners(0.7), ramp(draw, 0.25, 0.85)), 0.8, p.accent, 0.8 * a);
  const f = ramp(draw, 0.55, 1);
  if (f > 0) {
    const l = polar(c, rot + Math.PI, size * 0.62);
    const r = polar(c, rot, size * 0.62);
    line(light, l, mix(l, r, f), 1.3, p.core, a);
    line(light, shift(l, 0, 5), shift(l, 0, -5), 0.9, p.accent, a * 0.9 * ramp(f, 0.2, 0.5));
    line(light, shift(mix(l, r, f), 0, 5), shift(mix(l, r, f), 0, -5), 0.9, p.accent, a * 0.9 * ramp(f, 0.8, 1));
  }
  for (let i = 0; i < 4; i++) {
    const o = polar(c, rot + i * UP + 0.78, size * 1.25);
    const q = polar(c, rot + i * UP + 0.78, size * 1.05);
    line(light, o, q, 0.9, p.main, 0.8 * a * ramp(draw, 0.7, 1));
    const pulse = Math.max(0, Math.sin(time * 7 + i * 1.7)) ** 6;
    glint4(light, outer[i], (4 + size * 0.2) * Math.max(pulse * ramp(draw, 0.8, 1), lock), 0.2, p.core, Math.max(pulse, lock) * a);
  }
};

/** A shield of plates (kite shape): the plates fly in and lock with `form` 0..1; then a thin rim, ridge lines and a glint. */
const shieldForm = (body: Graphics, light: Graphics, c: Pt, s: number, p: Palette, form: number, a: number, time: number, sweep?: number): void => {
  const pts: Pt[] = [{ x: c.x - 0.5 * s, y: c.y + 0.55 * s }, { x: c.x + 0.5 * s, y: c.y + 0.55 * s }, { x: c.x + 0.55 * s, y: c.y + 0.05 * s }, { x: c.x, y: c.y - 0.6 * s }, { x: c.x - 0.55 * s, y: c.y + 0.05 * s }];
  const cen = shift(c, 0, 0.1 * s);
  const tones = gold(p);
  for (let i = 0; i < 5; i++) {
    const q = pts[i];
    const r = pts[(i + 1) % 5];
    const mid = mix(q, r, 0.5);
    const dir = angleOf(cen, mid);
    const f = ramp(form, i * 0.09, i * 0.09 + 0.5);
    const off = (1 - ease.out(f)) * 60;
    const sh = (u: Pt): Pt => polar(u, dir, off);
    const k = Math.cos(dir + 2.3) + (hash(5, i) - 0.5) * 0.5;
    const tone = k > 0.3 ? tones[2] : k > -0.3 ? tones[1] : tones[0];
    fillPoly(body, [sh(cen), sh(q), sh(r)], tone, a * f);
    strokePath(light, [sh(q), sh(r)], 0.9, p.core, 0.8 * a * f);
    if (f < 1 && f > 0) halo(light, sh(mid), dir + UP, s * 0.3, 6, goldOf(p), 0.6 * a);
  }
  if (form > 0.9) {
    strokePath(light, [...pts, pts[0]], 0.9, p.core, 0.9 * a);
    line(light, cen, pts[3], 0.8, p.core, 0.7 * a);
    line(light, mix(pts[0], pts[1], 0.5), cen, 0.8, p.core, 0.5 * a);
    diamond(light, cen, 2 + s * 0.04, p.core, a);
    const pulse = Math.max(0, Math.sin(time * 7)) ** 4;
    glint4(light, shift(cen, 0, 0.2 * s), s * 0.5 * pulse, 0.1, p.core, pulse * a);
    if (sweep !== undefined && sweep > 0 && sweep < 1) for (let k = 0; k < 6; k++) line(light, along(pts, sweep * 1.2 + k * 0.03), along(pts, sweep * 1.2 + (k + 1) * 0.03), 1.5 - k * 0.15, p.core, (1 - k / 6) * a);
  }
};

/** The payoff of a cut: a small core flash, a cross glint, steel streaks, steel chips, flickering dust. */
const cutPayoff = (layer: Layer, at: Pt, from: Pt, p: Palette, k: number): void => {
  const back = angleOf(at, from);
  flash(layer, at, [p.core], 30 * k, 100 * k, 0.12, 1);
  const c = canvas(layer);
  void over(layer, 0.4, (t) => {
    c.g.clear();
    const s = Math.sin(Math.min(1, t * 2.4) * Math.PI);
    const f = 1 - ramp(t, 0.5, 1);
    glint4(c.g, at, 62 * k * s, 0.4, p.core, f);
    glint4(c.g, at, 36 * k * s, 0.4 + UP, p.accent, f);
    for (let i = 0; i < 4; i++) {
      const d = back + (i - 1.5) * 0.7;
      const e = ease.out(ramp(t, 0, 0.35));
      line(c.g, polar(at, d, 10 * k * e), polar(at, d, (30 + 40 * hash(i, 2)) * k * e), 1, i % 2 ? p.core : p.accent, f);
    }
  }).then(() => c.done());
  glints(layer, at, p, Math.round(4 + 3 * k), 34 * k, 0.4, 30 * k);
  sparks(layer, at, Math.round(10 * k), [p.core, p.accent, p.main], [200, 460], { angle: [back - 1.2, back + 1.2], size: [24, 2.5], life: [0.16, 0.4] });
  chips(layer, at, back, 1.3, Math.round(6 * k), steel(p), p.core, k);
  dustField(layer, at, p, Math.round(16 * k), 34 * k, 1.2);
};

/** Threads of light rising (the heal): thin lines stand up with lit leaves on their tips, glints, gold motes. No flash, nothing thrown. */
const healFx = (layer: Layer, at: Pt, p: Palette, k: number): Promise<void> => {
  const g = goldOf(p);
  const light = canvas(layer);
  const T = 1;
  void over(layer, T, (t) => {
    light.g.clear();
    const fade = 1 - ramp(t, 0.7, 1);
    for (let i = -3; i <= 3; i++) {
      const up = ease.out(ramp(t, 0.05 + Math.abs(i) * 0.05, 0.65));
      const x = at.x + i * 18 * k;
      const h = 100 * k * up * (1 - 0.2 * Math.abs(i));
      const pts = Array.from({ length: 10 }, (_, j) => ({ x: x + Math.sin(j * 0.7 + i + t * 4) * 5, y: at.y - 30 + (h * j) / 9 }));
      strokePath(light.g, pts, 0.9, g.accent, 0.55 * fade);
      diamond(light.g, pts[9], 1.8, g.core, fade * (0.5 + 0.5 * Math.sin(t * 16 + i) ** 2));
    }
    const pulse = Math.max(0, Math.sin(t * 13)) ** 4;
    glint4(light.g, shift(at, 0, 36 * k), 30 * k * pulse * ramp(t, 0.15, 0.5), 0.1, g.core, pulse * fade);
  }).then(() => light.done());
  dustField(layer, shift(at, 0, -20), g, Math.round(14 * k), 36 * k, 1.1, 46);
  return wait(layer, 0.55);
};

/** The shield on `at`: the plates fly in and lock into a kite; light runs round it; it dims into rising motes. Resolves at the lock (~0.5 s). */
const shieldFx = (layer: Layer, at: Pt, p: Palette, size = 54): Promise<void> => {
  const body = canvas(layer, false);
  const light = canvas(layer);
  const g = goldOf(p);
  const T = 1.2;
  void over(layer, T, (t) => {
    body.g.clear();
    light.g.clear();
    const s = t * T;
    const fade = 1 - ramp(s, 0.9, 1.2);
    shieldForm(body.g, light.g, at, size, p, ramp(s, 0, 0.5), fade, s, s > 0.5 ? ((s - 0.5) * 1.6) % 1 : undefined);
  }).then(() => {
    body.done();
    light.done();
  });
  glints(layer, at, g, 5, 40, 0.5, 28);
  void (async (): Promise<void> => {
    await wait(layer, 0.9);
    dustField(layer, shift(at, 0, -10), g, 14, 30, 1.1, 40);
  })();
  return wait(layer, 0.5);
};

/** Steel crescents sweeping round `at` faster and faster (the whirl): arcs of different radius, sparks flung off their heads. */
const whirl = async (layer: Layer, at: Pt, p: Palette, secs: number): Promise<void> => {
  const c = canvas(layer);
  const arcs = [{ r: 46, k: 0 }, { r: 60, k: 1.6 }, { r: 74, k: 3.1 }, { r: 54, k: 4.4 }];
  await over(layer, secs, (t) => {
    c.g.clear();
    const s = t * secs;
    const spin = 3 * s + 9 * s * s;
    const fade = Math.min(ramp(t, 0, 0.25), 1 - ramp(t, 0.75, 1));
    arcs.forEach((a, i) => {
      const form = ramp(t, i * 0.06, 0.4 + i * 0.06);
      const a0 = a.k + spin * (i % 2 ? -0.9 : 1);
      const pts = arcPts(shift(at, 0, 10), a.r * (0.6 + 0.4 * form), a0, 1.7, 18, 0.7);
      swoosh(c.g, pts, 12, p, fade * form);
      glint4(c.g, pts[pts.length - 1], 12 * form, 0.3, p.core, fade * form);
      if (Math.random() < 0.35 * fade) emit(layer, pts[pts.length - 1], { color: [p.core, p.accent], kind: "blade", life: [0.2, 0.34], size: [14, 1.6], alpha: 0.9, speed: [90, 200], angle: [a0 + 1.7 + UP - 0.4, a0 + 1.7 + UP + 0.4], drag: 2, rotation: a0 + 1.7 + UP });
    });
    windLines(c.g, shift(at, 0, 10), 0.4 + spin, 130, p, fade * 0.7, s, 3);
  });
  c.done();
};

/** A cut streak flying `from` -> `to`: a small blade head, a thin multi-line wake; resolves on contact. */
const cutStreak = async (layer: Layer, p: Palette, from: Pt, to: Pt, secs: number, k: number): Promise<void> => {
  const body = canvas(layer, false);
  const light = canvas(layer);
  const dir = angleOf(from, to);
  const route = bez(from, mix(shift(from, 0, 30 * k), shift(to, 0, 30 * k), 0.5), to, 24);
  const trail: Pt[] = [];
  await over(layer, secs, (t) => {
    body.g.clear();
    light.g.clear();
    const i = Math.min(route.length - 1, Math.round(ease.in(t) * (route.length - 1)));
    const pt = route[i];
    trail.push(pt);
    if (trail.length > 12) trail.shift();
    swoosh(light.g, trail, 14 * k, p, 1);
    const d = i > 0 ? angleOf(route[i - 1], pt) : dir;
    halo(light.g, pt, d, 30 * k, 8 * k, p, 1);
    bladeForm(body.g, pt, d, 38 * k, 10 * k, steel(p), p.core, 1);
  });
  body.done();
  light.done();
};

/** A blade of light's whole life up to contact: it forms facet by facet at `hover` (blade down), a gold shaft stands to the target, it falls. */
const bladeFall = async (layer: Layer, p: Palette, o: { hover: Pt; target: Pt; delay: number; formSecs: number; releaseAt: number; flySecs: number; len: number; wid: number; seed: number }): Promise<void> => {
  const g = goldOf(p);
  const tones = gold(p);
  if (o.delay > 0) await wait(layer, o.delay);
  const body = canvas(layer, false);
  const light = canvas(layer);
  const dir = angleOf(o.hover, o.target);
  const shaft = (a: Pt, b: Pt, k: number, time: number): void => {
    for (let i = -2; i <= 2; i++) {
      const x = i * o.wid * 0.35;
      const f = 0.4 + 0.6 * Math.sin(time * 9 + i * 1.9) ** 2;
      line(light.g, { x: a.x + x, y: a.y }, { x: b.x + x * 0.6, y: b.y }, i === 0 ? 1.1 : 0.8, i === 0 ? g.core : g.main, (i === 0 ? 0.9 : 0.5) * k * f);
    }
  };
  await over(layer, o.formSecs, (t) => {
    body.g.clear();
    light.g.clear();
    const at = shift(o.hover, 0, Math.sin(t * 5) * 3);
    halo(light.g, at, dir, o.len * (0.4 + 0.6 * t), o.wid, g, 0.4 + 0.6 * t);
    bladeForm(body.g, at, dir, o.len, o.wid, tones, p.core, t);
    shaft(at, o.target, 0.35 * t, t);
    if (Math.random() < 0.5) pullIn(layer, at, g, o.len * 0.9, 1);
  });
  const hold = Math.max(0.05, o.releaseAt - o.delay - o.formSecs);
  await over(layer, hold, (t) => {
    body.g.clear();
    light.g.clear();
    const at = shift(o.hover, Math.sin(t * 90) * 2 * t, Math.sin(t * 5 + 5) * 3);
    halo(light.g, at, dir, o.len, o.wid, g, 1 + 0.8 * t);
    bladeForm(body.g, at, dir, o.len, o.wid, tones, p.core, 1, 1, (t * 1.6) % 1);
    shaft(at, o.target, 0.5 + 0.5 * t, t + 1);
    const pulse = Math.max(0, Math.sin(t * 14)) ** 4;
    glint4(light.g, polar(at, dir, o.len * 0.5), (10 + o.len * 0.2) * pulse, 0.1, p.core, pulse);
  });
  const trail: Pt[] = [];
  glints(layer, o.hover, g, 3, o.len * 0.2, 0.1, o.len * 0.5);
  await over(layer, o.flySecs, (k) => {
    body.g.clear();
    light.g.clear();
    const t = k * k;
    const pt = mix(o.hover, o.target, t);
    trail.push(pt);
    if (trail.length > 14) trail.shift();
    swoosh(light.g, trail, o.wid * 0.5, g, 1);
    halo(light.g, pt, dir, o.len, o.wid, g, 1.2);
    bladeForm(body.g, pt, dir, o.len, o.wid, tones, p.core, 1);
  });
  body.done();
  light.done();
};

/** The payoff of the Verdict: a small core flash, a tall cross glint, thin gold ground cracks, gold chips, a column of threads, rising dust. */
const verdictPayoff = (layer: Layer, at: Pt, p: Palette, k: number): void => {
  const g = goldOf(p);
  flash(layer, at, [p.core], 40 * k, 140 * k, 0.16, 1);
  const c = canvas(layer);
  const rnd = seeded(at.x + at.y * 2);
  const cracksOut = Array.from({ length: 6 }, (_, i) => ({ d: (i / 6) * TAU + rnd() * 0.5, len: (60 + rnd() * 60) * k, seed: i + 1 }));
  void over(layer, 0.9, (t) => {
    c.g.clear();
    const s = Math.sin(Math.min(1, t * 2.2) * Math.PI);
    const f = 1 - ramp(t, 0.5, 1);
    glint4(c.g, at, 120 * k * s, UP, p.core, f);
    glint4(c.g, at, 70 * k * s, 0, g.main, f);
    for (const m of cracksOut) {
      const pr = ease.out(ramp(t, 0, 0.45));
      const pts = [at, ...[0.35, 0.7, 1].map((u) => polar(at, m.d + (hash(m.seed, u) - 0.5) * 0.5, m.len * u * pr, 0.4))];
      strokePath(c.g, pts, 1, g.main, 0.9 * f);
      strokePath(c.g, pts, 0.7, g.core, 0.9 * f);
    }
    for (let i = -3; i <= 3; i++) {
      const h = 200 * k * ease.out(ramp(t, 0, 0.3)) * (1 - 0.12 * Math.abs(i));
      line(c.g, shift(at, i * 9 * k, -10), shift(at, i * 9 * k, -10 + h), i === 0 ? 1.2 : 0.8, i === 0 ? g.core : g.main, (i === 0 ? 0.95 : 0.5) * f);
    }
  }).then(() => c.done());
  glints(layer, at, p, Math.round(7 + 3 * k), 50 * k, 0.45, 40 * k);
  sparks(layer, at, Math.round(12 * k), [p.core, g.main, p.accent], [200, 520], { angle: [UP - 1.2, UP + 1.2], size: [24, 2.5], life: [0.2, 0.45] });
  chips(layer, at, UP, 1.3, Math.round(9 * k), gold(p), p.core, k, 0.9);
  dustField(layer, at, g, Math.round(26 * k), 44 * k, 1.5, 30);
};

// Preserved cinematic effects below remain selectable; valbrand-v1 is installed as the default at the end.
// ---- basic: wind gathers on the cut's trace, a held beat, one crescent, sparks (~1.0 s per hit) ----
registerSkillVfx(basicKey("valbrand"), async (ctx) => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    const dir = angleOf(h.from, h.to);
    const cut = arcPts(h.to, 54, dir + UP + 0.7, -1.9, 22);
    // anticipation: steel filings and a faint trace of the coming cut, then a held beat
    const c = canvas(ctx.layer);
    await over(ctx.layer, 0.4, (t) => {
      c.g.clear();
      windLines(c.g, polar(h.from, dir, 30), dir, 90, p, ramp(t, 0, 0.8), t * 0.4, 1 + i);
      swoosh(c.g, cut.slice(0, Math.max(2, Math.round(cut.length * ease.out(t)))), 9, p, 0.2 + 0.3 * t);
      pullIn(ctx.layer, polar(h.from, dir, 30), p, 50, 1);
    });
    await over(ctx.layer, 0.1, (t) => {
      c.g.clear();
      swoosh(c.g, cut, 9, p, 0.5 + 0.4 * t);
      glint4(c.g, cut[0], 14 * Math.sin(t * Math.PI), 0.2, p.core, 1);
    });
    c.done();
    await cutTrace(ctx.layer, cut, p, 0.18, 12);
    cutPayoff(ctx.layer, h.to, h.from, p, 0.7);
    ctx.onBeat?.(i);
    await wait(ctx.layer, 0.3);
  }
});

// ---- P: Steadfast. Gold plates lock into a kite shield over his card, then it dims into motes (~0.8 s, a buff: no beat) ----
registerSkillVfx(skillKey("valbrand", "p"), async (ctx) => {
  const p = ctx.palette;
  const g = goldOf(p);
  const at = shift(ctx.from, 0, 4);
  const body = canvas(ctx.layer, false);
  const light = canvas(ctx.layer);
  const T = 1.0;
  void over(ctx.layer, T, (t) => {
    body.g.clear();
    light.g.clear();
    const s = t * T;
    shieldForm(body.g, light.g, at, 60, p, ramp(s, 0, 0.45), 1 - ramp(s, 0.75, 1), s, s > 0.45 ? ((s - 0.45) * 2.2) % 1 : undefined);
    if (s < 0.45) pullIn(ctx.layer, at, g, 80, 1);
  }).then(() => {
    body.done();
    light.done();
  });
  glints(ctx.layer, at, g, 5, 50, 0.6, 30);
  await wait(ctx.layer, 0.5);
  dustField(ctx.layer, shift(at, 0, -10), g, 14, 36, 1.1, 46);
  await wait(ctx.layer, 0.3);
});

// ---- Q: Silencing Strike. Wind gathers, a seal is drawn over the foe, the crescent and the cut land, the seal slams and shatters (~1.8 s) ----
registerSkillVfx(skillKey("valbrand", "q"), async (ctx) => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    const dir = angleOf(h.from, h.to);
    const first = i === 0;
    const GATHER = first ? 0.6 : 0.2;
    const DRAW = first ? 0.4 : 0.15;
    const body = canvas(ctx.layer, false);
    const light = canvas(ctx.layer);
    const sealAt = shift(h.to, 0, 14);
    const hand = polar(h.from, dir, 36);
    // anticipation: sword-wind streams round the blade, filings are pulled in
    await over(ctx.layer, GATHER, (t) => {
      light.g.clear();
      windLines(light.g, hand, dir + 0.3, 120, p, ramp(t, 0, 0.8), t * GATHER, 5);
      windLines(light.g, hand, dir - 0.4, 90, p, ramp(t, 0.1, 0.9), t * GATHER + 1, 6);
      pullIn(ctx.layer, hand, p, 60, 1);
    });
    // tension: the seal is drawn over the foe line by line while the wind keeps streaming
    await over(ctx.layer, DRAW, (t) => {
      body.g.clear();
      light.g.clear();
      windLines(light.g, hand, dir + 0.3, 120, p, 1, GATHER + t * DRAW, 5);
      sealForm(body.g, light.g, sealAt, 0.3 + t * 0.4, 46 * (1.25 - 0.25 * t), p, t, 1, t * 3);
      halo(light.g, sealAt, 0.3, 50, 26, p, 0.5 * t);
    });
    // release: the big diagonal crescent and the thin straight cut, both ending on the foe
    void cutTrace(ctx.layer, arcPts(polar(h.to, dir + Math.PI, 14), 52, dir + UP + 1.0, -2.0, 22), p, 0.25, 16);
    await cutTrace(ctx.layer, [polar(h.to, dir + 0.7 + Math.PI, 60), polar(h.to, dir + 0.7, 60)], p, 0.22, 9);
    // the seal slams shut: it snaps down, locks with a flash at each corner, then shatters
    await over(ctx.layer, 0.14, (t) => {
      body.g.clear();
      light.g.clear();
      sealForm(body.g, light.g, sealAt, 0.7 - 0.3 * t, 46 * (1 - 0.15 * t), p, 1, 1, 0, t);
    });
    cutPayoff(ctx.layer, h.to, h.from, p, 1);
    ctx.onBeat?.(i);
    void (async (): Promise<void> => {
      await over(ctx.layer, 0.25, (t) => {
        body.g.clear();
        light.g.clear();
        sealForm(body.g, light.g, sealAt, 0.4, 46 * (0.85 + 0.2 * t), p, 1, 1 - t, t * 4, 1 - t);
      });
      body.done();
      light.done();
      chips(ctx.layer, sealAt, UP, 3.2, 10, steel(p), p.core, 0.9, 0.7);
      glints(ctx.layer, sealAt, p, 5, 40, 0.3, 30);
    })();
    await wait(ctx.layer, first ? 0.45 : 0.1);
  }
});

// ---- E: Iron Whirl. Crescents of steel sweep round him faster and faster, then a cut streak to each foe, the last hop heals (~2.0 s) ----
registerSkillVfx(skillKey("valbrand", "e"), async (ctx) => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  void whirl(ctx.layer, ctx.from, p, 1.2);
  const c = canvas(ctx.layer);
  void over(ctx.layer, 0.9, (t) => {
    c.g.clear();
    pullIn(ctx.layer, shift(ctx.from, 0, 10), p, 110 * (1.2 - t * 0.5), 1);
    glint4(c.g, shift(ctx.from, 0, 10), 40 * ramp(t, 0.4, 1), 0.2, p.core, ramp(t, 0.4, 1));
  }).then(() => c.done());
  await wait(ctx.layer, 0.95);
  flash(ctx.layer, ctx.from, [p.core], 40, 140, 0.18, 0.8);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    if (h.kind === "heal") {
      await healFx(ctx.layer, h.to, p, 0.9);
      ctx.onBeat?.(i);
      continue;
    }
    if (h.kind === "shield") {
      await shieldFx(ctx.layer, h.to, p);
      ctx.onBeat?.(i);
      continue;
    }
    const k = i === 0 ? 1 : 0.6;
    await cutStreak(ctx.layer, p, h.from, h.to, i === 0 ? 0.24 : 0.16, k);
    cutPayoff(ctx.layer, h.to, h.from, p, k);
    ctx.onBeat?.(i);
  }
  await wait(ctx.layer, 0.3);
});

// ---- R: Vanguard's Verdict. Gold light gathers, a blade of light forms over every foe, a held beat, then the blades fall (~3.0 s) ----
registerSkillVfx(skillKey("valbrand", "r"), async (ctx) => {
  const p = ctx.palette;
  const g = goldOf(p);
  const list = hopsOf(ctx);
  const FORM = 1.1;
  const RELEASE = 2.0;
  const GAP = 0.22;
  const home = shift(ctx.from, 0, 36);
  // the caster: gold motes are pulled up and in, a thin shaft stands over him
  const c = canvas(ctx.layer);
  void over(ctx.layer, RELEASE - 0.1, (t) => {
    c.g.clear();
    const k = ramp(t, 0, 0.5);
    for (let i = -2; i <= 2; i++) line(c.g, shift(home, i * 10, 0), shift(home, i * 10, 220 * k * (1 - 0.18 * Math.abs(i))), i === 0 ? 1.1 : 0.8, i === 0 ? g.core : g.main, (i === 0 ? 0.9 : 0.5) * k * (0.5 + 0.5 * Math.sin(t * 30 + i) ** 2));
    glint4(c.g, shift(home, 0, 220 * k), 30 * k, 0.1, g.core, k);
    pullIn(ctx.layer, home, g, 130 * (1.2 - t * 0.5), 2);
  }).then(() => c.done());
  glints(ctx.layer, home, g, 10, 70, RELEASE - 0.3, 30);
  void (async (): Promise<void> => {
    await wait(ctx.layer, RELEASE);
    flash(ctx.layer, home, [p.core], 60, 200, 0.22, 1);
    glints(ctx.layer, home, g, 6, 50, 0.3, 46);
  })();
  await Promise.all(
    list.map(async (h, i) => {
      const hover = { x: h.to.x + 20 + (hash(i, 2) - 0.5) * 40, y: Math.min(h.to.y + 300 + (hash(i, 3) - 0.5) * 50, 500) };
      const size = 0.85 + 0.3 * hash(i, 5);
      await bladeFall(ctx.layer, p, { hover, target: h.to, delay: 0.15 + i * 0.1, formSecs: FORM, releaseAt: RELEASE + i * GAP, flySecs: 0.3, len: 190 * size, wid: 40 * size, seed: 90 + i });
      verdictPayoff(ctx.layer, h.to, p, ctx.power * 0.85);
      ctx.onBeat?.(i);
    }),
  );
  await wait(ctx.layer, 0.3);
});

const cinematic = [basicKey("valbrand"), ...["p", "q", "e", "r"].map((slot) => skillKey("valbrand", slot))]
  .map((key) => ({ key, effect: effectOf(key) }));
defineVariant("valbrand-cinematic", "valbrand", "Bản cũ: thép điện ảnh", () => {
  cinematic.forEach(({ key, effect }) => registerSkillVfx(key, effect));
});
VARIANTS.get("valbrand-v1")?.install();
