// VFX of Rinka, the Spirit Fox, in the "Cinematic" style the owner approved on 2026-11-30 for every hero (docs/VFX.md, "Phong cách
// chốt"; reference heroes/lirien.ts). Her material is kitsune fire: faceted spirit flames (dark body, vermilion body, gold lit
// facets, ridge line, inner glint, thin bright rim) with licking tongues, thin wind crescents from the fan, charm hearts, rising gold
// embers and 4-point star glints. No circles and no expanding rings; lines are about 1 px. Every skill plays four phases: the flame
// forms facet by facet, a held beat of tension (quiver, light running along the rim), a clean release, a big payoff, slow embers.
// No fan or tails are drawn, only their traces.
//
// basic_rinka  one flame per shot (hops = the 1 to 3 shots Essence gives): it forms at her paw, quivers, flies with a silk trail,
//              lands in a flame burst; one beat per hit. ~1.0 s for one shot (several shots play faster).
// rinka_p      Essence gained (icon p-essence): a small flame forms, rises, and turns into a gold star glint and rising embers.
//              No target, no hit, no beat. ~0.8 s.
// rinka_q      Fan Gust (icon q-fan-gust): three wind crescents draw themselves in a fan at her, quiver while light runs along them,
//              sweep out to the opposite foe and cut across it in flame; hop 0 beat. A second hop (missing-HP true damage) pulls pale
//              wisps out of the target with star glints, no new bolt. ~1.8 s.
// rinka_e      Spirit Swap (icon e-spirit-swap): a twin flame forms on her and one on the ally's slot, a thread of light joins them,
//              they cross over (the swap itself is drawn by the caller), then one flame flies to the foe opposite her new place
//              (hop 0). No foe: only the twins. ~2.0 s.
// rinka_r      Enthrall (icon r-enthrall): the biggest flame of the set forms with three companion flames and drifting hearts, holds,
//              flies in and bursts (beat); then fox fires and hearts spiral in on the prey and close in a heart star. ~3.0 s.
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

/** A tiny ember: a flame-shaped mote. */
const ember: Mote = (g, c, r, color, a) => fillPoly(g, [{ x: c.x, y: c.y + r * 2.2 }, { x: c.x + r * 0.8, y: c.y - r * 0.4 }, { x: c.x, y: c.y - r * 1.2 }, { x: c.x - r * 0.8, y: c.y - r * 0.4 }], color, a);

/** A heart (14-point polygon), filled and outlined; `r` is its half width. */
const heart = (g: Graphics, c: Pt, r: number, rot: number, p: Palette, a: number): void => {
  if (a <= 0.01 || r < 0.5) return;
  const pts: Pt[] = [];
  for (let i = 0; i < 14; i++) {
    const t = (i / 14) * TAU;
    const x = 16 * Math.sin(t) ** 3;
    const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    const s = r / 16;
    pts.push({ x: c.x + (x * Math.cos(rot) - y * Math.sin(rot)) * s, y: c.y + (x * Math.sin(rot) + y * Math.cos(rot)) * s });
  }
  fillPoly(g, pts, p.main, 0.85 * a);
  fillPoly(g, pts.slice(0, 5), p.accent, 0.6 * a);
  trace(g, pts, 0.9, p.accent, a, true);
  diamond(g, { x: c.x - r * 0.35, y: c.y + r * 0.3 }, 0.8 + r * 0.06, p.core, a);
};

/**
 * A spirit flame along `dir` (head forward, tail waving behind): a faceted teardrop with a ridge, an inner tongue of core light and
 * two small tongues that lick up from its sides. `time` drives the flicker.
 */
const drawFlame = (body: Graphics, light: Graphics, c: Pt, dir: number, len: number, wid: number, p: Palette, f: number, a: number, seed: number, sweep: number | undefined, time: number): void => {
  const sc = 0.25 + 0.75 * ease.out(clamp(f, 0, 1));
  const T = frame(c, dir, len * sc, wid * sc);
  const wag = 0.16 * Math.sin(time * 14 + seed);
  const rim = [T(0.5, 0), T(0.36, 0.27), T(0.1, 0.42), T(-0.2, 0.24), T(-0.62, wag), T(-0.2, -0.24), T(0.1, -0.42), T(0.36, -0.27)];
  facetForm(body, rim, 4, p, f, a, sweep);
  const inner = [T(0.34, 0), T(0.2, 0.15), T(-0.05, 0.1), T(-0.34, wag * 0.6), T(-0.05, -0.1), T(0.2, -0.15)];
  fillPoly(light, inner, p.core, 0.75 * ramp(f, 0.6, 0.9) * a);
  for (const side of [1, -1]) {
    const k = ramp(f, 0.55, 0.9) * (0.6 + 0.4 * Math.sin(time * 11 + seed + side));
    const base = T(0.0, 0.34 * side);
    fillPoly(light, [base, T(0.08, 0.5 * side), T(-0.14, (0.62 + 0.2 * k) * side), T(-0.2, 0.36 * side)], p.accent, 0.8 * k * a);
  }
};

/** A burst of flames thrown from a contact: each flame grows, lifts, flickers and dies. */
const flameBurst = (layer: Layer, at: Pt, from: Pt, p: Palette, k: number): void => {
  const body = canvas(layer, false);
  const light = canvas(layer);
  const back = aim(at, from);
  const n = Math.max(5, Math.round(7 * k));
  const bits = Array.from({ length: n }, (_, i) => ({
    dir: i < n * 0.6 ? back + (hash(i, 3) - 0.5) * 2.8 : hash(i, 4) * TAU,
    dist: (30 + hash(i, 5) * 70) * k,
    len: (16 + hash(i, 6) * 26) * k,
    wid: (7 + hash(i, 7) * 8) * k,
    seed: i + 1,
  }));
  void over(layer, 0.8, (t) => {
    body.g.clear();
    light.g.clear();
    const fade = 1 - ramp(t, 0.5, 1);
    for (const b of bits) {
      const pos = polar(at, b.dir, b.dist * ease.out(Math.min(1, t * 1.7)));
      const pt = { x: pos.x, y: pos.y + t * 36 };
      drawFlame(body.g, light.g, pt, UP + (b.seed % 2 ? 0.3 : -0.3), b.len, b.wid, p, ramp(t, 0, 0.3), fade, b.seed, undefined, t * 0.8);
      halo(light.g, pt, UP, b.len * 0.6, b.wid, p, 0.5 * fade);
    }
  }).then(() => {
    body.done();
    light.done();
  });
};

/** The big payoff at a contact: a core flash, a burst of flames, glints, sparks, rising embers. */
const payoff = (layer: Layer, at: Pt, from: Pt, p: Palette, k: number): void => {
  flash(layer, at, [p.core], 36 * k, 110 * k, 0.14, 1);
  flameBurst(layer, at, from, p, k);
  glints(layer, at, p, Math.round(5 + 3 * k), 38 * k, 0.5, 34 * k);
  const back = aim(at, from);
  sparks(layer, at, Math.round(8 * k), [p.core, p.accent, p.main], [160, 400], { angle: [back - 1.2, back + 1.2], size: [22, 3], life: [0.22, 0.45] });
  dustField(layer, at, p, Math.round(26 * k), 40 * k, 1.4, ember, -1);
};

/** Three thin wind crescents of the fan, drawn in (`f`) and pointing along `dir`. */
const drawFan = (body: Graphics, light: Graphics, c: Pt, dir: number, size: number, p: Palette, f: number, a: number, sweep: number | undefined, time: number): void => {
  const side = dir + UP;
  for (let k = -1; k <= 1; k++) {
    const base = polar(polar(c, side, k * size * 0.5), dir + Math.PI, Math.abs(k) * size * 0.22);
    const L = size * (k === 0 ? 0.62 : 0.5);
    const H = size * (k === 0 ? 0.34 : 0.26);
    const spin = k * 0.3;
    const prog = ramp(f, 0.08 * (k + 1), 0.7 + 0.08 * (k + 1));
    if (prog <= 0) continue;
    const pts: Pt[] = [];
    for (let i = 0; i <= 14; i++) {
      const u = 0.5 + (i / 14 - 0.5) * prog;
      const lat = (u - 0.5) * 2 * L;
      const fwd = (1 - (2 * u - 1) ** 2) * H;
      pts.push(polar(polar(base, side + spin, lat), dir + spin, fwd));
    }
    crescent(body, pts, size * 0.07, p, a);
    if (sweep !== undefined) glint4(light, pts[Math.floor(clamp((sweep * 1.4 + (k + 1) * 0.2) % 1, 0, 1) * 14)], size * 0.18, dir, p.core, 0.9 * a);
    if (prog > 0.8) glint4(light, pts[pts.length - 1], size * 0.12 * Math.max(0, Math.sin(time * 9 + k * 2)) ** 3, dir + 0.3, p.core, a);
  }
};

/** Pale wisps drawn out of a target (the true-damage hop): thin curved threads lifting off with star-tipped heads. */
const wispPull = (layer: Layer, at: Pt, p: Palette, secs: number): Promise<void> => {
  const c = canvas(layer);
  const paths = Array.from({ length: 6 }, (_, i) => curve(shift(at, (i - 2.5) * 12, -20), shift(at, (i - 2.5) * 30 + (i % 2 ? 20 : -20), 110 + 20 * hash(i, 1)), (i % 2 ? 1 : -1) * 30, 14));
  return over(layer, secs, (t) => {
    c.g.clear();
    paths.forEach((pts, i) => {
      const u = ramp(t, i * 0.05, i * 0.05 + 0.7);
      if (u <= 0) return;
      const head = Math.floor(ease.out(u) * 14);
      silk(c.g, pts.slice(Math.max(0, head - 8), head + 1), 4, p);
      glint4(c.g, pts[head], 8 * Math.sin(Math.min(1, u) * Math.PI), 0.3, p.core, 1);
    });
  }).then(() => c.done());
};

/** Fox fires and hearts spiral in on `at` and close in a star (the sign of the charm). */
const charm = (layer: Layer, at: Pt, p: Palette, secs: number): Promise<void> => {
  const body = canvas(layer, false);
  const light = canvas(layer);
  return over(layer, secs, (t) => {
    body.g.clear();
    light.g.clear();
    const close = ease.in(ramp(t, 0.05, 0.9));
    const rad = 90 * (1 - close) + 6;
    for (let n = 0; n < 5; n++) {
      const ang = t * TAU * 1.4 + (n * TAU) / 5;
      drawFlame(body.g, light.g, polar(at, ang, rad, 0.8), ang + UP + 0.4, 26, 14, p, 1, 1 - ramp(t, 0.9, 1), 10 + n, undefined, t * secs);
    }
    for (let n = 0; n < 4; n++) {
      const u = ramp(t, n * 0.12, n * 0.12 + 0.6);
      if (u <= 0 || u >= 1) continue;
      heart(light.g, { x: at.x + Math.sin(n * 2 + u * 5) * 50, y: at.y - 30 + u * 110 }, 7 + 4 * Math.sin(u * Math.PI), Math.sin(u * 6 + n) * 0.3, p, Math.sin(u * Math.PI));
    }
    if (t > 0.9) glint4(light.g, at, 40 * ramp(t, 0.9, 1), 0.2, p.core, 1);
  }).then(() => {
    body.done();
    light.done();
  });
};

/** Embers drawn in toward a point while a flame forms: thin streaks, no ring. */
const drawIn = (layer: Layer, at: Pt, p: Palette, secs: number): Promise<void> =>
  over(layer, secs, (t) => {
    for (let k = 0; k < 2; k++) {
      const a = t * TAU * 2 + k * Math.PI;
      const r = 80 * (1.1 - t * 0.6);
      emit(layer, polar(at, a, r, 0.8), { color: [p.accent, p.core, p.main], kind: "blade", life: [0.2, 0.26], size: [9, 2], alpha: 1, speed: [r * 3.4, r * 3.8], angle: [a + Math.PI + 0.7, a + Math.PI + 0.7], rotation: a });
    }
  });

// ---- basic: one flame per shot ----

const basic = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  const q = hops.length > 1 ? 0.55 : 1;
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    if (h.kind !== "damage") {
      softHop(ctx.layer, h, p);
      ctx.onBeat?.(i);
      await wait(ctx.layer, 0.3);
      continue;
    }
    const hover = shift(h.from, 22, 36);
    await formFlight(
      ctx.layer, p,
      { hover, dir0: aim(hover, h.to), target: h.to, delay: 0, formSecs: 0.34 * q, releaseAt: 0.56 * q, flySecs: 0.24 * q, len: 34, wid: 20, bow: i % 2 ? -26 : 26, trail: 0.7, seed: 3 + i },
      (b, l, at, dir, f, sw, t) => drawFlame(b, l, at, dir, 34, 20, p, f, 1, 3 + i, sw, t * 0.5 + i),
    );
    payoff(ctx.layer, h.to, hover, p, 0.6);
    ctx.onBeat?.(i);
    await wait(ctx.layer, 0.2 * q);
  }
};

// ---- P: Essence gained ----

const essence = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const base = shift(ctx.from, 0, 10);
  const top = shift(ctx.from, 0, 80);
  const body = canvas(ctx.layer, false);
  const light = canvas(ctx.layer);
  await over(ctx.layer, 0.32, (t) => {
    body.g.clear();
    light.g.clear();
    halo(light.g, base, UP, 26 * t, 14, p, t);
    drawFlame(body.g, light.g, base, UP, 28, 17, p, t, 1, 7, undefined, t);
    facetGlints(light.g, base, UP, 28 * t, 17, p, t, 7, 0.6);
  });
  const path = (t: number): Pt => ({ x: base.x + Math.sin(t * 7) * 12 * t, y: lerp(base.y, top.y, t) });
  const trail: Pt[] = [];
  await fly(ctx.layer, path, 0.3, (pt, t) => {
    body.g.clear();
    light.g.clear();
    trail.push(pt);
    if (trail.length > 10) trail.shift();
    silk(light.g, trail, 14, p);
    drawFlame(body.g, light.g, pt, UP, 28 * (1 - 0.3 * t), 17 * (1 - 0.3 * t), p, 1, 1, 7, (t * 1.5) % 1, t + 1);
    if (Math.random() < 0.6) emit(ctx.layer, pt, { color: [p.accent, p.core], kind: "blade", life: [0.3, 0.5], size: [8, 2], alpha: 0.9, speed: [10, 40], drag: 2, gravity: 30, rotation: Math.random() * 3 });
  }, ease.out);
  body.done();
  light.done();
  // it winks into a star
  flash(ctx.layer, top, [p.core], 20, 70, 0.14, 0.9);
  glints(ctx.layer, top, p, 5, 26, 0.3, 54);
  sparks(ctx.layer, top, 6, [p.core, p.accent], [60, 160], { life: [0.2, 0.4] });
  dustField(ctx.layer, top, p, 18, 30, 1.0, ember, -1);
  await wait(ctx.layer, 0.2);
};

// ---- Q: Fan Gust ----

const fanGust = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  const h0 = hops[0];
  const home = shift(h0.from, 30, 30);
  const dir = aim(home, h0.to);
  void drawIn(ctx.layer, home, p, 0.7);
  if (h0.kind !== "damage") {
    softHop(ctx.layer, h0, p);
    ctx.onBeat?.(0);
    await wait(ctx.layer, 0.3);
  } else {
    await formFlight(
      ctx.layer, p,
      { hover: home, dir0: dir, target: h0.to, delay: 0, formSecs: 0.7, releaseAt: 1.05, flySecs: 0.32, len: 90, wid: 50, bow: 0, trail: 0.6, seed: 31, turn: 0.5 },
      (b, l, at, d, f, sw, t) => drawFan(b, l, at, d, 90, p, f, 1, sw, t),
    );
    // the crescents cut across the foe in flame
    flash(ctx.layer, h0.to, [p.core], 36, 130, 0.16, 1);
    const cut = canvas(ctx.layer);
    const sd = dir + UP;
    void over(ctx.layer, 0.4, (t) => {
      cut.g.clear();
      for (let k = -1; k <= 1; k++) {
        const base = polar(h0.to, sd, k * 22);
        const pts = Array.from({ length: 13 }, (_, i) => polar(polar(base, dir, (i / 12 - 0.5) * 120), sd, Math.sin((i / 12) * Math.PI) * 14 * (k || 1)));
        crescent(cut.g, pts, 4, p, (1 - ramp(t, 0.3, 1)) * ramp(t, 0, 0.2));
      }
    }).then(() => cut.done());
    payoff(ctx.layer, h0.to, h0.from, p, 1);
    ctx.onBeat?.(0);
  }
  // hop 1: the missing-HP true damage, pulled out of the target as pale wisps, no new bolt
  for (let i = 1; i < hops.length; i++) {
    const h = hops[i];
    await wait(ctx.layer, 0.15);
    if (h.kind !== "damage") {
      softHop(ctx.layer, h, p);
    } else {
      void wispPull(ctx.layer, h.to, p, 0.7);
      glints(ctx.layer, h.to, p, 5, 30, 0.3, 36);
      await wait(ctx.layer, 0.2);
    }
    ctx.onBeat?.(i);
  }
  await wait(ctx.layer, 0.3);
};

// ---- E: Spirit Swap ----

const spiritSwap = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const hops = ctx.hops ?? [];
  const me = shift(ctx.from, 0, 40);
  const ally = ctx.to[0] ? shift(ctx.to[0], 0, 40) : undefined;
  const body = canvas(ctx.layer, false);
  const light = canvas(ctx.layer);
  const F = 0.65;
  const H = 0.4;
  const link = (a: Pt, b: Pt, s: number, k: number): void => {
    const pts = curve(a, b, 0, 14);
    for (let i = 0; i < 14; i++) line(light.g, pts[i], pts[i + 1], 0.8, p.accent, 0.5 * k);
    const u = (s * 1.5) % 1;
    glint4(light.g, pmix(a, b, u), 9, 0.2, p.core, k);
    glint4(light.g, pmix(b, a, u), 7, 0.5, p.core, k * 0.8);
  };
  // anticipation + tension: the twins form, quiver, and a thread of light joins them
  void drawIn(ctx.layer, me, p, F + H);
  if (ally) void drawIn(ctx.layer, ally, p, F + H);
  const twins: [Pt, number, number][] = [[me, 51, UP + 0.4]];
  if (ally) twins.push([ally, 52, UP - 0.4]);
  await over(ctx.layer, F + H, (t) => {
    const s = t * (F + H);
    body.g.clear();
    light.g.clear();
    const f = ramp(s, 0, F);
    const hold = ramp(s, F, F + H);
    for (const [pt, seed, dir] of twins) {
      const at = shift(pt, Math.sin(hold * 80) * 2 * hold, Math.sin(s * 5) * 3);
      halo(light.g, at, dir, 40 * f, 20, p, (0.4 + 0.6 * f) * (1 + hold));
      drawFlame(body.g, light.g, at, dir, 42, 26, p, f, 1, seed, hold > 0 ? (hold * 1.5) % 1 : undefined, s);
      facetGlints(light.g, at, dir, 42 * f, 26, p, s, seed, 0.8);
    }
    if (ally && hold > 0) link(me, ally, hold, hold);
  });
  // the swap: the twins cross over on opposite bows (the cards are moved by the caller)
  if (ally) {
    const pa = curve(me, ally, 46, 20);
    const pb = curve(ally, me, 46, 20);
    const ta: Pt[] = [];
    const tb: Pt[] = [];
    await over(ctx.layer, 0.4, (t) => {
      body.g.clear();
      light.g.clear();
      const i = Math.round(ease.inOut(t) * 20);
      ta.push(pa[i]);
      tb.push(pb[i]);
      if (ta.length > 12) ta.shift();
      if (tb.length > 12) tb.shift();
      silk(light.g, ta, 16, p);
      silk(light.g, tb, 16, p);
      drawFlame(body.g, light.g, pa[i], aim(pa[Math.max(0, i - 1)], pa[i]), 42, 26, p, 1, 1, 51, (t * 1.4) % 1, t + 1);
      drawFlame(body.g, light.g, pb[i], aim(pb[Math.max(0, i - 1)], pb[i]), 42, 26, p, 1, 1, 52, (t * 1.4) % 1, t + 2);
    });
    glints(ctx.layer, ally, p, 5, 26, 0.2, 44);
    dustField(ctx.layer, ally, p, 16, 34, 1.1, ember, -1);
  } else {
    await wait(ctx.layer, 0.1);
  }
  body.done();
  light.done();
  glints(ctx.layer, me, p, 5, 26, 0.2, 44);
  dustField(ctx.layer, me, p, 16, 34, 1.1, ember, -1);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    if (h.kind !== "damage") {
      softHop(ctx.layer, h, p);
      ctx.onBeat?.(i);
      continue;
    }
    const hover = shift(h.from, 24, 40);
    await formFlight(
      ctx.layer, p,
      { hover, dir0: aim(hover, h.to), target: h.to, delay: 0, formSecs: 0.22, releaseAt: 0.34, flySecs: 0.26, len: 46, wid: 28, bow: 30, trail: 0.7, seed: 61 + i },
      (b, l, at, dir, f, sw, t) => drawFlame(b, l, at, dir, 46, 28, p, f, 1, 61 + i, sw, t),
    );
    payoff(ctx.layer, h.to, hover, p, 1);
    ctx.onBeat?.(i);
  }
  await wait(ctx.layer, 0.3);
};

// ---- R: Enthrall ----

const enthrall = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const k = ctx.power;
  const hops = hopsOf(ctx);
  const home = shift(ctx.from, 30, 50);
  void drawIn(ctx.layer, home, p, 1.3);
  let last: Pt = hops[0].to;
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    if (h.kind !== "damage") {
      softHop(ctx.layer, h, p);
      ctx.onBeat?.(i);
      continue;
    }
    const first = i === 0;
    await formFlight(
      ctx.layer, p,
      { hover: first ? home : shift(h.from, 30, 50), dir0: aim(home, h.to), target: h.to, delay: 0, formSecs: first ? 0.9 : 0.3, releaseAt: first ? 1.4 : 0.45, flySecs: 0.4, len: 90, wid: 56, bow: 40, trail: 0.7, seed: 81 + i, turn: 0.7 },
      (b, l, at, dir, f, sw, t, phase) => {
        drawFlame(b, l, at, dir, 90, 56, p, f, 1, 81 + i, sw, t * 0.6 + phase);
        if (phase < 2 && first) {
          // three companion flames (the tails' traces) and hearts drifting up around the big one
          for (let c = 0; c < 3; c++) {
            const q = ramp(phase === 0 ? t : 1, 0.2 + c * 0.18, 0.7 + c * 0.1);
            const a0 = dir + (c - 1) * 0.9 + Math.PI + (phase === 1 ? t * 0.5 : 0);
            drawFlame(b, l, polar(at, a0, 50 * (0.6 + 0.4 * q), 0.9), dir + (c - 1) * 0.5, 26, 15, p, q, 0.95, 90 + c, undefined, t + c);
          }
          for (let c = 0; c < 3; c++) {
            const u = (t * 0.8 + c * 0.33) % 1;
            heart(l, shift(at, (c - 1) * 34 + Math.sin(u * 6 + c) * 8, 30 + u * 70), 5 + 3 * Math.sin(u * Math.PI), Math.sin(u * 5 + c) * 0.3, p, Math.sin(u * Math.PI) * ramp(f, 0.5, 1));
          }
        }
      },
    );
    payoff(ctx.layer, h.to, home, p, k);
    ctx.onBeat?.(i);
    last = h.to;
  }
  // the charm: fox fires and hearts spiral in on the prey and close in a star
  await charm(ctx.layer, last, p, 0.8);
  glints(ctx.layer, last, p, 8, 40, 0.3, 50);
  sparks(ctx.layer, last, 8, [p.core, p.accent], [140, 260], { life: [0.25, 0.4] });
  dustField(ctx.layer, last, p, 26, 44, 1.4, ember, -1);
  await wait(ctx.layer, 0.3);
};

const install = (): void => {
  registerSkillVfx(basicKey("rinka"), basic);
  registerSkillVfx(skillKey("rinka", "p"), essence);
  registerSkillVfx(skillKey("rinka", "q"), fanGust);
  registerSkillVfx(skillKey("rinka", "e"), spiritSwap);
  registerSkillVfx(skillKey("rinka", "r"), enthrall);
};

install();
