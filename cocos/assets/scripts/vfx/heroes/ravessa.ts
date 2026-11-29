// VFX of Ravessa, the Emerald Blade, in the "Cinematic" style the owner approved on 2026-11-30 for every hero (docs/VFX.md, "Phong cách
// chốt"; reference heroes/lirien.ts). Her material is emerald and silver steel: ONE big kunai, always the same size (KUNAI_LEN), built
// facet by facet with a silver edge, a ridge line, a wrapped cord and a pommel loop; thin crescent cuts; shadow tendrils for the step;
// faceted lotus petals that are blades for the ultimate; leaf-shaped dust and 4-point star glints. No circles and no expanding rings;
// lines are about 1 px. Only traces and the things her spells make are drawn (thrown Daggers, lotus petals). Every skill plays four
// phases: the form builds, a held beat of tension (quiver, light running along the rims), a clean release, a big payoff, slow dust.
//
// basic_ravessa   (card art: sitting pose, big kunai) the kunai forms beside the facing enemy, quivers, then cuts an X across it in
//                 two passes with thin crescents; star glint at the crossing, leaf dust. One beat per hop. ~1.0 s.
// ravessa_p       (icon p-fallen-blades) a kunai forms in the air above her slot, falls spinning with a silk trail, sticks, glints
//                 and dissolves into leaf dust. ~0.8 s.
// ravessa_q       (icon q-blade-toss) the kunai forms at her hand, quivers, and is thrown in a spinning arc to ANY enemy, one hit;
//                 then a new Dagger drops into her slot in the background. ~1.8 s.
// ravessa_e       (icon e-shadow-step) shadow tendrils gather and wrap her, she vanishes in a burst of shadow, a streak with ghost
//                 kunai stamps crosses to the new facing enemy and cuts an X, one hit. No target (empty lane) = only the shadow. ~2.0 s.
// ravessa_r       (icon r-emerald-lotus) a lotus of faceted blade petals blooms layer by layer around her with a kunai rising at its
//                 heart, holds quivering, then a petal flies to each chosen enemy in engine order (up to 3) and blooms there; the
//                 one facing her gets a bigger bloom (it takes 150%). One beat per petal landing. ~3.0 s.
// ravessa_dagger  the Dagger card (hidden skill): the same thrown kunai as Q, one hit, nothing gained. ~1.2 s.
import type { Graphics } from "cc";
import { clamp, dist, ease, emit, fly, flash, lerp, over, polar, shift, sparks, TAU, tint, UP, wait } from "../helpers";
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

/** The one kunai size of the whole file: every kunai she draws is exactly this big. */
const KUNAI_LEN = 66;
const KUNAI_WID = 11;

/** A tiny leaf of dust. */
const leaf: Mote = (g, c, r, color, a, ph) => {
  const T = frame(c, ph, r * 2, r);
  fillPoly(g, [T(0.5, 0), T(0, 0.5), T(-0.5, 0), T(0, -0.5)], color, a);
};

/** The kunai along `dir`: a faceted leaf blade with a silver edge, a ridge, a wrapped cord and a pommel loop. `f` forms it. */
const drawKunai = (body: Graphics, light: Graphics, c: Pt, dir: number, p: Palette, f: number, a: number, seed: number, sweep: number | undefined): void => {
  const sc = 0.25 + 0.75 * ease.out(clamp(f, 0, 1));
  const T = frame(c, dir, KUNAI_LEN * sc, KUNAI_WID * sc);
  const u = 0.15 + 0.08 * hash(seed, 1);
  facetForm(body, [T(0.5, 0), T(u + 0.1, 0.62), T(0.04, 0.2), T(-0.34, 0.1), T(-0.4, 0), T(-0.34, -0.1), T(0.04, -0.2), T(u + 0.1, -0.62)], 4, p, f, a, sweep);
  for (const x of [-0.12, -0.2, -0.28]) line(light, T(x, 0.14), T(x - 0.05, -0.14), 0.9, p.accent, 0.7 * ramp(f, 0.6, 1) * a);
  const loop = Array.from({ length: 6 }, (_, i) => T(-0.52 + 0.09 * Math.cos((i * TAU) / 6), 0.45 * Math.sin((i * TAU) / 6)));
  trace(light, loop, 0.9, p.accent, 0.85 * ramp(f, 0.7, 1) * a, true);
};

/** A faceted lotus petal (a leaf-shaped blade), base at `c`, pointing along `dir`. */
const drawPetal = (body: Graphics, light: Graphics, c: Pt, dir: number, len: number, wid: number, p: Palette, f: number, a: number, seed: number, sweep: number | undefined): void => {
  const sc = 0.25 + 0.75 * ease.out(clamp(f, 0, 1));
  const T = frame(polar(c, dir, len * sc * 0.5), dir, len * sc, wid * sc);
  facetForm(body, [T(0.5, 0), T(0.1 + 0.1 * hash(seed, 1), 0.5), T(-0.3, 0.42), T(-0.5, 0), T(-0.3, -0.42), T(0.1, -0.5)], 3, p, f, a, sweep);
};

/** Thin crescent cut of one pass across `at`, drawn up to `prog` (0..1). */
const passCurve = (at: Pt, d: number, k: number, prog: number, bow: number): Pt[] => {
  const a = polar(at, d + Math.PI, 82 * k);
  const b = polar(at, d, 82 * k);
  return curve(a, b, bow, 14).slice(0, Math.max(2, Math.ceil(prog * 14) + 1));
};

/** An X cut over `at`: the kunai crosses it twice, each pass leaving a thin crescent. Resolves after the second pass. */
const xCut = async (layer: Layer, at: Pt, dir: number, p: Palette, k = 1): Promise<void> => {
  const body = canvas(layer, false);
  const light = canvas(layer);
  const dirs = [dir + 0.75, dir - 0.75 + Math.PI];
  const bows = [14, 14];
  for (let i = 0; i < 2; i++) {
    glints(layer, polar(at, dirs[i] + Math.PI, 80 * k), p, 1, 6, 0.05, 36);
    await over(layer, 0.12, (t) => {
      body.g.clear();
      light.g.clear();
      const u = ease.in(t);
      for (let j = 0; j < i; j++) crescent(body.g, passCurve(at, dirs[j], k, 1, bows[j]), 4.5, p, 1);
      crescent(body.g, passCurve(at, dirs[i], k, u, bows[i]), 4.5, p, 1);
      const pos = polar(at, dirs[i], (u * 2 - 1) * 82 * k);
      softBeam(light.g, polar(pos, dirs[i] + Math.PI, 70), pos, p, 10, 0.6);
      drawKunai(body.g, light.g, pos, dirs[i], p, 1, 1, 9 + i, undefined);
      glint4(light.g, polar(pos, dirs[i], KUNAI_LEN * 0.5), 12, dirs[i], p.core, 1);
    });
  }
  flash(layer, at, [p.core], 30 * k, 110 * k, 0.16, 1);
  glints(layer, at, p, 4, 20, 0.12, 60 * k);
  void over(layer, 0.45, (t) => {
    body.g.clear();
    light.g.clear();
    const fade = 1 - ramp(t, 0.2, 1);
    for (let j = 0; j < 2; j++) crescent(body.g, passCurve(at, dirs[j], k, 1, bows[j]), 4.5 * (1 - 0.4 * t), p, fade);
    drawKunai(body.g, light.g, polar(at, dirs[1], 82 * k), dirs[1], p, 1, 1 - ramp(t, 0, 0.5), 9, undefined);
  }).then(() => {
    body.done();
    light.done();
    dustField(layer, polar(at, dirs[1], 82 * k), p, 12, 20, 1.0, leaf);
  });
};

/** The big payoff at a contact: a core flash, spokes of thin blade light, glints, sparks, leaf dust. */
const payoff = (layer: Layer, at: Pt, from: Pt, p: Palette, k: number): void => {
  flash(layer, at, [p.core], 36 * k, 110 * k, 0.14, 1);
  const c = canvas(layer);
  const back = aim(at, from);
  const spokes = Array.from({ length: 8 }, (_, i) => ({ d: back + (i - 3.5) * 0.6 + (hash(i, 1) - 0.5) * 0.3, l: (36 + 50 * hash(i, 2)) * k }));
  void over(layer, 0.5, (t) => {
    c.g.clear();
    const e = ease.out(ramp(t, 0, 0.35));
    const fade = 1 - ramp(t, 0.3, 1);
    for (const s of spokes) {
      line(c.g, polar(at, s.d, s.l * 0.2 * e), polar(at, s.d, s.l * e), 1, p.accent, 0.9 * fade);
      diamond(c.g, polar(at, s.d, s.l * e), 1.4, p.core, fade);
    }
    glint4(c.g, at, 56 * k * Math.sin(Math.min(1, t * 2.4) * Math.PI), 0.1, p.core, 1);
  }).then(() => c.done());
  glints(layer, at, p, Math.round(4 + 3 * k), 34 * k, 0.45, 32 * k);
  sparks(layer, at, Math.round(7 * k), [p.core, p.accent, p.main], [160, 380], { angle: [back - 1.1, back + 1.1], size: [22, 3], life: [0.22, 0.45] });
  dustField(layer, at, p, Math.round(24 * k), 40 * k, 1.4, leaf);
};

/** Shadow tendrils (thin dark crescents) rising round `at`; `grow` 0..1, `fade` 1..0. Normal layer. */
const tendrils = (g: Graphics, at: Pt, p: Palette, grow: number, fade: number, time: number): void => {
  for (let i = 0; i < 8; i++) {
    const x = (i - 3.5) * 14;
    const h = (60 + 50 * hash(i, 3)) * grow;
    const pts = Array.from({ length: 10 }, (_, n) => {
      const u = n / 9;
      return { x: at.x + x + Math.sin(u * 5 + time * 3 + i) * 9 * u + x * u * 0.4, y: at.y - 24 + u * h };
    });
    crescent(g, pts, 3 + 2 * hash(i, 4), p, fade * ramp(grow, 0, 0.3));
  }
};

/** A kunai thrown from `from` to `to`: forms (0.6), quivers (0.3), flies spinning on an arc. Resolves on contact. */
const thrown = (ctx: VfxCtx, h: Hop, i: number, formSecs: number, releaseAt: number, flySecs: number): Promise<void> => {
  const hover = shift(h.from, 26, 36);
  return formFlight(
    ctx.layer, ctx.palette,
    { hover, dir0: aim(hover, h.to), target: h.to, delay: 0, formSecs, releaseAt, flySecs, len: KUNAI_LEN, wid: KUNAI_WID, bow: (i % 2 ? -1 : 1) * 36, trail: 0.7, seed: 7 + i, turn: 0.7, tumble: 2 },
    (b, l, at, dir, f, sw) => drawKunai(b, l, at, dir, ctx.palette, f, 1, 7 + i, sw),
  );
};

/** A new Dagger drops into the slot of `at` from above, sticks, glints and dissolves. Resolves when it lands. */
const dropKunai = async (layer: Layer, at: Pt, p: Palette, secs: number, stay: number): Promise<void> => {
  const top = shift(at, 26, 150);
  const rest = shift(at, 8, 10);
  const body = canvas(layer, false);
  const light = canvas(layer);
  const pts: Pt[] = [];
  await over(layer, secs, (t) => {
    body.g.clear();
    light.g.clear();
    const u = ease.in(t);
    const pt = pmix(top, rest, u);
    pts.push(pt);
    if (pts.length > 10) pts.shift();
    silk(light.g, pts, 9, p);
    drawKunai(body.g, light.g, pt, -UP + (1 - u) * 5, p, ramp(t, 0, 0.35), 1, 13, undefined);
    facetGlints(light.g, pt, -UP, KUNAI_LEN, KUNAI_WID, p, t * 2, 13, 0.8);
  });
  glints(layer, rest, p, 4, 20, 0.2, 40);
  await over(layer, stay, (t) => {
    body.g.clear();
    light.g.clear();
    drawKunai(body.g, light.g, rest, -UP + 0.1, p, 1, 1 - ramp(t, 0.5, 1), 13, (t * 1.6) % 1);
    glint4(light.g, polar(rest, -UP, KUNAI_LEN * 0.5), 16 * Math.max(0, Math.sin(t * 14)) ** 3, 0.2, p.core, 1 - t);
  });
  body.done();
  light.done();
  dustField(layer, rest, p, 14, 22, 1.0, leaf);
};

// ---- basic: the kunai forms beside the enemy and cuts an X ----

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
    const dir = aim(h.from, h.to);
    const hover = polar(h.to, dir + Math.PI + 0.6, 120);
    await formFlight(
      ctx.layer, p,
      { hover, dir0: aim(hover, h.to), target: polar(h.to, dir + 0.75 + Math.PI, 82), delay: 0, formSecs: 0.3, releaseAt: 0.5, flySecs: 0.1, len: KUNAI_LEN, wid: KUNAI_WID, bow: 0, trail: 0.6, seed: 3 + i, turn: 0.6 },
      (b, l, at, d, f, sw) => drawKunai(b, l, at, d, p, f, 1, 3 + i, sw),
    );
    await xCut(ctx.layer, h.to, dir, p);
    payoff(ctx.layer, h.to, h.from, p, 0.8);
    ctx.onBeat?.(i);
    await wait(ctx.layer, 0.1);
  }
};

// ---- P: Fallen Blades ----

const fallenBlades = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const at = ctx.from;
  const top = shift(at, 24, 140);
  const rest = shift(at, 8, 10);
  await formFlight(
    ctx.layer, p,
    { hover: top, dir0: -UP + 0.5, target: rest, delay: 0, formSecs: 0.3, releaseAt: 0.42, flySecs: 0.2, len: KUNAI_LEN, wid: KUNAI_WID, bow: 0, trail: 0.7, seed: 19, turn: 1.4, tumble: 0.6 },
    (b, l, pt, dir, f, sw) => drawKunai(b, l, pt, dir, p, f, 1, 19, sw),
  );
  // it sticks, glints, and dissolves
  const body = canvas(ctx.layer, false);
  const light = canvas(ctx.layer);
  glints(ctx.layer, rest, p, 4, 20, 0.2, 40);
  void over(ctx.layer, 0.4, (t) => {
    body.g.clear();
    light.g.clear();
    drawKunai(body.g, light.g, rest, -UP + 0.1, p, 1, 1 - ramp(t, 0.45, 1), 19, (t * 1.6) % 1);
    glint4(light.g, polar(rest, -UP, KUNAI_LEN * 0.5), 16 * Math.max(0, Math.sin(t * 14)) ** 3, 0.2, p.core, 1 - t);
  }).then(() => {
    body.done();
    light.done();
    dustField(ctx.layer, rest, p, 14, 22, 1.0, leaf);
  });
  await wait(ctx.layer, 0.25);
};

// ---- Q: Blade Toss ----

const bladeToss = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  const home = shift(ctx.from, 26, 36);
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
    await thrown(ctx, h, i, 0.6, 0.9, 0.34);
    payoff(ctx.layer, h.to, home, p, 1);
    ctx.onBeat?.(i);
  }
  // the Dagger she gains from Q drops into her slot in the background (only when she is the caster)
  if (ctx.meta?.owner === undefined || ctx.meta.owner === "ravessa") void dropKunai(ctx.layer, ctx.from, p, 0.3, 0.3);
  await wait(ctx.layer, 0.3);
};

// ---- E: Shadow Step ----

const shadowStep = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  const me = ctx.from;
  const veil = canvas(ctx.layer, false);
  const light = canvas(ctx.layer);
  // anticipation + tension: shadow tendrils gather and wrap her; a ghost kunai flickers in her hand
  void over(ctx.layer, 0.85, (t) => {
    const a = Math.random() * TAU;
    const r = 100 * (1.1 - t * 0.5);
    emit(ctx.layer, polar(me, a, r, 0.9), { color: [p.accent, p.main, p.core], kind: "blade", life: [0.2, 0.28], size: [10, 2], alpha: 0.9, speed: [r * 3.6, r * 4], angle: [a + Math.PI, a + Math.PI], rotation: a });
  });
  await over(ctx.layer, 0.85, (t) => {
    veil.g.clear();
    light.g.clear();
    const grow = ease.out(ramp(t, 0, 0.7));
    tendrils(veil.g, me, p, grow, 0.9, t * 0.85);
    const ghost = 0.5 * Math.max(0, Math.sin(t * 22));
    drawKunai(veil.g, light.g, shift(me, 30, 20), UP - 0.4, p, ramp(t, 0.2, 0.7), ghost * ramp(t, 0.2, 0.7), 5, undefined);
    facetGlints(light.g, shift(me, 30, 20), UP - 0.4, KUNAI_LEN * ramp(t, 0.2, 0.7), KUNAI_WID, p, t * 2, 5, 0.6 * ramp(t, 0.5, 1));
    if (t > 0.7) for (let i = 0; i < 3; i++) glint4(light.g, shift(me, (i - 1) * 24, 20 + 24 * i), 12 * Math.max(0, Math.sin(t * 30 + i)), 0.3, p.core, 1);
  });
  // she is gone: the shadow bursts up and lets go
  flash(ctx.layer, me, [p.main], 40, 130, 0.22, 0.6);
  void over(ctx.layer, 0.4, (t) => {
    veil.g.clear();
    tendrils(veil.g, me, p, 1 + 0.5 * t, 0.9 * (1 - ease.in(t)), 0.85 + t);
  }).then(() => {
    veil.done();
    light.done();
    dustField(ctx.layer, me, p, 20, 40, 1.2, leaf, -1);
  });
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    if (h.kind !== "damage") {
      softHop(ctx.layer, h, p);
      ctx.onBeat?.(i);
      continue;
    }
    const dir = aim(h.from, h.to);
    if (dist(h.from, h.to) > 30) {
      // the streak: a thin line crosses the field with ghost kunai stamped along it
      const c = canvas(ctx.layer, false);
      const l = canvas(ctx.layer);
      await over(ctx.layer, 0.16, (t) => {
        c.g.clear();
        l.g.clear();
        const u = ease.out(t);
        softBeam(l.g, pmix(h.from, h.to, Math.max(0, u - 0.4)), pmix(h.from, h.to, u), p, 10, 0.8);
        line(l.g, pmix(h.from, h.to, Math.max(0, u - 0.7)), pmix(h.from, h.to, u), 1, p.core, 1);
        for (let s = 0; s < 4; s++) {
          const q = u - s * 0.12;
          if (q <= 0) continue;
          drawKunai(c.g, l.g, pmix(h.from, h.to, q), dir, p, 1, 0.6 * (1 - s / 4), 11 + s, undefined);
        }
      });
      c.done();
      l.done();
    }
    await xCut(ctx.layer, h.to, dir, p);
    payoff(ctx.layer, h.to, h.from, p, 1);
    ctx.onBeat?.(i);
  }
  await wait(ctx.layer, 0.3);
};

// ---- R: Emerald Lotus ----

interface Petal {
  ang: number;
  len: number;
  wid: number;
  outer: boolean;
  seed: number;
  delay: number;
}

/** A lotus of faceted blade petals blooming at a target: petals open outward one by one, spokes, glints, leaf dust. */
const lotusBloom = (layer: Layer, at: Pt, p: Palette, n: number, k: number): void => {
  const body = canvas(layer, false);
  const light = canvas(layer);
  const petals = Array.from({ length: n }, (_, i) => ({ ang: UP + (i - (n - 1) / 2) * (2.6 / n), len: (46 + 20 * hash(i, 1)) * k, wid: 17 * k, seed: 200 + i }));
  void over(layer, 0.8, (t) => {
    body.g.clear();
    light.g.clear();
    const fade = 1 - ramp(t, 0.6, 1);
    petals.forEach((q, i) => {
      const f = ramp(t, i * 0.03, 0.4 + i * 0.03);
      const base = shift(at, 0, -16);
      drawPetal(body.g, light.g, base, q.ang, q.len, q.wid, p, f, fade, q.seed, f > 0.9 ? ((t - 0.3) * 2 + i * 0.1) % 1 : undefined);
      line(light.g, base, polar(base, q.ang, q.len * ease.out(f)), 0.7, p.core, 0.5 * fade);
    });
    halo(light.g, shift(at, 0, 10), UP, 50 * k, 30 * k, p, fade * ramp(t, 0, 0.3));
  }).then(() => {
    body.done();
    light.done();
  });
  glints(layer, at, p, Math.round(5 + 3 * k), 40 * k, 0.5, 38 * k);
  dustField(layer, at, p, Math.round(24 * k), 44 * k, 1.5, leaf);
};

const emeraldLotus = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  const home = shift(ctx.from, 0, 26);
  const A = 1.2;
  const B = 0.55;
  const GAP = 0.15;
  const FLY = 0.4;
  const total = A + B + (hops.length - 1) * GAP + FLY + 0.3;
  // two layers of petals: 6 inner (shorter, in front) and 8 outer (longer, behind), each with its own size and bloom time
  const petals: Petal[] = [
    ...Array.from({ length: 8 }, (_, i) => ({ ang: UP + (i - 3.5) * 0.4, len: 78 + 18 * hash(i, 7), wid: 26, outer: true, seed: 300 + i, delay: 0.1 + i * 0.07 })),
    ...Array.from({ length: 6 }, (_, i) => ({ ang: UP + (i - 2.5) * 0.36, len: 54 + 10 * hash(i, 8), wid: 21, outer: false, seed: 320 + i, delay: 0.5 + i * 0.07 })),
  ];
  // the petals that leave are chosen from the outer layer, spread across it
  const launch = hops.map((_, i) => (i * 3 + 1) % 8);
  const fired: boolean[] = hops.map(() => false);
  const trails: Pt[][] = hops.map(() => []);
  void glyphPull(ctx.layer, home, p, A);
  const body = canvas(ctx.layer, false);
  const light = canvas(ctx.layer);
  await over(ctx.layer, total, (t) => {
    const e = t * total;
    body.g.clear();
    light.g.clear();
    const tension = ramp(e, A, A + B);
    const gone = ramp(e, A + B + (hops.length - 1) * GAP + FLY, total);
    halo(light.g, home, UP, 90, 60, p, ramp(e, 0.2, A) * (1 + tension) * (1 - gone));
    for (const pass of [true, false]) {
      petals.forEach((q, idx) => {
        if (q.outer !== pass) return;
        const hopIdx = q.outer ? launch.indexOf(idx) : -1;
        const f = ramp(e, q.delay, q.delay + 0.55);
        if (f <= 0) return;
        const quiver = Math.sin(e * 70 + idx) * 1.5 * tension;
        const ang = q.ang + quiver * 0.01 + Math.sin(e * 2 + idx) * 0.02 * tension + (q.outer ? 1 : -1) * tension * 0.08;
        const sweep = tension > 0 ? (tension * 1.3 + idx * 0.07) % 1 : undefined;
        if (hopIdx >= 0) {
          const local = e - (A + B) - hopIdx * GAP;
          if (local >= 0) {
            const h = hops[hopIdx];
            if (local < FLY) {
              const u = ease.in(local / FLY);
              const start = polar(home, ang, q.len * 0.9);
              const path = curve(start, h.to, (hopIdx % 2 ? -1 : 1) * 40, 20);
              const i0 = Math.min(20, Math.round(u * 20));
              const pt = path[i0];
              trails[hopIdx].push(pt);
              if (trails[hopIdx].length > 12) trails[hopIdx].shift();
              silk(light.g, trails[hopIdx], 11, p);
              const d = aim(path[Math.max(0, i0 - 1)], pt) + u * 6;
              halo(light.g, pt, d, 50, 22, p, 1);
              drawPetal(body.g, light.g, polar(pt, d + Math.PI, 26), d, q.len * 0.7, q.wid * 0.8, p, 1, 1, q.seed, u);
            } else if (!fired[hopIdx]) {
              fired[hopIdx] = true;
              const across = Math.abs(h.to.x - ctx.from.x) < 40;
              const k = across ? ctx.power : ctx.power * 0.78;
              payoff(ctx.layer, h.to, home, p, k * 0.9);
              lotusBloom(ctx.layer, h.to, p, across ? 9 : 7, Math.min(1.5, k));
              ctx.onBeat?.(hopIdx);
            }
            return;
          }
        }
        drawPetal(body.g, light.g, home, ang, q.len * (1 + 0.04 * tension), q.wid, p, f, 1 - gone, q.seed, sweep);
        if (f > 0.9) facetGlints(light.g, polar(home, ang, q.len * 0.5), ang, q.len, q.wid, p, e + idx, q.seed, 0.8 * (1 - gone));
      });
    }
    // the kunai rises at the heart of the lotus, turning toward each target in turn
    const kf = ramp(e, 0.6, A);
    if (kf > 0) {
      const aimAt = hops[Math.min(hops.length - 1, Math.floor(ramp(e, A, A + B + 0.01) * hops.length))]?.to ?? home;
      const kd = lerp(UP, aim(home, aimAt), ramp(e, A - 0.1, A + 0.15));
      drawKunai(body.g, light.g, shift(home, 0, 18 * ease.out(kf) + Math.sin(e * 3) * 3), kd, p, kf, 1 - gone, 33, tension > 0 ? tension : undefined);
    }
  });
  body.done();
  light.done();
  dustField(ctx.layer, home, p, 30, 70, 1.4, leaf);
  glints(ctx.layer, home, p, 6, 60, 0.3, 40);
  await wait(ctx.layer, 0.1);
};

/** Light drawn into the heart of the lotus while it blooms: thin streaks, no ring. */
const glyphPull = (layer: Layer, at: Pt, p: Palette, secs: number): Promise<void> =>
  over(layer, secs, (t) => {
    for (let j = 0; j < 3; j++) {
      const a = Math.random() * TAU;
      const r = 150 * (1.2 - t * 0.5);
      emit(layer, polar(at, a, r, 0.8), { color: [p.accent, p.core, p.main], kind: "blade", life: [0.22, 0.3], size: [14, 2], alpha: 1, speed: [r * 3.6, r * 4.2], angle: [a + Math.PI, a + Math.PI], rotation: a });
    }
  });

// ---- the Dagger card ----

const dagger = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    if (h.kind !== "damage") {
      softHop(ctx.layer, h, p);
      ctx.onBeat?.(i);
      continue;
    }
    await thrown(ctx, h, i, 0.45, 0.7, 0.28);
    payoff(ctx.layer, h.to, h.from, p, 0.9);
    ctx.onBeat?.(i);
  }
  await wait(ctx.layer, 0.3);
};

const install = (): void => {
  registerSkillVfx(basicKey("ravessa"), basic);
  registerSkillVfx(skillKey("ravessa", "p"), fallenBlades, "Nội tại (Dao rơi)");
  registerSkillVfx(skillKey("ravessa", "q"), bladeToss);
  registerSkillVfx(skillKey("ravessa", "e"), shadowStep);
  registerSkillVfx(skillKey("ravessa", "r"), emeraldLotus);
  registerSkillVfx("ravessa_dagger", dagger, "Lá Dao");
};

install();
