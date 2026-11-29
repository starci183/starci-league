// VFX of Noctua, the Moth Lantern, in the "Cinematic" style the owner approved on 2026-11-30 for every hero (docs/VFX.md, "Phong cách
// chốt"; reference heroes/lirien.ts). Her material is night-hunter light: needle-thin faceted blades with a ridge and a gold ribbon
// winding round them, a faceted cage lantern pouring a cone of thin rays, silver-lilac moths whose wings are faceted forms, owl-eye
// almonds with a slit pupil and star glints, and pale scale-powder that flickers as it falls. No circles and no expanding rings;
// lines are about 1 px. Every skill plays four phases: the form builds facet by facet, a held beat of tension (quiver, light running
// along the rims), a clean release, a big payoff, slow flickering powder.
// Icons: p-owl-eyes, q-needle-thrust, e-lantern-lure, r-moth-swarm (art/noctua/final).
//
// basic_noctua  a needle forms facet by facet behind the opposite card, is drawn back, and stabs (a short lunge, nothing flies far);
//               the puncture throws thin spokes, a star glint and scale powder. One beat per hop. ~1.0 s.
// noctua_p      Owl Eyes: two silver wing sweeps draw out and a gold eye with a slit pupil forms facet by facet on her, blinks,
//               and dissolves into powder. Light, self only, no beat (nothing is hit). ~0.8 s.
// noctua_q      Needle Thrust: a main needle and two flank needles form at her with gold motes drawn in, aim while two gold ribbons
//               wind round them, then the main needle lunges along the real hop and punctures the foe; one beat per hop. ~1.8 s.
// noctua_e      Lantern Lure: a cage lantern forms in her hand, swings, is lobbed in an arc over the target (the beat is the landing)
//               and hangs there swaying, pouring a cone of thin rays on it while moths flit in the light; it dissolves into powder. ~2.0 s.
// noctua_r      Moth Swarm: moths condense out of powder round her, hold in a quivering swarm with a gold thread through it, then
//               curl out to EVERY hop target in engine order (three moths each), dust it with pale powder and close an owl eye over
//               it (Blind); one beat per group arriving. The biggest and brightest of the kit (ctx.power). ~3.0 s.
import type { Graphics } from "cc";
import { clamp, ease, emit, fly, flash, lerp, over, polar, shift, sparks, TAU, tint, UP, wait } from "../helpers";
import { canvas, col, softBeam } from "../kit";
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import { taper } from "../shape";
import type { Hop, Palette, Pt, VfxCtx } from "../types";

type Layer = VfxCtx["layer"];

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
const pmix = (a: Pt, b: Pt, t: number): Pt => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) });
const aim = (a: Pt, b: Pt): number => Math.atan2(b.y - a.y, b.x - a.x);

/** A thin line (about 1 px). */
const line = (g: Graphics, a: Pt, b: Pt, w: number, color: number, alpha: number): void => {
  if (alpha <= 0.01) return;
  g.lineWidth = w;
  g.strokeColor = col(color, alpha);
  g.moveTo(a.x, a.y);
  g.lineTo(b.x, b.y);
  g.stroke();
};

/** A thin line along several points. */
const trace = (g: Graphics, pts: Pt[], w: number, color: number, alpha: number, closed = false): void => {
  if (alpha <= 0.01 || pts.length < 2) return;
  g.lineWidth = w;
  g.strokeColor = col(color, alpha);
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  if (closed) g.close();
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

/** A 4-point star glint (long thin cross) at `c`. */
const glint4 = (g: Graphics, c: Pt, r: number, rot: number, color: number, alpha: number): void => {
  if (r < 0.5 || alpha <= 0.01) return;
  const pts: Pt[] = [];
  for (let i = 0; i < 8; i++) pts.push(polar(c, rot + (i * TAU) / 8, i % 2 === 0 ? r : r * 0.14));
  fillPoly(g, pts, color, alpha);
};

/** A tiny rhombus. */
const diamond = (g: Graphics, c: Pt, r: number, color: number, alpha: number): void => fillPoly(g, [{ x: c.x, y: c.y + r * 1.5 }, { x: c.x + r, y: c.y }, { x: c.x, y: c.y - r * 1.5 }, { x: c.x - r, y: c.y }], color, alpha);

/** A mote shape: how a hero's flickering dust looks (rhombus, ember, leaf, scale...). */
type Mote = (g: Graphics, c: Pt, r: number, color: number, alpha: number, ph: number) => void;

/**
 * A faceted cel form, built facet by facet (`f` 0..1): dark body, shaded half, lit half, two light facets, a sliver facet, a ridge
 * line, an inner glint and a thin bright rim. `rim[0]` is the tip, `rim[tailIdx]` the tail; the points between them are one side.
 * `sweep` 0..1 runs one bright segment along the rim. Opaque layer.
 */
const facetForm = (g: Graphics, rim: Pt[], tailIdx: number, p: Palette, f: number, a = 1, sweep?: number): void => {
  const n = rim.length;
  const tip = rim[0];
  const tail = rim[tailIdx];
  const ridge = (t: number): Pt => pmix(tip, tail, t);
  const shade = tint(p.main, p.deep, 0.45);
  const lit = tint(p.main, p.accent, 0.45);
  const size = Math.hypot(tail.x - tip.x, tail.y - tip.y);
  fillPoly(g, rim, p.deep, Math.min(1, 0.4 + f * 3) * a);
  fillPoly(g, rim.slice(0, tailIdx + 1), shade, ramp(f, 0.2, 0.42) * a);
  fillPoly(g, [rim[0], ...rim.slice(tailIdx)], p.main, ramp(f, 0.32, 0.55) * a);
  fillPoly(g, [tip, rim[1], ridge(0.42)], p.accent, 0.9 * ramp(f, 0.5, 0.7) * a);
  fillPoly(g, [tip, rim[n - 1], ridge(0.36)], lit, 0.9 * ramp(f, 0.58, 0.78) * a);
  fillPoly(g, [ridge(0.5), rim[Math.max(1, tailIdx - 1)], ridge(0.86)], tint(p.accent, p.main, 0.4), 0.7 * ramp(f, 0.66, 0.85) * a);
  line(g, tip, tail, 0.8, p.core, 0.7 * ramp(f, 0.72, 0.92) * a);
  diamond(g, ridge(0.3), 0.8 + size * 0.03, p.core, ramp(f, 0.8, 1) * a);
  trace(g, rim, 0.9, p.accent, 0.85 * a, true);
  if (sweep !== undefined && sweep > 0 && sweep < 1 && f > 0.9) {
    const at = (u: number): Pt => {
      const x = (((u % 1) + 1) % 1) * n;
      const i = Math.floor(x);
      return pmix(rim[i], rim[(i + 1) % n], x - i);
    };
    const f0 = sweep * 1.2;
    for (let k = 0; k < 6; k++) line(g, at(f0 + k * 0.03), at(f0 + (k + 1) * 0.03), 1.3 - k * 0.1, p.core, (1 - k / 6) * a);
  }
};

/** A local frame at `c` heading `dir` for forms: `T(u, v)` with u along the heading and v to the left, in units of len / wid. */
const frame = (c: Pt, dir: number, len: number, wid: number): ((u: number, v: number) => Pt) => {
  const cs = Math.cos(dir);
  const sn = Math.sin(dir);
  return (u, v) => ({ x: c.x + cs * u * len - sn * v * wid, y: c.y + sn * u * len + cs * v * wid });
};

/** Soft elongated light behind a form (a beam along its axis, never a circle). Additive layer. */
const halo = (g: Graphics, c: Pt, dir: number, len: number, wid: number, p: Palette, k: number): void => {
  softBeam(g, polar(c, dir + Math.PI, len * 0.7), polar(c, dir, len * 0.7), p, wid * 1.8, 0.5 * k);
  softBeam(g, polar(c, dir + UP, wid * 1.4), polar(c, dir - UP, wid * 1.4), p, wid * 0.7, 0.25 * k);
};

/** Star glints at the tip and shoulder of a form, each on its own beat. Additive layer. */
const facetGlints = (g: Graphics, c: Pt, dir: number, len: number, wid: number, p: Palette, time: number, seed: number, k = 1): void => {
  const spots: [number, number][] = [[0.5, 0], [0.12, 0.4], [-0.3, -0.22]];
  spots.forEach(([u, v], i) => {
    const pulse = Math.max(0, Math.sin(time * 6 + seed * 3 + i * 2.1)) ** 8;
    const at = { x: c.x + Math.cos(dir) * u * len - Math.sin(dir) * v * wid, y: c.y + Math.sin(dir) * u * len + Math.cos(dir) * v * wid };
    glint4(g, at, (6 + len * 0.22) * pulse * k, dir + 0.2, p.core, 0.95 * pulse);
  });
};

/** Star glints that pop and fade at random moments within `secs`. */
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

/** Flickering dust: motes catch the light, hang, then drift (`fall` 1 down, -1 up). Background. */
const dustField = (layer: Layer, at: Pt, p: Palette, n: number, spread: number, secs = 1.3, mote: Mote = (g, c, r, k, a) => diamond(g, c, r, k, a), fall = 1): void => {
  const c = canvas(layer);
  const list = p.dust ?? [p.accent, p.core];
  const bits = Array.from({ length: n }, () => ({
    x: at.x + (Math.random() - 0.5) * spread * 2,
    y: at.y + (Math.random() - 0.5) * spread,
    vx: (Math.random() - 0.5) * 40,
    vy: 20 + Math.random() * 50,
    ph: Math.random() * TAU,
    r: 1.2 + Math.random() * 2.2,
    life: 0.6 + Math.random() * 0.4,
    col: Math.random() < 0.4 ? p.accent : list[Math.floor(Math.random() * list.length)],
  }));
  void over(layer, secs, (t) => {
    c.g.clear();
    const time = t * secs;
    for (const b of bits) {
      const u = time / (secs * b.life);
      if (u >= 1) continue;
      const flick = 0.25 + 0.75 * Math.sin(b.ph + time * 11) ** 2;
      const pt = { x: b.x + b.vx * time * (1 - 0.3 * time), y: b.y - b.vy * time * 0.55 * fall };
      mote(c.g, pt, b.r, b.col, flick * (1 - u * u) * 0.95, b.ph);
      if (flick > 0.93) glint4(c.g, pt, b.r * 3.4, 0.2, p.core, 0.9 * (1 - u));
    }
  }).then(() => c.done());
};

/** A curve of `n + 1` points from a to b, bowed `bow` px to the left of travel. */
const curve = (a: Pt, b: Pt, bow: number, n = 12): Pt[] => {
  const d = aim(a, b);
  const m = { x: (a.x + b.x) / 2 - Math.sin(d) * bow, y: (a.y + b.y) / 2 + Math.cos(d) * bow };
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const u = 1 - t;
    return { x: u * u * a.x + 2 * u * t * m.x + t * t * b.x, y: u * u * a.y + 2 * u * t * m.y + t * t * b.y };
  });
};

/** A sharp crescent along `pts`, widest in the middle: dark body, lit body, a thin bright edge and a core ridge. */
const crescent = (g: Graphics, pts: Pt[], w: number, p: Palette, a: number): void => {
  const n = pts.length;
  if (n < 3 || a <= 0.01) return;
  const side = (k: number, s: number): Pt[] =>
    pts.map((q, i) => {
      const o = pts[Math.max(0, i - 1)];
      const nx = pts[Math.min(n - 1, i + 1)];
      const d = Math.atan2(nx.y - o.y, nx.x - o.x);
      const ww = Math.sin((i / (n - 1)) * Math.PI) ** 0.8 * w * k * s;
      return { x: q.x - Math.sin(d) * ww, y: q.y + Math.cos(d) * ww };
    });
  const poly = (l: Pt[], r: Pt[]): Pt[] => [...l, ...r.slice().reverse()];
  fillPoly(g, poly(side(1, 1), side(1, -1)), p.deep, 0.9 * a);
  fillPoly(g, poly(side(0.62, 1), side(0.62, -1)), p.main, a);
  fillPoly(g, poly(side(0.4, 1), pts), p.accent, 0.75 * a);
  trace(g, side(1, 1), 0.9, p.accent, 0.9 * a);
  trace(g, pts, 0.8, p.core, 0.9 * a);
};

/** A silk trail behind a flying form: three thin tapers. */
const silk = (g: Graphics, pts: Pt[], w: number, p: Palette): void => {
  if (pts.length < 2) return;
  taper(g, pts, 0, w * 1.5, col(p.main, 0.2));
  taper(g, pts, 0, w, col(p.accent, 0.38));
  taper(g, pts, 0, w * 0.3, col(p.core, 0.9));
};

/** One flying form's whole life up to contact. */
interface Flight {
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
  /** Dir turned while forming (radians, default 0.9). */
  turn?: number;
  /** Tumble turns during the flight (default 0: it points along the path). */
  tumble?: number;
}
/** Draws the form: `phase` 0 forming, 1 held, 2 flying; `t` is 0..1 inside the phase; `sweep` runs the rim light. */
type DrawFn = (body: Graphics, light: Graphics, at: Pt, dir: number, f: number, sweep: number | undefined, t: number, phase: 0 | 1 | 2) => void;

/**
 * Anticipation (it forms facet by facet at `hover`, a glint on each new facet), tension (it quivers while light runs along its
 * rim), release (a clean flight with a silk trail and a wake of glints). Resolves exactly on contact.
 */
const formFlight = async (layer: Layer, p: Palette, o: Flight, draw: DrawFn): Promise<void> => {
  if (o.delay > 0) await wait(layer, o.delay);
  const body = canvas(layer, false);
  const light = canvas(layer);
  const marks = [0.3, 0.55, 0.8];
  let seen = 0;
  await over(layer, o.formSecs, (t) => {
    body.g.clear();
    light.g.clear();
    const at = shift(o.hover, 0, Math.sin(t * 5) * 3);
    const dir = o.dir0 + (1 - t) * (o.turn ?? 0.9);
    halo(light.g, at, dir, o.len * (0.4 + 0.6 * t), o.wid, p, 0.4 + 0.6 * t);
    draw(body.g, light.g, at, dir, t, undefined, t, 0);
    if (seen < marks.length && t >= marks[seen]) {
      glints(layer, polar(at, o.dir0 + seen * 1.9, o.len * 0.3), p, 1, 4, 0.01, o.len * 0.5);
      seen++;
    }
    facetGlints(light.g, at, dir, o.len * t, o.wid, p, t, o.seed, 0.6);
  });
  const hold = Math.max(0.05, o.releaseAt - o.delay - o.formSecs);
  await over(layer, hold, (t) => {
    body.g.clear();
    light.g.clear();
    const at = shift(o.hover, Math.sin(t * 90) * 2 * t, Math.sin(t * 5 + 5) * 3);
    halo(light.g, at, o.dir0, o.len, o.wid, p, 1 + 0.8 * t);
    draw(body.g, light.g, at, o.dir0, 1, (t * 1.6) % 1, t, 1);
    facetGlints(light.g, at, o.dir0, o.len, o.wid, p, t + 1, o.seed, 1 + t);
    if (t > 0.6) softBeam(light.g, at, polar(at, o.dir0, o.len * 1.1), p, o.wid * 0.9, (t - 0.6) * 1.5);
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
  glints(layer, a, p, 3, o.len * 0.3, 0.1, o.len * 0.9);
  await fly(layer, path, o.flySecs, (pt, t, dir) => {
    body.g.clear();
    light.g.clear();
    pts.push(pt);
    if (pts.length > 16) pts.shift();
    silk(light.g, pts, o.wid * o.trail, p);
    const dd = dir + (o.tumble ?? 0) * TAU * t;
    halo(light.g, pt, dd, o.len, o.wid, p, 1.2);
    draw(body.g, light.g, pt, dd, 1, t, t, 2);
    facetGlints(light.g, pt, dd, o.len, o.wid, p, t * 2, o.seed, 1);
    if (Math.random() < 0.6) emit(layer, polar(pt, Math.random() * TAU, o.wid * 0.5), { color: [p.accent, p.core], kind: "blade", life: [0.3, 0.5], size: [9, 2], alpha: 0.9, speed: [10, 50], drag: 2, gravity: -20, rotation: Math.random() * 3 });
  }, (t) => t * t);
  body.done();
  light.done();
};

/** Soft rising light for a heal: thin threads climbing, small plus glints at their tips, a dim column. No flash, no thrown sparks. */
const healRise = (layer: Layer, at: Pt, p: Palette, secs = 0.9): void => {
  const c = canvas(layer);
  const threads = Array.from({ length: 8 }, (_, i) => ({ x: (i - 3.5) * 13 + (Math.random() - 0.5) * 6, h: 70 + Math.random() * 60, d: i * 0.05 + Math.random() * 0.1, ph: Math.random() * TAU }));
  void over(layer, secs, (t) => {
    c.g.clear();
    softBeam(c.g, shift(at, 0, -20), shift(at, 0, 90), p, 46, 0.2 * Math.sin(t * Math.PI));
    for (const th of threads) {
      const u = ramp(t, th.d, th.d + 0.7);
      if (u <= 0 || u >= 1) continue;
      const base = shift(at, th.x, -30 + u * 20);
      const top = shift(base, Math.sin(th.ph + t * 6) * 4, th.h * ease.out(u));
      const a = Math.sin(u * Math.PI);
      line(c.g, base, top, 1, p.accent, 0.7 * a);
      line(c.g, shift(top, 0, -10), top, 1.4, p.core, 0.9 * a);
      glint4(c.g, top, 5 + 3 * a, 0, p.core, a);
    }
  }).then(() => c.done());
};

/** A shield: a thin hexagonal frame of six plates closes in around the card, then twinkles at its corners. */
const shieldClose = (layer: Layer, at: Pt, p: Palette, secs = 0.6): void => {
  const c = canvas(layer);
  void over(layer, secs, (t) => {
    c.g.clear();
    const close = ease.out(ramp(t, 0, 0.6));
    const r = lerp(150, 62, close);
    const fade = Math.min(ramp(t, 0, 0.15), 1 - ramp(t, 0.7, 1));
    const v = Array.from({ length: 6 }, (_, i) => polar(at, 0.5 + (i * TAU) / 6, r, 0.85));
    const vi = v.map((q) => pmix(at, q, 0.72));
    for (let i = 0; i < 6; i += 2) fillPoly(c.g, [at, v[i], v[(i + 1) % 6]], p.accent, 0.1 * fade);
    for (let i = 0; i < 6; i++) {
      const j = (i + 1) % 6;
      line(c.g, v[i], v[j], 1, p.accent, 0.9 * fade);
      line(c.g, vi[i], vi[j], 0.7, p.core, 0.5 * fade);
      line(c.g, vi[i], v[i], 0.7, p.main, 0.5 * fade);
      diamond(c.g, v[i], 1.4, p.core, fade);
      if (close > 0.9) glint4(c.g, v[i], 8 * Math.max(0, Math.sin((t * 5 + i) * 2)) ** 4, 0, p.core, fade);
    }
  }).then(() => c.done());
};

/** A heal or shield hop: it must not look like damage. */
const softHop = (layer: Layer, h: Hop, p: Palette): void => (h.kind === "shield" ? shieldClose(layer, h.to, p) : healRise(layer, h.to, p));

/** A flake of wing powder: a flat six-sided scale. */
const scale: Mote = (g, c, r, color, a, ph) => fillPoly(g, Array.from({ length: 6 }, (_, i) => polar(c, ph + (i * TAU) / 6, i % 2 ? r * 0.7 : r * 1.3, 0.6)), color, a);

/** A needle along `dir`: a thin faceted blade with a ridge, a crossguard and a pommel glint. */
const drawNeedle = (body: Graphics, light: Graphics, c: Pt, dir: number, len: number, wid: number, p: Palette, f: number, a: number, seed: number, sweep: number | undefined): void => {
  const sc = 0.25 + 0.75 * ease.out(clamp(f, 0, 1));
  const T = frame(c, dir, len * sc, wid * sc);
  const u1 = 0.1 + 0.1 * hash(seed, 1);
  facetForm(body, [T(0.5, 0), T(u1 + 0.1, 0.5), T(-0.32, 0.34), T(-0.5, 0), T(-0.32, -0.3), T(u1 + 0.1, -0.5)], 3, p, f, a, sweep);
  line(light, T(-0.28, 2.3), T(-0.28, -2.3), 1, p.accent, 0.85 * ramp(f, 0.6, 1) * a);
  diamond(light, T(-0.52, 0), 1.5, p.core, ramp(f, 0.8, 1) * a);
};

/** Two gold ribbons wound round a needle (the icon's swirl), behind its tip. `amp` 0..1. */
const ribbons = (g: Graphics, tip: Pt, dir: number, len: number, p: Palette, time: number, amp: number): void => {
  for (const k of [1, -1]) {
    const pts: Pt[] = [];
    for (let j = 0; j <= 16; j++) {
      const f = j / 16;
      const m = polar(tip, dir + Math.PI, f * len);
      pts.push(polar(m, dir + UP, Math.sin(f * 7 + time * 9) * 11 * (0.3 + f) * k * amp));
    }
    trace(g, pts, 1.2, p.main, 0.8 * amp);
    trace(g, pts, 0.7, p.core, 0.9 * amp);
  }
};

/** A moth of the spell: four faceted wings with an eye spot, a thin body and antennae. `flap` in radians, `f` forms it. */
const drawMoth = (body: Graphics, light: Graphics, c: Pt, dir: number, size: number, flap: number, p: Palette, a: number, f = 1): void => {
  const s = size * (0.25 + 0.75 * ease.out(clamp(f, 0, 1)));
  const w = 0.3 + 0.7 * Math.abs(Math.cos(flap));
  const T = frame(c, dir, s, s);
  for (const k of [1, -1]) {
    facetForm(body, [T(0.45, 1.1 * k * w), T(0.78, 0.55 * k * w), T(0.15, 0.08 * k), T(-0.2, 0.7 * k * w)], 2, p, f, a);
    facetForm(body, [T(-0.7, 0.75 * k * w), T(-0.25, 0.85 * k * w), T(-0.05, 0.08 * k), T(-0.4, 0.12 * k)], 2, p, f, a * 0.95);
    if (w > 0.5) diamond(light, T(0.48, 0.6 * k * w), s * 0.07, p.core, 0.9 * a * ramp(f, 0.7, 1));
  }
  fillPoly(body, [T(0.5, 0.05), T(0.42, -0.05), T(-0.6, -0.04), T(-0.6, 0.04)], p.deep, a);
  line(light, T(0.5, 0.02), T(0.85, 0.28), 0.8, p.accent, 0.8 * a);
  line(light, T(0.5, -0.02), T(0.85, -0.28), 0.8, p.accent, 0.8 * a);
  softBeam(light, T(-0.3, 0), T(0.3, 0), p, s * 0.5, 0.25 * a);
};

/** The cage lantern: a faceted hexagonal body with a lit window, bars, a cap with a ring, and a flickering flame. */
const drawLantern = (body: Graphics, light: Graphics, c: Pt, s: number, p: Palette, f: number, a: number, time: number, lit: number, sweep?: number): void => {
  const T = frame(c, UP, s * (0.25 + 0.75 * ease.out(clamp(f, 0, 1))), s * (0.25 + 0.75 * ease.out(clamp(f, 0, 1))));
  facetForm(body, [T(0.9, 0), T(0.45, 0.55), T(-0.45, 0.55), T(-0.9, 0), T(-0.45, -0.55), T(0.45, -0.55)], 3, p, f, a, sweep);
  const flick = 0.75 + 0.25 * Math.sin(time * 17);
  fillPoly(light, [T(0.32, 0), T(0.1, 0.22), T(-0.3, 0.1), T(-0.34, -0.1), T(0.1, -0.22)], p.core, 0.9 * lit * flick * ramp(f, 0.6, 1) * a);
  for (const v of [-0.28, 0, 0.28]) line(light, T(0.62, v * 0.7), T(-0.62, v * 0.7), 0.7, p.accent, 0.6 * ramp(f, 0.7, 1) * a);
  const ring = [T(1.12, 0), T(1.0, 0.16), T(0.9, 0), T(1.0, -0.16)];
  trace(light, ring, 0.9, p.accent, 0.9 * ramp(f, 0.8, 1) * a, true);
  diamond(light, T(0.0, 0.0), 1 + s * 0.05, p.core, ramp(f, 0.8, 1) * a * flick);
};

/** An almond owl eye with a slit pupil: `open` 0..1 (a blink closes it), forms facet by facet with `f`. */
const drawEye = (body: Graphics, light: Graphics, c: Pt, w: number, p: Palette, f: number, a: number, open: number): void => {
  const s = 0.25 + 0.75 * ease.out(clamp(f, 0, 1));
  const W = w * s;
  const H = w * 0.42 * s * open;
  const rim = [{ x: c.x - W, y: c.y }, { x: c.x - W * 0.45, y: c.y + H * 0.95 }, { x: c.x + W * 0.35, y: c.y + H }, { x: c.x + W, y: c.y }, { x: c.x + W * 0.35, y: c.y - H }, { x: c.x - W * 0.45, y: c.y - H * 0.95 }];
  facetForm(body, rim, 3, p, f, a);
  if (open > 0.25) {
    fillPoly(body, [{ x: c.x, y: c.y + H * 0.85 }, { x: c.x + W * 0.16, y: c.y }, { x: c.x, y: c.y - H * 0.85 }, { x: c.x - W * 0.16, y: c.y }], p.deep, 0.95 * a * ramp(f, 0.6, 0.9));
    glint4(light, { x: c.x + W * 0.28, y: c.y + H * 0.3 }, w * 0.3 * ramp(f, 0.8, 1) * Math.max(0.3, Math.sin(f * 7) ** 2), 0, p.core, a);
  }
};

/** A cone of thin rays poured from `apex` onto `base`. Additive layer. */
const lightCone = (g: Graphics, apex: Pt, base: Pt, half: number, p: Palette, k: number, time: number): void => {
  const perp = aim(apex, base) + UP;
  fillPoly(g, [apex, polar(base, perp, half), polar(base, perp, -half)], p.main, 0.1 * k);
  fillPoly(g, [apex, polar(base, perp, half * 0.45), polar(base, perp, -half * 0.45)], p.core, 0.1 * k);
  line(g, apex, polar(base, perp, half), 0.9, p.accent, 0.7 * k);
  line(g, apex, polar(base, perp, -half), 0.9, p.accent, 0.7 * k);
  for (let i = 0; i < 5; i++) {
    const u = (i / 5 + time * 0.12) % 1;
    line(g, apex, polar(base, perp, lerp(-half, half, u)), 0.7, p.core, 0.4 * k * Math.sin(u * Math.PI));
  }
};

/** The big payoff of a stab: spokes of light, a star glint, a few needle splinters, scale powder. */
const puncture = (layer: Layer, at: Pt, from: Pt, p: Palette, k: number): void => {
  const c = canvas(layer);
  const back = aim(at, from);
  const spokes = Array.from({ length: 9 }, (_, i) => ({ d: back + (i - 4) * 0.55 + (hash(i, 1) - 0.5) * 0.3, l: (36 + 50 * hash(i, 2)) * k }));
  flash(layer, at, [p.core], 30 * k, 100 * k, 0.14, 1);
  void over(layer, 0.5, (t) => {
    c.g.clear();
    const e = ease.out(ramp(t, 0, 0.35));
    const fade = 1 - ramp(t, 0.3, 1);
    for (const s of spokes) {
      line(c.g, polar(at, s.d, s.l * 0.2 * e), polar(at, s.d, s.l * e), 1, p.accent, 0.9 * fade);
      line(c.g, polar(at, s.d, s.l * 0.5 * e), polar(at, s.d, s.l * e * 0.9), 0.8, p.core, fade);
      diamond(c.g, polar(at, s.d, s.l * e), 1.4, p.core, fade);
    }
    glint4(c.g, at, 60 * k * Math.sin(Math.min(1, t * 2.4) * Math.PI), 0.1, p.core, 1);
  }).then(() => c.done());
  const body = canvas(layer, false);
  const light = canvas(layer);
  void over(layer, 0.7, (t) => {
    body.g.clear();
    light.g.clear();
    for (let i = 0; i < 4; i++) {
      const d = back + (i - 1.5) * 0.9;
      const pos = polar(at, d, 70 * k * ease.out(Math.min(1, t * 1.6)));
      drawNeedle(body.g, light.g, { x: pos.x, y: pos.y - t * t * 14 }, d + t * 2, 22 * k, 3.5 * k, p, ramp(t, 0, 0.25), 1 - ramp(t, 0.45, 1), 40 + i, undefined);
    }
  }).then(() => {
    body.done();
    light.done();
  });
  glints(layer, at, p, Math.round(4 + 3 * k), 34 * k, 0.45, 32 * k);
  sparks(layer, at, Math.round(7 * k), [p.core, p.accent, p.main], [160, 380], { angle: [back - 1.1, back + 1.1], size: [22, 3], life: [0.22, 0.45] });
  dustField(layer, at, p, Math.round(26 * k), 40 * k, 1.5, scale);
};

/** An owl eye that closes over a target: the sign of Blind. */
const blindEye = (layer: Layer, at: Pt, p: Palette, secs: number, w: number): void => {
  const body = canvas(layer, false);
  const light = canvas(layer);
  void over(layer, secs, (t) => {
    body.g.clear();
    light.g.clear();
    const open = t < 0.35 ? 1 : Math.max(0.05, 1 - (t - 0.35) / 0.3);
    drawEye(body.g, light.g, at, w, p, ramp(t, 0, 0.35), 1 - ramp(t, 0.8, 1), open);
  }).then(() => {
    body.done();
    light.done();
  });
};

// ---- basic: a needle forms behind the card, is drawn back, stabs ----

const basic = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    if (h.kind !== "damage") {
      softHop(ctx.layer, h, p);
      ctx.onBeat?.(i);
      await wait(ctx.layer, 0.3);
      continue;
    }
    const d = aim(h.from, h.to);
    const hover = polar(h.to, d + Math.PI, 150);
    await formFlight(
      ctx.layer, p,
      { hover, dir0: d, target: h.to, delay: 0, formSecs: 0.36, releaseAt: 0.62, flySecs: 0.12, len: 62, wid: 9, bow: 0, trail: 0.6, seed: 5 + i, turn: 0.5 },
      (b, l, at, dir, f, sw) => drawNeedle(b, l, at, dir, 62, 9, p, f, 1, 5 + i, sw),
    );
    puncture(ctx.layer, h.to, hover, p, 0.7);
    ctx.onBeat?.(i);
    await wait(ctx.layer, 0.2);
  }
};

// ---- P: Owl Eyes ----

const owlEyes = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const at = shift(ctx.from, 0, 8);
  const body = canvas(ctx.layer, false);
  const light = canvas(ctx.layer);
  const SECS = 0.7;
  const wings = canvas(ctx.layer, false);
  void over(ctx.layer, SECS, (t) => {
    // the silver wing sweeps draw out to both sides and fade
    wings.g.clear();
    const sw = ease.out(ramp(t, 0.05, 0.5));
    for (const k of [1, -1]) {
      const pts = Array.from({ length: 12 }, (_, i) => {
        const u = i / 11;
        return { x: at.x + k * (30 + 90 * u * sw), y: at.y + 8 * Math.sin(u * 3) * k * k + 26 * u * u * sw };
      });
      crescent(wings.g, pts.slice(0, Math.max(3, Math.round(sw * 11) + 1)), 3.5, p, (1 - ramp(t, 0.55, 1)) * ramp(t, 0.05, 0.2));
    }
  }).then(() => wings.done());
  await over(ctx.layer, SECS, (t) => {
    body.g.clear();
    light.g.clear();
    const f = ramp(t, 0, 0.45);
    const open = t < 0.5 ? 1 : t < 0.65 ? 1 - (t - 0.5) / 0.15 * 0.95 : Math.min(1, 0.05 + (t - 0.65) / 0.12);
    const fade = 1 - ramp(t, 0.85, 1);
    halo(light.g, at, 0, 60 * f, 20, p, (0.4 + 0.6 * f) * fade);
    drawEye(body.g, light.g, at, 54, p, f, fade, open);
    if (f > 0.6) glint4(light.g, polar(at, 0.6, 30), 16 * Math.max(0, Math.sin(t * 16)) ** 3, 0.3, p.core, fade);
  });
  body.done();
  light.done();
  glints(ctx.layer, at, p, 4, 40, 0.2, 40);
  dustField(ctx.layer, at, p, 22, 44, 1.2, scale);
  await wait(ctx.layer, 0.1);
};

// ---- Q: Needle Thrust ----

const needleThrust = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  const home = shift(ctx.from, 24, 34);
  void over(ctx.layer, 0.6, (t) => {
    for (let k = 0; k < 2; k++) {
      const a = Math.random() * TAU;
      const r = 90 * (1.2 - t * 0.5);
      emit(ctx.layer, polar(home, a, r), { color: [p.accent, p.core, p.main], kind: "blade", life: [0.2, 0.26], size: [9, 2], alpha: 1, speed: [r * 4, r * 4.5], angle: [a + Math.PI, a + Math.PI], rotation: a });
    }
  });
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    if (h.kind !== "damage") {
      softHop(ctx.layer, h, p);
      ctx.onBeat?.(i);
      continue;
    }
    const dir0 = aim(home, h.to);
    const len = 84;
    await formFlight(
      ctx.layer, p,
      { hover: home, dir0, target: h.to, delay: 0, formSecs: 0.58, releaseAt: 0.95, flySecs: 0.2, len, wid: 10, bow: 0, trail: 0.5, seed: 21 + i, turn: 0.6 },
      (b, l, at, dir, f, sw, t, phase) => {
        drawNeedle(b, l, at, dir, len, 10, p, f, 1, 21 + i, sw);
        // two small flank needles condense beside it and follow it in
        for (const k of [-1, 1]) {
          const q = ramp(phase === 0 ? t : 1, 0.25, 0.8);
          const off = polar(at, dir + UP * k, 24 * q * (phase === 2 ? 1 - 0.5 * t : 1));
          drawNeedle(b, l, polar(off, dir + Math.PI, 14 * (phase === 2 ? t * 20 : 0)), dir + k * 0.12, len * 0.5, 6, p, q, 0.95 * (phase === 2 ? 1 - ramp(t, 0.5, 1) : 1), 30 + k, undefined);
        }
        if (phase > 0) ribbons(l, polar(at, dir, len * 0.5), dir, len * 0.9, p, t * 2 + phase, phase === 1 ? ramp(t, 0, 0.5) : 1);
      },
    );
    puncture(ctx.layer, h.to, home, p, 1);
    ctx.onBeat?.(i);
  }
  await wait(ctx.layer, 0.3);
};

// ---- E: Lantern Lure ----

const lanternLure = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    if (h.kind !== "damage") {
      softHop(ctx.layer, h, p);
      ctx.onBeat?.(i);
      continue;
    }
    const hover = shift(h.from, 26, 38);
    const rest = shift(h.to, 0, 84);
    void over(ctx.layer, 0.7, (t) => {
      const a = Math.random() * TAU;
      const r = 70 * (1.2 - t * 0.5);
      emit(ctx.layer, polar(hover, a, r), { color: [p.accent, p.core, p.main], kind: "blade", life: [0.2, 0.26], size: [9, 2], alpha: 1, speed: [r * 4, r * 4.5], angle: [a + Math.PI, a + Math.PI], rotation: a });
    });
    await formFlight(
      ctx.layer, p,
      { hover, dir0: UP, target: rest, delay: 0, formSecs: 0.7, releaseAt: 1.0, flySecs: 0.4, len: 30, wid: 18, bow: 36, trail: 0.6, seed: 51 + i, turn: 0 },
      (b, l, at, _dir, f, sw, t, phase) => drawLantern(b, l, at, 15, p, f, 1, t * 3 + phase, 0.6 + 0.6 * f, sw),
    );
    ctx.onBeat?.(i);
    // the lantern lands: it hangs over the target, sways and pours a cone of thin rays while moths flit in the light
    const moths = [0, 1, 2].map((m) => ({ ph: m * 2.1, r: 18 + 8 * m }));
    const body = canvas(ctx.layer, false);
    const light = canvas(ctx.layer);
    const HANG = 0.9;
    const hang = over(ctx.layer, HANG, (t) => {
      body.g.clear();
      light.g.clear();
      const fade = 1 - ramp(t, 0.78, 1);
      const sway = Math.sin(t * 9) * 5 * (1 - t * 0.6);
      const at = { x: rest.x + sway, y: rest.y };
      const k = ramp(t, 0, 0.2) * fade;
      lightCone(light.g, shift(at, 0, -8), shift(h.to, 0, 8), 56, p, k, t * HANG);
      drawLantern(body.g, light.g, at, 15, p, 1, fade, t * HANG * 3, 1.1);
      halo(light.g, at, UP, 30, 20, p, fade);
      moths.forEach((m, j) => {
        const pos = { x: h.to.x + Math.sin(t * 7 + m.ph) * m.r * 1.6, y: lerp(h.to.y + 70, h.to.y + 14, ramp(t, 0.1 + j * 0.08, 0.7)) + Math.cos(t * 9 + m.ph) * 8 };
        drawMoth(body.g, light.g, pos, UP + Math.sin(t * 7 + m.ph) * 0.6, 9, t * 40 + m.ph, p, fade * ramp(t, 0.1, 0.3), 1);
      });
      if (Math.random() < 0.3) glints(ctx.layer, polar(h.to, Math.random() * TAU, 40), p, 1, 4, 0.01, 22);
    }).then(() => {
      body.done();
      light.done();
      glints(ctx.layer, rest, p, 4, 20, 0.2, 30);
      dustField(ctx.layer, rest, p, 20, 24, 1.2, scale);
    });
    flash(ctx.layer, h.to, [p.main], 36, 120, 0.3, 0.4);
    glints(ctx.layer, rest, p, 4, 20, 0.2, 34);
    if (i === hops.length - 1) {
      await wait(ctx.layer, 0.3);
      void hang;
    } else void hang;
  }
};

// ---- R: Moth Swarm ----

const mothSwarm = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  const k = ctx.power;
  const home = shift(ctx.from, 0, 40);
  const A = 1.0;
  const B = 0.45;
  const STEP = 0.14;
  const FLY = 0.6;
  const LING = 0.3;
  const size = 11 * k;
  const total = A + B + (hops.length - 1) * STEP + 0.1 + FLY + LING;
  const swarm = hops.flatMap((h, i) => [0, 1, 2].map((m) => ({ h, i, m, j: i * 3 + m })));
  const N = swarm.length;
  const trails: Pt[][] = swarm.map(() => []);
  const fired: boolean[] = hops.map(() => false);
  const spot = (j: number, e: number): Pt => {
    const a = (j / N) * TAU + e * 0.7 + Math.sin(e * 3 + j) * 0.2;
    return polar(home, a, (60 + 36 * hash(j, 1)) * k * 0.85 + Math.sin(e * 5 + j) * 5, 0.8);
  };
  void over(ctx.layer, A, (t) => {
    for (let q = 0; q < 2; q++) {
      const a = t * TAU * 2 + q * Math.PI;
      const r = 120 * (1.1 - t * 0.6);
      emit(ctx.layer, polar(home, a, r, 0.8), { color: [p.accent, p.core, p.main], kind: "blade", life: [0.22, 0.3], size: [11, 2], alpha: 1, speed: [r * 3.4, r * 3.8], angle: [a + Math.PI + 0.7, a + Math.PI + 0.7], rotation: a });
    }
  });
  const body = canvas(ctx.layer, false);
  const light = canvas(ctx.layer);
  await over(ctx.layer, total, (t) => {
    const e = t * total;
    body.g.clear();
    light.g.clear();
    // a gold thread winds through the swarm while it gathers and holds
    if (e < A + B + 0.15) {
      const pts = Array.from({ length: 40 }, (_, n) => {
        const u = n / 39;
        return polar(home, u * TAU * 2 + e * 2, (30 + 90 * u) * k * 0.8, 0.8);
      });
      trace(light.g, pts, 0.8, p.main, 0.5 * ramp(e, 0.2, 0.8) * (1 - ramp(e, A + B, A + B + 0.15)));
      halo(light.g, home, UP, 60 * k, 40 * k, p, ramp(e, 0, A) * (1 - ramp(e, A + B, A + B + 0.15)));
    }
    swarm.forEach((s, idx) => {
      const local = e - (A + B) - s.i * STEP - s.m * 0.05;
      const f = ramp(e, 0.1 + s.j * 0.06, 0.7 + s.j * 0.06);
      let at: Pt;
      let dir: number;
      let a = 1;
      if (local < 0) {
        const tension = ramp(e, A, A + B);
        at = shift(spot(s.j, e), Math.sin(e * 60 + s.j) * 2 * tension, 0);
        dir = aim(home, at) + UP * 0.2 + Math.sin(e * 4 + s.j) * 0.3;
      } else if (local < FLY) {
        const u = ease.inOut(local / FLY);
        const path = curve(spot(s.j, A + B), s.h.to, (s.m - 1) * 70 + (s.m === 1 ? 24 : 0), 24);
        const i0 = Math.min(24, Math.round(u * 24));
        at = path[i0];
        dir = aim(path[Math.max(0, i0 - 1)], at);
        trails[idx].push(at);
        if (trails[idx].length > 12) trails[idx].shift();
        silk(light.g, trails[idx], 5 * k, p);
        if (Math.random() < 0.35) emit(ctx.layer, at, { color: [p.accent, p.main, p.core], kind: "blade", life: [0.25, 0.45], size: [6, 1.5], alpha: 0.9, speed: [10, 50], drag: 2, rotation: Math.random() * 3 });
      } else {
        const fr = (local - FLY) / LING;
        const ang = s.m * 2.1 + fr * 5;
        at = polar(s.h.to, ang, 34 + 10 * s.m);
        dir = ang + UP;
        a = 1 - ease.in(clamp(fr, 0, 1));
      }
      drawMoth(body.g, light.g, at, dir, size, e * 26 + s.m * 2, p, a, f);
      if (f > 0.9 && Math.random() < 0.02) glints(ctx.layer, at, p, 1, 3, 0.01, 20);
      if (local >= FLY && !fired[s.i] && s.m === 0) {
        fired[s.i] = true;
        flash(ctx.layer, s.h.to, [p.core], 40, 130, 0.2, 0.6);
        glints(ctx.layer, s.h.to, p, 6, 40, 0.3, 40);
        dustField(ctx.layer, polar(s.h.to, UP, 30), p, 36, 46, 1.6, scale);
        blindEye(ctx.layer, shift(s.h.to, 0, 30), p, 0.9, 40);
        ctx.onBeat?.(s.i);
      }
    });
  });
  body.done();
  light.done();
};

const install = (): void => {
  registerSkillVfx(basicKey("noctua"), basic);
  registerSkillVfx(skillKey("noctua", "p"), owlEyes);
  registerSkillVfx(skillKey("noctua", "q"), needleThrust);
  registerSkillVfx(skillKey("noctua", "e"), lanternLure);
  registerSkillVfx(skillKey("noctua", "r"), mothSwarm);
};

install();
