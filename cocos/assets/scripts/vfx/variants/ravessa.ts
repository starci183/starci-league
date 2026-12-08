// Variant "ravessa" (lead D, 2026-12-05): fresh imagegen kits, built on sheetkit.ts the way rinka.ts is.
// Every piece was painted FRESH by Codex imagegen (kit pages: solids on magenta, light on black; art/ravessa/vfx/kit/), split only through
// empty space and packed to resources/vfx/ravessa/<skill>-<n>-spritesheet (1 cell = 1 card width). Nothing is cut from a mockup. Code only
// moves, scales, rotates, fades and repeats the painted pieces. Look target: art/ravessa/vfx/mockup/fx-<slot>.png (one shared palette:
// jade + gold-yellow heart + violet shadow rims, steel blade tips). Weapons are ONLY the kunai blade TIP (painted `tip` / `tip2`: the last
// third of the blade, its back end dissolving into jade light): never a grip, ring, hand, arm or body.
//
// BLENDING (as rinka.ts): light pieces were cut from black (alpha = luminance). Each is drawn as a "duo": the NORMAL-blend frame at full
// alpha (keeps the jade on bright portraits) plus an additive copy at ~0.25 alpha for the glow. Solid tips get a faint glow copy only.
//
// Slots (spec: art/ravessa/vfx/spec.tsv):
//   basic  MELEE, light pierce: the `tip` appears below-LEFT of the target and thrusts up-right along its own axis into the card centre
//          (0.06 s gather, 0.16 s ease-in, 2 ghosts), the `bsmear` streak trailing it; 3-frame hit-stop, `bflash` strip + 4 `bspark`, jolt.
//   P      on SELF only (Lá Bài Rơi gains Lưỡi Ngọc): the `pswirl` strip closes round her card while 6 `tip2` spiral in (each with a
//          `ptrail` copy behind it) and melt into the `ppulse` on her centre. Plays once per landing.
//   Q      MELEE, medium pierce: a bigger `tip` sweeps up from below-RIGHT along a curve round the card's right side with the `qcres`
//          crescent smear (alpha + scale, never a fill), stabs the centre pointing up-left; 4-frame hit-stop, `qstar` strip, `qring`, 5 `qleaf`.
//   E      SELF_MOVING (shared swapUnits lift-and-fly does the move): `eshadow` strip on her card (she melts into shadow) + `esmoke`, the
//          swap, `eshadow` again where she lands (the Bóng), then a small `tip` flicks onto the chosen enemy's centre with the `eburst`
//          strip (no damage: no hit-stop, no shake). No figure, no arm, nothing travels between the cards.
//   R      the `rflare` on her centre, the `lotus` strip rises from her card centre into the river and blooms; thin `rtrail` streams grow
//          from the lotus heart to the 1-3 targets; 9 `tip2` heads fly lotus -> target 1-2-3 x3 (head + trail copies), each hit an `rstar`;
//          the last one a 0.1 s hit-stop, the big `rstar` and a heavy jolt. Then the lotus dissolves.
//   dodge  setDodgeHook: `eshadow` stands where she stood, the `eblow` streak passes through it, it tears into `esmoke`.
import { gfx } from "cc";
import { angleOf, clamp, dist, drop, ease, hash, makeKit, mix, over, polar, pose, shift, smooth, TAU, wait, type Layer, type Piece } from "./sheetkit";
import { basicKey, registerSkillVfx, SELF_MOVING, setDodgeHook, skillKey } from "../registry";
import { defineStackReactions } from "../reactions";
import { boardCardAt, swapUnits } from "../swap";
import type { Pt, VfxCtx } from "../types";
import { defineVariant } from "./index";
import "../scenarios/ravessa";

const KIT = makeKit("vfx/ravessa", ["basic", "p", "q", "e", "r"]);
const { ITEMS, K, W, spr, framesOf, centreOf, jolt, vary } = KIT;

/** Global size factor per skill (times the true sheet size), matched to the mockups' peak frames. */
const SIZE = { basic: 1.0, p: 1.0, q: 1.0, e: 1.0, r: 1.0 };
/** Size of the blade tip per skill, in card widths (its painted length): basic smallest, Q bigger, R/P small heads. */
const TIP_W = { basic: 0.65, q: 0.75, p: 0.32, e: 0.5, r: 0.36 }; // r2: basic/Q tips at the mockup length (pierce ~0.6-0.8 W)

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
const put = (d: Duo, at: Pt, rot: number, sx: number, a: number, glow = 0.2, sy = sx): void => {
  pose(d.n, at, rot, sx, a, sy);
  pose(d.g, at, rot, sx * 1.02, a * glow, sy * 1.02);
};
const gone = (...ds: Duo[]): void => ds.forEach((d) => drop(d.n, d.g));
const hide = (d: Duo): void => put(d, { x: 0, y: -4000 }, 0, 1, 0);

/** Painted width / height of an item at scale 1 (px on the board; a strip's biggest stage), 0 until the sheet is loaded. */
const sizeOf = (skill: string, name: string): { w: number; h: number } => {
  const fs = ITEMS.get(`${skill}/${name}`) ?? [];
  return { w: Math.max(0, ...fs.map((f) => f.w * f.k * K)), h: Math.max(0, ...fs.map((f) => f.h * f.k * K)) };
};
/** Scale that makes an item `wW` card widths along its LONG side. */
const fitLong = (skill: string, name: string, wW: number): number => {
  const s = sizeOf(skill, name);
  const long = Math.max(s.w, s.h);
  return long > 0 ? (wW * W) / long : 1;
};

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
const nearest = (row: Pt[], p: Pt): number => row.reduce((best, q, i) => (dist(q, p) < dist(row[best], p) ? i : best), 0);

interface Bearing { p: Pt; ang: number }
type PathFn = (u: number) => Bearing;
/** Quadratic curve a -> c1 -> b with its heading. */
const quad = (a: Pt, c1: Pt, b: Pt): PathFn => (u) => {
  const v = 1 - u;
  const p = { x: v * v * a.x + 2 * u * v * c1.x + u * u * b.x, y: v * v * a.y + 2 * u * v * c1.y + u * u * b.y };
  const d = { x: 2 * v * (c1.x - a.x) + 2 * u * (b.x - c1.x), y: 2 * v * (c1.y - a.y) + 2 * u * (b.y - c1.y) };
  return { p, ang: Math.atan2(d.y, d.x) };
};
/** Leaves `a` straight along the row direction (unrotated launch), then bends onto `b`. */
const bentPath = (a: Pt, b: Pt, lift = 0.45): PathFn => {
  if (Math.abs(b.y - a.y) < 1) {
    const ang = angleOf(a, b);
    return (u) => ({ p: mix(a, b, u), ang });
  }
  return quad(a, { x: a.x, y: a.y + lift * (b.y - a.y) }, b);
};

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

// ---- strips, particles, flares ----

interface StripOpts {
  scale?: number;
  /** Start scale factor (grows to 1 over the first half). */
  from?: number;
  secs: number;
  rot?: number;
  /** Radians the strip turns over its life. */
  spin?: number;
  /** [progress 0..1, frame position] keys, linear in between (a plateau holds a frame). */
  keys?: [number, number][];
  /** Progress at which everything fades. */
  fade?: number;
  rise?: number;
  glow?: number;
  /** Peak alpha. */
  peak?: number;
  keep?: Rect;
  /** `at` is the FOOT (bottom centre) of every stage: each trimmed stage frame stands on it (plumes rising from a card). */
  foot?: boolean;
}
/** A strip: its painted stages crossfade (alpha only, never a fill) while it grows with a small overshoot, then the last fades. */
const strip = (layer: Layer, skill: string, name: string, at: Pt | (() => Pt), o: StripOpts): Promise<void> => {
  const n = framesOf(skill, name);
  const frs = ITEMS.get(`${skill}/${name}`);
  const st = Array.from({ length: n }, (_, i) => duo(layer, skill, name, i));
  const keys = o.keys ?? [[0, 0], [0.7, n - 1]];
  const posAt = (t: number): number => {
    if (t <= keys[0][0]) return keys[0][1];
    for (let j = 1; j < keys.length; j++) {
      if (t <= keys[j][0]) return keys[j - 1][1] + ((keys[j][1] - keys[j - 1][1]) * (t - keys[j - 1][0])) / Math.max(1e-6, keys[j][0] - keys[j - 1][0]);
    }
    return keys[keys.length - 1][1];
  };
  const wMax = Math.max(40, ...(frs ?? []).map((f) => f.w * f.k)) * K;
  const hMax = Math.max(40, ...(frs ?? []).map((f) => f.h * f.k)) * K;
  return over(layer, o.secs, (t) => {
    const pos = posAt(t);
    const f0 = o.from ?? 0.8;
    const s = (o.scale ?? 1) * (f0 + (1 - f0) * ease.out(Math.min(1, t * 2.2)) + 0.05 * Math.sin(Math.PI * Math.min(1, t * 2)));
    const fade = (1 - smooth(t, o.fade ?? 0.7, 1)) * Math.min(1, t * 12) * (o.peak ?? 1);
    const base = typeof at === "function" ? at() : at;
    let q = shift(base, 0, (o.rise ?? 0) * ease.out(t));
    if (o.keep) q = inside(o.keep, q, wMax * s, hMax * s);
    st.forEach((d, i) => {
      const qi = o.foot && frs?.[i] ? shift(q, 0, 0.5 * frs[i].h * frs[i].k * K * s) : q;
      put(d, qi, (o.rot ?? 0) + (o.spin ?? 0) * t, s, clamp(1 - Math.abs(pos - i), 0, 1) * fade, o.glow ?? 0.2);
    });
  }).then(() => gone(...st));
};

interface SparkOpts { dir?: number; cone?: number; speed?: number; life?: number; gravity?: number; delay?: number; radius?: number; size?: number; glow?: number }
/** `n` copies of a painted particle with random velocity, spin, size, life and fade. */
const sparks = (layer: Layer, skill: string, item: string, at: Pt, n: number, o: SparkOpts = {}): Promise<void> => {
  const seed = Math.random() * 100;
  const nf = Math.max(1, framesOf(skill, item));
  const ps = Array.from({ length: n }, (_, i) => ({
    d: duo(layer, skill, item, i % nf),
    a: (o.dir ?? 0) + (hash(seed, i, 1) - 0.5) * (o.cone ?? TAU),
    v: (o.speed ?? 140) * (0.5 + 0.7 * hash(seed, i, 2)),
    life: (o.life ?? 0.5) * (0.7 + 0.6 * hash(seed, i, 3)),
    d0: (o.delay ?? 0.04) * hash(seed, i, 4),
    spin: (hash(seed, i, 5) - 0.5) * 9,
    size: (o.size ?? 1) * vary(seed, i),
    r0: (o.radius ?? 6) * hash(seed, i, 7),
  }));
  const total = Math.max(...ps.map((q) => q.life + q.d0)) + 0.02;
  return over(layer, total, (t) => {
    const s = t * total;
    ps.forEach(({ d, a, v, life, d0, spin, size, r0 }, i) => {
      if (s < d0) return hide(d);
      const k = clamp((s - d0) / life, 0, 1);
      const q = shift(polar(at, a, r0 + v * life * ease.out(k)), 0, -(o.gravity ?? 80) * 0.5 * (k * life) ** 2);
      put(d, q, spin * k * 3 + hash(i, 9) * TAU, size * (1 - 0.4 * k), (1 - smooth(k, 0.5, 1)) * Math.min(1, k * 10), o.glow ?? 0.3);
    });
  }).then(() => gone(...ps.map((q) => q.d)));
};

/** A soft flare piece on a point: grows and fades (alpha + scale). */
const flare = (layer: Layer, skill: string, name: string, at: Pt, s: number, secs: number, peak = 0.9): Promise<void> => {
  const d = duo(layer, skill, name, 0);
  return over(layer, secs, (t) => put(d, at, 0, s * (0.6 + 0.5 * ease.out(t)), Math.sin(Math.PI * Math.min(1, t * 0.95 + 0.05)) * peak, 0.3)).then(() => gone(d));
};

// ---- the blade tip (painted pointing UP, its point at the TOP of the frame) ----

interface Tip { place: (point: Pt, heading: number, a: number, s: number) => void; done: () => void }
/** A tip whose POINT sits on `point`, pointing along `heading` (rad, y up); `ghosts` fading copies sit behind it at given points. */
const tipOf = (layer: Layer, skill: string, name: string): Tip => {
  const d = duo(layer, skill, name);
  return {
    place: (point, heading, a, s) => {
      const h = sizeOf(skill, name).h * s;
      put(d, polar(point, heading, -0.47 * h), heading - Math.PI / 2, s, a, 0.18);
    },
    done: () => gone(d),
  };
};

// ---- basic ----

/** Thrust heading of the basic (up-right, from below-left of the card, like fx-basic). */
const B_HEAD = 0.72;

const basic = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const aims = aimsOf(ctx, false);
  await Promise.all(
    aims.map(async (aim, k) => {
      await wait(layer, 0.12 * k);
      const c = centreOf(ctx, aim.to);
      const S = fitLong("basic", "tip", TIP_W.basic) * SIZE.basic;
      const SM = fitLong("basic", "bsmear", 0.7) * SIZE.basic;
      const h = B_HEAD + (k % 2 ? -0.25 : 0);
      const D = 0.6 * W;
      const at = (u: number): Pt => polar(c, h, -D * (1 - u));
      // creation order = draw order: smear, ghosts, tip
      const smear = duo(layer, "basic", "bsmear");
      const ghosts = [tipOf(layer, "basic", "tip"), tipOf(layer, "basic", "tip")];
      const tip = tipOf(layer, "basic", "tip");
      const smH = sizeOf("basic", "bsmear").h * SM;
      const smearAt = (u: number, a: number): void => put(smear, polar(at(u), h, -0.5 * smH - 0.12 * W), h - Math.PI / 2, SM * (0.9 + 0.1 * u), a, 0.3);
      // gather: the tip fades in just below-left, a tiny pull back
      await over(layer, 0.06, (t) => {
        tip.place(at(-0.08 * t), h, t, S);
        smearAt(0, 0);
      });
      await over(layer, 0.16, (t) => {
        const u = ease.in(t);
        tip.place(at(u), h, 1, S);
        ghosts.forEach((g, i) => g.place(at(Math.max(0, u - 0.2 * (i + 1))), h, 0.35 * 0.6 ** i * smooth(u, 0.15, 0.5), S * (1 - 0.04 * (i + 1))));
        smearAt(u, smooth(u, 0.1, 0.55) * 0.95);
      });
      ghosts.forEach((g) => g.done());
      tip.place(c, h, 1, S);
      await wait(layer, 0.05); // hit-stop, 3 frames (light pierce)
      beats(ctx, aim);
      jolt(layer, aim.to, 3, h, 0.16);
      const fl = strip(layer, "basic", "bflash", c, { scale: fitLong("basic", "bflash", 0.9) * SIZE.basic, secs: 0.35, from: 0.8, fade: 0.55, keys: [[0, 0], [0.12, 1], [0.35, 2], [0.7, 3]] });
      void sparks(layer, "basic", "bspark", c, 4, { dir: h, cone: 2.2, speed: 120, life: 0.3, gravity: 60, radius: 6, size: 1 });
      // the steel tip stays ON TOP of the flash (created after it) and reads for ~3 more frames before it fades
      const top = tipOf(layer, "basic", "tip");
      top.place(c, h, 1, S);
      tip.done();
      await over(layer, 0.26, (t) => {
        top.place(polar(c, h, 3 * t), h, 1 - smooth(t, 0.2, 1), S);
        smearAt(1, 0.95 * (1 - smooth(t, 0, 0.7)));
      });
      top.done();
      gone(smear);
      await fl;
    }),
  );
  await wait(layer, 0.05);
};

// ---- P: Lá Bài Rơi, one beat on her own card ----

const LAST_P = new Map<string, number>();
const P_WINDOW_MS = 900;

const fallenBlades = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const me = centreOf(ctx, ctx.from);
  const key = `${Math.round(me.x)},${Math.round(me.y)}`;
  const now = Date.now();
  if (now - (LAST_P.get(key) ?? -1e9) < P_WINDOW_MS) {
    ctx.onBeat?.(0);
    return;
  }
  LAST_P.set(key, now);
  const S = fitLong("p", "tip2", TIP_W.p) * SIZE.p;
  const TR = fitLong("p", "ptrail", 0.34) * SIZE.p;
  // the swirl ring (created first: the blades draw over it)
  const swirl = strip(layer, "p", "pswirl", me, { scale: fitLong("p", "pswirl", 1.45) * SIZE.p, secs: 0.85, from: 0.85, spin: -0.5, fade: 0.72, keys: [[0, 0], [0.3, 1], [0.62, 1], [0.92, 2]] });
  const N = 6;
  const blades = Array.from({ length: N }, (_, i) => ({ trail: duo(layer, "p", "ptrail"), tip: tipOf(layer, "p", "tip2"), a0: (i / N) * TAU + 0.3, d0: 0.03 * i }));
  const R0 = 0.78 * W;
  const SPIN = 2.1; // radians each blade turns while it spirals in
  const posOf = (a0: number, u: number): Pt => {
    const r = R0 * (1 - 0.88 * u);
    const a = a0 + SPIN * u;
    return { x: me.x + Math.cos(a) * r, y: me.y + Math.sin(a) * r * 0.92 };
  };
  let pulse: Promise<void> = Promise.resolve();
  let beat = false;
  const T = 0.62;
  await over(layer, T, (t) => {
    const s = t * T;
    blades.forEach((b) => {
      const k = clamp((s - 0.08 - b.d0) / 0.42, 0, 1);
      const u = ease.in(k) * 0.6 + k * 0.4;
      const p = posOf(b.a0, u);
      const q = posOf(b.a0, Math.min(1, u + 0.02));
      const heading = Math.atan2(q.y - p.y, q.x - p.x);
      const a = smooth(s, 0.02 + b.d0, 0.12 + b.d0) * (1 - smooth(k, 0.85, 1));
      put(b.trail, polar(p, heading, -0.55 * sizeOf("p", "ptrail").h * TR), heading - Math.PI / 2, TR, a * 0.8, 0.3);
      b.tip.place(p, heading, a, S * (1 - 0.25 * u));
    });
    if (!beat && s >= 0.46) {
      beat = true;
      pulse = strip(layer, "p", "ppulse", me, { scale: fitLong("p", "ppulse", 0.7) * SIZE.p, secs: 0.4, from: 0.5, fade: 0.6 });
      ctx.onBeat?.(0); // VFX first: the Lưỡi Ngọc number changes as the blades melt in
      (ctx.hops ?? []).forEach((_, i) => i > 0 && ctx.onBeat?.(i));
    }
  });
  blades.forEach((b) => {
    gone(b.trail);
    b.tip.done();
  });
  if (!beat) ctx.onBeat?.(0);
  await Promise.all([pulse, swirl]);
};

// ---- Q: Chém Ngọc, a melee crescent stab from below-RIGHT ----

const bladeToss = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  for (const aim of aimsOf(ctx, true)) {
    const c = centreOf(ctx, aim.to);
    // mirrored at the right corner (the crescent swings round the card's left side there)
    const lane = nearest(ctx.rows.foe.length ? ctx.rows.foe : [aim.to], aim.to);
    const m = lane >= 4 && dist(aim.to, ctx.rows.foe[4] ?? aim.to) < 30 ? -1 : 1;
    // fx-q: the tip sweeps up round the card's right side and stabs in pointing LEFT (slightly up)
    const path = quad({ x: c.x + m * 0.5 * W, y: c.y - 0.85 * W }, { x: c.x + m * 0.95 * W, y: c.y - 0.08 * W }, c);
    const S = fitLong("q", "tip", TIP_W.q) * SIZE.q;
    const CS = fitLong("q", "qcres", 1.15) * SIZE.q;
    // creation order = draw order: crescent smear, ring, ghosts, tip; the star and leaves later (on top)
    const cres = duo(layer, "q", "qcres");
    const ghosts = [tipOf(layer, "q", "tip"), tipOf(layer, "q", "tip"), tipOf(layer, "q", "tip")];
    const tip = tipOf(layer, "q", "tip");
    const cresAt = path(0.52).p;
    const cresPlace = (a: number, grow: number): void => put(cres, shift(cresAt, m * 0.06 * W, 0), 0, CS * (0.88 + 0.12 * grow) * m, a, 0.3, CS * (0.88 + 0.12 * grow));
    // gather: the tip fades in at the start of the arc
    await over(layer, 0.1, (t) => {
      const b = path(0);
      tip.place(polar(b.p, b.ang, -0.06 * W * t), b.ang, t, S);
      cresPlace(0, 0);
    });
    await over(layer, 0.2, (t) => {
      const u = ease.in(t) * 0.75 + t * 0.25;
      const b = path(u);
      tip.place(b.p, b.ang, 1, S);
      ghosts.forEach((g, i) => {
        const gb = path(Math.max(0, u - 0.14 * (i + 1)));
        g.place(gb.p, gb.ang, 0.32 * 0.65 ** i * smooth(u, 0.15, 0.45), S * (1 - 0.04 * (i + 1)));
      });
      cresPlace(smooth(u, 0.05, 0.6) * 0.95, ease.out(u));
    });
    ghosts.forEach((g) => g.done());
    const end = path(1);
    tip.place(end.p, end.ang, 1, S);
    await wait(layer, 0.066); // hit-stop, 4 frames (medium pierce)
    beats(ctx, aim);
    jolt(layer, aim.to, 4, end.ang, 0.2);
    const hit = centreOf(ctx, aim.to);
    const ring = duo(layer, "q", "qring");
    const RS = fitLong("q", "qring", 1.05) * SIZE.q;
    const ringLife = over(layer, 0.42, (t) => put(ring, hit, -0.9 * t, RS * (0.85 + 0.2 * ease.out(t)), smooth(t, 0, 0.12) * (1 - smooth(t, 0.45, 1)) * 0.9, 0.3)).then(() => gone(ring));
    const star = strip(layer, "q", "qstar", hit, { scale: fitLong("q", "qstar", 1.3) * SIZE.q, secs: 0.45, from: 0.8, fade: 0.55, keys: [[0, 0], [0.12, 1], [0.35, 2], [0.7, 3]] });
    void sparks(layer, "q", "qleaf", hit, 5, { speed: 110, life: 0.5, gravity: 40, radius: 10, size: 1.0 });
    // the steel tip stays ON TOP of the star (created after it) and reads for ~3 more frames before it fades
    const top = tipOf(layer, "q", "tip");
    top.place(end.p, end.ang, 1, S);
    tip.done();
    await over(layer, 0.3, (t) => {
      top.place(polar(end.p, end.ang, 4 * t), end.ang, 1 - smooth(t, 0.2, 1), S);
      cresPlace(0.95 * (1 - smooth(t, 0, 0.9)), 1);
    });
    top.done();
    gone(cres);
    await Promise.all([star, ringLife]);
  }
  await wait(layer, 0.05);
};

// ---- E: Bước Bóng, the shadow on her card, the shared swap, the shadow where she lands, a tip flick on the chosen enemy ----

/** Where Ravessa stood when her last Shadow Step began (kept for debugging; r2 dodge draws on her current card). */
let stepFrom: Pt | null = null;

/** The Bóng plumes (kit e-L3, r3): a LEFT and a RIGHT painted flame column, one at each side edge of her card, their soft painted
 *  feet standing on its lower edge (no base line). fx-e: columns ~1.9 W tall hugging the card, peak stage held so it reads. */
const E_PLUME = 1.9; // column height in W (long side of the tallest left stage; the right column shares the same page scale)
const E_EDGE = 0.64; // column centres at the card's side edges (W)
const shadowFlash = (layer: Layer, at: Pt, secs: number, peak = 1): Promise<void> => {
  const S = fitLong("e", "eshadowL", E_PLUME) * SIZE.e;
  const o: StripOpts = { scale: S, secs, from: 0.85, rise: 0.05 * W, fade: 0.78, peak, glow: 0.2, foot: true, keys: [[0, 0], [0.14, 1], [0.62, 1], [0.84, 2], [1, 3]] };
  const foot = shift(at, 0, -0.8 * W);
  return Promise.all([strip(layer, "e", "eshadowL", shift(foot, -E_EDGE * W, 0), o), strip(layer, "e", "eshadowR", shift(foot, E_EDGE * W, 0), o)]).then(() => undefined);
};

const shadowStep = async (ctx: VfxCtx): Promise<void> => {
  const { layer, from } = ctx;
  const c0 = centreOf(ctx, from);
  stepFrom = c0;
  const foe = ctx.to.find((p) => ctx.rows.foe.some((q) => dist(q, p) < 30)) ?? ctx.to[0];
  const mine = nearest(ctx.rows.ally, from);
  const lane = foe ? nearest(ctx.rows.foe, foe) : mine;
  const there = ctx.rows.ally[lane];
  const swaps = !!foe && !!there && lane !== mine && dist(there, from) > 30 && !!boardCardAt(layer, there);
  // 1. she melts into shadow on her card
  const smoke1 = sparks(layer, "e", "esmoke", c0, 5, { dir: Math.PI / 2, cone: 2.4, speed: 60, life: 0.5, gravity: -40, radius: 0.3 * W, size: 1.2, glow: 0.15 });
  const melt = shadowFlash(layer, c0, 0.8);
  await wait(layer, 0.45);
  // 2. the shared card move: her card lifts and flies to the ally's slot, the ally slides flat to hers
  if (swaps && there) await swapUnits(layer, { hero: ctx.hero, pos: from }, { hero: ctx.hero, pos: there }, ctx.palette);
  const landed = swaps && there ? centreOf(ctx, there) : c0;
  // 3. the Bóng: the shadow rises once where she now stands
  const shade = shadowFlash(layer, landed, 0.75, 0.9);
  if (!foe) {
    (ctx.hops ?? []).forEach((_, i) => ctx.onBeat?.(i));
    if (!ctx.hops?.length) ctx.onBeat?.(0);
    await Promise.all([melt, shade, smoke1]);
    return;
  }
  // 4. a small blade tip flicks onto the chosen enemy's centre (from below: she now faces it), the jade-violet burst there
  const c = centreOf(ctx, foe);
  const h = angleOf(landed, c) || Math.PI / 2;
  const S = fitLong("e", "tip", TIP_W.e) * SIZE.e;
  const tip = tipOf(layer, "e", "tip");
  const D = 0.5 * W;
  await over(layer, 0.16, (t) => {
    const u = ease.in(t);
    tip.place(polar(c, h, -D * (1 - u)), h, Math.min(1, t * 6), S);
  });
  (ctx.hops ?? []).forEach((_, i) => ctx.onBeat?.(i));
  if (!ctx.hops?.length) ctx.onBeat?.(0);
  const burst = strip(layer, "e", "eburst", c, { scale: fitLong("e", "eburst", 1.15) * SIZE.e, secs: 0.55, from: 0.8, fade: 0.65, keys: [[0, 0], [0.1, 1], [0.45, 1], [0.7, 2], [0.9, 3]] });
  await over(layer, 0.16, (t) => tip.place(polar(c, h, 3 * t), h, 1 - smooth(t, 0, 1), S));
  tip.done();
  await Promise.all([burst, melt, shade, smoke1]);
};

// ---- R: Sen Ngọc, the lotus and nine thrown blade tips ----

/** A thin stream of overlapping `rtrail` copies along `path`: grows with `grow(u)`, fades with `fade(a)`. */
const streamOf = (layer: Layer, path: PathFn, len: number): { set: (reach: number, a: number) => void; done: () => void } => {
  const s = fitLong("r", "rtrail", 0.75) * SIZE.r; // r2: straight thick ribbon (kit r-L2), copies overlap along the path
  const pl = Math.max(20, sizeOf("r", "rtrail").h * s);
  const n = clamp(Math.ceil(len / (pl * 0.4)), 3, 30);
  const cs = Array.from({ length: n }, (_, k) => ({ d: duo(layer, "r", "rtrail"), u: (k + 0.5) / n, s: s * (0.9 + 0.2 * hash(k, 3)) }));
  return {
    set: (reach, a) =>
      cs.forEach((c) => {
        const q = path(c.u);
        put(c.d, q.p, q.ang - Math.PI / 2, c.s, a * 0.8 * smooth(reach, c.u - 0.06, c.u + 0.02), 0.25, c.s);
      }),
    done: () => gone(...cs.map((c) => c.d)),
  };
};

/** Painted ends of the curved stream pieces (kit r-L3, fractions of the trimmed frame, y down): start = bottom end (at the lotus), end = far tip. */
const CURVE_ENDS: Record<string, { s: [number, number]; e: [number, number] }> = {
  rcurve1: { s: [0.023, 0.86], e: [0.849, 0.027] },
  rcurve2: { s: [0.03, 0.836], e: [0.88, 0.071] },
};
/** The thrown heads' flight: straight up to the opposite lane, else rising then bending out like the painted curve. */
const flightOf = (a: Pt, b: Pt, d: number): PathFn => (d === 0 ? bentPath(a, b, 0.1) : quad(a, { x: a.x + 0.15 * (b.x - a.x), y: a.y + 0.9 * (b.y - a.y) }, b));
/** One whole painted curved stream from the lotus heart to a target `d` columns aside (rcurve1 / rcurve2, mirrored for the left side):
 *  its painted start sits on the heart and its painted tip on the target (one uniform scale + rotation; revealed by alpha only). */
const curveOf = (layer: Layer, heart: Pt, to: Pt, d: number): { set: (reach: number, a: number) => void; done: () => void } => {
  const name = Math.abs(d) >= 2 ? "rcurve2" : "rcurve1";
  const m = d < 0 ? -1 : 1;
  const sz = sizeOf("r", name);
  const ends = CURVE_ENDS[name];
  const local = (f: [number, number]): Pt => ({ x: m * (f[0] - 0.5) * sz.w, y: (0.5 - f[1]) * sz.h });
  const s0 = local(ends.s);
  const e0 = local(ends.e);
  const sc = dist(heart, to) / Math.max(1, dist(s0, e0));
  const rot = angleOf(heart, to) - angleOf(s0, e0);
  const v = { x: s0.x * sc, y: s0.y * sc };
  const centre = { x: heart.x - (v.x * Math.cos(rot) - v.y * Math.sin(rot)), y: heart.y - (v.x * Math.sin(rot) + v.y * Math.cos(rot)) };
  const piece = duo(layer, "r", name);
  return {
    set: (reach, a) => put(piece, centre, rot, sc * m, 0.9 * a * smooth(reach, 0, 0.8), 0.25, sc),
    done: () => gone(piece),
  };
};

const emeraldLotus = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const me = centreOf(ctx, ctx.from);
  const mineLane = nearest(ctx.rows.ally, ctx.from);
  const aims = aimsOf(ctx, true).map((a) => ({ a, c: centreOf(ctx, a.to), d: nearest(ctx.rows.foe, a.to) - mineLane })).sort((x, y) => x.d - y.d);
  // the lotus heart: from her card centre up into the river (0.42 of the way to the enemy row, like fx-r)
  const rowY = aims.length ? aims[0].c.y : me.y + 3.1 * W;
  const heart = { x: me.x, y: me.y + 0.42 * (rowY - me.y) };
  const LS = fitLong("r", "lotus", 2.0) * SIZE.r; // r2: fx-r lotus measured ~2 W wide on the board
  // creation order: flare, lotus, streams, then heads (on top), then the hits
  void flare(layer, "r", "rflare", me, fitLong("r", "rflare", 0.7), 0.35);
  const lotusFr = Array.from({ length: framesOf("r", "lotus") }, (_, i) => duo(layer, "r", "lotus", i));
  let lotusPos = 0;
  let lotusA = 0;
  let lotusAt = me;
  let lotusS = 0.5;
  const drawLotus = (): void => lotusFr.forEach((d, i) => put(d, lotusAt, 0, LS * lotusS, clamp(1 - Math.abs(lotusPos - i), 0, 1) * lotusA, 0.3));
  const paths = aims.map((x) => flightOf(heart, x.c, x.d));
  const streams = aims.map((x, i) => (x.d === 0 ? streamOf(layer, paths[i], dist(heart, x.c)) : curveOf(layer, heart, x.c, x.d)));
  // 1. the lotus is born on her centre and rises into the river while it opens (stages 0 -> 2)
  await over(layer, 0.45, (t) => {
    const e = ease.out(t);
    lotusAt = mix(me, heart, e);
    lotusS = 0.5 + 0.5 * e;
    lotusA = Math.min(1, t * 5);
    lotusPos = 2 * smooth(t, 0.1, 0.95);
    drawLotus();
  });
  // 2. the streams grow from the heart to the targets
  await over(layer, 0.2, (t) => {
    lotusS = 1 + 0.02 * Math.sin(t * 9);
    drawLotus();
    streams.forEach((s) => s.set(ease.out(t), 1));
  });
  // 3. nine throws, 1-2-3 x3 (left, opposite, right as present), a little quicker each round
  const FLY = [0.2, 0.16, 0.13];
  const GAP = [0.13, 0.1, 0.08];
  const order = [0, 1, 2].flatMap((r) => aims.map((x, i) => ({ r, x, i })));
  const HS = fitLong("r", "tip2", TIP_W.r) * SIZE.r;
  const TS = fitLong("r", "rtrail2", 0.5) * SIZE.r;
  const throwOne = async (r: number, x: (typeof aims)[number], i: number, last: boolean): Promise<void> => {
    const spot = shift(x.c, [-0.16, 0, 0.16][r] * W, [-0.06, 0.04, -0.02][r] * W);
    const path = flightOf(heart, spot, x.d);
    const trails = [duo(layer, "r", "rtrail2"), duo(layer, "r", "rtrail2"), duo(layer, "r", "rtrail2")];
    const head = tipOf(layer, "r", "tip2");
    const tl = sizeOf("r", "rtrail2").h * TS;
    await over(layer, FLY[r], (t) => {
      const u = ease.in(t) * 0.5 + t * 0.5;
      const b = path(u);
      head.place(b.p, b.ang, Math.min(1, t * 8), HS);
      trails.forEach((d, j) => {
        const bb = path(Math.max(0, u - 0.09 * (j + 1)));
        put(d, polar(bb.p, bb.ang, -0.4 * tl), bb.ang - Math.PI / 2, TS * (1 - 0.15 * j), 0.85 * 0.6 ** j * smooth(u, 0.03 * (j + 1), 0.12 + 0.03 * (j + 1)), 0.3);
      });
    });
    const b1 = path(1);
    head.place(b1.p, b1.ang, 1, HS);
    if (last) await wait(layer, 0.1); // hit-stop on the final throw (heavy)
    // a target's damage events fall on its last throws (one event = round 3; three = one per throw)
    const n = x.a.idx.length;
    const j = r - (3 - n);
    if (j >= 0 && j < n) ctx.onBeat?.(x.a.idx[j]);
    jolt(layer, x.a.to, last ? 8 : 2 + r, b1.ang, last ? 0.26 : 0.14);
    const big = last || (r === 2 && x.d === 0);
    void strip(layer, "r", "rstar", spot, { scale: fitLong("r", "rstar", big ? 1.35 : 0.9) * SIZE.r, secs: big ? 0.6 : 0.36, from: 0.8, fade: 0.55, keys: [[0, 0], [0.12, 1], [0.35, 2], [0.7, 3]] });
    if (last) void sparks(layer, "r", "rmote", spot, 10, { speed: 150, life: 0.55, gravity: 40, radius: 12, size: 1.2 });
    await over(layer, 0.12, (t) => {
      head.place(polar(b1.p, b1.ang, 3 * t), b1.ang, 1 - t, HS);
      trails.forEach((d, jj) => {
        const bb = path(1 - 0.09 * (jj + 1));
        put(d, polar(bb.p, bb.ang, -0.4 * tl), bb.ang - Math.PI / 2, TS * (1 - 0.15 * jj), 0.85 * 0.6 ** jj * (1 - t), 0.3);
      });
    });
    head.done();
    gone(...trails);
    void i;
  };
  const flights: Promise<void>[] = [];
  let tSum = 0;
  for (const [k, o] of order.entries()) {
    if (k > 0) {
      await wait(layer, GAP[o.r]);
      tSum += GAP[o.r];
      lotusS = 1 + 0.02 * Math.sin(tSum * 9);
      drawLotus();
    }
    flights.push(throwOne(o.r, o.x, o.i, k === order.length - 1));
  }
  await Promise.all(flights);
  if (!aims.length) ctx.onBeat?.(0);
  // 4. the lotus dissolves (stage 3), the streams fade
  await over(layer, 0.55, (t) => {
    lotusPos = 2 + smooth(t, 0, 0.6);
    lotusA = 1 - smooth(t, 0.35, 1);
    lotusS = 1 + 0.08 * t;
    drawLotus();
    streams.forEach((s) => s.set(1, 1 - smooth(t, 0, 0.7)));
  });
  gone(...lotusFr);
  streams.forEach((s) => s.done());
};

// ---- her dodge (OWN_DODGE): the shadow left where she stood, the blow passes through it ----

const shadowDodge = async (layer: Layer, attacker: Pt, target: Pt): Promise<void> => {
  const ctx = { layer } as unknown as VfxCtx;
  stepFrom = null;
  const me = centreOf(ctx, target);
  const src = centreOf(ctx, attacker);
  // r2: the shadow decoy stands on HER current card (the one the blow was aimed at), a little toward the attacker
  const ghost = polar(me, Math.atan2(src.y - me.y, src.x - me.x), 0.3 * W);
  const h = Math.atan2(ghost.y - src.y, ghost.x - src.x);
  const far = dist(src, ghost);
  const shade = shadowFlash(layer, ghost, 0.7, 0.95);
  const blow = duo(layer, "e", "eblow");
  const BS = fitLong("e", "eblow", 1.6); // r3: thick painted streak (kit e-L3b), ~0.35 W thick
  await wait(layer, 0.12);
  // the blow streak flies from the attacker THROUGH the shadow and 0.6 W beyond it, then fades
  await over(layer, 0.32, (t) => {
    const u = ease.in(t) * 0.6 + t * 0.4;
    const p = polar(src, h, (far + 0.6 * W) * u);
    put(blow, p, h, BS, Math.min(1, t * 8) * (1 - smooth(t, 0.75, 1)), 0.3);
  });
  gone(blow);
  // the shadow tears into smoke
  await sparks(layer, "e", "esmoke", ghost, 6, { dir: h, cone: 1.6, speed: 90, life: 0.45, gravity: -20, radius: 0.2 * W, size: 1.1, glow: 0.15 });
  await shade;
};

defineVariant("ravessa", "ravessa", "ravessa-lead r3 · mũi kunai, xoáy lưỡi rơi, chém ngọc lưỡi liềm, bóng bước, sen ngọc 9 phát (fresh imagegen kits 2026-12-05)", () => {
  KIT.loadSheets();
  setDodgeHook("ravessa", shadowDodge);
  defineStackReactions({ "ravessa.jadeEdge": skillKey("ravessa", "p") });
  registerSkillVfx(basicKey("ravessa"), basic, "Đánh thường · mũi kunai");
  registerSkillVfx(skillKey("ravessa", "p"), fallenBlades, "Nội tại · Lá Bài Rơi");
  registerSkillVfx(skillKey("ravessa", "q"), bladeToss, "Q · Chém Ngọc");
  registerSkillVfx(skillKey("ravessa", "e"), shadowStep, "E · Bước Bóng");
  SELF_MOVING.add(skillKey("ravessa", "e")); // the effect calls the shared swapUnits itself, then plays the Bóng and the tip flick
  registerSkillVfx(skillKey("ravessa", "r"), emeraldLotus, "R · Sen Ngọc");
});
