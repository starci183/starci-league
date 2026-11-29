// VFX of Mordrek, the Gravedigger (docs/heroes/mordrek.md, docs/VFX.md): "Cinematic Graveyard", the style the owner approved on
// 2026-11-30 for every hero ("Phong cách chốt"), translated into grave dirt and ghost fire. Icons seen:
// art/mordrek/final/{p-grave-toll,q-shovel-strike,e-bury,r-last-rites}.png.
// He only ever hits the foe facing him, and every hit burns cards off the top of the foe's deck: the cards drop in from the top
// edge of the board, catch ghost-green fire and burn down, and the soul that comes off each one flies into his lamp. We draw the
// thin trace of the shovel (never the shovel itself, never a sword). Every skill plays four readable phases: the lamp flame grows
// and soul embers are pulled in (anticipation), a held beat of tension (the flame quivers, the shovel trace is drawn in light),
// a clean release (the stroke), a big payoff (soul flames, grave dirt, star glints) and slowly rising embers (aftermath).
// Flat cel forms: 3 tones (dark, body, lit), a ridge line, an inner glint, a 1 px bright rim. No circles: ripples are cracks in the
// ground, soul flames are tongues, the shield is a hexagon of spectral plates, the heal is wisps rising.
//
// Timings (seconds, speed 1): basic ~1.0, P ~0.8, Q ~1.8, E ~2.0, R ~3.0 (with two foes), burn alone ~1.0.
//   basic_mordrek: P icon (the lamp taking a soul): lamp flame grows (0.35), a trace is drawn (0.1), one chop, 1 card burned, wisp home.
//   mordrek_p:     P icon: no foe is hit; a soul wisp spirals into the lamp, the flame flares, embers rise (Grave Toll gains Souls).
//   mordrek_q:     Q icon (Shovel Strike): lamp gathers, the overhead trace is drawn in light and holds, a heavy stroke, grave dirt,
//                  the burned cards (meta.count, 3 default) and a soft green heal on him (wisps rising, no flash).
//   mordrek_e:     E icon (Bury): the shovel driven into the ground, cracks run from the point and a ghost-green plume rises, cards
//                  burn, then the Shield: a hexagon of spectral plates closes on Mordrek. Quick: the caller draws the chain ring.
//   mordrek_r:     R icon (Last Rites): the cards burn FIRST (5 default) and each soul feeds the lamp until the flame is huge and
//                  white, then one huge crescent stroke and a column of soul light on the foe. Biggest and brightest of the set.
//   mordrek_burn:  the burn that rides every hit, alone (meta.count cards from the top edge to the foe's graveyard, souls to the lamp).
import type { Graphics } from "cc";
import { angleOf, clamp, dist, ease, emit, flash, lerp, mix, oppositeOf, over, polar, rand, shift, sparks, TAU, tint, UP, wait } from "../helpers";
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

// ---- mordrek materials ----

const CARD_TOP = 330; // the top edge of the board: where the foe's deck is
const PAPER = 0x8a7a6a; // a card's dirt-brown body (the dust earth tone of the palette)
const lampOf = (ctx: VfxCtx): Pt => shift(ctx.from, -40, 8);

/** Ghost-green tones: dark, body, lit. */
const green = (p: Palette): Tones => [p.deep, p.main, tint(p.main, p.core, 0.5)];
/** Grave dirt tones: dark, body, lit. */
const DIRT: Tones = [0x2e251d, 0x5c4c3b, 0x8a7a6a];
/** Card paper tones, turning ghost green as `burn` grows. */
const paper = (p: Palette, burn: number): Tones => [tint(tint(PAPER, p.deep, 0.6), p.main, burn * 0.6), tint(PAPER, p.main, burn * 0.7), tint(tint(PAPER, p.core, 0.35), p.accent, burn)];

/** Outline of a flame tongue (a teardrop) from `base` along `dir`: wide near the base for a small `e`, wide near the tip for a big one. */
const tongue = (base: Pt, dir: number, len: number, wid: number, e: number, time: number, seed: number, sway = 0.3): Pt[] => {
  const cs = Math.cos(dir);
  const sn = Math.sin(dir);
  const L: Pt[] = [];
  const R: Pt[] = [];
  const n = 8;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const w = wid * 0.5 * Math.sin(Math.PI * Math.pow(t, e));
    const off = Math.sin(time * 7 + seed * 2 + t * 4) * wid * sway * t;
    const cx = base.x + cs * len * t - sn * off;
    const cy = base.y + sn * len * t + cs * off;
    L.push({ x: cx - sn * w, y: cy + cs * w });
    R.push({ x: cx + sn * w, y: cy - cs * w });
  }
  return [...L, ...R.reverse()];
};

/**
 * A ghost-green flame (a soul): dark outer tongue, body tongue, lit inner tongue, a ridge line, an inner glint and a thin rim.
 * `body` is the opaque layer, `light` the additive one. The tip trails away from the base (flicker sways it).
 */
const flame = (body: Graphics, light: Graphics, base: Pt, dir: number, len: number, wid: number, p: Palette, time: number, a: number, seed: number, e = 0.55): void => {
  if (len < 1 || a <= 0.01) return;
  const out = tongue(base, dir, len, wid, e, time, seed);
  fillPoly(body, out, p.deep, 0.9 * a);
  fillPoly(body, tongue(base, dir, len * 0.8, wid * 0.7, e, time, seed + 1), p.main, 0.95 * a);
  fillPoly(light, tongue(base, dir, len * 0.6, wid * 0.45, e, time + 0.1, seed + 2), p.accent, 0.85 * a);
  strokePath(light, [...out, out[0]], 0.9, p.accent, 0.8 * a);
  line(light, polar(base, dir, len * 0.12), polar(base, dir, len * 0.6), 0.8, p.core, 0.9 * a);
  diamond(light, polar(base, dir, len * 0.3), 1.2 + wid * 0.04, p.core, a);
};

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

/** Points of a quadratic curve a -> b bent through `c`. */
const bez = (a: Pt, c: Pt, b: Pt, n = 20): Pt[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    return { x: (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * c.x + t * t * b.x, y: (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * c.y + t * t * b.y };
  });

/** Points on an arc of radius `r` around `c` from angle `a0` sweeping `sweep`. */
const arcPts = (c: Pt, r: number, a0: number, sweep: number, n = 24): Pt[] => Array.from({ length: n + 1 }, (_, i) => polar(c, a0 + (sweep * i) / n, r));

/** The shovel stroke drawn in light along `pts` in `secs` (a bright comet); resolves at the end of the sweep, the tail fades behind. */
const strokeTrace = async (layer: Layer, pts: Pt[], p: Palette, secs: number, w: number): Promise<void> => {
  const c = canvas(layer);
  const tail = Math.round(pts.length * 0.6);
  await over(layer, secs, (t) => {
    c.g.clear();
    const head = Math.max(2, Math.round(ease.out(t) * (pts.length - 1)) + 1);
    const part = pts.slice(Math.max(0, head - tail), head);
    swoosh(c.g, part, w, p, 1);
    glint4(c.g, part[part.length - 1], w * 1.4, 0.3, p.core, 0.9);
  });
  void over(layer, 0.2, (t) => {
    c.g.clear();
    swoosh(c.g, pts.slice(-tail), w, p, 1 - t);
  }).then(() => c.done());
};

/** The shovel's path drawn in light before the blow: it appears from the top, brightens, a glint runs along it (tension). */
const shovelRaise = (layer: Layer, pts: Pt[], p: Palette, secs: number, w: number): Promise<void> => {
  const c = canvas(layer);
  return over(layer, secs, (t) => {
    c.g.clear();
    const n = Math.round(pts.length * ease.out(Math.min(1, t * 1.6)));
    const part = pts.slice(0, Math.max(2, n));
    swoosh(c.g, part, w * 0.7, p, 0.25 + 0.5 * t);
    const run = pts[Math.min(pts.length - 1, Math.floor(((t * 2.2) % 1) * (pts.length - 1)))];
    if (t > 0.3) glint4(c.g, run, 12 + 12 * t, 0.2, p.core, 0.9);
  }).then(() => c.done());
};

/** A branching grave crack running over the ground from `b`: thin dark line with a ghost-green glow inside; `pr` 0..1 is growth. */
const cracks = (g: Graphics, b: Pt, d: number, len: number, pr: number, p: Palette, seed: number, a: number, depth: number, sq = 0.4): void => {
  if (pr <= 0 || a <= 0.01) return;
  const at = (q: Pt): Pt => ({ x: q.x, y: b.y + (q.y - b.y) * sq });
  const walk = (o: Pt, dd: number, l: number, g0: number, dp: number, id: number): void => {
    const e = polar(o, dd + (hash(seed, id) - 0.5) * 0.3, l * g0);
    line(g, at(o), at(e), 1.5, 0x2e251d, 0.7 * a);
    line(g, at(o), at(e), 0.9, dp === depth ? p.accent : p.main, a * (0.5 + 0.4 * (dp / (depth + 1))));
    if (g0 > 0.9) diamond(g, at(e), 1.2 + dp * 0.4, p.core, a);
    if (dp <= 0) return;
    for (const f of [0.4, 0.7]) {
      const sub = ramp(g0, f, 1);
      if (sub <= 0) continue;
      const bp = polar(o, dd, l * f);
      for (const side of [-1, 1]) walk(bp, dd + side * (0.6 + 0.5 * hash(seed, id, f, side)), l * (0.34 + 0.16 * hash(seed, id + 1, f)), sub, dp - 1, id * 3 + (side > 0 ? 1 : 2));
    }
  };
  walk(b, d, len, pr, depth, 1);
};

/** A card of dirt-brown paper that turns ghost green and chars as `burn` goes 0..1. */
const paperCard = (g: Graphics, at: Pt, rot: number, size: number, p: Palette, burn: number, a: number, seed: number): void =>
  solid(g, rect(at, rot, size, size * 0.7), paper(p, burn), p.core, a, { seed, rim: burn > 0.1 ? p.accent : 0xc9b9a3 });

/** Embers of soul light that flicker and rise from `at` (a card burning, a flame dying). Background. */
const embers = (layer: Layer, at: Pt, p: Palette, n: number, spread: number, secs = 0.9): void => dustField(layer, at, p, n, spread, secs, 46);

/** A soul wisp leaving `from` and flying into `to` (the lamp): a flame head with a thin trail, embers shed on the way. */
const wisp = (ctx: VfxCtx, from: Pt, to: Pt, secs: number, size = 22): Promise<void> => {
  const p = ctx.palette;
  const body = canvas(ctx.layer, false);
  const light = canvas(ctx.layer);
  const side = rand(-0.25, 0.25) * dist(from, to);
  const d = angleOf(from, to);
  const trail: Pt[] = [];
  return over(ctx.layer, secs, (t) => {
    const u = t * t;
    const m = mix(from, to, u);
    const b = Math.sin(u * Math.PI) * side;
    const head = { x: m.x - Math.sin(d) * b, y: m.y + Math.cos(d) * b };
    trail.push(head);
    if (trail.length > 12) trail.shift();
    body.g.clear();
    light.g.clear();
    const dir = trail.length > 1 ? angleOf(trail[trail.length - 2], head) : d;
    if (trail.length > 1) taper(light.g, trail, 0, size * 0.35, col(p.main, 0.3));
    strokePath(light.g, trail, 0.9, p.core, 0.8);
    flame(body.g, light.g, head, dir + Math.PI, size * 1.5, size * 0.7, p, t * secs, 1, 3);
    if (Math.random() < 0.5) emit(ctx.layer, head, { color: [p.accent, p.main], kind: "blade", life: [0.15, 0.3], size: [6, 1.2], alpha: 0.9, speed: [10, 50], angle: [0, TAU], drag: 2, rotation: Math.random() * 3 });
  }).then(() => {
    body.done();
    light.done();
    lampFlare(ctx.layer, to, p, 0.7);
  });
};

/** The lamp taking a soul: its flame leaps up, a star glint, embers lift. */
const lampFlare = (layer: Layer, at: Pt, p: Palette, k: number): void => {
  const body = canvas(layer, false);
  const light = canvas(layer);
  void over(layer, 0.34, (t) => {
    body.g.clear();
    light.g.clear();
    const s = Math.sin(Math.min(1, t * 1.5) * Math.PI * 0.5) * (1 - ramp(t, 0.6, 1));
    flame(body.g, light.g, shift(at, 0, 4), UP, (24 + 50 * k) * s, (12 + 16 * k) * s, p, t, 1, 5);
    glint4(light.g, shift(at, 0, 22 * k), 34 * k * Math.sin(Math.min(1, t * 2) * Math.PI), 0.15, p.core, 1 - ramp(t, 0.7, 1));
  }).then(() => {
    body.done();
    light.done();
  });
  embers(layer, shift(at, 0, 14), p, Math.round(6 * k), 14, 0.8);
};

/** The lamp swelling while souls are gathered: its flame grows, little flames light beside it, embers are pulled in (anticipation). */
const lampGather = (layer: Layer, at: Pt, p: Palette, secs: number, k: number): Promise<void> => {
  const body = canvas(layer, false);
  const light = canvas(layer);
  return over(layer, secs, (t) => {
    body.g.clear();
    light.g.clear();
    const f = ease.out(t);
    flame(body.g, light.g, shift(at, 0, 4), UP, (16 + 46 * k) * f, (8 + 16 * k) * f, p, t * secs, 1, 7);
    for (let i = 0; i < 3; i++) {
      const s = ramp(t, 0.2 + i * 0.18, 0.6 + i * 0.18);
      flame(body.g, light.g, shift(at, (i - 1) * 20 * k, 2 - Math.abs(i - 1) * 3), UP + (i - 1) * 0.35, (10 + 20 * k) * s, (5 + 8 * k) * s, p, t * secs + i, 0.9, 11 + i);
    }
    softBeam(light.g, shift(at, 0, -6), shift(at, 0, 34 * k * f + 10), p, 10 * k, 0.5 * f);
    for (let j = 0; j < 2; j++) {
      const a = Math.random() * TAU;
      const r = (60 + Math.random() * 40) * k * (1.2 - t * 0.5);
      emit(layer, polar(at, a, r), { color: [p.accent, p.core, p.main], kind: "blade", life: [0.2, 0.26], size: [8, 1.5], alpha: 1, speed: [r * 4, r * 4.5], angle: [a + Math.PI, a + Math.PI], rotation: a });
    }
  }).then(() => {
    body.done();
    light.done();
  });
};

/**
 * Cards burned off the foe's deck: `n` cards fall from the top edge toward `at`, catch ghost-green fire, burn down, and each
 * one's soul flies home to the lamp. Runs in the background; the returned promise ends when the last card has gone.
 */
const burnCards = (ctx: VfxCtx, at: Pt, n: number, fall = 0.22, gap = 0.07): Promise<void> => {
  const p = ctx.palette;
  const shown = Math.max(1, Math.min(6, Math.round(n)));
  const lamp = lampOf(ctx);
  const jobs: Promise<void>[] = [];
  for (let i = 0; i < shown; i++) {
    const spreadX = (i - (shown - 1) / 2) * 26;
    const start = { x: at.x + spreadX * 1.4, y: CARD_TOP };
    const land = { x: at.x + spreadX, y: at.y + 62 };
    const spin = rand(-0.6, 0.6);
    const run = async (): Promise<void> => {
      await wait(ctx.layer, i * gap);
      const body = canvas(ctx.layer, false);
      const light = canvas(ctx.layer);
      await over(ctx.layer, fall, (t) => {
        body.g.clear();
        light.g.clear();
        const q = mix(start, land, t * t);
        line(light.g, mix(start, land, Math.max(0, t * t - 0.25)), q, 1, p.accent, 0.5);
        paperCard(body.g, q, 0.2 + spin * t, 24, p, 0, 1, i);
      });
      // ignites: the card turns ghost green, flames climb its edge and it burns down to embers
      const burnT = 0.4;
      await over(ctx.layer, burnT, (t) => {
        body.g.clear();
        light.g.clear();
        const q = shift(land, 0, 8 * t);
        const sc = 1 - 0.4 * t;
        paperCard(body.g, q, 0.2 + spin, 24 * sc, p, Math.min(1, t * 2.2), 1 - ramp(t, 0.6, 1), i);
        const life = ramp(t, 0, 0.3) * (1 - ramp(t, 0.75, 1));
        for (let j = 0; j < 3; j++) flame(body.g, light.g, shift(q, (j - 1) * 7, 9 * sc), UP, (16 + 12 * hash(i, j)) * life, 9, p, t * burnT, 1, i * 3 + j);
        if (Math.random() < 0.5) emit(ctx.layer, shift(q, rand(-8, 8), 6), { color: [p.core, p.accent, p.main], kind: "blade", life: [0.2, 0.34], size: [7, 1.4], alpha: 0.9, speed: [30, 90], angle: [UP - 0.5, UP + 0.5], gravity: -40, rotation: UP });
      });
      body.done();
      light.done();
      glints(ctx.layer, land, p, 2, 14, 0.15, 24);
      embers(ctx.layer, land, p, 6, 14, 0.8);
      await wisp(ctx, land, lamp, 0.3, 14);
    };
    jobs.push(run());
  }
  return Promise.all(jobs).then(() => undefined);
};

/** Grave dirt thrown up where the shovel lands: faceted clods, cracks running over the ground with a green glow, rising embers. */
const dirtBurst = (layer: Layer, foot: Pt, p: Palette, k: number): void => {
  chips(layer, foot, UP, 1.2, Math.round(9 * k), DIRT, 0xe0d0b8, k, 0.8);
  const c = canvas(layer);
  const rnd = seeded(foot.x + foot.y * 2);
  const arms = Array.from({ length: 5 }, (_, i) => ({ d: (i / 5) * TAU + rnd(), len: (50 + rnd() * 40) * k }));
  void over(layer, 0.8, (t) => {
    c.g.clear();
    const fade = 1 - ramp(t, 0.6, 1);
    for (const a of arms) cracks(c.g, foot, a.d, a.len, ease.out(ramp(t, 0, 0.5)), p, a.d * 5, fade, 2, 0.4);
  }).then(() => c.done());
  embers(layer, foot, p, Math.round(10 * k), 30 * k, 1);
};

/** The payoff on a struck foe: a small core flash, soul flames erupting, star glints, sparks, grave dirt. */
const soulPayoff = (layer: Layer, at: Pt, from: Pt, p: Palette, k: number): void => {
  flash(layer, at, [p.core], 30 * k, 100 * k, 0.12, 1);
  const body = canvas(layer, false);
  const light = canvas(layer);
  const tongues = Array.from({ length: 5 }, (_, i) => ({ x: (i - 2) * 16 * k, len: (36 + 36 * hash(i, 4)) * k, wid: (12 + 8 * hash(i, 6)) * k, start: i * 0.04 }));
  void over(layer, 0.55, (t) => {
    body.g.clear();
    light.g.clear();
    for (const [i, f] of tongues.entries()) {
      const s = ramp(t, f.start, f.start + 0.25) * (1 - ramp(t, 0.55, 1));
      flame(body.g, light.g, shift(at, f.x, -6), UP + (i - 2) * 0.12, f.len * s, f.wid * s, p, t, 1, i + 20);
    }
    glint4(light.g, at, 52 * k * Math.sin(Math.min(1, t * 2.4) * Math.PI), 0.3, p.core, 1 - ramp(t, 0.5, 1));
  }).then(() => {
    body.done();
    light.done();
  });
  glints(layer, at, p, Math.round(4 + 3 * k), 34 * k, 0.4, 30 * k);
  const back = angleOf(at, from);
  sparks(layer, at, Math.round(8 * k), [p.core, p.accent, p.main], [160, 400], { angle: [back - 1.2, back + 1.2], size: [18, 3], life: [0.2, 0.4] });
  dirtBurst(layer, shift(at, 0, -26), p, k);
};

/**
 * A soft green heal on `at` (nothing flashes, nothing is thrown): soul wisps rise on slow curves from below, thin light lines
 * stand over the card, 4-point glints and embers lift. Resolves when the wisps arrive (~0.55 s); the glow settles behind.
 */
const healFx = (layer: Layer, at: Pt, p: Palette, k: number): Promise<void> => {
  const body = canvas(layer, false);
  const light = canvas(layer);
  const ws = Array.from({ length: 5 }, (_, i) => ({ x: (i - 2) * 30 * k, ph: i * 1.3, delay: i * 0.06, hist: [] as Pt[] }));
  const T = 1;
  void over(layer, T, (t) => {
    body.g.clear();
    light.g.clear();
    const fade = 1 - ramp(t, 0.7, 1);
    for (const w of ws) {
      const u = ease.out(ramp(t, w.delay, w.delay + 0.55));
      const pos = { x: at.x + w.x * (1 - 0.7 * u) + Math.sin(u * 5 + w.ph) * 14, y: at.y - 60 + 110 * u };
      w.hist.push(pos);
      if (w.hist.length > 12) w.hist.shift();
      taper(light.g, w.hist, 0, 6 * k, col(p.main, 0.25 * fade));
      strokePath(light.g, w.hist, 0.9, p.core, 0.7 * fade);
      flame(body.g, light.g, pos, -UP, 30 * k * (0.5 + 0.5 * u), 12 * k, p, t * T, fade, 40 + w.ph);
    }
    for (let i = -2; i <= 2; i++) {
      const h = 90 * k * ease.out(ramp(t, 0.15 + Math.abs(i) * 0.05, 0.6)) * (1 - 0.25 * Math.abs(i));
      line(light.g, shift(at, i * 20 * k, -20), shift(at, i * 20 * k, -20 + h), 0.9, p.accent, 0.5 * fade);
    }
    const pulse = Math.max(0, Math.sin(t * 14)) ** 4;
    glint4(light.g, shift(at, 0, 30 * k), 26 * k * pulse * ramp(t, 0.2, 0.5), 0, p.core, fade * pulse);
  }).then(() => {
    body.done();
    light.done();
  });
  embers(layer, shift(at, 0, -20), p, Math.round(14 * k), 36 * k, 1.1);
  return wait(layer, 0.55);
};

/** A kite-shaped plate pointing along `dir`. */
const kite = (c: Pt, dir: number, len: number, wid: number): Pt[] => {
  const cs = Math.cos(dir);
  const sn = Math.sin(dir);
  const T = (u: number, v: number): Pt => ({ x: c.x + cs * u * len - sn * v * wid, y: c.y + sn * u * len + cs * v * wid });
  return [T(0.5, 0), T(0.1, 0.5), T(-0.5, 0), T(0.1, -0.5)];
};

/**
 * The soul shield: six spectral plates form around the card on a wide hexagon, slide inward edge to edge and lock; light runs
 * round the seams, then the shield dims into rising embers. Resolves at the lock (~0.55 s); the hold and dissolve run behind.
 */
const shieldFx = (layer: Layer, at: Pt, p: Palette): Promise<void> => {
  const body = canvas(layer, false);
  const light = canvas(layer);
  const tones = green(p);
  const T = 1.3;
  const R0 = 118;
  const R1 = 66;
  const SQ = 0.8;
  void over(layer, T, (t) => {
    body.g.clear();
    light.g.clear();
    const s = t * T;
    const close = ease.out(ramp(s, 0.05, 0.55));
    const r = lerp(R0, R1, close);
    const fade = 1 - ramp(s, 1.0, 1.3);
    const corners = Array.from({ length: 6 }, (_, i) => polar(at, 0.5 + (i * TAU) / 6, r, SQ));
    for (let i = 0; i < 6; i++) {
      const a = corners[i];
      const b = corners[(i + 1) % 6];
      const mid = mix(a, b, 0.5);
      const dir = angleOf(a, b);
      const form = ramp(s, i * 0.04, i * 0.04 + 0.3);
      halo(light.g, mid, dir, r * 0.5, 8, p, 0.5 * form * fade);
      solid(body.g, kite(mid, dir, r * 1.02, 22), tones, p.core, 0.92 * fade, { form, seed: i + 1, sweep: s > 0.55 ? ((s - 0.55) * 1.5 + i * 0.16) % 1 : undefined });
    }
    if (s > 0.5) {
      const k = ramp(s, 0.5, 0.65) * fade;
      for (let i = 0; i < 6; i++) {
        line(light.g, corners[i], corners[(i + 1) % 6], 0.9, p.core, 0.6 * k);
        diamond(light.g, corners[i], 1.6, p.core, k * (0.5 + 0.5 * Math.sin(s * 12 + i)));
      }
    }
    glint4(light.g, shift(at, 0, 10), 30 * ramp(s, 0.45, 0.6) * (1 - ramp(s, 0.6, 0.9)), 0.1, p.core, 1);
  }).then(() => {
    body.done();
    light.done();
  });
  glints(layer, at, p, 6, 70, 0.5, 30);
  void (async (): Promise<void> => {
    await wait(layer, 1.0);
    embers(layer, shift(at, 0, -20), p, 16, 60, 1.1);
  })();
  return wait(layer, 0.55);
};

/** The shovel stroke on `at`: its thin trace, then the payoff with grave dirt. */
const chop = async (ctx: VfxCtx, hop: Hop, k: number, wide = false): Promise<void> => {
  const p = ctx.palette;
  const at = hop.to;
  if (wide) {
    // a huge crescent over the foe
    await strokeTrace(ctx.layer, arcPts(shift(at, 0, -20), 86 * k * 0.7, UP + 1.15, -2.3, 28), p, 0.3, 22 * k);
  } else {
    await strokeTrace(ctx.layer, bez(shift(at, -50, 120), shift(at, -34, 8), shift(at, 14, -16), 18), p, 0.2, 12 * k);
  }
  soulPayoff(ctx.layer, at, hop.from, p, k);
};

/** The path the raised shovel will take, for the tension beat. */
const raisePts = (at: Pt, wide: boolean, k: number): Pt[] => (wide ? arcPts(shift(at, 0, -20), 86 * k * 0.7, UP + 1.15, -2.3, 28) : bez(shift(at, -50, 120), shift(at, -34, 8), shift(at, 14, -16), 18));

/** The hops of this play: the engine's, else one damage hop on the foe in front (he only hits the opposite slot). */
const hopsFor = (ctx: VfxCtx): Hop[] => {
  if (ctx.hops && ctx.hops.length) return ctx.hops;
  const tos = ctx.to.length ? ctx.to : [oppositeOf(ctx)];
  return tos.map((to) => ({ from: ctx.from, to, kind: "damage" as const }));
};

interface PlayOpts {
  cards: number;
  k: number;
  wide?: boolean;
  /** Anticipation seconds on the lamp, and the held tension seconds (the shovel trace in light). */
  gather: number;
  hold: number;
  /** Seconds kept after the last beat. */
  tail: number;
  /** Runs after each landed damage hop. */
  after?: (hop: Hop) => void;
  /** Make sure a heal / shield is shown even when the engine sent no such hop. */
  ensure?: "heal" | "shield";
}

/**
 * The common play: for every engine hop in order, anticipate and hold (first damage hop only), then land it and call onBeat on
 * that frame. The burn (meta.count cards, else `cards`) starts after the first damage hop and runs in the background.
 */
const play = async (ctx: VfxCtx, o: PlayOpts): Promise<void> => {
  const p = ctx.palette;
  const hops = hopsFor(ctx);
  const cards = ctx.meta?.count ?? o.cards;
  const lamp = lampOf(ctx);
  let burned = false;
  let anticipated = false;
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    if (h.kind === "damage") {
      if (!anticipated) {
        anticipated = true;
        const w = o.wide ?? false;
        void lampGather(ctx.layer, lamp, p, o.gather, Math.min(1.3, o.k));
        await wait(ctx.layer, o.gather * 0.9);
        await shovelRaise(ctx.layer, raisePts(h.to, w, o.k), p, o.hold, 12 * o.k);
      }
      await chop(ctx, h, o.k, o.wide);
      ctx.onBeat?.(i);
      o.after?.(h);
      if (!burned) {
        burned = true;
        void burnCards(ctx, h.to, cards);
      }
    } else if (h.kind === "heal") {
      await healFx(ctx.layer, h.to, p, ctx.power);
      ctx.onBeat?.(i);
    } else {
      await shieldFx(ctx.layer, h.to, p);
      ctx.onBeat?.(i);
    }
  }
  if (o.ensure && !hops.some((h) => h.kind === o.ensure)) {
    if (o.ensure === "heal") void healFx(ctx.layer, ctx.from, p, 0.8);
    else void shieldFx(ctx.layer, ctx.from, p);
  }
  await wait(ctx.layer, o.tail);
};

// ---- basic: lamp flame grows, a trace is drawn, one short chop, one card (~1.0 s) ----
registerSkillVfx(basicKey("mordrek"), (ctx) => play(ctx, { cards: 1, k: 0.8, gather: 0.35, hold: 0.1, tail: 0.3 }));

// ---- P: Grave Toll, the lamp taking a soul (no foe hit here: the burn rides the hits) (~0.8 s) ----
registerSkillVfx(skillKey("mordrek", "p"), async (ctx) => {
  const p = ctx.palette;
  const lamp = lampOf(ctx);
  void lampGather(ctx.layer, lamp, p, 0.3, 0.9);
  // a soul spirals in on a decaying spiral and is taken by the lamp
  const start = shift(lamp, 60, 90);
  const body = canvas(ctx.layer, false);
  const light = canvas(ctx.layer);
  const trail: Pt[] = [];
  await wait(ctx.layer, 0.15);
  await over(ctx.layer, 0.4, (t) => {
    const u = ease.in(t);
    const a = 1.2 + u * 8;
    const pos = polar(mix(start, lamp, u), a, 26 * (1 - u), 0.8);
    trail.push(pos);
    if (trail.length > 14) trail.shift();
    body.g.clear();
    light.g.clear();
    if (trail.length > 1) taper(light.g, trail, 0, 6, col(p.main, 0.3));
    strokePath(light.g, trail, 0.9, p.core, 0.85);
    flame(body.g, light.g, pos, trail.length > 1 ? angleOf(trail[trail.length - 2], pos) + Math.PI : 0, 28, 12, p, t, 1, 9);
  });
  body.done();
  light.done();
  lampFlare(ctx.layer, lamp, p, 1);
  glints(ctx.layer, lamp, p, 4, 24, 0.2, 28);
  ctx.onBeat?.(0);
  await wait(ctx.layer, 0.25);
});

// ---- Q: Shovel Strike. Gather, hold the trace, a heavy stroke, dirt, burned cards, a soft green heal (~1.8 s) ----
registerSkillVfx(skillKey("mordrek", "q"), (ctx) =>
  play(ctx, {
    cards: 3,
    k: 1,
    gather: 0.7,
    hold: 0.4,
    tail: 0.45,
    ensure: "heal",
  }),
);

// ---- E: Bury. The shovel driven into the ground, cracks and a ghost plume, cards, then a soul shield on him (~2.0 s) ----
registerSkillVfx(skillKey("mordrek", "e"), (ctx) => {
  const p = ctx.palette;
  return play(ctx, {
    cards: 4,
    k: 1.1,
    gather: 0.6,
    hold: 0.5,
    tail: 0.55,
    ensure: "shield",
    after: (h) => {
      // the shovel is in the ground: cracks run out and a plume of soul flames rises from the earth
      const body = canvas(ctx.layer, false);
      const light = canvas(ctx.layer);
      const foot = shift(h.to, 0, -30);
      void over(ctx.layer, 0.7, (t) => {
        body.g.clear();
        light.g.clear();
        const fade = 1 - ramp(t, 0.6, 1);
        for (let i = 0; i < 7; i++) {
          const s = ramp(t, i * 0.04, i * 0.04 + 0.3) * fade;
          flame(body.g, light.g, shift(foot, (i - 3) * 14, -2), UP + (i - 3) * 0.1, (50 + 40 * hash(i, 8)) * s, 16 * s, p, t, 1, 60 + i);
        }
        glint4(light.g, shift(foot, 0, 60), 40 * Math.sin(Math.min(1, t * 2) * Math.PI), 0.2, p.core, fade);
      }).then(() => {
        body.done();
        light.done();
      });
      dirtBurst(ctx.layer, foot, p, 1.2);
    },
  });
});

// ---- R: Last Rites. The cards burn first and feed the lamp until it is huge and white, then the big crescent and a column of soul light (~3.0 s) ----

/** A column of soul light over `at`: thin vertical lines standing up, flames climbing, wisps falling, star glints at the top. */
const soulColumn = (layer: Layer, at: Pt, p: Palette, k: number, secs = 0.8): void => {
  const body = canvas(layer, false);
  const light = canvas(layer);
  void over(layer, secs, (t) => {
    body.g.clear();
    light.g.clear();
    const fade = 1 - ramp(t, 0.6, 1);
    const up = ease.out(ramp(t, 0, 0.3));
    for (let i = -3; i <= 3; i++) {
      const h = 260 * up * (1 - Math.abs(i) * 0.1);
      line(light.g, shift(at, i * 8 * k, -20), shift(at, i * 8 * k, -20 + h), i === 0 ? 1.2 : 0.8, i === 0 ? p.core : p.accent, (i === 0 ? 0.95 : 0.5) * fade);
      const fl = ramp(t, 0.05 + Math.abs(i) * 0.04, 0.4);
      flame(body.g, light.g, shift(at, i * 12 * k, -16), UP, (60 + 60 * hash(i, 12)) * fl * fade, 16 * k, p, t, 1, 80 + i);
    }
    softBeam(light.g, shift(at, 0, -20), shift(at, 0, 220 * up), p, 40 * k, 0.5 * fade);
    glint4(light.g, shift(at, 0, 230 * up), 46 * k * fade, 0.1, p.core, fade);
  }).then(() => {
    body.done();
    light.done();
  });
};

registerSkillVfx(skillKey("mordrek", "r"), async (ctx) => {
  const p = ctx.palette;
  const hops = hopsFor(ctx);
  const first = hops.find((h) => h.kind === "damage") ?? hops[0];
  const cards = ctx.meta?.count ?? 5;
  const lamp = lampOf(ctx);
  const SWELL = 1.7;
  const TENSION = 0.4;
  const body = canvas(ctx.layer, false);
  const light = canvas(ctx.layer);
  // anticipation: the cards fall and burn, each soul feeding the lamp, whose flame grows and turns white
  void burnCards(ctx, first.to, cards, 0.2, 0.13);
  await over(ctx.layer, SWELL + TENSION, (t) => {
    body.g.clear();
    light.g.clear();
    const s = t * (SWELL + TENSION);
    const grow = ease.out(ramp(s, 0, SWELL));
    const tense = ramp(s, SWELL, SWELL + TENSION);
    const quiver = Math.sin(s * 70) * 2 * tense;
    const base = shift(lamp, quiver, 4);
    flame(body.g, light.g, base, UP, 40 + 130 * grow, 20 + 44 * grow, p, s, 1, 90);
    for (let i = 0; i < 4; i++) {
      const f = ramp(s, 0.25 + i * 0.28, 0.7 + i * 0.28);
      flame(body.g, light.g, shift(lamp, (i - 1.5) * 26 + quiver, 2), UP + (i - 1.5) * 0.3, (24 + 40 * grow) * f, (9 + 10 * grow) * f, p, s + i, 0.95, 95 + i);
    }
    softBeam(light.g, shift(lamp, 0, -8), shift(lamp, 0, 20 + 150 * grow), p, 14 + 26 * grow, 0.45 + 0.5 * tense);
    glint4(light.g, shift(lamp, 0, 40 + 70 * grow), 20 + 70 * tense, 0.12, p.core, 0.4 + 0.6 * tense);
    // the ground under the foe cracks open and glows while the lamp swells (tension)
    for (let i = 0; i < 4; i++) cracks(light.g, shift(first.to, 0, -26), (i / 4) * TAU + 0.5, 90, ease.out(ramp(s, 0.4 + i * 0.1, SWELL)), p, i * 3 + 1, 0.8, 2, 0.4);
  });
  body.done();
  light.done();
  flash(ctx.layer, lamp, [p.core], 50, 190, 0.2, 0.95);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    if (h.kind !== "damage") {
      if (h.kind === "heal") await healFx(ctx.layer, h.to, p, ctx.power);
      else await shieldFx(ctx.layer, h.to, p);
      ctx.onBeat?.(i);
      continue;
    }
    soulColumn(ctx.layer, h.to, p, 1.2, 0.8);
    await chop(ctx, h, ctx.power, true);
    flash(ctx.layer, h.to, [p.core], 90, 240, 0.22, 0.9);
    glints(ctx.layer, h.to, p, 8, 60, 0.3, 50);
    ctx.onBeat?.(i);
  }
  await wait(ctx.layer, 0.3);
});

// ---- the burn alone (meta.count cards) (~1.0 s) ----
registerSkillVfx(
  "mordrek_burn",
  async (ctx) => {
    const at = hopsFor(ctx)[0].to;
    void lampGather(ctx.layer, lampOf(ctx), ctx.palette, 0.3, 0.6);
    await burnCards(ctx, at, ctx.meta?.count ?? 1);
    ctx.onBeat?.(0);
  },
  "Đốt bài",
);
