// Variant "aurelle" (lead D worker, lead-v1, 2026-12-06): Aurelle, the Light Scholar (ranged mage), rebuilt on FRESH painted kit
// pages in one palette (art/aurelle/vfx/kit/leadD -> resources/vfx/aurelle-lead/<slot>-<n>-spritesheet; pieces split only through
// empty space, art/aurelle/vfx/_work/lead-v1/pack.sh). Code only moves, scales, rotates, fades and repeats the painted pieces: no
// flash(), glow(), godRays(), tint rects or gradient maps, and no additive "hot" duplicates. The light pieces were painted on black
// (alpha = luminance) and are drawn ONCE with normal blending, so the gold keeps its mockup hue on bright portraits (brighter is
// never whiter). Read from docs/heroes/aurelle.md + content/heroes/aurelle.ts (art/aurelle/vfx/spec-lead-v1.tsv):
//   basic  a small `bspike` flare on her centre; the gold `dart` (head + trail painted as one, never stretched) flies the bent path
//          (straight up out of her centre, then onto the target) with 3 fading copies behind it; LIGHT hit: 3-frame hit-stop,
//          2 px jolt, the `bspike` starburst ON the card (0.9 W) + 5 `bbits`.
//   P      Lumen Study (her own card, plays once): the `book` rises at the foot of her card, the `pfan` light opens over its pages,
//          the `curlL`/`curlR` curls rise round the card, `pages` and `glyphs` drift up, motes; gone. NO NESTED PASSIVE: when her
//          own Q/E/R/Sunbeam is the link that just paid (top of the chain is hers), the book is skipped, so a skill clip shows
//          only that skill; allies' spends play it as its own moment (match-fx plays stack reactions after the change's links).
//   Q      Light Bind: a small `qspark` on her centre; the `qribbon` pieces unfurl along the path from her centre to the target,
//          led by the spear TIP only (`qtip`, ~0.4 W arrowhead, no shaft); the `qcoil` wraps the target card; the tip lands on
//          the card centre; MEDIUM hit: 4-frame hit-stop, 4 px jolt, the gold `qspark` (no white copy) + `qbits`. The shared Root
//          (Xích Chân) apply look and icon are played by the board after this link (match-fx statusMark).
//   E      Lucent Orb: the `orb` swells on her centre and flies with `etrail` copies dropped behind it; MEDIUM hit: 4-frame
//          hit-stop, 4 px jolt, the whole `eburst` star blooms ON the card + `esparks`.
//   R      Sunbeam: a small `rflare` trigger on her card; the thick `beam` FALLS diagonally from above the board onto the target
//          (it never starts at her card; its painted top end tapers into the sky, its bottom end hides inside the burst); HEAVY
//          hit: 6-frame hit-stop, 8 px jolt, the `rburst` sunburst blooms ON the card (created after the beam), the `rring`
//          widens, 14 `rbits`.
// Keys: basic, P, Q, E, R and the stack reaction aurelle.lumen -> aurelle_study (same as aurelle-vc).
import { gfx } from "cc";
import { angleOf, clamp, dist, drop, ease, hash, makeKit, mix, over, polar, pose, shift, smooth, TAU, wait, type Layer, type Piece } from "./sheetkit";
import { defineReactions, defineStackReactions } from "../reactions";
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import type { Pt, VfxCtx, VfxMeta } from "../types";
import { defineVariant } from "./index";
import "../scenarios/aurelle";

/** Marker for the build check (tmp/leadD/rec.sh greps the served bundle for it). */
const TAG = "aurelle-lead-v3e";
const KIT = makeKit("vfx/aurelle-lead", ["basic", "p", "q", "e", "r"]);
const { ITEMS, K, W, spr, framesOf, centreOf, jolt, vary } = KIT;

const DEG = Math.PI / 180;
/** Global size factor per skill (times the true sheet size, which is measured from the mockups). */
const SIZE = { basic: 1.0, p: 1.0, q: 1.0, e: 1.0, r: 1.1 };
/** Hit-stop by force tier (60 fps frames): LIGHT 3, MEDIUM 4, HEAVY 6. */
const STOP = { light: 3 / 60, medium: 4 / 60, heavy: 6 / 60 };

// ---- one piece, normal blend (the sheet marks light pieces "add"; drawn once at full alpha they keep the painted gold) ----

const solid = (p: Piece): Piece => {
  const b = p.sprite as unknown as { srcBlendFactor: number; dstBlendFactor: number };
  b.srcBlendFactor = gfx.BlendFactor.SRC_ALPHA;
  b.dstBlendFactor = gfx.BlendFactor.ONE_MINUS_SRC_ALPHA;
  p.additive = false;
  return p;
};
const one = (layer: Layer, skill: string, name: string, i = 0): Piece => solid(spr(layer, skill, name, i));
const hide = (p: Piece): void => pose(p, { x: 0, y: -4000 }, 0, 1, 0);
/** Painted width of a frame at scale 1 in game units (0 until the sheet is loaded). */
const widthOf = (skill: string, name: string, i = 0): number => {
  const fr = ITEMS.get(`${skill}/${name}`)?.[i];
  return fr ? fr.w * fr.k * K : 0;
};

// ---- geometry ----

interface Bearing { p: Pt; ang: number }
type PathFn = (u: number) => Bearing;
/** Leaves the caster centre straight toward the other row (unrotated launch), then bends onto the target (quadratic). */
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
const secsFor = (a: Pt, b: Pt, lo: number, hi: number): number => lo + (hi - lo) * clamp(dist(a, b) / (4 * W), 0, 1);
/** Accelerating flight: starts slow, ends fast. */
const accel = (t: number): number => 0.2 * t + 0.8 * t * t;

// ---- hops ----

interface Aim { to: Pt; idx: number[] }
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
const beats = (ctx: VfxCtx, a: Aim): void => {
  if (!a.idx.length && !(ctx.hops ?? []).length) return void ctx.onBeat?.(0);
  a.idx.forEach((i) => ctx.onBeat?.(i));
};

// ---- bursts, particles, flares ----

interface BurstOpts { scale: number; secs: number; from?: number; spin?: number; rot?: number; peak?: number; /** A piece created earlier (draw order). */ piece?: Piece }
/** One painted burst blooming on a point: grows from `from` x with a small overshoot, peaks early (first 25%), fades. */
const burst = (layer: Layer, skill: string, name: string, at: Pt, o: BurstOpts): Promise<void> => {
  const p = o.piece ?? one(layer, skill, name);
  const f0 = o.from ?? 0.55;
  const pk = o.peak ?? 0.22;
  return over(layer, o.secs, (t) => {
    const g = f0 + (1 - f0) * ease.out(Math.min(1, t / pk)) + 0.06 * Math.sin(Math.PI * Math.min(1, t / (pk * 2)));
    const a = smooth(t, 0, 0.06) * (1 - smooth(t, 0.45, 1));
    pose(p, at, (o.rot ?? 0) + (o.spin ?? 0) * t, o.scale * g, a);
  }).then(() => drop(p));
};

interface SparkOpts { dir?: number; cone?: number; speed?: number; life?: number; gravity?: number; delay?: number; radius?: number; size?: number; spin?: boolean }
/** `n` copies of a painted particle strip's frames with random velocity, spin, size, life and fade. */
const sparks = (layer: Layer, skill: string, item: string, at: Pt, n: number, o: SparkOpts = {}): Promise<void> => {
  const seed = Math.random() * 100;
  const nf = Math.max(1, framesOf(skill, item));
  const ps = Array.from({ length: n }, (_, i) => ({
    p: one(layer, skill, item, i % nf),
    a: (o.dir ?? 0) + (hash(seed, i, 1) - 0.5) * (o.cone ?? TAU),
    v: (o.speed ?? 140) * (0.5 + 0.7 * hash(seed, i, 2)),
    life: (o.life ?? 0.5) * (0.7 + 0.6 * hash(seed, i, 3)),
    d0: (o.delay ?? 0.05) * hash(seed, i, 4),
    spin: o.spin === false ? 0 : (hash(seed, i, 5) - 0.5) * 6,
    size: (o.size ?? 1) * vary(seed, i),
    r0: (o.radius ?? 6) * hash(seed, i, 7),
  }));
  const total = Math.max(...ps.map((q) => q.life + q.d0)) + 0.02;
  return over(layer, total, (t) => {
    const s = t * total;
    ps.forEach(({ p, a, v, life, d0, spin, size, r0 }, i) => {
      if (s < d0) return hide(p);
      const k = clamp((s - d0) / life, 0, 1);
      const q = shift(polar(at, a, r0 + v * life * ease.out(k)), 0, -(o.gravity ?? 80) * 0.5 * (k * life) ** 2);
      pose(p, q, spin * k * 3 + hash(i, 9) * TAU * (o.spin === false ? 0 : 1), size * (1 - 0.35 * k), (1 - smooth(k, 0.5, 1)) * Math.min(1, k * 10));
    });
  }).then(() => drop(...ps.map((q) => q.p)));
};

/** A small round flare (the cast) on a point: swells and goes in `secs`. */
const flare = (layer: Layer, skill: string, name: string, at: Pt, s: number, secs: number): Promise<void> => {
  const p = one(layer, skill, name);
  return over(layer, secs, (t) => pose(p, at, 0.4 * t, s * (0.6 + 0.5 * ease.out(t)), Math.sin(Math.PI * Math.min(1, t * 0.95 + 0.05)) * 0.95)).then(() => drop(p));
};

// ---- a right-pointing painted head (tip at `tipFrac` of its width) flying a path, with fading copies behind ----

interface Head { place: (u: number, a: number, speed: number, scale: number) => void; done: () => void }
const makeHead = (layer: Layer, skill: string, name: string, path: PathFn, tipFrac: number, ghosts = 3): Head => {
  const gs = Array.from({ length: ghosts }, () => one(layer, skill, name));
  const main = one(layer, skill, name);
  /** Centre of the head with its tip on the path point. */
  const at = (b: Bearing, s: number): Pt => polar(b.p, b.ang, -(tipFrac - 0.5) * widthOf(skill, name) * s);
  return {
    place: (u, a, speed, scale) => {
      const gap = 0.03 + 0.09 * speed;
      gs.forEach((g, i) => {
        const uu = u - gap * (i + 1);
        if (uu <= 0) return hide(g);
        const b = path(uu);
        pose(g, at(b, scale), b.ang, scale * (1 - 0.06 * (i + 1)), a * (0.15 + 0.35 * speed) * 0.62 ** i);
      });
      const b = path(u);
      pose(main, at(b, scale), b.ang, scale, a);
    },
    done: () => drop(...gs, main),
  };
};

/** Last-known world of the gallery scenario (scenarios/aurelle.ts setup) or the live match (`__match`, local and online). */
const worldNow = (): { state: { chain: { casterUid: string }[]; units: { uid: string; heroId: string }[] } } | undefined => {
  const g = globalThis as unknown as { __match?: { world?: unknown }; __vfxIdle?: unknown; __aurelleScenarioWorld?: unknown };
  const w = (g.__vfxIdle !== undefined ? g.__aurelleScenarioWorld : undefined) ?? g.__match?.world;
  return w as ReturnType<typeof worldNow>;
};

// ---- basic ----

const basic = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const S = SIZE.basic;
  const aims = aimsOf(ctx, false);
  await Promise.all(
    aims.map(async (aim, k) => {
      await wait(layer, 0.12 * k);
      const start = centreOf(ctx, ctx.hops?.[aim.idx[0]]?.from ?? ctx.from);
      const c = centreOf(ctx, aim.to);
      const dir = dist(start, c) > 1 ? angleOf(start, c) : Math.PI / 2;
      const path = bentPath(start, c, 0.35);
      // the cast: a small starburst on her centre (created first: the dart draws over it)
      void flare(layer, "basic", "bspike", start, 0.32 * S, 0.26);
      const head = makeHead(layer, "basic", "dart", path, 0.98, 3);
      await wait(layer, 0.06);
      const secs = secsFor(start, c, 0.26, 0.36);
      await over(layer, secs, (t) => {
        const u = accel(t);
        head.place(u, Math.min(1, t * 8), clamp((u - 0.1) * 1.2, 0, 1), S * vary(k, 3) ** 0.3);
      });
      head.place(1, 1, 1, S);
      await wait(layer, STOP.light);
      beats(ctx, aim);
      jolt(layer, aim.to, 2, dir, 0.18);
      // LIGHT hit ON the card: the starburst (0.9 W at scale 1), created after the dart so it covers its tip
      // the plume's core is painted 0.14 of its height below the frame centre: lift it so the core sits on the card centre
      const fr = ITEMS.get("basic/bspike")?.[0];
      const lift = fr ? 0.14 * fr.h * fr.k * K * S : 0;
      const hit = burst(layer, "basic", "bspike", shift(c, 0, lift), { scale: S, secs: 0.35, from: 0.5, spin: 0 });
      void sparks(layer, "basic", "bbits", c, 5, { speed: 150, life: 0.4, gravity: 70, radius: 10, size: 1.4 });
      await over(layer, 0.1, (t) => head.place(1, 1 - t, 1, S));
      head.done();
      await hit;
    }),
  );
  await wait(layer, 0.08);
};

// ---- P: Lumen Study ----

/** Cards whose book is open right now (several procs in one action = one clean beat). */
const STUDYING = new Set<string>();

const study = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  // no nested passive: her own link on top of the chain paid this mana; the skill's own VFX is the moment, so the book waits out
  const w = worldNow();
  const top = w?.state.chain[w.state.chain.length - 1];
  const caster = top ? w?.state.units.find((u) => u.uid === top.casterUid) : undefined;
  if (caster?.heroId === "aurelle") {
    (ctx.hops ?? [null]).forEach((_, i) => ctx.onBeat?.(i));
    return;
  }
  const recipients = ctx.hops !== undefined ? ctx.hops.map((h) => h.to) : [ctx.from];
  const keyOf = (q: Pt): string => `${Math.round(q.x / 20)},${Math.round(q.y / 20)}`;
  const seen = new Set<string>();
  await Promise.all(recipients.map(async (slot, i) => {
    const key = keyOf(slot);
    if (seen.has(key) || STUDYING.has(key)) return void ctx.onBeat?.(i);
    seen.add(key);
    STUDYING.add(key);
    try {
      await studyOne(layer, centreOf(ctx, slot), () => ctx.onBeat?.(i));
    } finally {
      STUDYING.delete(key);
    }
  }));
  await wait(layer, 0.05);
};

/** One beat on her card (fx-p.png): book at the foot, its light opening, curls round the card, pages and glyphs drifting up. */
const studyOne = async (layer: Layer, at: Pt, beat: () => void): Promise<void> => {
  const S = SIZE.p;
  const bookAt = shift(at, 0, -0.33 * W);
  // creation order = draw order: curls behind, the book, its light over the pages, then pages, glyphs, motes
  const curlL = one(layer, "p", "curlL");
  const curlR = one(layer, "p", "curlR");
  const book = one(layer, "p", "book");
  const fan = one(layer, "p", "pfan");
  const fanH = (): number => {
    const fr = ITEMS.get("p/pfan")?.[0];
    return fr ? fr.h * fr.k * K : 0;
  };
  const TOTAL = 1.15;
  let beaten = false;
  const pages = wait(layer, 0.28).then(() => sparks(layer, "p", "pages", shift(bookAt, 0, 0.12 * W), 3, { dir: Math.PI / 2, cone: 1.4, speed: 75, life: 0.75, gravity: -20, radius: 16, size: 0.7, delay: 0.2 }));
  const glyphs = wait(layer, 0.35).then(() => sparks(layer, "p", "glyphs", shift(bookAt, 0, 0.2 * W), 6, { dir: Math.PI / 2, cone: 2.0, speed: 85, life: 0.65, gravity: -30, radius: 24, size: 1.0, delay: 0.25, spin: false }));
  const motes = wait(layer, 0.3).then(() => sparks(layer, "p", "motes", shift(bookAt, 0, 0.15 * W), 10, { dir: Math.PI / 2, cone: 2.4, speed: 70, life: 0.7, gravity: -40, radius: 40, size: 1.6, delay: 0.3 }));
  await over(layer, TOTAL, (t) => {
    const sec = t * TOTAL;
    const out = 1 - smooth(sec, 0.82, TOTAL);
    // the book rises into place at her card's foot (0.25 s), holds, then fades
    const r = ease.out(clamp(sec / 0.25, 0, 1));
    pose(book, shift(bookAt, 0, -0.2 * W * (1 - r)), 0, S * (0.8 + 0.2 * r), smooth(sec, 0, 0.12) * out);
    // its light opens over the pages: bottom of the fan on the spine, growing taller
    const f = ease.out(clamp((sec - 0.12) / 0.35, 0, 1));
    const fs = 0.85 * S * (0.5 + 0.5 * f);
    pose(fan, shift(bookAt, 0, 0.02 * W + (fanH() * fs) / 2), 0, S * (0.6 + 0.2 * f), 0.38 * smooth(sec, 0.12, 0.3) * out, fs);
    // the curls rise round the card on both sides
    const c = clamp((sec - 0.18) / 0.5, 0, 1);
    const ca = smooth(c, 0, 0.3) * (1 - smooth(sec, 0.75, 1.05));
    pose(curlL, shift(at, -0.56 * W, (-0.05 + 0.15 * ease.out(c)) * W), 0.08, S * (0.8 + 0.2 * c), ca);
    pose(curlR, shift(at, 0.56 * W, (0.0 + 0.15 * ease.out(c)) * W), -0.08, S * (0.8 + 0.2 * c), ca);
    if (!beaten && sec >= 0.5) {
      beaten = true;
      beat();
    }
  });
  drop(curlL, curlR, book, fan);
  await Promise.all([pages, glyphs, motes]);
};

// ---- Q: Light Bind ----

const lightBind = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const S = SIZE.q;
  for (const aim of aimsOf(ctx, true)) {
    const start = centreOf(ctx, ctx.hops?.[aim.idx[0]]?.from ?? ctx.from);
    const c = centreOf(ctx, aim.to);
    const dir = dist(start, c) > 1 ? angleOf(start, c) : Math.PI / 2;
    const path = bentPath(start, c, 0.45);
    // the cast: a small gold sparkle on her centre
    void flare(layer, "q", "qspark", start, 0.4 * S, 0.28);
    // the ribbon: painted pieces laid along the path at a pitch shorter than a piece (they overlap into one band), alternately
    // mirrored across the path so it reads as a coil; created first, then the coil on the target, then the tip over both
    const len = Math.max(40, widthOf("q", "qribbon") * S);
    const n = clamp(Math.ceil((dist(start, c) * 1.05) / (len * 0.55)), 2, 9);
    const rib = Array.from({ length: n }, (_, k) => ({ p: one(layer, "q", "qribbon"), u: (k + 0.5) / n, flip: k % 2 ? -1 : 1, s: S * (0.9 + 0.2 * hash(k, n, 4)) }));
    const coil = one(layer, "q", "qcoil");
    const tip = makeHead(layer, "q", "qtip", path, 0.95, 2);
    const secs = secsFor(start, c, 0.34, 0.44);
    const T = secs + 0.75;
    let hitAt = -1;
    let spark: Promise<void> = Promise.resolve();
    await wait(layer, 0.1);
    await over(layer, T, (t) => {
      const now = t * T;
      const u = accel(clamp(now / secs, 0, 1));
      // ribbon pieces unfurl behind the tip (scale + alpha, never a mask) and fade from her end after the bind
      rib.forEach((r, k) => {
        const t0 = r.u * secs * 0.85;
        if (now < t0 || u < r.u * 0.6) return hide(r.p);
        const g = ease.out(clamp((now - t0) / 0.14, 0, 1));
        const q = path(r.u);
        const fade = 1 - smooth(now, secs + 0.15 + 0.04 * k, secs + 0.45 + 0.04 * k);
        pose(r.p, q.p, q.ang, r.s * (0.6 + 0.4 * g), g * fade * 0.95, r.s * (0.6 + 0.4 * g) * r.flip);
      });
      // the coil wraps the target as the tip arrives: turns in, grows to its painted size, holds, fades last
      const ck = clamp((now - secs * 0.8) / 0.25, 0, 1);
      if (ck <= 0) hide(coil);
      else pose(coil, shift(c, 0, 0.02 * W), (1 - ease.out(ck)) * -14 * DEG, S * (0.75 + 0.25 * ease.out(ck)), ease.out(ck) * (1 - smooth(now, secs + 0.5, T)));
      // the tip (head only) leads the ribbon and lands on the card centre, then fades into the sparkle
      if (now <= secs) tip.place(u, Math.min(1, now * 10), clamp((u - 0.1) * 1.2, 0, 1), S);
      else tip.place(1, 1 - smooth(now, secs + STOP.medium, secs + 0.3), 0, S);
      if (hitAt < 0 && now >= secs + STOP.medium) {
        hitAt = now;
        beats(ctx, aim);
        jolt(layer, aim.to, 4, dir, 0.22);
        // MEDIUM hit: the gold sparkle (created after the tip, so it draws over it), no white copy; bits
        spark = burst(layer, "q", "qspark", c, { scale: S, secs: 0.45, from: 0.4, spin: 0.3 });
        void sparks(layer, "q", "qbits", c, 8, { speed: 150, life: 0.45, gravity: 40, radius: 12, size: 1.3 });
      }
    });
    tip.done();
    drop(coil, ...rib.map((r) => r.p));
    await spark;
  }
  await wait(layer, 0.08);
};

// ---- E: Lucent Orb ----

type ManaMeta = VfxMeta & { manaSpentThisTurn?: number; teamManaSpentThisTurn?: number };
/** The orb grows a little with the mana her side paid this turn (meta only; base size otherwise). */
const orbScale = (meta?: ManaMeta): number => {
  const mana = meta?.manaSpentThisTurn ?? meta?.teamManaSpentThisTurn ?? meta?.spend;
  return typeof mana === "number" && Number.isFinite(mana) ? 1 + 0.15 * clamp((mana - 25) / 120, 0, 1) : 1;
};

const lucentOrb = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const S = SIZE.e;
  const os = orbScale(ctx.meta as ManaMeta | undefined);
  for (const aim of aimsOf(ctx, true)) {
    const start = centreOf(ctx, ctx.hops?.[aim.idx[0]]?.from ?? ctx.from);
    const c = centreOf(ctx, aim.to);
    const dir = dist(start, c) > 1 ? angleOf(start, c) : Math.PI / 2;
    const path = bentPath(start, c, 0.4);
    // trail copies dropped where the orb passes (each one's bead head at its own point), fading behind; created before the orb
    const tw = widthOf("e", "etrail");
    const N = 9;
    const cs = Array.from({ length: N }, (_, k) => ({ p: one(layer, "e", "etrail"), u: 0.06 + (0.9 * (k + 0.5)) / N, t0: -1, s: S * 1.1 * (0.9 + 0.2 * hash(k, 21)) }));
    // the burst is created before the orb: the solid sun stays in front of its own rays at the hit (fx-e.png)
    const star = one(layer, "e", "eburst");
    hide(star);
    const orb = one(layer, "e", "orb");
    const secs = secsFor(start, c, 0.36, 0.46);
    // gather: the orb swells on her centre
    await over(layer, 0.22, (t) => pose(orb, start, t * 1.5, S * os * (0.3 + 0.7 * ease.out(t)), Math.min(1, t * 5)));
    const trail = (u: number, now: number): void =>
      cs.forEach((q) => {
        if (q.t0 < 0 && u >= q.u) q.t0 = now;
        if (q.t0 < 0) return hide(q.p);
        const age = clamp((now - q.t0) / 0.5, 0, 1);
        const b = path(q.u);
        pose(q.p, polar(b.p, b.ang, -(0.89 - 0.5) * tw * q.s), b.ang, q.s, 0.9 * (1 - age) ** 1.2);
      });
    await over(layer, secs, (t) => {
      const u = accel(t);
      const b = path(u);
      pose(orb, b.p, 1.5 * 0.22 + t * 4, S * os, 1);
      trail(u, t * secs);
    });
    await wait(layer, STOP.medium);
    beats(ctx, aim);
    jolt(layer, aim.to, 4, dir, 0.22);
    // MEDIUM hit: the whole star burst blooms ON the card (created now: over the orb), sparkles fly
    const bloom = burst(layer, "e", "eburst", c, { scale: 1.5 * S, secs: 0.55, from: 0.45, spin: 0.25, piece: star });
    void sparks(layer, "e", "esparks", c, 8, { speed: 170, life: 0.5, gravity: 40, radius: 14, size: 1.5 });
    await over(layer, 0.45, (t) => {
      pose(orb, c, 1.2 + t, S * os * (1 + 0.1 * t), 1 - smooth(t, 0.35, 0.9));
      trail(1, secs + t * 0.45);
    });
    drop(orb, ...cs.map((q) => q.p));
    await bloom;
  }
  await wait(layer, 0.08);
};

// ---- R: Sunbeam ----

/** Beam heading (down-right, 28 deg under the horizontal, as fx-r.png); mirrored (down-left) for targets left of the board middle. */
const BEAM_DROP = 28 * DEG;

const sunbeam = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const S = SIZE.r;
  for (const aim of aimsOf(ctx, true)) {
    const start = centreOf(ctx, ctx.from);
    const c = centreOf(ctx, aim.to);
    const row = ctx.rows.foe.map((p) => centreOf(ctx, p));
    const mid = row.reduce((s, p) => s + p.x, 0) / Math.max(1, row.length);
    const left = c.x < mid - 0.6 * W;
    const ang = left ? Math.PI + BEAM_DROP : -BEAM_DROP;
    const bw = widthOf("r", "beam") * S;
    // the trigger: a small flare on her card only (created first)
    await flare(layer, "r", "rflare", start, 0.55 * S, 0.3);
    // the beam falls: its painted tip slides down its own axis from the sky onto the target centre while it fades in
    const beam = one(layer, "r", "beam");
    const sy = left ? -S : S; // keep the painted top side up when mirrored
    const place = (tip: Pt, a: number): void => pose(beam, polar(tip, ang, -(0.98 - 0.5) * bw), ang, S, a, sy);
    const FALL = 0.3;
    await over(layer, FALL, (t) => {
      const k = ease.in(t);
      place(polar(c, ang, -(1 - k) * 1.6 * W), smooth(t, 0, 0.45));
    });
    place(c, 1);
    await wait(layer, STOP.heavy);
    beats(ctx, aim);
    jolt(layer, aim.to, 8, ang, 0.3);
    // HEAVY hit ON the card, over the beam's end: ring widening, the sunburst, bits
    const ring = one(layer, "r", "rring");
    const bloom = burst(layer, "r", "rburst", c, { scale: 1.0 * S, secs: 0.6, from: 0.45, spin: 0.2, peak: 0.2 });
    void sparks(layer, "r", "rbits", c, 14, { speed: 230, life: 0.6, gravity: 40, radius: 18, size: 1.6 });
    await over(layer, 0.6, (t) => {
      pose(ring, c, 0.3 * t, S * (0.6 + 0.8 * ease.out(t)), smooth(t, 0, 0.08) * (1 - smooth(t, 0.3, 0.85)));
      place(c, 1 - smooth(t, 0.25, 0.75));
    });
    drop(beam, ring);
    await bloom;
  }
  await wait(layer, 0.08);
};

defineVariant("aurelle", "aurelle", `aurelle-lead v1 · tia sáng, sách học, dải sáng trói, cầu mặt trời, tia nắng rơi (painted kit 2026-12-06, ${TAG})`, () => {
  KIT.loadSheets();
  registerSkillVfx(basicKey("aurelle"), basic, "Đánh thường · tia sáng");
  registerSkillVfx(skillKey("aurelle", "p"), study, "Nội tại · Lumen Study");
  registerSkillVfx(skillKey("aurelle", "q"), lightBind, "Q · Light Bind");
  registerSkillVfx(skillKey("aurelle", "e"), lucentOrb, "E · Lucent Orb");
  registerSkillVfx(skillKey("aurelle", "r"), sunbeam, "R · Sunbeam");
  registerSkillVfx("aurelle_study", study, "Học ánh sáng · mana đồng đội");
  defineReactions({ "aurelle.passive": "aurelle_study" });
  defineStackReactions({ "aurelle.lumen": "aurelle_study" });
});
