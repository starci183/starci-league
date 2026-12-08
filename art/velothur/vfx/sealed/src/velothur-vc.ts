// Variant "velothur-vc" (owner 2026-12-04, per-skill spritesheet kit; method of lirien-vc): every image comes from
// resources/vfx/velothur/<skill>-<n>-spritesheet.png + .json, painted by Codex as ONE kit per skill on black (art/velothur/vfx/kit),
// split through the empty space (art/velothur/vfx/pieces, spec.tsv) and packed at TRUE size (1 cell = 1 card width W).
// Everything is light, drawn ADDITIVE. Code only MOVES, ROTATES, SCALES (one global factor per skill), TILES and FADES painted pieces.
// Velothur is a RANGED mage: every emission starts at the CENTRE of his card (a painted flare covers the root), leaves it straight
// up from the bottom row (straight down from the top row), and only then bends toward the real target. Marker: velothur-painted-v1.
//   basic  one flame bolt (head + afterimages + shed leaves) flies centre -> target; burst strip + leaves land ON the card.
//   Q      thick beam = REPEATED copies of one beam segment (30% overlap, never stretched), big burst on the first card, then THIN rays
//          (tiled thin segment) fork in soft arcs to each split target, each ending in a small burst + leaves.
//   E      nothing flies: a crack opens on the lower card and a flame crown erupts from it (ray 1), a smaller second pulse (ray 2).
//   P      Unravel burst on the carrier (ribbon ring tightens, core burst, flakes), an ember spark flies on to the spread card. Once.
//   R      whole-board skill: a sun blooms at the BOARD centre; every ray is tiled thin segments sun -> target with a starburst on it.
import { JsonAsset, Rect, resources, SpriteFrame, UITransform } from "cc";
import { frameOf } from "../../ui/kit";
import { clamp, dist, ease, mix, over, polar, shift, TAU, wait } from "../helpers";
import { angleOf } from "../particles";
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import { boardCardAt } from "../swap";
import type { Hop, Pt, VfxCtx } from "../types";
import { drop, hash, piece, pose, preload, ramp as smooth, type Layer, type Piece } from "./malus-common";
import { defineVariant } from "./index";
import "../scenarios/velothur";

// ---- the sheets ----

const SKILLS = ["basic", "p", "q", "e", "r"];
/** Items painted on black for ADDITIVE light (json blend "add"): all of them. */
const ADD = new Set<string>();
const sheetPath = (k: string, n = 1): string => `vfx/velothur/${k}-${n}-spritesheet`;
interface Fr { sf: SpriteFrame; w: number; h: number; k: number }
const ITEMS = new Map<string, Fr[]>();
const FRAME_I = new Map<string, number[]>();
let READY: Promise<void> = Promise.resolve();

type SheetJson = { items: Record<string, { scale?: number; frames: { i?: number; x: number; y: number; w: number; h: number }[] }> };

/** Loads every page of every skill once and cuts one SpriteFrame per painted frame (x, y, w, h of the json). */
const loadSheets = (): void => {
  const page = (k: string, n: number): Promise<void> =>
    new Promise<void>((done) => {
      const path = sheetPath(k, n);
      if (!resources.getInfoWithPath(path, JsonAsset)) return done();
      resources.load(path, JsonAsset, (err, js) => {
        if (err || !js) return done();
        void frameOf(path).then((base) => {
          if (base) {
            for (const [name, it] of Object.entries((js.json as SheetJson).items)) {
              const key = `${k}/${name}`;
              if ((it as { blend?: string }).blend === "add") ADD.add(key);
              const got = ITEMS.get(key) ?? [];
              const idx = FRAME_I.get(key) ?? [];
              it.frames.forEach((fr, j) => {
                const sf = base.clone();
                sf.packable = false;
                sf.rect = new Rect(fr.x, fr.y, fr.w, fr.h);
                got.push({ sf, w: fr.w, h: fr.h, k: it.scale ?? 1 });
                idx.push(fr.i ?? j);
              });
              const order = idx.map((_, j) => j).sort((x, y) => idx[x] - idx[y]);
              FRAME_I.set(key, order.map((j) => idx[j]));
              ITEMS.set(key, order.map((j) => got[j]));
            }
          }
          void page(k, n + 1).then(done);
        });
      });
    });
  READY = Promise.all(SKILLS.map((k) => page(k, 1))).then(() => undefined);
};

/** Card width on the board. */
const W = 116;
/** True size: 1 cell of 256 px = one card width. */
const K = W / 256;

const hopsOf = (ctx: VfxCtx): Hop[] => ctx.hops ?? (ctx.to.length ? ctx.to : [ctx.from]).map((to) => ({ from: ctx.from, to, kind: "damage" as const }));
const isBurst = (h: Hop): boolean => h.skillId === "velothur.burst";

/** Where the board's card standing on `at` really is. */
const centreOf = (ctx: VfxCtx, at: Pt): Pt => {
  const card = boardCardAt(ctx.layer, at);
  const ut = card?.getComponent(UITransform);
  if (!card || !ut) return at;
  return { x: card.position.x + (0.5 - ut.anchorX) * ut.width, y: card.position.y + (0.5 - ut.anchorY) * ut.height };
};

/** The real board: lane x range, the two row y's, and the board centre (x = mean of the 5 lane x's, y = midpoint of the rows). */
const boardOf = (ctx: VfxCtx): { lo: number; hi: number; mid: Pt; yAlly: number; yFoe: number } => {
  const xs = [...ctx.rows.ally, ...ctx.rows.foe].map((q) => q.x);
  const rowX = (r: Pt[]): number[] => r.map((q) => q.x);
  const lane = rowX(ctx.rows.foe.length ? ctx.rows.foe : ctx.rows.ally);
  const yAlly = ctx.rows.ally[2]?.y ?? ctx.rows.ally[0]?.y ?? ctx.from.y;
  const yFoe = ctx.rows.foe[2]?.y ?? ctx.rows.foe[0]?.y ?? ctx.from.y + 300;
  return {
    lo: Math.min(...xs), hi: Math.max(...xs),
    mid: { x: lane.reduce((a, b) => a + b, 0) / Math.max(1, lane.length), y: (yAlly + yFoe) / 2 },
    yAlly, yFoe,
  };
};

/** Keeps an effect of half-width `hw` on the board: the centre slides inward when the effect would leave the frame margin. */
const inside = (ctx: VfxCtx, c: Pt, hw: number): Pt => {
  const b = boardOf(ctx);
  const margin = 0.62 * W;
  return { x: clamp(c.x, b.lo - margin + hw, b.hi + margin - hw), y: c.y };
};

const LOG: string[] = [];
const note = (s: string): void => {
  LOG.push(s);
  (globalThis as { __veloLog?: string[] }).__veloLog = LOG;
  if (typeof console !== "undefined") console.log(`[velothur] ${s}`);
};

/** Short shake of the card on `slot`, pushed along `dir` first. */
const jolt = (layer: Layer, slot: Pt, amp: number, dir: number, secs = 0.2): void => {
  const card = boardCardAt(layer, slot);
  if (!card) return;
  const x = card.position.x;
  const y = card.position.y;
  void over(layer, secs, (t) => {
    const k = amp * (1 - t) * (1 - t);
    const shove = amp * 1.2 * Math.sin(Math.min(1, t * 4) * Math.PI) * (1 - t);
    if (card.isValid) card.setPosition(x + Math.sin(t * 70) * k + Math.cos(dir) * shove, y + Math.cos(t * 53) * k * 0.6 + Math.sin(dir) * shove);
  }).then(() => card.isValid && card.setPosition(x, y));
};

/** One painted frame of `skill/name` at its true size (px at scale 1). */
const spr = (layer: Layer, skill: string, name: string, i = 0): Piece => {
  const key = `${skill}/${name}`;
  const fr = ITEMS.get(key)?.[i];
  const p = piece(layer, sheetPath(skill), fr ? fr.w * K * fr.k : 40, true, fr ? fr.h * K * fr.k : 40);
  const apply = (): void => {
    const f = ITEMS.get(key)?.[i];
    if (!f || !p.node.isValid) return;
    p.sprite.spriteFrame = f.sf;
    p.w = f.w * K * f.k;
    p.h = f.h * K * f.k;
    p.node.getComponent(UITransform)?.setContentSize(p.w, p.h);
  };
  if (fr) apply();
  else void READY.then(apply);
  return p;
};

const framesOf = (skill: string, name: string): number => ITEMS.get(`${skill}/${name}`)?.length ?? 4;
/** Size of the first frame of an item at scale 1, in px. */
const sizeOf = (skill: string, name: string): { w: number; h: number } => {
  const f = ITEMS.get(`${skill}/${name}`)?.[0];
  return f ? { w: f.w * K * f.k, h: f.h * K * f.k } : { w: 80, h: 80 };
};

// ---- the kit: routes, tiles, strips, particles ----

interface Route {
  len: number;
  /** Point and heading (rad, y up) at arc distance s. */
  at: (s: number) => { p: Pt; ang: number };
}

/** Arc-length table of any curve u -> Pt, so pieces can be laid at true distances along it. */
const routeOf = (f: (u: number) => Pt): Route => {
  const N = 48;
  const pts = Array.from({ length: N + 1 }, (_, i) => f(i / N));
  const cum = [0];
  for (let i = 1; i <= N; i++) cum.push(cum[i - 1] + dist(pts[i - 1], pts[i]));
  const len = cum[N];
  return {
    len,
    at: (s) => {
      const d = clamp(s, 0, len);
      let i = 1;
      while (i < N && cum[i] < d) i++;
      const a = pts[i - 1];
      const b = pts[i];
      const seg = Math.max(1e-6, cum[i] - cum[i - 1]);
      const p = mix(a, b, (d - cum[i - 1]) / seg);
      const j0 = Math.max(0, i - 2);
      const j1 = Math.min(N, i + 1);
      return { p, ang: Math.atan2(pts[j1].y - pts[j0].y, pts[j1].x - pts[j0].x) };
    },
  };
};

const bez3 = (a: Pt, b: Pt, c: Pt, d: Pt, u: number): Pt => {
  const v = 1 - u;
  const k0 = v * v * v;
  const k1 = 3 * v * v * u;
  const k2 = 3 * v * u * u;
  const k3 = u * u * u;
  return { x: k0 * a.x + k1 * b.x + k2 * c.x + k3 * d.x, y: k0 * a.y + k1 * b.y + k2 * c.y + k3 * d.y };
};

/** The launch path: leaves the caster centre straight up (`up` = 1 from the bottom row) or straight down (-1), then bends toward the
 * target and arrives within ~40 deg of vertical (a cubic: far targets simply curve more). */
const launchRoute = (me: Pt, to: Pt, up: number): Route => {
  const dy = Math.max(120, Math.abs(to.y - me.y));
  const dx = to.x - me.x;
  const p1 = { x: me.x, y: me.y + up * dy * 0.42 };
  const p2 = { x: to.x - dx * 0.12, y: to.y - up * dy * 0.42 };
  return routeOf((u) => bez3(me, p1, p2, to, u));
};

/** A soft arc between two points (quadratic, bowed by `bow` of its length to the side `sign`). */
const arcRoute = (a: Pt, b: Pt, bow: number, sign: number): Route => {
  const d = dist(a, b);
  const ang = angleOf(a, b);
  const c = polar(mix(a, b, 0.5), ang + (Math.PI / 2) * sign, d * bow);
  return routeOf((u) => ({ x: (1 - u) * (1 - u) * a.x + 2 * (1 - u) * u * c.x + u * u * b.x, y: (1 - u) * (1 - u) * a.y + 2 * (1 - u) * u * c.y + u * u * b.y }));
};

interface Tiles {
  /** Shows the first `shown` (0..1) of the route, fading out from its root up to `from` (0..1), with overall opacity `a`. */
  set: (shown: number, from: number, a: number) => void;
  done: () => void;
}

/** A path made of REPEATED copies of one painted vertical segment, ~30% overlapping, each turned along the route: the count changes, never the size. */
const tiles = (layer: Layer, skill: string, name: string, route: Route, scale: number, hot = 0): Tiles => {
  // lead D 2026-12-06 (velothur-amber-v4): every tile stays INSIDE the route [0, len], so a ray never overshoots its target or pokes
  // out behind its root (the R ray tile was 5.7 W long on a ~2 W route). A route shorter than one tile gets one tile shortened to fit.
  const h0 = sizeOf(skill, name).h;
  const ys = Math.min(scale, route.len / Math.max(1, h0));
  const h = h0 * ys;
  const step = h * 0.7;
  const n = Math.max(1, Math.ceil((route.len - h) / step) + 1);
  const ps = Array.from({ length: n }, () => spr(layer, skill, name));
  // no white-hot additive copy any more (it bleached the amber); `hot` is kept in the signature only
  void hot;
  const hs: Piece[] = [];
  return {
    set: (shown, from, a) => {
      const reach = shown * (route.len + step);
      ps.forEach((p, i) => {
        const s = Math.min(h / 2 + i * step, route.len - h / 2);
        const grow = clamp((reach - (s - h / 2)) / (step * 0.8) + 0.3, 0, 1);
        const gone = clamp((s - from * route.len) / step + 0.6, 0, 1);
        const q = route.at(Math.max(0, s));
        pose(p, q.p, q.ang - Math.PI / 2, scale, a * grow * gone, ys);
      });
    },
    done: () => drop(...ps, ...hs),
  };
};

interface StripOpts {
  scale?: number;
  secs?: number;
  rot?: number;
  /** Frames to use (the first n). */
  frames?: number;
  /** Anchor the frames by their bottom centre (a crown growing upward) instead of their centre. */
  bottom?: boolean;
  /** Own scale curve t -> multiplier (default: grows with a small overshoot). */
  curve?: (t: number) => number;
  /** Progress (0..1) where the last frame starts to fade. */
  fadeFrom?: number;
  /** Radians the strip turns over its life. */
  spin?: number;
  /** Progress (0..1) by which the last stage is reached (default 0.5). */
  rush?: number;
  /** [a, b]: reach the peak stage (the one before the last) at progress a and HOLD it until b, then dissolve into the last stage. */
  hold?: [number, number];
  /** Unused since lead D 2026-12-06 (no white-hot copies). */
  hot?: number;
}

/** A strip: its stages crossfade one into the next while it grows, then the last one fades. */
const strip = (layer: Layer, skill: string, name: string, at: Pt, o: StripOpts = {}): Promise<void> => {
  const n = Math.min(o.frames ?? 99, framesOf(skill, name));
  const secs = o.secs ?? 0.4;
  const st = Array.from({ length: n }, (_, i) => spr(layer, skill, name, i));
  // lead D 2026-12-06 (velothur-amber-v4): the white-hot second copy is gone; the painted amber core is the brightest part
  return over(layer, secs, (t) => {
    let pos = Math.min(1, t / (o.rush ?? 0.5)) * (n - 1);
    if (o.hold && n > 2) {
      const [ha, hb] = o.hold;
      pos = t < ha ? (t / ha) * (n - 2) : t < hb ? n - 2 : n - 2 + clamp((t - hb) / 0.2, 0, 1);
    }
    const base = o.curve ? o.curve(t) : 0.8 + 0.3 * ease.out(Math.min(1, t * 2.2)) + 0.05 * Math.sin(Math.PI * Math.min(1, t * 2));
    const s = (o.scale ?? 1) * base;
    st.forEach((p, i) => {
      let a = clamp(1 - Math.abs(pos - i), 0, 1);
      if (i === n - 1) a = Math.max(a, clamp(pos - (n - 2), 0, 1)) * (1 - smooth(t, o.fadeFrom ?? 0.7, 1));
      if (n === 1) a = 1 - smooth(t, o.fadeFrom ?? 0.7, 1);
      const c = o.bottom ? shift(at, 0, (p.h * s) / 2) : at;
      pose(p, c, (o.rot ?? 0) + (o.spin ?? 0) * t, s, a);
    });
  }).then(() => drop(...st));
};

interface BitsOpts {
  dir?: number;
  cone?: number;
  speed?: number;
  life?: number;
  /** Downward pull, px/s^2 (negative = they float up). */
  gravity?: number;
  delay?: number;
  radius?: number;
  size?: number;
}

/** A particle system: `n` copies of the painted bits `item` with random velocity, spin, size, life and fade. */
const bits = (layer: Layer, skill: string, item: string, at: Pt, n: number, o: BitsOpts = {}): Promise<void> => {
  const seed = Math.random() * 100;
  const nf = Math.max(1, framesOf(skill, item));
  const ps = Array.from({ length: n }, (_, i) => ({
    p: spr(layer, skill, item, Math.floor(hash(seed, i, 8) * nf) % nf),
    a: (o.dir ?? 0) + (hash(seed, i, 1) - 0.5) * (o.cone ?? TAU),
    v: (o.speed ?? 140) * (0.5 + 0.7 * hash(seed, i, 2)),
    life: (o.life ?? 0.5) * (0.7 + 0.6 * hash(seed, i, 3)),
    d: (o.delay ?? 0.08) * hash(seed, i, 4),
    spin: (hash(seed, i, 5) - 0.5) * 9,
    size: (o.size ?? 1) * (1 + 0.5 * hash(seed, i, 6)),
    r0: (o.radius ?? 6) * hash(seed, i, 7),
  }));
  const total = Math.max(...ps.map((q) => q.life + q.d)) + 0.02;
  return over(layer, total, (t) => {
    const s = t * total;
    ps.forEach(({ p, a, v, life, d, spin, size, r0 }, i) => {
      const k = clamp((s - d) / life, 0, 1);
      if (s < d) return pose(p, { x: 0, y: -4000 }, 0, 1, 0);
      const q = shift(polar(at, a, r0 + v * life * ease.out(k)), 0, -(o.gravity ?? 120) * 0.5 * (k * life) ** 2);
      pose(p, q, spin * k * 3 + hash(i, 9) * TAU, size * (1 - 0.4 * k), (1 - smooth(k, 0.5, 1)) * Math.min(1, k * 10));
    });
  }).then(() => drop(...ps.map((q) => q.p)));
};

/** Beat bookkeeping: every hop's beat fires exactly once. */
const beats = (ctx: VfxCtx): { fire: (i: number) => void; flush: () => void } => {
  const done = new Set<number>();
  const n = hopsOf(ctx).length;
  return {
    fire: (i) => {
      if (done.has(i) || i < 0) return;
      done.add(i);
      ctx.onBeat?.(i);
    },
    flush: () => {
      for (let i = 0; i < n; i++) {
        if (!done.has(i)) {
          done.add(i);
          ctx.onBeat?.(i);
        }
      }
    },
  };
};

/** A light pulse of one painted piece on `at`: grows, holds, fades. */
const pulse = (layer: Layer, skill: string, name: string, at: Pt, secs: number, scale: number, rot = 0): Promise<void> => {
  const p = spr(layer, skill, name);
  return over(layer, secs, (t) => pose(p, at, rot + t, scale * (0.6 + 0.5 * ease.out(t)), Math.sin(Math.PI * Math.min(1, t * 1.15)))).then(() => drop(p));
};

/** The direction a card launches: +1 straight up from the bottom row, -1 straight down from the top row. */
const launchOf = (ctx: VfxCtx, me: Pt): number => (me.y <= boardOf(ctx).mid.y ? 1 : -1);

// ---- P Unravel (also used for every burst hop inside the other skills): plays ONCE per bursting card per action ----

const GP = 1.0;

/** Ribbon ring tightens on the carrier, the core bursts (beats), flakes spray, the card jolts; then the ember spark flies to the next carrier. */
const unravelAt = async (ctx: VfxCtx, card: Pt, beatIds: number[], fire: (i: number) => void, spread: Pt | null, short = false): Promise<void> => {
  const { layer } = ctx;
  const c = centreOf(ctx, card);
  const at = inside(ctx, c, 0.66 * W * GP);
  await strip(layer, "p", "ring", at, { secs: short ? 0.5 : 0.7, scale: GP * 1.3, curve: (t) => 1.1 - 0.3 * ease.in(t), fadeFrom: 0.9, spin: 0.7, rush: 0.7, hold: short ? [0.4, 0.8] : [0.45, 0.74], hot: 0.6 });
  beatIds.forEach(fire);
  jolt(layer, card, 5, -Math.PI / 2);
  void strip(layer, "p", "burst", inside(ctx, c, 0.7 * W), { secs: 0.7, scale: 1.27, hold: [0.3, 0.6], fadeFrom: 0.8, hot: 0.8 });
  void bits(layer, "p", "flakes", c, 14, { cone: TAU, speed: 240, life: 0.6, gravity: 60, radius: 14, size: 0.8 });
  if (spread && dist(centreOf(ctx, spread), c) > 20) {
    await wait(layer, 0.12);
    const to = centreOf(ctx, spread);
    const route = arcRoute(c, to, 0.22, c.x <= to.x ? -1 : 1);
    const spark = spr(layer, "p", "spark");
    const sc = 0.55;
    const L = sizeOf("p", "spark").w * sc;
    await over(layer, 0.3, (t) => {
      const q = route.at(ease.in(t) * 0.35 * route.len + (1 - 0.35) * t * route.len);
      pose(spark, polar(q.p, q.ang, -L * 0.3), q.ang, sc, Math.min(1, t * 8));
    });
    drop(spark);
    void strip(layer, "p", "burst", inside(ctx, to, 0.2 * W), { secs: 0.3, scale: 0.4, frames: 2, fadeFrom: 0.5 });
    jolt(layer, spread, 2.5, angleOf(c, to));
  }
};

/**
 * Plays every burst hop of a skill: once per bursting card. The engine reports no spread event, but a burst on a card that no
 * ray of this action touched can only have been caused by the previous burst's spread: that card receives the ember spark and
 * bursts when the spark lands. Nothing is invented: a burst whose spread target is not in the events flies no spark.
 */
const burstsOf = async (ctx: VfxCtx, fire: (i: number) => void): Promise<void> => {
  const all = hopsOf(ctx);
  const cards: { at: Pt; ids: number[]; src: number; first: number }[] = [];
  all.forEach((h, i) => {
    if (!isBurst(h)) return;
    const g = cards.find((q) => dist(q.at, h.to) < 4);
    if (g) return g.ids.push(i);
    const struck = all.slice(0, i).some((o) => !isBurst(o) && dist(o.to, h.to) < 4);
    cards.push({ at: h.to, ids: [i], src: !struck && cards.length ? cards.length - 1 : -1, first: i });
  });
  const done: Promise<void>[] = [];
  cards.forEach((g, k) => {
    const to = cards.find((q) => q.src === k);
    done[k] = (async () => {
      if (g.src >= 0) await done[g.src]; // a spread card bursts after the spark lands on it
      else await wait(ctx.layer, 0.1 * k);
      await unravelAt(ctx, g.at, g.ids, fire, to ? to.at : null, g.src >= 0);
    })();
  });
  await Promise.all(done);
};

const unravel = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const b = beats(ctx);
  const all = hopsOf(ctx);
  const bursts = all.some(isBurst);
  if (bursts) await burstsOf(ctx, b.fire);
  // a hop that is not a burst (a plain hit inside a P key): a small burst on the card
  for (const [i, h] of all.entries()) {
    if (isBurst(h)) continue;
    const c = centreOf(ctx, h.to);
    void strip(layer, "p", "burst", inside(ctx, c, 0.4 * W), { secs: 0.4, scale: 0.7 });
    await wait(layer, 0.1);
    b.fire(i);
    jolt(layer, h.to, 3, -Math.PI / 2);
  }
  if (!all.length) {
    const c = centreOf(ctx, ctx.from);
    await strip(layer, "p", "ring", c, { secs: 0.36, scale: GP, curve: (t) => 1.14 - 0.38 * ease.in(t) });
    void strip(layer, "p", "burst", c, { secs: 0.5, scale: GP });
  }
  b.flush();
  await wait(layer, 0.35);
};

// ---- basic: a small muzzle flare on the card centre, one flame bolt flies centre -> target, burst + leaves land ON the card ----

const GB = 1.0;

const basicAtk = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const me = centreOf(ctx, ctx.from);
  const up = launchOf(ctx, me);
  const b = beats(ctx);
  const all = hopsOf(ctx);
  for (const [i, h] of all.entries()) {
    if (isBurst(h)) continue;
    const c = centreOf(ctx, h.to);
    const route = launchRoute(me, c, up);
    const dur = 0.24 + 0.08 * clamp(route.len / (5 * W), 0, 1);
    void pulse(layer, "basic", "flare", me, 0.12, 0.55 * GB);
    const BS = GB * 1.3;
    // ghosts first so the bolt draws over them (creation order = draw order)
    const ghosts = [0, 1, 2].map(() => spr(layer, "basic", "bolt"));
    const bolt = spr(layer, "basic", "bolt");
    const hb = bolt.h * BS;
    const place = (p: Piece, u: number, sc: number, a: number): void => {
      const q = route.at(clamp(u, 0, 1) * route.len);
      // the tip leads; at launch the body sits on the card centre (the flare covers it), then it slides behind the tip
      const back = hb * 0.5 * Math.min(1, u * 5);
      pose(p, polar(q.p, q.ang, -back), q.ang - Math.PI / 2, sc, a);
    };
    // flame leaves shed along the path, fading
    const N = 7;
    const shedT = Array.from({ length: N }, (_, k) => 0.12 + (0.8 * k) / N);
    const shed = Array.from({ length: N }, (_, k) => ({ p: spr(layer, "basic", "leaves", k % framesOf("basic", "leaves")), side: (hash(k, 3) - 0.5) * 2, spin: (hash(k, 4) - 0.5) * 8 }));
    const total = dur + 0.4;
    note(`basic root dist ${dist(route.at(0).p, me).toFixed(1)} px, first heading ${((route.at(2).ang * 180) / Math.PI).toFixed(0)} deg, final ${((route.at(route.len).ang * 180) / Math.PI).toFixed(0)} deg, len ${route.len.toFixed(0)}`);
    const shedRun = over(layer, total, (t) => {
      const s = t * total;
      shed.forEach(({ p, side, spin }, k) => {
        const born = shedT[k] * dur;
        const age = (s - born) / 0.32;
        if (age < 0 || age > 1) return pose(p, { x: 0, y: -4000 }, 0, 1, 0);
        const q = route.at(ease.in(shedT[k]) * route.len);
        const perp = q.ang + Math.PI / 2;
        pose(p, shift(polar(q.p, perp, side * 14 * age), 0, -22 * age * age), spin * age, 0.45 * GB * (1 - 0.3 * age), (1 - age) * 0.9);
      });
    }).then(() => drop(...shed.map((q) => q.p)));
    await over(layer, dur, (t) => {
      const u = ease.in(t) * 0.92 + 0.08 * t;
      const a = Math.min(1, t * 8);
      ghosts.forEach((g, k) => {
        const gap = (0.05 + 0.1 * u) * (k + 1);
        place(g, u - gap, BS * (1 - 0.05 * (k + 1)), a * 0.4 * 0.6 ** k * (u > gap ? 1 : 0));
      });
      place(bolt, u, BS, a);
    });
    place(bolt, 1, BS, 1);
    await wait(layer, 0.07); // hit-stop
    b.fire(i);
    jolt(layer, h.to, 4, angleOf(me, c));
    drop(...ghosts);
    void over(layer, 0.1, (t) => place(bolt, 1, BS * (1 - 0.3 * t), 1 - t)).then(() => drop(bolt));
    void strip(layer, "basic", "burst", inside(ctx, c, 0.45 * W), { secs: 0.75, scale: GB * 1.35, fadeFrom: 0.8, hold: [0.25, 0.68], hot: 1.0 });
    void bits(layer, "basic", "leaves", c, 7, { cone: TAU, speed: 130, life: 0.4, gravity: 70, radius: 8, size: 0.55 * GB });
    await wait(layer, 0.1);
    void shedRun;
  }
  await burstsOf(ctx, b.fire);
  b.flush();
  await wait(layer, 0.3);
};

// ---- Q Splitting Ray: a THICK beam (tiled segments) caster centre -> first target, big burst on the card, then THIN rays fork in soft arcs ----

const GQ = 1.2;

const splittingRay = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const me = centreOf(ctx, ctx.from);
  const up = launchOf(ctx, me);
  const b = beats(ctx);
  const all = hopsOf(ctx);
  const rays = all.map((h, i) => ({ h, i })).filter(({ h }) => !isBurst(h));
  const first = rays[0];
  if (!first) {
    await burstsOf(ctx, b.fire);
    b.flush();
    return;
  }
  const c0 = centreOf(ctx, first.h.to);
  const route = launchRoute(me, c0, up);
  const thick = tiles(layer, "q", "beam", route, 1.9, 0.9);
  const root = spr(layer, "q", "root");
  note(`q root dist ${dist(route.at(0).p, me).toFixed(1)} px, first heading ${((route.at(3).ang * 180) / Math.PI).toFixed(0)} deg, final ${((route.at(route.len).ang * 180) / Math.PI).toFixed(0)} deg, len ${route.len.toFixed(0)}`);
  const REVEAL = 0.18;
  const HOLD = 0.2;
  const FADE = 0.3;
  const splitsStart = REVEAL + 0.04;
  const splits = rays.slice(1).map(({ h, i }, k) => {
    const to = centreOf(ctx, h.to);
    const same = dist(to, c0) < 6;
    const sign = to.x >= c0.x ? 1 : -1;
    const arc = same ? null : arcRoute(c0, to, 0.16, to.y < c0.y ? sign : -sign);
    return { h, i, to, arc, thin: arc ? tiles(layer, "q", "thin", arc, 1.5, 0.7) : null, k, t0: splitsStart + 0.05 * k };
  });
  const fired = new Set<number>();
  const endHit = (s: (typeof splits)[number]): void => {
    if (fired.has(s.i)) return;
    fired.add(s.i);
    b.fire(s.i);
    jolt(layer, s.h.to, 4, angleOf(c0, s.to));
    const end = spr(layer, "q", "end");
    const at = inside(ctx, s.to, 0.3 * W);
    void over(layer, 0.42, (t) => pose(end, at, t * 0.6, GQ * 1.5 * (0.5 + 0.7 * ease.out(Math.min(1, t * 3))), (1 - smooth(t, 0.35, 1)) * Math.min(1, t * 12))).then(() => drop(end));
    void bits(layer, "q", "leaves", s.to, 6, { cone: TAU, speed: 120, life: 0.45, gravity: 60, radius: 8, size: 0.6 });
  };
  let bigHit = false;
  const total = REVEAL + HOLD + FADE + 0.12;
  await over(layer, total, (t) => {
    const s = t * total;
    const shown = ease.out(clamp(s / REVEAL, 0, 1));
    const fade = clamp((s - REVEAL - HOLD) / FADE, 0, 1);
    thick.set(shown, ease.in(fade) * 0.9, Math.min(1, s * 14) * 0.9 * (1 - fade * 0.4));
    pose(root, me, s * 1.5, GQ * 1.5 * (0.8 + 0.15 * Math.sin(s * 40)), Math.min(1, s * 12) * (1 - smooth(s, REVEAL + HOLD, REVEAL + HOLD + FADE)));
    if (!bigHit && s >= REVEAL) {
      bigHit = true;
      b.fire(first.i);
      jolt(layer, first.h.to, 6, angleOf(me, c0));
      void strip(layer, "q", "burst", inside(ctx, c0, 0.7 * W), { secs: 0.85, scale: 1.08, hold: [0.25, 0.65], fadeFrom: 0.8, hot: 0.9 });
      void bits(layer, "q", "leaves", c0, 8, { cone: TAU, speed: 150, life: 0.5, gravity: 60, radius: 10, size: 0.7 });
    }
    splits.forEach((sp) => {
      if (!sp.thin || !sp.arc) {
        if (s >= sp.t0 + 0.05) endHit(sp);
        return;
      }
      const k = clamp((s - sp.t0) / 0.15, 0, 1);
      const out = clamp((s - sp.t0 - 0.15 - 0.1) / 0.22, 0, 1);
      if (s < sp.t0) return sp.thin.set(0, 0, 0);
      sp.thin.set(ease.out(k), ease.in(out), 0.9 * (1 - 0.3 * out));
      if (k >= 1) endHit(sp);
    });
  });
  thick.done();
  drop(root);
  splits.forEach((sp) => sp.thin?.done());
  splits.forEach(endHit);
  await burstsOf(ctx, b.fire);
  b.flush();
  await wait(layer, 0.25);
};

// ---- E Abyss Rift: nothing flies; a crack opens on the lower card and a flame crown erupts from it ----

const GE = 1.31;

const abyssRift = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const me = centreOf(ctx, ctx.from);
  const b = beats(ctx);
  const all = hopsOf(ctx);
  void pulse(layer, "e", "flare", me, 0.22, 0.8 * GE);
  await wait(layer, 0.06);
  const seen: Pt[] = [];
  const runs: Promise<void>[] = [];
  let firstN = 0;
  let secondN = 0;
  note(`e flare dist ${dist(me, me).toFixed(1)} px (on caster centre)`);
  all.forEach((h, i) => {
    if (isBurst(h)) return;
    const c = centreOf(ctx, h.to);
    const again = seen.some((q) => dist(q, c) < 6);
    seen.push(c);
    const second = again;
    const delay = second ? 0.35 + 0.06 * secondN++ : 0.06 * firstN++;
    runs.push(
      (async () => {
        await wait(layer, delay);
        const big = second ? 0.7 : 1;
        const base = shift(inside(ctx, c, 0.62 * W * GE * big), 0, -0.42 * W);
        const crack = spr(layer, "e", "crack");
        void over(layer, second ? 0.4 : 0.55, (t) => pose(crack, base, 0, GE * 0.55 * big * (0.7 + 0.3 * ease.out(Math.min(1, t * 4))), Math.min(1, t * 10) * (1 - smooth(t, 0.55, 1)))).then(() => drop(crack));
        void strip(layer, "e", "crown", base, { secs: second ? 0.4 : 0.58, scale: GE * big, bottom: true, fadeFrom: 0.6, curve: (t) => 0.55 + 0.45 * ease.out(Math.min(1, t * 2.4)) + 0.04 * Math.sin(Math.PI * Math.min(1, t * 2)) });
        void bits(layer, "e", "leaves", shift(base, 0, 0.2 * W), second ? 4 : 7, { dir: Math.PI / 2, cone: 2.2, speed: 110, life: 0.6, gravity: -50, radius: 20, size: 0.6 });
        await wait(layer, 0.05);
        b.fire(i);
        jolt(layer, h.to, second ? 3 : 5, Math.PI / 2);
      })(),
    );
  });
  await Promise.all(runs);
  await burstsOf(ctx, b.fire);
  b.flush();
  await wait(layer, 0.45);
};

// ---- R Gaze of the Deep (whole-board skill: centred on the BOARD centre): a sun blooms, a thin tiled ray flashes out to every target ----

const GR = 1.8;

const gaze = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const me = centreOf(ctx, ctx.from);
  const b = beats(ctx);
  const all = hopsOf(ctx);
  const board = boardOf(ctx);
  const sun = board.mid;
  note(`r sun centre ${sun.x.toFixed(0)},${sun.y.toFixed(0)} board lanes ${board.lo.toFixed(0)}..${board.hi.toFixed(0)}`);
  void pulse(layer, "r", "core", me, 0.25, 0.4);
  const rays = all.map((h, i) => ({ h, i })).filter(({ h }) => !isBurst(h));
  const GAP = 0.12;
  const BLOOM = 0.3;
  const START = BLOOM + 0.1;
  const span = START + Math.max(0, rays.length - 1) * GAP + 0.45;
  const total = span + 0.35;
  const rs = rays.map(({ h, i }, k) => {
    const to = centreOf(ctx, h.to);
    const route = routeOf((u) => mix(sun, to, u));
    return { h, i, to, route, ray: tiles(layer, "r", "ray", route, 3.5, 0.9), k, t0: START + k * GAP, hit: false };
  });
  // the sun is created AFTER the rays so it draws over their roots (lead D 2026-12-06, velothur-amber-v4)
  const glow = spr(layer, "r", "core");
  const crown = spr(layer, "r", "crown");
  const core = spr(layer, "r", "core");
  await wait(layer, 0.1);
  const sunLoop = over(layer, total, (t) => {
    const s = t * total;
    const bloom = ease.out(clamp(s / BLOOM, 0, 1));
    const out = 1 - smooth(s, span, total);
    pose(crown, sun, s * 0.5, GR * (0.3 + 0.7 * bloom), bloom * out);
    pose(glow, sun, 0, GR * 1.45 * (0.3 + 0.7 * bloom), bloom * out * 0.32);
    pose(core, sun, 0, GR * 0.9 * (0.3 + 0.7 * bloom) * (1 + 0.06 * Math.sin(s * 14)), bloom * out);
  }).then(() => drop(crown, core, glow));
  await wait(layer, START);
  const runs = rs.map(async (r) => {
    await wait(layer, r.k * GAP);
    const to = r.to;
    void over(layer, 0.08 + 0.2, (t) => {
      const sh = clamp(t / (0.08 / 0.28), 0, 1);
      const fade = clamp((t - 0.08 / 0.28) / (0.2 / 0.28), 0, 1);
      r.ray.set(ease.out(sh), 0, 1 - fade * 0.8);
    }).then(() => r.ray.done());
    await wait(layer, 0.08);
    b.fire(r.i);
    jolt(layer, r.h.to, 4, angleOf(sun, to));
    void strip(layer, "r", "star", inside(ctx, to, 0.45 * W), { secs: 0.5, scale: 1.2, hot: 0.8 });
    void bits(layer, "r", "diamonds", to, 4, { cone: TAU, speed: 130, life: 0.45, gravity: 40, radius: 6, size: 0.9 });
  });
  await Promise.all(runs);
  await burstsOf(ctx, b.fire);
  b.flush();
  await sunLoop;
  await wait(layer, 0.1);
};

defineVariant("velothur-vc", "velothur", "Velothur · sheet theo chiêu (kit vẽ sẵn, ánh sáng cộng)", () => {
  preload(SKILLS.map((k) => sheetPath(k)));
  loadSheets();
  registerSkillVfx(basicKey("velothur"), basicAtk, "Đánh thường · tia lửa nhỏ");
  registerSkillVfx(skillKey("velothur", "p"), unravel, "Nội tại · Unravel");
  registerSkillVfx(skillKey("velothur", "q"), splittingRay, "Q · Splitting Ray");
  registerSkillVfx(skillKey("velothur", "e"), abyssRift, "E · Abyss Rift");
  registerSkillVfx(skillKey("velothur", "r"), gaze, "R · Gaze of the Deep");
  note("variant velothur-vc ready (velothur-painted-v1, velothur-amber-v5)");
});
