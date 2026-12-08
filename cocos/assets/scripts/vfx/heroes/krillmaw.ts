// Default: krillmaw-v2 (sealed icons, code water); v1 and the cinematic implementation below remain selectable.
// Preserved cinematic VFX of Krillmaw, the Bubble Gunner: "Cinematic Crystal" in the material of water (docs/VFX.md, "Phong cách chốt"). Every skill plays
// four readable phases: water gathers and a bubble swells (anticipation), a held beat of tension (the bubble wobbles, light runs
// round its rim, currents tighten), a clean release (travel), a big payoff of splash fins, droplets and foam, then slow-settling
// droplets and rising foam (aftermath). Water is drawn as flat cel forms: bubbles with a shade band, a light band, a thin rim and
// a star glint; splash fins and ribbons in three tones with a thin ridge line; the water column with moving light streaks.
// No expanding circles: splashes are fins of water that rise and fall, light is star glints, edge sweeps and flickering droplets.
// Corrosive water tints toward the coral accent. No weapon drawn.
// Owner 2026-11-30: P, Q, E, R now play hand-painted sprites (assets/resources/vfx/krillmaw/, the keyframe sheets (deleted 2026-12-02; sprites live in assets/resources/vfx/krillmaw/))
// performed by this code (path, timing, scale, rotation, fade, additive glow, a few glints); the basic attack keeps its drawn bubble.
// P = three identical currents spiral in at 120 degrees carrying krill motes, a gulp on his card; Q = an acid bubble lobbed on a
// ballistic arc (it swells at mid-flight), corroding splash on the foe; E = one straight jet to the foe opposite, then a straight
// stream from that impact to every other foe; R = a brass depth-charge canister sinks onto the foe and bursts.
//
// Timings (seconds, speed 1): basic ~1.0, P ~1.2, Q ~1.6 per hit, E ~1.4, R ~1.9 (+0.5 tail). onBeat fires on each impact.
import { Color, gfx, Sprite, UIOpacity, UITransform, type Graphics, type Node } from "cc";
import { image } from "../../ui/kit";
import "../variants/krillmaw-v1";
import "../variants/krillmaw-v2";
import { defineVariant, VARIANTS } from "../variants/index";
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

// ---- painted sprites (owner, 2026-11-30: VFX = painted PNG sprites performed by code) ----
// The four skills below play hand-painted pieces (Codex gouache, the keyframe sheets (deleted 2026-12-02; sprites live in assets/resources/vfx/krillmaw/), frames by
// scripts/art/guides/krillmaw_vfx.py) from assets/resources/vfx/krillmaw/, each painted pointing RIGHT (0 rad); this code moves,
// scales, turns and fades them, adds light (additive glows) and a few glints. Water by physics: transparent, round droplets,
// a jet is one straight path, a lobbed bubble rides a ballistic arc toward the viewer (it swells at mid-flight).

/** One painted piece on the VFX layer; `additive` makes it add light instead of covering. */
interface Piece {
  node: Node;
  op: UIOpacity;
}

const piece = (layer: Layer, name: string, w: number, h: number, at: Pt, additive = false): Piece => {
  const node = image(layer, `vfx/krillmaw/${name}`, w, h, at.x, at.y);
  // Sprite keeps these blend factors at runtime; the 3.8 typings do not declare them (as in particles.ts).
  const blend = node.getComponent(Sprite) as unknown as { srcBlendFactor: number; dstBlendFactor: number };
  blend.srcBlendFactor = gfx.BlendFactor.SRC_ALPHA;
  blend.dstBlendFactor = additive ? gfx.BlendFactor.ONE : gfx.BlendFactor.ONE_MINUS_SRC_ALPHA;
  const op = node.addComponent(UIOpacity);
  op.opacity = 0;
  return { node, op };
};

/** Places a piece: position, rotation (rad, 0 = right), scale x / y and opacity 0..1. */
const pose = (p: Piece, at: Pt, rad: number, sx: number, alpha: number, sy = sx): void => {
  if (!p.node.isValid) return;
  p.node.setPosition(at.x, at.y);
  p.node.angle = (rad * 180) / Math.PI;
  p.node.setScale(sx, sy);
  p.op.opacity = Math.round(255 * clamp(alpha, 0, 1));
};

const drop = (...ps: Piece[]): void => ps.forEach((p) => p.node.isValid && p.node.destroy());

/** The muzzle of the water gun over Krillmaw's card (the claw on the card's right, firing up the board). */
const muzzleOf = (from: Pt): Pt => shift(from, 24, 46);

/**
 * A splash made exactly regular (owner, 2026-11-30): `n` identical copies of the ONE painted water tongue ("fin", 512x256,
 * origin at its left centre, pointing right) placed at exactly equal angles across `spread` round `dir`, all the same size.
 * `grow` 0..1 throws them out, `alpha` fades them; `acid` tints them coral. Returns the pieces so the caller can pose/drop them.
 */
const fanOf = (layer: Layer, at: Pt, n: number, len: number, acid = false): Piece[] =>
  Array.from({ length: n }, () => {
    const f = piece(layer, "fin", len, len / 2, at);
    if (acid) f.node.getComponent(Sprite)!.color = new Color(255, 190, 170, 255);
    return f;
  });

const poseFan = (fins: Piece[], at: Pt, dir: number, spread: number, grow: number, alpha: number): void => {
  const n = fins.length;
  fins.forEach((f, k) => {
    const a = n === 1 ? dir : dir - spread / 2 + (spread * k) / (n - 1);
    const s = 0.2 + 0.8 * grow;
    // the fin's origin is its left centre: shift the node centre half a length out along its angle
    const w = (f.node.getComponent(UITransform)?.width ?? 0) * s;
    pose(f, polar(at, a, w / 2), a, s, alpha);
  });
};

/** Aqua-white glint colours of water. */
const WATER_GLINT = (p: Palette): number[] => [0xffffff, p.core, p.main];

// ---- P: Endless Appetite: three identical currents spiral in at 120 degrees, carrying krill motes, then a gulp ----

/** A point of the log spiral r = R0 e^(-B s) (flattened 0.62 in y: the board recedes), arm j of 3, s 0..TURN. */
const SPIRAL = { R0: 210, B: 0.42, TURN: 1.6 * Math.PI, FLAT: 0.62, A0: -Math.PI / 6 };
const spiralAt = (c: Pt, j: number, s: number): Pt => {
  const a = SPIRAL.A0 + (j * TAU) / 3 + s;
  const r = SPIRAL.R0 * Math.exp(-SPIRAL.B * s);
  return { x: c.x + r * Math.cos(a), y: c.y + SPIRAL.FLAT * r * Math.sin(a) };
};

const appetite = async (ctx: VfxCtx): Promise<void> => {
  const { layer, palette: p } = ctx;
  const at = ctx.from;
  const DRAW = 0.75;
  const glow = piece(layer, "glow", 170, 128, at, true);
  const arms = [0, 1, 2].map(() => ({ wisp: piece(layer, "current", 120, 44, at, true), motes: [0, 1].map(() => piece(layer, "mote", 40, 19, at)) }));
  // 1+2: the currents swirl in along their spirals, each carrying two motes; the glow under the card gathers
  await over(layer, DRAW, (t) => {
    pose(glow, at, 0, 0.5 + 0.5 * t, 0.55 * t);
    arms.forEach((arm, j) => {
      const s = ease.inOut(t) * SPIRAL.TURN;
      const head = spiralAt(at, j, s);
      const ahead = spiralAt(at, j, s + 0.08);
      const dir = Math.atan2(ahead.y - head.y, ahead.x - head.x);
      const shrink = Math.exp(-SPIRAL.B * s);
      pose(arm.wisp, head, dir, 0.4 + 0.8 * shrink, 0.8 * Math.min(1, t * 4) * (1 - ramp(t, 0.85, 1)));
      arm.motes.forEach((m, k) => {
        const sm = Math.max(0, s - 0.35 - k * 0.4);
        const q = spiralAt(at, j, sm);
        const q2 = spiralAt(at, j, sm + 0.08);
        pose(m, q, Math.atan2(q2.y - q.y, q2.x - q.x), 0.45 + 0.75 * Math.exp(-SPIRAL.B * sm), Math.min(1, t * 5) * (1 - ramp(t, 0.9, 1)));
      });
    });
  });
  arms.forEach((a) => drop(a.wisp, ...a.motes));
  // 3: the gulp ON the card: the glow swells and closes, a few glints, small bubbles rise
  glints(layer, at, p, 4, 46, 0.25, 26, WATER_GLINT(p));
  dustField(layer, at, p, 10, 40, 1.0, { shape: "bubble", sink: -55, colors: [p.core, p.accent] });
  await over(layer, 0.3, (t) => pose(glow, at, 0, 1 + 0.25 * Math.sin(t * Math.PI), 0.55 + 0.35 * Math.sin(t * Math.PI)));
  // 4: afterglow
  void over(layer, 0.35, (t) => pose(glow, at, 0, 1 - 0.3 * t, 0.55 * (1 - t))).then(() => drop(glow));
  await wait(layer, 0.15);
};

// ---- Q: Corroding Bubble: an acid bubble swells at the gun, is lobbed (ballistic toward the viewer), pops corroding the foe ----

const corrodingBubble = async (ctx: VfxCtx): Promise<void> => {
  const { layer, palette: p } = ctx;
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    const from = muzzleOf(h.from);
    const dir = Math.atan2(h.to.y - from.y, h.to.x - from.x);
    const R = 46; // the bubble's size at the muzzle, px
    const glow = piece(layer, "glow", 130, 98, from, true);
    const trail = piece(layer, "bubble-trail", 150, 52, from);
    const ball = piece(layer, "bubble", R, R, from);
    // 1 charge (0.55 s): the bubble swells out of the muzzle and wobbles (a water film), the glow gathers under it
    await over(layer, 0.55, (t) => {
      const f = ease.out(t);
      const wob = 0.06 * Math.sin(t * 34) * t;
      pose(glow, from, 0, 0.5 + 0.5 * f, 0.6 * f);
      pose(ball, shift(from, 0, 6 * f), 0, (0.3 + 0.7 * f) * (1 + wob), 1, (0.3 + 0.7 * f) * (1 - wob));
    });
    // 2 travel (0.45 s): one straight line on the board; height h = 4t(1-t) toward the viewer swells it by up to 60 %
    const len = dist(from, h.to);
    await over(layer, 0.45, (t) => {
      const at = { x: lerp(from.x, h.to.x, t), y: lerp(from.y, h.to.y, t) };
      const lift = 1 + 0.6 * 4 * t * (1 - t);
      pose(ball, at, 0, lift, 1);
      const span = Math.min(len * t, 150);
      pose(trail, polar(at, dir + Math.PI, span * 0.5 + R * 0.3), dir, Math.max(0.15, span / 150), 0.85, lift);
      pose(glow, from, 0, 1 - 0.4 * t, 0.6 * (1 - t));
    });
    drop(ball, glow);
    // 3 impact ON the card: the acid splash spreads forward and eats in; fizz, glints; the number
    const hit = fanOf(layer, h.to, 5, 70, true);
    const flare = piece(layer, "glow", 170, 128, h.to, true);
    ctx.onBeat?.(i);
    glints(layer, h.to, p, 4, 40, 0.3, 26, [0xffffff, p.accent]);
    fizz(layer, h.to, p);
    await over(layer, 0.4, (t) => {
      const f = ease.out(t);
      poseFan(hit, h.to, dir, (100 * Math.PI) / 180, f, 1);
      pose(flare, h.to, 0, 0.6 + 0.4 * f, 0.8 * (1 - t));
      pose(trail, trail.node.position as unknown as Pt, dir, Math.max(0.05, trail.node.scale.x * (1 - 0.15)), 0.85 * (1 - t));
    });
    // 4 afterglow: the splash fades while a few coral bubbles rise
    dustField(layer, h.to, p, 8, 40, 1.0, { shape: "bubble", sink: -45, colors: [p.accent, p.core] });
    void over(layer, 0.45, (t) => poseFan(hit, h.to, dir, (100 * Math.PI) / 180, 1, 1 - t)).then(() => drop(...hit, flare, trail));
    await wait(layer, 0.15);
  }
};

// ---- E: Torrent Barrage: one straight jet from the gun to the foe opposite, then from that impact a straight stream to every
// other foe (his attacks now hit them all) ----

/** A straight jet piece spanning a -> b (the jet sprite is 230x56, flowing right), grown to `f` of the way. */
const jetPose = (j: Piece, a: Pt, b: Pt, f: number, alpha: number, thick = 1): void => {
  const L = dist(a, b) * f;
  const dir = Math.atan2(b.y - a.y, b.x - a.x);
  pose(j, polar(a, dir, L / 2), dir, Math.max(0.02, L / 230), alpha, thick);
};

const torrent = async (ctx: VfxCtx): Promise<void> => {
  const { layer, palette: p } = ctx;
  const from = muzzleOf(ctx.from);
  const foes = ctx.rows.foe.length ? ctx.rows.foe : ctx.to;
  const first = foes.length ? foes.reduce((a, b) => (Math.abs(b.x - ctx.from.x) < Math.abs(a.x - ctx.from.x) ? b : a)) : shift(ctx.from, 0, 340);
  const others = foes.filter((f) => f !== first);
  const glow = piece(layer, "glow", 140, 105, from, true);
  // 1 charge (0.45 s): pressure builds at the muzzle; droplets bead and glint
  glints(layer, from, p, 3, 20, 0.4, 22, WATER_GLINT(p));
  await over(layer, 0.45, (t) => pose(glow, from, 0, 0.4 + 0.6 * ease.out(t), 0.7 * t));
  // 2 travel (0.22 s): one straight jet to the foe opposite
  const main = piece(layer, "jet", 230, 56, from);
  await over(layer, 0.22, (t) => jetPose(main, from, first, ease.in(t), 1));
  // 3 impact: a splash ON that card, and from it a straight stream to every other foe at once
  const all = [first, ...others];
  const hits = all.map((to) => fanOf(layer, to, 5, 62));
  const SPRAY = (110 * Math.PI) / 180;
  const forks = others.map(() => piece(layer, "jet", 230, 56, first));
  const dirMain = Math.atan2(first.y - from.y, first.x - from.x);
  ctx.hops?.forEach((_h, i) => ctx.onBeat?.(i));
  glints(layer, first, p, 4, 40, 0.3, 26, WATER_GLINT(p));
  await over(layer, 0.3, (t) => {
    const f = ease.out(t);
    poseFan(hits[0], first, dirMain, SPRAY, f, 1);
    jetPose(main, from, first, 1, 1 - 0.5 * t);
    forks.forEach((fk, k) => jetPose(fk, first, others[k], ease.in(t), 1, 0.7));
    pose(glow, from, 0, 1, 0.7 * (1 - t));
  });
  others.forEach((o) => glints(layer, o, p, 2, 30, 0.2, 22, WATER_GLINT(p)));
  await over(layer, 0.25, (t) => {
    const f = ease.out(t);
    others.forEach((o, k) => poseFan(hits[k + 1], o, Math.atan2(o.y - first.y, o.x - first.x), SPRAY, 0.8 * f, 1));
    forks.forEach((fk, k) => jetPose(fk, first, others[k], 1, 1 - t, 0.7));
    jetPose(main, from, first, 1, 0.5 * (1 - t));
  });
  drop(main, glow, ...forks);
  // 4 afterglow: the splashes fall as round droplets and fade
  all.forEach((o) => dustField(layer, o, p, 8, 40, 1.0, { shape: "drop", sink: 60 }));
  const dirOf = (k: number): number => (k ? Math.atan2(all[k].y - first.y, all[k].x - first.x) : dirMain);
  void over(layer, 0.4, (t) => hits.forEach((fan, k) => poseFan(fan, all[k], dirOf(k), SPRAY, k ? 0.8 : 1, 1 - t))).then(() => hits.forEach((fan) => drop(...fan)));
  await wait(layer, 0.2);
};

// ---- R: Depth Charge: a brass canister appears above the foe, sinks onto it nose-down (accelerating, tilted 12 degrees),
// bubbles rising behind it, and bursts ON the card ----

const depthCharge = async (ctx: VfxCtx): Promise<void> => {
  const { layer, palette: p } = ctx;
  const k = ctx.power;
  const hops = hopsOf(ctx);
  // the gun's charge on the caster's card while the canister forms
  const home = piece(layer, "glow", 140, 105, muzzleOf(ctx.from), true);
  void over(layer, 0.7, (t) => pose(home, muzzleOf(ctx.from), 0, 0.5 + 0.5 * t, 0.6 * Math.sin(t * Math.PI))).then(() => drop(home));
  await Promise.all(
    hops.map(async (h, i) => {
      if (i > 0) await wait(layer, i * 0.12);
      const to = h.to;
      const hover = shift(to, 0, 150);
      const tilt = -Math.PI / 2 + (12 * Math.PI) / 180; // nose down, 12 degrees off the vertical
      const can = piece(layer, "canister", 92 * k, 46 * k, hover);
      const column = piece(layer, "bubble-column", 120 * k, 45 * k, hover);
      const glow = piece(layer, "glow", 150 * k, 112 * k, hover, true);
      // 1 charge (0.6 s): the canister fades in above the card, swaying; the glow under it
      await over(layer, 0.6, (t) => {
        const f = ease.out(t);
        pose(can, shift(hover, 0, 20 * (1 - f)), tilt + 0.06 * Math.sin(t * 9), 0.7 + 0.3 * f, f);
        pose(glow, hover, 0, 0.6 + 0.4 * f, 0.45 * f);
      });
      // 2 travel (0.42 s): it sinks straight down, accelerating (y = y0 + d t^2); bubbles rise in a column behind it
      const end = shift(to, 0, 14);
      await over(layer, 0.42, (t) => {
        const at = { x: hover.x, y: lerp(hover.y, end.y, t * t) };
        pose(can, at, tilt, 1, 1);
        pose(column, shift(at, 0, 62 * k), Math.PI / 2, 0.6 + 0.4 * t, 0.9);
        pose(glow, hover, 0, 1, 0.45 * (1 - t));
      });
      drop(can, glow);
      // 3 impact ON the card: the burst of water fins blasts up out of it, a flash, glints; the number
      const burstP = fanOf(layer, to, 7, 96 * k);
      const BLAST = (150 * Math.PI) / 180; // 7 identical fins at exactly equal angles, fanned upward
      const flare = piece(layer, "glow", 220 * k, 165 * k, to, true);
      ctx.onBeat?.(i);
      glints(layer, to, p, 6, 60 * k, 0.4, 34, WATER_GLINT(p));
      await over(layer, 0.45, (t) => {
        const f = ease.out(t);
        poseFan(burstP, to, Math.PI / 2, BLAST, f, 1);
        pose(flare, to, 0, 0.6 + 0.5 * f, 0.9 * (1 - t));
        pose(column, shift(column.node.position as unknown as Pt, 0, 3), Math.PI / 2, column.node.scale.x, 0.9 * (1 - t));
      });
      // 4 afterglow: the burst falls back as droplets, bubbles keep rising
      dustField(layer, to, p, 18, 70 * k, 1.4, { shape: "bubble", sink: -60, colors: [p.core, p.main] });
      dustField(layer, to, p, 14, 60 * k, 1.3, { shape: "drop", sink: 55 });
      void over(layer, 0.5, (t) => poseFan(burstP, to, Math.PI / 2, BLAST, 1, 1 - t)).then(() => drop(...burstP, flare, column));
      await wait(layer, 0.2);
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

defineVariant("krillmaw-cinematic", "krillmaw", "Bản cũ: dòng xoáy và thủy lôi", install);
VARIANTS.get("krillmaw-v2")?.install();
