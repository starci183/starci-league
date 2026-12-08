// VFX of Ravessa, the Emerald Blade, in the "Cinematic" style the owner approved on 2026-11-30 for every hero (docs/VFX.md, "Phong cách
// chốt"; reference heroes/lirien.ts). Her material is emerald and silver steel: ONE big kunai, always the same size (KUNAI_LEN), built
// facet by facet with a silver edge, a ridge line, a wrapped cord and a pommel loop; thin crescent cuts; shadow tendrils for the step;
// faceted lotus petals that are blades for the ultimate; leaf-shaped dust and 4-point star glints. No circles and no expanding rings;
// lines are about 1 px. Only traces and the things her spells make are drawn (thrown Daggers, lotus petals). Every skill plays four
// phases: the form builds, a held beat of tension (quiver, light running along the rims), a clean release, a big payoff, slow dust.
//
// basic_ravessa   (card art: sitting pose, big kunai) the kunai forms beside the facing enemy, quivers, then cuts an X across it in
//                 two passes with thin crescents; star glint at the crossing, leaf dust. One beat per hop. ~1.0 s.
// The four skills are HYBRID (owner, 2026-11-30): painted Codex sprites in assets/resources/vfx/ravessa/ performed by
// code (path, timing, scale, rotation, fade, additive light, a few glints); see "painted sprites" below.
// ravessa_p       (icon v2 p: leaves fall as blades) three identical steel-edged leaves drift down on three vertical lines onto her
//                 card, glint and fade into it (the Daggers she gains). ~1.4 s.
// ravessa_q       (icon v2 q: the kunai on one diagonal) the kunai forms at her raised hand in a glow, flies straight to ANY enemy
//                 with its trail, then one horizontal slash (icon v2) and a flash on the card, one hit; then a new Dagger drops
//                 into her slot. ~1.6 s.
// ravessa_e       (icon v2 e: the strike through her afterimage) she dissolves into shadow wisps; on a Quick answer the enemy's pale
//                 strike comes down from the foe opposite and passes through the afterimage; she reappears with a streak to the enemy
//                 opposite and cuts an X, one hit. ~1.5 s.
// ravessa_r       (icon v2 r: a regular 3-petal emerald lotus) 3 petals at exactly 120 degrees (+3 inner at 60) bloom over her,
//                 hold, then each outer petal flies straight to its enemy in engine order and blooms there as a small 3-petal lotus;
//                 the one facing her blooms 1.5x (it takes 150%). One beat per petal landing. ~1.8 s.
import { gfx, Sprite as Sprite2D, UIOpacity, type Graphics, type Node } from "cc";
import { image } from "../../ui/kit";
import { angleOf, clamp, dist, ease, emit, fly, flash, laneOf, lerp, mix, over, polar, shift, sparks, TAU, tint, UP, wait } from "../helpers";
import { canvas, col, softBeam } from "../kit";
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import { taper } from "../shape";
import type { Hop, Palette, Pt, VfxCtx } from "../types";
import "../variants/ravessa-v1";
import { VARIANTS } from "../variants/index";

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

// ---- painted sprites (owner, 2026-11-30: painted PNG sprites performed by code) ----
//
// The pieces are Codex paintings cut from art/style-test/heroes/ravessa/vfx/sprites-{solid,light}.png by
// scripts/art/guides/ravessa_cut.py into assets/resources/vfx/ravessa/, each pointing RIGHT (0 rad) with its long axis
// through the middle: kunai, leaf (steel-edged leaf-blade), smoke (shadow wisp, head right) are covering pieces; petal (R's
// crescent slash-blade, root left, tip right), slash, trail (bright head right), strike (the enemy's pale thrust) and glow
// are light, added. The paths, timing and sizes follow the keyframe sheets art/style-test/heroes/ravessa/vfx/<slot>-keys.png
// (straight lines between card centres, the kunai KUNAI_LEN long, the lotus 3 petals at exactly 120 degrees).

/** Width / height of each painted sprite (ravessa_cut.py: the crop of its computed cell). */
const ASPECT = { kunai: 1320 / 350, leaf: 674 / 336, smoke: 672 / 460, petal: 704 / 300, slash: 680 / 260, trail: 704 / 200, strike: 704 / 180, glow: 1 } as const;
type SpriteName = keyof typeof ASPECT;
/** The kunai sprite is cropped 1320 px for a 1296 px kunai (tip to ring): scale so the painted kunai is KUNAI_LEN long. */
const KUNAI_W = (KUNAI_LEN * 1320) / 1296;

/** One painted piece on the VFX layer; `additive` makes it add light instead of covering. */
type Piece = { node: Node; op: UIOpacity };

const piece = (layer: Layer, name: SpriteName, w: number, at: Pt, additive: boolean): Piece => {
  const node = image(layer, `vfx/ravessa/${name}`, w, w / ASPECT[name], at.x, at.y);
  // Sprite keeps these blend factors at runtime; the 3.8 typings do not declare them (as in particles.ts).
  const blend = node.getComponent(Sprite2D) as unknown as { srcBlendFactor: number; dstBlendFactor: number };
  blend.srcBlendFactor = gfx.BlendFactor.SRC_ALPHA;
  blend.dstBlendFactor = additive ? gfx.BlendFactor.ONE : gfx.BlendFactor.ONE_MINUS_SRC_ALPHA;
  const op = node.addComponent(UIOpacity);
  op.opacity = 0;
  return { node, op };
};

/** Places a piece: position, rotation in radians (0 = pointing right), scale (x along its axis, y across) and opacity 0..1. */
const pose = (q: Piece, at: Pt, rad: number, sx: number, alpha: number, sy = sx): void => {
  q.node.setPosition(at.x, at.y);
  q.node.angle = (rad * 180) / Math.PI;
  q.node.setScale(sx, sy);
  q.op.opacity = Math.round(255 * clamp(alpha, 0, 1));
};

const drop = (...qs: Piece[]): void => qs.forEach((q) => q.node.isValid && q.node.destroy());

/** A few emerald-white glints at `at`: the only sparkle an impact gets (gentle). */
const GLINTS = (p: Palette): number[] => [p.core, 0xffffff, p.accent];

/** A soft flash of the glow sprite on a card: grows a little and fades. */
const glowPop = (layer: Layer, at: Pt, size: number, secs: number, alpha = 0.85): Promise<void> => {
  const g = piece(layer, "glow", size, at, true);
  return over(layer, secs, (t) => pose(g, at, 0, 0.7 + 0.4 * ease.out(t), alpha * (1 - t))).then(() => drop(g));
};

/** Two slash sprites cutting an X across the card at `at`, one after the other, then fading. */
const xSlash = async (layer: Layer, at: Pt, dir: number, k = 1): Promise<void> => {
  const len = 120 * k;
  const cuts = [dir + 0.78, dir - 0.78].map((a) => ({ a, s: piece(layer, "slash", len, at, true) }));
  for (const c of cuts) {
    await over(layer, 0.12, (t) => pose(c.s, polar(at, c.a + Math.PI, (1 - ease.out(t)) * 30), c.a, 0.6 + 0.4 * ease.out(t), 1, 1));
  }
  void over(layer, 0.35, (t) => cuts.forEach((c) => pose(c.s, at, c.a, 1 + 0.08 * t, 1 - t, 1 - 0.5 * t))).then(() => cuts.forEach((c) => drop(c.s)));
};

/** The kunai sprite forms at `hover` in a glow (pointing at the target), then flies straight to `to` with its trail. */
const throwKunai = async (layer: Layer, hover: Pt, to: Pt, p: Palette, formSecs: number, flySecs: number): Promise<void> => {
  const dir = angleOf(hover, to);
  const len = dist(hover, to);
  const glow = piece(layer, "glow", 110, hover, true);
  const trail = piece(layer, "trail", 200, hover, true);
  const kunai = piece(layer, "kunai", KUNAI_W, hover, false);
  // 1 charge: it grows in its glow and trembles a little, already aimed
  await over(layer, formSecs, (t) => {
    const f = ease.out(t);
    pose(glow, hover, 0, 0.4 + 0.6 * f, 0.7 * f);
    pose(kunai, shift(hover, Math.sin(t * 60) * 1.2 * f, 0), dir, 0.4 + 0.6 * f, f);
  });
  // 2 travel: one straight line, accelerating; the trail stretches from behind it
  await over(layer, flySecs, (t) => {
    const f = ease.in(t);
    const at = mix(hover, to, f);
    pose(kunai, at, dir, 1, 1);
    const span = Math.min(len * f, 200);
    pose(trail, mix(at, hover, (span / Math.max(1, len)) * 0.5), dir, Math.max(0.15, span / 200), 0.85, 1);
    pose(glow, hover, 0, 1 - f * 0.4, 0.7 * (1 - f));
  });
  drop(kunai, glow);
  void over(layer, 0.25, (t) => pose(trail, trail.node.position as unknown as Pt, dir, (1 - t) * trail.node.scale.x, 0.85 * (1 - t), 1)).then(() => drop(trail));
  sparks(layer, to, 5, GLINTS(p), [60, 150]);
};

/**
 * One horizontal slash across the card at `at` (Q icon v2: the kunai at the end of a horizontal swing, a crescent trail behind
 * it): the slash sprite opens from left to right along a flat ellipse arc while a kunai rides its leading end, then fades.
 */
const hSlash = async (layer: Layer, at: Pt, k = 1): Promise<void> => {
  const rx = 74 * k;
  const ry = 20 * k;
  // the swing runs along the lower half of a flat ellipse (nearer the viewer), from the left end to the right end
  const on = (u: number): Pt => {
    const a = Math.PI + u * Math.PI;
    return { x: at.x + rx * Math.cos(a), y: at.y + ry * Math.sin(a) };
  };
  const trail = piece(layer, "slash", 2 * rx, at, true);
  const blade = piece(layer, "kunai", KUNAI_W * 0.75, on(0), false);
  await over(layer, 0.16, (t) => {
    const u = ease.out(t);
    const head = on(u);
    const prev = on(Math.max(0, u - 0.05));
    // the trail grows from the left end to the head: centred between them, the crescent bulging down (toward the viewer)
    pose(trail, mix(on(0), head, 0.5), 0, Math.max(0.1, u), 1, -0.6); // sy < 0: the crescent bulges down
    pose(blade, head, angleOf(prev, head) - 0.9, 1, 1);
  });
  drop(blade);
  void over(layer, 0.3, (t) => pose(trail, at, 0, 1 + 0.06 * t, 1 - t, -0.6 * (1 - 0.4 * t))).then(() => drop(trail));
};

// ---- P: Fallen Blades (keys: three identical leaf-blades fall on three vertical lines 40 px apart onto her card) ----

const fallenBlades = async (ctx: VfxCtx): Promise<void> => {
  const { layer, palette: p } = ctx;
  const at = ctx.from;
  const LEAF = 46;
  const lines = [-40, 0, 40];
  const stagger = [0, 0.18, 0.08];
  const pieces = lines.map((dx) => piece(layer, "leaf", LEAF, shift(at, dx, 230), false));
  // they drift down point-first, swaying a little round the fall line, and land on the card one after another
  await over(layer, 1.0, (t) => {
    pieces.forEach((q, i) => {
      const u = clamp((t - stagger[i]) / (1 - stagger[i]), 0, 1);
      const y = lerp(230, 10, ease.inOut(u));
      const sway = Math.sin(u * 7 + i) * 0.35 * (1 - u);
      pose(q, shift(at, lines[i] + Math.sin(u * 7 + i) * 6 * (1 - u), y), -UP + sway, 1, Math.min(1, u * 4));
    });
  });
  // they become Daggers: a glint on each, then they fade into the card
  pieces.forEach((q, i) => void glowPop(layer, shift(at, lines[i], 10), 60, 0.35, 0.7));
  sparks(layer, at, 4, GLINTS(p), [40, 110]);
  await over(layer, 0.35, (t) => pieces.forEach((q, i) => pose(q, shift(at, lines[i], 10 - 8 * t), -UP, 1 - 0.3 * t, 1 - t)));
  drop(...pieces);
};

// ---- Q: Blade Toss (keys: kunai forms at her raised hand, flies straight to ANY enemy, X impact, a new Dagger drops in) ----

const bladeToss = async (ctx: VfxCtx): Promise<void> => {
  const { layer, palette: p } = ctx;
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    if (h.kind !== "damage") {
      softHop(layer, h, p);
      ctx.onBeat?.(i);
      continue;
    }
    const hover = shift(h.from, 30, 55);
    await throwKunai(layer, hover, h.to, p, 0.5, 0.3);
    void glowPop(layer, h.to, 150, 0.4);
    await hSlash(layer, h.to);
    ctx.onBeat?.(i);
  }
  // the Dagger she gains from Q drops straight down into her slot (only when she is the caster)
  if (ctx.meta?.owner === undefined || ctx.meta.owner === "ravessa") {
    const k = piece(layer, "kunai", KUNAI_W * 0.8, shift(ctx.from, 0, 150), false);
    await over(layer, 0.3, (t) => pose(k, shift(ctx.from, 0, lerp(150, 20, ease.in(t))), -UP, 1, Math.min(1, t * 3)));
    void glowPop(layer, shift(ctx.from, 0, 20), 70, 0.3, 0.6);
    await over(layer, 0.3, (t) => pose(k, shift(ctx.from, 0, 20), -UP, 1, 1 - t));
    drop(k);
  }
  await wait(layer, 0.2);
};

// ---- E: Shadow Step (keys: the strike passes through her dissolving afterimage; she cuts the enemy opposite her new lane) ----

const shadowStep = async (ctx: VfxCtx): Promise<void> => {
  const { layer, palette: p } = ctx;
  const hops = hopsOf(ctx);
  const me = ctx.from;
  // 1 she dissolves: shadow wisps gather on her card and stream away to the right (her afterimage)
  const wisps = [0, 1, 2].map(() => piece(layer, "smoke", 110, me, false));
  await over(layer, 0.45, (t) => {
    const f = ease.out(t);
    wisps.forEach((w, i) => pose(w, shift(me, -10 + i * 22 * f, (i - 1) * 26), 0.15 * (i - 1), 0.6 + 0.5 * f, 0.85 * f));
  });
  // 2 on a Quick answer, the enemy's strike comes straight down from the foe opposite and passes THROUGH the afterimage
  if (ctx.meta?.answer) {
    const foe = ctx.rows.foe[laneOf(ctx, me)] ?? shift(me, 0, 340);
    const end = shift(me, 0, -70);
    const dir = angleOf(foe, end);
    const st = piece(layer, "strike", 220, foe, true);
    await over(layer, 0.28, (t) => {
      const f = ease.in(t);
      pose(st, mix(foe, end, f), dir, 1, Math.min(1, t * 4) * (1 - ramp(t, 0.8, 1)));
      wisps.forEach((w, i) => pose(w, shift(me, 10 + i * 22 + f * 30, (i - 1) * 26), 0.15 * (i - 1), 1.1 + 0.3 * f, 0.85));
    });
    drop(st);
  }
  // the afterimage blows away
  void over(layer, 0.5, (t) => wisps.forEach((w, i) => pose(w, shift(me, 40 + i * 22 + t * 60, (i - 1) * 26 + t * 10), 0.15 * (i - 1), 1.4 + 0.4 * t, 0.85 * (1 - t)))).then(() => drop(...wisps));
  // 3 she reappears and cuts: a streak to the enemy opposite her new lane, an X on its card, the number
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    if (h.kind !== "damage") {
      softHop(layer, h, p);
      ctx.onBeat?.(i);
      continue;
    }
    const dir = angleOf(h.from, h.to);
    if (dist(h.from, h.to) > 30) {
      const tr = piece(layer, "trail", 220, h.from, true);
      await over(layer, 0.16, (t) => pose(tr, mix(h.from, h.to, ease.out(t) * 0.8), dir, 0.4 + 0.6 * t, 0.9, 1));
      void over(layer, 0.25, (t) => pose(tr, mix(h.from, h.to, 0.8), dir, 1, 0.9 * (1 - t), 1)).then(() => drop(tr));
    }
    void glowPop(layer, h.to, 150, 0.4);
    await xSlash(layer, h.to, dir);
    ctx.onBeat?.(i);
  }
  await wait(layer, 0.3);
};

// ---- R: Emerald Lotus (keys: a regular 3-petal lotus at 120 degrees blooms over her, each petal flies to its enemy) ----

const R_OUTER = 70;

/** A small lotus of 3 identical petals at 120 degrees blooming at `at` (scale k), then fading. */
const lotusAt = (layer: Layer, at: Pt, k: number): void => {
  const len = 38 * k;
  const ps = [0, 1, 2].map((i) => ({ a: UP + (i * TAU) / 3, q: piece(layer, "petal", len, at, true) }));
  void over(layer, 0.6, (t) => {
    const f = ease.out(ramp(t, 0, 0.4));
    ps.forEach(({ a, q }) => pose(q, polar(at, a + 0.4 * t, (len / 2) * f), a + 0.4 * t, 0.3 + 0.7 * f, 1 - ramp(t, 0.55, 1)));
  }).then(() => ps.forEach(({ q }) => drop(q)));
};

const emeraldLotus = async (ctx: VfxCtx): Promise<void> => {
  const { layer, palette: p } = ctx;
  const hops = hopsOf(ctx);
  const home = shift(ctx.from, 0, 26);
  // 3 outer petals on spokes at exactly 120 degrees, 3 inner (0.55) turned 60 degrees: one shape, rotated
  const outer = [0, 1, 2].map((i) => ({ a: UP + (i * TAU) / 3, q: piece(layer, "petal", R_OUTER, home, true) }));
  const inner = [0, 1, 2].map((i) => ({ a: UP + TAU / 6 + (i * TAU) / 3, q: piece(layer, "petal", R_OUTER * 0.55, home, true) }));
  const heart = piece(layer, "glow", 120, home, true);
  const place = (list: typeof outer, len: number, f: number, spin: number, alpha: number): void =>
    list.forEach(({ a, q }) => pose(q, polar(home, a + spin, (len / 2) * f), a + spin, 0.25 + 0.75 * f, alpha));
  // 1 bloom (0.6 s): the petals open from the heart, turning a little
  await over(layer, 0.6, (t) => {
    const f = ease.out(t);
    place(outer, R_OUTER, f, 0.5 * (1 - f), f);
    place(inner, R_OUTER * 0.55, ease.out(ramp(t, 0.25, 1)), -0.5 * (1 - f), ramp(t, 0.25, 0.6));
    pose(heart, home, 0, 0.5 + 0.5 * f, 0.8 * f);
  });
  // tension (0.35 s): the lotus holds and turns slowly, the heart pulses
  await over(layer, 0.35, (t) => {
    place(outer, R_OUTER, 1, -0.12 * t, 1);
    place(inner, R_OUTER * 0.55, 1, 0.12 * t, 1);
    pose(heart, home, 0, 1 + 0.15 * Math.sin(t * 18), 0.8);
  });
  // 2-3 each outer petal leaves on a straight line to its enemy in engine order and blooms there; the facing one blooms larger
  const flights = hops.map(async (h, i) => {
    await wait(layer, i * 0.15);
    if (h.kind !== "damage") {
      softHop(layer, h, p);
      ctx.onBeat?.(i);
      return;
    }
    // up to 3 targets take the 3 outer petals; any further hop gets a fresh petal of the same shape
    const a = outer[i % 3].a;
    const q = i < 3 ? outer[i].q : piece(layer, "petal", R_OUTER, home, true);
    const start = polar(home, a - 0.12, R_OUTER / 2);
    const dir = angleOf(start, h.to);
    const tr = piece(layer, "trail", 160, start, true);
    await over(layer, 0.32, (t) => {
      const f = ease.in(t);
      const at = mix(start, h.to, f);
      pose(q, at, lerp(a - 0.12, dir, ease.out(Math.min(1, t * 3))), 1, 1);
      pose(tr, mix(at, start, 0.25), dir, Math.min(1, f * 2), 0.8, 1);
    });
    drop(q, tr);
    const across = Math.abs(h.to.x - ctx.from.x) < 40;
    lotusAt(layer, h.to, across ? 1.5 : 1);
    void glowPop(layer, h.to, across ? 170 : 130, 0.45);
    sparks(layer, h.to, across ? 6 : 4, GLINTS(p), [60, 160]);
    ctx.onBeat?.(i);
  });
  // 4 afterglow: the rest of the lotus fades while the petals fly
  void over(layer, 0.6, (t) => {
    outer.forEach(({ a, q }, i) => {
      if (i >= hops.length && q.node.isValid) pose(q, polar(home, a - 0.12, R_OUTER / 2), a - 0.12, 1, 1 - t);
    });
    place(inner, R_OUTER * 0.55, 1, 0.12 + 0.2 * t, 1 - t);
    pose(heart, home, 0, 1 + 0.3 * t, 0.8 * (1 - t));
  }).then(() => {
    outer.forEach(({ q }, i) => {
      if (i >= hops.length) drop(q);
    });
    drop(heart, ...inner.map((x) => x.q));
  });
  await Promise.all(flights);
  await wait(layer, 0.25);
};

const install = (): void => {
  registerSkillVfx(basicKey("ravessa"), basic);
  registerSkillVfx(skillKey("ravessa", "p"), fallenBlades, "Nội tại (Dao rơi)");
  registerSkillVfx(skillKey("ravessa", "q"), bladeToss);
  registerSkillVfx(skillKey("ravessa", "e"), shadowStep);
  registerSkillVfx(skillKey("ravessa", "r"), emeraldLotus);
};

install();

// Default since 2026-12-02: variants/ravessa-v1.ts "Jade blades" (docs/VFX.md sections 13, 14) replaces the effects above;
// they stay in this file as the earlier "Cinematic" set.
VARIANTS.get("ravessa-v1")?.install();
