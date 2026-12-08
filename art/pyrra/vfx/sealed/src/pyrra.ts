// Variant "pyrra-lead" (painted sheets, lead 2026-12-04): shots that really fly from the centre of her card, two guns, no gun drawn.
// Pyrra is a RANGED marksman. Rattler = TEAL light (bolts, streaks, hit flashes). Drum Cannon = ORANGE shells, fire and smoke.
// Never both guns in one shot. Every emission leaves the EXACT centre of her card (root hidden by the flare piece), the first
// segment goes straight toward the other row (unrotated), then bends onto the target (bentPath). A projectile = head + trail:
// the painted head keeps ONE size, distance only changes flight time (0.18-0.35 s), fading copies of the trail piece behind it.
// Targets follow the unit: the target centre is read from the board when the shot leaves (the hop's slot, after any earlier move).
// Three beats: gather -> HIT (hit-stop, card jolt) -> short soft fade. Code only moves, scales, rotates, fades and repeats the
// painted pieces of resources/vfx/pyrra/<skill>-<n>-spritesheet.
// Draw order = creation order (round 2026-12-05): a flare/cap that must hide a shot's root is created AFTER the head/tiles it covers
// (pieces are created hidden up front, a lazy path is filled in when the shot leaves). Strips carry `hot` <= 0.2 (no white push).
// Peak sizes are derived from the painted frame: W = 116 units = 256 px; a strip peaks at scale x 1.1 (its easing overshoot).
// Keys (same as heroes/pyrra.ts): basic, P (once per action), Q (form), E + pyrra_reflect, R. The gun: ctx.meta.form "cannon" (stack
// pyrra.gun 1), else rattler; a skill cast by another hero (no gun) plays one rattler shot.
import { angleOf, clamp, dist, ease, hash, makeKit, mix, over, polar, pose, shift, smooth, TAU, wait, type Layer, type Piece } from "./sheetkit";
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import { defineReactions, defineStackReactions } from "../reactions";
import type { Hop, Pt, VfxCtx } from "../types";
import { defineVariant } from "./index";
import "../scenarios/pyrra";

const KIT = makeKit("vfx/pyrra", ["basic", "p", "q", "e", "r"]);
const { ITEMS, K, W, spr, strip, bits, centreOf, jolt } = KIT;
const HALF_PI = Math.PI / 2;
const DEG = Math.PI / 180;

type Form = "rattler" | "cannon";
/** The gun in her hands: cannon only when the engine says so and she is the caster (a borrowed skill has no gun). */
const formOf = (ctx: VfxCtx): Form => (ctx.hero === "pyrra" && ctx.meta?.form === "cannon" ? "cannon" : "rattler");

interface Bearing { p: Pt; ang: number }
type PathFn = (u: number) => Bearing;
interface Rect { x0: number; x1: number; y0: number; y1: number }

/** Real board rectangle: the min/max of all ten card centres, plus 0.75 W (never assume the board is centred at x = 0). */
const boardRect = (ctx: VfxCtx): Rect => {
  const pts = [...ctx.rows.ally, ...ctx.rows.foe].map((p) => centreOf(ctx, p));
  return {
    x0: Math.min(...pts.map((p) => p.x)) - 0.75 * W,
    x1: Math.max(...pts.map((p) => p.x)) + 0.75 * W,
    y0: Math.min(...pts.map((p) => p.y)) - 0.75 * W,
    y1: Math.max(...pts.map((p) => p.y)) + 0.75 * W,
  };
};

/** Slides a centre so a piece of half size (hw, hh) stays inside the board (centred when the piece is bigger than the board). */
const slide = (r: Rect, c: Pt, hw: number, hh: number): Pt => {
  const fit = (lo: number, hi: number, v: number, h: number): number => (lo + h > hi - h ? (lo + hi) / 2 : clamp(v, lo + h, hi - h));
  return { x: fit(r.x0, r.x1, c.x, hw), y: fit(r.y0, r.y1, c.y, hh) };
};

/** Biggest painted frame of a piece at `scale`, as a half extent in game units. */
const halfOf = (skill: string, name: string, scale: number): number => {
  const fr = ITEMS.get(`${skill}/${name}`) ?? [];
  return Math.max(0, ...fr.map((f) => Math.max(f.w, f.h) * f.k)) * K * scale * 0.5;
};

/** The strip's additive "hot" copy: never more than this (it only lifts the painted orange/teal, never toward white). */
const HOT = 0.2;

/** Pieces that sit ON a target are slid inside the board at the edges. */
const stripAt = (layer: Layer, r: Rect, skill: string, name: string, c: Pt, scale: number, secs: number): Promise<void> => {
  const h = halfOf(skill, name, scale);
  return strip(layer, skill, name, slide(r, c, h, h), { scale, secs, hot: HOT });
};

/**
 * v9 burst: a strip posed by TIME, not by the kit's 0.8 -> 1.1 ramp. The stage index runs 0 at 0%, 2 at 20%, last at 35% of the life
 * (the full painted size is reached EARLY), holds, then fades over 60-100%. `scale` is the true size of the last frame (1 = as painted).
 */
const burst = (layer: Layer, r: Rect, skill: string, name: string, c: Pt, scale: number, secs: number, hot = HOT): Promise<void> => {
  const n = KIT.framesOf(skill, name);
  const h = halfOf(skill, name, scale);
  const at = slide(r, c, h, h);
  const st = Array.from({ length: n }, (_, i) => ({ p: spr(layer, skill, name, i), h: spr(layer, skill, name, i, true) }));
  return over(layer, secs, (t) => {
    // stage position: 0 -> n-2 over the first 20%, then on to n-1 by 35%
    const pos = t < 0.2 ? (t / 0.2) * Math.max(0, n - 2) : Math.min(n - 1, Math.max(0, n - 2) + (t - 0.2) / 0.15);
    const sc = scale * (0.92 + 0.08 * ease.out(Math.min(1, t / 0.35)));
    const fade = 1 - smooth(t, 0.6, 1);
    st.forEach(({ p, h: hp }, i) => {
      let a = clamp(1 - Math.abs(pos - i), 0, 1);
      if (i === n - 1) a = Math.max(a, clamp(pos - (n - 2), 0, 1));
      pose(p, at, 0, sc, a * fade);
      pose(hp, at, 0, sc * 1.02, a * fade * hot);
    });
  }).then(() => st.forEach(({ p, h: hp }) => drop(p, hp)));
};

/** v10: the painted flame tendrils (q/tendril, tendril2, tendril3: root on the LEFT, tip on the right, 1.9 W long as painted). */
const TENDRIL_ANGS = [10, 172, 45, 135, 80, -28].map((d) => d * DEG);
const TENDRIL_SCALE = 1.1;

/** Shoots the tendrils out of the boom: created AFTER the boom, each grows 0 -> full along its own ray in ~0.12 s (root fixed on the centre), then fades. */
const tendrils = (layer: Layer, r: Rect, c: Pt): Promise<void> => {
  const names = ["tendril", "tendril2", "tendril3"];
  const ps = TENDRIL_ANGS.map((a, i) => {
    const name = names[i % names.length];
    const f = ITEMS.get(`q/${name}`)?.[0];
    return { a, p: spr(layer, "q", name), len: (f ? f.w * f.k * K : 1.9 * W) * TENDRIL_SCALE };
  });
  const at = slide(r, c, 0.5 * W, 0.5 * W);
  // v11: a small painted fire blast (q/tipblast, 0.6 W) pops at the end of each SIDEWAYS tendril, on the neighbour card, created AFTER the tendrils
  const tipAngs = [TENDRIL_ANGS[0], TENDRIL_ANGS[1]];
  const blasts = tipAngs.map((a, i) => ({ a, p: spr(layer, "q", "tipblast", i % 3) }));
  const REACH = 1.6 * W;
  return over(layer, 0.55, (t) => {
    const g = ease.out(Math.min(1, t / 0.22)); // 0.12 s of the 0.55 s life
    const a = Math.min(1, t * 12) * (1 - smooth(t, 0.4, 1));
    ps.forEach(({ a: ang, p, len }) => pose(p, polar(at, ang, (len * g) / 2), ang, TENDRIL_SCALE * g, a, TENDRIL_SCALE * (0.55 + 0.45 * g)));
    const bk = clamp((t - 0.2) / 0.15, 0, 1); // blasts pop as the tendrils arrive
    const ba = ease.out(bk) * (1 - smooth(t, 0.55, 1));
    blasts.forEach(({ a: ang, p }) => pose(p, polar(at, ang, REACH), ang * 0, 1.15 * (0.4 + 0.6 * ease.out(bk)), ba));
  }).then(() => drop(...ps.map((q) => q.p), ...blasts.map((q) => q.p)));
};

/**
 * Leaves the caster centre straight toward the other row (unrotated launch, `fan` tilts it), then bends onto the target.
 * `lift` is how far up the control point sits, `hump` adds a lob (px of extra height at mid flight, toward the target row).
 */
const bentPath = (a: Pt, b: Pt, lift = 0.4, fan = 0, hump = 0): PathFn => {
  const dy = b.y - a.y;
  const sgn = dy >= 0 ? 1 : -1;
  const flat = Math.abs(dy) < 1;
  const c1 = flat ? mix(a, b, 0.4) : polar(a, sgn * HALF_PI + fan, (lift * Math.abs(dy)) / Math.max(0.5, Math.cos(fan)));
  const at = (u: number): Pt => {
    const v = 1 - u;
    return {
      x: v * v * a.x + 2 * u * v * c1.x + u * u * b.x,
      y: v * v * a.y + 2 * u * v * c1.y + u * u * b.y + sgn * hump * Math.sin(Math.PI * u),
    };
  };
  return (u) => {
    const p = at(u);
    const q0 = at(clamp(u - 0.01, 0, 1));
    const q1 = at(clamp(u + 0.01, 0, 1));
    return { p, ang: dist(q0, q1) < 1e-6 ? sgn * HALF_PI : angleOf(q0, q1) };
  };
};

/** A path filled in later: a shot's pieces can be created (hidden) before the target is read from the board. */
interface Lazy { path: PathFn; set: (p: PathFn) => void }
const lazy = (): Lazy => {
  let cur: PathFn = () => ({ p: { x: 0, y: -4000 }, ang: 0 });
  return { path: (u) => cur(u), set: (p) => { cur = p; } };
};

/** A short arc from one point to another (splash hops): out of the first target, up a little, down onto the second. */
const arcPath = (a: Pt, b: Pt, hump: number): PathFn => {
  const at = (u: number): Pt => ({ x: mix(a, b, u).x, y: mix(a, b, u).y + hump * Math.sin(Math.PI * u) });
  return (u) => {
    const q0 = at(clamp(u - 0.01, 0, 1));
    const q1 = at(clamp(u + 0.01, 0, 1));
    return { p: at(u), ang: angleOf(q0, q1) };
  };
};

/** Flight time of a shot: 0.18 s up close to 0.35 s across the whole board. */
const flightSecs = (a: Pt, b: Pt): number => clamp(0.15 + 0.045 * (dist(a, b) / W), 0.18, 0.35);

/** Accelerating flight curve: starts slow, ends fast. */
const accel = (t: number): number => 0.2 * t + 0.8 * t * t;
/** R: a long ease-in. */
const easeIn = (t: number): number => 0.1 * t + 0.9 * t * t * t;

// ---- fading copies dropped along a path ----

interface CopyOpts {
  n: number;
  s: number;
  /** Seconds a copy lives after the flight passes its spot. */
  life: number;
  a: number;
  /** Added to the heading (painted vertical pieces: -90 deg). */
  rot?: number;
  /** Px behind the path point (along the heading) the copy sits, at scale 1. */
  lag?: number;
  u0?: number;
  u1?: number;
  /** Frames to cycle through (particles). */
  frames?: number;
  /** Free particles: random spin and drift instead of the heading. */
  free?: boolean;
  drift?: number;
  /** Final scale factor over its life (1 = no change). */
  end?: number;
}
interface Copies { set: (u: number, now: number) => void; done: () => void }

const copies = (layer: Layer, skill: string, name: string, path: PathFn, o: CopyOpts): Copies => {
  const u0 = o.u0 ?? 0.05;
  const u1 = o.u1 ?? 0.95;
  const cs = Array.from({ length: o.n }, (_, k) => ({ p: spr(layer, skill, name, o.frames ? k % o.frames : 0), u: u0 + ((u1 - u0) * (k + 0.5)) / o.n, t0: -1, h: hash(k, o.n, 3, o.s * 10) }));
  return {
    set: (u, now) =>
      cs.forEach((c) => {
        if (c.t0 < 0 && u >= c.u) c.t0 = now;
        if (c.t0 < 0) return pose(c.p, { x: 0, y: 0 }, 0, 1, 0);
        const age = clamp((now - c.t0) / o.life, 0, 1);
        const q = path(c.u);
        const at = o.lag ? polar(q.p, q.ang, -o.lag * o.s) : q.p;
        const d = o.drift ?? 0;
        pose(c.p, o.free ? shift(at, (c.h - 0.5) * d * age * 2, -d * 0.5 * age) : at, o.free ? c.h * TAU + (c.h - 0.5) * 6 * age : q.ang + (o.rot ?? 0), o.s * (1 + ((o.end ?? 0.7) - 1) * age), o.a * (1 - age) ** 1.3);
      }),
    done: () => drop(...cs.map((c) => c.p)),
  };
};

const drop = (...ps: Piece[]): void => ps.forEach((p) => p.node.isValid && p.node.destroy());

// ---- a flying shot: one head piece that keeps its size, copies behind it ----

interface Shot { head: Piece; s: number; sy?: number; rot: number; path: PathFn; cs: Copies[]; ghost?: Piece[]; now: number }

const makeShot = (layer: Layer, skill: string, name: string, path: PathFn, s: number, rot: number, cs: Copies[]): Shot => ({ head: spr(layer, skill, name), s, rot, path, cs, now: 0 });

/** Flies the head along its path; `speed` maps flight time 0..1 to path position 0..1. */
const flyShot = async (layer: Layer, sh: Shot, secs: number, speed: (t: number) => number, extra?: (u: number, t: number, q: Bearing) => void): Promise<void> => {
  await over(layer, secs, (t) => {
    const u = speed(t);
    const q = sh.path(u);
    sh.now = t * secs;
    pose(sh.head, q.p, q.ang + sh.rot, sh.s, Math.min(1, t * 12), sh.sy ?? sh.s);
    sh.cs.forEach((c) => c.set(u, sh.now));
    extra?.(u, t, q);
  });
  sh.now = secs;
  sh.cs.forEach((c) => c.set(1, sh.now));
};

/** The head vanishes on the hit; its copies fade out where they are (background). */
const finishShot = (layer: Layer, sh: Shot, fade = 0.3): void => {
  drop(sh.head);
  void over(layer, fade, (t) => sh.cs.forEach((c) => c.set(1, sh.now + t * fade))).then(() => sh.cs.forEach((c) => c.done()));
};

/** Launch flare on her card centre: hides the root of the shot. */
const flare = (layer: Layer, skill: string, name: string, at: Pt, s: number, secs: number): Promise<void> => {
  const f = spr(layer, skill, name);
  return over(layer, secs, (t) => pose(f, at, 0, s * (0.6 + 0.6 * ease.out(t)), Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.05)) * 0.95)).then(() => drop(f));
};

/** A soft piece that blooms on a point (puff, burst): grows, then fades. */
const bloom = (layer: Layer, skill: string, name: string, at: Pt, s0: number, s1: number, secs: number, a = 0.95): Promise<void> => {
  const p = spr(layer, skill, name);
  return over(layer, secs, (t) => pose(p, at, 0, s0 + (s1 - s0) * ease.out(t), a * (1 - smooth(t, 0.35, 1)) * Math.min(1, t * 8))).then(() => drop(p));
};

interface Aim { to: Pt; i: number; splash?: boolean }
/** Hit targets: each hop (with its index for onBeat), else the first engine target (no beats). */
const aimsOf = (ctx: VfxCtx): Aim[] => {
  const hops: Hop[] = ctx.hops ?? [];
  if (hops.length) return hops.map((h, i) => ({ to: h.to, i, splash: h.skillId === "pyrra.splash" }));
  return ctx.to.length ? [{ to: ctx.to[0], i: -1 }] : [];
};
const beat = (ctx: VfxCtx, i: number): void => {
  if (i >= 0) ctx.onBeat?.(i);
};
/** Where the last cannon shell landed (her splash may arrive as its own group right after it, with no main hit of its own). */
let lastMain: { at: Pt; t: number } | null = null;
/** The same unit-sized slot of two aims: the main hit and its splash are told apart by distance. */
const isOther = (a: Pt, b: Pt): boolean => dist(a, b) > 20;
/** A skill borrowed by another hero plays ONE shot. */
const limit = (ctx: VfxCtx, aims: Aim[]): Aim[] => (ctx.hero === "pyrra" ? aims : aims.slice(0, 1));

/** Debug record of every emission root (checked by the corner stills): the root and her card centre. */
const logRoot = (key: string, root: Pt, centre: Pt): void => {
  const g = globalThis as unknown as { __vfxRoots?: { key: string; d: number; root: Pt; centre: Pt }[] };
  (g.__vfxRoots ??= []).push({ key, d: dist(root, centre), root, centre });
};

/** Basic hit strips: last painted frame 179 px (0.70 W) x peak 1.1 x scale = ~0.9 W (basic hits are LIGHT); the cannon boom is 192 px (0.75 W). */
const BASIC_HIT = 1.17;
/** v8: every cannon boom is the painted q/boom2 starburst (4 stages, last frame 1.3 W): peak = 1.3 W x 1.1 x scale. Basic (light tier) ~0.9 W. */
const BOOM_SKILL = "q";
const BASIC_BOOM = 0.85; // v9: burst() scale = target peak W / 1.3 W: basic ~0.9 W
const BASIC_SPLASH = 0.4;

/** The corner of a start: root at her centre, hidden by the flare. */
interface Start { at: Pt; rect: Rect }
const startOf = (ctx: VfxCtx, key: string): Start => {
  const at = centreOf(ctx, ctx.from);
  logRoot(key, at, centreOf(ctx, ctx.from));
  return { at, rect: boardRect(ctx) };
};

// ---- basic rattler: a teal bolt per hit, streaks behind, a hit flash ----

const rattlerBasic = async (ctx: VfxCtx, aims: Aim[]): Promise<void> => {
  const { layer } = ctx;
  const st = startOf(ctx, "basic-rattler");
  // creation order: streaks, then the bolt head (hidden until it leaves), THEN the flare that hides every root
  const lz = aims.map(() => lazy());
  const shots = lz.map((l) => makeShot(layer, "basic", "bolt", l.path, 2.4, -HALF_PI, [copies(layer, "basic", "streak", l.path, { n: 5, s: 2.4, life: 0.16, a: 0.9, rot: -HALF_PI, u0: 0.04, u1: 0.95, end: 0.8 })]));
  void flare(layer, "basic", "mflash", st.at, 1.0, 0.3); // v8: the painted teal muzzle flash with orange flecks
  const jobs = aims.map((aim, k) =>
    (async () => {
      await wait(layer, 0.07 + k * 0.09);
      const c = centreOf(ctx, aim.to);
      const dir = angleOf(st.at, c);
      const path = bentPath(st.at, c);
      lz[k].set(path);
      const sh = shots[k];
      await flyShot(layer, sh, flightSecs(st.at, c), accel);
      finishShot(layer, sh, 0.2);
      beat(ctx, aim.i);
      jolt(layer, aim.to, 2, dir); // LIGHT hit: 2 px shake
      void stripAt(layer, st.rect, "basic", "hit", c, BASIC_HIT, 0.34);
      void bits(layer, "basic", c, 8, { item: "sparks", additive: true, cone: TAU, speed: 190, life: 0.35, gravity: 60, radius: 8, size: 1.3 * 1.6 });
      await wait(layer, 0.05); // hit-stop: 3 frames
    })(),
  );
  await Promise.all(jobs);
  await wait(layer, 0.1);
};

// ---- fire arcs to the splash targets (Drum Cannon) ----

/** Q rattler hits stacked on the target: last hit frame 256 px = 1.0 W x 1.1 x 0.91 = ~1.0 W. */
const Q_HIT = 0.91;

/** Q cannon booms (q/boom2, last frame 1.3 W, strip peak x 1.1): main ~1.2 W, the two splash booms ~0.85 W. */
const Q_MAIN = 1.25; // v9 tune: the starburst stage is narrower than the last frame, so ~1.3 W at its peak needs 1.25 // Q main boom ~1.3 W at its peak
const Q_SPLASH = 0.85; // Q splash ~0.9 W

/** A short fire arc of `trail` puffs from the first target to a splash target, then a puff and a small boom there. */
const splashTo = async (ctx: VfxCtx, st: Start, skill: "basic" | "q", from: Pt, aim: Aim, k: number): Promise<void> => {
  const { layer } = ctx;
  const c = centreOf(ctx, aim.to);
  const path = arcPath(from, c, 0.5 * W);
  const sh = makeShot(layer, skill, "trail", path, 0.8 * k * 1.5, 0, [copies(layer, skill, "trail", path, { n: 6, s: 0.8 * k * 1.5, life: 0.25, a: 0.9, frames: 3, u0: 0.04, u1: 0.95, end: 0.6 })]);
  // the root cap (the small first boom2 flash) is created AFTER the arc's head and trail copies, so it hides where the arc leaves the first boom
  void bloom(layer, BOOM_SKILL, "boom2", from, 0.35 * k, 0.55 * k, 0.25, 0.7);
  await flyShot(layer, sh, 0.22, (t) => t);
  beat(ctx, aim.i);
  jolt(layer, aim.to, skill === "basic" ? 2 : 4 * k, angleOf(from, c));
  // splash boom (the painted starburst): Q ~0.85 W, basic stays small
  void burst(layer, st.rect, BOOM_SKILL, "boom2", c, skill === "q" ? Q_SPLASH : BASIC_SPLASH, 0.5);
  void bits(layer, skill, c, 4, { item: "embers", additive: true, cone: TAU, speed: 120, life: 0.4, gravity: 90, radius: 8, size: 1.1 });
  finishShot(layer, sh, 0.25);
};

// ---- basic cannon: a small shell is lobbed, boom, embers, smoke; splash arcs ----

/** A splash group that arrives alone: fire arcs from where the shell landed (else from her card) to each splashed enemy. */
const splashOnly = async (ctx: VfxCtx, skill: "basic" | "q", aims: Aim[], k: number): Promise<void> => {
  const st = startOf(ctx, `${skill}-splash`);
  const from = lastMain && Date.now() - lastMain.t < 6000 ? lastMain.at : st.at;
  await Promise.all(aims.map(async (aim, n) => { await wait(ctx.layer, n * 0.05); await splashTo(ctx, st, skill, from, aim, k); }));
  await wait(ctx.layer, 0.1);
};

const cannonBasic = async (ctx: VfxCtx, all: Aim[]): Promise<void> => {
  const { layer } = ctx;
  if (!all.some((a) => !a.splash)) return splashOnly(ctx, "basic", all, 1);
  const aims = [...all.filter((a) => !a.splash), ...all.filter((a) => a.splash)];
  const st = startOf(ctx, "basic-cannon");
  const main = aims[0];
  const c = centreOf(ctx, main.to);
  lastMain = { at: c, t: Date.now() };
  const dir = angleOf(st.at, c);
  const path = bentPath(st.at, c, 0.7, 0, 0.35 * W);
  const sh = makeShot(layer, "basic", "shell", path, 1.3, -HALF_PI, [
    copies(layer, "basic", "trail", path, { n: 8, s: 0.9 * 1.3, life: 0.28, a: 0.9, frames: 3, u0: 0.04, u1: 0.95, lag: 18, end: 0.55 }),
    copies(layer, "basic", "smoke", path, { n: 3, s: 0.6 * 1.3, life: 0.35, a: 0.55, frames: 3, free: true, drift: 14, u0: 0.1, u1: 0.9 }),
  ]);
  // makeShot above already created the shell and its trail; the muzzle flare is created last so it covers their root
  void flare(layer, "basic", "mflare", st.at, 1.8, 0.3);
  await wait(layer, 0.08);
  await flyShot(layer, sh, flightSecs(st.at, c) + 0.04, easeIn);
  finishShot(layer, sh, 0.3);
  beat(ctx, main.i);
  jolt(layer, main.to, 2, dir); // LIGHT hit: 2 px shake
  void burst(layer, st.rect, BOOM_SKILL, "boom2", c, BASIC_BOOM, 0.5);
  void bits(layer, "basic", c, 9, { item: "embers", additive: true, cone: TAU, speed: 190, life: 0.45, gravity: 110, radius: 10, size: 1.5 });
  await wait(layer, 0.05); // hit-stop: 3 frames
  // the rest: other hits on the same unit stack as extra flashes, other enemies get a fire arc
  const rest = aims.slice(1);
  await Promise.all(
    rest.map(async (aim, n) => {
      await wait(layer, 0.06 + n * 0.05);
      if (aim.splash || isOther(aim.to, main.to)) return splashTo(ctx, st, "basic", c, aim, 1);
      beat(ctx, aim.i);
      void burst(layer, st.rect, BOOM_SKILL, "boom2", c, 0.4, 0.4);
    }),
  );
  await wait(layer, 0.1);
};

const basic = async (ctx: VfxCtx): Promise<void> => {
  const aims = limit(ctx, aimsOf(ctx));
  if (!aims.length) return;
  if (formOf(ctx) === "cannon") await cannonBasic(ctx, aims);
  else await rattlerBasic(ctx, aims);
};

// ---- Q rattler: three dense volleys, fanned and converging ----

const rattleBurst = async (ctx: VfxCtx, aims: Aim[]): Promise<void> => {
  const { layer } = ctx;
  const st = startOf(ctx, "q-rattler");
  const OFF = [{ x: -0.07 * W, y: -0.03 * W }, { x: 0.05 * W, y: 0.04 * W }, { x: 0.0, y: 0.0 }];
  // v11: a long EVEN column like fx-q-rattler.png (measured: dash ~0.22 W long x ~0.04 W wide, gap ~0.3 W, 6 lanes within +/-6 degrees,
  // converging on the target): every dash is evenly spaced along its lane over the WHOLE path at once and the stream moves toward the target.
  const LANES = 7;
  const PER = 5; // v11 tune: dash 0.22 W + gap ~0.3 W = one dash per ~0.5 W, 5 per lane over ~2.4 W
  const DASH_L = 0.22 * W;
  const DASH_W = 0.09 * W; // v11 tune: 0.04 W of the bolt piece read as a hairline at board size (its painted core is thin)
  const bf = ITEMS.get("q/bolt")?.[0];
  const sy = bf ? DASH_L / (bf.h * bf.k * K) : 1.7;
  const sx = bf ? DASH_W / (bf.w * bf.k * K) : 0.5;
  const jobs = aims.map((aim, k) =>
    (async () => {
      await wait(layer, k * 0.11);
      const c = centreOf(ctx, aim.to);
      const dir = angleOf(st.at, c);
      const o = OFF[k % OFF.length];
      const D = dist(st.at, c);
      const side = polar({ x: 0, y: 0 }, dir + HALF_PI, 1);
      // lane i: a straight line from her card toward the target; its offset is 0.4 W at her card and shrinks to 0 at the target (+/-6 degrees)
      const lanePos = (i: number, u: number): Pt => {
        const off = ((i - (LANES - 1) / 2) / ((LANES - 1) / 2)) * 0.4 * W * (1 - u);
        return { x: st.at.x + (c.x - st.at.x) * u + side.x * off, y: st.at.y + (c.y - st.at.y) * u + side.y * off };
      };
      // dashes: the head + a faint additive glow copy (<= 0.2) so they read teal, not white
      const ds = Array.from({ length: LANES * PER }, (_, n) => ({ lane: Math.floor(n / PER), j: n % PER, h: spr(layer, "q", "bolt"), g: spr(layer, "q", "bolt", 0, true) }));
      // creation order = draw order: the muzzle burst is created AFTER the dashes, so it covers their roots
      void flare(layer, "q", "muzzle", st.at, 0.85, 0.35);
      const T = flightSecs(st.at, c) * 1.6; // how long one dash takes from her card to the target
      const LIFE = T + 0.3;
      const hitJob = (async () => {
        await wait(layer, T * 0.55);
        beat(ctx, aim.i);
        jolt(layer, aim.to, 6, dir);
        void stripAt(layer, st.rect, "q", "hit", shift(c, o.x, o.y), Q_HIT, 0.36);
        void bits(layer, "q", c, 10, { item: "sparks", additive: true, cone: TAU, speed: 220, life: 0.4, gravity: 60, radius: 12, size: 1.8 });
      })();
      await over(layer, LIFE, (t) => {
        const now = t * LIFE;
        ds.forEach(({ lane, j, h, g }) => {
          // staggered per lane so the dashes of neighbouring lanes do not line up
          const u = (((j + (lane % 2) * 0.5) / PER + now / T) % 1 + 1) % 1;
          const q = lanePos(lane, u);
          const q2 = lanePos(lane, Math.min(1, u + 0.02));
          const ang = Math.atan2(q2.y - q.y, q2.x - q.x) - HALF_PI;
          const a = smooth(u, 0, 0.06) * (1 - smooth(u, 0.9, 1)) * smooth(now, 0, 0.04) * (1 - smooth(now, LIFE - 0.18, LIFE));
          pose(h, q, ang, sx, a, sy);
          pose(g, q, ang, sx * 2.2, a * 0.2, sy * 1.15);
        });
      });
      await hitJob;
      drop(...ds.flatMap((d) => [d.h, d.g]));
      await wait(layer, 0.07);
    })(),
  );
  await Promise.all(jobs);
  await wait(layer, 0.1);
};

// ---- Q cannon: a big shell with a thick trail slams, big boom; splash arcs ----

const drumShell = async (ctx: VfxCtx, all: Aim[]): Promise<void> => {
  const { layer } = ctx;
  if (!all.some((a) => !a.splash)) return splashOnly(ctx, "q", all, 1.6 / 1.5 * 0.9);
  const aims = [...all.filter((a) => !a.splash), ...all.filter((a) => a.splash)];
  const st = startOf(ctx, "q-cannon");
  const main = aims[0];
  const c = centreOf(ctx, main.to);
  lastMain = { at: c, t: Date.now() };
  const dir = angleOf(st.at, c);
  const path = bentPath(st.at, c, 0.75, 0, 0.3 * W);
  const sh = makeShot(layer, "q", "shell", path, 1.3, -HALF_PI, [
    copies(layer, "q", "trail", path, { n: 12, s: 1.3, life: 0.32, a: 0.95, frames: 3, u0: 0.03, u1: 0.96, lag: 22, end: 0.55 }),
    copies(layer, "q", "shell", path, { n: 3, s: 1.3, life: 0.14, a: 0.35, rot: -HALF_PI, u0: 0.1, u1: 0.9, end: 1 }),
    copies(layer, "q", "smoke", path, { n: 4, s: 0.9, life: 0.4, a: 0.55, frames: 3, free: true, drift: 18, u0: 0.1, u1: 0.9 }),
  ]);
  // makeShot above already created the shell and its trail/smoke; the muzzle flare is created last so it covers their root
  void flare(layer, "q", "mflare", st.at, 2.0, 0.4);
  await wait(layer, 0.14);
  await flyShot(layer, sh, flightSecs(st.at, c) + 0.06, easeIn);
  finishShot(layer, sh, 0.35);
  beat(ctx, main.i);
  jolt(layer, main.to, 9, dir);
  void burst(layer, st.rect, BOOM_SKILL, "boom2", c, Q_MAIN, 0.65);
  void tendrils(layer, st.rect, c); // v10: created after the boom so the flame whips draw over it
  void bits(layer, "q", c, 14, { item: "embers", additive: true, cone: TAU, speed: 230, life: 0.5, gravity: 120, radius: 14, size: 1.3 * 1.5 });
  await wait(layer, 0.08); // hit-stop
  const rest = aims.slice(1);
  await Promise.all(
    rest.map(async (aim, n) => {
      await wait(layer, 0.08 + n * 0.05);
      if (aim.splash || isOther(aim.to, main.to)) return splashTo(ctx, st, "q", c, aim, 1.6 / 1.5 * 0.9);
      beat(ctx, aim.i);
      void burst(layer, st.rect, BOOM_SKILL, "boom2", c, 0.4, 0.4);
    }),
  );
  await wait(layer, 0.15);
};

const qSkill = async (ctx: VfxCtx): Promise<void> => {
  const aims = aimsOf(ctx);
  if (!aims.length) return;
  if (formOf(ctx) === "cannon") await drumShell(ctx, aims);
  else await rattleBurst(ctx, limit(ctx, aims));
};

// ---- E: Double Barrel: ring + flare on her card, a tiled beam to the attacker, burst on the attacker ----

let ringAt = -1e9;

const doubleBarrel = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const hops: Hop[] = ctx.hops ?? [];
  // the E link guards her (its hop lands on her own card); the foe hop is the shooter she answers
  // the shooter: any hop end or target that is not her own slot, the one on the other row first
  const cands: Pt[] = [...hops.map((h) => h.to), ...hops.map((h) => h.from), ...ctx.to].filter((p) => isOther(p, ctx.from));
  const foe: Pt | undefined = cands.find((p) => Math.sign(p.y) !== Math.sign(ctx.from.y)) ?? cands[0];
  const dbg = globalThis as unknown as { __vfxE?: unknown[] };
  (dbg.__vfxE ??= []).push({ from: ctx.from, to: ctx.to, hops: hops.map((h) => [h.from, h.to, h.kind]), foe: foe ?? null });
  const st = startOf(ctx, "e");
  const done = new Set<number>();
  const beatAll = (): void => hops.forEach((_, i) => { if (!done.has(i)) { done.add(i); ctx.onBeat?.(i); } });
  // exactly one ring + flare per answer: the guard play and the shot-back play may both come
  const again = Date.now() - ringAt < 1500;
  ringAt = Date.now();
  const end = foe ? centreOf(ctx, foe) : st.at;
  const dir = angleOf(st.at, end);
  const D = dist(st.at, end);
  const frame = ITEMS.get("e/beam")?.[0];
  const G = 1.2;
  const L = (frame ? frame.h * frame.k * K : 99) * G;
  const n = Math.max(1, Math.ceil(D / L));
  const centreAt = (i: number): Pt => polar(st.at, dir, D < L ? D / 2 : Math.min(i * L + L / 2, D - L / 2));
  // CREATION ORDER = DRAW ORDER: beam tiles first, then the travelling glow head, then the start cap (ring + flare) over the beam's root,
  // then the burst over its end. All of them are created hidden up front.
  const tiles = foe ? Array.from({ length: n }, () => spr(layer, "e", "beam")) : [];
  const head = foe ? spr(layer, "e", "flare", 0, true) : null;
  const ring = spr(layer, "e", "bubble"); // v8: the round teal shield bubble (was the flat ring)
  const cap = spr(layer, "e", "flare");
  const burst = foe ? spr(layer, "e", "burst") : null;
  const ra = again ? 0 : 1;
  await over(layer, 0.18, (t) => {
    pose(ring, st.at, 0, 0.55 + 0.45 * ease.out(t), Math.min(1, t * 5) * 0.95 * ra);
    pose(cap, st.at, 0, 0.6 + 0.6 * ease.out(t), Math.min(1, t * 4) * (again && foe ? 0.7 : ra));
  });
  if (!foe || !head || !burst) {
    beatAll();
    jolt(layer, ctx.from, 4, HALF_PI);
    await over(layer, 0.3, (t) => {
      pose(ring, st.at, 0, 1.0 + 0.15 * t, 0.95 * (1 - smooth(t, 0.3, 1)));
      pose(cap, st.at, 0, 1.2, 1 - smooth(t, 0.2, 1));
    });
    drop(ring, cap, ...tiles, ...(head ? [head] : []), ...(burst ? [burst] : []));
    return;
  }
  // the whole tiled beam fades in together (0.08 s, no per-tile front); a soft glow head runs from her centre to the shooter in 0.1 s,
  // so the leading edge is soft. Its start sits under the cap, its end under the burst.
  const BW = 1.6; // v10: the beam is stretched ACROSS its width (the tile is a soft glow, so it stays clean): core ~0.1 W, glow ~0.5 W like fx-e.png
  const poseTiles = (a: number): void => tiles.forEach((p, i) => pose(p, centreAt(i), dir - HALF_PI, BW, a, G));
  await over(layer, 0.1, (t) => {
    poseTiles(clamp(t / 0.8, 0, 1));
    pose(head, mix(st.at, end, ease.out(t)), 0, 0.8, 0.9);
    pose(cap, st.at, 0, 1.2, 1);
    pose(ring, st.at, 0, 1.0, 0.95);
  });
  poseTiles(1);
  // end cap and blocked hit: the glow head fades out under where the burst blooms
  await over(layer, 0.07, (t) => {
    pose(head, end, 0, 0.8 + 0.3 * t, 0.9 * (1 - t));
  });
  beatAll();
  jolt(layer, foe, 6, dir);
  void bits(layer, "e", end, 8, { item: "sparks", additive: true, cone: TAU, speed: 190, life: 0.4, gravity: 60, radius: 10, size: 1.3 });
  const hold = 0.15;
  const fade = 0.25;
  await over(layer, hold + fade, (t) => {
    const k = t * (hold + fade);
    const a = 1 - smooth(k, hold, hold + fade);
    poseTiles(a);
    pose(burst, slide(st.rect, end, 0.6 * W, 0.6 * W), 0, 1.0 + 0.3 * ease.out(Math.min(1, k * 5)), a * Math.min(1, k / 0.04));
    pose(cap, st.at, 0, 1.2, a);
    pose(ring, st.at, 0, 1.0 + 0.1 * t, a * 0.95);
  });
  drop(ring, cap, burst, head, ...tiles);
};

// ---- P: Frenzy: orange and teal wisps rise up the card and close, a pop with a bubble, flecks (once per action) ----

let frenzyBusy = false;
let frenzyEnded = -1e9;

const frenzy = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const beats = (): void => ctx.hops?.forEach((_, i) => ctx.onBeat?.(i));
  // several procs of one action are one play: a play that runs (or just ended) swallows the next call
  if (frenzyBusy || Date.now() - frenzyEnded < 700) return beats();
  frenzyBusy = true;
  try {
    const at = centreOf(ctx, ctx.from);
    logRoot("p", at, centreOf(ctx, ctx.from));
    const wo = spr(layer, "p", "wisp-o");
    const wt = spr(layer, "p", "wisp-t");
    // 0.35 s: they start low at the card's sides, S-curve up, and close on its centre
    await over(layer, 0.35, (t) => {
      const e = ease.out(t);
      const sway = Math.sin(t * TAU) * 0.06 * W;
      const a = Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.05)) * 0.95;
      const y = at.y - 0.3 * W + 0.3 * W * e; // v10 tune: the swirl is centred on her card (was 3 W tall, hanging below it)
      pose(wo, { x: at.x - (0.45 - 0.12 * e) * W + sway, y }, 0, 2.8 * (1 - 0.05 * e), a, 2.0 * (1 - 0.05 * e)); // v10: swirl ~1.9 W wide, ~1.4 W tall around her card (fx-p.png)
      pose(wt, { x: at.x + (0.45 - 0.12 * e) * W - sway, y }, 0, 2.8 * (1 - 0.05 * e), a, 2.0 * (1 - 0.05 * e));
    });
    drop(wo, wt);
    beats();
    // v8: the painted core burst (orange + teal starburst with the pink bubble-gum pop, 3 stages) on her card centre, then flecks
    void bits(layer, "p", at, 12, { item: "flecks", additive: true, cone: TAU, speed: 220, life: 0.55, gravity: 40, radius: 12, size: 1.3 * 1.5 });
    await burst(layer, boardRect(ctx), "p", "core", at, 1.1, 0.6);
  } finally {
    frenzyBusy = false;
    frenzyEnded = Date.now();
  }
};

// ---- R: Grand Finale: a rocket launches straight up, bends onto the target, a fire mushroom ----

/** R: mush scale (2.2 W at peak); the splash boom on every other enemy (cannon form), ~1.1 W. */
const MUSH = 0.95; // v9: true scale of the last frame at peak (2.0 W x 1.25 = 2.5 W), reached by 35% of the life
const R_SPLASH = 1.0; // R splash ~1.1 W

const grandFinale = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const aims = aimsOf(ctx);
  if (!aims.length) return;
  const main = aims[0];
  const cannon = formOf(ctx) === "cannon";
  const st = startOf(ctx, "r");
  const c = centreOf(ctx, main.to);
  const path = bentPath(st.at, c, 0.7);
  const rocketF = ITEMS.get("r/rocket")?.[0];
  const exF = ITEMS.get("r/exhaust")?.[0];
  const RH = (rocketF ? rocketF.h * rocketF.k : 221) * K * 1.2;
  const EH = (exF ? exF.h * exF.k : 338) * K * 1.2;
  const GR = 1.2;
  // creation order: exhaust flame (under the rocket body), trail/smoke copies, the rocket head, THEN the launch flare over their roots
  const exhaust = spr(layer, "r", "exhaust");
  const sh = makeShot(layer, "r", "rocket", path, GR, -HALF_PI, [
    copies(layer, "r", "trail", path, { n: 9, s: 1.2, life: 0.34, a: 0.9, frames: 3, u0: 0.03, u1: 0.96, lag: 40, end: 0.5 }),
    copies(layer, "r", "smoke", path, { n: 6, s: 0.96, life: 0.5, a: 0.28, frames: 2, free: true, drift: 20, u0: 0.05, u1: 0.92 }),
  ]);
  // gather: the launch flare on her centre, the rocket stands on it
  const f = flare(layer, "r", "mflare", st.at, 1.0, 0.55);
  const q0 = path(0);
  await over(layer, 0.16, (t) => {
    pose(sh.head, q0.p, q0.ang - HALF_PI, GR * (0.8 + 0.2 * ease.out(t)), Math.min(1, t * 6));
    const nozzle = polar(q0.p, q0.ang, -RH * 0.4);
    pose(exhaust, polar(nozzle, q0.ang, -EH / 2 * 0.5), q0.ang - HALF_PI, 0.5 * GR, 0.5 * t);
  });
  const secs = clamp(flightSecs(st.at, c) + 0.1, 0.4, 0.5);
  await flyShot(layer, sh, secs, easeIn, (u, t, q) => {
    // the exhaust root sits tucked under the nozzle, drawn UNDER the rocket body (created first)
    const nozzle = polar(q.p, q.ang, -RH * 0.4);
    const s = 0.5 + 0.5 * Math.min(1, t * 4);
    pose(exhaust, polar(nozzle, q.ang, -(EH * s) / 2), q.ang - HALF_PI, s * GR, 0.95);
  });
  drop(exhaust);
  const dir = angleOf(st.at, c);
  // v8: the explosion starts as the rocket touches; the rocket stays visible, diving into it, and fades only in the first 0.1 s of the explosion
  const tip = path(1);
  void over(layer, 0.4, (t) => sh.cs.forEach((cp) => cp.set(1, sh.now + t * 0.4))).then(() => sh.cs.forEach((cp) => cp.done()));
  drop(sh.head);
  beat(ctx, main.i);
  jolt(layer, main.to, 8, dir, 0.3);
  // the mushroom (r/mush2, last frame 2.0 W) x strip peak 1.1 x scale 1.14 = ~2.5 W wide and tall (mockup fx-r.png)
  void burst(layer, st.rect, "r", "mush2", c, MUSH, 1.1);
  // the rocket (a fresh piece, created AFTER the explosion's pieces so it draws over them) fades out in the first 0.1 s of the explosion
  const dive = spr(layer, "r", "rocket");
  void over(layer, 0.1, (t) => pose(dive, tip.p, tip.ang - HALF_PI, GR, 1 - t)).then(() => drop(dive));
  // the shock ring lies flat on the target, the teal spray rises
  const shock = spr(layer, "r", "shock");
  const sc = slide(st.rect, shift(c, 0, -0.2 * W), 1.2 * W, 0.45 * W);
  void over(layer, 0.45, (t) => pose(shock, sc, 0, 0.45 + 0.47 * ease.out(t), // piece 666 px = 2.6 W: end scale 0.92 = ~2.4 W
    (1 - smooth(t, 0.3, 1)) * Math.min(1, t * 8) * 0.95)).then(() => drop(shock));
  const spray = spr(layer, "r", "tspray");
  const pc = slide(st.rect, shift(c, 0, 0.1 * W), 0.6 * W, 0.4 * W);
  void over(layer, 0.5, (t) => pose(spray, shift(pc, 0, 0.25 * W * ease.out(t)), 0, 0.7 + 0.3 * ease.out(t), (1 - smooth(t, 0.3, 1)) * Math.min(1, t * 8))).then(() => drop(spray));
  void bits(layer, "r", c, 18, { item: "embers", additive: true, cone: TAU, speed: 240, life: 0.6, gravity: 120, radius: 16, size: 1.4 });
  void f;
  await wait(layer, 0.12); // hit-stop
  const rest = aims.slice(1);
  // the cannon form: every other enemy gets a boom on its card, staggered 0.05 s; the rattler has no splash (its extra hits just land)
  await Promise.all(
    rest.map(async (aim, n) => {
      await wait(layer, 0.08 + n * 0.05);
      if (cannon && isOther(aim.to, main.to)) {
        const p = centreOf(ctx, aim.to);
        beat(ctx, aim.i);
        jolt(layer, aim.to, 6, angleOf(c, p));
        void burst(layer, st.rect, BOOM_SKILL, "boom2", p, R_SPLASH, 0.55); // q/boom2 last frame 1.3 W x 1.1 x 0.78 = ~1.1 W
        void bits(layer, "r", p, 6, { item: "embers", additive: true, cone: TAU, speed: 170, life: 0.45, gravity: 110, radius: 10, size: 1.2 });
      } else beat(ctx, aim.i);
    }),
  );
  await wait(layer, 0.3);
};

defineVariant("pyrra-lead", "pyrra", "pyrra-lead · đạn bay thật từ tâm thẻ, hai súng (teal/cam), nội tại bong bóng, laser xếp ngói (painted sheets 2026-12-04)", () => {
  KIT.loadSheets();
  registerSkillVfx(basicKey("pyrra"), basic, "Đánh thường");
  registerSkillVfx(skillKey("pyrra", "p"), frenzy, "Nội tại (Điên)");
  registerSkillVfx(skillKey("pyrra", "q"), qSkill, "Rattle Burst / Drum Shell (Q)");
  registerSkillVfx(skillKey("pyrra", "e"), doubleBarrel, "Double Barrel (E)");
  registerSkillVfx("pyrra_reflect", doubleBarrel, "Bắn trả (E)");
  defineReactions({ "pyrra.e": "pyrra_reflect" });
  registerSkillVfx(skillKey("pyrra", "r"), grandFinale, "Grand Finale (R)");
  defineStackReactions({ "pyrra.frenzy": skillKey("pyrra", "p") });
});
