// Variant "rinka" (painted sheets, lead 2026-12-04): rinka-lead · lửa hồ ly, quạt gió, xoáy đổi chỗ, sen mê hoặc.
// Rinka is a RANGED mage: every emission leaves the CENTRE of her card (first segment straight up, unrotated), then bends onto the
// target (bentPath, <= 55 deg). Heads fly head + trail: the painted head keeps ONE size (a global factor per skill, +-20% for life),
// rotated so its tip points along the heading; fading copies of the painted trail pieces are dropped behind it. Distance changes
// the flight time only, never a stretched head. Code only moves, scales, rotates, fades and repeats the painted pieces of
// resources/vfx/rinka/<skill>-1-spritesheet. Every skill: gather -> HIT on the target card -> short soft fade; nothing stays.
//
// BLENDING: the fire was cut from black (alpha = luminance), so pure additive washes to white over the bright portraits. Each fire
// piece is a "duo": the NORMAL-blend frame at full alpha (keeps the crimson) plus an additive copy of the same frame at ~0.3 alpha
// for the glow (the fan, a solid object, gets only 0.15). The kit's `spr` forces additive for sheet items painted "add", so the duo
// flips the normal copy's blend factors itself (sheetkit.ts is untouched).
//
// Slots:
//   basic  small bburst flare on her centre; `head` flies (0.22-0.32 s, ease-in, 3 ghosts, `streak` copies); hit: `bburst`
//          strip + 6-8 `bember` + jolt, hit-stop 0.07 s. One head per damage hop (late game 2-3 shots), staggered 0.12 s.
//   P      Hồ Ly Lướt (self, once per caster card within ~0.9 s, ~0.6 s; only ever its own reaction, never nested in a skill): SOLID pieces
//          (p-3 sheet, dark crimson rims, normal blend + a faint additive glow so they read on any card): `psdash` (a fox-tail streak)
//          sweeps across her card along the move direction (0.25 s, ease-out), the `pscurl` strip blooms on her centre (0.35 s), 4 `pspetal`, then gone.
//   Q      no whole weapon (the fan lives only in the icon): `fanburst` on her centre is the cast; ONE continuous crimson ribbon (q-3 sheet: qrise1, qribA, qribB, qwrap, painted pieces of one ribbon)
//          laid along an S-curve to the target, unfurling piece by piece (scale + alpha); hit: small `qslash` + `fanburst` + 5 `qpetal` + jolt (kept below the mockup).
//   E      SELF_MOVING: the effect swaps the cards itself (swapUnits, `ring` rides her lifted card); then `eflare` (e-2 sheet) flashes on her NEW
//          centre and the `twin` flies to the foe opposite (with `etrail` copies); hit: the thick crimson `evortex3` swirl (e-5 sheet) turns on the foe's card, inside it, with the painted `eribbon` rising into it, + jolt. No damage hop = only the swirl.
//          The passive is NOT played here: the status reaction rinka.foxDash -> rinka_p plays it once after the whole chain.
//   R      `rflare` (r-2 sheet) flashes on her centre, `bud` flies (0.4 s+, ease-in) with `rtrail` ribbon copies (ribbon created before the head); hit-stop 0.12 s, then the `lotus2` (r-3 sheet, crimson, glow <= 0.2) blooms on
//          the target (0.6 -> 1.0, spin, full bloom held 0.15 s) with 12 `rpetal`, jolt; the damage and the charm icon (`beats`) show at full bloom. The pull is the shared card move.
// Keys (same as rinka-vc): basic, P, Q, E, R, move trail and the status reaction rinka.foxDash -> rinka_p.
import { gfx } from "cc";
import { angleOf, clamp, dist, drop, ease, hash, makeKit, mix, over, polar, pose, shift, smooth, TAU, wait, type Layer, type Piece } from "./sheetkit";
import { basicKey, registerSkillVfx, SELF_MOVING, skillKey } from "../registry";
import { defineStatusReactions } from "../reactions";
import { registerMoveTrail, swapUnits, type TrailMaker } from "../swap";
import type { Pt, VfxCtx } from "../types";
import { defineVariant } from "./index";
import "../scenarios/rinka";

const KIT = makeKit("vfx/rinka", ["basic", "p", "q", "e", "r"]); // p has pages 2-3, e pages 2-4, r pages 2-3 (pdash/pcurl/ppetal2 old, psdash/pscurl/pspetal, eflare, rflare, evortex)
const { ITEMS, K, W, spr, framesOf, centreOf, jolt, vary } = KIT;

const DEG = Math.PI / 180;
/** Global size factor per skill (times the true sheet size). */
const SIZE = { basic: 1.15, p: 1.2, q: 1.1, e: 0.95, r: 0.95 };

// ---- duo pieces: a normal-blend frame at full alpha plus an additive glow copy ----

interface Duo { n: Piece; g: Piece }

/** Switches a piece to normal (alpha) blending. */
const solid = (p: Piece): Piece => {
  const b = p.sprite as unknown as { srcBlendFactor: number; dstBlendFactor: number };
  b.srcBlendFactor = gfx.BlendFactor.SRC_ALPHA;
  b.dstBlendFactor = gfx.BlendFactor.ONE_MINUS_SRC_ALPHA;
  p.additive = false;
  return p;
};
const duo = (layer: Layer, skill: string, name: string, i = 0): Duo => ({ n: solid(spr(layer, skill, name, i)), g: spr(layer, skill, name, i, true) });
/** Poses both copies together: `glow` = alpha of the additive copy relative to `a`. */
const put = (d: Duo, at: Pt, rot: number, sx: number, a: number, glow = 0.3, sy = sx): void => {
  pose(d.n, at, rot, sx, a, sy);
  pose(d.g, at, rot, sx * 1.02, a * glow, sy * 1.02);
};
const gone = (...ds: Duo[]): void => ds.forEach((d) => drop(d.n, d.g));

// ---- geometry ----

interface Rect { x0: number; x1: number; y0: number; y1: number }
/** Real board rectangle: min/max of all ten card centres plus 0.75 W (never assume the board is centred at x = 0). */
const boardRect = (ctx: VfxCtx): Rect => {
  const pts = [...ctx.rows.ally, ...ctx.rows.foe].map((p) => centreOf(ctx, p));
  return {
    x0: Math.min(...pts.map((p) => p.x)) - 0.75 * W,
    x1: Math.max(...pts.map((p) => p.x)) + 0.75 * W,
    y0: Math.min(...pts.map((p) => p.y)) - 0.75 * W,
    y1: Math.max(...pts.map((p) => p.y)) + 0.75 * W,
  };
};
/** Slides a box of w x h centred on `p` inside the board rectangle. */
const inside = (r: Rect, p: Pt, w: number, h: number): Pt => {
  const fit = (v: number, lo: number, hi: number, half: number): number => (hi - lo < 2 * half ? (lo + hi) / 2 : clamp(v, lo + half, hi - half));
  return { x: fit(p.x, r.x0, r.x1, w / 2), y: fit(p.y, r.y0, r.y1, h / 2) };
};

interface Bearing { p: Pt; ang: number }
type PathFn = (u: number) => Bearing;
/** Leaves the caster centre straight up (unrotated launch), then bends onto the target (quadratic, control above the caster). */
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
/** Flight time by distance. */
const secsFor = (a: Pt, b: Pt, lo: number, hi: number): number => lo + (hi - lo) * clamp(dist(a, b) / (4 * W), 0, 1);
/** Accelerating flight curve: starts slow, ends fast. */
const accel = (t: number): number => 0.2 * t + 0.8 * t * t;

// ---- hops ----

interface Aim { to: Pt; idx: number[] }
/** Damage targets: one aim per damage hop, or (group) one per distinct slot carrying all its hop indexes. Other hops beat at once. */
const aimsOf = (ctx: VfxCtx, group: boolean): Aim[] => {
  const hops = ctx.hops ?? [];
  if (!hops.length) return ctx.to.length ? [{ to: ctx.to[0], idx: [] }] : [];
  const out: Aim[] = [];
  hops.forEach((h, i) => {
    if (h.kind !== "damage") return void ctx.onBeat?.(i);
    const same = group ? out.find((a) => dist(a.to, h.to) < 20) : undefined;
    if (same) same.idx.push(i);
    else out.push({ to: h.to, idx: [i] });
  });
  return out;
};
const beats = (ctx: VfxCtx, a: Aim): void => a.idx.forEach((i) => ctx.onBeat?.(i));

// ---- strips and particles in duo form ----

interface StripOpts {
  scale?: number;
  /** Start scale factor (grows to 1 over the first half). */
  from?: number;
  secs: number;
  rot?: number;
  /** Radians the strip turns over its life. */
  spin?: number;
  /** Anchor each frame's BOTTOM centre on `at` (a rising flame) instead of its centre. */
  base?: boolean;
  /** [progress 0..1, frame position] keys, linear in between (a plateau holds a frame). */
  keys?: [number, number][];
  /** Progress at which everything fades. */
  fade?: number;
  rise?: number;
  glow?: number;
  /** Vertical stretch (1 = true shape; only for strips that do not spin). */
  tall?: number;
  keep?: Rect;
}
const strip = (layer: Layer, skill: string, name: string, at: Pt, o: StripOpts): Promise<void> => {
  const n = framesOf(skill, name);
  const frs = ITEMS.get(`${skill}/${name}`);
  const st = Array.from({ length: n }, (_, i) => duo(layer, skill, name, i));
  const keys = o.keys ?? [[0, 0], [0.7, n - 1]];
  const posAt = (t: number): number => {
    if (t <= keys[0][0]) return keys[0][1];
    for (let j = 1; j < keys.length; j++) {
      if (t <= keys[j][0]) return mix({ x: keys[j - 1][1], y: 0 }, { x: keys[j][1], y: 0 }, (t - keys[j - 1][0]) / Math.max(1e-6, keys[j][0] - keys[j - 1][0])).x;
    }
    return keys[keys.length - 1][1];
  };
  const wMax = Math.max(40, ...(frs ?? []).map((f) => f.w * f.k)) * K;
  const hMax = Math.max(40, ...(frs ?? []).map((f) => f.h * f.k)) * K;
  return over(layer, o.secs, (t) => {
    const pos = posAt(t);
    const f0 = o.from ?? 0.8;
    const s = (o.scale ?? 1) * (f0 + (1 - f0) * ease.out(Math.min(1, t * 2.2)) + 0.05 * Math.sin(Math.PI * Math.min(1, t * 2)));
    const fade = 1 - smooth(t, o.fade ?? 0.7, 1);
    st.forEach((d, i) => {
      const a = clamp(1 - Math.abs(pos - i), 0, 1) * fade;
      const hh = o.base && frs?.[i] ? frs[i].h * frs[i].k * K : 0;
      let q = shift(at, 0, (o.rise ?? 0) * ease.out(t) + (hh * s) / 2);
      if (o.keep) q = inside(o.keep, q, wMax * s, (o.base ? hMax * s * 2 : hMax * s) * (o.tall ?? 1));
      put(d, q, (o.rot ?? 0) + (o.spin ?? 0) * t, s, a, o.glow ?? 0.3, s * (o.tall ?? 1));
    });
  }).then(() => gone(...st));
};

interface SparkOpts { dir?: number; cone?: number; speed?: number; life?: number; gravity?: number; delay?: number; radius?: number; size?: number }
/** `n` copies of a painted particle with random velocity, spin, size, life and fade. */
const sparks = (layer: Layer, skill: string, item: string, at: Pt, n: number, o: SparkOpts = {}): Promise<void> => {
  const seed = Math.random() * 100;
  const nf = Math.max(1, framesOf(skill, item));
  const ps = Array.from({ length: n }, (_, i) => ({
    d: duo(layer, skill, item, i % nf),
    a: (o.dir ?? 0) + (hash(seed, i, 1) - 0.5) * (o.cone ?? TAU),
    v: (o.speed ?? 140) * (0.5 + 0.7 * hash(seed, i, 2)),
    life: (o.life ?? 0.5) * (0.7 + 0.6 * hash(seed, i, 3)),
    d0: (o.delay ?? 0.06) * hash(seed, i, 4),
    spin: (hash(seed, i, 5) - 0.5) * 9,
    size: (o.size ?? 1) * vary(seed, i),
    r0: (o.radius ?? 6) * hash(seed, i, 7),
  }));
  const total = Math.max(...ps.map((q) => q.life + q.d0)) + 0.02;
  return over(layer, total, (t) => {
    const s = t * total;
    ps.forEach(({ d, a, v, life, d0, spin, size, r0 }, i) => {
      if (s < d0) return put(d, { x: 0, y: -4000 }, 0, 1, 0);
      const k = clamp((s - d0) / life, 0, 1);
      const q = shift(polar(at, a, r0 + v * life * ease.out(k)), 0, -(o.gravity ?? 100) * 0.5 * (k * life) ** 2);
      put(d, q, spin * k * 3 + hash(i, 9) * TAU, size * (1 - 0.4 * k), (1 - smooth(k, 0.5, 1)) * Math.min(1, k * 10));
    });
  }).then(() => gone(...ps.map((q) => q.d)));
};

/** A soft round flare (`eflare`, `rflare` or the first `bburst` frame) on a point. */
const flare = (layer: Layer, skill: string, name: string, at: Pt, s: number, secs: number): Promise<void> => {
  const d = duo(layer, skill, name, 0);
  return over(layer, secs, (t) => put(d, at, 0, s * (0.6 + 0.6 * ease.out(t)), Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.05)) * 0.95)).then(() => gone(d));
};

// ---- fading copies dropped along a path (trails) ----

interface CopyOpts { n: number; s: number; life: number; a: number; u0?: number; u1?: number; back?: number; rotAdd: number; glow?: number }
interface Copies { set: (u: number, now: number) => void; done: () => void }
/** `n` copies of a trail piece placed where the flight passes, each fading `life` seconds after; rotated to the heading (+rotAdd). */
const copies = (layer: Layer, skill: string, name: string, path: PathFn, o: CopyOpts): Copies => {
  const u0 = o.u0 ?? 0.05;
  const u1 = o.u1 ?? 0.95;
  const cs = Array.from({ length: o.n }, (_, k) => ({ d: duo(layer, skill, name), u: u0 + ((u1 - u0) * (k + 0.5)) / o.n, t0: -1, s: o.s * vary(k, o.n, 7) }));
  return {
    set: (u, now) =>
      cs.forEach((c) => {
        if (c.t0 < 0 && u >= c.u) c.t0 = now;
        if (c.t0 < 0) return put(c.d, { x: 0, y: -4000 }, 0, 1, 0);
        const age = clamp((now - c.t0) / o.life, 0, 1);
        const q = path(c.u);
        put(c.d, polar(q.p, q.ang, -(o.back ?? 0) * c.s), q.ang + o.rotAdd, c.s, o.a * (1 - age) ** 1.3, o.glow ?? 0.3);
      }),
    done: () => gone(...cs.map((c) => c.d)),
  };
};

// ---- a flying head with ghosts ----

interface Head { place: (u: number, a: number, speed: number, scale: number) => void; done: () => void }
/** A head that points UP in its frame (tip at the top): rotated to the heading, its tip riding the path point. */
const makeHead = (layer: Layer, skill: string, name: string, path: PathFn, tipFrac: number): Head => {
  /** Height of the painted head at scale 1, read from the sheet at play time (0 until loaded). */
  const heightOf = (): number => {
    const fr = ITEMS.get(`${skill}/${name}`)?.[0];
    return fr ? fr.h * fr.k * K : 0;
  };
  const ghosts = Array.from({ length: 3 }, () => solid(spr(layer, skill, name)));
  const main = duo(layer, skill, name);
  /** Centre of the head with its tip on the point: the tip sits `tipFrac` of the height ahead of the centre. */
  const at = (b: Bearing, s: number): Pt => polar(b.p, b.ang, -tipFrac * heightOf() * s);
  return {
    place: (u, a, speed, scale) => {
      const gap = 0.012 + 0.1 * speed;
      ghosts.forEach((g, i) => {
        const uu = u - gap * (i + 1);
        const b = path(Math.max(0, uu));
        pose(g, at(b, scale), b.ang - Math.PI / 2, scale * (1 - 0.04 * (i + 1)), a * (0.1 + 0.32 * speed) * 0.7 ** i * smooth(uu, -0.001, 0.04));
      });
      const b = path(u);
      put(main, at(b, scale), b.ang - Math.PI / 2, scale, a);
    },
    done: () => {
      drop(...ghosts);
      gone(main);
    },
  };
};

/** Flies a head along `path` for `secs` (speed curve `curve`), dropping trail copies; returns when it arrives. */
const fly = async (layer: Layer, head: Head, cs: Copies[], secs: number, scale: number, curve: (t: number) => number = accel): Promise<void> => {
  await over(layer, secs, (t) => {
    const u = curve(t);
    head.place(u, Math.min(1, t * 10), clamp((u - 0.1) * 1.2, 0, 1), scale);
    cs.forEach((c) => c.set(u, t * secs));
  });
  head.place(1, 1, 1, scale);
  cs.forEach((c) => c.set(1, secs));
};
/** The head fades where it hit while the trail copies finish theirs. */
const settle = async (layer: Layer, head: Head, cs: Copies[], secs: number, scale: number, now: number): Promise<void> => {
  await over(layer, secs, (t) => {
    head.place(1, 1 - smooth(t, 0, 0.8), 1, scale * (1 + 0.1 * t));
    cs.forEach((c) => c.set(1, now + t * secs));
  });
  head.done();
  cs.forEach((c) => c.done());
};

// ---- basic ----

const basic = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const aims = aimsOf(ctx, false);
  await Promise.all(
    aims.map(async (aim, k) => {
      await wait(layer, 0.12 * k);
      const start = centreOf(ctx, ctx.hops?.[aim.idx[0]]?.from ?? ctx.from);
      const c = centreOf(ctx, aim.to);
      const dir = dist(start, c) > 1 ? angleOf(start, c) : Math.PI / 2;
      const path = bentPath(start, c);
      const S = SIZE.basic * vary(k, 1);
      const head = makeHead(layer, "basic", "head", path, 0.3);
      const cs = [copies(layer, "basic", "streak", path, { n: 6, s: 0.8, life: 0.16, a: 0.8, u0: 0.08, u1: 0.9, back: 60, rotAdd: -Math.PI / 2 })];
      void flare(layer, "basic", "bburst", start, 0.55, 0.22);
      const secs = secsFor(start, c, 0.22, 0.32);
      await fly(layer, head, cs, secs, S);
      await wait(layer, 0.07); // hit-stop
      beats(ctx, aim);
      jolt(layer, aim.to, 5, dir);
      void strip(layer, "basic", "bburst", c, { scale: 0.95 * SIZE.basic, secs: 0.38 });
      void sparks(layer, "basic", "bember", c, 7, { speed: 170, life: 0.45, gravity: 120, radius: 10, size: 1.5 });
      await settle(layer, head, cs, 0.16, S, secs + 0.07);
    }),
  );
  await wait(layer, 0.1);
};

// ---- P: Hồ Ly Lướt, one quick dash beat on her own card (the lasting charge is the static status icon) ----

/** Last time (ms) P played on each caster card: repeats inside the window are ignored (plays once per landing). */
const LAST_P = new Map<string, number>();
const P_WINDOW_MS = 900;

/** The status reaction rinka.foxDash: plays once, after the E chain that moved her has finished its own VFX. */
const foxDash = async (ctx: VfxCtx): Promise<void> => {
  await dashFlare(ctx.layer, centreOf(ctx, ctx.from));
};

/**
 * One clean beat on her own card: a fox-tail `pdash` streak sweeps across the card along the move direction (from the left, 0.25 s,
 * ease-out), the `pcurl` strip (forming, full, dissolving) blooms on the centre (0.35 s), 4 `ppetal2` drift off it, then gone.
 * Creation order = draw order: streak first, curl over it, petals over both.
 */
const dashFlare = async (layer: Layer, at: Pt): Promise<void> => {
  const key = `${Math.round(at.x)},${Math.round(at.y)}`;
  const now = Date.now();
  if (now - (LAST_P.get(key) ?? -1e9) < P_WINDOW_MS) return;
  LAST_P.set(key, now);
  const DASH_S = 0.9; // psdash is 1.4 W at scale 1: ~1.26 W on the card, like the mockup streak
  const CURL_S = 1.0; // pscurl full stage ~0.4 W tall at 1: ~0.5 W
  const GLOW = 0.2; // the additive copy on top of the solid pieces
  const dash = duo(layer, "p", "psdash");
  const curls = Array.from({ length: framesOf("p", "pscurl") }, (_, i) => duo(layer, "p", "pscurl", i));
  const petals = sparks(layer, "p", "pspetal", shift(at, 0, 0.05 * W), 4, { dir: Math.PI / 2, cone: 2.2, speed: 70, life: 0.4, gravity: -20, radius: 14, size: 1.7, delay: 0.18 });
  const TOTAL = 0.6;
  const DASH = 0.25;
  const CURL_AT = 0.12;
  const CURL = 0.35;
  await over(layer, TOTAL, (t) => {
    const sec = t * TOTAL;
    // the streak: its centre glides from 0.65 W left of the card centre to 0.1 W left of it (the tail trails to the left)
    const u = ease.out(clamp(sec / DASH, 0, 1));
    const a = smooth(sec, 0, 0.05) * (1 - smooth(sec, 0.3, 0.52));
    put(dash, shift(at, (-0.95 + 0.6 * u) * W, 0), 0, DASH_S * (0.85 + 0.15 * u), a * 0.9, GLOW); // sweeps mostly beside the card (centre ends 0.35 W left of her centre)
    // the curl: forming (0) -> full (1) -> dissolving (2), crossfaded
    const p = clamp((sec - CURL_AT) / CURL, 0, 1);
    const pos = p < 0.1 ? 0 : p < 0.4 ? (p - 0.1) / 0.3 : p < 0.55 ? 1 : 1 + (p - 0.55) / 0.45;
    const ca = smooth(p, 0, 0.12) * (1 - smooth(p, 0.82, 1)) * (sec < CURL_AT ? 0 : 1);
    curls.forEach((d, i) => put(d, shift(at, 0, 0.04 * W), 0, CURL_S * (0.8 + 0.25 * ease.out(Math.min(1, p * 2))), clamp(1 - Math.abs(pos - i), 0, 1) * ca, GLOW));
  });
  gone(dash, ...curls);
  await petals;
};

// ---- Q: the radial fox-fire burst on her card, a sweeping trail of crescent wind blades (no whole weapon: the fan lives only in the icon) ----

/** A wide S-curving sweep from `a` to `b`: the bent flight path pushed sideways by one sine period (left, then right of the heading), like the mockup's S-shaped trail. */
const sweepPath = (a: Pt, b: Pt, lift: number, bulge: number): PathFn => {
  const base = bentPath(a, b, lift);
  const len = Math.max(1, dist(a, b));
  const n = { x: -(b.y - a.y) / len, y: (b.x - a.x) / len };
  const bw = Math.min(bulge, 0.3 * len);
  // one full sine period = an S (left bulge, then right bulge), like the mockup's big S-curves
  const at = (u: number): Pt => {
    const q = base(u).p;
    const k = bw * Math.sin(2 * Math.PI * u);
    return { x: q.x + n.x * k, y: q.y + n.y * k };
  };
  return (u) => ({ p: at(u), ang: angleOf(at(Math.max(0, u - 0.01)), at(Math.min(1, u + 0.01))) });
};
/** The pieces of the one ribbon, bottom to top: where on the S-path (u), their scale and a small tilt. */
const Q_RIBBON = [
  { item: "qrise1", u: 0.12, s: 1.0, tilt: 0.1 },
  { item: "qribA", u: 0.38, s: 1.0, tilt: -0.1 },
  { item: "qribB", u: 0.62, s: 1.0, tilt: 0.1 },
  { item: "qwrap", u: 0.9, s: 1.15, tilt: -0.08 },
];

const fanGust = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const rect = boardRect(ctx);
  for (const aim of aimsOf(ctx, true)) {
    const start = centreOf(ctx, ctx.from);
    const c = centreOf(ctx, aim.to);
    const S = SIZE.q;
    // the cast on her card: the `fanburst` strip (radial fox-fire burst) on her centre; created before the blades so they draw over it
    const cast = strip(layer, "q", "fanburst", start, { scale: 1.0 * S, secs: 0.3, from: 0.7 });
    // ONE continuous crimson ribbon (q-3 sheet): painted pieces of the same ribbon, laid along the S-curve from her card up to the target;
    // each reveals in turn with scale + alpha (never a mask), neighbours overlap so they read as one sweep. Created in path order: later ones draw over.
    const end = inside(rect, c, 1.3 * W, 0.6 * W);
    const path = sweepPath(start, end, 0.55, 0.9 * W);
    const fit = clamp(dist(start, c) / (4 * W), 0.65, 1);
    const parts = Q_RIBBON.map((r) => ({ ...r, d: duo(layer, "q", r.item) }));
    const secs = secsFor(start, c, 0.45, 0.55);
    const HOLD = 0.12; // each piece takes this long to unfurl
    let slash: Promise<void> = Promise.resolve();
    const dir = dist(start, c) > 1 ? angleOf(start, c) : Math.PI / 2;
    // gather: the burst blooms on her card before the ribbon leaves
    await wait(layer, 0.1);
    void sparks(layer, "q", "qpetal", start, 4, { dir: path(0.3).ang, cone: 0.7, speed: 230, life: 0.3, gravity: 0, radius: 10, size: 1.0 });
    const T = secs + 0.65;
    let hit = false;
    await over(layer, T, (t) => {
      const now = t * T;
      parts.forEach((r) => {
        const t0 = r.u * secs * 0.75; // the ribbon grows toward the target: pieces start in path order
        const k = clamp((now - t0) / HOLD, 0, 1);
        if (now < t0) return put(r.d, { x: 0, y: -4000 }, 0, 1, 0);
        const q = path(r.u);
        const live = 1 - smooth(now, secs + 0.25, T);
        put(r.d, q.p, r.tilt, SIZE.q * 1.3 * fit * r.s * (0.7 + 0.3 * ease.out(k)), ease.out(k) * live, 0.2);
      });
      if (!hit && now >= secs * 0.95) {
        hit = true;
        jolt(layer, aim.to, 6, dir);
        beats(ctx, aim);
        const hitAt = centreOf(ctx, aim.to); // live: the target's position at impact
        slash = strip(layer, "q", "qslash", hitAt, { scale: 0.95 * S * 1.2, secs: 0.5, fade: 0.42, keys: [[0, 0], [0.3, 3]], rot: dir - Math.PI / 2, keep: rect });
        void strip(layer, "q", "fanburst", hitAt, { scale: 0.7 * S, secs: 0.3, from: 0.7 });
        void sparks(layer, "q", "qpetal", hitAt, 5, { speed: 90, life: 0.7, gravity: 60, radius: 14, size: 1.2 });
      }
    });
    gone(...parts.map((r) => r.d));
    await Promise.all([slash, cast]);
  }
  await wait(layer, 0.1);
};

// ---- E: the swirl ring on the lifted card, then the twin fire flies to the foe opposite ----

const ringTrail: TrailMaker = (layer) => {
  let ring: Duo | null = null;
  let gate = false;
  return (at, t) => {
    if (gate) return;
    if (!ring) ring = duo(layer, "e", "ring");
    const a = smooth(t, 0, 0.14) * (1 - smooth(t, 0.82, 1));
    // slow turn and squash so the oval swirls round the card
    put(ring, at, Math.sin(t * TAU * 0.9) * 0.28, SIZE.e * 0.85 * (1 + 0.06 * Math.sin(t * 9)), a, 0.3, SIZE.e * 0.85 * (1 - 0.14 * Math.sin(t * 7)));
    if (t >= 0.985) {
      gate = true;
      gone(ring);
    }
  };
};

/**
 * E is SELF_MOVING (VFX play in order): the effect moves the cards itself with the shared swap helper. Her card LIFTS and flies to
 * the ally's slot with the `ring` riding it (the move trail), the ally's card slides flat to her old slot; the board applies the
 * engine's lanes silently at the first beat. Only after she has landed does the twin fly from her NEW centre to the foe.
 */
const spiritSwap = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const rect = boardRect(ctx);
  // the ally she trades with: a target standing on her own row, not her own slot
  const mine = ctx.rows.ally.some((p) => dist(p, ctx.from) < 30);
  const ally = ctx.to.find((p) => dist(p, ctx.from) > 30 && ctx.rows.ally.some((q) => dist(q, p) < 30));
  const swaps = mine && !!ally;
  if (swaps && ally) await swapUnits(layer, { hero: ctx.hero, pos: ctx.from }, { hero: ctx.hero, pos: ally }, ctx.palette, { trail: ringTrail(layer, ctx.palette) });
  const aims = aimsOf(ctx, true); // non-damage hops beat here: the lanes are applied after the move
  if (!aims.length) {
    if (!ctx.hops?.length) ctx.onBeat?.(0);
    return;
  }
  for (const aim of aims) {
    // her NEW centre: the slot she now stands on (the ally's old slot); the foe's centre is read now (targets follow the unit)
    const start = centreOf(ctx, swaps && ally ? ally : ctx.hops?.[aim.idx[0]]?.from ?? ctx.from);
    const c = centreOf(ctx, aim.to);
    const dir = dist(start, c) > 1 ? angleOf(start, c) : Math.PI / 2;
    const path = bentPath(start, c, 0.4);
    const S = SIZE.e;
    void flare(layer, "e", "eflare", start, 1.0, 0.22); // E's own cast flare on her NEW centre (created first: the twin draws over it)
    const head = makeHead(layer, "e", "twin", path, 0.32);
    const cs = [copies(layer, "e", "etrail", path, { n: 5, s: 0.8, life: 0.2, a: 0.85, u0: 0.06, u1: 0.92, back: 70, rotAdd: -Math.PI / 2 })];
    const secs = secsFor(start, c, 0.26, 0.34);
    await fly(layer, head, cs, secs, S);
    beats(ctx, aim);
    jolt(layer, aim.to, 6, dir);
    // a thick bright crimson swirl turns on the foe's card (kept inside the card; `evortex3`, e-5 sheet, crimson)
    // the painted ribbon rises into the swirl from below (created first: the swirl draws over it)
    const rib = duo(layer, "e", "eribbon");
    void over(layer, 0.6, (t) => put(rib, shift(c, 0, (-0.54 + 0.1 * t) * W), 0, 1.0, smooth(t, 0, 0.2) * (1 - smooth(t, 0.55, 1)), 0.2)).then(() => gone(rib));
    void strip(layer, "e", "evortex3", shift(c, 0, -0.1 * W), { scale: 1.0, tall: 1.5, from: 0.8, secs: 0.7, keys: [[0, 0], [0.25, 1], [0.5, 2], [0.78, 3]], fade: 0.72, keep: rect });
    await settle(layer, head, cs, 0.16, S, secs);
  }
  await wait(layer, 0.1);
};

// ---- R: the bud flies with a ribbon, the lotus blooms on the prey ----

/** A continuous ribbon of overlapping `rtrail` pieces laid along the whole path: grows with the head, fades from the caster's end. */
const ribbonOf = (layer: Layer, path: PathFn, from: Pt, to: Pt): { grow: (u: number) => void; reel: (p: number) => void; done: () => void } => {
  const fr = ITEMS.get("r/rtrail")?.[0];
  const len = Math.max(40, (fr ? fr.w * fr.k : 0) * K * SIZE.r * 0.7);
  const n = clamp(Math.ceil(dist(from, to) * 1.2 / (len * 0.6)), 4, 24);
  const cs = Array.from({ length: n }, (_, k) => ({ d: duo(layer, "r", "rtrail"), u: (k + 0.5) / n, s: SIZE.r * 0.7 * vary(k, 11) }));
  const place = (c: (typeof cs)[number], a: number): void => {
    const q = path(c.u);
    put(c.d, q.p, q.ang, c.s, a, 0.2, c.s * 2.6); // a thick, continuous tether (2x the old thickness)
  };
  let reach = 0;
  let reeled = 0;
  const draw = (): void =>
    cs.forEach((c, k) => {
      const shown = smooth(reach, c.u - 0.04, c.u + 0.02);
      // the tether is reeled in from the caster's end toward the target
      const gone = smooth(reeled, (k / n) * 0.7, (k / n) * 0.7 + 0.3);
      place(c, 0.85 * shown * (1 - gone));
    });
  return {
    grow: (u) => { reach = u; draw(); },
    reel: (p) => { reeled = p; draw(); },
    done: () => gone(...cs.map((c) => c.d)),
  };
};

const enthrall = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const rect = boardRect(ctx);
  for (const aim of aimsOf(ctx, true)) {
    const start = centreOf(ctx, ctx.from);
    const c = centreOf(ctx, aim.to);
    const dir = dist(start, c) > 1 ? angleOf(start, c) : Math.PI / 2;
    const path = bentPath(start, c, 0.6);
    const S = SIZE.r;
    // creation order = draw order: R's own flare, then the ribbon, then the bud head (the head draws over the ribbon)
    const cast = flare(layer, "r", "rflare", start, 1.0 * SIZE.r, 0.2);
    const ribbon = ribbonOf(layer, path, start, c);
    const head = makeHead(layer, "r", "bud", path, 0.3);
    await cast;
    const secs = secsFor(start, c, 0.4, 0.5);
    await over(layer, secs, (t) => {
      const u = accel(t);
      head.place(u, Math.min(1, t * 10), clamp((u - 0.1) * 1.2, 0, 1), S);
      ribbon.grow(u);
    });
    head.place(1, 1, 1, S);
    ribbon.grow(1);
    await wait(layer, 0.12); // hit-stop: the biggest moment, the ribbon still links her to the prey
    jolt(layer, aim.to, 8, dir, 0.26);
    void sparks(layer, "r", "rpetal", c, 12, { speed: 190, life: 0.6, gravity: 40, radius: 20, size: 1.4 });
    const bloom = strip(layer, "r", "lotus2", c, { scale: 1.2, glow: 0.2, from: 0.6, secs: 0.75, spin: 0.35, keys: [[0, 0], [0.2, 1], [0.38, 2], [0.62, 2], [0.88, 3]], fade: 0.8, keep: rect });
    void settle(layer, head, [], 0.2, S, 0);
    // VFX first, state after: the damage and the charm icon show when the lotus reaches full bloom (frame 2 at 0.38 of the 0.75 s strip, held to 0.62)
    const state = wait(layer, 0.38 * 0.75).then(() => beats(ctx, aim));
    // full bloom is reached at 0.38 of the 0.75 s strip: hold the ribbon until then, then reel it in over ~0.3 s
    const HOLD = 0.285;
    await over(layer, HOLD + 0.3, (t) => ribbon.reel(smooth(t * (HOLD + 0.3), HOLD, HOLD + 0.3)));
    ribbon.done();
    await Promise.all([bloom, state]);
  }
  await wait(layer, 0.1);
};

defineVariant("rinka", "rinka", "rinka-lead · lửa hồ ly, quạt gió, xoáy đổi chỗ, sen mê hoặc (painted sheets 2026-12-04)", () => {
  KIT.loadSheets();
  registerSkillVfx(basicKey("rinka"), basic, "Đánh thường · lửa hồ ly");
  registerSkillVfx(skillKey("rinka", "p"), foxDash, "Nội tại · Hồ Ly Lướt");
  registerSkillVfx(skillKey("rinka", "q"), fanGust, "Q · Fan Gust");
  registerSkillVfx(skillKey("rinka", "e"), spiritSwap, "E · Spirit Swap");
  registerMoveTrail("rinka", ringTrail);
  SELF_MOVING.add(skillKey("rinka", "e")); // the effect lifts and slides the cards itself, then the twin flies
  registerSkillVfx(skillKey("rinka", "r"), enthrall, "R · Enthrall");
  defineStatusReactions({ "rinka.foxDash": "rinka_p" });
});
