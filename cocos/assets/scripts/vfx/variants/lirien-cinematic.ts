// VFX variant lirien-v1 "Cinematic Crystal" for Lirien. Every skill plays four readable phases: crystals form facet by facet
// (anticipation), a held beat of tension (quiver, edge light running along the facets), a clean release (travel), a big payoff,
// then slow-settling diamond dust (aftermath). Flat cel crystals with 3 facet tones, a thin bright edge, a ridge line and an
// inner glint; no weapon drawn. No expanding circles: ripples are hexagonal ice plates, light is star-shaped glints, edge
// sweeps and flickering diamond dust, ground growth is branching frost.
// Icons: basic = one small shard from the staff; P = prism crystallising over the hit enemy then shattering; Q = three long
// shards with silk trails; E = ring of crystal spires (the ward wall); R = slanted volley of big shards onto the enemy line.
//
// Timings (seconds, speed 1): basic ~1.0, P ~0.8, Q ~1.8, E ~2.0 (promise ~1.6, the ward holds and dissolves behind it),
// reflect ~1.1 (the shared reflect motif keeps its own ring), R ~3.0 (promise ~2.7). onBeat fires on each landing / ward close.
import type { Graphics } from "cc";
import { burst, clamp, ease, emit, fly, flash, lerp, over, polar, shift, sparks, TAU, tint, UP, wait } from "../helpers";
import { canvas, col, shards, softBeam } from "../kit";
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
/** Stable pseudo random 0..1 from numbers (a crystal keeps its shape between frames). */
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

/** A tiny rhombus of dust. */
const diamond = (g: Graphics, c: Pt, r: number, color: number, alpha: number): void => fillPoly(g, [{ x: c.x, y: c.y + r * 1.5 }, { x: c.x + r, y: c.y }, { x: c.x, y: c.y - r * 1.5 }, { x: c.x - r, y: c.y }], color, alpha);

interface CrystalOpts {
  seed?: number;
  /** 0..1: a bright segment runs once along the rim. */
  sweep?: number;
}

/**
 * A flat cel crystal along `dir`, built facet by facet (`form` 0..1): dark body, shaded half, lit half, light facet, sliver
 * facet, ridge line, inner glint, thin bright rim. Opaque layer. The shoulders differ per `seed` so no two crystals match.
 */
const drawCrystal = (g: Graphics, c: Pt, dir: number, len0: number, wid0: number, p: Palette, form: number, a = 1, o: CrystalOpts = {}): void => {
  const seed = o.seed ?? 0;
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
  const shade = tint(p.main, p.deep, 0.45);
  const lit = tint(p.main, p.accent, 0.45);
  fillPoly(g, rim, p.deep, Math.min(1, 0.4 + form * 3) * a);
  fillPoly(g, [rim[0], rim[1], rim[2], rim[3]], shade, ramp(form, 0.2, 0.42) * a);
  fillPoly(g, [rim[0], rim[3], rim[4], rim[5]], p.main, ramp(form, 0.32, 0.55) * a);
  fillPoly(g, [rim[0], rim[1], T(0.0, 0.16)], p.accent, 0.9 * ramp(form, 0.5, 0.7) * a);
  fillPoly(g, [rim[0], rim[5], T(0.05, -0.18)], lit, 0.9 * ramp(form, 0.58, 0.78) * a);
  fillPoly(g, [T(-0.1, 0.1), T(-0.34, 0.22), T(-0.46, 0), T(-0.2, 0.02)], tint(p.accent, p.main, 0.4), 0.7 * ramp(form, 0.66, 0.85) * a);
  line(g, T(0.5, 0), T(-0.5, 0), 0.8, p.core, 0.7 * ramp(form, 0.72, 0.92) * a);
  fillPoly(g, [T(0.26, 0.2), T(0.22, 0.26), T(0.18, 0.2), T(0.22, 0.14)], p.core, ramp(form, 0.8, 1) * a);
  // thin bright rim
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

/** Soft elongated light behind a crystal (a beam along its axis, not a circle). Additive layer. */
const halo = (g: Graphics, c: Pt, dir: number, len: number, wid: number, p: Palette, k: number): void => {
  softBeam(g, polar(c, dir + Math.PI, len * 0.7), polar(c, dir, len * 0.7), p, wid * 1.8, 0.5 * k);
  softBeam(g, polar(c, dir + UP, wid * 1.4), polar(c, dir - UP, wid * 1.4), p, wid * 0.7, 0.25 * k);
};

/** Twinkles at the tip and shoulder of a crystal, each on its own beat. Additive layer. */
const facetGlints = (g: Graphics, c: Pt, dir: number, len: number, wid: number, p: Palette, time: number, seed: number, k = 1): void => {
  const spots: [number, number][] = [[0.5, 0], [0.12, 0.4], [-0.3, -0.22]];
  spots.forEach(([u, v], i) => {
    const pulse = Math.max(0, Math.sin(time * 6 + seed * 3 + i * 2.1)) ** 8;
    const at = { x: c.x + Math.cos(dir) * u * len - Math.sin(dir) * v * wid, y: c.y + Math.sin(dir) * u * len + Math.cos(dir) * v * wid };
    glint4(g, at, (6 + len * 0.22) * pulse * k, dir + 0.2, p.core, 0.95 * pulse);
  });
};

/** A branching frost / quartz stem growing from `b` along `d`; `pr` 0..1 is the growth. Thin lines with diamond tips. */
const frost = (g: Graphics, b: Pt, d: number, len: number, pr: number, p: Palette, seed: number, a: number, depth: number, sq = 1): void => {
  if (pr <= 0 || a <= 0.01) return;
  const at = (q: Pt): Pt => ({ x: q.x, y: b.y + (q.y - b.y) * sq });
  const walk = (o: Pt, dd: number, l: number, g0: number, dp: number, id: number): void => {
    const e = polar(o, dd, l * g0);
    line(g, at(o), at(e), dp === depth ? 1.1 : 0.8, dp === depth ? p.accent : p.core, a * (0.5 + 0.4 * (dp / (depth + 1))));
    if (g0 > 0.9) diamond(g, at(e), 1.6 + dp * 0.6, p.core, a);
    if (dp <= 0) return;
    for (const f of [0.38, 0.68]) {
      const sub = ramp(g0, f, 1);
      if (sub <= 0) continue;
      const bp = polar(o, dd, l * f);
      for (const side of [-1, 1]) {
        const ang = dd + side * (0.7 + 0.5 * hash(seed, id, f, side));
        walk(bp, ang, l * (0.34 + 0.16 * hash(seed, id + 1, f)), sub, dp - 1, id * 3 + (side > 0 ? 1 : 2));
      }
    }
  };
  walk(b, d, len, pr, depth, 1);
};

/** A flat hexagonal ice plate rippling out (r0 < r1) or closing in (r0 > r1): thin edge, inner hexagon, spokes, faint facets. */
const hexBloom = (layer: Layer, at: Pt, p: Palette, r0: number, r1: number, secs: number, alpha = 0.85, sq = 1, rot = 0.3): Promise<void> => {
  const c = canvas(layer);
  return over(layer, secs, (t) => {
    const g = c.g;
    g.clear();
    const r = lerp(r0, r1, ease.out(t));
    const fade = Math.min(ramp(t, 0, 0.12), 1 - ramp(t, 0.55, 1)) * alpha;
    const spin = rot + t * 0.5;
    const vo = Array.from({ length: 6 }, (_, i) => polar(at, spin + (i * TAU) / 6, r, sq));
    const vi = Array.from({ length: 6 }, (_, i) => polar(at, spin + (i * TAU) / 6, r * 0.6, sq));
    for (let i = 0; i < 6; i += 2) fillPoly(g, [at, vo[i], vo[(i + 1) % 6]], p.main, 0.1 * fade);
    for (let i = 0; i < 6; i++) {
      const j = (i + 1) % 6;
      line(g, vo[i], vo[j], 0.9, p.accent, 0.9 * fade);
      line(g, vi[i], vi[j], 0.7, p.core, 0.55 * fade);
      line(g, vi[i], vo[i], 0.7, p.main, 0.5 * fade);
      diamond(g, vo[i], 1.2 + r * 0.02, p.core, fade);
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

/** Tiny diamonds of dust that flicker as they catch the light, hang, and drift down. Background. */
const dustField = (layer: Layer, at: Pt, p: Palette, n: number, spread: number, secs = 1.3, rise = 0): void => {
  const c = canvas(layer);
  const bits = Array.from({ length: n }, () => ({
    x: at.x + (Math.random() - 0.5) * spread * 2,
    y: at.y + (Math.random() - 0.5) * spread,
    vx: (Math.random() - 0.5) * 40,
    vy: 20 + Math.random() * 50 + rise,
    ph: Math.random() * TAU,
    r: 1.2 + Math.random() * 2.2,
    life: 0.6 + Math.random() * 0.4,
    col: (p.dust ?? [p.accent, p.core])[Math.floor(Math.random() * (p.dust ?? [p.accent, p.core]).length)],
  }));
  void over(layer, secs, (t) => {
    c.g.clear();
    const time = t * secs;
    for (const b of bits) {
      const u = time / (secs * b.life);
      if (u >= 1) continue;
      const flick = 0.25 + 0.75 * Math.sin(b.ph + time * 11) ** 2;
      const pt = { x: b.x + b.vx * time * (1 - 0.3 * time), y: b.y + (rise - b.vy * 0.0) * time * 0.5 - b.vy * time * 0.55 };
      diamond(c.g, pt, b.r, b.col, flick * (1 - u * u) * 0.95);
      if (flick > 0.93) glint4(c.g, pt, b.r * 3.4, 0.2, p.core, 0.9 * (1 - u));
    }
  }).then(() => c.done());
};

/** Crystal splinters thrown from a contact that grow, drift and fade, with branching frost reaching out along the ground. */
const splinter = (layer: Layer, at: Pt, from: Pt, p: Palette, k: number): void => {
  const body = canvas(layer, false);
  const light = canvas(layer);
  const rnd = seeded(at.x * 3.1 + at.y + 7);
  const back = Math.atan2(from.y - at.y, from.x - at.x);
  const n = Math.max(5, Math.round(7 * k));
  const bits = Array.from({ length: n }, (_, i) => {
    const dir = i < n * 0.6 ? back + (rnd() - 0.5) * 2.6 : rnd() * TAU;
    return { dir, dist: (36 + rnd() * 80) * k, len: (16 + rnd() * 34) * k, wid: (6 + rnd() * 9) * k, seed: i + 1, spin: (rnd() - 0.5) * 1.2 };
  });
  const stems = Array.from({ length: 5 }, (_, i) => ({ d: (i / 5) * TAU + rnd(), len: (50 + rnd() * 40) * k }));
  void over(layer, 0.8, (t) => {
    body.g.clear();
    light.g.clear();
    const fade = 1 - ramp(t, 0.6, 1);
    for (const b of bits) {
      const pos = polar(at, b.dir, b.dist * ease.out(Math.min(1, t * 1.7)));
      const pt = { x: pos.x, y: pos.y - t * t * 18 };
      const form = ramp(t, 0, 0.3);
      halo(light.g, pt, b.dir + b.spin * t, b.len * 0.8, b.wid, p, form * fade * 0.8);
      drawCrystal(body.g, pt, b.dir + b.spin * t, b.len, b.wid, p, form, fade, { seed: b.seed });
    }
    for (const s of stems) frost(light.g, at, s.d, s.len, ease.out(ramp(t, 0, 0.5)), p, s.d, fade, 2, 0.5);
  }).then(() => {
    body.done();
    light.done();
  });
};

/** The big payoff at a contact: a small core flash, crystal splinters, a hexagonal plate, glints, thrown shards, diamond dust. */
const payoff = (layer: Layer, at: Pt, from: Pt, p: Palette, k: number): void => {
  flash(layer, at, [p.core], 40 * k, 120 * k, 0.14, 1);
  void hexBloom(layer, shift(at, 0, -30), p, 24 * k, 120 * k, 0.55, 0.85, 0.5);
  splinter(layer, at, from, p, k);
  glints(layer, at, p, Math.round(5 + 3 * k), 40 * k, 0.5, 34 * k);
  const back = Math.atan2(from.y - at.y, from.x - at.x);
  sparks(layer, at, Math.round(8 * k), [p.core, p.accent, p.main], [160, 420], { angle: [back - 1.2, back + 1.2], size: [22, 3], life: [0.22, 0.45] });
  void shards(layer, at, p, Math.round(6 * k), [120, 340], [back - 1.5, back + 1.5], 20);
  dustField(layer, at, p, Math.round(26 * k), 44 * k, 1.4);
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
  seed: number;
}

/**
 * One crystal's whole life up to contact: it forms facet by facet at `hover` (a glint on each new facet, a few small
 * satellite crystals condensing around it), holds quivering while light runs along its rim (the beat of tension), then flies
 * to `target` with a silk trail. Resolves exactly on contact.
 */
const crystalFlight = async (layer: Layer, p: Palette, o: CrystalFlight): Promise<void> => {
  if (o.delay > 0) await wait(layer, o.delay);
  const body = canvas(layer, false);
  const light = canvas(layer);
  const marks = [0.3, 0.55, 0.8];
  let seen = 0;
  const sat = [0, 1, 2].map((i) => ({ a: o.dir0 + (i - 1) * 1.7 + 0.5, r: o.len * (0.55 + 0.2 * hash(o.seed, i)), l: o.len * 0.22, w: o.wid * 0.3 }));
  await over(layer, o.formSecs, (t) => {
    body.g.clear();
    light.g.clear();
    const at = shift(o.hover, 0, Math.sin(t * 5) * 3);
    const dir = o.dir0 + (1 - t) * 0.9;
    halo(light.g, at, dir, o.len * (0.4 + 0.6 * t), o.wid, p, 0.4 + 0.6 * t);
    drawCrystal(body.g, at, dir, o.len, o.wid, p, t, 1, { seed: o.seed });
    sat.forEach((s, i) => {
      const f = ramp(t, 0.15 + i * 0.2, 0.55 + i * 0.2);
      const q = polar(at, s.a + t * 1.2, s.r * (0.5 + 0.5 * f));
      drawCrystal(body.g, q, s.a + t * 2, s.l, s.w, p, f, 0.9, { seed: o.seed + i + 5 });
    });
    if (seen < marks.length && t >= marks[seen]) {
      const pt = polar(at, o.dir0 + seen * 1.9, o.len * 0.3);
      seen++;
      glints(layer, pt, p, 1, 4, 0.01, o.len * 0.5);
    }
    facetGlints(light.g, at, dir, o.len * t, o.wid, p, t, o.seed, 0.6);
  });
  // hold: the crystal quivers and light runs along its rim (tension)
  const hold = Math.max(0.05, o.releaseAt - o.delay - o.formSecs);
  await over(layer, hold, (t) => {
    body.g.clear();
    light.g.clear();
    const jit = Math.sin(t * 90) * 2 * t;
    const at = shift(o.hover, jit, Math.sin(t * 5 + 5) * 3);
    halo(light.g, at, o.dir0, o.len, o.wid, p, 1 + 0.8 * t);
    drawCrystal(body.g, at, o.dir0, o.len, o.wid, p, 1, 1, { seed: o.seed, sweep: (t * 1.6) % 1 });
    sat.forEach((s, i) => drawCrystal(body.g, polar(at, s.a + 1.2 + t * 0.4, s.r), s.a + 2 + t, s.l, s.w, p, 1, 0.9, { seed: o.seed + i + 5 }));
    facetGlints(light.g, at, o.dir0, o.len, o.wid, p, t + 1, o.seed, 1 + t);
    if (t > 0.6) softBeam(light.g, at, polar(at, o.dir0, o.len * 1.1), p, o.wid * 0.9, (t - 0.6) * 1.5);
  });
  // release: a clean fast flight with a silk trail of light and a wake of glints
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
    drawCrystal(body.g, pt, dir, o.len, o.wid, p, 1, 1, { seed: o.seed, sweep: t });
    facetGlints(light.g, pt, dir, o.len, o.wid, p, t * 2, o.seed, 1);
    if (Math.random() < 0.6) emit(layer, polar(pt, Math.random() * TAU, o.wid * 0.5), { color: [p.accent, p.core], kind: "blade", life: [0.3, 0.5], size: [9, 2], alpha: 0.9, speed: [10, 50], drag: 2, gravity: -20, rotation: Math.random() * 3 });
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
    await crystalFlight(ctx.layer, p, { hover, dir0, target: h.to, delay: 0, formSecs: 0.34, releaseAt: 0.56, flySecs: 0.24, len: 40, wid: 12, bow: 0, trail: 1.1, seed: 3 + i });
    payoff(ctx.layer, h.to, hover, p, 0.6);
    ctx.onBeat?.(i);
    await wait(ctx.layer, 0.2);
  }
};

// ---- P: a prism forms over the enemy with small crystals orbiting, tension, it shatters, dust falls ----

const passive = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const at = shift(hops[i].to, 52, 66);
    const body = canvas(ctx.layer, false);
    const light = canvas(ctx.layer);
    const frame = (t: number, tension: number, sweep: number | undefined): void => {
      body.g.clear();
      light.g.clear();
      const form = tension > 0 ? 1 : t;
      const q = shift(at, Math.sin(tension * 70) * 2.5, 0);
      const dir = UP + (tension > 0 ? 3 + tension * 0.6 : t * 3);
      halo(light.g, q, dir, 50 * (0.4 + 0.6 * form), 22, p, (0.4 + 0.6 * form) * (1 + tension));
      drawCrystal(body.g, q, dir, 54, 24, p, form, 1, { seed: 11, sweep });
      for (let k = 0; k < 3; k++) {
        const f = ramp(t, 0.1 + k * 0.15, 0.6 + k * 0.1);
        const a0 = (tension > 0 ? 1 + tension : t) * 4 + (k * TAU) / 3;
        const o = polar(q, a0, (24 + 22 * f) * (1 - 0.3 * tension), 0.55);
        drawCrystal(body.g, o, a0 + UP, 15, 5, p, f, 0.95, { seed: 20 + k });
      }
      facetGlints(light.g, q, dir, 54 * form, 24, p, t * 2 + tension * 2, 11, 1.1);
    };
    await over(ctx.layer, 0.42, (t) => frame(t, 0, undefined));
    await over(ctx.layer, 0.12, (t) => frame(1, t, t));
    body.done();
    light.done();
    // shatter: facets fly apart, a hex plate ripples, glints and dust
    flash(ctx.layer, at, [p.core], 50, 130, 0.14, 1);
    void hexBloom(ctx.layer, shift(at, 0, -40), p, 14, 100, 0.5, 0.85, 0.5);
    splinter(ctx.layer, at, shift(at, 0, 60), p, 0.9);
    void burst(ctx.layer, at, 12, { color: [p.core, p.accent, p.main, p.deep], kind: "blade", life: [0.25, 0.5], size: [26, 5], alpha: 1, speed: [120, 340], drag: 2, spin: [-12, 12], gravity: -120, stretch: 1.1 });
    glints(ctx.layer, at, p, 7, 46, 0.45, 32);
    dustField(ctx.layer, at, p, 26, 40, 1.3);
    ctx.onBeat?.(i);
    await wait(ctx.layer, 0.25);
  }
};

// ---- Q: three shards of different size form in a fan, a held breath, released one after another with silk trails ----

const shardBolt = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  const n = hops.length;
  const home = shift(ctx.from, 0, 36);
  // anticipation on the caster: a flat hexagonal plate closes on the ground, motes are pulled in
  void hexBloom(ctx.layer, shift(ctx.from, 0, -40), p, 150, 56, 0.8, 0.8, 0.4);
  void over(ctx.layer, 0.7, (t) => {
    for (let k = 0; k < 2; k++) {
      const a = Math.random() * TAU;
      const r = 90 * (1.2 - t * 0.5);
      emit(ctx.layer, polar(home, a, r), { color: [p.accent, p.core, p.main], kind: "blade", life: [0.2, 0.26], size: [9, 2], alpha: 1, speed: [r * 4, r * 4.5], angle: [a + Math.PI, a + Math.PI], rotation: a });
    }
  });
  glints(ctx.layer, home, p, 5, 60, 0.7, 24);
  const gap = 0.2;
  await Promise.all(
    hops.map(async (h, i) => {
      const fan = (i - (n - 1) / 2) * 46;
      const hover = shift(h.from, fan, 62 - Math.abs(fan) * 0.2);
      const dir0 = UP + (n > 1 ? -fan * 0.009 : 0) + (hash(i, 9) - 0.5) * 0.2;
      const releaseAt = 0.92 + i * gap;
      const size = 1 - 0.14 * Math.abs(i - (n - 1) / 2);
      await crystalFlight(ctx.layer, p, { hover, dir0, target: h.to, delay: i * 0.1, formSecs: 0.5, releaseAt, flySecs: 0.34, len: 78 * size, wid: 18 * size, bow: fan * 0.6, trail: 1.5, seed: 30 + i });
      payoff(ctx.layer, h.to, hover, p, 0.95);
      ctx.onBeat?.(i);
    }),
  );
  await wait(ctx.layer, 0.3);
};

// ---- E: frost branches over the ground, spires of different height grow one by one, the ward closes, shimmers, dissolves ----

const ward = async (ctx: VfxCtx): Promise<void> => {
  const hops = hopsOf(ctx);
  const p = ctx.palette;
  const at = hops[0]?.to ?? ctx.from;
  const feet = shift(at, 0, -62);
  const rnd = seeded(at.x * 7 + at.y);
  const N = 7;
  const spires = Array.from({ length: N }, (_, i) => {
    const a = (i / N) * TAU + 0.3;
    return { x: Math.cos(a) * 84, y: Math.sin(a) * 30, h: 56 + rnd() * 52, lean: (rnd() - 0.5) * 0.34, w: 18 + rnd() * 10, order: i, a };
  });
  spires.sort((a, b) => b.y - a.y);
  spires.forEach((s, i) => (s.order = i));
  const rays = Array.from({ length: 9 }, (_, i) => ({ d: (i / 9) * TAU + rnd() * 0.3, len: 60 + rnd() * 50, start: 0.05 + rnd() * 0.5 }));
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
    for (const r of rays) frost(light.g, feet, r.d, r.len, ease.out(ramp(s, r.start, r.start + 0.6)), p, r.d * 5, 0.9 * fade, 2, 0.34);
    for (const sp of spires) {
      const t0 = 0.25 + sp.order * 0.1;
      const form = ramp(s, t0, t0 + 0.4);
      if (form <= 0) continue;
      const h = sp.h * (0.2 + 0.8 * ease.out(form));
      const c = { x: feet.x + sp.x, y: feet.y + sp.y + h * 0.5 };
      const dir = UP + sp.lean;
      halo(light.g, c, dir, h * 0.6, sp.w, p, (0.5 + 0.4 * swell) * fade * form);
      drawCrystal(body.g, c, dir, h, sp.w, p, form, 0.92 * fade, { seed: 40 + sp.order, sweep: s > BUILD ? ((s - BUILD) * 1.4 + sp.order * 0.13) % 1 : undefined });
      if (form > 0.9) {
        // a small crystal sprouting at the base of each spire
        const bc = { x: c.x + (sp.x > 0 ? 16 : -16), y: c.y - h * 0.5 + 6 };
        drawCrystal(body.g, bc, UP - sp.lean * 2 + (sp.x > 0 ? 0.4 : -0.4), h * 0.4, sp.w * 0.5, p, 1, 0.9 * fade, { seed: 60 + sp.order });
      }
      if (s > BUILD + TENSION) facetGlints(light.g, c, dir, h, sp.w, p, s + sp.order, sp.order, fade);
    }
  };
  // anticipation + build: a flat hex plate closing on the ground and motes rising while the spires form one by one
  void hexBloom(ctx.layer, feet, p, 230, 90, 0.7, 0.7, 0.34);
  void over(ctx.layer, BUILD, () => {
    const a = Math.random() * TAU;
    emit(ctx.layer, polar(feet, a, 96, 0.34), { color: [p.accent, p.core], kind: "blade", life: [0.5, 0.8], size: [11, 2], alpha: 0.9, speed: [30, 80], angle: [UP - 0.2, UP + 0.2], drag: 0.6, rotation: UP });
  });
  await over(ctx.layer, BUILD + TENSION, (t) => draw(t * (BUILD + TENSION), 1));
  // release: the wall closes, one beat per hop
  flash(ctx.layer, at, [p.core], 50, 170, 0.2, 0.85);
  void hexBloom(ctx.layer, at, p, 240, 60, 0.5, 0.9, 0.9, 0.5);
  void hexBloom(ctx.layer, feet, p, 40, 230, 0.7, 0.6, 0.34);
  glints(ctx.layer, at, p, 10, 90, 0.35, 36);
  for (let i = 0; i < Math.max(1, hops.length); i++) ctx.onBeat?.(i);
  // the ward holds shimmering, then dissolves into dust, behind the promise
  void (async (): Promise<void> => {
    const t0 = BUILD + TENSION;
    await over(ctx.layer, HOLD, (t) => {
      draw(t0 + t * HOLD, 1);
      if (Math.random() < 0.15) glints(ctx.layer, shift(feet, (Math.random() - 0.5) * 170, 30 + Math.random() * 90), p, 1, 4, 0.05, 28);
    });
    for (const sp of spires) dustField(ctx.layer, { x: feet.x + sp.x, y: feet.y + sp.y + sp.h * 0.5 }, p, 9, 16, 1.2);
    glints(ctx.layer, at, p, 8, 90, 0.4, 30);
    await over(ctx.layer, FADE, (t) => draw(t0 + HOLD, 1 - t));
    body.done();
    light.done();
  })();
  await wait(ctx.layer, 0.3);
};

// ---- reflect: a mirror crystal forms at the warded unit and catches the hit, then the shared reflect motif ----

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
    const form = ramp(t, 0, 0.8);
    halo(light.g, c, dir + UP, 60, 26, p, 0.4 + 0.5 * t);
    drawCrystal(body.g, c, dir + UP, 66, 28, p, form, 1 - ramp(t, 0.85, 1) * 0.5, { seed: 77, sweep: t > 0.5 ? (t - 0.5) * 2 : undefined });
    drawCrystal(body.g, polar(c, dir + UP + 0.7, 40), dir + UP + 0.5, 26, 9, p, ramp(t, 0.2, 0.9), 0.9, { seed: 78 });
    drawCrystal(body.g, polar(c, dir - UP - 0.4, 38), dir + UP - 0.4, 22, 8, p, ramp(t, 0.3, 1), 0.9, { seed: 79 });
    facetGlints(light.g, c, dir + UP, 66 * form, 28, p, t * 2, 77, 1.2);
  });
  body.done();
  light.done();
  flash(ctx.layer, at, [p.core], 40, 130, 0.16, 1);
  glints(ctx.layer, polar(at, dir, 30), p, 5, 36, 0.12, 36);
  await wait(ctx.layer, 0.08);
  await reflectBack(ctx.layer, at, back, p, 1.3);
  splinter(ctx.layer, back, at, p, 0.8);
  glints(ctx.layer, back, p, 5, 40, 0.4, 30);
  dustField(ctx.layer, back, p, 18, 34, 1.2);
  ctx.onBeat?.(0);
  await wait(ctx.layer, 0.25);
};

// ---- R: light gathers, a big slanted shard of its own size forms over every enemy, a held breath, then the volley falls ----

const shardfall = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const k = ctx.power;
  const hops = hopsOf(ctx);
  const home = shift(ctx.from, 0, 36);
  const FORM = 1.05;
  const RELEASE = 1.75;
  const GAP = 0.14;
  // the caster: a flat hexagonal plate closes on the ground, branching frost creeps out, light is pulled in
  void hexBloom(ctx.layer, shift(ctx.from, 0, -40), p, 270, 70, 1.1, 0.8, 0.4);
  void hexBloom(ctx.layer, shift(ctx.from, 0, -40), p, 180, 40, 1.4, 0.55, 0.4, 0.9);
  void (async (): Promise<void> => {
    const c = canvas(ctx.layer);
    const feet = shift(ctx.from, 0, -40);
    const arms = Array.from({ length: 8 }, (_, i) => ({ d: (i / 8) * TAU + 0.2, len: 90 + 40 * hash(i, 4) }));
    await over(ctx.layer, RELEASE, (t) => {
      c.g.clear();
      const fade = 1 - ramp(t, 0.85, 1);
      for (const a of arms) frost(c.g, feet, a.d, a.len, ease.out(ramp(t, 0.1, 0.8)), p, a.d * 3, 0.9 * fade, 2, 0.4);
    });
    c.done();
  })();
  void over(ctx.layer, RELEASE - 0.2, (t) => {
    for (let j = 0; j < 3; j++) {
      const a = Math.random() * TAU;
      const r = 150 * (1.2 - t * 0.5);
      emit(ctx.layer, polar(home, a, r), { color: [p.accent, p.core, p.main], kind: "blade", life: [0.22, 0.3], size: [14, 2], alpha: 1, speed: [r * 3.6, r * 4.2], angle: [a + Math.PI, a + Math.PI], rotation: a });
    }
  });
  glints(ctx.layer, home, p, 12, 80, RELEASE - 0.2, 32);
  // release moment: a burst of light leaves the caster
  void (async (): Promise<void> => {
    await wait(ctx.layer, RELEASE);
    flash(ctx.layer, home, [p.core], 70, 220, 0.22, 1);
    void hexBloom(ctx.layer, home, p, 40, 280, 0.6, 0.9, 0.7);
    glints(ctx.layer, home, p, 9, 70, 0.3, 54);
    void burst(ctx.layer, home, 16, { color: [p.core, p.accent, p.main], kind: "blade", life: [0.35, 0.6], size: [30, 5], alpha: 1, speed: [160, 380], angle: [UP - 1, UP + 1], drag: 1.6, align: true, stretch: 2.4 });
  })();
  await Promise.all(
    hops.map(async (h, i) => {
      const top = { x: h.to.x + 80 + (hash(i, 2) - 0.5) * 50, y: Math.min(h.to.y + 330 + (hash(i, 3) - 0.5) * 60, 500) };
      const dir0 = Math.atan2(h.to.y - top.y, h.to.x - top.x);
      const size = 0.8 + 0.4 * hash(i, 5);
      // the target is marked by a flat hexagonal plate closing in, twice
      void (async (): Promise<void> => {
        await wait(ctx.layer, 0.2 + i * 0.1);
        void hexBloom(ctx.layer, shift(h.to, 0, -40), p, 120, 34, 0.9, 0.7, 0.45, i);
        await wait(ctx.layer, 0.7);
        void hexBloom(ctx.layer, shift(h.to, 0, -40), p, 84, 26, 0.6, 0.9, 0.45, i + 1);
      })();
      await crystalFlight(ctx.layer, p, { hover: top, dir0, target: h.to, delay: 0.15 + i * 0.1, formSecs: FORM, releaseAt: RELEASE + i * GAP, flySecs: 0.34, len: 150 * size, wid: 42 * size, bow: 0, trail: 1.3, seed: 90 + i });
      payoff(ctx.layer, h.to, top, p, k * 0.85);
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

defineVariant("lirien-cinematic", "lirien", "Pha lê điện ảnh: tinh thể nhiều mặt, viền mảnh, lấp lánh sao 4 cánh và bụi kim cương, sương giá phân nhánh thay vòng tròn", install);
