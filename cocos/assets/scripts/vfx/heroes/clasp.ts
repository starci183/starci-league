// VFX of Clasp, the Brass Golem (docs/heroes/clasp.md, palette: turquoise core + tin bronze): "Cinematic Machine", the style the
// owner approved on 2026-11-30 for every hero (docs/VFX.md, "Phong cách chốt"), translated into an ancient bronze and stone
// engine. Every skill plays four readable phases: bronze plates form facet by facet and iron filings are pulled in
// (anticipation), a held beat of tension (plates quiver, current crawls between the poles, light runs along the edges), a clean
// release (the clamp flies on a thin current, or the stolen card is dragged home), a big payoff (forking current, bronze chips,
// star glints) and slow-settling sparks. Flat 3-tone cel plates with a ridge line, an inner glint and a 1 px bright rim.
// No circles: the magnetic field is drawn as arcs of filings, the electricity as thin forking current, light as 4-point stars.
// He has no chain, hook or fist: only the magnet clamp, the plates and the cards.
// Icons: basic = the short zap of the clamp; P = bronze plates clicking onto the body around the turquoise core; Q = the clamp
// flying out and a card dragged back; E = the overloaded clamp snapping shut with a lightning star; R = the stored charge
// bursting over the whole row.
//
// Timings (seconds, speed 1): basic ~1.0 per hit, P ~0.8, Q ~1.8 (the card pull follows the hit), clasp_steal ~1.8,
// E ~2.0 (the torn card flies in after the snap), R ~3.0 with three foes (0.32 per extra hit). onBeat fires on each contact.
//
// basic_clasp : clamp forms at his hand (0.36), field lines tighten (0.16), flies on a thin current (0.2), zap payoff, 1 beat per hop.
// clasp_p     : Spare Parts. Three bronze plates click onto him; turquoise core flares; sparks rise. A buff: no impact, no flash.
// clasp_q     : Magnet Grab. Clamp forms, holds, flies (damage beat on contact), then a card of the foe hand is dragged home.
// clasp_e     : Overload Clamp (Quick). Heavy charge, snap shut on the foe with a lightning star, then the answered card is torn off.
// clasp_r     : Static Burst. Field lines pour in, plates rise and crackle, the charge discharges as current onto each foe, one
//               beat per hop in engine order; two cards of the foe hand crackle apart.
// clasp_steal : the steal itself (clamp to the foe hand, card dragged back), its own key for the preview.
import type { Graphics } from "cc";
import { angleOf, bent, clamp, dist, ease, emit, flash, lerp, mainOf, mix, oppositeOf, over, polar, shift, sparks, TAU, tint, UP, wait } from "../helpers";
import { canvas, col, softBeam } from "../kit";
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import { seeded, taper } from "../shape";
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

// ---- clasp materials ----

/** Tin bronze plate tones: dark, body, lit. */
const bronze = (p: Palette): Tones => [tint(p.accent, p.deep, 0.7), tint(p.accent, p.deep, 0.2), tint(p.accent, p.core, 0.6)];
/** Turquoise core / card tones: dark, body, lit. */
const teal = (p: Palette): Tones => [p.deep, p.main, tint(p.main, p.core, 0.55)];

/** A field line of iron filings a -> b bulging by `bend`: a faint 1 px curve, flickering dashes along it, a bead running on it. */
const filings = (g: Graphics, a: Pt, b: Pt, bend: number, p: Palette, k: number, time: number, seed: number): void => {
  if (k <= 0.01) return;
  const d = dist(a, b) || 1;
  const nx = -(b.y - a.y) / d;
  const ny = (b.x - a.x) / d;
  const at = (u: number): Pt => ({ x: lerp(a.x, b.x, u) + nx * Math.sin(u * Math.PI) * bend, y: lerp(a.y, b.y, u) + ny * Math.sin(u * Math.PI) * bend });
  const n = Math.max(6, Math.round(d / 9));
  const pts = Array.from({ length: n + 1 }, (_, i) => at(i / n));
  strokePath(g, pts, 0.8, p.main, 0.28 * k);
  for (let i = 0; i < n; i++) {
    const fl = 0.3 + 0.7 * Math.sin(time * 9 + i * 1.7 + seed) ** 2;
    line(g, pts[i], mix(pts[i], pts[i + 1], 0.55), 1, i % 3 === 0 ? p.core : p.accent, fl * k * 0.85);
  }
  diamond(g, at((time * 0.8 + seed * 0.37) % 1), 1.6, p.core, k);
};

/**
 * The magnet clamp: a horseshoe of bronze plates opening toward `dir` on a banded stem, a turquoise pole at each tip. Plates
 * appear one by one with `form` 0..1; `gap` is half the opening (radians). Returns the two poles.
 */
const clampForm = (body: Graphics, light: Graphics, at: Pt, dir: number, r: number, p: Palette, form: number, a: number, time: number, gap = 0.7, sweep?: number): [Pt, Pt] => {
  const tones = bronze(p);
  const stemC = polar(at, dir + Math.PI, r * 1.35);
  solid(body, rect(stemC, dir, r * 1.4, r * 0.42), tones, p.core, a * ramp(form, 0, 0.4), { form: ramp(form, 0, 0.5), seed: 3 });
  for (const u of [-0.22, 0.2]) {
    const q = polar(stemC, dir, u * r * 1.4);
    line(body, polar(q, dir + UP, r * 0.22), polar(q, dir - UP, r * 0.22), 1, p.core, 0.6 * ramp(form, 0.5, 0.8) * a);
  }
  const N = 7;
  const a0 = dir + gap;
  const span = TAU - 2 * gap;
  for (let i = 0; i < N; i++) {
    const s0 = a0 + (span * i) / N;
    const s1 = a0 + (span * (i + 1)) / N;
    const seg = [polar(at, s0, r), polar(at, s1, r), polar(at, s1, r * 0.6), polar(at, s0, r * 0.6)];
    solid(body, seg, tones, p.core, a * ramp(form, (i / N) * 0.6, (i / N) * 0.6 + 0.3), { form: ramp(form, (i / N) * 0.5, 0.5 + (i / N) * 0.5), seed: i + 10, light: -2.3 - dir * 0.3 });
  }
  const poles: [Pt, Pt] = [polar(at, dir + gap, r * 0.8), polar(at, dir - gap, r * 0.8)];
  poles.forEach((pt, i) => {
    solid(body, poly(pt, r * 0.3, dir + i, 4, 20 + i, 0.2), teal(p), p.core, a * ramp(form, 0.6, 0.9), { form: ramp(form, 0.6, 1), seed: 20 + i });
    const pulse = Math.max(0, Math.sin(time * 6 + i * 2.1)) ** 6;
    glint4(light, pt, (5 + r * 0.45) * pulse * ramp(form, 0.7, 1), dir + 0.2, p.core, pulse);
    softBeam(light, pt, polar(pt, dir, r * 0.6), p, r * 0.35, 0.6 * ramp(form, 0.6, 1));
  });
  if (sweep !== undefined && sweep > 0 && sweep < 1) {
    const s = a0 + span * sweep;
    for (let k = 0; k < 5; k++) line(light, polar(at, s - k * 0.05, r * 1.02), polar(at, s - (k + 1) * 0.05, r * 1.02), 1.4 - k * 0.2, p.core, 1 - k / 5);
  }
  return poles;
};

/** Field lines of the magnet: arcs of filings leaping from pole to pole ahead of the clamp, one tight arc behind. */
const fieldAhead = (g: Graphics, poles: [Pt, Pt], dir: number, r: number, p: Palette, k: number, time: number, seed: number): void => {
  const nx = -(poles[1].y - poles[0].y);
  const ny = poles[1].x - poles[0].x;
  const sgn = nx * Math.cos(dir) + ny * Math.sin(dir) >= 0 ? 1 : -1;
  [0.7, 1.4, 2.1].forEach((m, i) => filings(g, poles[0], poles[1], sgn * r * m, p, k * (1 - i * 0.22), time + i * 0.3, seed + i));
  filings(g, poles[0], poles[1], -sgn * r * 0.5, p, k * 0.6, time, seed + 7);
};

interface ClampFlight {
  hover: Pt;
  target: Pt;
  r: number;
  formSecs: number;
  holdSecs: number;
  flySecs: number;
  seed: number;
}

/** A stolen card: a flat teal faceted card with a lit diamond emblem. */
const cardForm = (g: Graphics, at: Pt, rot: number, size: number, p: Palette, form: number, a: number, seed: number): void => {
  solid(g, rect(at, rot, size, size * 0.7), teal(p), p.core, a, { form, seed, rim: p.accent });
  diamond(g, at, size * 0.09, p.core, 0.8 * ramp(form, 0.7, 1) * a);
};

/**
 * The clamp's life up to contact: it forms plate by plate at `hover` with filings pulled in (anticipation), holds while field
 * lines tighten and current crawls between the poles (tension), then flies on a thin current and snaps nearly shut. Resolves on
 * contact with the clamp parked just in front of the target; returns where.
 */
const clampFlight = async (layer: Layer, p: Palette, o: ClampFlight): Promise<{ end: Pt; dir: number }> => {
  const body = canvas(layer, false);
  const light = canvas(layer);
  const dir = angleOf(o.hover, o.target);
  const end = polar(o.target, dir + Math.PI, o.r * 0.55);
  const frame = (at: Pt, d: number, form: number, gap: number, time: number, k: number, sweep?: number): [Pt, Pt] => {
    body.g.clear();
    light.g.clear();
    const poles = clampForm(body.g, light.g, at, d, o.r, p, form, 1, time, gap, sweep);
    halo(light.g, at, d, o.r * (0.5 + 0.5 * form), o.r * 0.5, p, (0.4 + 0.6 * form) * k);
    fieldAhead(light.g, poles, d, o.r, p, form * k, time, o.seed);
    return poles;
  };
  await over(layer, o.formSecs, (t) => {
    const at = shift(o.hover, 0, Math.sin(t * 5) * 2);
    frame(at, dir + (1 - t) * 0.8, t, 1.1 - 0.4 * t, t * o.formSecs, 0.6 * t);
    if (Math.random() < 0.6) {
      const a = Math.random() * TAU;
      emit(layer, polar(at, a, o.r * 2.4), { color: [p.accent, p.core], kind: "blade", life: [0.2, 0.28], size: [8, 1.5], alpha: 1, speed: [o.r * 8, o.r * 9], angle: [a + Math.PI, a + Math.PI], rotation: a });
    }
  });
  await over(layer, o.holdSecs, (t) => {
    const at = shift(o.hover, Math.sin(t * 90) * 1.6 * t, Math.sin(t * 5 + 5) * 2);
    const poles = frame(at, dir, 1, 0.7 + Math.sin(t * 40) * 0.04, o.formSecs + t * o.holdSecs, 1 + t, (t * 1.6) % 1);
    zig(light.g, poles[0], poles[1], p, 0.4 + 0.6 * t, Math.floor(t * o.holdSecs * 26), o.seed, o.r * 0.5);
  });
  const trail: Pt[] = [];
  glints(layer, o.hover, p, 3, o.r * 0.8, 0.1, o.r * 1.6);
  await over(layer, o.flySecs, (k) => {
    const t = ease.in(k);
    const pt = mix(o.hover, end, t);
    trail.push(pt);
    if (trail.length > 12) trail.shift();
    const poles = frame(pt, dir, 1, 0.7 - 0.38 * t, o.formSecs + o.holdSecs, 1.2);
    if (trail.length > 1) taper(light.g, trail, 0, 3, col(p.main, 0.3));
    strokePath(light.g, trail, 0.9, p.core, 0.9);
    zig(light.g, o.hover, pt, p, 0.7, Math.floor(k * 30), o.seed + 5, 10);
    zig(light.g, poles[0], poles[1], p, 0.6, Math.floor(k * 40), o.seed + 6, o.r * 0.4, false);
    if (Math.random() < 0.6) emit(layer, polar(pt, Math.random() * TAU, o.r * 0.6), { color: [p.accent, p.core], kind: "blade", life: [0.25, 0.4], size: [8, 1.5], alpha: 0.9, speed: [10, 60], drag: 2, rotation: Math.random() * 3 });
  });
  body.done();
  light.done();
  return { end, dir };
};

/** The clamp snapping shut on its target (0.16 s): the poles meet and a star of light cracks. */
const snapShut = async (layer: Layer, p: Palette, at: Pt, dir: number, r: number): Promise<void> => {
  const body = canvas(layer, false);
  const light = canvas(layer);
  await over(layer, 0.16, (t) => {
    body.g.clear();
    light.g.clear();
    const poles = clampForm(body.g, light.g, at, dir, r, p, 1, 1, t * 3, 0.38 - 0.3 * ease.in(t));
    halo(light.g, at, dir, r, r * 0.5, p, 1.3);
    zig(light.g, poles[0], poles[1], p, 1, Math.floor(t * 40), 9, r * 0.3, false);
    glint4(light.g, mix(poles[0], poles[1], 0.5), r * 2.2 * ramp(t, 0.5, 1), dir + 0.6, p.core, ramp(t, 0.5, 1));
  });
  body.done();
  light.done();
};

/** The big payoff at a contact: a small core flash, forking current, a star glint, bronze chips, sparks, flickering dust. */
const zapPayoff = (layer: Layer, at: Pt, from: Pt, p: Palette, k: number): void => {
  const back = angleOf(at, from);
  flash(layer, at, [p.core], 26 * k, 90 * k, 0.12, 1);
  const c = canvas(layer);
  const arms = Array.from({ length: 5 }, (_, i) => ({ d: back + (i - 2) * 0.9 + (hash(i, at.x) - 0.5) * 0.5, len: (46 + 40 * hash(i, 3)) * k, seed: i + 1 }));
  void over(layer, 0.42, (t) => {
    c.g.clear();
    const f = 1 - ramp(t, 0.35, 1);
    const tick = Math.floor(t * 30);
    for (const m of arms) zig(c.g, at, polar(at, m.d, m.len * ease.out(ramp(t, 0, 0.3))), p, f, tick, m.seed, 10 * k);
    glint4(c.g, at, 56 * k * Math.sin(Math.min(1, t * 2.4) * Math.PI), 0.3, p.core, f);
    glint4(c.g, at, 34 * k * Math.sin(Math.min(1, t * 2.4) * Math.PI), 0.3 + UP, p.accent, f);
  }).then(() => c.done());
  glints(layer, at, p, Math.round(4 + 3 * k), 34 * k, 0.4, 30 * k);
  chips(layer, at, back, 1.4, Math.round(7 * k), bronze(p), p.core, k);
  sparks(layer, at, Math.round(8 * k), [p.core, p.accent, p.main], [160, 400], { angle: [back - 1.2, back + 1.2], size: [20, 3], life: [0.2, 0.4] });
  dustField(layer, at, p, Math.round(18 * k), 36 * k, 1.2);
};

/** A card dragged home: it lifts shaking in a swarm of filings, then follows the field lines to the clamp and clicks into place. */
const pullCard = async (layer: Layer, p: Palette, src: Pt, dst: Pt, secs = 0.55, size = 32): Promise<void> => {
  const body = canvas(layer, false);
  const light = canvas(layer);
  const hold = shift(dst, 0, 34);
  const route = bent(src, dst, 46);
  const lift = secs * 0.3;
  const frame = (pt: Pt, rot: number, form: number, scale: number, time: number, k: number, tick: number): void => {
    body.g.clear();
    light.g.clear();
    halo(light.g, pt, rot, size * 0.6, size * 0.4, p, 0.5 * k);
    cardForm(body.g, pt, rot, size * scale, p, form, 1, 5);
    filings(light.g, hold, pt, 30, p, k, time, 11);
    filings(light.g, hold, pt, -30, p, k * 0.7, time, 12);
    zig(light.g, hold, pt, p, 0.8 * k, tick, 13, 12);
  };
  await over(layer, lift, (t) => {
    frame(shift(src, Math.sin(t * 70) * 2, t * 10), 0.1, t, 1, t * lift, 0.5 + 0.5 * t, Math.floor(t * 20));
    if (Math.random() < 0.5) glints(layer, src, p, 1, size * 0.6, 0.05, 18);
  });
  await over(layer, secs - lift, (t) => {
    const u = ease.inOut(t);
    frame(route(u), 0.1 + u * 5, 1, 1 - 0.35 * u, lift + t * (secs - lift), 1, Math.floor(t * 24));
  });
  body.done();
  light.done();
  flash(layer, dst, [p.core], 18, 64, 0.12, 0.9);
  chips(layer, dst, UP, 1.6, 6, bronze(p), p.core, 0.6, 0.5);
  glints(layer, dst, p, 3, 16, 0.2, 28);
  dustField(layer, dst, p, 8, 20, 0.9);
};

/** Where the foe's hand sits: above the foe row, over the lane of the main target. */
const handOf = (ctx: VfxCtx): Pt => {
  const t = mainOf(ctx);
  const row = ctx.rows.foe[2] ?? t;
  return { x: t.x, y: Math.max(row.y, t.y) + 250 };
};

/** The target a skill reaches: the first foe point, else the foe opposite the caster. */
const foeOf = (ctx: VfxCtx): Pt => (ctx.to[0] && dist(ctx.from, ctx.to[0]) > 20 ? ctx.to[0] : oppositeOf(ctx));

/** The damage hits in engine order (hops when present, else one per target). */
const hitsOf = (ctx: VfxCtx): { from: Pt; to: Pt }[] => {
  const dmg = ctx.hops?.filter((h: Hop) => h.kind === "damage") ?? [];
  return dmg.length ? dmg : ctx.to.map((to) => ({ from: ctx.from, to }));
};

/** Where the clamp forms: beside the caster, a little toward the target. */
const hoverOf = (from: Pt, to: Pt): Pt => polar(shift(from, 0, 30), angleOf(from, to), 46);

// ---- basic: the clamp forms, field lines tighten, a clean zap (~1.0 s per hit) ----
registerSkillVfx(basicKey("clasp"), async (ctx) => {
  const p = ctx.palette;
  const hits = hitsOf(ctx);
  const list = hits.length ? hits : [{ from: ctx.from, to: foeOf(ctx) }];
  for (let i = 0; i < list.length; i++) {
    const h = list[i];
    const hover = hoverOf(h.from, h.to);
    await clampFlight(ctx.layer, p, { hover, target: h.to, r: 15, formSecs: 0.36, holdSecs: 0.16, flySecs: 0.2, seed: 3 + i });
    zapPayoff(ctx.layer, h.to, hover, p, 0.7);
    ctx.onBeat?.(i);
    await wait(ctx.layer, 0.28);
  }
});

// ---- P: Spare Parts. Three bronze plates form, fly in and click onto him; the turquoise core flares; sparks rise (~0.8 s) ----
registerSkillVfx(skillKey("clasp", "p"), async (ctx) => {
  const p = ctx.palette;
  const at = ctx.from;
  const tones = bronze(p);
  const body = canvas(ctx.layer, false);
  const light = canvas(ctx.layer);
  const plates = [
    { from: shift(at, -80, 120), to: shift(at, -28, 18), r: 17, rot: 0.3 },
    { from: shift(at, 90, 100), to: shift(at, 30, -6), r: 13, rot: 0.9 },
    { from: shift(at, 6, 160), to: shift(at, 0, 36), r: 20, rot: 0.1 },
  ];
  const clicked = [false, false, false];
  const T = 1;
  void over(ctx.layer, T, (t) => {
    const s = t * T;
    body.g.clear();
    light.g.clear();
    const a = 1 - ramp(s, 0.8, 1);
    plates.forEach((pl, i) => {
      const d = i * 0.09;
      const form = ramp(s, d, d + 0.34);
      const fl = ramp(s, d + 0.42, d + 0.6);
      const pos = mix(pl.from, pl.to, ease.in(fl));
      if (fl > 0 && fl < 1) line(light.g, mix(pl.from, pl.to, ease.in(Math.max(0, fl - 0.25))), pos, 1, p.core, 0.8);
      halo(light.g, pos, pl.rot, pl.r, pl.r * 0.6, p, 0.5 * form * a);
      solid(body.g, poly(pos, pl.r * (0.3 + 0.7 * ease.out(form)), pl.rot + (1 - fl) * 1.2, 6, i + 1, 0.14), tones, p.core, a, { form, seed: i + 1, sweep: s > d + 0.34 ? ((s - d - 0.34) * 1.8) % 1 : undefined });
      if (fl >= 1 && !clicked[i]) {
        clicked[i] = true;
        chips(ctx.layer, pl.to, UP, 1.6, 4, tones, p.core, 0.5, 0.45);
        glints(ctx.layer, pl.to, p, 2, 10, 0.1, 26);
      }
      if (fl >= 1 && a > 0.1) zig(light.g, pl.to, plates[(i + 1) % 3].to, p, 0.7 * a, Math.floor(s * 24) + i, 30 + i, 9, false);
    });
    const core = ramp(s, 0.45, 0.8) * (1 - ramp(s, 0.85, 1));
    const c0 = shift(at, 0, 14);
    glint4(light.g, c0, 54 * core, UP, p.core, core);
    glint4(light.g, c0, 30 * core, 0, p.main, 0.8 * core);
    softBeam(light.g, shift(c0, 0, -40), shift(c0, 0, 56), p, 12, 0.7 * core);
    if (s > 0.55 && Math.random() < 0.5) emit(ctx.layer, polar(c0, Math.random() * TAU, 30), { color: [p.core, p.accent], kind: "blade", life: [0.4, 0.7], size: [9, 1.5], alpha: 0.9, speed: [40, 100], angle: [UP - 0.4, UP + 0.4], drag: 0.8, rotation: UP });
  }).then(() => {
    body.done();
    light.done();
  });
  await wait(ctx.layer, 0.8);
  dustField(ctx.layer, shift(at, 0, 10), p, 14, 30, 1, 40);
});

// ---- Q / steal: clamp forms, holds, flies; the hit; then a card of the foe hand is dragged home (~1.8 s) ----
const steal = async (ctx: VfxCtx, hit: boolean): Promise<void> => {
  const p = ctx.palette;
  const hand = handOf(ctx);
  const target = foeOf(ctx);
  const aimAt = hit ? target : hand;
  const hover = hoverOf(ctx.from, aimAt);
  const f = await clampFlight(ctx.layer, p, { hover, target: aimAt, r: 17, formSecs: 0.5, holdSecs: 0.3, flySecs: 0.25, seed: 21 });
  if (hit) {
    const hits = hitsOf(ctx);
    const list = hits.length ? hits : [{ from: ctx.from, to: target }];
    zapPayoff(ctx.layer, list[0].to, f.end, p, 0.95);
    for (let i = 0; i < list.length; i++) {
      if (i > 0) zapPayoff(ctx.layer, list[i].to, ctx.from, p, 0.8);
      ctx.onBeat?.(i);
    }
  } else {
    flash(ctx.layer, hand, [p.core], 20, 80, 0.14, 0.9);
    glints(ctx.layer, hand, p, 4, 30, 0.2, 30);
  }
  await pullCard(ctx.layer, p, hand, ctx.from, 0.55, 32);
  await wait(ctx.layer, 0.2);
};
registerSkillVfx(skillKey("clasp", "q"), (ctx) => steal(ctx, true));
registerSkillVfx("clasp_steal", (ctx) => steal(ctx, false), "Cướp lá");

// ---- E: Overload Clamp. Heavy charge, snap shut with a lightning star, the answered card is torn off and flies in (~2.0 s) ----
registerSkillVfx(skillKey("clasp", "e"), async (ctx) => {
  const p = ctx.palette;
  const target = foeOf(ctx);
  const hover = hoverOf(ctx.from, target);
  // the overload: a heavier clamp with current running over every plate
  const f = await clampFlight(ctx.layer, p, { hover, target, r: 22, formSecs: 0.7, holdSecs: 0.4, flySecs: 0.24, seed: 41 });
  await snapShut(ctx.layer, p, f.end, f.dir, 22);
  zapPayoff(ctx.layer, target, f.end, p, 1.25);
  const star = canvas(ctx.layer);
  void over(ctx.layer, 0.4, (t) => {
    star.g.clear();
    const fade = 1 - ramp(t, 0.4, 1);
    for (let i = 0; i < 4; i++) zig(star.g, target, polar(target, (i * TAU) / 4 + 0.6 + t * 0.3, 80 * ease.out(ramp(t, 0, 0.3))), p, fade, Math.floor(t * 30) + i, 50 + i, 12);
  }).then(() => star.done());
  const beats = ctx.hops?.length ?? 0;
  for (let i = 0; i < beats; i++) ctx.onBeat?.(i);
  await pullCard(ctx.layer, p, shift(target, 0, 20), ctx.from, 0.55, 34);
  await wait(ctx.layer, 0.2);
});

/** A card of the foe hand crackling apart: it shakes, current runs over it, it breaks into teal and bronze chips. */
const crackCard = async (layer: Layer, p: Palette, at: Pt, flip: boolean, seed: number): Promise<void> => {
  const body = canvas(layer, false);
  const light = canvas(layer);
  await over(layer, 0.24, (t) => {
    body.g.clear();
    light.g.clear();
    const rot = (flip ? 0.2 : -0.2) + t * 1.4;
    const pt = shift(at, Math.sin(t * 90) * 2, 0);
    solid(body.g, rect(pt, rot, 32 * (1 - 0.3 * t), 22), teal(p), p.core, 1 - t * t, { seed });
    for (let i = 0; i < 3; i++) zig(light.g, pt, polar(pt, rot + i * 2.1, 30 * ramp(t, 0, 0.4)), p, 1 - t, Math.floor(t * 30) + i, seed * 3 + i, 8);
  });
  body.done();
  light.done();
  chips(layer, at, UP, 3, 9, teal(p), p.core, 0.8, 0.6);
  chips(layer, at, UP, 3, 4, bronze(p), p.core, 0.7, 0.6);
  glints(layer, at, p, 3, 20, 0.2, 28);
  sparks(layer, at, 8, [p.core, p.accent, p.main], [120, 320], { size: [16, 3], life: [0.2, 0.4] });
};

// ---- R: Static Burst. Field lines pour in, plates rise and crackle, then the charge is discharged on every foe (~3.0 s) ----
registerSkillVfx(skillKey("clasp", "r"), async (ctx) => {
  const p = ctx.palette;
  const k = ctx.power;
  const hits = hitsOf(ctx);
  const at = ctx.from;
  const c0 = shift(at, 0, 30);
  const tones = bronze(p);
  const GATHER = 1.3;
  const HOLD = 0.5;
  const body = canvas(ctx.layer, false);
  const light = canvas(ctx.layer);
  const far = Array.from({ length: 8 }, (_, i) => polar(c0, (i / 8) * TAU + 0.3, 280 + 60 * hash(i, 5), 0.7));
  const plates = Array.from({ length: 6 }, (_, i) => ({ a: UP + (i - 2.5) * 0.42, d: 70 + 22 * hash(i, 1), r: 14 + 8 * hash(i, 2), start: 0.1 + i * 0.14 }));
  const draw = (s: number, fade: number): void => {
    body.g.clear();
    light.g.clear();
    const tension = ramp(s, GATHER, GATHER + HOLD);
    const tick = Math.floor(s * 26);
    far.forEach((f, i) => filings(light.g, f, c0, (i % 2 ? 1 : -1) * 60, p, ramp(s, 0.05 + i * 0.05, 0.5 + i * 0.05) * fade, s, i + 1));
    const pos = plates.map((pl) => {
      const q = polar(c0, pl.a, pl.d * ease.out(ramp(s, pl.start, pl.start + 0.5)), 0.8);
      return shift(q, Math.sin(s * 80 + pl.a) * 2 * tension, 20);
    });
    plates.forEach((pl, i) => {
      const form = ramp(s, pl.start, pl.start + 0.55);
      halo(light.g, pos[i], pl.a, pl.r, pl.r * 0.5, p, 0.5 * form * fade);
      solid(body.g, poly(pos[i], pl.r, pl.a + UP, 6, i + 1, 0.16), tones, p.core, fade, { form, seed: i + 1, sweep: s > GATHER ? ((s - GATHER) * 1.4 + i * 0.17) % 1 : undefined });
      if (tension > 0 && i < plates.length - 1) zig(light.g, pos[i], pos[i + 1], p, 0.9 * tension * fade, tick + i, 60 + i, 10, false);
    });
    const grow = ramp(s, 0.5, GATHER + HOLD) * fade;
    glint4(light.g, c0, 24 + 70 * grow, UP, p.core, 0.5 + 0.5 * grow);
    glint4(light.g, c0, 16 + 44 * grow, 0, p.main, 0.9 * grow);
    softBeam(light.g, shift(c0, 0, -50), shift(c0, 0, 70), p, 14, 0.8 * grow);
  };
  void (async (): Promise<void> => {
    for (let i = 0; i < 12; i++) {
      await wait(ctx.layer, (GATHER * 0.9) / 12);
      glints(ctx.layer, c0, p, 1, 70, 0.05, 28);
    }
  })();
  await over(ctx.layer, GATHER + HOLD, (t) => draw(t * (GATHER + HOLD), 1));
  // discharge: a flash, the plates let go, then current on every foe in engine order
  flash(ctx.layer, c0, [p.core], 50, 220, 0.2, 0.95);
  glints(ctx.layer, c0, p, 8, 60, 0.2, 54);
  void (async (): Promise<void> => {
    await over(ctx.layer, 0.4, (t) => draw(GATHER + HOLD, 1 - t));
    body.done();
    light.done();
  })();
  const hand = handOf(ctx);
  void (async (): Promise<void> => {
    for (let c = 0; c < 2; c++) {
      await crackCard(ctx.layer, p, shift(hand, (c - 0.5) * 70, 0), c === 1, 7 + c);
    }
  })();
  for (let i = 0; i < hits.length; i++) {
    const h = hits[i];
    const c = canvas(ctx.layer);
    await over(ctx.layer, 0.2, (t) => {
      c.g.clear();
      const tick = Math.floor(t * 30);
      const src = shift(h.from, 0, 30);
      zig(c.g, src, h.to, p, 1, tick, 70 + i, 22);
      zig(c.g, src, h.to, p, 0.8, tick + 1, 80 + i, 30);
    });
    c.done();
    zapPayoff(ctx.layer, h.to, h.from, p, k * 0.75);
    ctx.onBeat?.(i);
  }
  await wait(ctx.layer, 0.3);
  dustField(ctx.layer, c0, p, 20, 90, 1.2, 30);
});
