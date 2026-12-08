// Preserved borvik-cinematic variant; the protector kit borvik-v1 is installed as the default below.
// VFX of Borvik, the Glacier Bear: "Cinematic Crystal" in the material of heavy glacier ice (docs/VFX.md, "Phong cách chốt"). Every
// skill plays four readable phases: ice gathers and forms facet by facet (anticipation), a held beat of tension (quiver, edge light
// running along the block), a heavy release, a big payoff of shattering ice and snow spray, then slow-settling snow (aftermath).
// Chunky faceted ice blocks in 3 tones with a thin bright rim, ridge lines and an inner glint; no weapon drawn. No expanding circles:
// ripples are hexagonal ice plates, light is star glints, edge sweeps and flickering snow, ground growth is branching frost.
// Icons: basic = p-frostmark claws (an ice block forms on the paw and smashes the foe); P = the snowflake heart (two armor plates
// clamp on Borvik round a frost star); Q = q-glacier-toss (a glacier chunk forms overhead, is thrown, leaves a frostmark crystal);
// E = e-bulwark (a wall of ice slabs closes round the shielded unit); R = r-avalanche (a huge slab is raised and slammed, a crack
// races to every foe and ice spikes erupt under them).
//
// Timings (seconds, speed 1): basic ~1.0, P ~0.8, Q ~1.8, E ~2.0 (promise ~1.45, the wall holds and dissolves behind it),
// redirect ~1.2, R ~3.0 (promise ~3.0). onBeat fires on each landing / when the wall closes.
import type { Graphics } from "cc";
import "../variants/borvik-v1";
import "../scenarios/borvik";
import { defineVariant, VARIANTS } from "../variants/index";
import { burst, clamp, dist, ease, emit, fly, flash, lerp, over, polar, shift, sparks, TAU, tint, UP, wait } from "../helpers";
import { canvas, col, shards, softBeam } from "../kit";
import { reflectBack } from "../motifs";
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import { seeded, taper } from "../shape";
import type { Hop, Palette, Pt, VfxCtx } from "../types";

const KEY_REDIRECT = "borvik_redirect";

type Layer = VfxCtx["layer"];

/** The hops to play: the engine's, else one damage hop per target (the caster itself when there is none). */
const hopsOf = (ctx: VfxCtx): Hop[] => ctx.hops ?? (ctx.to.length ? ctx.to : [ctx.from]).map((to) => ({ from: ctx.from, to, kind: "damage" as const }));

const ramp = (v: number, a: number, b: number): number => clamp((v - a) / (b - a), 0, 1);
/** Stable pseudo random 0..1 from numbers (a shape keeps its look between frames). */
const hash = (...n: number[]): number => {
  let s = 0;
  n.forEach((v, i) => (s += v * (12.9898 + i * 7.233)));
  const x = Math.sin(s) * 43758.5453;
  return x - Math.floor(x);
};

/** A thin line (the style's ~1 px stroke). */
const line = (g: Graphics, a: Pt, b: Pt, w: number, color: number, alpha: number): void => {
  if (alpha <= 0.01) return;
  g.lineWidth = w;
  g.strokeColor = col(color, alpha);
  g.moveTo(a.x, a.y);
  g.lineTo(b.x, b.y);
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

/** A 4-point star twinkle (long thin cross) at `c`. */
const glint4 = (g: Graphics, c: Pt, r: number, rot: number, color: number, alpha: number): void => {
  if (r < 0.5 || alpha <= 0.01) return;
  const pts: Pt[] = [];
  for (let i = 0; i < 8; i++) pts.push(polar(c, rot + (i * TAU) / 8, i % 2 === 0 ? r : r * 0.14));
  fillPoly(g, pts, color, alpha);
};

/** A small rhombus `len` long along `rot` and `wid` wide (dust, leaves in the distance, diamonds). */
const sliver = (g: Graphics, c: Pt, len: number, wid: number, rot: number, color: number, alpha: number): void =>
  fillPoly(g, [polar(c, rot, len), polar(c, rot + UP, wid), polar(c, rot + Math.PI, len), polar(c, rot - UP, wid)], color, alpha);

/** Point `f` (0..1, wrapping) along a closed outline. */
const alongRim = (rim: Pt[], f: number): Pt => {
  const x = (((f % 1) + 1) % 1) * rim.length;
  const i = Math.floor(x);
  const q = rim[i];
  const r = rim[(i + 1) % rim.length];
  return { x: lerp(q.x, r.x, x - i), y: lerp(q.y, r.y, x - i) };
};

/** A bright segment running along a closed outline: `at` 0..1 is where its head is. */
const edgeLight = (g: Graphics, rim: Pt[], at: number, p: Palette, a: number): void => {
  if (at <= 0 || at >= 1.2) return;
  for (let k = 0; k < 6; k++) line(g, alongRim(rim, at - k * 0.03), alongRim(rim, at - (k + 1) * 0.03), 1.5 - k * 0.15, p.core, (1 - k / 6) * a);
};

/** An irregular outline around `c` (an ellipse of `len` x `wid` along `dir`, shoulders jittered per `seed`); `sharp` pulls the nose out. */
const rimOf = (c: Pt, dir: number, len: number, wid: number, seed: number, n = 7, sharp = 0): Pt[] =>
  Array.from({ length: n }, (_, i) => {
    const th = (i / n) * TAU;
    const j = 0.82 + 0.34 * hash(seed, i);
    let u = Math.cos(th) * len * 0.5 * j;
    const v = Math.sin(th) * wid * 0.5 * j;
    if (u > 0) u *= 1 + sharp * Math.cos(th) ** 3;
    return { x: c.x + Math.cos(dir) * u - Math.sin(dir) * v, y: c.y + Math.sin(dir) * u + Math.cos(dir) * v };
  });

/**
 * The faceted cel shader: dark body, then every facet of the fan round `c` takes a tone from how it faces the light (shade, body,
 * lit, bright), ridge lines run to the corners, one inner glint, a thin bright rim and an optional light running along it.
 * `form` 0..1 builds the facets one after another. Draw into an opaque (normal blend) canvas.
 */
const facets = (g: Graphics, rim: Pt[], c: Pt, p: Palette, form: number, a = 1, sweep?: number, light = 2.3): void => {
  const n = rim.length;
  fillPoly(g, rim, p.deep, Math.min(1, 0.4 + form * 3) * a);
  const shade = tint(p.main, p.deep, 0.45);
  const lit = tint(p.main, p.accent, 0.45);
  let best = 0;
  let bk = -2;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const k = Math.cos(Math.atan2((rim[i].y + rim[j].y) / 2 - c.y, (rim[i].x + rim[j].x) / 2 - c.x) - light);
    if (k > bk) {
      bk = k;
      best = i;
    }
    const tone = k > 0.6 ? p.accent : k > 0.15 ? lit : k > -0.35 ? p.main : shade;
    fillPoly(g, [c, rim[i], rim[j]], tone, 0.95 * ramp(form, 0.1 + (0.5 * i) / n, 0.4 + (0.5 * i) / n) * a);
  }
  for (let i = 0; i < n; i += 2) line(g, c, rim[i], 0.8, p.core, 0.55 * ramp(form, 0.7, 0.92) * a);
  const gl = { x: lerp(c.x, rim[best].x, 0.55), y: lerp(c.y, rim[best].y, 0.55) };
  sliver(g, gl, 3.2, 1.6, light, p.core, ramp(form, 0.8, 1) * a);
  outline(g, rim, 0.9, p.accent, 0.85 * a);
  if (sweep !== undefined && form > 0.9) edgeLight(g, rim, sweep * 1.2, p, a);
};

/** A heavy faceted chunk (ice block, root knot, ...) along `dir`, growing with `form`. */
const block = (g: Graphics, c: Pt, dir: number, len: number, wid: number, p: Palette, form: number, a = 1, seed = 0, sweep?: number, sharp = 0.2): void => {
  const sc = 0.25 + 0.75 * ease.out(clamp(form, 0, 1));
  facets(g, rimOf(c, dir, len * sc, wid * sc, seed, 7, sharp), c, p, form, a, sweep);
};

/** Soft elongated light behind a form (a beam along its axis, not a circle). Additive layer. */
const halo = (g: Graphics, c: Pt, dir: number, len: number, wid: number, p: Palette, k: number): void => {
  softBeam(g, polar(c, dir + Math.PI, len * 0.7), polar(c, dir, len * 0.7), p, wid * 1.8, 0.5 * k);
  softBeam(g, polar(c, dir + UP, wid * 1.4), polar(c, dir - UP, wid * 1.4), p, wid * 0.7, 0.25 * k);
};

/** Twinkles at chosen spots of a form, each on its own beat. Additive layer. */
const facetGlints = (g: Graphics, c: Pt, dir: number, len: number, wid: number, p: Palette, time: number, seed: number, k = 1): void => {
  const spots: [number, number][] = [[0.5, 0], [0.12, 0.4], [-0.3, -0.22]];
  spots.forEach(([u, v], i) => {
    const pulse = Math.max(0, Math.sin(time * 6 + seed * 3 + i * 2.1)) ** 8;
    const at = { x: c.x + Math.cos(dir) * u * len - Math.sin(dir) * v * wid, y: c.y + Math.sin(dir) * u * len + Math.cos(dir) * v * wid };
    glint4(g, at, (6 + len * 0.22) * pulse * k, dir + 0.2, p.core, 0.95 * pulse);
  });
};

/** Star twinkles that pop and fade at random moments within `secs`. */
const glints = (layer: Layer, at: Pt, p: Palette, n: number, spread: number, secs: number, size = 26, colors?: number[]): void => {
  for (let i = 0; i < n; i++) {
    const pt = { x: at.x + (Math.random() - 0.5) * spread * 2, y: at.y + (Math.random() - 0.5) * spread * 1.4 };
    const s = size * (0.5 + Math.random() * 0.8);
    const rot = (Math.random() - 0.5) * 0.6;
    void (async (): Promise<void> => {
      await wait(layer, Math.random() * secs);
      const life = 0.22 + Math.random() * 0.2;
      const hi = colors?.[0] ?? p.core;
      const lo = colors?.[1] ?? p.accent;
      for (const [k, w, c] of [[1, 0.1, hi], [0.55, 0.1, lo]] as [number, number, number][]) {
        emit(layer, pt, { color: [c], kind: "blade", life: [life, life], size: [s * k, s * k * w], alpha: 1, rotation: rot });
        emit(layer, pt, { color: [c], kind: "blade", life: [life, life], size: [s * k, s * k * w], alpha: 1, rotation: rot + UP });
      }
      emit(layer, pt, { color: [hi], kind: "blade", life: [life * 0.8, life * 0.8], size: [s * 0.5, s * 0.05], alpha: 0.8, rotation: rot + 0.785 });
      emit(layer, pt, { color: [hi], kind: "blade", life: [life * 0.8, life * 0.8], size: [s * 0.5, s * 0.05], alpha: 0.8, rotation: rot - 0.785 });
    })();
  }
};

type DustShape = "diamond" | "drop" | "leaf" | "petal" | "bubble" | "snow";
interface DustOpts {
  shape?: DustShape;
  /** px/s the dust sinks (negative rises). */
  sink?: number;
  colors?: number[];
  size?: number;
}

/** One speck of dust of a given material. */
const speck = (g: Graphics, shape: DustShape, c: Pt, r: number, color: number, alpha: number, rot: number): void => {
  if (shape === "diamond" || shape === "snow") sliver(g, c, r * 1.5, r, UP, color, alpha);
  else if (shape === "drop") fillPoly(g, [polar(c, UP, r * 2.2), polar(c, 0.2, r), polar(c, -0.5, r * 0.7), polar(c, -Math.PI + 0.5, r * 0.7), polar(c, Math.PI - 0.2, r)], color, alpha);
  else if (shape === "leaf") sliver(g, c, r * 2.2, r * 0.9, rot, color, alpha);
  else if (shape === "petal") fillPoly(g, [polar(c, rot, r * 1.8), polar(c, rot + 1.5, r), polar(c, rot + Math.PI, r * 0.6), polar(c, rot - 1.5, r)], color, alpha);
  else {
    g.lineWidth = 0.8;
    g.strokeColor = col(color, alpha);
    g.circle(c.x, c.y, r * 1.5);
    g.stroke();
  }
};

/** Tiny specks that flicker as they catch the light, hang, and drift (down by default). Background. */
const dustField = (layer: Layer, at: Pt, p: Palette, n: number, spread: number, secs = 1.3, o: DustOpts = {}): void => {
  const c = canvas(layer);
  const palette = o.colors ?? p.dust ?? [p.accent, p.core];
  const shape = o.shape ?? "diamond";
  const sink = o.sink ?? 28;
  const bits = Array.from({ length: n }, () => ({
    x: at.x + (Math.random() - 0.5) * spread * 2,
    y: at.y + (Math.random() - 0.5) * spread,
    vx: (Math.random() - 0.5) * 40,
    vy: sink * (0.4 + Math.random() * 1.2) + (sink > 0 ? 10 : -10),
    ph: Math.random() * TAU,
    r: (o.size ?? 1) * (1.2 + Math.random() * 2.2),
    life: 0.6 + Math.random() * 0.4,
    col: palette[Math.floor(Math.random() * palette.length)],
    rot: Math.random() * TAU,
  }));
  void over(layer, secs, (t) => {
    c.g.clear();
    const time = t * secs;
    for (const b of bits) {
      const u = time / (secs * b.life);
      if (u >= 1) continue;
      const flick = 0.25 + 0.75 * Math.sin(b.ph + time * 11) ** 2;
      const pt = { x: b.x + b.vx * time * (1 - 0.3 * time) + Math.sin(b.ph + time * 3) * 6, y: b.y - b.vy * time * 0.55 };
      speck(c.g, shape, pt, b.r, b.col, flick * (1 - u * u) * 0.95, b.rot + time * 2);
      if (flick > 0.93) glint4(c.g, pt, b.r * 3.4, 0.2, p.core, 0.9 * (1 - u));
    }
  }).then(() => c.done());
};

/** A branching stem (frost, root, vine) growing from `b` along `d`; `pr` 0..1 is the growth. `tip` decorates the ends. */
const branches = (g: Graphics, b: Pt, d: number, len: number, pr: number, p: Palette, seed: number, a: number, depth: number, sq = 1, tip?: (g: Graphics, at: Pt, dir: number, size: number, a: number) => void): void => {
  if (pr <= 0 || a <= 0.01) return;
  const at = (q: Pt): Pt => ({ x: q.x, y: b.y + (q.y - b.y) * sq });
  const walk = (o: Pt, dd: number, l: number, g0: number, dp: number, id: number): void => {
    const e = polar(o, dd, l * g0);
    line(g, at(o), at(e), dp === depth ? 1.1 : 0.8, dp === depth ? p.accent : p.core, a * (0.5 + 0.4 * (dp / (depth + 1))));
    if (g0 > 0.9) {
      if (tip) tip(g, at(e), dd, 1.6 + dp * 0.6, a);
      else sliver(g, at(e), (1.6 + dp * 0.6) * 1.5, 1.6 + dp * 0.6, UP, p.core, a);
    }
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

/**
 * A generic "form up, hold, release" flight of one body (ice chunk, bubble, leaf...): `draw` paints it into the opaque canvas at a
 * point with a direction and a `form` 0..1, `glow` paints the light. Phases: it forms at `hover` (`formSecs`), holds quivering with
 * light running along it until `releaseAt` (seconds after the call starts), then flies to `target` over `flySecs`. Resolves exactly
 * on contact.
 */
interface Flight {
  hover: Pt;
  dir0: number;
  target: Pt;
  delay: number;
  formSecs: number;
  releaseAt: number;
  flySecs: number;
  /** Sideways bow of the path (px). */
  bow: number;
  size: number;
  /** Paints the body; `sweep` 0..1 is the running edge light (undefined while forming). */
  draw: (g: Graphics, at: Pt, dir: number, form: number, sweep: number | undefined, time: number) => void;
  /** Extra things drawn on the light layer and the particles dropped on the way. */
  glow?: (g: Graphics, at: Pt, dir: number, form: number, time: number) => void;
  trail?: (pt: Pt, dir: number, layer: Layer) => void;
  /** Colours of the silk trail (head to tail), 0 for none. */
  silk?: number;
  /** Paints the little satellites that condense around the body while it forms. */
  sat?: (g: Graphics, at: Pt, form: number, time: number) => void;
}

const flight = async (layer: Layer, p: Palette, o: Flight): Promise<void> => {
  if (o.delay > 0) await wait(layer, o.delay);
  const body = canvas(layer, false);
  const light = canvas(layer);
  const marks = [0.3, 0.55, 0.8];
  let seen = 0;
  await over(layer, o.formSecs, (t) => {
    body.g.clear();
    light.g.clear();
    const at = shift(o.hover, 0, Math.sin(t * 5) * 3);
    const dir = o.dir0 + (1 - t) * 0.9;
    o.draw(body.g, at, dir, t, undefined, t);
    o.sat?.(body.g, at, t, t);
    o.glow?.(light.g, at, dir, t, t);
    if (seen < marks.length && t >= marks[seen]) {
      glints(layer, polar(at, o.dir0 + seen * 1.9, o.size * 0.3), p, 1, 4, 0.01, o.size * 0.5);
      seen++;
    }
  });
  const hold = Math.max(0.05, o.releaseAt - o.delay - o.formSecs);
  await over(layer, hold, (t) => {
    body.g.clear();
    light.g.clear();
    const at = shift(o.hover, Math.sin(t * 90) * 2 * t, Math.sin(t * 5 + 5) * 3);
    o.draw(body.g, at, o.dir0, 1, (t * 1.6) % 1, 1 + t);
    o.sat?.(body.g, at, 1, 1 + t);
    o.glow?.(light.g, at, o.dir0, 1 + t, 1 + t);
    facetGlints(light.g, at, o.dir0, o.size, o.size * 0.3, p, t + 1, o.size, 1 + t);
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
  glints(layer, a, p, 3, o.size * 0.3, 0.1, o.size * 0.7);
  await fly(layer, path, o.flySecs, (pt, t, dir) => {
    body.g.clear();
    light.g.clear();
    pts.push(pt);
    if (pts.length > 16) pts.shift();
    if (pts.length > 1 && o.silk) {
      taper(light.g, pts, 0, o.size * 0.3, col(p.main, 0.2));
      taper(light.g, pts, 0, o.size * 0.2, col(o.silk, 0.38));
      taper(light.g, pts, 0, o.size * 0.06, col(p.core, 0.9));
    }
    o.draw(body.g, pt, dir, 1, t, t * 2);
    o.glow?.(light.g, pt, dir, 1, t * 2);
    o.trail?.(pt, dir, layer);
  }, (t) => t * t);
  body.done();
  light.done();
};

// ---- Borvik forms ----

interface CrystalOpts {
  seed?: number;
  sweep?: number;
}

/** A pointed ice spike along `dir` built facet by facet (`form`): dark body, shaded half, lit half, facets, ridge, glint, rim. */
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
  outline(g, rim, 0.9, p.accent, 0.85 * a);
  if (o.sweep !== undefined && o.sweep > 0 && o.sweep < 1 && form > 0.9) edgeLight(g, rim, o.sweep * 1.2, p, a);
};

/** A six-arm frost star (the frostmark): thin arms, side branches, diamond tips, an inner hexagon. `form` 0..1. Additive layer. */
const snowflake = (g: Graphics, c: Pt, r: number, rot: number, p: Palette, form: number, a: number): void => {
  if (form <= 0.02 || a <= 0.01) return;
  const arm = ease.out(form);
  const inner: Pt[] = [];
  for (let i = 0; i < 6; i++) {
    const ang = rot + (i * TAU) / 6;
    const tip = polar(c, ang, r * arm);
    line(g, c, tip, 1.1, p.core, a);
    for (const f of [0.4, 0.7]) {
      const bp = polar(c, ang, r * f * arm);
      line(g, bp, polar(bp, ang + 0.8, r * 0.24 * arm), 0.8, p.accent, a * 0.9);
      line(g, bp, polar(bp, ang - 0.8, r * 0.24 * arm), 0.8, p.accent, a * 0.9);
    }
    sliver(g, tip, 4.5, 2, ang, p.core, a);
    inner.push(polar(c, ang, r * 0.3 * arm));
  }
  outline(g, inner, 0.8, p.accent, a * 0.8);
  glint4(g, c, r * 0.5, rot + 0.3, p.core, a * 0.9);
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
      sliver(g, vo[i], 2 + r * 0.03, 1.2 + r * 0.02, UP, p.core, fade);
    }
  }).then(() => c.done());
};

/** Frost creeping over the ground round `at` for `secs`, then fading. Background. */
const frostFeet = (layer: Layer, at: Pt, p: Palette, secs: number, k = 1, arms = 5): void => {
  const c = canvas(layer);
  const feet = shift(at, 0, -52);
  const rays = Array.from({ length: arms }, (_, i) => ({ d: (i / arms) * TAU + 0.4 * hash(i, 8), len: (46 + 44 * hash(i, 9)) * k }));
  void over(layer, secs, (t) => {
    c.g.clear();
    const fade = 1 - ramp(t, 0.7, 1);
    for (const r of rays) branches(c.g, feet, r.d, r.len, ease.out(ramp(t, 0, 0.6)), p, r.d * 5, 0.9 * fade, 2, 0.4);
  }).then(() => c.done());
};

/** Ice splinters and chunks thrown from a contact, with branching frost reaching along the ground. */
const splinter = (layer: Layer, at: Pt, from: Pt, p: Palette, k: number): void => {
  const body = canvas(layer, false);
  const light = canvas(layer);
  const rnd = seeded(at.x * 3.1 + at.y + 7);
  const back = Math.atan2(from.y - at.y, from.x - at.x);
  const n = Math.max(5, Math.round(7 * k));
  const bits = Array.from({ length: n }, (_, i) => {
    const dir = i < n * 0.6 ? back + (rnd() - 0.5) * 2.6 : rnd() * TAU;
    return { dir, dist: (36 + rnd() * 80) * k, len: (16 + rnd() * 34) * k, wid: (6 + rnd() * 9) * k, seed: i + 1, spin: (rnd() - 0.5) * 1.2, chunk: i % 3 === 0 };
  });
  const stems = Array.from({ length: 5 }, (_, i) => ({ d: (i / 5) * TAU + rnd(), len: (50 + rnd() * 40) * k }));
  void over(layer, 0.8, (t) => {
    body.g.clear();
    light.g.clear();
    const fade = 1 - ramp(t, 0.6, 1);
    for (const b of bits) {
      const pos = polar(at, b.dir, b.dist * ease.out(Math.min(1, t * 1.7)));
      const pt = { x: pos.x, y: pos.y - t * t * 26 };
      const form = ramp(t, 0, 0.3);
      halo(light.g, pt, b.dir + b.spin * t, b.len * 0.8, b.wid, p, form * fade * 0.8);
      if (b.chunk) block(body.g, pt, b.dir + b.spin * t, b.len * 0.9, b.wid * 1.5, p, form, fade, b.seed);
      else drawCrystal(body.g, pt, b.dir + b.spin * t, b.len, b.wid, p, form, fade, { seed: b.seed });
    }
    for (const s of stems) branches(light.g, at, s.d, s.len, ease.out(ramp(t, 0, 0.5)), p, s.d, fade, 2, 0.5);
  }).then(() => {
    body.done();
    light.done();
  });
};

/** Snow thrown up and falling: white flecks and soft blades. */
const snowSpray = (layer: Layer, at: Pt, p: Palette, n: number, k: number): void => {
  void burst(layer, at, n, { color: [p.core, p.accent, 0xffffff], kind: "blade", additive: false, life: [0.5, 0.95], size: [10 * k, 2.5], alpha: 0.9, speed: [90 * k, 300 * k], angle: [UP - 1.1, UP + 1.1], drag: 1.6, gravity: -240, spin: [-8, 8], stretch: 1.2, spread: 18 });
};

/** The big payoff at a contact: a small core flash, ice splinters, a hexagonal plate, glints, thrown shards, snow spray and dust. */
const payoff = (layer: Layer, at: Pt, from: Pt, p: Palette, k: number): void => {
  flash(layer, at, [p.core], 40 * k, 120 * k, 0.14, 1);
  void hexBloom(layer, shift(at, 0, -30), p, 24 * k, 120 * k, 0.55, 0.85, 0.5);
  splinter(layer, at, from, p, k);
  glints(layer, at, p, Math.round(5 + 3 * k), 40 * k, 0.5, 34 * k);
  const back = Math.atan2(from.y - at.y, from.x - at.x);
  sparks(layer, at, Math.round(8 * k), [p.core, p.accent, p.main], [160, 420], { angle: [back - 1.2, back + 1.2], size: [22, 3], life: [0.22, 0.45] });
  void shards(layer, at, p, Math.round(6 * k), [120, 340], [back - 1.5, back + 1.5], 20);
  snowSpray(layer, at, p, Math.round(14 * k), k);
  dustField(layer, at, p, Math.round(26 * k), 44 * k, 1.4, { shape: "snow" });
};

interface IceFlight {
  hover: Pt;
  dir0: number;
  target: Pt;
  delay?: number;
  formSecs: number;
  releaseAt: number;
  flySecs: number;
  len: number;
  wid: number;
  bow: number;
  seed: number;
}

/** One ice block's life up to contact: forms facet by facet, holds quivering with edge light, is thrown with a snow trail. */
const iceFlight = (layer: Layer, p: Palette, o: IceFlight): Promise<void> =>
  flight(layer, p, {
    hover: o.hover,
    dir0: o.dir0,
    target: o.target,
    delay: o.delay ?? 0,
    formSecs: o.formSecs,
    releaseAt: o.releaseAt,
    flySecs: o.flySecs,
    bow: o.bow,
    size: o.len,
    silk: p.accent,
    draw: (g, at, dir, form, sweep) => block(g, at, dir, o.len, o.wid, p, form, 1, o.seed, sweep, 0.25),
    sat: (g, at, form, time) =>
      [0, 1, 2].forEach((i) => {
        const f = ramp(form, 0.15 + i * 0.2, 0.55 + i * 0.2);
        const a0 = o.dir0 + (i - 1) * 1.7 + 0.5 + time * 1.2;
        drawCrystal(g, polar(at, a0, o.len * (0.52 + 0.1 * i) * (0.5 + 0.5 * f), 0.8), a0 + 1, o.len * 0.24, o.wid * 0.3, p, f, 0.9, { seed: o.seed + i + 5 });
      }),
    glow: (g, at, dir, form) => {
      const k = Math.min(1.4, 0.4 + 0.6 * form);
      halo(g, at, dir, o.len * k * 0.8, o.wid, p, k);
    },
    trail: (pt, _dir, ly) => {
      if (Math.random() < 0.75) emit(ly, polar(pt, Math.random() * TAU, o.wid * 0.5), { color: [p.accent, p.core, 0xffffff], kind: "dot", additive: false, life: [0.3, 0.6], size: [6, 1.5], alpha: 0.9, speed: [10, 60], drag: 2, gravity: -90 });
    },
  });

// ---- basic: a block of ice forms on the paw, a breath, a heavy smash ----

const basic = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    const hover = shift(h.from, 30, 34);
    const dir0 = Math.atan2(h.to.y - hover.y, h.to.x - hover.x);
    frostFeet(ctx.layer, h.from, p, 0.9, 0.7, 4);
    await iceFlight(ctx.layer, p, { hover, dir0, target: h.to, formSecs: 0.4, releaseAt: 0.6, flySecs: 0.2, len: 50, wid: 30, bow: 0, seed: 3 + i });
    payoff(ctx.layer, h.to, hover, p, 0.65);
    ctx.onBeat?.(i);
    await wait(ctx.layer, 0.2);
  }
};

// ---- P: Twin Armor: two ice plates form beside Borvik, a frost star turns, the plates clamp on ----

const passive = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const at = ctx.from;
  const body = canvas(ctx.layer, false);
  const light = canvas(ctx.layer);
  const star = shift(at, 0, 14);
  const frame = (s: number, slide: number, fade: number): void => {
    body.g.clear();
    light.g.clear();
    const form = ramp(s, 0, 0.35);
    for (const side of [-1, 1]) {
      const x = at.x + side * lerp(104, 44, ease.inOut(slide));
      const c = { x, y: at.y + 8 + side * 4 };
      const dir = UP + side * (0.35 - 0.25 * slide);
      halo(light.g, c, dir, 46, 24, p, form * fade);
      block(body.g, c, dir, 84, 42, p, form, fade, 11 + (side > 0 ? 1 : 0), slide > 0.9 ? 0.5 : s > 0.4 ? (s * 2) % 1 : undefined, 0.2);
      facetGlints(light.g, c, dir, 84 * form, 42, p, s * 3 + side, 11 + side, fade);
    }
    snowflake(light.g, star, 34 * (0.6 + 0.4 * form), s * 1.6, p, form, fade);
  };
  frostFeet(ctx.layer, at, p, 0.8, 0.6, 4);
  await over(ctx.layer, 0.35, (t) => frame(t * 0.35, 0, 1));
  await over(ctx.layer, 0.25, (t) => frame(0.35 + t * 0.25, t, 1));
  flash(ctx.layer, star, [p.core], 30, 110, 0.14, 0.9);
  glints(ctx.layer, star, p, 7, 52, 0.25, 30);
  void hexBloom(ctx.layer, shift(at, 0, -40), p, 40, 120, 0.5, 0.7, 0.4);
  dustField(ctx.layer, star, p, 16, 50, 1.0, { shape: "snow" });
  await over(ctx.layer, 0.2, (t) => frame(0.6, 1, 1 - t));
  body.done();
  light.done();
};

// ---- Q: Glacier Toss: frost spreads, a glacier chunk forms overhead, tension, the throw, a frostmark crystal is left ----

/** The frostmark crystal hanging over a marked foe, then melting away. Background. */
const frostmark = (layer: Layer, at: Pt, p: Palette): void => {
  const c = canvas(layer);
  void over(layer, 0.8, (t) => {
    c.g.clear();
    const a = Math.min(ramp(t, 0, 0.2), 1 - ramp(t, 0.6, 1));
    snowflake(c.g, shift(at, 0, 70 + Math.sin(t * 6) * 3), 30, t * 1.2, p, ramp(t, 0, 0.35), a);
  }).then(() => c.done());
};

const glacierToss = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    const hover = shift(h.from, 0, 76);
    frostFeet(ctx.layer, h.from, p, 1.1, 1, 6);
    void hexBloom(ctx.layer, shift(h.from, 0, -40), p, 150, 56, 0.8, 0.8, 0.4);
    glints(ctx.layer, hover, p, 5, 60, 0.9, 26);
    await iceFlight(ctx.layer, p, { hover, dir0: UP, target: h.to, formSecs: 0.7, releaseAt: 1.1, flySecs: 0.4, len: 108, wid: 62, bow: h.to.x >= h.from.x ? -70 : 70, seed: 31 + i });
    payoff(ctx.layer, h.to, hover, p, 1);
    frostmark(ctx.layer, h.to, p);
    ctx.onBeat?.(i);
  }
  await wait(ctx.layer, 0.3);
};

// ---- E: Bulwark: frost creeps, heavy slabs rise round the unit one by one and close in, the wall shimmers, then dissolves ----

const bulwark = async (ctx: VfxCtx): Promise<void> => {
  const hops = hopsOf(ctx);
  const p = ctx.palette;
  const at = hops[0]?.to ?? ctx.from;
  const feet = shift(at, 0, -62);
  const rnd = seeded(at.x * 7 + at.y);
  const N = 6;
  const slabs = Array.from({ length: N }, (_, i) => {
    const a = (i / N) * TAU + 0.3;
    return { a, h: 70 + rnd() * 40, lean: (rnd() - 0.5) * 0.3, w: 34 + rnd() * 14, order: i };
  });
  slabs.sort((a, b) => Math.sin(b.a) - Math.sin(a.a));
  slabs.forEach((s, i) => (s.order = i));
  const rays = Array.from({ length: 8 }, (_, i) => ({ d: (i / 8) * TAU + rnd() * 0.3, len: 60 + rnd() * 50, start: 0.05 + rnd() * 0.5 }));
  const BUILD = 1.0;
  const TENSION = 0.15;
  const HOLD = 0.45;
  const FADE = 0.4;
  const body = canvas(ctx.layer, false);
  const light = canvas(ctx.layer);
  const draw = (s: number, fade: number): void => {
    body.g.clear();
    light.g.clear();
    const close = ease.inOut(ramp(s, 0.2, BUILD + TENSION));
    const R = lerp(124, 70, close);
    for (const r of rays) branches(light.g, feet, r.d, r.len, ease.out(ramp(s, r.start, r.start + 0.6)), p, r.d * 5, 0.9 * fade, 2, 0.34);
    for (const sl of slabs) {
      const t0 = 0.2 + sl.order * 0.11;
      const form = ramp(s, t0, t0 + 0.42);
      if (form <= 0) continue;
      const h = sl.h * (0.25 + 0.75 * ease.out(form));
      const shake = s > BUILD ? Math.sin(s * 80 + sl.order) * 1.5 : 0;
      const c = { x: feet.x + Math.cos(sl.a) * R + shake, y: feet.y + Math.sin(sl.a) * R * 0.34 + h * 0.5 };
      const dir = UP + sl.lean * (1 - 0.6 * close);
      halo(light.g, c, dir, h * 0.6, sl.w, p, (0.5 + 0.4 * close) * fade * form);
      block(body.g, c, dir, h, sl.w, p, form, 0.95 * fade, 40 + sl.order, s > BUILD ? ((s - BUILD) * 1.4 + sl.order * 0.13) % 1 : undefined, 0.3);
      if (form > 0.9) drawCrystal(body.g, { x: c.x + (Math.cos(sl.a) > 0 ? 18 : -18), y: c.y - h * 0.5 + 6 }, UP - sl.lean * 2 + (Math.cos(sl.a) > 0 ? 0.4 : -0.4), h * 0.4, sl.w * 0.5, p, 1, 0.9 * fade, { seed: 60 + sl.order });
      if (s > BUILD + TENSION) facetGlints(light.g, c, dir, h, sl.w, p, s + sl.order, sl.order, fade);
    }
  };
  void hexBloom(ctx.layer, feet, p, 230, 90, 0.7, 0.7, 0.34);
  void over(ctx.layer, BUILD, () => {
    const a = Math.random() * TAU;
    emit(ctx.layer, polar(feet, a, 100, 0.34), { color: [p.accent, p.core], kind: "blade", life: [0.5, 0.8], size: [11, 2], alpha: 0.9, speed: [30, 80], angle: [UP - 0.2, UP + 0.2], drag: 0.6, rotation: UP });
  });
  await over(ctx.layer, BUILD + TENSION, (t) => draw(t * (BUILD + TENSION), 1));
  // release: the wall closes, one beat per hop
  flash(ctx.layer, at, [p.core], 50, 170, 0.2, 0.85);
  void hexBloom(ctx.layer, at, p, 240, 60, 0.5, 0.9, 0.9, 0.5);
  void hexBloom(ctx.layer, feet, p, 40, 230, 0.7, 0.6, 0.34);
  glints(ctx.layer, at, p, 10, 90, 0.35, 36);
  hops.forEach((_h, i) => ctx.onBeat?.(i));
  void (async (): Promise<void> => {
    const t0 = BUILD + TENSION;
    await over(ctx.layer, HOLD, (t) => {
      draw(t0 + t * HOLD, 1);
      if (Math.random() < 0.15) glints(ctx.layer, shift(feet, (Math.random() - 0.5) * 170, 30 + Math.random() * 90), p, 1, 4, 0.05, 28);
    });
    for (const sl of slabs) dustField(ctx.layer, { x: feet.x + Math.cos(sl.a) * 70, y: feet.y + Math.sin(sl.a) * 24 + sl.h * 0.5 }, p, 9, 18, 1.2, { shape: "snow" });
    glints(ctx.layer, at, p, 8, 90, 0.4, 30);
    await over(ctx.layer, FADE, (t) => draw(t0 + HOLD, 1 - t));
    body.done();
    light.done();
  })();
  await wait(ctx.layer, 0.3);
};

// ---- redirect: an ice mirror forms at the ally and catches the hit, then the shared reflect motif bends it to Borvik ----

const redirect = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const ally = ctx.to[0] ?? hops[i].to;
    const borvik = ctx.from;
    if (dist(ally, borvik) < 20) {
      flash(ctx.layer, borvik, [p.core], 40, 130, 0.16, 1);
      splinter(ctx.layer, borvik, shift(borvik, 0, 60), p, 0.8);
      glints(ctx.layer, borvik, p, 5, 40, 0.3, 30);
    } else {
      const dir = Math.atan2(borvik.y - ally.y, borvik.x - ally.x);
      const body = canvas(ctx.layer, false);
      const light = canvas(ctx.layer);
      await over(ctx.layer, 0.4, (t) => {
        body.g.clear();
        light.g.clear();
        const c = polar(ally, dir, 34);
        const form = ramp(t, 0, 0.8);
        halo(light.g, c, dir + UP, 52, 24, p, 0.4 + 0.5 * t);
        block(body.g, c, dir + UP, 80, 34, p, form, 1 - ramp(t, 0.85, 1) * 0.5, 77, t > 0.5 ? (t - 0.5) * 2 : undefined, 0.2);
        drawCrystal(body.g, polar(c, dir + UP + 0.7, 40), dir + UP + 0.5, 28, 10, p, ramp(t, 0.2, 0.9), 0.9, { seed: 78 });
        facetGlints(light.g, c, dir + UP, 80 * form, 34, p, t * 2, 77, 1.2);
      });
      body.done();
      light.done();
      flash(ctx.layer, ally, [p.core], 40, 130, 0.16, 1);
      glints(ctx.layer, polar(ally, dir, 34), p, 5, 36, 0.12, 36);
      await wait(ctx.layer, 0.08);
      await reflectBack(ctx.layer, ally, borvik, p, 1.2);
      payoff(ctx.layer, borvik, ally, p, 0.8);
    }
    ctx.onBeat?.(i);
  }
  await wait(ctx.layer, 0.25);
};

// ---- R: Avalanche: frost spreads, a huge slab is raised overhead, held, slammed; a crack races to every foe and spikes erupt ----

const avalanche = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const k = ctx.power;
  const hops = hopsOf(ctx);
  const home = shift(ctx.from, 0, 40);
  const top = shift(ctx.from, 0, 150);
  const FORM = 0.95;
  const HOLD = 0.5;
  // caster: a hexagonal plate closes on the ground, frost creeps out, snow is pulled in
  void hexBloom(ctx.layer, shift(ctx.from, 0, -40), p, 270, 70, 1.1, 0.8, 0.4);
  void hexBloom(ctx.layer, shift(ctx.from, 0, -40), p, 180, 40, 1.4, 0.55, 0.4, 0.9);
  frostFeet(ctx.layer, ctx.from, p, 1.7, 1.7, 8);
  void over(ctx.layer, FORM + HOLD - 0.2, (t) => {
    for (let j = 0; j < 3; j++) {
      const a = Math.random() * TAU;
      const r = 150 * (1.2 - t * 0.5);
      emit(ctx.layer, polar(home, a, r), { color: [p.accent, p.core, p.main], kind: "blade", life: [0.22, 0.3], size: [14, 2], alpha: 1, speed: [r * 3.6, r * 4.2], angle: [a + Math.PI, a + Math.PI], rotation: a });
    }
  });
  glints(ctx.layer, top, p, 12, 90, FORM + HOLD - 0.2, 32);
  const body = canvas(ctx.layer, false);
  const light = canvas(ctx.layer);
  const sat = [0, 1, 2, 3].map((i) => ({ a: i * 1.7 + 0.4, r: 120 + 20 * hash(i, 3), l: 56 + 20 * hash(i, 4) }));
  const slab = (time: number, form: number, at: Pt, sweep: number | undefined): void => {
    body.g.clear();
    light.g.clear();
    halo(light.g, at, UP + 1.3, 130 * (0.4 + 0.6 * form), 70, p, (0.4 + 0.6 * form) * (1 + (sweep ?? 0)));
    block(body.g, at, UP + 1.25 - (1 - form) * 0.6, 220, 100, p, form, 1, 91, sweep, 0.2);
    sat.forEach((s, i) => {
      const f = ramp(form, 0.1 + i * 0.15, 0.6 + i * 0.12);
      block(body.g, polar(at, s.a + time * 0.8, s.r * (0.5 + 0.5 * f), 0.7), s.a + 1.2, s.l, s.l * 0.5, p, f, 0.95, 92 + i);
    });
    facetGlints(light.g, at, UP + 1.25, 220 * form, 100, p, time * 2, 91, 1.2);
  };
  await over(ctx.layer, FORM, (t) => slab(t, t, shift(top, 0, Math.sin(t * 5) * 3), undefined));
  await over(ctx.layer, HOLD, (t) => slab(1 + t, 1, shift(top, Math.sin(t * 90) * 3 * t, Math.sin(t * 5 + 5) * 3), (t * 1.6) % 1));
  await over(ctx.layer, 0.12, (t) => slab(2, 1, shift(top, 0, -ease.in(t) * 110), undefined));
  body.done();
  light.done();
  // the slam: the slab bursts on the ground in front of Borvik
  const hit = shift(ctx.from, 0, 40);
  flash(ctx.layer, hit, [p.core], 80 * k, 260 * k, 0.24, 1);
  void hexBloom(ctx.layer, shift(ctx.from, 0, -40), p, 40, 300, 0.7, 0.9, 0.4);
  splinter(ctx.layer, hit, shift(hit, 0, 140), p, 1.3);
  glints(ctx.layer, hit, p, 12, 100, 0.4, 44);
  snowSpray(ctx.layer, hit, p, 28, 1.4);
  dustField(ctx.layer, hit, p, 40, 90, 1.6, { shape: "snow" });
  // the wave: a crack races to each foe in engine order, spikes erupt under it
  await Promise.all(
    hops.map(async (h, i) => {
      await wait(ctx.layer, 0.04 + i * 0.12);
      const foot = shift(h.to, 0, -34);
      const crack = canvas(ctx.layer);
      const rnd = seeded(i * 7 + h.to.x);
      const pts: Pt[] = Array.from({ length: 12 }, (_, s) => {
        const u = s / 11;
        return { x: lerp(ctx.from.x, foot.x, u) + (s > 0 && s < 11 ? (rnd() - 0.5) * 22 : 0), y: lerp(ctx.from.y - 40, foot.y, u) + (s > 0 && s < 11 ? (rnd() - 0.5) * 8 : 0) };
      });
      await over(ctx.layer, 0.24, (t) => {
        crack.g.clear();
        const upto = Math.max(1, Math.floor(pts.length * ease.in(t)));
        for (let s = 1; s < upto; s++) {
          line(crack.g, pts[s - 1], pts[s], 1.2, p.accent, 0.9);
          line(crack.g, pts[s - 1], pts[s], 3, p.main, 0.25);
          if (s % 3 === 0) line(crack.g, pts[s], polar(pts[s], UP + (s % 2 ? 0.8 : -0.8), 12 + rnd() * 10), 0.8, p.core, 0.7);
        }
        glint4(crack.g, pts[upto - 1], 12 * k, 0.2, p.core, 0.9);
      });
      crack.done();
      const spk = Array.from({ length: 5 }, (_, j) => ({ dx: (j - 2) * 26 + (hash(i, j) - 0.5) * 14, h: (j === 2 ? 156 : 96 + hash(i, j + 3) * 44) * 0.85 * (0.8 + 0.2 * k), w: 28 + hash(i, j + 5) * 12, lean: (hash(i, j + 7) - 0.5) * 0.4, d: j * 0.04, seed: 120 + i * 7 + j }));
      const sb = canvas(ctx.layer, false);
      const sl = canvas(ctx.layer);
      const LIFE = 0.95;
      void over(ctx.layer, LIFE, (t) => {
        sb.g.clear();
        sl.g.clear();
        const fade = 1 - ramp(t, 0.72, 1);
        for (const s of spk) {
          const rise = ease.out(ramp(t, s.d, s.d + 0.26));
          const c = { x: foot.x + s.dx, y: foot.y + (s.h * (0.2 + 0.8 * rise)) / 2 };
          halo(sl.g, c, UP + s.lean, s.h * 0.5 * rise, s.w, p, rise * fade * 0.8);
          drawCrystal(sb.g, c, UP + s.lean, s.h, s.w, p, rise, fade, { seed: s.seed, sweep: t > 0.4 ? (t - 0.4) * 1.5 : undefined });
        }
      }).then(() => {
        sb.done();
        sl.done();
        dustField(ctx.layer, shift(foot, 0, 70), p, 14, 50, 1.1, { shape: "snow" });
      });
      await wait(ctx.layer, 0.16);
      flash(ctx.layer, h.to, [p.core], 50 * k, 150 * k, 0.16, 1);
      void hexBloom(ctx.layer, foot, p, 30, 130 * k, 0.55, 0.85, 0.4);
      splinter(ctx.layer, shift(h.to, 0, -10), ctx.from, p, 0.9 * k);
      snowSpray(ctx.layer, h.to, p, 12, 1);
      glints(ctx.layer, h.to, p, 6, 44, 0.4, 34);
      ctx.onBeat?.(i);
    }),
  );
  await wait(ctx.layer, 0.3);
};

const install = (): void => {
  registerSkillVfx(basicKey("borvik"), basic);
  registerSkillVfx(skillKey("borvik", "p"), passive, "Song Giáp");
  registerSkillVfx(skillKey("borvik", "q"), glacierToss);
  registerSkillVfx(skillKey("borvik", "e"), bulwark);
  registerSkillVfx(KEY_REDIRECT, redirect, "Chuyển đòn (E)");
  registerSkillVfx(skillKey("borvik", "r"), avalanche);
};

defineVariant("borvik-cinematic", "borvik", "Bản cũ: ném băng và tuyết lở", install);
VARIANTS.get("borvik-v1")?.install();
