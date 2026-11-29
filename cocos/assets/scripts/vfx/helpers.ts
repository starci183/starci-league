// Shared building blocks for every hero's VFX, merged from the old game's three helper sets (g1/g2/g3_helpers.ts) into one
// API: particle calls under the shared tone, board geometry from ctx.rows, flight paths, and ready-made blocks (glow,
// ring, sparks, smoke, slashes, lightning, columns, melee hits). Palette-driven blocks (soft beam, orb, impact, charge,
// bolt, ground wave) are in kit.ts; shared motifs (Quick ring, reflect, status marks) in motifs.ts. Rules: docs/VFX.md.
import type { Node } from "cc";
import * as P from "./particles";
import { angleOf, dist, ease, lerp, mix, rand, type EmitOpts, type Pt } from "./particles";
import { DOWN, polar, TAU, UP } from "./shape";
import { stdOpts, VFX_STD } from "./tone";
import type { VfxCtx } from "./types";

export { angleOf, dist, ease, lerp, mix, rand } from "./particles";
export { DOWN, polar, TAU, UP } from "./shape";

// ---- particles under the shared tone (tone.ts): hero files call these, never particles.ts directly ----

/** Emits one particle. */
export const emit = (layer: Node, at: Pt, o: EmitOpts): void => P.emit(layer, at, stdOpts(o));
/** Emits a burst; resolves when its particles have died. */
export const burst = (layer: Node, at: Pt, count: number, o: EmitOpts): Promise<void> =>
  P.burst(layer, at, Math.max(1, Math.round(count * VFX_STD.count)), stdOpts(o));
/** Emits `perSec` particles per second for `secs` seconds at getPt(). */
export const stream = (layer: Node, getPt: () => Pt, secs: number, perSec: number, o: EmitOpts): Promise<void> =>
  P.stream(layer, getPt, secs * VFX_STD.time, perSec * VFX_STD.count, stdOpts(o));
/** Runs fn(t), t 0..1, over `secs` seconds. */
export const over = (layer: Node, secs: number, fn: (t: number) => void): Promise<void> => P.over(layer, secs * VFX_STD.time, fn);
export const wait = (layer: Node, secs: number): Promise<void> => P.wait(layer, secs * VFX_STD.time);
/** Waits until the tail of an effect has mostly faded (end of a skill, at most 0.3 s after the last hit). */
export const settle = (layer: Node, secs: number): Promise<void> => P.wait(layer, Math.min(0.3, secs * 0.6));

/** Calls fn `perSec` times per second for `secs` seconds; fn gets the progress 0..1. */
export const pulse = (layer: Node, secs: number, perSec: number, fn: (t: number) => void): Promise<void> => {
  let carry = 0;
  let last = 0;
  return over(layer, secs, (t) => {
    carry += (t - last) * secs * perSec;
    last = t;
    while (carry >= 1) {
      carry -= 1;
      fn(t);
    }
  });
};

// ---- the context ----

/** The power of the effect (1, about 1.6 for R). */
export const power = (ctx: VfxCtx): number => ctx.power;
/** The main target; the caster itself for a skill with no target. */
export const mainOf = (ctx: VfxCtx): Pt => ctx.to[0] ?? ctx.from;
/** Every target; the caster itself when there is none (self buff, area around the caster). */
export const targetsOf = (ctx: VfxCtx): Pt[] => (ctx.to.length ? ctx.to : [ctx.from]);
export const shift = (p: Pt, dx: number, dy: number): Pt => ({ x: p.x + dx, y: p.y + dy });
export const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));

/** The direction toward the enemy: at the main target, else straight across the board toward the enemy row. */
export const aim = (ctx: VfxCtx): number => {
  const t = ctx.to[0];
  if (t && dist(ctx.from, t) > 20) return angleOf(ctx.from, t);
  const foe = ctx.rows.foe[2];
  return foe && foe.y < ctx.from.y ? DOWN : UP;
};

/** The lane (0..4) of a point: the nearest slot of the row it is closest to. */
export const laneOf = (ctx: VfxCtx, p: Pt): number => {
  const row = Math.abs(ctx.rows.foe[0].y - p.y) < Math.abs(ctx.rows.ally[0].y - p.y) ? ctx.rows.foe : ctx.rows.ally;
  let best = 0;
  row.forEach((q, i) => {
    if (Math.abs(q.x - p.x) < Math.abs(row[best].x - p.x)) best = i;
  });
  return best;
};

/** The enemy slot facing the caster (same lane). */
export const oppositeOf = (ctx: VfxCtx): Pt => ctx.rows.foe[laneOf(ctx, ctx.from)];

/** A slot and its neighbour lanes in the same row (2 or 3 points), the slot first. */
export const withNeighbours = (row: Pt[], lane: number): Pt[] => [row[lane], row[lane - 1], row[lane + 1]].filter((p): p is Pt => !!p);

/** Distance between two lanes in px. */
export const laneGap = (ctx: VfxCtx): number => Math.abs(ctx.rows.foe[1].x - ctx.rows.foe[0].x);

// ---- flight paths ----

export type Path = (t: number) => Pt;
export const straight = (a: Pt, b: Pt): Path => (t) => mix(a, b, t);
/** A curve that bows sideways (perpendicular to the flight) by at most `h` px in the middle; negative bows the other way. */
export const bent = (a: Pt, b: Pt, h: number): Path => {
  const d = angleOf(a, b);
  return (t) => {
    const m = mix(a, b, t);
    const o = h * 4 * t * (1 - t);
    return { x: m.x - Math.sin(d) * o, y: m.y + Math.cos(d) * o };
  };
};
/** A lob that rises `h` px up the screen at its apex (throws, leaps). */
export const lob = (a: Pt, b: Pt, h: number): Path => (t) => {
  const m = mix(a, b, t);
  return { x: m.x, y: m.y + h * 4 * t * (1 - t) };
};

/** Moves something along `path` for `secs` seconds; every frame calls step(point, t, direction). Resolves on arrival. */
export const fly = (layer: Node, path: Path, secs: number, step: (p: Pt, t: number, dir: number) => void, curve: (t: number) => number = ease.in): Promise<void> => {
  let prev = path(0);
  return over(layer, secs, (k) => {
    const t = curve(k);
    const p = path(t);
    const dir = dist(prev, p) > 0.01 ? angleOf(prev, p) : angleOf(path(Math.max(0, t - 0.02)), path(Math.min(1, t + 0.02)));
    step(p, t, dir);
    prev = p;
  });
};

// ---- ready-made blocks (fire and forget unless they return a promise) ----

/** A still glow growing or shrinking from s0 to s1. */
export const flash = (layer: Node, at: Pt, colors: number[], s0: number, s1: number, life: number, alpha = 1, additive = true): void =>
  emit(layer, at, { color: colors, kind: "glow", life: [life, life], size: [s0, s1], alpha, additive });

/** A ring spreading (s0 < s1) or closing (s0 > s1). */
export const ring = (layer: Node, at: Pt, colors: number[], s0: number, s1: number, life: number, alpha = 0.9, additive = true): void =>
  emit(layer, at, { color: colors, kind: "ring", life: [life, life], size: [s0, s1], alpha, additive });

/** Sharp sparks flying out (within `o.angle` when given). */
export const sparks = (layer: Node, at: Pt, n: number, colors: number[], speed: [number, number], o: Partial<EmitOpts> = {}): void => {
  void burst(layer, at, n, { color: colors, kind: "blade", life: [0.16, 0.38], size: [24, 6], alpha: 1, speed, drag: 2.4, align: true, stretch: 2.6, ...o });
};

/** Small round motes flying out. */
export const motes = (layer: Node, at: Pt, n: number, colors: number[], speed: [number, number], o: Partial<EmitOpts> = {}): void => {
  void burst(layer, at, n, { color: colors, kind: "dot", life: [0.3, 0.65], size: [8, 2], alpha: 1, speed, drag: 1.8, ...o });
};

/** Heavy drops that fall (not additive, so they read on a bright background): water, blood, sap. */
export const drops = (layer: Node, at: Pt, n: number, colors: number[], o: Partial<EmitOpts> = {}): void => {
  void burst(layer, at, n, {
    color: colors, kind: "dot", additive: false, life: [0.45, 0.8], size: [9, 4], alpha: 1, speed: [120, 360], angle: [0.25, Math.PI - 0.25], gravity: -1100, drag: 0.6, ...o,
  });
};

/** Soft smoke or mist (normal blend), drifting up slowly. */
export const smoke = (layer: Node, at: Pt, n: number, colors: number[], spread = 30, size = 70, o: Partial<EmitOpts> = {}): void => {
  void burst(layer, at, n, {
    color: colors, kind: "glow", additive: false, life: [0.6, 1.1], size: [size * 0.5, size * 1.4], alpha: 0.5, speed: [10, 60], drag: 1.2, gravity: 50, spread, ...o,
  });
};

/** Upright spikes growing around a centre (crystal, ice): blades pointing up. */
export const spikes = (layer: Node, at: Pt, n: number, rx: number, ry: number, colors: number[], height: number, life = 0.7, additive = false): void => {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + rand(-0.2, 0.2);
    const p = { x: at.x + Math.cos(a) * rx * rand(0.8, 1.1), y: at.y + Math.sin(a) * ry * rand(0.8, 1.1) };
    const h = height * rand(0.7, 1.15);
    emit(layer, shift(p, 0, h * 0.3), {
      color: colors, kind: "blade", additive, life: [life, life * 1.15], size: [h * 0.35, h * 0.6], alpha: 1, rotation: UP + rand(-0.35, 0.35) + Math.cos(a) * -0.25, stretch: 1.6,
    });
  }
};

/** Particles pulled into the centre from a circle of radius r (charging up). */
export const gather = (layer: Node, at: Pt, r: number, secs: number, perSec: number, o: EmitOpts): Promise<void> =>
  pulse(layer, secs, perSec, () => {
    const a = rand(0, TAU);
    const rr = r * rand(0.7, 1.1);
    const life = rand(0.18, 0.3);
    emit(layer, polar(at, a, rr), { kind: "dot", size: [6, 2], alpha: 1, ...o, speed: [rr / life, rr / life], angle: [a + Math.PI, a + Math.PI], life: [life, life], drag: 0 });
  });

/** A swirl into the centre: like gather, but the particles spiral (`swirl` radians off the centre line). */
export const vortex = (layer: Node, c: Pt, r: number, secs: number, perSec: number, colors: number[], o: Partial<EmitOpts> = {}, swirl = 0.35): Promise<void> =>
  pulse(layer, secs, perSec, () => {
    const life = 0.32;
    const a = rand(0, TAU);
    const rr = r * rand(0.8, 1.1);
    emit(layer, polar(c, a, rr), {
      kind: "dot", life: [life, life], size: [8, 2], alpha: 1, speed: [(rr / life) * 0.95, rr / life], angle: [a + Math.PI + swirl, a + Math.PI + swirl], ...o, color: colors,
    });
  });

/** Particles rising inside a band `w` wide around c (healing, soul fire, steam). */
export const rise = (layer: Node, c: Pt, w: number, secs: number, perSec: number, colors: number[], o: Partial<EmitOpts> = {}): Promise<void> =>
  stream(layer, () => shift(c, rand(-w / 2, w / 2), rand(-w * 0.35, w * 0.1)), secs, perSec, {
    kind: "dot", life: [0.45, 0.85], size: [8, 2], alpha: 1, speed: [60, 170], angle: [UP - 0.18, UP + 0.18], drag: 0.6, ...o, color: colors,
  });

/** A column of light falling from the sky onto `at`; `slant` tilts it. */
export const column = (layer: Node, at: Pt, colors: number[], height: number, width: number, secs: number, slant = 0): Promise<void> =>
  pulse(layer, secs, 90, (t) => {
    const u = Math.random();
    emit(layer, { x: at.x + slant * u * height + rand(-width * 0.25, width * 0.25), y: at.y + u * height * Math.min(1, t * 3) }, {
      color: colors, kind: "glow", life: [0.12, 0.22], size: [width, width * 0.6], alpha: 0.55, speed: [80, 240], angle: [DOWN - 0.05, DOWN + 0.05],
    });
  });

/** Tongues of flame rising and shrinking. */
export const flames = (layer: Node, at: Pt, n: number, colors: number[], size = 30, spread = 20, o: Partial<EmitOpts> = {}): void => {
  for (let i = 0; i < n; i++)
    emit(layer, at, { color: colors, kind: "glow", life: [0.3, 0.6], size: [size, size * 0.2], alpha: 0.9, speed: [40, 140], angle: [UP - 0.5, UP + 0.5], gravity: 160, spread, ...o });
};

/** A fire blast: white flash, fireball, ring, sparks, a little smoke, embers. `k` = weight (1 normal, ~1.6 R). */
export const fireBlast = (layer: Node, at: Pt, k: number, hot: number[], smokeCols: number[] = [0x2a1a14, 0x3a2a22]): void => {
  flash(layer, at, [0xffffff], 30 * k, 100 * k, 0.16, 0.7);
  flash(layer, at, [hot[0]], 50 * k, 150 * k, 0.36, 0.7);
  ring(layer, at, [hot[1] ?? hot[0]], 30, 170 * k, 0.32, 0.7);
  for (let i = 0; i < Math.round(14 * k); i++)
    emit(layer, at, { color: hot, kind: "glow", life: [0.3, 0.6], size: [44 * k, 10], alpha: 0.9, speed: [120, 380 * k], drag: 2.4, gravity: 120 });
  sparks(layer, at, Math.round(10 * k), [0xffffff, ...hot], [260, 560 * Math.sqrt(k)]);
  smoke(layer, at, Math.round(4 * k), smokeCols, 26 * k, 90 * k);
  motes(layer, at, Math.round(8 * k), hot, [60, 260], { gravity: 140, life: [0.5, 0.9] });
};

/** A straight stroke a -> b, `w` px thick, made of one stretched blade. */
export const seg = (layer: Node, a: Pt, b: Pt, w: number, colors: number[], life: number, alpha = 1, o: Partial<EmitOpts> = {}): void => {
  const len = Math.max(1, dist(a, b));
  emit(layer, mix(a, b, 0.5), { color: colors, kind: "blade", life: [life, life], size: [w * 4, w * 4 * 0.9], alpha, rotation: angleOf(a, b), stretch: (len / (w * 4)) * 1.15, ...o });
};

/** A jagged lightning bolt a -> b: short strokes offset at random, a thin bright stroke over a haze stroke. */
export const lightning = (layer: Node, a: Pt, b: Pt, colors: number[], w: number, life: number, jag = 18, segs = 0): void => {
  const n = segs || Math.max(3, Math.round(dist(a, b) / 34));
  const dir = angleOf(a, b);
  let prev = a;
  for (let i = 1; i <= n; i++) {
    const p = polar(mix(a, b, i / n), dir + UP, i === n ? 0 : rand(-jag, jag));
    seg(layer, prev, p, w * 2.2, [colors[colors.length - 1]], life, 0.35);
    seg(layer, prev, p, w, colors, life, 1);
    prev = p;
  }
};

/** An arc of strokes around c, radius r, from angle a0 to a1, tapered at both ends (slash trail, crescent ward). */
export const arc = (layer: Node, c: Pt, r: number, a0: number, a1: number, w: number, colors: number[], life: number, alpha = 1, n = 16): void => {
  for (let i = 0; i < n; i++) {
    const t0 = i / n;
    const t1 = (i + 1) / n;
    const taperW = Math.sin(((t0 + t1) / 2) * Math.PI) ** 0.7;
    seg(layer, polar(c, a0 + (a1 - a0) * t0, r), polar(c, a0 + (a1 - a0) * t1, r), Math.max(1.5, w * taperW), colors, life, alpha);
  }
};

/** A four-point twinkle: two crossed strokes and a glow. */
export const star = (layer: Node, at: Pt, len: number, colors: number[], life: number, rot = 0, w = 0, alpha = 1): void => {
  const ww = w || Math.max(2, len / 9);
  for (let i = 0; i < 2; i++) {
    const a = rot + (i * Math.PI) / 2;
    seg(layer, polar(at, a, -len), polar(at, a, len), ww, colors, life, alpha);
  }
  flash(layer, at, [colors[0]], len * 0.6, len * 1.4, life, 0.7);
};

/** A line of particles a -> b shown at once (tether, chain of light, thin ray); `wobble` makes it wave. */
export const strand = (layer: Node, a: Pt, b: Pt, gap: number, o: EmitOpts, wobble = 0, phase = 0): void => {
  const n = Math.max(2, Math.round(dist(a, b) / gap));
  const d = angleOf(a, b);
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const m = mix(a, b, t);
    const w = wobble ? Math.sin(t * Math.PI * 4 + phase) * wobble * Math.sin(t * Math.PI) : 0;
    emit(layer, { x: m.x - Math.sin(d) * w, y: m.y + Math.cos(d) * w }, { rotation: d, ...o });
  }
};

/** A playing card drawn from stacked blades (Mordrek's burned cards, Clasp's stolen card); redraw each frame while it moves. */
export const cardShape = (layer: Node, at: Pt, rot: number, size: number, colors: number[], life = 0.06, alpha = 1, rim: number[] = [0xfff0c0]): void => {
  const cs = Math.cos(rot + UP);
  const sn = Math.sin(rot + UP);
  for (let i = -2; i <= 2; i++) {
    const o = i * size * 0.13;
    emit(layer, { x: at.x + cs * o, y: at.y + sn * o }, { color: Math.abs(i) === 2 ? rim : colors, kind: "blade", additive: false, life: [life, life], size: [size, size], alpha, rotation: rot, stretch: 1.25 });
  }
};

/** A curved slash: blades laid along a circle around `at`, from angle a0 through `sweep` radians in `secs`, white core. */
export const slashArc = (layer: Node, at: Pt, radius: number, a0: number, sweep: number, width: number, colors: number[], secs: number, life = 0.32, core = 0xffffff): Promise<void> => {
  const n = Math.max(8, Math.round((Math.abs(sweep) * radius) / 12));
  let placed = 0;
  return over(layer, secs, (t) => {
    while (placed <= n * t) {
      const u = placed / n;
      const a = a0 + sweep * u;
      const p = polar(at, a, radius);
      const taperW = Math.sin(u * Math.PI) ** 0.7;
      const tan = a + (sweep > 0 ? UP : -UP);
      emit(layer, p, { color: colors, kind: "blade", life: [life, life * 1.2], size: [width * (0.4 + taperW), width * 0.5], alpha: 1, rotation: tan, stretch: 1.8 });
      if (placed % 2 === 0)
        emit(layer, p, { color: [core], kind: "blade", life: [life * 0.7, life * 0.8], size: [width * 0.55 * (0.3 + taperW), width * 0.3], alpha: 0.95, rotation: tan, stretch: 1.6 });
      placed++;
    }
  });
};

/** A straight slash through `at` at angle `a`, `len` long, running from one end to the other, white core. */
export const slashLine = (layer: Node, at: Pt, a: number, len: number, width: number, colors: number[], secs: number, life = 0.3, core = 0xffffff): Promise<void> => {
  const n = Math.max(6, Math.round(len / 14));
  const s = polar(at, a + Math.PI, len / 2);
  let placed = 0;
  return over(layer, secs, (t) => {
    while (placed <= n * t) {
      const u = placed / n;
      const p = polar(s, a, len * u);
      const taperW = Math.sin(u * Math.PI) ** 0.6;
      emit(layer, p, { color: colors, kind: "blade", life: [life, life * 1.2], size: [width * (0.3 + taperW), width * 0.4], alpha: 1, rotation: a, stretch: 2 });
      emit(layer, p, { color: [core], kind: "blade", life: [life * 0.6, life * 0.7], size: [width * 0.5 * (0.2 + taperW), width * 0.2], alpha: 0.9, rotation: a, stretch: 2 });
      placed++;
    }
  });
};

// ---- melee basic hits: they land ON the target, nothing flies; 0.3-0.45 s, 15-40 particles ----

/** SLASH (sword, claw, blade): one or two short crescents on the target, a few sparks. */
export const meleeSlash = async (layer: Node, at: Pt, dir: number, colors: number[], cuts: 1 | 2 = 1, core = 0xffffff): Promise<void> => {
  const a0 = dir + UP + 0.9;
  void slashArc(layer, polar(at, dir + Math.PI, 18), 32, a0, -1.8, 10, colors, 0.07, 0.22, core);
  if (cuts === 2) {
    await wait(layer, 0.08);
    void slashArc(layer, polar(at, dir + Math.PI, 14), 28, a0 - 2.4, 1.6, 9, colors, 0.07, 0.2, core);
  }
  await wait(layer, 0.07);
  sparks(layer, at, 6, [core, ...colors], [160, 340], { angle: [dir - 0.8, dir + 0.8], size: [14, 4], life: [0.12, 0.24] });
};

/** STAB (spear, dagger, needle): one quick thrust along the attack, a small puff where it lands. */
export const meleeStab = async (layer: Node, at: Pt, dir: number, colors: number[], core = 0xffffff): Promise<void> => {
  await slashLine(layer, polar(at, dir + Math.PI, 20), dir, 64, 8, colors, 0.06, 0.2, core);
  flash(layer, at, [colors[0]], 16, 50, 0.16, 0.8);
  motes(layer, at, 6, [core, ...colors], [80, 200], { angle: [dir - 0.9, dir + 0.9], life: [0.15, 0.3], size: [5, 1] });
};

/** SMASH (fist, hammer, shield, shovel): a short strike straight down onto the target, a small ring at its feet, dust. */
export const meleeSmash = async (layer: Node, at: Pt, colors: number[], dust: number[]): Promise<void> => {
  const top = shift(at, 0, 70);
  await over(layer, 0.08, (t) => {
    P.emit(layer, mix(top, at, t * t), { color: colors, kind: "blade", life: [0.08, 0.12], size: [22, 14], alpha: 0.9, rotation: DOWN, stretch: 1.8 });
  });
  const foot = shift(at, 0, -24);
  ring(layer, foot, [colors[0]], 16, 100, 0.28, 0.6);
  ring(layer, foot, dust, 16, 120, 0.34, 0.45, false);
  flash(layer, at, [colors[0]], 20, 60, 0.14, 0.7);
  smoke(layer, foot, 3, dust, 20, 40, { alpha: 0.4 });
  motes(layer, foot, 6, dust, [80, 200], { additive: false, angle: [0.2, Math.PI - 0.2], gravity: -300, life: [0.3, 0.45] });
};

/** A lerp between two hex colours (0..1), for gradients along a beam or over time. */
export const tint = (a: number, b: number, t: number): number => {
  const ch = (s: number) => Math.round(lerp((a >> s) & 255, (b >> s) & 255, t));
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
};
