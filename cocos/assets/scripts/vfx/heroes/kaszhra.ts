// VFX of Kaszhra, the Leaf Reaper: "Cinematic Crystal" in the material of leaves and claws (docs/VFX.md, "Phong cách chốt"). Every
// skill plays four readable phases: leaves gather and form a blade part by part (anticipation), a held beat of tension (quiver, edge
// light running along the leaves), a clean release (a thin pounce streak), a big payoff of two crossed claw traces and scattered
// leaves, then slow-falling leaves and pollen (aftermath). Flat cel leaves in 3 tones with a midrib, veins, a thin bright rim and an
// inner glint. No weapon is drawn, only the traces of her two scythe claws (always exactly two cuts, never more) and leaves.
// No expanding circles: the isolation is a cold cage of standing leaves closing in, light is star glints, edge sweeps and flickering
// pollen, ground growth is branching veins. Status marks (Isolated, Stealth) and the dodge are the caller's, not drawn here.
// Icons: basic = two quick claw cuts (X) behind a leaf streak; P = p-isolated-prey (leaves close round the prey like a cage);
// Q = q-leaf-reap (a crescent of leaves crosses the board, then one big claw slash); E = e-pounce (a high leap as a leaf streak,
// two crossed claw cuts on landing); R = r-leaf-veil (a leaf whirl wraps her, a veil closes, bursts into falling leaves).
//
// Timings (seconds, speed 1): basic ~1.0, P ~0.8, Q ~1.8, E ~2.0, R ~3.0 (promise ~2.7, the stealth leaves keep rising behind it).
// onBeat fires on each landing / cage lock / veil burst.
import type { Graphics } from "cc";
import { bent, clamp, ease, emit, fly, flash, lerp, lob, oppositeOf, over, polar, shift, TAU, tint, UP, wait } from "../helpers";
import { canvas, col, softBeam } from "../kit";
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import { taper } from "../shape";
import type { Hop, Palette, Pt, VfxCtx } from "../types";

/** The real hits (engine order), else one per target. */
const hitsOf = (ctx: VfxCtx): Hop[] => ctx.hops ?? ctx.to.map((to) => ({ from: ctx.from, to, kind: "damage" as const }));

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

// ---- Kaszhra forms ----

/** The palette turned cold (the isolation): green washed toward the pale core. */
const coldOf = (p: Palette): Palette => ({ ...p, main: tint(p.main, p.core, 0.4), deep: tint(p.deep, p.main, 0.35) });
/** Darker and lighter leaf greens, so a group of leaves is never one flat tone. */
const leafTone = (p: Palette, i: number): Palette => (i % 3 === 0 ? p : i % 3 === 1 ? { ...p, main: tint(p.main, p.deep, 0.35) } : { ...p, main: tint(p.main, p.accent, 0.35) });

interface LeafOpts {
  seed?: number;
  sweep?: number;
}

/**
 * A cel leaf from `at` along `dir`: dark body, main half, lit patch, midrib, veins, thin bright rim, inner glint. It grows with
 * `form` 0..1. Opaque layer.
 */
const drawLeaf = (g: Graphics, at: Pt, dir: number, len0: number, wid0: number, p: Palette, form: number, a = 1, o: LeafOpts = {}): void => {
  if (form <= 0.02 || a <= 0.01) return;
  const seed = o.seed ?? 0;
  const sc = 0.2 + 0.8 * ease.out(clamp(form, 0, 1));
  const len = len0 * sc;
  const wid = wid0 * sc;
  const bend = (hash(seed, 1) - 0.5) * 0.5 * len * 0.5;
  const n = 7;
  const mid: Pt[] = [];
  const L: Pt[] = [];
  const R: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const hw = (wid / 2) * Math.sin(Math.PI * t) ** 0.8;
    const m = polar(polar(at, dir, len * t), dir + UP, bend * Math.sin(Math.PI * t));
    mid.push(m);
    L.push(polar(m, dir + UP, hw));
    R.push(polar(m, dir - UP, hw));
  }
  const rim = [...L, ...R.slice().reverse()];
  const shade = tint(p.main, p.deep, 0.5);
  const lit = tint(p.main, p.accent, 0.55);
  fillPoly(g, rim, shade, 0.95 * a);
  fillPoly(g, [...L, ...mid.slice().reverse()], p.main, 0.95 * ramp(form, 0.2, 0.5) * a);
  fillPoly(g, [L[1], L[2], L[3], L[4], mid[4], mid[2]], lit, 0.9 * ramp(form, 0.4, 0.7) * a);
  line(g, mid[0], mid[n], 0.8, p.core, 0.7 * ramp(form, 0.65, 0.9) * a);
  for (const i of [2, 4]) {
    line(g, mid[i], L[i + 1], 0.6, lit, 0.7 * ramp(form, 0.7, 0.95) * a);
    line(g, mid[i], R[i + 1], 0.6, tint(p.main, p.core, 0.3), 0.6 * ramp(form, 0.7, 0.95) * a);
  }
  outline(g, rim, 0.9, tint(p.main, p.core, 0.7), 0.85 * a);
  sliver(g, L[n - 2], 3, 1.4, dir, p.core, ramp(form, 0.8, 1) * a);
  if (o.sweep !== undefined && form > 0.9) edgeLight(g, rim, o.sweep * 1.2, p, a);
};

/** Leaves thrown from a contact that tumble, drift and fade (a background cloud of real leaves, not particles). */
const leafBurst = (layer: Layer, at: Pt, from: Pt, p: Palette, k: number): void => {
  const body = canvas(layer, false);
  const back = Math.atan2(from.y - at.y, from.x - at.x);
  const n = Math.max(6, Math.round(9 * k));
  const bits = Array.from({ length: n }, (_, i) => ({ dir: i < n * 0.6 ? back + (hash(i, 1) - 0.5) * 2.6 : hash(i, 2) * TAU, dist: (36 + hash(i, 3) * 80) * k, len: (18 + hash(i, 4) * 18) * k, spin: (hash(i, 5) - 0.5) * 8, seed: i + 1 }));
  void over(layer, 0.85, (t) => {
    body.g.clear();
    const fade = 1 - ramp(t, 0.6, 1);
    for (const b of bits) {
      const pos = polar(at, b.dir, b.dist * ease.out(Math.min(1, t * 1.6)));
      const pt = { x: pos.x + Math.sin(t * 7 + b.seed) * 4, y: pos.y - t * t * 50 };
      drawLeaf(body.g, pt, b.dir + b.spin * t, b.len, b.len * 0.45, leafTone(p, b.seed), ramp(t, 0, 0.25), fade, { seed: b.seed });
    }
  }).then(() => body.done());
};

/**
 * One claw trace: a thin crescent swung from one end to the other through `at` along `ang`, widest toward its head, in dark body,
 * main, cream strip and a 1 px white core, with a star glint on the head. It then thins out from the tail. Resolves when swung.
 */
const clawCut = async (layer: Layer, at: Pt, ang: number, len: number, bow: number, p: Palette, secs: number, delay = 0): Promise<void> => {
  if (delay > 0) await wait(layer, delay);
  const body = canvas(layer, false);
  const light = canvas(layer);
  const a0 = polar(at, ang + Math.PI, len / 2);
  const a1 = polar(at, ang, len / 2);
  const nrm = ang + UP;
  const centre = (u: number): Pt => polar({ x: lerp(a0.x, a1.x, u), y: lerp(a0.y, a1.y, u) }, nrm, bow * Math.sin(Math.PI * u));
  const draw = (prog: number, fade: number): void => {
    body.g.clear();
    light.g.clear();
    const head = Math.min(1, prog);
    const tail = Math.max(0, prog - 0.7);
    if (head - tail < 0.02) return;
    const mid: Pt[] = [];
    const L: Pt[][] = [[], [], []];
    const R: Pt[][] = [[], [], []];
    const n = 16;
    for (let k = 0; k <= n; k++) {
      const u = lerp(tail, head, k / n);
      const c = centre(u);
      const hw = len * 0.07 * Math.sin(Math.PI * u) ** 0.7 * (0.25 + 0.75 * (k / n));
      mid.push(c);
      [1, 0.6, 0.3].forEach((f, j) => {
        L[j].push(polar(c, nrm, hw * f));
        R[j].push(polar(c, nrm, -hw * 0.3 * f));
      });
    }
    fillPoly(body.g, [...L[0], ...R[0].slice().reverse()], p.deep, 0.92 * fade);
    fillPoly(body.g, [...L[1], ...R[1].slice().reverse()], p.main, 0.95 * fade);
    fillPoly(body.g, [...L[2], ...R[2].slice().reverse()], p.accent, 0.9 * fade);
    for (let k = 1; k < L[0].length; k++) {
      line(body.g, L[0][k - 1], L[0][k], 0.9, tint(p.main, p.core, 0.6), 0.85 * fade);
      line(light.g, mid[k - 1], mid[k], 1, p.core, 0.95 * fade * (k / n));
    }
    const tip = mid[mid.length - 1];
    glint4(light.g, tip, len * 0.2 * fade * (prog < 1 ? 1 : Math.max(0, 1 - (prog - 1) * 3)), ang + 0.3, p.core, 0.95);
    halo(light.g, tip, ang, len * 0.25, 10, p, 0.5 * fade);
  };
  await over(layer, secs, (t) => draw(ease.out(t), 1));
  void over(layer, 0.24, (t) => draw(1 + 0.7 * t, 1 - t * 0.4)).then(() => {
    body.done();
    light.done();
  });
};

/** The two scythe claws: exactly two crossing cuts through `at` (an X), one after the other. Resolves when the second is swung. */
const clawX = async (layer: Layer, at: Pt, dir: number, len: number, p: Palette, k = 1): Promise<void> => {
  void clawCut(layer, at, dir + 0.75, len, len * 0.16, p, 0.12 * k);
  await wait(layer, 0.06);
  await clawCut(layer, at, dir - 0.75, len, -len * 0.16, p, 0.12 * k);
};

/** The payoff at a contact: a core flash, leaves scattered, star glints, falling leaves and rising pollen. */
const payoff = (layer: Layer, at: Pt, from: Pt, p: Palette, k: number): void => {
  flash(layer, at, [p.core], 30 * k, 100 * k, 0.14, 0.9);
  leafBurst(layer, at, from, p, k);
  glints(layer, at, p, Math.round(4 + 3 * k), 38 * k, 0.45, 32 * k);
  dustField(layer, at, p, Math.round(14 * k), 40 * k, 1.5, { shape: "leaf", sink: 36, colors: [p.main, p.accent, p.core] });
  dustField(layer, at, p, Math.round(14 * k), 40 * k, 1.3, { shape: "diamond", sink: -10, colors: [p.accent, p.core] });
};

/** A thin pounce streak behind a head moving along `pts`: three hair-thin lines and a faint wake. Additive layer. */
const streak = (g: Graphics, pts: Pt[], p: Palette, w: number): void => {
  if (pts.length < 2) return;
  taper(g, pts, 0, w, col(p.main, 0.25));
  taper(g, pts, 0, w * 0.5, col(p.accent, 0.5));
  taper(g, pts, 0, w * 0.14, col(p.core, 0.95));
  for (const off of [-w * 0.7, w * 0.7]) line(g, pts[0], shift(pts[pts.length - 1], 0, off), 0.7, p.core, 0.35);
};

interface LeafFlight {
  hover: Pt;
  dir0: number;
  target: Pt;
  formSecs: number;
  releaseAt: number;
  flySecs: number;
  len: number;
  wid: number;
  bow: number;
  seed: number;
}

/** A blade of leaves: leaves swirl in and build it, it holds with edge light running along it, then is released as a thin streak. */
const leafFlight = (layer: Layer, p: Palette, o: LeafFlight): Promise<void> =>
  flight(layer, p, {
    hover: o.hover,
    dir0: o.dir0,
    target: o.target,
    delay: 0,
    formSecs: o.formSecs,
    releaseAt: o.releaseAt,
    flySecs: o.flySecs,
    bow: o.bow,
    size: o.len,
    silk: p.accent,
    draw: (g, at, dir, form, sweep) => drawLeaf(g, at, dir, o.len, o.wid, p, form, 1, { seed: o.seed, sweep }),
    sat: (g, at, form, time) =>
      [0, 1, 2, 3].forEach((i) => {
        const f = ramp(form, 0.1 + i * 0.16, 0.5 + i * 0.16);
        const a0 = o.dir0 + i * 1.6 + time * 2;
        drawLeaf(g, polar(at, a0, o.len * (0.8 - 0.3 * f), 0.8), a0 + 2.4, o.len * 0.45, o.wid * 0.5, leafTone(p, i), f, 0.95, { seed: o.seed + i + 5 });
      }),
    glow: (g, at, dir, form) => {
      const k = Math.min(1.4, 0.4 + 0.6 * form);
      halo(g, at, dir, o.len * 0.8 * k, o.wid, p, k);
    },
    trail: (pt, dir, ly) => {
      if (Math.random() < 0.6) emit(ly, polar(pt, Math.random() * TAU, o.wid * 0.4), { color: [p.accent, p.core, p.main], kind: "blade", additive: false, life: [0.3, 0.5], size: [11, 4], alpha: 0.9, speed: [10, 50], angle: [dir + Math.PI - 0.8, dir + Math.PI + 0.8], spin: [-10, 10], drag: 2, gravity: -60, stretch: 1.3 });
    },
  });

/** Branching veins of light creeping over the ground round `at` for `secs`, with a leaf at each tip. Background. */
const veins = (layer: Layer, at: Pt, p: Palette, secs: number, k = 1, arms = 6): void => {
  const c = canvas(layer);
  const feet = shift(at, 0, -52);
  const rays = Array.from({ length: arms }, (_, i) => ({ d: (i / arms) * TAU + 0.4 * hash(i, 8), len: (46 + 44 * hash(i, 9)) * k }));
  const tip = (g: Graphics, q: Pt, dir: number, size: number, a: number): void => sliver(g, q, 4 + size * 1.6, 1.4 + size * 0.4, dir, p.accent, a * 0.9);
  void over(layer, secs, (t) => {
    c.g.clear();
    const fade = 1 - ramp(t, 0.7, 1);
    for (const r of rays) branches(c.g, feet, r.d, r.len, ease.out(ramp(t, 0, 0.6)), p, r.d * 5, 0.9 * fade, 2, 0.4, tip);
  }).then(() => c.done());
};

// ---- basic: leaves swirl into a thin blade, it trembles, streaks to the foe, two claw cuts (an X) ----

const basic = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const hits = hitsOf(ctx);
  for (let i = 0; i < hits.length; i++) {
    const h = hits[i];
    const hover = shift(h.from, 24, 38);
    const dir0 = Math.atan2(h.to.y - hover.y, h.to.x - hover.x);
    veins(ctx.layer, h.from, p, 0.8, 0.6, 4);
    await leafFlight(ctx.layer, p, { hover, dir0, target: h.to, formSecs: 0.35, releaseAt: 0.55, flySecs: 0.15, len: 44, wid: 15, bow: 0, seed: 3 + i });
    await clawX(ctx.layer, h.to, dir0, 70, p);
    payoff(ctx.layer, h.to, hover, p, 0.65);
    ctx.onBeat?.(i);
    await wait(ctx.layer, 0.2);
  }
};

// ---- P: Isolated Prey: standing leaves rise round the prey and close in like a cold cage ----

const isolatedPrey = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const cold = coldOf(p);
  const prey = ctx.to[0] ?? oppositeOf(ctx);
  const feet = shift(prey, 0, -56);
  const N = 6;
  const bars = Array.from({ length: N }, (_, i) => ({ a: (i / N) * TAU + 0.4, h: 96 + 26 * hash(i, 1), w: 30 + 8 * hash(i, 2), i }));
  bars.sort((a, b) => Math.sin(b.a) - Math.sin(a.a));
  const body = canvas(ctx.layer, false);
  const light = canvas(ctx.layer);
  const draw = (rise: number, close: number, sweep: number | undefined, fade: number, time: number): void => {
    body.g.clear();
    light.g.clear();
    const R = lerp(92, 46, close);
    halo(light.g, shift(prey, 0, 30), UP, 70 * rise, 36, cold, (0.3 + 0.6 * close) * fade);
    bars.forEach((b, k) => {
      const f = ramp(rise, k * 0.08, k * 0.08 + 0.5);
      if (f <= 0) return;
      const base = { x: feet.x + Math.cos(b.a) * R, y: feet.y + Math.sin(b.a) * R * 0.34 };
      const dir = UP - Math.cos(b.a) * lerp(0.5, -0.05, close);
      drawLeaf(body.g, base, dir, b.h, b.w, cold, f, 0.95 * fade, { seed: b.i + 3, sweep: sweep === undefined ? undefined : (sweep + k * 0.1) % 1.2 });
      glint4(light.g, polar(base, dir, b.h * f), 12 * Math.max(0, Math.sin(time * 9 + k * 1.7)) ** 4, 0.2, p.core, 0.9 * fade);
    });
  };
  veins(ctx.layer, prey, cold, 0.8, 0.7, 5);
  await over(ctx.layer, 0.3, (t) => draw(t, 0, undefined, 1, t));
  await over(ctx.layer, 0.2, (t) => draw(1, ease.inOut(t), t * 1.4, 1, 1 + t));
  // lock: the cage snaps shut
  flash(ctx.layer, prey, [p.core], 24, 90, 0.16, 0.85);
  glints(ctx.layer, prey, p, 7, 50, 0.25, 32, [p.core, p.accent]);
  dustField(ctx.layer, prey, p, 12, 44, 1.0, { shape: "diamond", sink: 20, colors: [p.core, p.accent] });
  hitsOf(ctx).forEach((_h, i) => ctx.onBeat?.(i));
  await over(ctx.layer, 0.2, (t) => draw(1, 1, undefined, 1 - t, 2));
  body.done();
  light.done();
};

// ---- Q: Leaf Reap: leaves gather into a crescent blade, it trembles, crosses the board in a curve, one big claw slash ----

/** A crescent of five leaves round `at` (head toward `dir`), forming one leaf after another, with a thin arc line joining them. */
const crescentOfLeaves = (g: Graphics, at: Pt, dir: number, R: number, p: Palette, form: number, a: number, sweep: number | undefined): void => {
  const centre = polar(at, dir + Math.PI, R * 0.55);
  const pts: Pt[] = [];
  for (let i = 0; i < 5; i++) {
    const ang = dir + (i - 2) * 0.5;
    const pos = polar(centre, ang, R);
    pts.push(pos);
    drawLeaf(g, pos, ang + UP + (i < 2 ? 0.2 : i > 2 ? -0.2 : 0), (i === 2 ? 40 : 30) * (1 - Math.abs(i - 2) * 0.1), 15, leafTone(p, i), ramp(form, i * 0.12, i * 0.12 + 0.5), a, { seed: i + 7, sweep: sweep === undefined ? undefined : (sweep + i * 0.08) % 1.2 });
  }
  for (let i = 1; i < 5; i++) line(g, pts[i - 1], pts[i], 0.9, p.core, 0.6 * ramp(form, 0.6, 1) * a);
};

const leafReap = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const hits = hitsOf(ctx);
  for (let i = 0; i < hits.length; i++) {
    const h = hits[i];
    const hover = shift(h.from, 0, 74);
    const dir0 = Math.atan2(h.to.y - hover.y, h.to.x - hover.x);
    veins(ctx.layer, h.from, p, 1.0, 1, 7);
    glints(ctx.layer, hover, p, 5, 60, 0.8, 26, [p.core, p.accent]);
    const body = canvas(ctx.layer, false);
    const light = canvas(ctx.layer);
    // anticipation + tension: five leaves form the crescent, it trembles with light running along its leaves
    await over(ctx.layer, 0.6, (t) => {
      body.g.clear();
      light.g.clear();
      const at = shift(hover, 0, Math.sin(t * 5) * 3);
      halo(light.g, at, dir0 + UP, 40 * (0.4 + 0.6 * t), 22, p, 0.4 + 0.6 * t);
      crescentOfLeaves(body.g, at, dir0, 46, p, t, 1, undefined);
    });
    await over(ctx.layer, 0.4, (t) => {
      body.g.clear();
      light.g.clear();
      const at = shift(hover, Math.sin(t * 90) * 2 * t, Math.sin(t * 5 + 5) * 3);
      halo(light.g, at, dir0 + UP, 46, 24, p, 1 + t);
      crescentOfLeaves(body.g, at, dir0, 46, p, 1, 1, (t * 1.6) % 1.2);
      glint4(light.g, polar(at, dir0, 56), 18 * Math.max(0, Math.sin(t * 24)) ** 2 * (0.5 + t), dir0 + 0.3, p.core, 0.95);
    });
    // release: the crescent crosses the board in a curve behind a thin streak of light
    const pts: Pt[] = [];
    glints(ctx.layer, hover, p, 3, 30, 0.1, 40);
    await fly(ctx.layer, bent(hover, h.to, 46), 0.4, (pt, t, d) => {
      body.g.clear();
      light.g.clear();
      pts.push(pt);
      if (pts.length > 16) pts.shift();
      streak(light.g, pts, p, 12);
      crescentOfLeaves(body.g, pt, d, 40 + 8 * t, p, 1, 1, t);
      halo(light.g, pt, d + UP, 40, 22, p, 1.2);
      if (Math.random() < 0.6) emit(ctx.layer, polar(pt, Math.random() * TAU, 14), { color: [p.accent, p.main, p.core], kind: "blade", additive: false, life: [0.3, 0.5], size: [11, 4], alpha: 0.9, speed: [10, 60], spin: [-9, 9], drag: 2, gravity: -60, stretch: 1.3 });
    }, (t) => t * t);
    body.done();
    light.done();
    // the big slash on the enemy: one wide claw trace and a short second one (two claws, never more)
    const dir = Math.atan2(h.to.y - h.from.y, h.to.x - h.from.x);
    void clawCut(ctx.layer, shift(h.to, -4, 6), dir + UP + 1.0, 130, 34, p, 0.14);
    await clawCut(ctx.layer, shift(h.to, 6, -4), dir + UP + 1.35, 84, 20, p, 0.12, 0.06);
    payoff(ctx.layer, h.to, hover, p, 0.95);
    ctx.onBeat?.(i);
  }
  await wait(ctx.layer, 0.3);
};

// ---- E: Pounce: veins and leaves gather as she crouches, tension, a high leap as a streak, two crossed claw cuts on landing ----

const pounce = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const hits = hitsOf(ctx);
  for (let i = 0; i < hits.length; i++) {
    const h = hits[i];
    const home = shift(h.from, 0, 20);
    const dir0 = Math.atan2(h.to.y - h.from.y, h.to.x - h.from.x);
    veins(ctx.layer, h.from, p, 1.0, 1.3, 8);
    dustField(ctx.layer, home, p, 14, 40, 1.0, { shape: "leaf", sink: -30, colors: [p.main, p.accent, p.core] });
    const body = canvas(ctx.layer, false);
    const light = canvas(ctx.layer);
    const ring = (n: number, rise: number, tremble: number, sweep: number | undefined, time: number): void => {
      body.g.clear();
      light.g.clear();
      for (let k = 0; k < n; k++) {
        const f = ramp(rise, k * 0.07, k * 0.07 + 0.45);
        const a0 = (k / n) * TAU + time * 1.5;
        const base = polar(home, a0, 62 * (1 - 0.3 * rise), 0.4);
        drawLeaf(body.g, shift(base, Math.sin(time * 70 + k) * tremble, 0), UP + Math.cos(a0) * -0.45, 40, 15, leafTone(p, k), f, 0.95, { seed: k + 11, sweep: sweep === undefined ? undefined : (sweep + k * 0.1) % 1.2 });
      }
      // the pounce streak: three hair-thin guide lines toward the prey flicker on while she holds
      const g1 = polar(home, dir0, 70);
      const g2 = polar(home, dir0, 130);
      if (rise >= 1) for (const off of [-8, 0, 8]) line(light.g, shift(g1, off, 0), shift(g2, off * 1.6, 0), 0.8, p.core, 0.5 * Math.abs(Math.sin(time * 30 + off)));
      halo(light.g, home, UP, 50 * rise, 36, p, 0.3 + 0.6 * tremble * 0.2 + 0.4 * rise);
    };
    await over(ctx.layer, 0.7, (t) => ring(6, t, 0, undefined, t));
    await over(ctx.layer, 0.3, (t) => ring(6, 1, 1.8 * t, (t * 1.6) % 1.2, 1 + t));
    body.done();
    light.done();
    // the leap: she is a streak of light with leaves along a high arc
    const path = lob(h.from, h.to, 96);
    const sb = canvas(ctx.layer, false);
    const sl = canvas(ctx.layer);
    const pts: Pt[] = [];
    flash(ctx.layer, home, [p.core], 30, 120, 0.14, 0.8);
    glints(ctx.layer, home, p, 5, 40, 0.15, 36);
    await fly(ctx.layer, path, 0.5, (pt, t, d) => {
      sb.g.clear();
      sl.g.clear();
      pts.push(pt);
      if (pts.length > 18) pts.shift();
      streak(sl.g, pts, p, 16);
      drawLeaf(sb.g, pt, d, 38, 14, p, 1, 1, { seed: 3, sweep: t });
      drawLeaf(sb.g, shift(pt, 0, 4), d + 0.5, 24, 10, leafTone(p, 1), 1, 0.9, { seed: 4 });
      halo(sl.g, pt, d, 34, 14, p, 1.2);
      if (Math.random() < 0.7) emit(ctx.layer, polar(pt, Math.random() * TAU, 10), { color: [p.accent, p.main, p.core], kind: "blade", additive: false, life: [0.4, 0.7], size: [12, 4], alpha: 0.9, speed: [10, 60], spin: [-9, 9], drag: 2, gravity: -90, stretch: 1.3 });
    }, ease.inOut);
    sb.done();
    sl.done();
    // landing: two crossed claw cuts, a big payoff of leaves
    await clawX(ctx.layer, h.to, dir0, 110, p, 1.3);
    payoff(ctx.layer, h.to, h.from, p, 1.1);
    glints(ctx.layer, h.to, p, 6, 60, 0.3, 44);
    ctx.onBeat?.(i);
    await wait(ctx.layer, 0.25);
  }
};

// ---- R: Leaf Veil: a leaf whirl wraps her, a veil of standing leaves closes, then bursts into falling leaves; stealth leaves keep rising ----

const leafVeil = async (ctx: VfxCtx): Promise<void> => {
  const { layer, from, palette: p, power } = ctx;
  const k = power;
  const WHIRL = 1.2;
  const SHELL = 0.6;
  const body = canvas(layer, false);
  const light = canvas(layer);
  const N = 16;
  const lv = Array.from({ length: N }, (_, i) => ({ i, a: (i / N) * TAU, r: 120 + 60 * hash(i, 1), h: 40 + 26 * hash(i, 2), w: 16 + 6 * hash(i, 3), lift: 20 + 80 * hash(i, 4), spd: 0.8 + 0.5 * hash(i, 5), order: hash(i, 6) }));
  const centre = shift(from, 0, 10);
  veins(layer, from, p, WHIRL + SHELL, 1.4, 8);
  glints(layer, from, p, 10, 70, WHIRL, 30);
  // phase 1: a whirl of leaves winds in round her, faster and tighter
  const whirl = (s: number, fade: number): void => {
    body.g.clear();
    light.g.clear();
    const u = ease.inOut(ramp(s, 0, WHIRL));
    for (const l of lv) {
      const f = ramp(s, l.order * 0.5, l.order * 0.5 + 0.35);
      const ang = l.a + s * s * 4 * l.spd;
      const pos = polar(centre, ang, l.r * k * 0.8 * (1 - 0.5 * u), 0.55);
      const pt = { x: pos.x, y: pos.y + l.lift * u };
      drawLeaf(body.g, pt, ang + UP + 0.5, 30, 13, leafTone(p, l.i), f, 0.95 * fade, { seed: l.i });
    }
    halo(light.g, centre, UP, 90 * u, 50, p, 0.4 + 0.6 * u);
    glint4(light.g, polar(centre, s * 8, 70 * (1 - 0.4 * u), 0.55), 16 * Math.max(0, Math.sin(s * 22)) ** 3, 0.2, p.core, 0.9);
  };
  await over(layer, WHIRL, (t) => whirl(t * WHIRL, 1));
  // phase 2: the veil: tall leaves stand round her and close over her, light running along their edges
  const veil = (s: number, close: number, sweep: number | undefined, fade: number): void => {
    body.g.clear();
    light.g.clear();
    const R = lerp(86, 30, close);
    halo(light.g, shift(from, 0, 40), UP, 110 * Math.min(1, s * 3), 46, p, (0.5 + 0.6 * close) * fade);
    const order = lv.slice(0, 10).sort((a, b) => Math.sin(b.a) - Math.sin(a.a));
    order.forEach((l, q) => {
      const f = ramp(s, q * 0.03, q * 0.03 + 0.25);
      const base = { x: from.x + Math.cos(l.a) * R, y: from.y - 56 + Math.sin(l.a) * R * 0.34 };
      const dir = UP - Math.cos(l.a) * lerp(0.35, -0.5, close);
      drawLeaf(body.g, base, dir, 120 + 20 * l.order, 38, leafTone(p, l.i), f, 0.95 * fade, { seed: l.i + 30, sweep: sweep === undefined ? undefined : (sweep + q * 0.08) % 1.2 });
      glint4(light.g, polar(base, dir, 120 * f), 14 * Math.max(0, Math.sin(s * 22 + q * 1.7)) ** 4, 0.2, p.core, 0.9 * fade);
    });
  };
  await over(layer, SHELL, (t) => veil(t * SHELL, ease.inOut(ramp(t, 0.2, 1)), t > 0.4 ? ((t - 0.4) * 2) % 1.2 : undefined, 1));
  body.done();
  light.done();
  // phase 3: she is gone: the veil bursts into leaves that spiral outward and fall; stealth leaves keep rising where she hid
  flash(layer, centre, [p.core], 40, 240 * k * 0.7, 0.22, 0.9);
  glints(layer, centre, p, 12, 80 * k, 0.4, 48);
  const fall = canvas(layer, false);
  const fl = lv.map((l, i) => ({ ...l, a0: l.a + 0.4 * i, v: 150 + 220 * hash(i, 7), spin: (hash(i, 8) - 0.5) * 10 }));
  void over(layer, 1.1, (t) => {
    fall.g.clear();
    const a = 1 - ramp(t, 0.55, 1);
    for (const l of fl) {
      const ang = l.a0 + t * 2.4;
      const pos = polar(centre, ang, l.v * k * ease.out(Math.min(1, t * 1.4)), 0.6);
      drawLeaf(fall.g, { x: pos.x + Math.sin(t * 8 + l.i) * 5, y: pos.y - t * t * 90 }, ang + l.spin * t, 30, 13, leafTone(p, l.i), 1, a, { seed: l.i });
    }
  }).then(() => fall.done());
  dustField(layer, centre, p, 26, 90, 1.6, { shape: "leaf", sink: 40, colors: [p.main, p.accent, p.core] });
  dustField(layer, shift(from, 0, 20), p, 22, 50, 1.6, { shape: "leaf", sink: -50, colors: [p.accent, p.core] });
  dustField(layer, centre, p, 20, 70, 1.4, { shape: "diamond", sink: -14, colors: [p.accent, p.core] });
  hitsOf(ctx).forEach((_h, i) => ctx.onBeat?.(i));
  await wait(layer, 0.9);
};

const install = (): void => {
  registerSkillVfx(basicKey("kaszhra"), basic, "Đánh thường");
  registerSkillVfx(skillKey("kaszhra", "p"), isolatedPrey, "Nội tại (Con mồi bị Cô Lập)");
  registerSkillVfx(skillKey("kaszhra", "q"), leafReap, "Leaf Reap (Q)");
  registerSkillVfx(skillKey("kaszhra", "e"), pounce, "Pounce (E)");
  registerSkillVfx(skillKey("kaszhra", "r"), leafVeil, "Leaf Veil (R)");
};

install();
