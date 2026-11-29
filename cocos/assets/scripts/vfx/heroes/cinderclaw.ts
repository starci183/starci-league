// VFX of Cinderclaw, the Scrap Hermit: "Cinematic Crystal" translated into lava rock (docs/VFX.md, "Phong cách chốt"; docs/heroes/cinderclaw.md).
// Material: cracked basalt plates (dark body, shaded half, lit half, ridge, inner glint, thin lava rim), flame tongues that lick and sway,
// lava drips that arc and fall, glowing embers that flicker as they rise. No circles and no expanding rings: ground contact is a net of
// glowing cracks, a splash of drips and plates, flame licks. Light runs along plate edges; 4-point glints and ember dust do the sparkle.
// Every skill has four phases: gather (the form builds), tension (quiver, edge light), release (flight / eruption), payoff and aftermath.
// Icons (art/crab/final): p = claw gripping a glowing card in an ember swirl, q = one tongue of flame from a bronze pipe,
// e = a basalt spiral shell with lava cracks and flaking plates, r = a basalt cone spewing a lava fountain and falling drops.
//
// Timings (seconds, speed 1; promise resolves 0.3 s after the last beat):
// basic_cinderclaw   ~1.0  an ember flame gathers at the pipe, quivers, a flame lick is lobbed, lava splash on contact (one beat per hop).
// cinderclaw_p       ~0.8  Scrap Shell: embers spiral in, a cracked basalt plate forms over the card and flares, ember dust. No hit.
// cinderclaw_q       ~1.8  Flame Pipe: flames gather and quiver at the pipe, then one long flame jet per enemy hop, lava splash, beat.
// cinderclaw_e       ~1.9  Magma Shell (shield): basalt plates rise one by one round the card, lava seams link them, they close and lock (beat per hop).
// cinderclaw_r       ~3.0  Eruption: lava cracks crawl across the ground to every enemy, the ground glows, then a lava fountain bursts under each
//                          enemy in hop order with plates and falling drips (beat per hop).
// cinderclaw_shell   ~1.3  Nhat Vo: a card is lifted from the graveyard side, basalt plates wrap it, lava seams flare, it drops into the hand.
import type { Graphics } from "cc";
import { clamp, cardShape, ease, emit, flash, fly, lerp, mix, over, polar, shift, TAU, tint, UP, wait } from "../helpers";
import { canvas, col, softBeam } from "../kit";
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import { seeded } from "../shape";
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


// ---- Cinderclaw's own pieces ----

/** Embers pulled in toward `at` (anticipation). */
const embersIn = (layer: Layer, at: Pt, p: Palette, r: number, n: number, secs: number): void => {
  void over(layer, secs, (t) => {
    for (let i = 0; i < n * 0.1; i++) {
      const a = Math.random() * TAU;
      const rr = r * (1.15 - t * 0.5);
      emit(layer, polar(at, a, rr, 0.8), { color: [p.accent, p.core, p.main], kind: "blade", life: [0.2, 0.26], size: [8, 2], alpha: 1, speed: [rr * 4, rr * 4.5], angle: [a + Math.PI, a + Math.PI], rotation: a });
    }
  });
};

/** Lava splash at a contact: a core flash, cracked basalt chips flung out, drips that arc and fall, flame licks and a net of glowing cracks. */
const lavaSplash = (layer: Layer, at: Pt, from: Pt, p: Palette, k: number, tall = 0): void => {
  const body = canvas(layer, false);
  const light = canvas(layer);
  const rnd = seeded(at.x * 3.1 + at.y + 5);
  const back = Math.atan2(from.y - at.y, from.x - at.x);
  const chips = Array.from({ length: Math.max(4, Math.round(6 * k)) }, (_, i) => ({
    dir: i % 5 < 3 ? back + (rnd() - 0.5) * 2.4 : rnd() * TAU,
    dist: (40 + rnd() * 70) * k,
    len: (14 + rnd() * 24) * k,
    wid: (8 + rnd() * 10) * k,
    seed: i + 1,
    spin: (rnd() - 0.5) * 2,
  }));
  const drips = Array.from({ length: Math.max(5, Math.round(8 * k)) }, () => ({ a: UP + (rnd() - 0.5) * 2.6, sp: (150 + rnd() * 230) * Math.min(1.4, k), s: (2 + rnd() * 2.4) * Math.min(1.4, k) }));
  const veins = Array.from({ length: 5 }, (_, i) => ({ d: (i / 5) * TAU + rnd(), len: (46 + rnd() * 40) * k }));
  const DUR = 0.95;
  flash(layer, at, [p.core], 30 * k, 110 * k, 0.12, 1);
  void over(layer, DUR, (t) => {
    body.g.clear();
    light.g.clear();
    const sec = t * DUR;
    const fade = 1 - ramp(t, 0.6, 1);
    for (const c of chips) {
      const pos = polar(at, c.dir, c.dist * ease.out(Math.min(1, t * 1.8)));
      const form = ramp(t, 0, 0.25);
      const pt = { x: pos.x, y: pos.y - t * t * 22 };
      halo(light.g, pt, c.dir + c.spin * t, c.len * 0.7, c.wid, p, form * fade * 0.6);
      drawForm(body.g, pt, c.dir + c.spin * t, c.len, c.wid, p, form, fade, { seed: c.seed, dim: 0.75, crack: 0.8 });
    }
    for (const d of drips) {
      const vx = Math.cos(d.a) * d.sp;
      const vy = Math.sin(d.a) * d.sp - 620 * sec;
      const pt = { x: at.x + Math.cos(d.a) * d.sp * sec, y: at.y + Math.sin(d.a) * d.sp * sec - 310 * sec * sec };
      const a = 1 - ramp(t, 0.5, 1);
      line(light.g, pt, { x: pt.x - vx * 0.05, y: pt.y - vy * 0.05 }, 1, p.accent, 0.7 * a);
      dropShape(body.g, pt, d.s, Math.atan2(-vy, -vx), p, a);
    }
    [-0.55, 0, 0.5].forEach((off, i) => {
      const grow = ease.out(ramp(t, 0, 0.25)) * (1 - 0.5 * ramp(t, 0.4, 0.8));
      flameLick(body.g, light.g, at, UP + off, (60 + tall * (i === 1 ? 1 : 0.6)) * k * (i === 1 ? 1.2 : 0.8), 24 * k, p, grow, 1 - ramp(t, 0.35, 0.8), i + at.x, sec);
    });
    for (const v of veins) vein(light.g, at, v.d, v.len, ease.out(ramp(t, 0, 0.5)), v.d * 5, fade, 2, 0.4, p.accent, p.core);
  }).then(() => {
    body.done();
    light.done();
  });
  glints(layer, at, p, Math.round(4 + 3 * k), 36 * k, 0.45, 30 * k);
  dustField(layer, at, p, Math.round(18 * k), 36 * k, 1.3, 70);
};

/**
 * Flames gather at `at` along `dir`: three licks grow with a halo while embers are pulled in (`formSecs`), then hold, quivering and
 * stretching, light flickering (`holdSecs`). Resolves when ready to fire.
 */
const gatherFlame = async (layer: Layer, at: Pt, dir: number, p: Palette, formSecs: number, holdSecs: number, size: number): Promise<void> => {
  const body = canvas(layer, false);
  const light = canvas(layer);
  embersIn(layer, at, p, size * 1.6, 28, formSecs + holdSecs);
  const draw = (grow: number, shake: number, time: number): void => {
    body.g.clear();
    light.g.clear();
    const q = shift(at, Math.sin(time * 70) * shake, Math.cos(time * 63) * shake);
    halo(light.g, q, dir, size * (0.5 + 0.5 * grow), size * 0.3, p, 0.4 + 0.7 * grow);
    [-0.5, 0, 0.5].forEach((off, i) => flameLick(body.g, light.g, q, dir + off, size * (i === 1 ? 1 : 0.7) * (0.3 + 0.7 * grow), size * 0.4, p, 1, 0.5 + 0.5 * grow, i * 3 + 1, time));
    facetGlints(light.g, polar(q, dir, size * 0.5), dir, size * 0.7, size * 0.3, p, time * 2, 4, 0.9);
  };
  await over(layer, formSecs, (t) => draw(ease.out(t), 0, t * formSecs));
  await over(layer, holdSecs, (t) => draw(1 + 0.25 * t, 2 * t, formSecs + t * holdSecs));
  body.done();
  light.done();
};

/** A flame tongue flying a -> b with a thin ember trail; resolves on contact. */
const lickBolt = async (layer: Layer, a: Pt, b: Pt, p: Palette, secs: number, size: number, bow: number): Promise<void> => {
  const body = canvas(layer, false);
  const light = canvas(layer);
  const path = arcPath(a, b, bow);
  const pts: Pt[] = [];
  await fly(layer, path, secs, (pt, t, dir) => {
    body.g.clear();
    light.g.clear();
    pts.push(pt);
    if (pts.length > 14) pts.shift();
    lineThrough(light.g, pts, 1.4, p.accent, 0.6);
    lineThrough(light.g, pts, 0.7, p.core, 0.9);
    halo(light.g, pt, dir, size, size * 0.4, p, 1);
    flameLick(body.g, light.g, polar(pt, dir, -size * 0.9), dir, size * 1.7, size * 0.7, p, 1, 1, 2, t * 8);
    if (Math.random() < 0.7) emit(layer, polar(pt, Math.random() * TAU, size * 0.3), { color: [p.accent, p.core], kind: "blade", life: [0.3, 0.5], size: [8, 2], alpha: 0.9, speed: [10, 60], drag: 2, gravity: -20, rotation: Math.random() * 3 });
  }, (t) => t * t * 0.7 + t * 0.3);
  body.done();
  light.done();
};

/** A long flame jet a -> b that grows to the target (q icon): a big tongue with two lesser ones, sparks along it. Resolves on contact. */
const jet = async (layer: Layer, a: Pt, b: Pt, p: Palette, secs: number, wid: number): Promise<void> => {
  const body = canvas(layer, false);
  const light = canvas(layer);
  const d = Math.atan2(b.y - a.y, b.x - a.x);
  const L = Math.hypot(b.x - a.x, b.y - a.y);
  await over(layer, secs, (t) => {
    body.g.clear();
    light.g.clear();
    const grow = ease.out(t);
    halo(light.g, mix(a, b, grow * 0.5), d, L * grow * 0.5, wid * 0.6, p, 0.9);
    flameLick(body.g, light.g, a, d, L, wid, p, grow, 1, 3, t * secs);
    flameLick(body.g, light.g, a, d + 0.16, L * 0.7, wid * 0.5, p, grow, 0.8, 7, t * secs + 1);
    flameLick(body.g, light.g, a, d - 0.16, L * 0.62, wid * 0.45, p, grow, 0.8, 11, t * secs + 2);
    const head = mix(a, b, grow);
    glint4(light.g, head, 14 * Math.max(0, Math.sin(t * 20)) ** 2 + 4, 0.3, p.core, 0.95);
    if (Math.random() < 0.8) emit(layer, mix(a, head, Math.random()), { color: [p.accent, p.core, p.main], kind: "blade", life: [0.3, 0.55], size: [9, 2], alpha: 0.9, speed: [20, 90], angle: [UP - 0.9, UP + 0.9], gravity: 60, rotation: Math.random() * 3 });
  });
  body.done();
  light.done();
};

/** A jagged glowing crack crawling along the ground a -> b (`pr` 0..1), with a few side branches. */
const groundCrack = (g: Graphics, a: Pt, b: Pt, pr: number, seed: number, al: number, p: Palette): void => {
  if (pr <= 0) return;
  const d = Math.atan2(b.y - a.y, b.x - a.x);
  const L = Math.hypot(b.x - a.x, b.y - a.y);
  const pts: Pt[] = [a];
  const N = 14;
  for (let i = 1; i <= N; i++) {
    if (i / N > pr) break;
    const q = mix(a, b, i / N);
    const j = (hash(seed, i) - 0.5) * 22;
    pts.push({ x: q.x - Math.sin(d) * j, y: q.y + Math.cos(d) * j * 0.5 });
  }
  lineThrough(g, pts, 1.3, p.accent, 0.85 * al);
  lineThrough(g, pts, 0.6, p.core, al);
  for (const f of [0.3, 0.55, 0.8]) vein(g, mix(a, b, f), d + (hash(seed, f) < 0.5 ? 0.9 : -0.9), L * 0.2, ease.out(ramp(pr, f, f + 0.2)), seed + f * 9, al, 1, 0.5, p.accent, p.core);
};

// ---- basic: an ember flame gathers at the pipe, a breath, a flame lick is lobbed ----

const basic = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    const dir = Math.atan2(h.to.y - h.from.y, h.to.x - h.from.x);
    const pipe = polar(h.from, dir, 44);
    if (i === 0) await gatherFlame(ctx.layer, pipe, dir, p, 0.42, 0.18, 34);
    else await gatherFlame(ctx.layer, pipe, dir, p, 0.14, 0.04, 30);
    await lickBolt(ctx.layer, pipe, h.to, p, 0.22, 14, 12);
    lavaSplash(ctx.layer, h.to, h.from, p, 0.6);
    ctx.onBeat?.(i);
    await wait(ctx.layer, 0.2);
  }
};

// ---- P: embers spiral in, a cracked plate forms over the card and flares, ember dust rises ----

const passive = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const at = ctx.from;
  const card = shift(at, 0, 16);
  const body = canvas(ctx.layer, false);
  const light = canvas(ctx.layer);
  void over(ctx.layer, 0.5, (t) => {
    for (let j = 0; j < 2; j++) {
      const a = t * 9 + j * Math.PI;
      const r = 90 * (1 - t * 0.6);
      emit(ctx.layer, polar(at, a, r, 0.6), { color: [p.accent, p.core, p.main], kind: "blade", life: [0.2, 0.3], size: [9, 2], alpha: 1, speed: [r * 2, r * 2.4], angle: [a + Math.PI + 0.9, a + Math.PI + 0.9], rotation: a + 1 });
    }
  });
  await over(ctx.layer, 0.5, (t) => {
    body.g.clear();
    light.g.clear();
    const q = shift(card, 0, 14 * t + Math.sin(t * 7) * 2);
    halo(light.g, q, UP, 58 * (0.4 + 0.6 * t), 30, p, 0.4 + 0.6 * t);
    drawForm(body.g, q, UP + (1 - t) * 0.8, 62, 34, p, t, 1, { seed: 5, dim: 0.75, crack: ramp(t, 0.3, 1) });
    facetGlints(light.g, q, UP, 62 * t, 34, p, t * 2, 5, 1);
    if (t > 0.5) cardShape(ctx.layer, shift(q, 0, 2), 0.1 * Math.sin(t * 8), 34, [p.accent, p.main], 0.05, 0.4 * ramp(t, 0.5, 1), [p.core]);
  });
  // flare: the plate lifts, its cracks blaze, licks flicker at its top
  flash(ctx.layer, card, [p.core], 30, 100, 0.16, 0.9);
  glints(ctx.layer, card, p, 6, 40, 0.15, 30);
  dustField(ctx.layer, card, p, 20, 36, 1.0, 80);
  await over(ctx.layer, 0.16, (t) => {
    body.g.clear();
    light.g.clear();
    const q = shift(card, 0, 14 + 22 * t);
    halo(light.g, q, UP, 60, 32, p, 1.4 * (1 - t));
    drawForm(body.g, q, UP, 62, 34, p, 1, 1 - t, { seed: 5, dim: 0.75, crack: 1, sweep: t });
    flameLick(body.g, light.g, shift(q, 0, 26), UP, 50, 22, p, ease.out(t), 1 - t, 3, t * 2);
  });
  body.done();
  light.done();
  await wait(ctx.layer, 0.14);
};

// ---- Q: Flame Pipe ----

const flamePipe = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  const dir0 = Math.atan2(hops[0].to.y - ctx.from.y, hops[0].to.x - ctx.from.x);
  const pipe = polar(ctx.from, dir0, 46);
  await gatherFlame(ctx.layer, pipe, dir0, p, 0.75, 0.45, 52);
  const per = clamp(0.5 / hops.length, 0.24, 0.34);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    const dir = Math.atan2(h.to.y - h.from.y, h.to.x - h.from.x);
    const src = i === 0 ? pipe : polar(h.from, dir, 40);
    glints(ctx.layer, src, p, 3, 14, 0.08, 30);
    await jet(ctx.layer, src, h.to, p, per, 36);
    lavaSplash(ctx.layer, h.to, h.from, p, 1);
    ctx.onBeat?.(i);
  }
  await wait(ctx.layer, 0.3);
};

// ---- E: Magma Shell (shield): basalt plates rise round the card one by one, lava seams link them, they close and lock ----

const magmaShell = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  const at = hops[0]?.to ?? ctx.from;
  const feet = shift(at, 0, -60);
  const N = 8;
  const plates = Array.from({ length: N }, (_, i) => {
    const a = (i / N) * TAU + 0.3;
    return { a, h: 66 + 30 * hash(i, 1), w: 24 + 12 * hash(i, 2), seed: 70 + i, order: 0 };
  });
  [...plates].sort((x, y) => Math.sin(y.a) - Math.sin(x.a)).forEach((pl, i) => (pl.order = i));
  const BUILD = 1.05;
  const TENSION = 0.25;
  const CLOSE = 0.25;
  const body = canvas(ctx.layer, false);
  const light = canvas(ctx.layer);
  const rootVeins = Array.from({ length: 6 }, (_, i) => ({ d: (i / 6) * TAU + 0.4, len: 70 + 40 * hash(i, 3) }));
  /** s: seconds since start; `close` 0..1 the plates sliding in; `fade` 1..0. */
  const draw = (s: number, close: number, fade: number): void => {
    body.g.clear();
    light.g.clear();
    const seams: Pt[] = [];
    for (const v of rootVeins) vein(light.g, feet, v.d, v.len, ease.out(ramp(s, 0.05, 0.7)), v.d * 3, 0.9 * fade, 2, 0.34, p.accent, p.core);
    for (const pl of plates) {
      const t0 = 0.1 + pl.order * 0.11;
      const form = ramp(s, t0, t0 + 0.4);
      if (form <= 0) continue;
      const rx = lerp(104, 74, ease.inOut(close));
      const ry = lerp(40, 30, ease.inOut(close));
      const h = pl.h * (0.2 + 0.8 * ease.out(form));
      const c = { x: feet.x + Math.cos(pl.a) * rx, y: feet.y + Math.sin(pl.a) * ry + h * 0.5 };
      const dir = UP + Math.cos(pl.a) * 0.22 * (1 - close);
      seams.push({ x: c.x, y: c.y + h * 0.2 });
      halo(light.g, c, dir, h * 0.6, pl.w, p, (0.4 + 0.5 * ramp(s, BUILD, BUILD + TENSION)) * fade * form);
      drawForm(body.g, c, dir, h, pl.w, p, form, 0.95 * fade, { seed: pl.seed, dim: 0.75, crack: 0.6 + 0.4 * Math.sin(s * 8 + pl.order) ** 2, sweep: s > BUILD ? ((s - BUILD) * 1.4 + pl.order * 0.13) % 1 : undefined });
      if (s > BUILD) facetGlints(light.g, c, dir, h, pl.w, p, s + pl.order, pl.order, fade);
    }
    // lava seams link neighbouring plates once most are up
    const link = ramp(s, 0.7, BUILD);
    if (link > 0) {
      const ord = [...plates].sort((x, y) => x.a - y.a);
      for (let i = 0; i < ord.length; i++) {
        const a0 = seams[plates.indexOf(ord[i])];
        const a1 = seams[plates.indexOf(ord[(i + 1) % ord.length])];
        if (a0 && a1) line(light.g, a0, a1, 0.8, p.accent, 0.6 * link * fade * (0.6 + 0.4 * Math.sin(s * 9 + i)));
      }
    }
  };
  embersIn(ctx.layer, shift(at, 0, 4), p, 150, 40, BUILD);
  await over(ctx.layer, BUILD + TENSION, (t) => draw(t * (BUILD + TENSION), 0, 1));
  // close: the plates slide in and lock, the lava seams blaze
  await over(ctx.layer, CLOSE, (t) => draw(BUILD + TENSION + t * CLOSE, t, 1));
  flash(ctx.layer, at, [p.core], 50, 170, 0.2, 0.85);
  glints(ctx.layer, at, p, 10, 80, 0.3, 36);
  for (let i = 0; i < Math.max(1, hops.length); i++) ctx.onBeat?.(i);
  // the shell holds, shimmering, then cools into ember dust behind the promise
  void (async (): Promise<void> => {
    const s0 = BUILD + TENSION + CLOSE;
    await over(ctx.layer, 0.5, (t) => {
      draw(s0 + t * 0.5, 1, 1);
      if (Math.random() < 0.15) glints(ctx.layer, shift(feet, (Math.random() - 0.5) * 150, 30 + Math.random() * 110), p, 1, 4, 0.05, 28);
    });
    for (const pl of plates) dustField(ctx.layer, { x: feet.x + Math.cos(pl.a) * 74, y: feet.y + Math.sin(pl.a) * 30 + pl.h * 0.5 }, p, 8, 14, 1.1, 60);
    await over(ctx.layer, 0.35, (t) => draw(s0 + 0.5, 1, 1 - t));
    body.done();
    light.done();
  })();
  await wait(ctx.layer, 0.3);
};

// ---- R: Eruption ----

const eruption = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const k = ctx.power;
  const hops = hopsOf(ctx);
  const home = shift(ctx.from, 0, -50);
  const RELEASE = 2.05;
  const GAP = 0.15;
  const feetOf = (pt: Pt): Pt => shift(pt, 0, -50);
  const targets: Pt[] = [];
  hops.forEach((h) => {
    if (!targets.some((t) => Math.abs(t.x - h.to.x) < 2 && Math.abs(t.y - h.to.y) < 2)) targets.push(h.to);
  });
  // gather: embers pulled in, lava cracks crawl across the ground to every target and glow under it, the ground rumbles
  embersIn(ctx.layer, ctx.from, p, 130, 60, RELEASE - 0.3);
  glints(ctx.layer, ctx.from, p, 10, 70, RELEASE - 0.3, 34);
  void (async (): Promise<void> => {
    const c = canvas(ctx.layer);
    await over(ctx.layer, RELEASE, (t) => {
      c.g.clear();
      const fade = 1 - ramp(t, 0.9, 1);
      targets.forEach((tg, i) => {
        const f = feetOf(tg);
        groundCrack(c.g, home, f, ease.out(ramp(t, 0.05 + i * 0.05, 0.6 + i * 0.05)), 20 + i, fade, p);
        // the ground opens under the target: a lens of lava with a bright slit, trembling before the burst
        const open = ramp(t, 0.4, 0.9);
        if (open > 0) {
          const w = 66 * open;
          const h = 16 * open;
          const lens = [{ x: f.x - w, y: f.y }, { x: f.x, y: f.y + h }, { x: f.x + w, y: f.y }, { x: f.x, y: f.y - h }];
          fillPoly(c.g, lens, p.main, 0.35 * fade * (0.7 + 0.3 * Math.sin(t * 40 + i)));
          line(c.g, lens[0], lens[2], 1, p.core, 0.8 * fade);
          outline(c.g, lens, 0.9, p.accent, 0.9 * fade);
          glint4(c.g, polar(f, hash(i, Math.floor(t * 8)) * TAU, w * 0.7, 0.3), 12 * Math.max(0, Math.sin(t * 25 + i * 2)) ** 4, 0.3, p.core, 0.9);
        }
      });
      // rumble: thin shaking lines at the caster's feet
      for (let j = 0; j < 4; j++) line(c.g, shift(home, -60 + j * 40, Math.sin(t * 60 + j) * 3), shift(home, -40 + j * 40, Math.sin(t * 60 + j + 2) * 3), 0.8, p.accent, 0.5 * ramp(t, 0.2, 0.8) * fade);
    });
    c.done();
  })();
  void (async (): Promise<void> => {
    await wait(ctx.layer, RELEASE);
    flash(ctx.layer, ctx.from, [p.core], 70, 220, 0.22, 0.9);
    glints(ctx.layer, ctx.from, p, 8, 60, 0.3, 46);
  })();
  await Promise.all(
    hops.map(async (h, i) => {
      const at = h.to;
      await wait(ctx.layer, RELEASE + i * GAP);
      // fountain: a tall tongue of lava shoots up, plates and drips fly, then it falls back
      const fountain = canvas(ctx.layer);
      const fbody = canvas(ctx.layer, false);
      const base = feetOf(at);
      void over(ctx.layer, 0.5, (t) => {
        fountain.g.clear();
        fbody.g.clear();
        const grow = ease.out(ramp(t, 0, 0.3)) * (1 - 0.6 * ramp(t, 0.45, 1));
        const a = 1 - ramp(t, 0.5, 1);
        [-0.28, 0, 0.3].forEach((off, j) => flameLick(fbody.g, fountain.g, shift(base, off * 90, 0), UP + off * 0.4, (j === 1 ? 190 : 140) * k * 0.8, 34 * k * 0.8, p, grow, a, i * 5 + j, t * 0.5));
      }).then(() => {
        fountain.done();
        fbody.done();
      });
      await wait(ctx.layer, 0.14);
      lavaSplash(ctx.layer, at, h.from, p, k * 0.9, 90);
      ctx.onBeat?.(i);
    }),
  );
  await wait(ctx.layer, 0.3);
};

// ---- shell: Nhat Vo, a card is lifted, wrapped in basalt, dropped into the hand ----

const shellPick = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const start = shift(ctx.from, 150, 40);
  const end = shift(ctx.from, 0, -150);
  const body = canvas(ctx.layer, false);
  const light = canvas(ctx.layer);
  const top = shift(start, 0, 46);
  // 1. lifted out of the graveyard side, embers curling up
  void over(ctx.layer, 0.4, () => emit(ctx.layer, shift(start, (Math.random() - 0.5) * 36, 0), { color: [p.accent, p.main], kind: "blade", life: [0.4, 0.6], size: [8, 2], alpha: 0.9, speed: [30, 90], angle: [UP - 0.3, UP + 0.3], rotation: UP, drag: 1 }));
  await over(ctx.layer, 0.4, (t) => {
    cardShape(ctx.layer, shift(start, 0, 46 * ease.out(t)), 0.2 * (1 - t), 44, [p.accent, p.main], 0.05, t, [p.core]);
  });
  // 2. basalt plates wrap it one by one, lava seams flare
  const N = 6;
  await over(ctx.layer, 0.45, (t) => {
    body.g.clear();
    light.g.clear();
    cardShape(ctx.layer, top, 0, 44, [p.accent, p.main], 0.05, 1 - t * 0.5, [p.core]);
    for (let i = 0; i < N; i++) {
      const f = ramp(t, i * 0.1, i * 0.1 + 0.4);
      const a = (i / N) * TAU + t * 1.2;
      const c = polar(top, a, 50 * (1 - 0.45 * f), 0.9);
      halo(light.g, c, a + UP, 30, 14, p, f * 0.7);
      drawForm(body.g, c, a + UP, 38, 20, p, f, 1, { seed: 90 + i, dim: 0.75, crack: f });
    }
    facetGlints(light.g, top, UP, 40, 24, p, t * 3, 9, 1);
  });
  flash(ctx.layer, top, [p.core], 30, 110, 0.18, 0.9);
  glints(ctx.layer, top, p, 6, 34, 0.2, 30);
  // 3. into the hand, leaving ember dust
  const pts: Pt[] = [];
  await over(ctx.layer, 0.32, (t) => {
    body.g.clear();
    light.g.clear();
    const q = mix(top, end, ease.inOut(t));
    pts.push(q);
    if (pts.length > 12) pts.shift();
    lineThrough(light.g, pts, 1.2, p.accent, 0.7);
    for (let i = 0; i < N; i++) {
      const a = (i / N) * TAU + t * 3;
      drawForm(body.g, polar(q, a, 26, 0.9), a + UP, 38, 20, p, 1, 1 - t * 0.7, { seed: 90 + i, dim: 0.75, crack: 1 });
    }
    emit(ctx.layer, q, { color: [p.accent, p.main], kind: "blade", life: [0.2, 0.3], size: [8, 2], alpha: 1, speed: [10, 60], rotation: UP });
  });
  body.done();
  light.done();
  flash(ctx.layer, end, [p.main], 40, 120, 0.16, 0.8);
  glints(ctx.layer, end, p, 4, 30, 0.12, 28);
  dustField(ctx.layer, end, p, 14, 30, 1.0, 60);
  await wait(ctx.layer, 0.12);
};

const install = (): void => {
  registerSkillVfx(basicKey("cinderclaw"), basic);
  registerSkillVfx(skillKey("cinderclaw", "p"), passive);
  registerSkillVfx(skillKey("cinderclaw", "q"), flamePipe);
  registerSkillVfx(skillKey("cinderclaw", "e"), magmaShell);
  registerSkillVfx(skillKey("cinderclaw", "r"), eruption);
  registerSkillVfx("cinderclaw_shell", shellPick, "Nhặt Vỏ");
};

install();
