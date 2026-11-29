// VFX of Malus, the Orchard Warden: "Cinematic Crystal" in the material of an orchard (docs/VFX.md, "Phong cách chốt"). Every skill
// plays four readable phases: leaves, roots and buds gather and grow part by part (anticipation), a held beat of tension (sway,
// quiver, light running along leaf edges and bark), a clean release (travel), a big payoff of blossoms, leaves and pollen, then
// slow-drifting petals (aftermath). Flat cel leaves, petals, bark and apples in 3 tones with a midrib or ridge line, a thin bright
// rim and an inner glint; red only on the apple. No expanding circles: ground marks are blossoms opening flat, light is star glints,
// edge sweeps and flickering pollen, ground growth is branching roots. No weapon drawn.
// Icons: basic = one leaf-light leaf thrown; P = p-harvest (an apple ripening); Q = q-rootgrasp (roots coiling up round the foe);
// E = e-blossom-ward (petals closing round an ally); R = r-orchard-guardian (a tree grows, blooms, bears apples).
//
// Timings (seconds, speed 1): basic ~1.0, P ~0.8, Q ~1.8, E ~2.0 (promise ~1.65, the ward holds and drifts away behind it),
// R ~3.0 (promise ~2.6, the tree holds and fades behind it), guardian ~1.1, apple ~1.2. onBeat fires on each landing / ward close.
import type { Graphics } from "cc";
import { burst, clamp, dist, ease, emit, fly, flash, lerp, lob, over, polar, shift, TAU, tint, UP, wait } from "../helpers";
import { canvas, col, softBeam } from "../kit";
import { registerSkillVfx, basicKey, skillKey } from "../registry";
import { arcPt, seeded, taper } from "../shape";
import type { Hop, Palette, Pt, VfxCtx } from "../types";

/** The one colour outside the palette: the apple itself (docs/VFX.md, palette note of Malus). */
const APPLE = { dark: 0x9c1d1d, body: 0xdc3b2f, light: 0xff8f7a };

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

// ---- Malus forms ----

const KEY_GUARDIAN = "malus_guardian";
const KEY_APPLE = "malus_apple";

/** The palette turned blossom pink: petals take the accent as their body. */
const blossomPalette = (p: Palette): Palette => ({ ...p, core: p.core, main: p.accent, deep: tint(p.accent, p.deep, 0.4), accent: p.core, dust: [p.core, p.core, p.core] });
/** Darker and lighter leaf greens, so a canopy is never one flat tone. */
const leafTone = (p: Palette, i: number): Palette => (i % 3 === 0 ? p : i % 3 === 1 ? { ...p, main: tint(p.main, p.deep, 0.35) } : { ...p, main: tint(p.main, p.dust?.[2] ?? p.core, 0.4) });

const bandArc = (g: Graphics, c: Pt, r: number, a0: number, a1: number, thick: number, color: number, alpha: number, n = 8): void => {
  const pts: Pt[] = [];
  for (let i = 0; i <= n; i++) pts.push(polar(c, lerp(a0, a1, i / n), r));
  for (let i = n; i >= 0; i--) pts.push(polar(c, lerp(a0, a1, i / n), r - thick));
  fillPoly(g, pts, color, alpha);
};

interface LeafOpts {
  seed?: number;
  sweep?: number;
}

/**
 * A cel leaf (or petal) from `at` along `dir`: dark body, main half, lit patch, midrib, veins, thin bright rim, inner glint. It grows
 * with `form` 0..1. Opaque layer.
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
  const lit = tint(p.main, p.dust?.[2] ?? p.core, 0.55);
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

/** A blossom: `n` cel petals round `at` opening with `open` 0..1 (flattened by `sq` for the ground), pale centre, gold stamens. */
const blossom = (g: Graphics, at: Pt, r: number, open: number, rot: number, p: Palette, a = 1, sq = 1, n = 5): void => {
  if (open <= 0.03) return;
  const pink = blossomPalette(p);
  for (let i = 0; i < n; i++) {
    const ang = rot + (i / n) * TAU;
    const base = polar(at, ang, r * 0.1, sq);
    const tip = polar(at, ang, r * open, sq);
    drawLeaf(g, base, Math.atan2(tip.y - base.y, tip.x - base.x), Math.hypot(tip.x - base.x, tip.y - base.y), r * 0.7 * open * (0.5 + 0.5 * sq), pink, 1, a, { seed: i + rot * 3 });
  }
  const gold = p.dust?.[0] ?? p.core;
  for (let i = 0; i < 4; i++) {
    const e = polar(at, rot + i * 1.6, r * 0.22 * open, sq);
    line(g, at, e, 0.8, gold, 0.9 * a);
    sliver(g, e, 1.6, 1.2, UP, gold, a);
  }
  sliver(g, at, r * 0.18 * open, r * 0.12 * open, UP, p.core, a);
};

/** A cel apple, `ripe` 0 (green) to 1 (red): dark body, lit patch, shade band, thin rim, star glint, stem and a leaf. */
const apple = (g: Graphics, at: Pt, r: number, p: Palette, ripe = 1, a = 1): void => {
  if (r < 1 || a <= 0.01) return;
  const dark = tint(p.main, APPLE.dark, ripe);
  const body = tint(p.main, APPLE.body, ripe);
  const light = tint(p.dust?.[2] ?? p.main, APPLE.light, ripe);
  g.fillColor = col(dark, a);
  g.circle(at.x, at.y, r);
  g.fill();
  g.fillColor = col(body, a);
  g.circle(at.x - r * 0.06, at.y + r * 0.06, r * 0.88);
  g.fill();
  g.fillColor = col(light, 0.85 * a);
  g.circle(at.x - r * 0.34, at.y + r * 0.34, r * 0.3);
  g.fill();
  bandArc(g, at, r * 0.96, -1.9, -0.3, r * 0.22, dark, 0.7 * a);
  g.lineWidth = 0.9;
  g.strokeColor = col(tint(body, p.core, 0.5), 0.9 * a);
  g.circle(at.x, at.y, r);
  g.stroke();
  glint4(g, { x: at.x - r * 0.42, y: at.y + r * 0.44 }, r * 0.5, 0.1, p.core, 0.95 * a);
  line(g, { x: at.x, y: at.y + r * 0.85 }, { x: at.x + r * 0.14, y: at.y + r * 1.4 }, 1.6, tint(p.deep, p.main, 0.2), a);
  drawLeaf(g, { x: at.x + r * 0.1, y: at.y + r * 1.15 }, 0.5, r * 0.95, r * 0.42, p, 1, a, { seed: 4 });
};

/** Bark: a tapered stem (thick end first) in dark body, mid tone, a lit strip, and a thin ridge line. Opaque layer. */
const bark = (g: Graphics, pts: Pt[], w0: number, w1: number, p: Palette, a: number): void => {
  if (pts.length < 2 || a <= 0.01) return;
  taper(g, pts, w0, w1, col(p.deep, 0.95 * a));
  taper(g, pts.map((q) => ({ x: q.x - w0 * 0.1, y: q.y + w0 * 0.08 })), w0 * 0.65, w1 * 0.6, col(tint(p.deep, p.main, 0.35), 0.95 * a));
  taper(g, pts.map((q) => ({ x: q.x - w0 * 0.22, y: q.y + w0 * 0.16 })), w0 * 0.2, w1 * 0.18, col(tint(p.deep, p.core, 0.5), 0.9 * a));
  for (let i = 1; i < pts.length; i++) line(g, pts[i - 1], pts[i], 0.7, p.core, 0.45 * a);
};

/** A bright segment running along a path: `at` 0..1.2 is its head. */
const runLight = (g: Graphics, pts: Pt[], at: number, p: Palette, a: number): void => {
  const head = at * (pts.length - 1);
  for (let k = 0; k < 6; k++) {
    const i = Math.floor(head - k);
    if (i >= 1 && i < pts.length) line(g, pts[i - 1], pts[i], 1.8 - k * 0.25, p.core, (1 - k / 6) * a);
  }
};

/** Leaves, petals and bits of bark thrown from a contact that tumble, drift and fade, with a blossom opening flat on the ground. */
const leafBurst = (layer: Layer, at: Pt, from: Pt, p: Palette, k: number): void => {
  const body = canvas(layer, false);
  const rnd = seeded(at.x * 3.1 + at.y + 5);
  const back = Math.atan2(from.y - at.y, from.x - at.x);
  const pink = blossomPalette(p);
  const n = Math.max(6, Math.round(9 * k));
  const bits = Array.from({ length: n }, (_, i) => ({ dir: i < n * 0.6 ? back + (rnd() - 0.5) * 2.6 : rnd() * TAU, dist: (36 + rnd() * 80) * k, len: (16 + rnd() * 18) * k, spin: (rnd() - 0.5) * 6, petal: i % 3 === 0, seed: i + 1 }));
  void over(layer, 0.85, (t) => {
    body.g.clear();
    const fade = 1 - ramp(t, 0.6, 1);
    blossom(body.g, shift(at, 0, -24), 40 * k, ease.out(ramp(t, 0, 0.35)), 0.4, p, fade * 0.9, 0.4);
    for (const b of bits) {
      const pos = polar(at, b.dir, b.dist * ease.out(Math.min(1, t * 1.6)));
      const pt = { x: pos.x + Math.sin(t * 7 + b.seed) * 4, y: pos.y - t * t * 40 };
      drawLeaf(body.g, pt, b.dir + b.spin * t * 2, b.len, b.len * 0.5, b.petal ? pink : leafTone(p, b.seed), ramp(t, 0, 0.25), fade, { seed: b.seed });
    }
  }).then(() => body.done());
};

/** The payoff of a hit: a core flash, leaves and petals, a blossom, gold pollen glints, drifting petals and pollen. */
const payoff = (layer: Layer, at: Pt, from: Pt, p: Palette, k: number): void => {
  flash(layer, at, [p.core], 36 * k, 110 * k, 0.14, 0.95);
  leafBurst(layer, at, from, p, k);
  glints(layer, at, p, Math.round(4 + 3 * k), 38 * k, 0.45, 30 * k, [p.core, p.dust?.[0] ?? p.accent]);
  dustField(layer, at, p, Math.round(16 * k), 40 * k, 1.5, { shape: "petal", sink: 24, colors: [p.accent, p.core, p.dust?.[2] ?? p.main] });
  dustField(layer, at, p, Math.round(18 * k), 44 * k, 1.3, { shape: "diamond", sink: -14, colors: [p.dust?.[0] ?? p.core, p.core] });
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

/** One leaf's life up to contact: leaves swirl in and build it, it holds trembling with light along its edge, then is thrown. */
const leafFlight = (layer: Layer, p: Palette, o: LeafFlight): Promise<void> => {
  const pink = blossomPalette(p);
  return flight(layer, p, {
    hover: o.hover,
    dir0: o.dir0,
    target: o.target,
    delay: 0,
    formSecs: o.formSecs,
    releaseAt: o.releaseAt,
    flySecs: o.flySecs,
    bow: o.bow,
    size: o.len,
    silk: p.dust?.[2] ?? p.main,
    draw: (g, at, dir, form, sweep) => drawLeaf(g, at, dir, o.len, o.wid, p, form, 1, { seed: o.seed, sweep }),
    sat: (g, at, form, time) =>
      [0, 1, 2, 3].forEach((i) => {
        const f = ramp(form, 0.1 + i * 0.16, 0.5 + i * 0.16);
        const a0 = o.dir0 + i * 1.6 + time * 1.8;
        drawLeaf(g, polar(at, a0, o.len * (0.75 - 0.25 * f), 0.8), a0 + 2.4, o.len * 0.42, o.wid * 0.5, i % 2 ? pink : leafTone(p, i), f, 0.95, { seed: o.seed + i + 5 });
      }),
    glow: (g, at, dir, form) => {
      const k = Math.min(1.4, 0.4 + 0.6 * form);
      halo(g, at, dir, o.len * 0.8 * k, o.wid, p, k);
    },
    trail: (pt, dir, ly) => {
      if (Math.random() < 0.7) emit(ly, polar(pt, Math.random() * TAU, o.wid * 0.4), { color: [p.accent, p.core, p.main], kind: "blade", additive: false, life: [0.3, 0.55], size: [11, 4], alpha: 0.95, speed: [10, 50], angle: [dir + Math.PI - 0.8, dir + Math.PI + 0.8], spin: [-10, 10], drag: 2, gravity: -60, stretch: 1.3 });
    },
  });
};

// ---- basic: leaves swirl into one big leaf, it trembles, a clean throw ----

const basic = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    const hover = shift(h.from, 26, 38);
    const dir0 = Math.atan2(h.to.y - hover.y, h.to.x - hover.x);
    await leafFlight(ctx.layer, p, { hover, dir0, target: h.to, formSecs: 0.4, releaseAt: 0.6, flySecs: 0.2, len: 48, wid: 22, bow: 0, seed: 3 + i });
    payoff(ctx.layer, h.to, hover, p, 0.65);
    ctx.onBeat?.(i);
    await wait(ctx.layer, 0.2);
  }
};

// ---- P: Harvest: a green bud swells on the shoulder, ripens to red, glints, floats up ----

const harvest = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const at = shift(ctx.from, 58, 72);
  const body = canvas(ctx.layer, false);
  const light = canvas(ctx.layer);
  void over(ctx.layer, 0.35, () => {
    const a = Math.random() * TAU;
    emit(ctx.layer, polar(at, a, 52), { color: [p.accent, p.core, p.main], kind: "dot", life: [0.14, 0.18], size: [6, 2], alpha: 1, speed: [290, 340], angle: [a + Math.PI, a + Math.PI] });
  });
  await over(ctx.layer, 0.35, (t) => {
    body.g.clear();
    light.g.clear();
    halo(light.g, at, UP, 30 * t, 18, p, t);
    apple(body.g, at, 15 * ease.out(t), p, 0);
  });
  await over(ctx.layer, 0.25, (t) => {
    body.g.clear();
    light.g.clear();
    const pulse = 1 + Math.sin(t * Math.PI) * 0.18;
    halo(light.g, at, UP, 30 + 20 * t, 18, p, 1 + t);
    apple(body.g, at, 15 * pulse, p, ease.inOut(t));
    glint4(light.g, shift(at, -6, 6), 22 * Math.sin(t * Math.PI) ** 2, 0.1, p.core, 0.95);
  });
  flash(ctx.layer, at, [p.core], 20, 80, 0.16, 0.9);
  glints(ctx.layer, at, p, 5, 26, 0.25, 30, [p.core, p.dust?.[0] ?? p.accent]);
  dustField(ctx.layer, at, p, 12, 26, 1.0, { shape: "petal", sink: -22, colors: [p.accent, p.core] });
  ctx.onBeat?.(0);
  await over(ctx.layer, 0.2, (t) => {
    body.g.clear();
    light.g.clear();
    const up = shift(at, 0, 26 * ease.out(t));
    halo(light.g, up, UP, 40, 18, p, 1 - t);
    apple(body.g, up, 15 * (1 - t * 0.5), p, 1, 1 - t);
  });
  body.done();
  light.done();
};

// ---- Q: Rootgrasp: a root runs along the ground, roots coil up round the foe, tension, squeeze, they wither ----

const rootgrasp = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    const foot = shift(h.to, 0, -50);
    const start = shift(h.from, 0, -40);
    dustField(ctx.layer, start, p, 10, 30, 0.9, { shape: "leaf", sink: -30, colors: [p.main, p.accent, p.core] });
    glints(ctx.layer, start, p, 4, 40, 0.5, 26, [p.core, p.dust?.[0] ?? p.accent]);
    // 1. a root runs along the ground to the foe's feet, rootlets and leaves sprouting along it
    const run = canvas(ctx.layer, false);
    const runL = canvas(ctx.layer);
    let runPts: Pt[] = [];
    await over(ctx.layer, 0.5, (t) => {
      run.g.clear();
      runL.g.clear();
      runPts = Array.from({ length: 15 }, (_, k) => arcPt(start, foot, 26, (k / 14) * ease.out(t)));
      bark(run.g, runPts, 10, 4, p, 1);
      runPts.forEach((q, k) => {
        if (k % 4 === 2 && t > k / 20) drawLeaf(run.g, q, UP + (k % 8 === 2 ? 0.6 : -0.6), 15, 7, leafTone(p, k), ramp(t, k / 20, k / 20 + 0.3), 1, { seed: k });
      });
      if (runPts.length > 8) branches(runL.g, runPts[8], UP + 0.7, 30, ease.out(ramp(t, 0.4, 1)), p, 3, 0.8, 1, 0.8);
      runLight(runL.g, runPts, ease.out(t) * 1.2, p, 0.9);
      glint4(runL.g, runPts[runPts.length - 1], 12 * Math.max(0, Math.sin(t * 25)), 0.2, p.core, 0.9);
    });
    // 2. roots coil up round the foe
    const rnd = seeded(h.to.x * 3 + h.to.y + i);
    const roots = [0, 1, 2, 3].map((k) => ({ a: (k / 4) * TAU + rnd() * 0.5, h: 96 + rnd() * 34, turn: 1.5 + rnd() * 0.5 }));
    const body = canvas(ctx.layer, false);
    const light = canvas(ctx.layer);
    const drawRoots = (u: number, squeeze: number, a: number, sweep: number | undefined, time: number): void => {
      body.g.clear();
      light.g.clear();
      roots.forEach((r, ri) => {
        const pts: Pt[] = [];
        for (let s = 0; s <= 14; s++) {
          const t = (s / 14) * u;
          const rad = (58 - 22 * squeeze) * (1 - 0.35 * t);
          const ang = r.a + t * r.turn;
          pts.push({ x: foot.x + Math.cos(ang) * rad, y: foot.y + Math.sin(ang) * rad * 0.34 + r.h * t + Math.sin(time * 9 + ri) * 1.2 });
        }
        bark(body.g, pts, 13, 4, p, a);
        [4, 8, 12].forEach((s, si) => {
          if (s < pts.length) drawLeaf(body.g, pts[s], r.a + (si % 2 ? 1 : -1) * 1.2, 14, 7, leafTone(p, ri + si), ramp(u, s / 14, s / 14 + 0.3), a, { seed: ri * 3 + si });
        });
        if (sweep !== undefined) runLight(body.g, pts, (sweep + ri * 0.2) % 1.2, p, a);
        glint4(light.g, pts[pts.length - 1], 11 * Math.max(0, Math.sin(time * 14 + ri * 2)) ** 3, 0.2, p.core, 0.9 * a);
      });
      softBeam(light.g, foot, shift(foot, 0, 110), p, 40, 0.3 * a * (0.4 + squeeze));
    };
    await over(ctx.layer, 0.5, (t) => drawRoots(ease.out(t), 0, 1, undefined, t));
    // 3. tension: the roots hold, tremble, light runs along them
    await over(ctx.layer, 0.35, (t) => drawRoots(1, 0.15 * t, 1, t * 1.2, 1 + t));
    // 4. the squeeze is the hit
    await over(ctx.layer, 0.2, (t) => drawRoots(1, 0.15 + 0.85 * ease.out(t), 1, undefined, 2 + t));
    payoff(ctx.layer, h.to, h.from, p, 0.95);
    ctx.onBeat?.(i);
    // 5. the roots wither into leaves and pollen behind the promise
    void over(ctx.layer, 0.3, (t) => {
      drawRoots(1, 1, 1 - ease.in(t), undefined, 3);
      run.g.clear();
      bark(run.g, runPts, 10 * (1 - t), 4 * (1 - t), p, 1 - t);
    }).then(() => {
      body.done();
      light.done();
      run.done();
      runL.done();
      dustField(ctx.layer, shift(foot, 0, 60), p, 14, 40, 1.0, { shape: "leaf", sink: 30, colors: [p.main, p.accent, p.dust?.[0] ?? p.core] });
    });
    if (i < hops.length - 1) await wait(ctx.layer, 0.05);
  }
  await wait(ctx.layer, 0.25);
};

// ---- E: Blossom Ward: petals stream to the ally, a flower of big petals opens round it, tension, closes into a cup, drifts away ----

const petalStream = (layer: Layer, from: Pt, to: Pt, p: Palette, secs: number): Promise<void> => {
  const pink = blossomPalette(p);
  const body = canvas(layer, false);
  const light = canvas(layer);
  return over(layer, secs, (t) => {
    body.g.clear();
    light.g.clear();
    const fade = 1 - ramp(t, 0.85, 1);
    for (let j = 0; j < 3; j++) {
      const u = ease.inOut(ramp(t, j * 0.08, 0.85));
      const pts: Pt[] = [];
      for (let k = 10; k >= 0; k--) pts.push(arcPt(from, to, (j - 1) * 46, Math.max(0, u - k * 0.04)));
      taper(body.g, pts, 0.8, 5, col(pink.main, 0.75 * fade));
      for (let i = 1; i < pts.length; i++) line(body.g, pts[i - 1], pts[i], 0.8, pink.core, 0.8 * fade);
      const head = pts[pts.length - 1];
      const prev = pts[pts.length - 3] ?? head;
      drawLeaf(body.g, head, Math.atan2(head.y - prev.y, head.x - prev.x) + Math.sin(t * 20 + j) * 0.5, 18, 10, pink, 1, fade, { seed: j + 2 });
      glint4(light.g, head, 12 * Math.max(0, Math.sin(t * 22 + j * 2)) ** 3, 0.2, p.core, 0.9 * fade);
    }
  }).then(() => {
    body.done();
    light.done();
  });
};

const blossomWard = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const pink = blossomPalette(p);
  const hops = hopsOf(ctx);
  const OPEN = 0.55;
  const TENSE = 0.15;
  const CLOSE = 0.25;
  const HOLD = 0.3;
  const FADE = 0.35;
  await Promise.all(
    hops.map(async (h, i) => {
      const ally = h.to;
      const feet = shift(ally, 0, -56);
      if (dist(h.from, ally) > 20) {
        glints(ctx.layer, h.from, p, 4, 36, 0.3, 24, [p.core, p.accent]);
        await petalStream(ctx.layer, shift(h.from, 0, 20), shift(ally, 0, 10), p, 0.4);
      } else {
        await wait(ctx.layer, 0.4);
      }
      const rnd = seeded(ally.x * 5 + ally.y + i);
      const N = 7;
      const petals = Array.from({ length: N }, (_, k) => ({ a: (k / N) * TAU + 0.3, h: 70 + rnd() * 24, w: 36 + rnd() * 10, k }));
      petals.sort((a, b) => Math.sin(b.a) - Math.sin(a.a));
      const body = canvas(ctx.layer, false);
      const light = canvas(ctx.layer);
      const draw = (open: number, close: number, shake: number, sweep: number | undefined, fade: number, time: number): void => {
        body.g.clear();
        light.g.clear();
        const R = lerp(86, 40, close);
        halo(light.g, shift(ally, 0, 30), UP, 70 * open, 40, pink, (0.4 + 0.6 * close) * fade);
        petals.forEach((pt, idx) => {
          const f = ramp(open, idx * 0.09, idx * 0.09 + 0.45);
          if (f <= 0) return;
          const base = { x: feet.x + Math.cos(pt.a) * R + shake, y: feet.y + Math.sin(pt.a) * R * 0.34 };
          const dir = UP - Math.cos(pt.a) * lerp(0.7, -0.35, close) + Math.sin(time * 3 + idx) * 0.03;
          drawLeaf(body.g, base, dir, pt.h, pt.w, pink, f, 0.95 * fade, { seed: pt.k + 20, sweep: sweep === undefined ? undefined : (sweep + idx * 0.1) % 1.2 });
          if (idx % 2 === 0) drawLeaf(body.g, shift(base, Math.cos(pt.a) * 10, -2), dir + Math.cos(pt.a) * 0.5, pt.h * 0.55, pt.w * 0.45, leafTone(p, idx), f, 0.9 * fade, { seed: pt.k + 40 });
          glint4(light.g, polar(base, dir, pt.h * f), 12 * Math.max(0, Math.sin(time * 9 + idx * 1.7)) ** 4, 0.2, p.core, 0.9 * fade);
        });
      };
      void groundBlossom(ctx, feet);
      await over(ctx.layer, OPEN, (t) => draw(t, 0, 0, undefined, 1, t));
      await over(ctx.layer, TENSE, (t) => draw(1, 0, Math.sin(t * 80) * 1.6 * t, t * 1.6, 1, 1 + t));
      await over(ctx.layer, CLOSE, (t) => draw(1, ease.inOut(t), 0, undefined, 1, 2));
      flash(ctx.layer, ally, [p.accent, p.core], 40, 130, 0.2, 0.7);
      glints(ctx.layer, ally, p, 8, 60, 0.3, 32, [p.core, p.accent]);
      dustField(ctx.layer, ally, p, 16, 50, 1.3, { shape: "petal", sink: -16, colors: [p.accent, p.core] });
      ctx.onBeat?.(i);
      void (async (): Promise<void> => {
        await over(ctx.layer, HOLD, (t) => {
          draw(1, 1, 0, undefined, 1, 3 + t);
          if (Math.random() < 0.15) glints(ctx.layer, shift(ally, (Math.random() - 0.5) * 100, 20 + Math.random() * 80), p, 1, 4, 0.05, 26, [p.core, p.dust?.[0] ?? p.accent]);
        });
        dustField(ctx.layer, ally, p, 18, 56, 1.2, { shape: "petal", sink: 30, colors: [p.accent, p.core, p.dust?.[2] ?? p.main] });
        await over(ctx.layer, FADE, (t) => draw(1, 1, 0, undefined, 1 - t, 4));
        body.done();
        light.done();
      })();
      await wait(ctx.layer, 0.3);
    }),
  );
};

/** Ground marks under a ward: a blossom opening flat on the ground. */
const groundBlossom = (ctx: VfxCtx, at: Pt): Promise<void> => {
  const c = canvas(ctx.layer, false);
  return over(ctx.layer, 0.9, (t) => {
    c.g.clear();
    blossom(c.g, at, 100, ease.out(ramp(t, 0, 0.5)), 0.2, ctx.palette, Math.min(ramp(t, 0, 0.1), 1 - ramp(t, 0.6, 1)) * 0.8, 0.34, 6);
  }).then(() => c.done());
};

// ---- R: Orchard Guardian: roots race to the spot, a tree grows, trembles in bud, then blooms and bears apples ----

/** The Guardian tree at `base` (trunk foot): bark trunk and limbs, a canopy of many leaves in 3 greens, blossoms and apples. */
const tree = (body: Graphics, light: Graphics, base: Pt, u: number, bloom: number, time: number, sweep: number | undefined, p: Palette, a: number): void => {
  const trunkU = ease.out(ramp(u, 0, 0.5));
  if (trunkU <= 0.02) return;
  const H = 122 * trunkU;
  const sway = Math.sin(time * 2.2) * 3 * u;
  const trunk: Pt[] = Array.from({ length: 8 }, (_, i) => ({ x: base.x + Math.sin(i * 0.8) * 5 + sway * (i / 7) ** 2, y: base.y + (H * i) / 7 }));
  bark(body, trunk, 28, 12, p, a);
  if (sweep !== undefined) runLight(body, trunk, sweep, p, a);
  const top = trunk[7];
  const cu = ramp(u, 0.3, 1);
  if (cu <= 0.02) return;
  const centre = { x: top.x, y: top.y + 22 };
  // limbs
  for (const [from, to] of [[5, -52], [6, 56], [4, 36]] as [number, number][]) {
    const f = trunk[from];
    const e = { x: f.x + to * cu, y: f.y + 34 * cu };
    bark(body, [f, { x: (f.x + e.x) / 2, y: f.y + 12 * cu }, e], 8, 3, p, a * ramp(cu, 0, 0.4));
  }
  const N = 28;
  const leaves = Array.from({ length: N }, (_, i) => {
    const phi = hash(i, 1) * TAU;
    const rad = 0.25 + 0.75 * Math.sqrt(hash(i, 2));
    return { i, x: centre.x + Math.cos(phi) * rad * 80, y: centre.y + Math.sin(phi) * rad * 48, dir: phi + (hash(i, 3) - 0.5), len: 30 + 16 * hash(i, 4), wid: 15 + 6 * hash(i, 5) };
  });
  leaves.sort((q, r) => r.y - q.y);
  halo(light, centre, UP + 1.57, 70 * cu, 60, p, 0.5 * cu * a);
  leaves.forEach((l, k) => {
    const f = ease.out(ramp(cu, (k / N) * 0.6, (k / N) * 0.6 + 0.4));
    drawLeaf(body, { x: l.x, y: l.y }, l.dir + Math.sin(time * 2 + l.i) * 0.1, l.len, l.wid, leafTone(p, l.i), f, a * 0.97, { seed: l.i });
  });
  // blossoms and apples after the bloom
  const spots: [number, number][] = [[-60, 6], [-30, 34], [24, 30], [58, 2], [0, 10], [-36, -16], [42, -22]];
  spots.forEach(([dx, dy], i) => {
    const open = ramp(bloom, i * 0.07, i * 0.07 + 0.4);
    const at = { x: centre.x + dx, y: centre.y + dy };
    blossom(body, at, 13, open, i, p, a);
    if (open > 0.6) glint4(light, at, 14 * Math.max(0, Math.sin(time * 8 + i * 1.7)) ** 4, 0.2, p.core, 0.9 * a);
  });
  const fruit: [number, number][] = [[-46, -22], [36, -28], [-6, -38]];
  fruit.forEach(([dx, dy], i) => {
    const r = 9 * ease.out(ramp(bloom, 0.35 + i * 0.12, 0.8 + i * 0.1));
    apple(body, { x: centre.x + dx, y: centre.y + dy }, r, p, ramp(bloom, 0.5 + i * 0.1, 1), a);
  });
};

const orchardGuardian = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const k = ctx.power;
  const base = shift(ctx.from, 86, -84);
  const start = shift(ctx.from, 0, -80);
  const GROW = 1.7;
  const TENSE = 0.35;
  const BLOOM = 0.55;
  const HOLD = 0.2;
  const FADE = 0.3;
  const body = canvas(ctx.layer, false);
  const light = canvas(ctx.layer);
  // the caster: leaves and pollen are drawn in while a root web races over the ground to the planting spot
  void over(ctx.layer, GROW * 0.7, () => {
    const a = Math.random() * TAU;
    const r = 130;
    emit(ctx.layer, polar(ctx.from, a, r), { color: [p.accent, p.core, p.main], kind: "blade", life: [0.22, 0.3], size: [14, 2], alpha: 1, speed: [r * 3.6, r * 4.2], angle: [a + Math.PI, a + Math.PI], rotation: a });
  });
  glints(ctx.layer, ctx.from, p, 8, 70, GROW * 0.7, 30, [p.core, p.dust?.[0] ?? p.accent]);
  dustField(ctx.layer, ctx.from, p, 16, 60, 1.2, { shape: "leaf", sink: -26, colors: [p.main, p.accent, p.core] });
  const rootStems = Array.from({ length: 6 }, (_, i) => ({ d: (i / 6) * TAU + 0.3, len: 70 + 40 * hash(i, 6) }));
  const leafTip = (g: Graphics, at: Pt, dir: number, size: number, a: number): void => drawLeaf(g, at, dir, 6 + size * 3, 3 + size * 1.5, p, 1, a * 0.9, { seed: size });
  const frame = (s: number, bloom: number, sweep: number | undefined, a: number): void => {
    body.g.clear();
    light.g.clear();
    const web = ease.out(ramp(s, 0, 0.9));
    const pts = Array.from({ length: 12 }, (_, q) => arcPt(start, shift(base, 0, -6), 24, (q / 11) * web));
    bark(body.g, pts, 9, 4, p, a);
    for (const r of rootStems) branches(light.g, shift(base, 0, -6), r.d, r.len, ease.out(ramp(s, 0.4, 1.4)), p, r.d * 4, 0.9 * a, 2, 0.34, leafTip);
    tree(body.g, light.g, base, ramp(s, 0.5, GROW), bloom, s, sweep, p, a);
  };
  await over(ctx.layer, GROW, (t) => frame(t * GROW, 0, undefined, 1));
  await over(ctx.layer, TENSE, (t) => frame(GROW + t * TENSE, 0, (t * 1.6) % 1.2, 1));
  // bloom: every bud opens at once, apples ripen, a burst of petals and pollen
  const top = shift(base, 0, 140);
  flash(ctx.layer, top, [p.accent, p.core], 60 * k, 190 * k, 0.26, 0.85);
  glints(ctx.layer, top, p, 12, 80, 0.4, 40, [p.core, p.dust?.[0] ?? p.accent]);
  dustField(ctx.layer, top, p, 30, 80, 1.6, { shape: "petal", sink: 24, colors: [p.accent, p.core, p.dust?.[2] ?? p.main] });
  dustField(ctx.layer, top, p, 22, 70, 1.4, { shape: "diamond", sink: -12, colors: [p.dust?.[0] ?? p.core, p.core] });
  ctx.onBeat?.(0);
  void (async (): Promise<void> => {
    await over(ctx.layer, BLOOM, (t) => frame(GROW + TENSE + t * BLOOM, ease.out(t), undefined, 1));
    await over(ctx.layer, HOLD, (t) => {
      frame(GROW + TENSE + BLOOM + t * HOLD, 1, undefined, 1);
      if (Math.random() < 0.2) glints(ctx.layer, shift(top, (Math.random() - 0.5) * 120, (Math.random() - 0.5) * 70), p, 1, 4, 0.05, 28, [p.core, p.dust?.[0] ?? p.accent]);
    });
    dustField(ctx.layer, top, p, 20, 70, 1.2, { shape: "petal", sink: 40 });
    await over(ctx.layer, FADE, (t) => frame(GROW + TENSE + BLOOM + HOLD, 1, undefined, 1 - t));
    body.done();
    light.done();
  })();
  await wait(ctx.layer, BLOOM + 0.05);
};

// ---- extra: the tree lashes a branch at the foe opposite Malus ----

const guardianLash = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    const root = shift(h.from, 40, -20);
    const body = canvas(ctx.layer, false);
    const light = canvas(ctx.layer);
    const draw = (u: number, wob: number, a: number, time: number, sweep?: number): void => {
      body.g.clear();
      light.g.clear();
      const pts = Array.from({ length: 14 }, (_, k) => arcPt(root, h.to, -40 + wob, (k / 13) * u));
      bark(body.g, pts, 16, 7, p, a);
      pts.forEach((q, k) => {
        if (k % 3 === 1) drawLeaf(body.g, q, UP + (k % 2 ? 0.9 : -0.9), 16, 8, leafTone(p, k), ramp(u, k / 14, k / 14 + 0.2), a, { seed: k });
      });
      if (sweep !== undefined) runLight(body.g, pts, sweep, p, a);
      const tip = pts[pts.length - 1];
      drawLeaf(body.g, tip, angleTo(root, h.to) + 0.4, 22, 11, p, 1, a, { seed: 9 });
      glint4(light.g, tip, 14 * Math.max(0, Math.sin(time * 14)) ** 2, 0.2, p.core, 0.95 * a);
      halo(light.g, tip, angleTo(root, h.to), 26, 14, p, 0.8 * a);
    };
    glints(ctx.layer, root, p, 4, 30, 0.3, 26, [p.core, p.dust?.[0] ?? p.accent]);
    await over(ctx.layer, 0.4, (t) => draw(0.7 * ease.out(t), 0, 1, t));
    await over(ctx.layer, 0.15, (t) => draw(0.7, Math.sin(t * 90) * 4 * t, 1, 1 + t, (t * 1.5) % 1.2));
    await over(ctx.layer, 0.12, (t) => draw(0.7 + 0.3 * ease.in(t), 0, 1, 2));
    payoff(ctx.layer, h.to, root, p, 0.9);
    ctx.onBeat?.(i);
    void over(ctx.layer, 0.25, (t) => draw(1 - 0.4 * t, 0, 1 - t, 3)).then(() => {
      body.done();
      light.done();
    });
    if (i < hops.length - 1) await wait(ctx.layer, 0.05);
  }
  await wait(ctx.layer, 0.3);
};

const angleTo = (a: Pt, b: Pt): number => Math.atan2(b.y - a.y, b.x - a.x);

// ---- extra: Trao Táo: an apple ripens on the hand, is lobbed to the ally, becomes rising leaf light (a heal) ----

const giveApple = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const h = hopsOf(ctx)[0];
  const start = shift(h.from, 40, 20);
  const body = canvas(ctx.layer, false);
  const light = canvas(ctx.layer);
  await over(ctx.layer, 0.3, (t) => {
    body.g.clear();
    light.g.clear();
    halo(light.g, start, UP, 26 * t, 16, p, t);
    apple(body.g, start, 14 * ease.out(t), p, ease.in(t));
  });
  glints(ctx.layer, start, p, 3, 20, 0.15, 24, [p.core, p.dust?.[0] ?? p.accent]);
  let spin = 0;
  await fly(ctx.layer, lob(start, h.to, 90), 0.45, (pt, t) => {
    body.g.clear();
    light.g.clear();
    spin += 0.2;
    halo(light.g, pt, UP, 24, 14, p, 1);
    apple(body.g, pt, 14 * (1 - (0.25 * Math.max(0, t - 0.8)) / 0.2), p, 1);
    glint4(light.g, shift(pt, 9, 10), 12 * Math.max(0, Math.sin(spin * 6)), 0.2, p.core, 0.9);
    if (Math.random() < 0.6) emit(ctx.layer, pt, { color: [p.accent, p.core, APPLE.light], kind: "blade", additive: false, life: [0.3, 0.5], size: [10, 4], alpha: 0.9, speed: [5, 40], spin: [-8, 8], gravity: -50, stretch: 1.3 });
  }, ease.out);
  body.done();
  light.done();
  // heal: leaf light rises, soft vertical light, star glints and pollen floating up (no flash, nothing thrown back)
  const rise = canvas(ctx.layer);
  void over(ctx.layer, 0.7, (t) => {
    rise.g.clear();
    const a = Math.min(ramp(t, 0, 0.2), 1 - ramp(t, 0.5, 1));
    softBeam(rise.g, shift(h.to, -14, -50), shift(h.to, -14, 70 + 60 * t), p, 22, 0.5 * a);
    softBeam(rise.g, shift(h.to, 16, -40), shift(h.to, 16, 40 + 80 * t), p, 14, 0.4 * a);
  }).then(() => rise.done());
  dustField(ctx.layer, shift(h.to, 0, -30), p, 18, 44, 1.4, { shape: "leaf", sink: -50, colors: [p.main, p.core, p.dust?.[2] ?? p.main] });
  dustField(ctx.layer, shift(h.to, 0, -30), p, 14, 44, 1.4, { shape: "petal", sink: -36, colors: [p.accent, p.core] });
  glints(ctx.layer, shift(h.to, 0, 20), p, 6, 44, 0.5, 30, [p.core, p.dust?.[0] ?? p.accent]);
  ctx.onBeat?.(0);
  await wait(ctx.layer, 0.3);
};

const install = (): void => {
  registerSkillVfx(basicKey("malus"), basic, "Đánh thường");
  registerSkillVfx(skillKey("malus", "p"), harvest, "Nội tại (táo chín)");
  registerSkillVfx(skillKey("malus", "q"), rootgrasp, "Rễ Trói (Q)");
  registerSkillVfx(skillKey("malus", "e"), blossomWard, "Khiên hoa (E)");
  registerSkillVfx(skillKey("malus", "r"), orchardGuardian, "Trồng cây (R)");
  registerSkillVfx(KEY_GUARDIAN, guardianLash, "Cây Hộ Vệ đánh");
  registerSkillVfx(KEY_APPLE, giveApple, "Trao Táo");
};

install();
