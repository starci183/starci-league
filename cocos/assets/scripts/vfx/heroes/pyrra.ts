// VFX of Pyrra, the Mad Gunner: "Cinematic Crystal" translated into tracer light and gun smoke (docs/VFX.md, "Phong cách chốt";
// kit in docs/heroes/pyrra.md). Palette: orange (Drum Cannon) / teal (Rattler). Material: thin tracer lines with a faceted bullet head,
// muzzle flashes as 4-point stars with a forward petal, faceted drum shells (a cel body with band, rivets and a sticker glint), a
// wobbling bubblegum film that pops into strands, flickering spark dust. No circles and no expanding rings: contact is a star glint
// with thin spokes and ricochet streaks. Traces only, no gun is drawn. Every skill has four phases: load (the form builds),
// tension (quiver, fuse glints, aim brackets), fire (tracer / lobbed shell), payoff and aftermath.
// Icons (art/pyrra/final): p = laughing face in an orange/teal mist, q-rattle-burst = six muzzles spitting teal diamond tracers,
// q-drum-shell = one orange sticker shell, e-double-barrel = ONE teal laser, r-grand-finale = a big sticker rocket with a long fire
// tail, gun-rattler / gun-cannon = the two guns of the Standby pick.
//
// Timings (seconds, speed 1; promise resolves 0.3 s after the last beat):
// basic_pyrra   ~1.0  Rattler: a muzzle star spins up, a thin tracer per hit (one beat each). Cannon: a small shell loads, is lobbed, bursts; splash hops
//                     are small shells jumping from the main blast.
// pyrra_p       ~0.8  Frenzy: a bubblegum film swells with orange and teal tracer dust spiralling, quivers, pops into strands and glints. No hit.
// pyrra_q       ~1.8  form "rattler" (Rattle Burst): six muzzle stars spin up, hold, then a diamond tracer volley, one beat per hit.
//                     form "cannon" (Drum Shell): a drum shell is built, quivers, is lobbed; a star blast, then small shells to each splash hop.
// pyrra_e       ~1.9  Double Barrel: teal plates close round her (the shot is weakened), a held beat, then ONE thin laser to the shooter.
// pyrra_r       ~3.0  Grand Finale: a big sticker rocket is built with glint stickers, the fuse ticks faster, then it is fired in an arc with a
//                     long fire tail; the biggest star blast. Cannon: small shells to every other enemy (one beat each); Rattler: aim brackets close first.
// pyrra_swap    ~0.9  Chosen gun (Standby): motes gather in the new gun's colour, a click star flares with crossed tracers.
// pyrra_reflect ~1.1  The E return shot: a mirror star at Pyrra, then the shared reflect motif, a star blast on the shooter.
import type { Graphics } from "cc";
import { angleOf, clamp, dist, ease, emit, flash, fly, lerp, mix, over, polar, shift, TAU, tint, UP, wait } from "../helpers";
import { canvas, col, softBeam } from "../kit";
import { reflectBack } from "../motifs";
import { paletteOf } from "../palettes";
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import type { Hop, Palette, Pt, VfxCtx } from "../types";

// ---- shared style helpers (copied from heroes/lirien.ts and adapted to this hero's material; docs/VFX.md "Phong cách chốt") ----

type Layer = VfxCtx["layer"];

/** The hops to play: the engine's, else one damage hop per target. */
const hopsOf = (ctx: VfxCtx): Hop[] => ctx.hops ?? (ctx.to.length ? ctx.to : [ctx.from]).map((to) => ({ from: ctx.from, to, kind: "damage" as const }));

const ramp = (v: number, a: number, b: number): number => clamp((v - a) / (b - a), 0, 1);
/** Stable pseudo random 0..1 from numbers (a shape keeps its form between frames). */
const hash = (...n: number[]): number => {
  let s = 0;
  n.forEach((v, i) => (s += v * (12.9898 + i * 7.233)));
  const x = Math.sin(s) * 43758.5453;
  return x - Math.floor(x);
};

/** A thin line (about 1 px). */
const line = (g: Graphics, a: Pt, b: Pt, w: number, color: number, alpha: number): void => {
  if (alpha <= 0.01) return;
  g.lineWidth = w;
  g.strokeColor = col(color, alpha);
  g.moveTo(a.x, a.y);
  g.lineTo(b.x, b.y);
  g.stroke();
};

/** A thin line through several points. */
const lineThrough = (g: Graphics, pts: Pt[], w: number, color: number, alpha: number): void => {
  if (alpha <= 0.01 || pts.length < 2) return;
  g.lineWidth = w;
  g.strokeColor = col(color, alpha);
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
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

/** A 4-point twinkle (long thin cross) at `c`. */
const glint4 = (g: Graphics, c: Pt, r: number, rot: number, color: number, alpha: number): void => {
  if (r < 0.5 || alpha <= 0.01) return;
  const pts: Pt[] = [];
  for (let i = 0; i < 8; i++) pts.push(polar(c, rot + (i * TAU) / 8, i % 2 === 0 ? r : r * 0.14));
  fillPoly(g, pts, color, alpha);
};

/** A tiny rhombus (a spark, a bead of dust). */
const diamond = (g: Graphics, c: Pt, r: number, color: number, alpha: number): void => fillPoly(g, [{ x: c.x, y: c.y + r * 1.5 }, { x: c.x + r, y: c.y }, { x: c.x, y: c.y - r * 1.5 }, { x: c.x - r, y: c.y }], color, alpha);

/** A point on the bowed path a -> b. */
const arcPath = (a: Pt, b: Pt, bow: number): ((t: number) => Pt) => {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const l = Math.hypot(dx, dy) || 1;
  return (t) => {
    const off = bow * 4 * t * (1 - t);
    return { x: a.x + dx * t - (dy / l) * off, y: a.y + dy * t + (dx / l) * off };
  };
};

interface FormOpts {
  seed?: number;
  /** 0..1: a bright segment runs once along the rim. */
  sweep?: number;
  /** 0..1: how much the body is darkened toward `deep` (matte stone, deep void). */
  dim?: number;
  /** 0..1: a jagged glowing crack along the axis. */
  crack?: number;
}

/**
 * A flat cel form along `dir`, built facet by facet (`form` 0..1): dark body, shaded half, lit half, light facet, sliver facet,
 * ridge line, inner glint, thin bright rim. Opaque layer. Shoulders differ per `seed`, so no two forms match.
 */
const drawForm = (g: Graphics, c: Pt, dir: number, len0: number, wid0: number, p: Palette, form: number, a = 1, o: FormOpts = {}): void => {
  const seed = o.seed ?? 0;
  const dim = o.dim ?? 0;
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
  const body = tint(p.main, p.deep, 0.45 + 0.5 * dim);
  const shade = tint(p.main, p.deep, 0.45 + 0.4 * dim);
  const side = tint(p.main, p.deep, 0.2 + 0.5 * dim);
  const lit = tint(p.main, p.accent, 0.45);
  fillPoly(g, rim, p.deep, Math.min(1, 0.4 + form * 3) * a);
  fillPoly(g, [rim[0], rim[1], rim[2], rim[3]], shade, ramp(form, 0.2, 0.42) * a);
  fillPoly(g, [rim[0], rim[3], rim[4], rim[5]], side, ramp(form, 0.32, 0.55) * a);
  fillPoly(g, [rim[0], rim[1], T(0.0, 0.16)], dim > 0.4 ? body : p.accent, 0.9 * ramp(form, 0.5, 0.7) * a);
  fillPoly(g, [rim[0], rim[5], T(0.05, -0.18)], lit, 0.9 * ramp(form, 0.58, 0.78) * a);
  fillPoly(g, [T(-0.1, 0.1), T(-0.34, 0.22), T(-0.46, 0), T(-0.2, 0.02)], tint(p.accent, p.main, 0.4), 0.55 * ramp(form, 0.66, 0.85) * a);
  line(g, T(0.5, 0), T(-0.5, 0), 0.8, p.core, 0.7 * ramp(form, 0.72, 0.92) * a);
  fillPoly(g, [T(0.26, 0.2), T(0.22, 0.26), T(0.18, 0.2), T(0.22, 0.14)], p.core, ramp(form, 0.8, 1) * a);
  if (o.crack && o.crack > 0 && form > 0.5) {
    const zig: Pt[] = [];
    for (let i = 0; i <= 6; i++) zig.push(T(0.46 - (i / 6) * 0.92, (hash(seed, i, 9) - 0.5) * 0.3 * (i === 0 || i === 6 ? 0 : 1)));
    lineThrough(g, zig, 1.1, p.accent, 0.9 * o.crack * a);
    lineThrough(g, zig, 0.6, p.core, 0.9 * o.crack * a);
  }
  outline(g, rim, 0.9, p.accent, 0.85 * a);
  if (o.sweep !== undefined && o.sweep > 0 && o.sweep < 1 && form > 0.9) {
    const at = (f: number): Pt => {
      const x = (((f % 1) + 1) % 1) * rim.length;
      const i = Math.floor(x);
      const q = rim[i];
      const r = rim[(i + 1) % rim.length];
      return { x: lerp(q.x, r.x, x - i), y: lerp(q.y, r.y, x - i) };
    };
    const f0 = o.sweep * 1.2;
    for (let k = 0; k < 6; k++) line(g, at(f0 + k * 0.03), at(f0 + (k + 1) * 0.03), 1.5 - k * 0.15, p.core, (1 - k / 6) * a);
  }
};

/** Soft elongated light behind a form (a beam along its axis, not a circle). Additive layer. */
const halo = (g: Graphics, c: Pt, dir: number, len: number, wid: number, p: Palette, k: number): void => {
  softBeam(g, polar(c, dir + Math.PI, len * 0.7), polar(c, dir, len * 0.7), p, wid * 1.8, 0.5 * k);
  softBeam(g, polar(c, dir + UP, wid * 1.4), polar(c, dir - UP, wid * 1.4), p, wid * 0.7, 0.25 * k);
};

/** Twinkles at the tip and shoulder of a form, each on its own beat. Additive layer. */
const facetGlints = (g: Graphics, c: Pt, dir: number, len: number, wid: number, p: Palette, time: number, seed: number, k = 1): void => {
  const spots: [number, number][] = [[0.5, 0], [0.12, 0.4], [-0.3, -0.22]];
  spots.forEach(([u, v], i) => {
    const pulse = Math.max(0, Math.sin(time * 6 + seed * 3 + i * 2.1)) ** 8;
    const at = { x: c.x + Math.cos(dir) * u * len - Math.sin(dir) * v * wid, y: c.y + Math.sin(dir) * u * len + Math.cos(dir) * v * wid };
    glint4(g, at, (6 + len * 0.22) * pulse * k, dir + 0.2, p.core, 0.95 * pulse);
  });
};

/**
 * A flame tongue from `base` along `dir`, S-curved and licking (`time` in seconds): outer haze (body layer `gb`), then main, accent
 * and near-white core tongues (light layer `gl`) and one thin bright rim. `grow` 0..1.
 */
const flameLick = (gb: Graphics, gl: Graphics, base: Pt, dir: number, len: number, wid: number, p: Palette, grow: number, a: number, seed: number, time: number): void => {
  if (grow <= 0.02 || a <= 0.01) return;
  const L = len * grow;
  const cs = Math.cos(dir);
  const sn = Math.sin(dir);
  const spine = (u: number): Pt => {
    const sway = Math.sin(time * 9 + u * 5 + seed * 2) * wid * 0.32 * u + Math.sin(time * 5 + seed) * wid * 0.15 * u * u;
    return { x: base.x + cs * L * u - sn * sway, y: base.y + sn * L * u + cs * sway };
  };
  const half = (u: number, k: number): number => wid * 0.5 * k * Math.sin(Math.min(1, u * 3.2) * UP) * (1 - u) ** 0.85;
  const tongue = (k: number, lk: number): Pt[] => {
    const left: Pt[] = [];
    const right: Pt[] = [];
    for (let i = 0; i <= 8; i++) {
      const u = (i / 8) * lk;
      const s = spine(u);
      const w = half(u / lk, k);
      left.push({ x: s.x - sn * w, y: s.y + cs * w });
      right.push({ x: s.x + sn * w, y: s.y - cs * w });
    }
    return [...left, ...right.reverse()];
  };
  fillPoly(gb, tongue(1.15, 1), p.deep, 0.75 * a);
  fillPoly(gl, tongue(1, 0.95), p.main, 0.75 * a);
  fillPoly(gl, tongue(0.62, 0.8), p.accent, 0.85 * a);
  fillPoly(gl, tongue(0.28, 0.58), p.core, 0.95 * a);
  outline(gl, tongue(1, 0.95), 0.8, p.accent, 0.6 * a);
};

/** A teardrop (drip) with its point toward `rot`: dark body, lit half, a glint and a thin rim. */
const dropShape = (g: Graphics, c: Pt, s: number, rot: number, p: Palette, a: number): void => {
  if (a <= 0.01 || s < 0.4) return;
  const pts: Pt[] = [polar(c, rot, s * 2)];
  for (let i = 0; i <= 10; i++) pts.push(polar(c, rot + 2 + (i / 10) * (TAU - 4), s));
  fillPoly(g, pts, p.deep, a);
  fillPoly(g, [pts[0], ...pts.slice(1, 7), c], p.main, 0.95 * a);
  fillPoly(g, [pts[0], pts[1], pts[2], pts[3], polar(c, rot + 0.6, s * 0.35)], p.accent, 0.6 * a);
  diamond(g, polar(c, rot + 2.5, s * 0.45), Math.max(0.6, s * 0.16), p.core, a);
  outline(g, pts, 0.8, p.accent, 0.7 * a);
};

/**
 * A branching jagged line (vein, crack, rift, root) from `b` along `d`; `pr` 0..1 is the growth, `sq` flattens it onto the
 * ground. Thin lines, hot nodes at the tips. `c1` is the outer line colour, `c2` the inner one.
 */
const vein = (g: Graphics, b: Pt, d: number, len: number, pr: number, seed: number, a: number, depth: number, sq: number, c1: number, c2: number, jag = 0.2): void => {
  if (pr <= 0 || a <= 0.01) return;
  const at = (q: Pt): Pt => ({ x: q.x, y: b.y + (q.y - b.y) * sq });
  const walk = (o: Pt, dd: number, l: number, g0: number, dp: number, id: number): void => {
    let prev = o;
    const steps = 3;
    for (let s = 1; s <= steps; s++) {
      const f = s / steps;
      if (f > g0 + 0.01) break;
      const j = (hash(seed, id, s) - 0.5) * l * jag;
      const q = polar(o, dd, l * Math.min(f, g0));
      const e = { x: q.x - Math.sin(dd) * j, y: q.y + Math.cos(dd) * j };
      line(g, at(prev), at(e), dp === depth ? 1.2 : 0.8, c1, a * (0.55 + 0.35 * (dp / (depth + 1))));
      line(g, at(prev), at(e), 0.5, c2, a * 0.9);
      prev = e;
    }
    if (g0 > 0.95) diamond(g, at(prev), 1.4 + dp * 0.5, c2, a);
    if (dp <= 0) return;
    for (const f of [0.4, 0.72]) {
      const sub = ramp(g0, f, 1);
      if (sub <= 0) continue;
      const bp = polar(o, dd, l * f);
      for (const side of [-1, 1]) {
        const ang = dd + side * (0.6 + 0.5 * hash(seed, id, f, side));
        walk(bp, ang, l * (0.36 + 0.16 * hash(seed, id + 1, f)), sub, dp - 1, id * 3 + (side > 0 ? 1 : 2));
      }
    }
  };
  walk(b, d, len, pr, depth, 1);
};

/** Star twinkles (4-point glints) that pop and fade at random moments within `secs`. */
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

/** Tiny beads of dust that flicker as they catch the light, hang, and drift (`lift` > 0 rises like embers, else they fall). Background. */
const dustField = (layer: Layer, at: Pt, p: Palette, n: number, spread: number, secs = 1.3, lift = 0): void => {
  const c = canvas(layer);
  const cols = p.dust ?? [p.accent, p.core];
  const bits = Array.from({ length: n }, () => ({
    x: at.x + (Math.random() - 0.5) * spread * 2,
    y: at.y + (Math.random() - 0.5) * spread,
    vx: (Math.random() - 0.5) * 40,
    vy: lift > 0 ? lift * (0.5 + Math.random()) : -(10 + Math.random() * 40),
    ph: Math.random() * TAU,
    r: 1.2 + Math.random() * 2.2,
    life: 0.6 + Math.random() * 0.4,
    col: cols[Math.floor(Math.random() * cols.length)],
  }));
  void over(layer, secs, (t) => {
    c.g.clear();
    const time = t * secs;
    for (const b of bits) {
      const u = time / (secs * b.life);
      if (u >= 1) continue;
      const flick = 0.25 + 0.75 * Math.sin(b.ph + time * 11) ** 2;
      const pt = { x: b.x + b.vx * time * (1 - 0.3 * time), y: b.y + b.vy * time };
      diamond(c.g, pt, b.r, b.col, flick * (1 - u * u) * 0.95);
      if (flick > 0.93) glint4(c.g, pt, b.r * 3.4, 0.2, p.core, 0.9 * (1 - u));
    }
  }).then(() => c.done());
};


// ---- Pyrra's own pieces ----

/** A hop that goes to another enemy than the first one is a splash (Drum Cannon). */
const isSplash = (hops: Hop[], i: number): boolean => i > 0 && dist(hops[i].to, hops[0].to) > 20;

/** A muzzle flash: a long 4-point star, a second star turned 45 degrees, and a thin forward petal along `dir`. Additive layer. */
const muzzleStar = (g: Graphics, at: Pt, dir: number, size: number, p: Palette, a: number, rot = 0): void => {
  if (size < 1 || a <= 0.01) return;
  const mid = polar(at, dir, size * 0.5);
  const petal = [at, polar(mid, dir + UP, size * 0.16), polar(at, dir, size * 1.7), polar(mid, dir - UP, size * 0.16)];
  fillPoly(g, petal, p.main, 0.65 * a);
  outline(g, petal, 0.8, p.accent, 0.8 * a);
  glint4(g, at, size, dir + rot, p.core, a);
  glint4(g, at, size * 0.62, dir + rot + 0.785, p.accent, 0.8 * a);
};

/** A tracer: a thin line (faint companions around it) from the tail to a faceted diamond head, a flickering glint at the head. */
const tracer = (g: Graphics, tail: Pt, head: Pt, p: Palette, w: number, a: number, time: number): void => {
  const d = angleOf(tail, head);
  line(g, tail, head, w * 2.2, p.main, 0.22 * a);
  line(g, tail, head, w * 1.3, p.accent, 0.6 * a);
  line(g, tail, head, Math.max(0.7, w * 0.7), p.core, a);
  const h = [polar(head, d, w * 4.2), polar(head, d + UP, w * 1.5), polar(head, d + Math.PI, w * 2.4), polar(head, d - UP, w * 1.5)];
  fillPoly(g, h, p.main, a);
  fillPoly(g, [h[0], h[1], polar(head, d + Math.PI, w * 0.2)], p.core, a);
  outline(g, h, 0.8, p.accent, a);
  glint4(g, head, w * 6 * Math.max(0, Math.sin(time * 40)) ** 2, d + 0.3, p.core, 0.9 * a);
};

/** A contact: a star glint with thin spokes, ricochet streaks thrown back, star twinkles, flickering spark dust. */
const starHit = (layer: Layer, at: Pt, from: Pt, p: Palette, k: number): void => {
  const c = canvas(layer);
  const back = angleOf(from, at) + Math.PI;
  flash(layer, at, [p.core], 24 * k, 90 * k, 0.1, 1);
  void over(layer, 0.3, (t) => {
    c.g.clear();
    const a = 1 - ramp(t, 0.3, 1);
    const s = 46 * k * ease.out(Math.min(1, t * 2.5));
    glint4(c.g, at, s, 0.1, p.core, a);
    glint4(c.g, at, s * 0.7, 0.1 + 0.785, p.accent, 0.8 * a);
    for (let i = 0; i < 8; i++) {
      const ang = (i * TAU) / 8 + 0.2;
      line(c.g, polar(at, ang, s * 0.35), polar(at, ang, s * (0.6 + 0.3 * hash(i, 5))), 0.9, p.accent, a * 0.8);
    }
  }).then(() => c.done());
  for (let i = 0; i < Math.round(6 * k); i++) {
    const ang = back + (Math.random() - 0.5) * 2;
    emit(layer, at, { color: [p.core, p.accent, p.main], kind: "blade", life: [0.18, 0.35], size: [24, 3], alpha: 1, speed: [220, 480], angle: [ang, ang], drag: 2, align: true, stretch: 1.3 });
  }
  glints(layer, at, p, Math.round(3 * k), 26 * k, 0.3, 26 * k);
  dustField(layer, at, p, Math.round(10 * k), 24 * k, 1.0);
};

/**
 * A drum shell along `dir`, built facet by facet (`form`): dark body, shaded upper half, lit lower half, nose cap, a band, rivets, a
 * sticker star glint, a ridge line and a thin bright rim. Opaque layer.
 */
const drawShell = (g: Graphics, c: Pt, dir: number, len0: number, wid0: number, p: Palette, form: number, a: number, seed: number, sweep?: number): void => {
  const sc = 0.3 + 0.7 * ease.out(clamp(form, 0, 1));
  const len = len0 * sc;
  const wid = wid0 * sc;
  const cs = Math.cos(dir);
  const sn = Math.sin(dir);
  const T = (u: number, v: number): Pt => ({ x: c.x + cs * u * len - sn * v * wid, y: c.y + sn * u * len + cs * v * wid });
  const rim = [T(0.5, 0), T(0.34, 0.3), T(0.08, 0.5), T(-0.5, 0.5), T(-0.5, -0.5), T(0.08, -0.5), T(0.34, -0.3)];
  fillPoly(g, rim, p.deep, Math.min(1, 0.4 + form * 3) * a);
  fillPoly(g, [rim[0], rim[1], rim[2], rim[3], T(-0.5, 0)], tint(p.main, p.deep, 0.45), ramp(form, 0.2, 0.42) * a);
  fillPoly(g, [rim[0], rim[6], rim[5], rim[4], T(-0.5, 0)], p.main, ramp(form, 0.32, 0.55) * a);
  fillPoly(g, [rim[0], rim[1], T(0.15, 0.12)], p.accent, 0.9 * ramp(form, 0.5, 0.7) * a);
  fillPoly(g, [rim[0], rim[1], rim[6]], tint(p.main, p.core, 0.35), 0.9 * ramp(form, 0.55, 0.75) * a);
  line(g, T(-0.12, 0.5), T(-0.12, -0.5), 1, p.accent, 0.85 * ramp(form, 0.6, 0.8) * a);
  line(g, T(0.5, 0), T(-0.5, 0), 0.8, p.core, 0.6 * ramp(form, 0.72, 0.92) * a);
  diamond(g, T(-0.4, 0.38), 1.2, p.core, ramp(form, 0.75, 1) * a);
  diamond(g, T(-0.4, -0.38), 1.2, p.core, ramp(form, 0.75, 1) * a);
  glint4(g, T(-0.28, 0.1), len * 0.14, dir + 0.3 * hash(seed, 1), p.core, 0.9 * ramp(form, 0.8, 1) * a);
  outline(g, rim, 0.9, p.accent, 0.85 * a);
  if (sweep !== undefined && sweep > 0 && sweep < 1 && form > 0.9) {
    const at = (f: number): Pt => {
      const x = (((f % 1) + 1) % 1) * rim.length;
      const i = Math.floor(x);
      const q = rim[i];
      const r = rim[(i + 1) % rim.length];
      return { x: lerp(q.x, r.x, x - i), y: lerp(q.y, r.y, x - i) };
    };
    const f0 = sweep * 1.2;
    for (let k = 0; k < 6; k++) line(g, at(f0 + k * 0.03), at(f0 + (k + 1) * 0.03), 1.5 - k * 0.15, p.core, (1 - k / 6) * a);
  }
};

/** A shell is built at `at` (`formSecs`), then held quivering with ignition licks and fuse glints (`holdSecs`). Resolves when ready to fire. */
const loadShell = async (layer: Layer, at: Pt, dir: number, p: Palette, formSecs: number, holdSecs: number, len: number, wid: number, seed: number): Promise<void> => {
  const body = canvas(layer, false);
  const light = canvas(layer);
  void over(layer, formSecs + holdSecs, (t) => {
    const a = Math.random() * TAU;
    emit(layer, polar(at, a, len * (1.6 - t), 0.8), { color: [p.accent, p.core, p.main], kind: "blade", life: [0.2, 0.26], size: [8, 2], alpha: 1, speed: [len * 5, len * 5.5], angle: [a + Math.PI, a + Math.PI], rotation: a });
  });
  const draw = (form: number, shake: number, time: number, sweep?: number): void => {
    body.g.clear();
    light.g.clear();
    const q = shift(at, Math.sin(time * 80) * shake, Math.cos(time * 71) * shake);
    halo(light.g, q, dir, len * (0.5 + 0.5 * form), wid, p, 0.4 + 0.7 * form);
    drawShell(body.g, q, dir, len, wid, p, form, 1, seed, sweep);
    if (form > 0.8) flameLick(body.g, light.g, polar(q, dir, -len * 0.5), dir + Math.PI, len * 0.7, wid * 0.8, p, 0.6 + 0.4 * Math.sin(time * 30) ** 2, 0.8, seed, time);
    facetGlints(light.g, q, dir, len * form, wid, p, time * 2, seed, 0.9);
  };
  await over(layer, formSecs, (t) => draw(t, 0, t * formSecs));
  await over(layer, holdSecs, (t) => draw(1, 2.5 * t, formSecs + t * holdSecs, t));
  body.done();
  light.done();
};

/** A shell lobbed a -> b with a fire tail, a thin trail and ember dust; resolves on contact. */
const shellFlight = async (layer: Layer, a: Pt, b: Pt, p: Palette, secs: number, len: number, wid: number, bow: number, seed: number): Promise<void> => {
  const body = canvas(layer, false);
  const light = canvas(layer);
  const path = arcPath(a, b, bow);
  const pts: Pt[] = [];
  await fly(layer, path, secs, (pt, t, dir) => {
    body.g.clear();
    light.g.clear();
    pts.push(pt);
    if (pts.length > 18) pts.shift();
    lineThrough(light.g, pts, 1.6, p.accent, 0.5);
    lineThrough(light.g, pts, 0.7, p.core, 0.9);
    halo(light.g, pt, dir, len, wid, p, 1);
    flameLick(body.g, light.g, polar(pt, dir, -len * 0.45), dir + Math.PI, len * 2.2, wid * 0.9, p, 1, 1, seed, t * 9);
    drawShell(body.g, pt, dir, len, wid, p, 1, 1, seed, t);
    if (Math.random() < 0.7) emit(layer, polar(pt, dir + Math.PI, len * 0.8), { color: [p.accent, p.core], kind: "blade", life: [0.3, 0.5], size: [8, 2], alpha: 0.9, speed: [10, 60], drag: 2, gravity: -20, rotation: Math.random() * 3 });
  }, (t) => t * t * 0.7 + t * 0.3);
  body.done();
  light.done();
};

/** Splash blasts: after the main blast at hops[0].to, a small shell jumps to each other enemy; one beat each, in engine order. */
const splash = async (ctx: VfxCtx, hops: Hop[], first: number, p: Palette, k: number): Promise<void> => {
  const src = hops[0].to;
  await Promise.all(
    hops.slice(first).map(async (h, n) => {
      const i = first + n;
      await wait(ctx.layer, n * 0.05);
      await shellFlight(ctx.layer, src, h.to, p, 0.22, 10 * k, 5 * k, 22, 40 + i);
      starHit(ctx.layer, h.to, src, p, 0.6 * k);
      ctx.onBeat?.(i);
    }),
  );
};

/** A tracer fired a -> b with its muzzle star; resolves on contact. */
const fireTracer = async (layer: Layer, a: Pt, b: Pt, p: Palette, secs: number, w: number, seed: number): Promise<void> => {
  const c = canvas(layer);
  const dir = angleOf(a, b);
  const len = Math.max(1, dist(a, b));
  glints(layer, a, p, 2, 8, 0.05, 22);
  await over(layer, secs, (t) => {
    c.g.clear();
    const u = ease.out(t) * 0.85 + t * 0.15;
    const head = mix(a, b, u);
    const tail = mix(a, b, Math.max(0, u - 90 / len));
    tracer(c.g, tail, head, p, w, 1, t + seed);
    muzzleStar(c.g, a, dir, 18 * (1 - t), p, 1 - t);
  });
  c.done();
};

/** Six muzzle stars spinning up in a cluster at `at` (the six barrels of the icon), growing, with thin spin streaks. Resolves after form + hold. */
const spinUp = async (layer: Layer, at: Pt, dir: number, p: Palette, formSecs: number, holdSecs: number, size: number): Promise<void> => {
  const c = canvas(layer);
  void over(layer, formSecs + holdSecs, (t) => {
    if (Math.random() < 0.5) {
      const a = Math.random() * TAU;
      emit(layer, polar(at, a, size * 2.4, 0.8), { color: [p.accent, p.core], kind: "blade", life: [0.16, 0.22], size: [8, 2], alpha: 1, speed: [size * 12, size * 14], angle: [a + Math.PI, a + Math.PI], rotation: a });
    }
  });
  const draw = (k: number, time: number, shake: number): void => {
    c.g.clear();
    const q = shift(at, Math.sin(time * 90) * shake, Math.cos(time * 77) * shake);
    for (let i = 0; i < 6; i++) {
      const a = (i * TAU) / 6 + time * (4 + 14 * k);
      const pos = polar(q, a, size * 0.55 * k, 0.8);
      const f = Math.max(0, Math.sin(time * 18 + i * 1.7)) ** 3;
      muzzleStar(c.g, pos, dir, size * (0.25 + 0.5 * k) * (0.5 + 0.5 * f), p, 0.5 + 0.5 * f, i * 0.4);
      if (k > 0.3) line(c.g, polar(q, a - 0.5, size * 0.55 * k, 0.8), pos, 0.8, p.accent, 0.5 * k);
    }
    glint4(c.g, q, size * 0.9 * k, dir + time * 2, p.core, 0.7 * k);
  };
  await over(layer, formSecs, (t) => draw(ease.out(t) * 0.7, t * formSecs, 0));
  await over(layer, holdSecs, (t) => draw(0.7 + 0.3 * t, formSecs + t * holdSecs, 2.2 * t));
  c.done();
};

/** A bubblegum film: a wobbling lopsided blob with a thin rim, two highlight strokes and a glint; `r` radius. Additive layer. */
const bubble = (g: Graphics, c: Pt, r: number, time: number, p: Palette, a: number): void => {
  const pts: Pt[] = [];
  for (let i = 0; i < 14; i++) {
    const ang = (i * TAU) / 14;
    pts.push(polar(c, ang, r * (1 + 0.1 * Math.sin(ang * 3 + time * 9) + 0.06 * Math.sin(ang * 5 - time * 13))));
  }
  fillPoly(g, pts, p.main, 0.22 * a);
  outline(g, pts, 1, p.accent, 0.9 * a);
  lineThrough(g, [polar(c, 2.2, r * 0.7), polar(c, 2.6, r * 0.72), polar(c, 3.0, r * 0.66)], 1, p.core, 0.8 * a);
  lineThrough(g, [polar(c, 1.7, r * 0.55), polar(c, 1.9, r * 0.58)], 1, p.core, 0.6 * a);
  glint4(g, polar(c, 2.2, r * 0.45), r * 0.3 * Math.max(0, Math.sin(time * 10)) ** 2, 0.3, p.core, 0.95 * a);
};

// ---- basic ----

const basic = async (ctx: VfxCtx): Promise<void> => {
  const hops = hopsOf(ctx);
  const p = ctx.palette;
  const cannon = ctx.meta?.form === "cannon";
  let i = 0;
  for (; i < hops.length && !isSplash(hops, i); i++) {
    const h = hops[i];
    const dir = angleOf(h.from, h.to);
    const muz = polar(h.from, dir, 44);
    if (cannon) {
      if (i === 0) await loadShell(ctx.layer, muz, dir, p, 0.42, 0.16, 28, 13, 3);
      await shellFlight(ctx.layer, muz, h.to, p, 0.22, 22, 10, 18, 3 + i);
      starHit(ctx.layer, h.to, h.from, p, 0.85);
    } else {
      if (i === 0) await spinUp(ctx.layer, muz, dir, p, 0.4, 0.2, 30);
      const to = shift(h.to, (hash(i, 3) - 0.5) * 20, (hash(i, 4) - 0.5) * 20);
      await fireTracer(ctx.layer, muz, to, p, 0.11, 1.2, i);
      starHit(ctx.layer, to, h.from, p, 0.55);
    }
    ctx.onBeat?.(i);
  }
  if (i < hops.length) await splash(ctx, hops, i, p, 0.8);
  await wait(ctx.layer, 0.2);
};

// ---- P: Frenzy ----

const frenzy = async (ctx: VfxCtx): Promise<void> => {
  const pc = paletteOf("pyrra", "cannon");
  const pr = paletteOf("pyrra", "rattler");
  const at = ctx.from;
  const mouth = shift(at, 30, 54);
  const c = canvas(ctx.layer);
  // orange and teal tracer dust spiralling in while the film swells
  void over(ctx.layer, 0.45, (t) => {
    for (let j = 0; j < 2; j++) {
      const pp = j === 0 ? pc : pr;
      const a = t * 11 + j * Math.PI;
      const r = 90 * (1 - t * 0.55);
      emit(ctx.layer, polar(at, a, r, 0.6), { color: [pp.accent, pp.core, pp.main], kind: "blade", life: [0.2, 0.3], size: [10, 2], alpha: 1, speed: [r * 2, r * 2.4], angle: [a + Math.PI + 0.9, a + Math.PI + 0.9], rotation: a + 1 });
    }
  });
  await over(ctx.layer, 0.45, (t) => {
    c.g.clear();
    const q = shift(mouth, Math.sin(t * 40) * 1.5 * t, 0);
    bubble(c.g, q, 8 + 34 * ease.out(t), t * 0.45, t < 0.5 ? pr : pc, 0.6 + 0.4 * t);
    if (t > 0.3) bubble(c.g, shift(q, 6, -4), 4 + 22 * ease.out(t), t * 0.45 + 1, pc, 0.5);
  });
  c.done();
  // pop: the film tears into thin strands, glints of both colours
  flash(ctx.layer, mouth, [pr.core], 30, 110, 0.14, 0.9);
  for (let i = 0; i < 9; i++) {
    const a = (i * TAU) / 9 + hash(i, 2);
    emit(ctx.layer, polar(mouth, a, 24), { color: [i % 2 ? pc.accent : pr.accent, pc.core], kind: "blade", life: [0.25, 0.4], size: [26, 2], alpha: 1, speed: [120, 260], angle: [a, a], drag: 2.5, align: true, stretch: 1.2 });
  }
  glints(ctx.layer, mouth, pr, 4, 40, 0.2, 34);
  glints(ctx.layer, at, pc, 4, 60, 0.3, 30);
  dustField(ctx.layer, at, pc, 12, 50, 1.0, 50);
  dustField(ctx.layer, at, pr, 12, 50, 1.0, 50);
  await wait(ctx.layer, 0.3);
};

// ---- Q: Rattle Burst / Drum Shell ----

const qSkill = async (ctx: VfxCtx): Promise<void> => {
  const hops = hopsOf(ctx);
  const p = ctx.palette;
  const from = ctx.from;
  const dir0 = angleOf(from, hops[0].to);
  const muz = polar(from, dir0, 46);
  if (ctx.meta?.form === "cannon") {
    const main = hops[0];
    await loadShell(ctx.layer, polar(from, dir0, 50), dir0, p, 0.85, 0.35, 44, 20, 8);
    glints(ctx.layer, muz, p, 3, 14, 0.08, 40);
    await shellFlight(ctx.layer, polar(from, dir0, 50), main.to, p, 0.32, 32, 15, 40, 8);
    starHit(ctx.layer, main.to, from, p, 1.3);
    ctx.onBeat?.(0);
    if (hops.length > 1) await splash(ctx, hops, 1, p, 1);
    await wait(ctx.layer, 0.3);
    return;
  }
  await spinUp(ctx.layer, muz, dir0, p, 0.85, 0.3, 46);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    const dir = angleOf(h.from, h.to);
    const src = polar(h.from, dir, 44);
    const to = shift(h.to, (hash(i, 7) - 0.5) * 30, (hash(i, 8) - 0.5) * 30);
    await fireTracer(ctx.layer, src, to, p, 0.13, 1.6, i);
    starHit(ctx.layer, to, h.from, p, 0.7);
    ctx.onBeat?.(i);
  }
  await wait(ctx.layer, 0.3);
};

// ---- E: Double Barrel ----

const doubleBarrel = async (ctx: VfxCtx): Promise<void> => {
  const p = paletteOf("pyrra", "rattler");
  const hops = hopsOf(ctx);
  const at = ctx.from;
  const body = canvas(ctx.layer, false);
  const light = canvas(ctx.layer);
  const N = 6;
  const BUILD = 0.95;
  const TENSION = 0.3;
  /** The shield: kite plates closing round her; `s` seconds since the start, `fade` 1..0. */
  const draw = (s: number, fade: number): void => {
    body.g.clear();
    light.g.clear();
    const close = ease.inOut(ramp(s, 0.1, BUILD));
    const lock = ramp(s, BUILD, BUILD + TENSION);
    for (let i = 0; i < N; i++) {
      const a = (i * TAU) / N + 0.5 + (1 - close) * 1.4;
      const r = lerp(150, 70, close);
      const c = polar(at, a, r, 0.85);
      const form = ramp(s, i * 0.07, i * 0.07 + 0.5);
      const dir = a + UP;
      halo(light.g, c, dir, 36, 16, p, (0.4 + 0.6 * lock) * form * fade);
      drawForm(body.g, c, dir, 70, 24, p, form, 0.95 * fade, { seed: 120 + i, sweep: lock > 0 ? (s * 1.5 + i * 0.12) % 1 : undefined });
      if (lock > 0) {
        const nx = polar(at, a + TAU / N, r, 0.85);
        line(light.g, c, nx, 0.8, p.core, 0.6 * lock * fade);
        diamond(light.g, mix(c, nx, 0.5), 1.6, p.core, lock * fade);
      }
      if (close > 0.5) facetGlints(light.g, c, dir, 70 * form, 24, p, s + i, i, fade);
    }
  };
  void over(ctx.layer, BUILD, (t) => {
    const a = Math.random() * TAU;
    emit(ctx.layer, polar(at, a, 120 * (1 - t * 0.4), 0.85), { color: [p.accent, p.core], kind: "blade", life: [0.2, 0.26], size: [9, 2], alpha: 1, speed: [400, 450], angle: [a + Math.PI, a + Math.PI], rotation: a });
  });
  await over(ctx.layer, BUILD + TENSION, (t) => draw(t * (BUILD + TENSION), 1));
  // the shot is caught: plates blaze, then ONE thin laser to the shooter
  flash(ctx.layer, at, [p.core], 40, 150, 0.16, 0.8);
  glints(ctx.layer, at, p, 6, 50, 0.15, 32);
  let s = BUILD + TENSION;
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    const a = polar(h.from, angleOf(h.from, h.to), 40);
    const lc = canvas(ctx.layer);
    await over(ctx.layer, 0.14, (t) => {
      lc.g.clear();
      draw(s + t * 0.14, 1);
      const head = mix(a, h.to, ease.out(t));
      line(lc.g, a, head, 5, p.main, 0.2);
      line(lc.g, a, head, 2.4, p.accent, 0.6);
      line(lc.g, a, head, 1.1, p.core, 1);
      glint4(lc.g, a, 26 * (1 - t), angleOf(a, h.to), p.core, 1);
      glint4(lc.g, head, 20, angleOf(a, h.to) + 0.4, p.core, 1);
    });
    s += 0.14;
    starHit(ctx.layer, h.to, h.from, p, 1.1);
    ctx.onBeat?.(i);
    // the laser thins and fades behind the promise
    void over(ctx.layer, 0.25, (t) => {
      lc.g.clear();
      line(lc.g, a, h.to, 1.1, p.core, 1 - t);
      line(lc.g, a, h.to, 2.4 * (1 - t), p.accent, 0.5 * (1 - t));
    }).then(() => lc.done());
  }
  void (async (): Promise<void> => {
    await over(ctx.layer, 0.3, (t) => draw(s, 1 - t * 0.3));
    await over(ctx.layer, 0.4, (t) => draw(s + t * 0.4, 0.7 * (1 - t)));
    body.done();
    light.done();
  })();
  await wait(ctx.layer, 0.3);
};

// ---- R: Grand Finale ----

const grandFinale = async (ctx: VfxCtx): Promise<void> => {
  const hops = hopsOf(ctx);
  const p = ctx.palette;
  const k = ctx.power;
  const main = hops[0];
  const dir = angleOf(ctx.from, main.to);
  const rocket = shift(polar(ctx.from, dir, 40), 0, 40);
  const FORM = 1.4;
  const HOLD = 0.55;
  const body = canvas(ctx.layer, false);
  const light = canvas(ctx.layer);
  const sheet = canvas(ctx.layer);
  // gathering light and stickers: tracers converge, star stickers blink round the rocket
  void over(ctx.layer, FORM + HOLD, (t) => {
    const a = Math.random() * TAU;
    const r = 160 * (1.1 - t * 0.5);
    emit(ctx.layer, polar(rocket, a, r, 0.8), { color: [p.accent, p.core, p.main], kind: "blade", life: [0.2, 0.28], size: [14, 2], alpha: 1, speed: [r * 3.6, r * 4.2], angle: [a + Math.PI, a + Math.PI], rotation: a });
  });
  glints(ctx.layer, rocket, p, 12, 80, FORM + HOLD, 34);
  const aim = hops.length === 1;
  await over(ctx.layer, FORM + HOLD, (t) => {
    const s = t * (FORM + HOLD);
    body.g.clear();
    light.g.clear();
    sheet.g.clear();
    const form = ramp(s, 0, FORM);
    const shake = ramp(s, FORM, FORM + HOLD) * 3;
    const q = shift(rocket, Math.sin(s * 80) * shake, Math.cos(s * 70) * shake);
    halo(light.g, q, dir, 70 * (0.4 + 0.6 * form), 26, p, 0.4 + 0.8 * form);
    drawShell(body.g, q, dir, 130, 56, p, form, 1, 21, s > FORM ? ((s - FORM) * 1.6) % 1 : undefined);
    if (form > 0.8) flameLick(body.g, light.g, polar(q, dir, -65), dir + Math.PI, 70 + 40 * ramp(s, FORM, FORM + HOLD), 40, p, 0.7 + 0.3 * Math.sin(s * 30) ** 2, 0.85, 21, s);
    facetGlints(light.g, q, dir, 130 * form, 56, p, s * 2, 21, 1.2);
    // the fuse ticks faster: sticker glints blink round the body
    const tick = ramp(s, FORM, FORM + HOLD);
    for (let i = 0; i < 3; i++) glint4(sheet.g, polar(q, dir + (i - 1) * 1.1, 30 + 8 * i), 18 * Math.max(0, Math.sin(s * (8 + 24 * tick) + i * 2)) ** 4, 0.2, p.core, 0.95);
    if (aim) {
      // Rattler finisher: aim brackets close on the single target
      const f = ramp(s, FORM * 0.5, FORM + HOLD);
      const m = lerp(90, 36, ease.inOut(f));
      for (let i = 0; i < 4; i++) {
        const sx = i % 2 ? 1 : -1;
        const sy = i < 2 ? 1 : -1;
        const corner = shift(main.to, sx * m, sy * m * 1.2);
        lineThrough(sheet.g, [shift(corner, -sx * 18, 0), corner, shift(corner, 0, -sy * 18)], 1.1, p.accent, 0.9 * f);
        diamond(sheet.g, corner, 1.6, p.core, f);
      }
    }
  });
  body.done();
  light.done();
  // fire: a muzzle star blows out, the rocket arcs to the target with a long fire tail
  const fireFrom = polar(rocket, dir, 60);
  const bc = canvas(ctx.layer);
  void over(ctx.layer, 0.25, (t) => {
    bc.g.clear();
    muzzleStar(bc.g, fireFrom, dir, 80 * k * (1 - t * 0.5), p, 1 - t);
  }).then(() => bc.done());
  glints(ctx.layer, fireFrom, p, 6, 36, 0.15, 44);
  await shellFlight(ctx.layer, fireFrom, main.to, p, 0.5, 60, 26, 70, 21);
  sheet.done();
  // the biggest blast of her kit: star glints, thin spokes, a big shower of ricochet streaks, flickering dust
  starHit(ctx.layer, main.to, ctx.from, p, k);
  flash(ctx.layer, main.to, [p.core], 90, 280, 0.16, 1);
  flash(ctx.layer, main.to, [p.main], 150, 300, 0.4, 0.5);
  for (let i = 0; i < 14; i++) {
    const a = (i * TAU) / 14 + hash(i, 1) * 0.3;
    emit(ctx.layer, main.to, { color: [p.core, p.accent, p.main], kind: "blade", life: [0.3, 0.55], size: [34, 3], alpha: 1, speed: [200, 520], angle: [a, a], drag: 2, align: true, stretch: 1.4 });
  }
  glints(ctx.layer, main.to, p, 9, 70, 0.4, 56);
  dustField(ctx.layer, main.to, p, 26, 60, 1.4, 30);
  ctx.onBeat?.(0);
  if (hops.length > 1) await splash(ctx, hops, 1, p, 1.4);
  await wait(ctx.layer, 0.3);
};

// ---- extra keys ----

const gunSwap = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const at = ctx.from;
  const c = canvas(ctx.layer);
  void over(ctx.layer, 0.45, () => {
    const a = Math.random() * TAU;
    emit(ctx.layer, polar(at, a, 90, 0.8), { color: [p.main, p.accent, p.core], kind: "blade", life: [0.2, 0.25], size: [12, 2], alpha: 1, speed: [380, 440], angle: [a + Math.PI, a + Math.PI], rotation: a });
  });
  await over(ctx.layer, 0.45, (t) => {
    c.g.clear();
    glint4(c.g, at, 30 * t, 0.2, p.accent, 0.5 + 0.5 * t);
  });
  // the click: a bright star, two crossed tracer lines, glints
  flash(ctx.layer, at, [p.core], 30, 110, 0.12, 1);
  await over(ctx.layer, 0.3, (t) => {
    c.g.clear();
    const a = 1 - ramp(t, 0.4, 1);
    const s = 70 * ease.out(Math.min(1, t * 2.5));
    glint4(c.g, at, s, 0.2, p.core, a);
    glint4(c.g, at, s * 0.65, 0.2 + 0.785, p.accent, 0.8 * a);
    for (const ang of [0.6, TAU / 2 - 0.6]) {
      tracer(c.g, polar(at, ang + Math.PI, 70 * ease.out(t)), polar(at, ang, 70 * ease.out(t)), p, 1, a, t);
    }
  });
  c.done();
  glints(ctx.layer, at, p, 5, 50, 0.2, 30);
  dustField(ctx.layer, at, p, 12, 40, 1.0, 40);
  await wait(ctx.layer, 0.1);
};

const reflect = async (ctx: VfxCtx): Promise<void> => {
  const p = paletteOf("pyrra", "rattler");
  const back = ctx.to[0] ?? ctx.rows.foe[2];
  const dir = angleOf(ctx.from, back);
  const c = canvas(ctx.layer);
  const at = polar(ctx.from, dir, 40);
  await over(ctx.layer, 0.4, (t) => {
    c.g.clear();
    muzzleStar(c.g, at, dir, 12 + 30 * ease.out(t), p, 0.4 + 0.6 * t, t);
  });
  c.done();
  glints(ctx.layer, at, p, 4, 20, 0.1, 34);
  await reflectBack(ctx.layer, ctx.from, back, p, 1);
  starHit(ctx.layer, back, ctx.from, p, 1);
  ctx.onBeat?.(0);
  await wait(ctx.layer, 0.3);
};

const install = (): void => {
  registerSkillVfx(basicKey("pyrra"), basic);
  registerSkillVfx(skillKey("pyrra", "p"), frenzy);
  registerSkillVfx(skillKey("pyrra", "q"), qSkill);
  registerSkillVfx(skillKey("pyrra", "e"), doubleBarrel);
  registerSkillVfx(skillKey("pyrra", "r"), grandFinale);
  registerSkillVfx("pyrra_swap", gunSwap, "Chọn súng (Standby)");
  registerSkillVfx("pyrra_reflect", reflect, "Bắn trả (E)");
};

install();
