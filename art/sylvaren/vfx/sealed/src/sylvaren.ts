// Variant "sylvaren" (painted sheets, lead 2026-12-04; optimize round 2026-12-06 "syl-opt-r1"): sylvaren-lead · tên bay thật, dấu tên nở mầm, bẫy thòng lọng.
// 2026-12-06: arrows are painted TIPS only (tip-basic / tip-q / tip-r / tip-p: steel head + short shaft dissolving into wind, owner
// rule "never the whole weapon"); the flare is repainted with a lime-yellow core; P has its own sprouting burst (pburst); R lands
// with its own rburst; every strip runs with hot 0 (no white-hot twin); marks / numbers show after the burst.
// Sylvaren is a RANGED marksman: arrows really fly. Every emission leaves the CENTRE of his card (first segment straight up,
// unrotated), then bends onto the target (bentPath). Arrow = head + trail: the painted arrow keeps ONE size, its TIP rides the path,
// rotation = heading; behind it fading copies of the painted streak (Q: also vine, leaves, twigs). Distance changes flight time only.
// Code only moves, scales, rotates, fades and repeats the painted pieces of resources/vfx/sylvaren/<skill>-1-spritesheet.
// Keys: basic, P, Q, E, R, the move trail and sylvaren_mark (one wave of marks detonating on one enemy slot: the same bloom as P).
import { angleOf, clamp, dist, drop, ease, hash, makeKit, mix, over, polar, pose, shift, smooth, TAU, wait, type Layer, type Piece } from "./sheetkit";
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import { registerMoveTrail, type TrailMaker } from "../swap";
import type { Hop, Pt, VfxCtx } from "../types";
import { defineVariant } from "./index";
import "../scenarios/sylvaren";

const KIT = makeKit("vfx/sylvaren", ["basic", "p", "q", "e", "r"]);
const { ITEMS, K, W, spr, strip, bits, centreOf, jolt } = KIT;

/** Half the painted length of an item (they lie horizontal, point RIGHT): the tip sits this far right of the centre. */
const halfOf = (skill: string, name: string): number => ((ITEMS.get(`${skill}/${name}`)?.[0]?.w ?? 154) * K) / 2;
/** Arrow TIP pieces per slot (owner: never the whole weapon). */
const TIP: Record<string, string> = { basic: "tip-basic", q: "tip-q", r: "tip-r", p: "tip-p" };
/** The painted streak (333 px, bright at its RIGHT end): its bright end is 166 px right of its centre. */
const STREAK_HALF = 166 * K;
const DEG = Math.PI / 180;
/** Tips are painted at their true size: no extra scale. */
const AK = 1;

const has = (skill: string, name: string): boolean => ITEMS.has(`${skill}/${name}`);

/** Puts an arrow-like piece with its TIP on `tip`, pointing along `ang`. */
const tipPose = (p: Piece, tip: Pt, ang: number, s: number, a: number, half: number): void => pose(p, polar(tip, ang, -half * s), ang, s, a);
/** The aura-wrap (246 px) lies over the arrow with the same tip anchor, rotation and scale. */
const WRAP_HALF = 123 * K;
/** The aura-trail stream (159 px, bright at its RIGHT end). */
const TRAIL_HALF = 79 * K;

interface Bearing { p: Pt; ang: number }
type PathFn = (u: number) => Bearing;

/** Real board rectangle: the min/max of all ten card centres, plus 0.75 W (never assume the board is centred at x = 0). */
const boardRect = (ctx: VfxCtx): { x0: number; x1: number; y0: number; y1: number } => {
  const pts = [...ctx.rows.ally, ...ctx.rows.foe].map((p) => centreOf(ctx, p));
  return {
    x0: Math.min(...pts.map((p) => p.x)) - 0.75 * W,
    x1: Math.max(...pts.map((p) => p.x)) + 0.75 * W,
    y0: Math.min(...pts.map((p) => p.y)) - 0.75 * W,
    y1: Math.max(...pts.map((p) => p.y)) + 0.75 * W,
  };
};

/** Leaves the caster centre straight toward the other row (unrotated launch), then bends onto the target (quadratic, control above the caster). */
const bentPath = (a: Pt, b: Pt, lift = 0.4): PathFn => {
  if (Math.abs(b.y - a.y) < 1) {
    const ang = angleOf(a, b);
    return (u) => ({ p: mix(a, b, u), ang });
  }
  const c1 = { x: a.x, y: a.y + lift * (b.y - a.y) };
  return (u) => {
    const v = 1 - u;
    const p = { x: v * v * a.x + 2 * u * v * c1.x + u * u * b.x, y: v * v * a.y + 2 * u * v * c1.y + u * u * b.y };
    const d = { x: 2 * v * (c1.x - a.x) + 2 * u * (b.x - c1.x), y: 2 * v * (c1.y - a.y) + 2 * u * (b.y - c1.y) };
    return { p, ang: Math.atan2(d.y, d.x) };
  };
};

/**
 * R v4 (owner 2026-12-05: one separate arc per lane, no overlap, from the card centre, clear of ally cards). Each lane distance has ONE
 * painted ray (rarc-d0 / d1 / d2, art/sylvaren/vfx/_work/arcs2) and its arrows fly the SAME cubic, in board units with the caster
 * centre at the origin, y up, enemy row at +342, lane step 210: P0 = 0, P1 = c1, P2 = c2, P3 = (dx, 342). The rays fan out from the
 * centre with no shared trunk (d0 straight up, d1 / d2 leaning out), pass between the rows and never cross a card that is not the
 * target (checked by arcs2/check.py). y is scaled by the real row distance / 342, x mirrored to the left; lanes past 2 stretch d2.
 */
const RARC: Record<number, { dx: number; c1: Pt; c2: Pt; w: number; h: number; root: Pt }> = {
  0: { dx: 0, c1: { x: -20, y: 120 }, c2: { x: -20, y: 230 }, w: 154, h: 825, root: { x: 101.5, y: 819.9 } },
  1: { dx: 210, c1: { x: 30, y: 160 }, c2: { x: 140, y: 300 }, w: 514, h: 836, root: { x: 8.8, y: 822.1 } },
  2: { dx: 420, c1: { x: 80, y: 150 }, c2: { x: 310, y: 250 }, w: 967, h: 796, root: { x: 7.7, y: 793.4 } },
};

const volleyGeo = (a: Pt, b: Pt): { d: number; sx: number; sy: number } => {
  const dx = b.x - a.x;
  const d = Math.min(2, Math.round(Math.abs(dx) / 210));
  const sgn = dx < 0 ? -1 : 1;
  return { d, sx: d === 0 ? 1 : (sgn * Math.abs(dx)) / RARC[d].dx, sy: (b.y - a.y) / 342 };
};

const volleyPath = (a: Pt, b: Pt): PathFn => {
  const { d, sx, sy } = volleyGeo(a, b);
  const g = RARC[d];
  const p1 = { x: a.x + g.c1.x * sx, y: a.y + g.c1.y * sy };
  const p2 = { x: a.x + g.c2.x * sx, y: a.y + g.c2.y * sy };
  return (u) => {
    const v = 1 - u;
    const p = {
      x: v ** 3 * a.x + 3 * v * v * u * p1.x + 3 * v * u * u * p2.x + u ** 3 * b.x,
      y: v ** 3 * a.y + 3 * v * v * u * p1.y + 3 * v * u * u * p2.y + u ** 3 * b.y,
    };
    const dd = {
      x: 3 * v * v * (p1.x - a.x) + 6 * v * u * (p2.x - p1.x) + 3 * u * u * (b.x - p2.x),
      y: 3 * v * v * (p1.y - a.y) + 6 * v * u * (p2.y - p1.y) + 3 * u * u * (b.y - p2.y),
    };
    return { p, ang: Math.atan2(dd.y, dd.x) };
  };
};

// ---- fading copies dropped along a path ----

interface CopyOpts {
  n: number;
  s: number;
  /** Seconds a copy lives after the flight passes its spot. */
  life: number;
  a: number;
  /** Anchor the painted piece's bright END (half length in game units at scale 1) on the spot instead of its centre. */
  end?: number;
  u0?: number;
  u1?: number;
  /** Frames to cycle through (particles), drifting and spinning freely. */
  frames?: number;
  drift?: number;
  /** y-scale factor (thicker streams). */
  thick?: number;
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
        const at = o.end ? polar(q.p, q.ang, -o.end * o.s) : q.p;
        const d = o.drift ?? 0;
        const free = o.frames !== undefined;
        pose(c.p, shift(at, (c.h - 0.5) * d * age * 2, -d * 0.5 * age), free ? c.h * TAU + (c.h - 0.5) * 6 * age : q.ang, o.s * (free ? 1 - 0.3 * age : 1), o.a * (1 - age) ** 1.3, o.s * (free ? 1 - 0.3 * age : 1) * (o.thick ?? 1));
      }),
    done: () => drop(...cs.map((c) => c.p)),
  };
};

// ---- a flying arrow ----

interface Shot { arrow: Piece; half: number; wrap: Piece; wrap2: Piece | null; thick: number; hold: boolean; s: number; path: PathFn; cs: Copies[]; now: number }

/** `fat` draws the wind wrap thicker (y x1.6) with a second, fainter copy half a length back; `hold` keeps the trail copies at full strength until contact. */
const makeShot = (layer: Layer, skill: string, name: string, path: PathFn, s: number, cs: Copies[], o: { fat?: boolean; hold?: boolean } = {}): Shot => {
  // creation order = draw order: the wind (wrap2, wrap) first, the steel tip last, on top
  const wrap2 = o.fat ? spr(layer, skill, "aura-wrap") : null;
  const wrap = spr(layer, skill, "aura-wrap");
  return { arrow: spr(layer, skill, name), half: halfOf(skill, name), wrap, wrap2, thick: o.fat ? 1.6 : 1, hold: !!o.hold, s: s * AK, path, cs, now: 0 };
};
/** Poses the arrow and the aura-wrap over it. */
const poseShot = (sh: Shot, tip: Pt, ang: number, s: number, a: number): void => {
  // the wind wrap starts just behind the steel head and streams back (it is light, drawn under the tip: created first)
  const ws = s * 0.8;
  pose(sh.wrap, polar(tip, ang, -sh.half * s * 0.5 - WRAP_HALF * ws), ang, ws, a * 0.9, ws * sh.thick);
  if (sh.wrap2) pose(sh.wrap2, polar(tip, ang, -sh.half * s * 0.5 - 2 * WRAP_HALF * ws), ang, ws, a * 0.55, ws * sh.thick);
  tipPose(sh.arrow, tip, ang, s, a, sh.half);
};

/** Flies the arrow's tip along its path; `speed` maps flight time 0..1 to path position 0..1. */
const flyShot = async (layer: Layer, sh: Shot, secs: number, speed: (t: number) => number): Promise<void> => {
  await over(layer, secs, (t) => {
    const u = speed(t);
    const q = sh.path(u);
    sh.now = t * secs;
    poseShot(sh, q.p, q.ang, sh.s, Math.min(1, t * 10));
    sh.cs.forEach((c) => c.set(u, sh.hold ? 0 : sh.now));
  });
  sh.now = secs;
  const q = sh.path(1);
  poseShot(sh, q.p, q.ang, sh.s, 1);
  sh.cs.forEach((c) => c.set(1, sh.hold ? 0 : sh.now));
};

/** The stuck arrow quivers a moment, holds, then fades with its trail. */
const stickShot = async (layer: Layer, sh: Shot, hold: number, fade: number, quiver = 0.15): Promise<void> => {
  const T = hold + fade;
  const q = sh.path(1);
  await over(layer, T, (t) => {
    const k = t * T;
    const wob = k < quiver ? Math.sin(k * 130) * 0.06 * (1 - k / quiver) : 0;
    poseShot(sh, q.p, q.ang + wob, sh.s, 1 - smooth(k, hold, T));
    sh.cs.forEach((c) => c.set(1, sh.hold ? k : sh.now + k));
  });
  drop(sh.arrow, sh.wrap);
  if (sh.wrap2) drop(sh.wrap2);
  sh.cs.forEach((c) => c.done());
};

/** Accelerating flight curve: starts slow, ends fast. */
const accel = (t: number): number => 0.2 * t + 0.8 * t * t;

/** Small launch flare on his card centre: hides the root of the arrow. */
const flare = (layer: Layer, skill: string, at: Pt, s: number, secs: number): Promise<void> => {
  const f = spr(layer, skill, "flare");
  return over(layer, secs, (t) => pose(f, at, 0, s * (0.6 + 0.6 * ease.out(t)), Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.05)) * 0.95)).then(() => drop(f));
};

interface Aim { to: Pt; i: number }
/** Hit targets: each hop (with its index for onBeat), else the first engine target (no beats). */
const aimsOf = (ctx: VfxCtx): Aim[] => {
  const hops: Hop[] = ctx.hops ?? [];
  if (hops.length) return hops.map((h, i) => ({ to: h.to, i }));
  return ctx.to.length ? [{ to: ctx.to[0], i: -1 }] : [];
};
const beat = (ctx: VfxCtx, i: number): void => {
  if (i >= 0) ctx.onBeat?.(i);
};
const leavesAt = (layer: Layer, at: Pt, n: number, speed = 150): Promise<void> =>
  bits(layer, "basic", at, n, { item: "leaves", additive: false, cone: TAU, speed, life: 0.5, gravity: 70, radius: 12, size: 1.7 });

/** A round wind-and-leaf puff: grows and fades where it is put. */
const puff = (layer: Layer, skill: string, at: Pt, s: number, secs = 0.4): Promise<void> => {
  const p = spr(layer, skill, "aura-puff");
  return over(layer, secs, (t) => pose(p, at, t * 0.8, s * (0.55 + 0.65 * ease.out(t)), Math.min(1, t * 8) * (1 - smooth(t, 0.4, 1)))).then(() => drop(p));
};

/** Aura-trail (tapering wind stream) copies dropped behind a flying arrow. */
const windTrail = (layer: Layer, skill: string, path: PathFn, n: number, s: number, life = 0.3, thick = 1, a = 0.95): Copies =>
  copies(layer, skill, "aura-trail", path, { n, s, life, a, end: TRAIL_HALF, u0: 0.04, u1: 0.97, thick });

// ---- basic: a small arrow TIP with its wind flies and lands with a small lime glint (LIGHT); the mark is card UI, after it ----

const basic = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  for (const aim of aimsOf(ctx)) {
    // positions are read now, from the current cards (targets follow the unit)
    const start = centreOf(ctx, ctx.from);
    const c = centreOf(ctx, aim.to);
    const path = bentPath(start, c);
    const sh = makeShot(layer, "basic", TIP.basic, path, 1, [
      copies(layer, "basic", "streak", path, { n: 4, s: 1.5, life: 0.3, a: 1, end: STREAK_HALF, u0: 0.08, u1: 0.95 }),
      windTrail(layer, "basic", path, 5, 1.6, 0.3, 1.4),
    ], { fat: true });
    void flare(layer, "basic", start, 1.0, 0.26);
    await flyShot(layer, sh, 0.3, accel);
    // contact: a small lime-yellow glint at the tip (pierce, LIGHT tier), 2 px jolt; the mark icon after it
    const glint = flare(layer, "basic", c, 1.15, 0.26);
    jolt(layer, aim.to, 2, angleOf(start, c));
    await Promise.all([glint, stickShot(layer, sh, 0.05, 0.2, 0.1)]);
    beat(ctx, aim.i);
  }
  await wait(layer, 0.05);
};

// ---- Q: a bigger thorn, thorny vine behind it, lands as a sigil ----

const thornshot = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  for (const aim of aimsOf(ctx)) {
    const start = centreOf(ctx, ctx.from);
    const c = centreOf(ctx, aim.to);
    const dir = dist(start, c) > 1 ? angleOf(start, c) : Math.PI / 2;
    const path = bentPath(start, c, 0.75);
    const S = 1.15;
    const sh = makeShot(layer, "q", TIP.q, path, S, [
      copies(layer, "q", "streak", path, { n: 5, s: 2.0, life: 0.32, a: 1, end: STREAK_HALF, u0: 0.08, u1: 0.95 }),
      windTrail(layer, "q", path, 6, 2.0, 0.35),
      copies(layer, "q", "vine", path, { n: 6, s: 1.5, life: 0.3, a: 0.9, u0: 0.04, u1: 0.9 }),
      copies(layer, "q", "leaves", path, { n: 5, s: 2.2, life: 0.35, a: 0.9, frames: 6, drift: 26 }),
      copies(layer, "q", "twigs", path, { n: 3, s: 2.4, life: 0.3, a: 0.9, frames: 4, drift: 18 }),
    ], { hold: true });
    // gather: the thorn appears at his centre in a flare
    const q0 = path(0);
    const f = flare(layer, "q", start, 1.25, 0.3);
    await over(layer, 0.18, (t) => poseShot(sh, q0.p, q0.ang, S * AK * (0.6 + 0.4 * ease.out(t)), Math.min(1, t * 5)));
    await flyShot(layer, sh, 0.38, accel);
    await wait(layer, 0.067); // hit-stop, 4 frames (MEDIUM)
    jolt(layer, aim.to, 4, dir);
    // the landing: the mockup's big lime thorn starburst (~1 W) round the tip, wind puff, twigs; the mark icon after the burst
    const burst = strip(layer, "q", "qburst", c, { scale: 1.3, secs: 0.6, hot: 0 });
    void flare(layer, "q", c, 1.9, 0.4);
    void puff(layer, "q", c, 1.2, 0.45);
    void bits(layer, "q", c, 6, { item: "twigs", additive: false, cone: TAU, speed: 170, life: 0.45, gravity: 110, radius: 12, size: 2 });
    await Promise.all([f, burst, stickShot(layer, sh, 0.25, 0.25)]);
    beat(ctx, aim.i);
  }
  await wait(layer, 0.1);
};

// ---- R: one painted ray per target lane; three arrows ride it onto the target ----

const volley = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const start = centreOf(ctx, ctx.from);
  const slots: Pt[] = [];
  const idx = new Map<number, number[]>();
  const add = (p: Pt, i: number): void => {
    let k = slots.findIndex((q) => dist(q, p) < 20);
    if (k < 0) { slots.push(p); k = slots.length - 1; }
    if (i >= 0) idx.set(k, [...(idx.get(k) ?? []), i]);
  };
  (ctx.hops ?? []).forEach((h, i) => add(h.to, i));
  if (!slots.length) ctx.to.forEach((p) => add(p, -1));
  if (!slots.length) return;
  const targets = slots.map((p, k) => ({ at: centreOf(ctx, p), slot: p, hops: idx.get(k) ?? [] })).sort((a, b) => a.at.x - b.at.x);
  // cast: a lime flare and a wind puff on his card centre (the fountain's root)
  // the root glow lasts until the arrows land (1.1 s), like the mockup's lit base under the fountain
  void flare(layer, "r", start, 2.0, 1.1);
  void puff(layer, "r", start, 1.6, 0.6);
  await wait(layer, 0.12);
  const done = targets.map(() => false);
  // ONE painted ray per target lane: root on his centre, scaled like the arrows' cubic; it fades in with the lead arrow
  targets.forEach((tg, ti) => {
    const { d, sx, sy } = volleyGeo(start, tg.at);
    const name = `rarc-d${d}`;
    if (!has("r", name)) return;
    const g = RARC[d];
    const arc = spr(layer, "r", name);
    const centre = { x: start.x + (g.w / 2 - g.root.x) * K * sx, y: start.y + (g.root.y - g.h / 2) * K * sy };
    void (async () => {
      await wait(layer, ti * 0.06);
      await over(layer, 0.4, (t) => pose(arc, centre, 0, sx, 0.95 * ease.out(t), sy));
      await wait(layer, 0.35);
      await over(layer, 0.35, (t) => pose(arc, centre, 0, sx, 0.95 * (1 - t), sy));
      drop(arc);
    })();
  });
  const jobs: Promise<void>[] = [];
  targets.forEach((tg, ti) => {
    // three arrows per lane ride the SAME ray one after another (no fan, so lanes never tangle); the lead one sheds its wind
    for (let j = 0; j < 3; j++) {
      const path = volleyPath(start, tg.at);
      const sh = makeShot(layer, "r", TIP.r, path, j === 0 ? 1.0 : 0.85, j === 0 ? [windTrail(layer, "r", path, 7, 1.8, 0.3, 1, 0.7)] : []);
      jobs.push(
        (async () => {
          await wait(layer, ti * 0.06 + j * 0.09);
          await flyShot(layer, sh, 0.5, (t) => t);
          if (!done[ti]) {
            done[ti] = true;
            // R's own starburst on every target card (mockup: one bright lime burst round each landing tip), leaves; marks after it
            jolt(layer, tg.slot, 6, -Math.PI / 2);
            void strip(layer, "r", "rburst", tg.at, { scale: 1.2, secs: 0.6, hot: 0 }).then(() => tg.hops.forEach((i) => ctx.onBeat?.(i)));
            void flare(layer, "r", tg.at, 1.7, 0.4);
            void puff(layer, "r", tg.at, 1.1, 0.4);
            void bits(layer, "r", tg.at, 7, { item: "leaves", additive: false, cone: TAU, speed: 160, life: 0.55, gravity: 60, radius: 14, size: 1.8 });
          }
          await stickShot(layer, sh, 0.15, 0.25);
        })(),
      );
    }
  });
  await Promise.all(jobs);
  await wait(layer, 0.2);
};

// ---- E: the dodge (he dissolves into leaves), the move trail, and the hunter's snare on the attacker ----

const leafstepTrail: TrailMaker = (layer) => {
  let swirl: Piece | null = null;
  let last = -1;
  let gone = false;
  return (at, t) => {
    if (gone) return;
    if (!swirl) swirl = spr(layer, "e", "swirl");
    const a = smooth(t, 0, 0.12) * (1 - smooth(t, 0.84, 1));
    pose(swirl, at, Math.sin(t * TAU * 1.5) * 8 * DEG, 0.9, a);
    if (t >= 0.985) {
      gone = true;
      drop(swirl);
      return;
    }
    const step = Math.floor(t * 9);
    if (step === last || t > 0.9) return;
    last = step;
    const p = spr(layer, "e", "leaves", step % 6);
    const a0 = hash(step, at.x) * TAU;
    const here = { ...at };
    void over(layer, 0.45, (k) => pose(p, polar(shift(here, 0, -20 * k), a0, 28 + 34 * k), a0 + k * 4, 1.9 * (1 - 0.3 * k), 0.95 * (1 - k))).then(() => drop(p));
  };
};

/** 2026-12-06: the trap snaps on the attacker WHILE his card makes the shared lane swap (about 0.85 s, shorter than the swap), so it
 * is gone before the attacker's redirected blow plays and before the board draws the mark icon (VFX first, no overlap). */
const TRAP_AT = 0.05;

/** Where the snare's rope ring sits inside its painted frame (fraction of its width / height from the left / top). */
const SNARE_RING = { x: 0.57, y: 0.875 };

/** The trap: aura-rise wraps the snare while it rises, the ring snaps tight, a rune, leaves; then it all fades. */
const trap = async (ctx: VfxCtx, slot: Pt, rect: { x0: number; x1: number }): Promise<void> => {
  const { layer } = ctx;
  const c = centreOf(ctx, slot);
  const dir = Math.PI / 2;
  const ringAt = shift(c, 0, -0.3 * W);
  // the snare's true size from its sheet frame (repainted whole 2026-12-06, soft margins)
  const sf = ITEMS.get("e/snare")?.[0];
  const SW = (sf?.w ?? 307) * K;
  const SH = (sf?.h ?? 260) * K;
  const ringS = 0.82;
  const SN = 1.05;
  const snareAt = (s: number): Pt => {
    const p = { x: ringAt.x - (SNARE_RING.x - 0.5) * SW * s, y: ringAt.y + (SNARE_RING.y - 0.5) * SH * s };
    return { x: clamp(p.x, rect.x0 + (SW * s) / 2, rect.x1 - (SW * s) / 2), y: p.y };
  };
  const rise = spr(layer, "e", "aura-rise");
  const open = spr(layer, "e", "ring-open");
  const tight = spr(layer, "e", "ring-tight");
  const snare = spr(layer, "e", "snare");
  const T1 = 0.25;
  await over(layer, T1, (t) => {
    const s = SN * (0.55 + 0.45 * ease.out(t) + 0.08 * Math.sin(Math.PI * Math.min(1, t * 1.6)));
    pose(rise, shift(ringAt, 0, 0.45 * W + 14 * t), 0, 0.95, Math.min(1, t * 4) * 0.9);
    pose(open, ringAt, 0, ringS * (0.8 + 0.2 * ease.out(t)), Math.min(1, t * 6));
    pose(snare, snareAt(s), 0, s, Math.min(1, t * 5));
  });
  pose(snare, snareAt(SN), 0, SN, 1);
  void over(layer, 0.15, (t) => {
    pose(open, ringAt, 0, ringS * (1 - 0.25 * t), 1 - t);
    pose(tight, ringAt, 0, 1.0, t);
    pose(rise, shift(ringAt, 0, 0.45 * W + 14 + 10 * t), 0, 0.95, 0.9 * (1 - t));
  });
  await wait(layer, 0.15);
  jolt(layer, slot, 4, dir);
  void strip(layer, "e", "rune", c, { scale: 0.6, secs: 0.4, hot: 0 });
  void bits(layer, "e", c, 6, { item: "leaves", additive: false, cone: TAU, speed: 130, life: 0.5, gravity: 60, radius: 14, size: 1.7 });
  await wait(layer, 0.2);
  await over(layer, 0.25, (t) => {
    const a = 1 - smooth(t, 0, 1);
    pose(snare, snareAt(SN), 0, SN, a);
    pose(tight, ringAt, 0, 1.0, a);
  });
  drop(open, tight, snare, rise);
};

const leafstep = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const rect = boardRect(ctx);
  const sideY = Math.sign(ctx.from.y);
  const foes = ctx.to.filter((p) => Math.sign(p.y) !== sideY || sideY === 0);
  const slot = foes.length ? foes[foes.length - 1] : ctx.to[ctx.to.length - 1];
  // beat 1, THE DODGE: at his card as it stands now (before the shared move) he dissolves into leaves
  const start = centreOf(ctx, ctx.from);
  // owner 2026-12-05: a WIDE leaf burst (about two cards across), not a small puff on the card
  void puff(layer, "e", start, 2.2, 0.5);
  void bits(layer, "e", start, 14, { item: "leaves", additive: false, cone: TAU, speed: 300, life: 0.75, gravity: 30, radius: 40, size: 2.2 });
  void bits(layer, "e", start, 10, { item: "leaves", additive: false, cone: TAU, speed: 380, life: 0.7, gravity: 20, radius: 30, size: 1.8 });
  await wait(layer, 0.2);
  ctx.hops?.forEach((_, i) => ctx.onBeat?.(i));
  // beat 2, THE TRAP on the attacker's slot, during the shared lane swap (swap.ts: wait 0.1 + lift 0.55 + land 0.16 + settle)
  if (slot) {
    void (async () => {
      await wait(layer, TRAP_AT);
      await trap(ctx, slot, rect);
    })();
  }
  await wait(layer, 0.1);
};

// ---- P and sylvaren_mark: the mark detonates on the enemy slot (once, however many hops); the form changes the look ----

type Form = "passive" | "Q" | "R";

/** Beat of every hop of the wave at one moment. */
const beatAll = (ctx: VfxCtx): void => ctx.hops?.forEach((_, i) => ctx.onBeat?.(i));

const detonate = async (ctx: VfxCtx, forced?: Form): Promise<void> => {
  const { layer } = ctx;
  const slot = ctx.hops?.[0]?.to ?? ctx.to[0];
  if (!slot) return;
  const c = centreOf(ctx, slot); // read now, from the current card
  const form: Form = forced ?? (ctx.meta?.form === "Q" ? "Q" : ctx.meta?.form === "R" ? "R" : "passive");
  const down = -Math.PI / 2;

  if (form === "Q") {
    // thorn starburst + wind, smaller, no arrow, no bloom
    void strip(layer, "q", "qburst", c, { scale: 0.9, secs: 0.55, hot: 0 });
    void puff(layer, "q", c, 1.2, 0.5);
    void bits(layer, "q", c, 8, { item: "twigs", additive: false, cone: TAU, speed: 190, life: 0.5, gravity: 120, radius: 12, size: 2.2 });
    void bits(layer, "q", c, 6, { item: "leaves", additive: false, cone: TAU, speed: 150, life: 0.55, gravity: 60, radius: 12, size: 1.8 });
    jolt(layer, slot, 5, down);
    await wait(layer, 0.5);
    beatAll(ctx);
    await wait(layer, 0.05);
    return;
  }

  if (form === "R") {
    // three small arrows drop straight down onto the card, then a green burst
    const S = 0.85;
    const HR = halfOf("r", TIP.r);
    // wind first, steel tip on top (creation order = draw order)
    const parts = [-0.2, 0.05, 0.2].map((dx) => { const w = spr(layer, "r", "aura-wrap"); return { w, a: spr(layer, "r", TIP.r), tip: shift(c, dx * W, 0) }; });
    await Promise.all(
      parts.map(async (q, i) => {
        await wait(layer, i * 0.06);
        await over(layer, 0.16, (t) => {
          const at = shift(q.tip, 0, 1.2 * W * (1 - ease.in(t)));
          tipPose(q.a, at, down, S, Math.min(1, t * 6), HR);
          tipPose(q.w, at, down, S * 0.8, Math.min(1, t * 6) * 0.9, WRAP_HALF);
        });
      }),
    );
    const burst = strip(layer, "r", "rburst", c, { scale: 0.9, secs: 0.5, hot: 0 });
    void bits(layer, "r", c, 8, { item: "leaves", additive: false, cone: TAU, speed: 150, life: 0.55, gravity: 60, radius: 12, size: 1.8 });
    jolt(layer, slot, 5, down);
    void burst.then(() => beatAll(ctx));
    await over(layer, 0.35, (t) =>
      parts.forEach((q) => {
        tipPose(q.a, q.tip, down, S, 1 - smooth(t, 0.2, 1), HR);
        tipPose(q.w, q.tip, down, S * 0.8, (1 - smooth(t, 0.2, 1)) * 0.9, WRAP_HALF);
      }),
    );
    await burst;
    parts.forEach((q) => drop(q.a, q.w));
    return;
  }

  // passive: the whole burst is centred on the card centre (tip, laurel centre, glow, aura-rise); P's OWN sprouting burst
  // (pburst, painted 2026-12-06) instead of R's rburst and the basic flare
  const glow = has("p", "glow") ? spr(layer, "p", "glow") : null;
  const wrap = spr(layer, "p", "aura-wrap");
  const arrow = spr(layer, "p", TIP.p);
  const HP = halfOf("p", TIP.p);
  const S = 1.0;
  const drip = 0.15 * W;
  const lead = has("p", "bloom") ? "bloom" : "rune";
  const BS = lead === "bloom" ? 1.05 : 1.6;
  const mid = shift(c, 0, -0.04 * W);
  const place = (at: Pt, a: number): void => {
    tipPose(arrow, at, down, S, a, HP);
    tipPose(wrap, polar(at, down, -HP * S * 0.6), down, S * 0.8, a * 0.9, WRAP_HALF);
  };
  await over(layer, 0.14, (t) => {
    if (glow) pose(glow, shift(c, 0, -0.2 * W), 0, 1.25, t * 0.9);
  });
  await over(layer, 0.12, (t) => {
    place(shift(c, 0, drip * (1 - ease.out(t))), Math.min(1, t * 2));
    if (glow) pose(glow, shift(c, 0, -0.2 * W), 0, 1.25, 0.9);
  });
  place(c, 1);
  await wait(layer, 0.1); // hit-stop
  const pb = has("p", "pburst") ? strip(layer, "p", "pburst", mid, { scale: 1.2, secs: 0.7, hot: 0 }) : Promise.resolve();
  const rise = spr(layer, "p", "aura-rise");
  void over(layer, 0.8, (t) => pose(rise, shift(mid, 0, 6 + 24 * t), 0, 0.8, Math.min(1, t * 5) * (1 - smooth(t, 0.5, 1)) * 0.9)).then(() => drop(rise));
  void strip(layer, "p", lead, mid, { scale: BS, secs: 0.8, hot: 0 });
  void bits(layer, "p", c, 12, { item: "leaves", additive: false, cone: Math.PI * 1.4, dir: Math.PI / 2, speed: 100, life: 0.9, gravity: -50, radius: 30, size: 1.9, delay: 0.3 });
  jolt(layer, slot, 7, down);
  await pb;
  beatAll(ctx);
  await over(layer, 0.4, (t) => {
    const a = 1 - smooth(t, 0.2, 1);
    place(c, a);
    if (glow) pose(glow, shift(c, 0, -0.2 * W), 0, 1.3, 0.9 * a);
  });
  drop(arrow, wrap);
  if (glow) drop(glow);
};

defineVariant("sylvaren", "sylvaren", "sylvaren-lead · tên bay thật, dấu tên nở mầm, bẫy thòng lọng (painted sheets 2026-12-04, opt-r3)", () => {
  KIT.loadSheets();
  registerSkillVfx(basicKey("sylvaren"), basic, "Đánh thường · cắm Dấu Tên");
  registerSkillVfx(skillKey("sylvaren", "p"), (ctx) => detonate(ctx), "Nội tại · Seedling Arrows");
  registerSkillVfx(skillKey("sylvaren", "q"), thornshot, "Thornshot (Q)");
  registerSkillVfx(skillKey("sylvaren", "e"), leafstep, "Leafstep (E)");
  registerMoveTrail("sylvaren", leafstepTrail);
  registerSkillVfx(skillKey("sylvaren", "r"), volley, "Verdant Volley (R)");
  registerSkillVfx("sylvaren_mark", (ctx) => detonate(ctx), "Dấu Tên nở (một đợt)");
  registerSkillVfx("sylvaren_mark_q", (ctx) => detonate(ctx, "Q"), "Dấu Tên nổ · dạng Q (gallery)");
  registerSkillVfx("sylvaren_mark_r", (ctx) => detonate(ctx, "R"), "Dấu Tên nổ · dạng R (gallery)");
});
