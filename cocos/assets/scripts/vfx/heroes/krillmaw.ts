// VFX of Krillmaw, the Bubble Gunner: "Cinematic Crystal" in the material of water (docs/VFX.md, "Phong cách chốt"). Every skill plays
// four readable phases: water gathers and a bubble swells (anticipation), a held beat of tension (the bubble wobbles, light runs
// round its rim, currents tighten), a clean release (travel), a big payoff of splash fins, droplets and foam, then slow-settling
// droplets and rising foam (aftermath). Water is drawn as flat cel forms: bubbles with a shade band, a light band, a thin rim and
// a star glint; splash fins and ribbons in three tones with a thin ridge line; the water column with moving light streaks.
// No expanding circles: splashes are fins of water that rise and fall, light is star glints, edge sweeps and flickering droplets.
// Corrosive water tints toward the coral accent. No weapon drawn.
// Icons: basic = the cannon spitting one round bubble; P = coral motes and bubbles sucked in (Endless Appetite); Q = one big acid
// bubble that pops into coral foam; E = ribbons of water spiralling up round him (Torrent Barrage); R = a water column dropped
// from above (Depth Charge).
//
// Timings (seconds, speed 1): basic ~1.0, P ~0.8, Q ~1.8, E ~2.0 (promise ~1.45, the torrent holds and falls behind it),
// R ~3.0 (promise ~2.65). onBeat fires on each pop / slam.
import type { Graphics } from "cc";
import { burst, clamp, dist, ease, emit, fly, flash, lerp, over, polar, shift, TAU, tint, UP, wait } from "../helpers";
import { canvas, col, softBeam } from "../kit";
import { registerSkillVfx, skillKey } from "../registry";
import { taper } from "../shape";
import type { Hop, Palette, Pt, VfxCtx } from "../types";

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

// ---- Krillmaw forms ----

/** A curved band of a circle (an arc `thick` wide), used for the shade and light bands of a bubble and for a sweeping rim light. */
const bandArc = (g: Graphics, c: Pt, r: number, a0: number, a1: number, thick: number, color: number, alpha: number, n = 8): void => {
  const pts: Pt[] = [];
  for (let i = 0; i <= n; i++) pts.push(polar(c, lerp(a0, a1, i / n), r));
  for (let i = n; i >= 0; i--) pts.push(polar(c, lerp(a0, a1, i / n), r - thick));
  fillPoly(g, pts, color, alpha);
};

/** The palette with its water turned corrosive: main and shade lean to coral. */
const acidOf = (p: Palette, k = 0.55): Palette => ({ ...p, main: tint(p.main, p.accent, k), deep: tint(p.deep, p.accent, k * 0.5) });

interface BubbleOpts {
  /** 0..1: how corrosive (coral swirl inside, coral body). */
  acid?: number;
  /** 0..1.2: a bright arc running once round the rim. */
  sweep?: number;
}

/** A cel bubble: dark body, tinted fill, lit patch, shade band (lower right), light band (upper left), thin rim, star glint. Opaque layer. */
const bubble = (g: Graphics, c: Pt, r: number, p: Palette, a = 1, o: BubbleOpts = {}): void => {
  if (r < 1.2 || a <= 0.01) return;
  const acid = o.acid ?? 0;
  const body = tint(p.main, p.accent, acid * 0.7);
  const deep = tint(p.deep, p.accent, acid * 0.25);
  g.fillColor = col(deep, 0.55 * a);
  g.circle(c.x, c.y, r);
  g.fill();
  g.fillColor = col(body, 0.5 * a);
  g.circle(c.x - r * 0.05, c.y + r * 0.05, r * 0.9);
  g.fill();
  g.fillColor = col(tint(body, p.core, 0.4), 0.32 * a);
  g.circle(c.x - r * 0.2, c.y + r * 0.22, r * 0.55);
  g.fill();
  bandArc(g, c, r * 0.97, -1.9, -0.25, r * 0.2, deep, 0.65 * a);
  bandArc(g, c, r * 0.97, 1.95, 2.85, r * 0.1, p.core, 0.95 * a);
  if (acid > 0.05 && r > 8) {
    for (let j = 0; j < 2; j++) {
      let prev = polar(c, j * Math.PI, r * 0.15);
      for (let k = 1; k <= 8; k++) {
        const q = polar(c, j * Math.PI + k * 0.7, r * (0.15 + 0.07 * k));
        line(g, prev, q, 0.8, p.accent, 0.85 * acid * a);
        prev = q;
      }
    }
  }
  g.lineWidth = 0.9;
  g.strokeColor = col(tint(body, p.core, 0.6), 0.9 * a);
  g.circle(c.x, c.y, r);
  g.stroke();
  glint4(g, polar(c, 2.35, r * 0.55), r * 0.42, 0.1, p.core, 0.95 * a);
  sliver(g, polar(c, -0.8, r * 0.62), r * 0.14, r * 0.07, 0.8, p.core, 0.8 * a);
  if (o.sweep !== undefined && o.sweep > 0 && o.sweep < 1.2) {
    const head = -o.sweep * TAU * 1.1;
    for (let k = 0; k < 6; k++) bandArc(g, c, r, head - (k + 1) * 0.1, head - k * 0.1, 1.5 - k * 0.2, p.core, (1 - k / 6) * a, 3);
  }
};

/** A teardrop of water pointing along `dir`. Opaque layer. */
const droplet = (g: Graphics, c: Pt, len: number, dir: number, p: Palette, a: number): void => {
  const back = polar(c, dir + Math.PI, len * 0.3);
  const pts: Pt[] = [polar(c, dir, len)];
  for (let j = 0; j <= 6; j++) pts.push(polar(back, dir + UP + (j * Math.PI) / 6, len * 0.32));
  fillPoly(g, pts, tint(p.main, p.core, 0.2), a);
  fillPoly(g, [polar(c, dir, len * 0.8), polar(back, dir + UP, len * 0.22), polar(back, dir + UP * 1.4, len * 0.12)], p.core, 0.8 * a);
};

/** A flowing ribbon of water along `pts` (tail first): dark body, main fill, light edge, thin core line. Opaque layer. */
const stream = (g: Graphics, pts: Pt[], w0: number, w1: number, p: Palette, a: number): void => {
  if (pts.length < 2 || a <= 0.01) return;
  taper(g, pts, w0, w1, col(tint(p.deep, p.main, 0.2), 0.55 * a));
  taper(g, pts.map((q) => ({ x: q.x - w0 * 0.1, y: q.y + w0 * 0.12 })), w0 * 0.7, w1 * 0.7, col(p.main, 0.75 * a));
  taper(g, pts.map((q) => ({ x: q.x - w0 * 0.2, y: q.y + w0 * 0.2 })), w0 * 0.25, w1 * 0.2, col(tint(p.main, p.core, 0.7), 0.9 * a));
  for (let i = 1; i < pts.length; i++) line(g, pts[i - 1], pts[i], 0.8, p.core, 0.7 * a);
};

/**
 * A splash of water fins rising round `at` and falling back (not a ring): each fin is a pointed sheet in three tones with a thin
 * ridge, a droplet pinches off its tip. `acid` tints it coral. Background.
 */
const crown = (layer: Layer, at: Pt, p: Palette, w: number, h: number, secs: number, acid = 0, seed = 1): void => {
  const q = acid > 0 ? acidOf(p, 0.55) : p;
  const c = canvas(layer, false);
  const l = canvas(layer);
  const n = 9;
  const fins = Array.from({ length: n }, (_, i) => ({ th: (i / n) * TAU + 0.3 * hash(seed, i), h: 0.55 + 0.45 * hash(seed, i + 3), hw: 6 + 7 * hash(seed, i + 5), d: 0.05 * hash(seed, i + 7) }));
  fins.sort((a, b) => Math.sin(b.th) - Math.sin(a.th));
  const lit = tint(q.main, q.core, 0.55);
  void over(layer, secs, (t) => {
    c.g.clear();
    l.g.clear();
    const a = 1 - ramp(t, 0.75, 1);
    for (const f of fins) {
      const up = ease.out(ramp(t, f.d, f.d + 0.3));
      const down = ramp(t, 0.45, 0.9);
      const grow = up * (1 - 0.85 * down);
      if (grow < 0.03) continue;
      const base = polar(at, f.th, w * 0.6, 0.3);
      const tip = { x: base.x + Math.cos(f.th) * w * 0.3 * grow, y: base.y + h * f.h * grow };
      const hw = f.hw * (1 - 0.4 * down);
      const bl = shift(base, -hw, 0);
      const br = shift(base, hw, 0);
      const mid = { x: lerp(base.x, tip.x, 0.5) + (Math.cos(f.th) > 0 ? -1 : 1) * hw * 0.4, y: lerp(base.y, tip.y, 0.55) };
      fillPoly(c.g, [bl, mid, tip, br], q.deep, 0.9 * a);
      fillPoly(c.g, [base, mid, tip], q.main, 0.95 * a);
      fillPoly(c.g, [base, tip, br], lit, 0.9 * a);
      line(c.g, base, tip, 0.8, q.core, 0.85 * a);
      outline(c.g, [bl, mid, tip, br], 0.9, q.core, 0.7 * a);
      if (grow > 0.5) droplet(c.g, shift(tip, 0, 6 + 16 * down), 9, UP, q, a);
      glint4(l.g, tip, 9 * Math.max(0, Math.sin(t * 22 + f.th * 3)) ** 4, 0.2, q.core, 0.9 * a);
    }
  }).then(() => {
    c.done();
    l.done();
  });
};

/** The splash of a pop at a contact: a core flash, fins, thrown droplets, star glints, foam rising and droplets falling. */
const splash = (layer: Layer, at: Pt, from: Pt, p: Palette, k: number, acid = 0): void => {
  const back = Math.atan2(from.y - at.y, from.x - at.x);
  flash(layer, at, [p.core], 30 * k, 100 * k, 0.14, 0.9);
  crown(layer, shift(at, 0, -26), p, 70 * k, 74 * k, 0.75, acid, at.x + at.y);
  glints(layer, at, p, Math.round(4 + 3 * k), 36 * k, 0.45, 30 * k);
  void burst(layer, at, Math.round(10 * k), { color: [p.main, p.core, tint(p.main, p.core, 0.5)], kind: "dot", additive: false, life: [0.3, 0.6], size: [8 * k, 2], alpha: 0.95, speed: [140, 340], angle: [back - 1.3, back + 1.3], drag: 1.2, gravity: -260 });
  dustField(layer, at, p, Math.round(14 * k), 34 * k, 1.2, { shape: "bubble", sink: -55, colors: acid > 0 ? [p.accent, p.core] : [p.core, p.main] });
  dustField(layer, at, p, Math.round(16 * k), 40 * k, 1.4, { shape: "drop", sink: 40, colors: acid > 0 ? [p.accent, p.core, p.main] : (p.dust ?? [p.core, p.main]) });
};

/** Ribbons of water spiralling in to `at` (currents), each with a bubble riding its head; `coral` ones carry the appetite. */
const currents = (layer: Layer, at: Pt, p: Palette, secs: number, R: number, n = 4): void => {
  const c = canvas(layer, false);
  const l = canvas(layer);
  void over(layer, secs, (t) => {
    c.g.clear();
    l.g.clear();
    const a = 1 - ramp(t, 0.8, 1);
    for (let j = 0; j < n; j++) {
      const u = ease.inOut(ramp(t, j * 0.05, 0.78 + j * 0.04));
      const at0 = (j * TAU) / n + 0.4;
      const pts: Pt[] = [];
      for (let k = 12; k >= 0; k--) {
        const uu = Math.max(0, u - k * 0.03);
        pts.push(polar(at, at0 + uu * 2.4, R * (1 - uu) + 8, 0.8));
      }
      const pal = j % 2 ? acidOf(p, 0.7) : p;
      stream(c.g, pts, 1.2, 7 * (1 - 0.5 * u), pal, a);
      const head = pts[pts.length - 1];
      bubble(c.g, head, 5 * (1 - 0.4 * u), pal, a, { acid: j % 2 ? 1 : 0 });
      glint4(l.g, head, 10 * Math.max(0, Math.sin(t * 20 + j * 2)) ** 3, 0.2, p.core, 0.9 * a);
    }
  }).then(() => {
    c.done();
    l.done();
  });
};

interface BubbleFlight {
  hover: Pt;
  dir0: number;
  target: Pt;
  formSecs: number;
  releaseAt: number;
  flySecs: number;
  r: number;
  bow: number;
  acid?: number;
}

/** One bubble's life up to contact: it swells, wobbles with light running round its rim, then is spat out with a trail of bubbles. */
const bubbleFlight = (layer: Layer, p: Palette, o: BubbleFlight): Promise<void> => {
  const acid = o.acid ?? 0;
  const q = acid > 0 ? acidOf(p, 0.5 * acid) : p;
  return flight(layer, p, {
    hover: o.hover,
    dir0: o.dir0,
    target: o.target,
    delay: 0,
    formSecs: o.formSecs,
    releaseAt: o.releaseAt,
    flySecs: o.flySecs,
    bow: o.bow,
    size: o.r * 2.6,
    silk: q.main,
    draw: (g, at, _dir, form, sweep, time) => bubble(g, at, o.r * (0.25 + 0.75 * ease.out(form)) * (1 + 0.05 * Math.sin(time * 14)), p, 1, { acid, sweep }),
    sat: (g, at, form, time) =>
      [0, 1, 2].forEach((i) => {
        const f = ramp(form, 0.15 + i * 0.2, 0.55 + i * 0.2);
        bubble(g, polar(at, o.dir0 + i * 2.1 + time * 1.5, o.r * (1.5 + 0.25 * i) * (0.5 + 0.5 * f), 0.8), o.r * 0.2 * f, p, 0.9, { acid });
      }),
    glow: (g, at, dir, form) => {
      const k = Math.min(1.4, 0.4 + 0.6 * form);
      halo(g, at, dir, o.r * 1.2 * k, o.r * 0.8, q, k);
    },
    trail: (pt, _dir, ly) => {
      if (Math.random() < 0.7) emit(ly, polar(pt, Math.random() * TAU, o.r * 0.6), { color: [p.core, q.main], kind: "ring", life: [0.3, 0.55], size: [4, 10], alpha: 0.8, speed: [10, 50], drag: 2, gravity: -40 });
    },
  });
};

// ---- basic: one bubble swells at the cannon, wobbles, is spat out ----

const basic = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    const hover = shift(h.from, 26, 36);
    const dir0 = Math.atan2(h.to.y - hover.y, h.to.x - hover.x);
    dustField(ctx.layer, hover, p, 6, 20, 0.7, { shape: "bubble", sink: -50, colors: [p.core, p.main] });
    if (dist(h.from, h.to) > 20) await bubbleFlight(ctx.layer, p, { hover, dir0, target: h.to, formSecs: 0.4, releaseAt: 0.6, flySecs: 0.2, r: 14, bow: 0 });
    splash(ctx.layer, h.to, hover, p, 0.65);
    ctx.onBeat?.(i);
    await wait(ctx.layer, 0.2);
  }
};

// ---- P: Endless Appetite: currents and coral motes are drawn in, then a gulp ----

const appetite = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const at = ctx.from;
  currents(ctx.layer, at, p, 0.55, 130, 5);
  void over(ctx.layer, 0.5, () => {
    const a = Math.random() * TAU;
    const r = 120;
    emit(ctx.layer, polar(at, a, r, 0.8), { color: [p.accent, p.core], kind: "dot", life: [0.2, 0.28], size: [6, 1.5], alpha: 1, speed: [r * 3.4, r * 3.8], angle: [a + Math.PI, a + Math.PI] });
  });
  glints(ctx.layer, at, p, 6, 60, 0.5, 24, [p.core, p.accent]);
  await wait(ctx.layer, 0.5);
  flash(ctx.layer, at, [p.accent], 30, 120, 0.16, 0.7);
  crown(ctx.layer, shift(at, 0, -40), p, 54, 50, 0.5, 1, 5);
  glints(ctx.layer, at, p, 5, 50, 0.2, 40, [p.core, p.accent]);
  dustField(ctx.layer, at, p, 14, 46, 1.0, { shape: "bubble", sink: -60, colors: [p.accent, p.core] });
  await wait(ctx.layer, 0.3);
};

// ---- Q: Corroding Bubble: an acid bubble swells, tension, is lobbed, pops into coral foam that eats at the foe ----

/** Coral bubbles fizzing on the target and popping one after another (the armor being eaten). Background. */
const fizz = (layer: Layer, at: Pt, p: Palette): void => {
  const c = canvas(layer, false);
  const l = canvas(layer);
  const items = Array.from({ length: 9 }, (_, i) => ({ pt: shift(at, (hash(i, 1) - 0.5) * 120, (hash(i, 2) - 0.5) * 150), t0: i * 0.07, life: 0.5, r: 6 + hash(i, 3) * 5 }));
  void over(layer, 0.95, (t) => {
    c.g.clear();
    l.g.clear();
    for (const it of items) {
      const u = (t * 0.95 - it.t0) / it.life;
      if (u < 0 || u > 1.2) continue;
      if (u < 0.8) bubble(c.g, shift(it.pt, 0, u * 12), it.r * ease.out(Math.min(1, u / 0.7)), p, 1, { acid: 1 });
      else glint4(l.g, it.pt, it.r * 2.2 * (1.2 - u) * 2.5, 0.3, p.core, 0.9);
    }
  }).then(() => {
    c.done();
    l.done();
  });
};

const corrodingBubble = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    const hover = shift(h.from, 0, 72);
    currents(ctx.layer, hover, p, 0.7, 100, 3);
    glints(ctx.layer, hover, p, 5, 50, 0.9, 24, [p.core, p.accent]);
    dustField(ctx.layer, hover, p, 8, 36, 1.0, { shape: "bubble", sink: -50, colors: [p.accent, p.core] });
    await bubbleFlight(ctx.layer, p, { hover, dir0: UP, target: h.to, formSecs: 0.7, releaseAt: 1.1, flySecs: 0.4, r: 32, bow: h.to.x >= h.from.x ? -70 : 70, acid: 1 });
    splash(ctx.layer, h.to, hover, p, 1.2, 1);
    fizz(ctx.layer, h.to, p);
    ctx.onBeat?.(i);
  }
  await wait(ctx.layer, 0.3);
};

// ---- E: Torrent Barrage: three ribbons of water spiral up round him, tighten, burst into a crown, hold, fall as droplets ----

const torrent = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const at = ctx.from;
  const BUILD = 1.0;
  const TENSION = 0.15;
  const HOLD = 0.45;
  const FADE = 0.4;
  const body = canvas(ctx.layer, false);
  const light = canvas(ctx.layer);
  const draw = (s: number, grow: number, tight: number, a: number): void => {
    body.g.clear();
    light.g.clear();
    const shake = tight > 0.8 ? Math.sin(s * 90) * 1.5 : 0;
    for (let j = 0; j < 3; j++) {
      const pts: Pt[] = [];
      for (let k = 0; k <= 18; k++) {
        const u = k / 18;
        const ang = (j * TAU) / 3 + u * 5.2 + s * 3.4;
        const rad = (66 - 26 * tight) * (0.55 + 0.45 * u);
        pts.push({ x: at.x + Math.cos(ang) * rad + shake, y: at.y - 34 + 160 * u * grow + Math.sin(ang) * rad * 0.4 });
      }
      stream(body.g, pts, 10, 2.5, p, a);
      for (let m = 0; m < 4; m++) {
        const f = (s * 0.8 + j * 0.33 + m * 0.25) % 1;
        const q = pts[Math.min(18, Math.floor(f * 18 * grow))];
        bubble(body.g, q, (3 + 2 * hash(j, m)) * grow, p, a);
      }
      const head = pts[Math.max(0, Math.floor(18 * grow))];
      glint4(light.g, head, 14 * Math.max(0, Math.sin(s * 13 + j * 2.1)) ** 3, 0.2, p.core, 0.95 * a);
      halo(light.g, polar(at, 0, 0), UP, 60 * grow, 26, p, 0.3 * grow * a);
    }
  };
  crown(ctx.layer, shift(at, 0, -48), p, 80, 40, 1.0, 0, 3);
  glints(ctx.layer, at, p, 8, 70, BUILD, 26);
  await over(ctx.layer, BUILD, (t) => draw(t * BUILD, ease.out(t), 0, 1));
  await over(ctx.layer, TENSION, (t) => draw(BUILD + t * TENSION, 1, t, 1));
  // release: the ribbons burst into a crown of water, foam and star glints
  flash(ctx.layer, at, [p.core], 50, 150, 0.18, 0.85);
  crown(ctx.layer, shift(at, 0, -50), p, 130, 120, 0.9, 0, 8);
  glints(ctx.layer, at, p, 10, 80, 0.35, 36);
  dustField(ctx.layer, at, p, 22, 70, 1.3, { shape: "bubble", sink: -60, colors: [p.core, p.main] });
  ctx.hops?.forEach((_h, i) => ctx.onBeat?.(i));
  void (async (): Promise<void> => {
    const t0 = BUILD + TENSION;
    await over(ctx.layer, HOLD, (t) => {
      draw(t0 + t * HOLD, 1, 0.35, 1);
      if (Math.random() < 0.15) glints(ctx.layer, shift(at, (Math.random() - 0.5) * 120, 30 + Math.random() * 110), p, 1, 4, 0.05, 26);
    });
    dustField(ctx.layer, shift(at, 0, 90), p, 22, 60, 1.2, { shape: "drop", sink: 70 });
    await over(ctx.layer, FADE, (t) => draw(t0 + HOLD + t * 0.4, 1 - 0.3 * t, 0.35, 1 - t));
    body.done();
    light.done();
  })();
  await wait(ctx.layer, 0.3);
};

// ---- R: Depth Charge: currents gather, a water mass forms above the board, tension, the column crashes down, a huge splash ----

/** The water column from `y0` (top) down to `y1`: dark body, main fill, lit strip, moving light streaks, thin rims, bubbles. Opaque layer. */
const waterColumn = (g: Graphics, x: number, y0: number, y1: number, w: number, p: Palette, time: number, a: number): void => {
  if (y0 - y1 < 3 || w < 3 || a <= 0.01) return;
  const n = 14;
  const edge = (off: number, k: number): number => off + Math.sin(time * 6 + k * 0.9) * w * 0.03;
  const L: Pt[] = [];
  const Rr: Pt[] = [];
  for (let k = 0; k <= n; k++) {
    const y = lerp(y0, y1, k / n);
    L.push({ x: x - w / 2 + edge(0, k), y });
    Rr.push({ x: x + w / 2 + edge(0, k + 3) * 0.6, y });
  }
  const bottom: Pt[] = [];
  for (let j = 8; j >= 0; j--) bottom.push({ x: lerp(L[n].x, Rr[n].x, j / 8), y: y1 - (j % 2 ? 0 : w * 0.1 * (0.5 + hash(j, 4))) });
  const poly = [...L, ...bottom.reverse().slice(0), ...Rr.slice().reverse()];
  fillPoly(g, poly, tint(p.deep, p.main, 0.15), 0.85 * a);
  fillPoly(g, [...L.map((q) => ({ x: q.x + w * 0.08, y: q.y })), ...Rr.slice().reverse().map((q) => ({ x: q.x - w * 0.12, y: q.y }))], p.main, 0.85 * a);
  fillPoly(g, [...L.map((q) => ({ x: q.x + w * 0.1, y: q.y })), ...L.slice().reverse().map((q) => ({ x: q.x + w * 0.28, y: q.y }))], tint(p.main, p.core, 0.55), 0.8 * a);
  const h = y0 - y1;
  for (let s = 0; s < 6; s++) {
    const xs = x - w * 0.4 + w * 0.8 * hash(s, 1);
    const len = 30 + 40 * hash(s, 2);
    const ys = y0 - ((time * 420 * (0.6 + hash(s, 3)) + hash(s, 4) * 500) % (h + len));
    line(g, { x: xs, y: Math.min(y0, ys + len) }, { x: xs, y: Math.max(y1, ys) }, 0.9, p.core, 0.75 * a);
  }
  for (let m = 0; m < 6; m++) {
    const by = y0 - ((time * 160 * (0.5 + hash(m, 5)) + hash(m, 6) * h) % h);
    bubble(g, { x: x - w * 0.42 + w * 0.84 * hash(m, 7), y: by }, 3 + 4 * hash(m, 8), p, 0.9 * a);
  }
  g.lineWidth = 0.9;
  g.strokeColor = col(p.core, 0.8 * a);
  g.moveTo(L[0].x, L[0].y);
  for (let k = 1; k <= n; k++) g.lineTo(L[k].x, L[k].y);
  g.stroke();
  g.strokeColor = col(tint(p.main, p.core, 0.4), 0.6 * a);
  g.moveTo(Rr[0].x, Rr[0].y);
  for (let k = 1; k <= n; k++) g.lineTo(Rr[k].x, Rr[k].y);
  g.stroke();
};

/** Thin flow lines spiralling in on the ground at `at` (the drain that marks the target), `u` 0..1 how far they have come. */
const drain = (g: Graphics, at: Pt, p: Palette, u: number, a: number): void => {
  for (let j = 0; j < 6; j++) {
    let prev = polar(at, (j * TAU) / 6, 120, 0.4);
    const steps = Math.floor(10 * u);
    for (let k = 1; k <= steps; k++) {
      const f = k / 10;
      const q = polar(at, (j * TAU) / 6 + f * 1.8, 120 * (1 - f * 0.9), 0.4);
      line(g, prev, q, 0.9, j % 2 ? p.accent : p.core, 0.8 * a);
      prev = q;
    }
    if (steps > 0) sliver(g, prev, 4, 1.8, UP, p.core, a);
  }
};

const depthCharge = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const k = ctx.power;
  const hops = hopsOf(ctx);
  const home = shift(ctx.from, 0, 30);
  const GATHER = 1.3;
  const TENSE = 0.7;
  const CRASH = 0.35;
  currents(ctx.layer, home, p, GATHER + TENSE - 0.2, 150, 6);
  void over(ctx.layer, GATHER + TENSE - 0.3, () => {
    const a = Math.random() * TAU;
    const r = 150;
    emit(ctx.layer, polar(home, a, r, 0.8), { color: [p.accent, p.core, p.main], kind: "dot", life: [0.24, 0.3], size: [7, 1.5], alpha: 1, speed: [r * 3.2, r * 3.6], angle: [a + Math.PI, a + Math.PI] });
  });
  glints(ctx.layer, home, p, 10, 70, GATHER + TENSE - 0.3, 28, [p.core, p.accent]);
  await Promise.all(
    hops.map(async (h, i) => {
      if (i > 0) await wait(ctx.layer, i * 0.1);
      const to = h.to;
      const top = { x: to.x, y: Math.min(to.y + 470, 520) };
      const body = canvas(ctx.layer, false);
      const light = canvas(ctx.layer);
      const frame = (time: number, w: number, y1: number, drainU: number, a: number): void => {
        body.g.clear();
        light.g.clear();
        waterColumn(body.g, top.x, top.y, y1, w, p, time, a);
        drain(light.g, shift(to, 0, -34), p, drainU, a);
        softBeam(light.g, { x: top.x, y: top.y }, { x: top.x, y: Math.max(y1, to.y) }, p, w * 0.9, 0.12 * a);
        glint4(light.g, { x: top.x - w * 0.25, y: lerp(top.y, y1, 0.5) }, 18 * Math.max(0, Math.sin(time * 9)) ** 4, 0.2, p.core, 0.9 * a);
      };
      // gather: a water mass forms up above the target while flow lines close on the ground below it
      await over(ctx.layer, GATHER, (t) => frame(t * GATHER, (36 + 56 * ease.out(t)) * k, top.y - (28 + 110 * ease.out(t)), t * 0.6, 1));
      // tension: the mass swells and stretches down in drips, the column trembles
      await over(ctx.layer, TENSE, (t) => {
        const jit = Math.sin(t * 80) * 2.5 * t;
        body.g.clear();
        light.g.clear();
        waterColumn(body.g, top.x + jit, top.y, top.y - (138 + 150 * ease.in(t)), (92 + 8 * t) * k, p, GATHER + t * TENSE, 1);
        drain(light.g, shift(to, 0, -34), p, 0.6 + 0.4 * t, 1);
        if (Math.random() < 0.5) emit(ctx.layer, { x: top.x + (Math.random() - 0.5) * 80 * k, y: top.y - 150 - 120 * t }, { color: [p.core, p.main], kind: "dot", additive: false, life: [0.4, 0.6], size: [7, 2], alpha: 0.9, speed: [0, 20], gravity: -420 });
      });
      // crash: the column drops onto the target
      await over(ctx.layer, CRASH, (t) => frame(GATHER + TENSE + t * CRASH, 100 * k, lerp(top.y - 288, to.y - 30, ease.in(t)), 1, 1));
      // the slam: a huge splash of fins, flash, droplets, foam, glints
      flash(ctx.layer, to, [p.core], 70 * k, 250 * k, 0.22, 1);
      crown(ctx.layer, shift(to, 0, -40), p, 190 * k, 190 * k, 1.0, 0, 11 + i);
      crown(ctx.layer, shift(to, 0, -34), p, 120 * k, 120 * k, 0.8, 1, 17 + i);
      glints(ctx.layer, to, p, 12, 90, 0.45, 48);
      void burst(ctx.layer, to, 26, { color: [p.main, p.core, tint(p.main, p.core, 0.5)], kind: "dot", additive: false, life: [0.4, 0.8], size: [10, 2], alpha: 0.95, speed: [200, 520], angle: [UP - 1.4, UP + 1.4], drag: 1.1, gravity: -320 });
      dustField(ctx.layer, to, p, 30, 90, 1.5, { shape: "bubble", sink: -60, colors: [p.core, p.main, p.accent] });
      dustField(ctx.layer, to, p, 26, 80, 1.5, { shape: "drop", sink: 50 });
      ctx.onBeat?.(i);
      // the column drains away behind the promise
      void over(ctx.layer, 0.45, (t) => frame(GATHER + TENSE + CRASH + t, 100 * k * (1 - 0.7 * t), lerp(to.y - 30, to.y - 40, t), 1, 1 - t)).then(() => {
        body.done();
        light.done();
      });
      await wait(ctx.layer, 0.3);
    }),
  );
};

const install = (): void => {
  registerSkillVfx("basic_krillmaw", basic);
  registerSkillVfx(skillKey("krillmaw", "p"), appetite);
  registerSkillVfx(skillKey("krillmaw", "q"), corrodingBubble);
  registerSkillVfx(skillKey("krillmaw", "e"), torrent);
  registerSkillVfx(skillKey("krillmaw", "r"), depthCharge);
};

install();
