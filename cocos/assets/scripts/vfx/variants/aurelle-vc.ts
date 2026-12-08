// Variant "aurelle-vc" "concept" (owner 2026-12-02): the locked VFX concept (.claude/concepts/vfx/look.md, split.md); split table
// art/style-test/heroes/aurelle/vfx/v-concept/split.md. Light is her material: the OBJECTS of the icons are painted in full colour
// (resources/vfx/aurelle-vc/: the open book, the spear, the sun sphere) and keep their own colours; every glow, flash, ray, shaft and
// the glint on the gold is code: fx/light.ts (`glow`, `flash`, `godRays`) and fx/shine.ts (a specular band over the painted piece).
// The silky light ribbon is one greyscale painted wisp tinted by a gradient map. R is pure code light (a diagonal shaft + flash):
// the icon's figure is not painted (a body = Blender gate). Every skill plays three beats once: gather (short) -> HIT (a compact
// gold flash on the card, jolt, rays) -> a soft fade; no blown-out white frames. Nothing stays on the board.
// Keys (same as aurelle-v2): basic, P, Q, E, R and the reaction aurelle_study.
import { Node } from "cc";
import { clamp, dist, ease, mix, over, polar, shift, TAU, wait } from "../helpers";
import { angleOf } from "../particles";
import { canvas, col } from "../kit";
import { defineReactions, defineStackReactions } from "../reactions";
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import { boardCardAt } from "../swap";
import { gradientMap } from "../fx/gradient";
import { flash, glow, godRays } from "../fx/light";
import type { Ramp } from "../fx/ramps";
import { shine } from "../fx/shine";
import type { Hop, Pt, VfxCtx, VfxMeta } from "../types";
import { drop, piece, pose, preload, type Layer, type Piece } from "./malus-common";
import { defineVariant } from "./index";
import "../scenarios/aurelle";
import { makeKit } from "./sheetkit";

const ROOT = "vfx/aurelle-vc";
// Painted sprite sheets (owner 2026-12-04 flow, art/aurelle/vfx): resources/vfx/aurelle/<skill>-<n>-spritesheet. Skills moved here so far: basic.
const KIT = makeKit("vfx/aurelle", ["basic", "p", "q", "e", "r"]);
const { ITEMS, K, W, spr, flier, strip, bits, centreOf, jolt: jolt2, framesOf: framesOf2 } = KIT;
const S = (n: string): string => `${ROOT}/${n}`;
/** Light of the icons: bronze shadow -> deep gold -> warm gold -> cream -> pale cream (never pure white). */
const LIGHT = ["#5a3008", "#e8901c", "#ffc84c", "#ffeab0", "#fff6dc"];
const LIGHT_RAMP: Ramp = [0x5a3008, 0xe8901c, 0xffc84c, 0xffeab0, 0xfff6dc];
const GOLD = 0xffc84c;
/** Dark bronze under painted pieces so the pale gold pops on the bright board. */
const RIM = 0x4a2808;
/** Width / height of the painted pieces. */
const ASPECT = { book: 229 / 512, spear: 1, orb: 1, wisp: 400 / 512 };
type Name = keyof typeof ASPECT;

const hopsOf = (ctx: VfxCtx): Hop[] => ctx.hops ?? ctx.to.map((to) => ({ from: ctx.from, to, kind: "damage" }));
const body = (layer: Layer, name: Name, w: number): Piece => piece(layer, S(name), w, false, w * ASPECT[name]);
/** A greyscale light wisp tinted gold, additive. */
const wisp = (layer: Layer, w: number): Piece => {
  const p = piece(layer, S("wisp"), w, true, w * ASPECT.wisp);
  gradientMap(p.sprite, LIGHT_RAMP, true, 1);
  return p;
};
/** Dark rim copy of a painted piece, posed with it. */
const rimOf = (layer: Layer, name: Name, w: number): Piece => {
  const r = body(layer, name, w);
  r.sprite.color = r.sprite.color.clone().set((RIM >> 16) & 255, (RIM >> 8) & 255, RIM & 255, 255);
  return r;
};

/** Local card push; restores only its own visual position. */
const jolt = (layer: Layer, at: Pt, dir: number, strength: number): void => {
  const card = boardCardAt(layer, at);
  if (!card) return;
  const base = { x: card.position.x, y: card.position.y, z: card.position.z };
  void over(layer, 0.2, (t) => {
    if (!card.isValid) return;
    const push = Math.sin(t * 25) * 7 * strength * (1 - t) ** 2;
    card.setPosition(base.x + Math.cos(dir) * push, base.y + Math.sin(dir) * push, base.z);
  }).then(() => { if (card.isValid) card.setPosition(base.x, base.y, base.z); });
};

/**
 * The HIT: the biggest, brightest frame, but compact: a gold tint on the card (not white), a light burst of `weight` x 92 px
 * with thin rays, a jolt. Gone in 0.3 s.
 */
const hit = (ctx: VfxCtx, at: Pt, from: Pt, weight: number): void => {
  const dir = dist(from, at) > 1 ? angleOf(from, at) : 0;
  const tint = canvas(ctx.layer);
  void over(ctx.layer, 0.2, (t) => {
    tint.g.clear();
    tint.g.fillColor = col(GOLD, 0.5 * (1 - t) ** 2);
    tint.g.roundRect(at.x - 62, at.y - 62, 124, 124, 10);
    tint.g.fill();
  }).then(() => tint.done());
  jolt(ctx.layer, at, dir, weight);
  void flash(ctx.layer, at, { ramp: LIGHT, radius: 92 * weight, rays: 10, rayLen: 0.8, core: 0.4, secs: 0.3, intensity: 1 }).play();
};

/** Short quiet gather: a small glow swelling on the caster. */
const gather = async (ctx: VfxCtx, at: Pt, secs: number, radius = 36): Promise<void> => {
  const g = glow(ctx.layer, at, { ramp: LIGHT, radius, rays: 6, rayLen: 0.8, core: 0.4, spin: 1.5, intensity: 0.8 });
  await over(ctx.layer, secs, (t) => g.set(Math.sin(t * Math.PI * 0.9) * 0.9, 0.4 + 0.7 * ease.out(t), t * secs));
  g.done();
};

/** Non-damage hop (heal / shield): a quiet warm glow on the target, no jolt. */
const support = async (ctx: VfxCtx, h: Hop, i: number): Promise<boolean> => {
  if (h.kind === "damage") return false;
  const g = glow(ctx.layer, h.to, { ramp: LIGHT, radius: 56, core: 0.35, intensity: 0.7 });
  await over(ctx.layer, 0.22, (t) => g.set(Math.sin(t * Math.PI), 0.7 + 0.3 * t));
  g.done();
  ctx.onBeat?.(i);
  return true;
};

/** The shaft and a travelling bright head from -> to (`width` px at the far end). */
const flight = async (ctx: VfxCtx, from: Pt, to: Pt, secs: number, width: number, intensity = 1): Promise<void> => {
  const len = Math.max(30, dist(from, to));
  const shaft = godRays(ctx.layer, from, to, { ramp: LIGHT, width, streaks: 0.3, intensity });
  const head = glow(ctx.layer, from, { ramp: LIGHT, radius: width * 1.3, core: 0.5, intensity });
  await over(ctx.layer, secs, (t) => {
    const u = ease.in(t);
    shaft.set(u, Math.max(0, u - Math.min(0.4, 90 / len)), t * secs, 0.9);
    head.move(mix(from, to, u));
    head.set(1, 1);
  });
  shaft.done();
  head.done();
};

// ---- origin rule (owner lock 2026-12-04, look.md "every skill starts at the CENTRE"): every emission leaves the caster card's
// centre, the first segment in the launch direction, unrotated; heads follow a bent path, rigid painted paths (trail, beam) are
// placed by their PAINTED root point and turned at most ±55 deg (mirrored for the other side), never stretched one way. ----

/** A directional painted piece: its root and tip in sheet px (y down) inside its w x h frame. */
interface Axis { root: [number, number]; tip: [number, number]; w: number; h: number }
/** Measured on the packed sheets (alpha-weighted main axis + white-hot root). */
const DART: Axis = { root: [49, 32], tip: [280, 34], w: 294, h: 63 };
// Q spear v2 (2026-12-05): painted over the locked Blender prop art/props/aurelle_spear (proof clips/q-geometry.jpg); its light
// sheath (the icon's ribbon coiled round the shaft) and speed streak were painted on the same framing, so they share the spear axis.
const SPEAR: Axis = { root: [5, 262], tip: [268, 4], w: 273, h: 274 };
const SHEATH: Axis = { root: [38, 272], tip: [302, 14], w: 318, h: 289 };
const STREAK: Axis = { root: [26, 378], tip: [417, 12], w: 431, h: 403 };
const TRAIL: Axis = { root: [40, 632], tip: [842, 14], w: 902, h: 713 };
const BEAM: Axis = { root: [191, 813], tip: [1318, 77], w: 1416, h: 1061 };
const axisAng = (ax: Axis): number => Math.atan2(-(ax.tip[1] - ax.root[1]), ax.tip[0] - ax.root[0]);
/** Root-to-tip length in game units at scale 1 (sheet px x K). */
const axisLen = (ax: Axis): number => Math.hypot(ax.tip[0] - ax.root[0], ax.tip[1] - ax.root[1]) * K;
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
/** Centre of a piece whose painted point `pt` must land on `at`, turned by `rot`, scaled (fx * s, fy * s). */
const centreAt = (ax: Axis, pt: [number, number], at: Pt, rot: number, s: number, fx = 1, fy = 1): Pt => {
  const lx = (pt[0] - ax.w / 2) * K * s * fx;
  const ly = -(pt[1] - ax.h / 2) * K * s * fy;
  return { x: at.x - (lx * Math.cos(rot) - ly * Math.sin(rot)), y: at.y - (lx * Math.sin(rot) + ly * Math.cos(rot)) };
};
const MAX_TURN = (55 * Math.PI) / 180;
/** Mirror and turn that point the painted root->tip axis along `ang` with the least turn, kept within ±55 deg. */
const aimOf = (ax: Axis, ang: number): { fx: number; fy: number; rot: number } => {
  const a = axisAng(ax);
  const opts = [{ fx: 1, fy: 1, pa: a }, { fx: -1, fy: 1, pa: Math.PI - a }, { fx: 1, fy: -1, pa: -a }];
  const best = opts.map((o) => ({ ...o, rot: wrap(ang - o.pa) })).sort((x, y) => Math.abs(x.rot) - Math.abs(y.rot))[0];
  return { fx: best.fx, fy: best.fy, rot: clamp(best.rot, -MAX_TURN, MAX_TURN) };
};
/** Places a rigid painted path by its root on `at`. */
const poseRoot = (p: Piece, ax: Axis, at: Pt, aim: { fx: number; fy: number; rot: number }, s: number, alpha: number): void =>
  pose(p, centreAt(ax, ax.root, at, aim.rot, s, aim.fx, aim.fy), aim.rot, aim.fx * s, alpha, aim.fy * s);
/** Places a rigid painted path by its tip on `at` (the head rides the tip, the root trails behind). */
const poseTip = (p: Piece, ax: Axis, at: Pt, aim: { fx: number; fy: number; rot: number }, s: number, alpha: number): void =>
  pose(p, centreAt(ax, ax.tip, at, aim.rot, s, aim.fx, aim.fy), aim.rot, aim.fx * s, alpha, aim.fy * s);

/** The painted angle of the axis after the mirror chosen by aimOf. */
const paintedAng = (ax: Axis, aim: { fx: number; fy: number }): number => {
  const a = axisAng(ax);
  return aim.fy < 0 ? -a : aim.fx < 0 ? Math.PI - a : a;
};
/**
 * A rigid light path whose thickness must not follow its length (R beam on far lanes): the piece sits in a holder node turned
 * to the beam direction, its root on the holder origin; the holder scales only ALONG the beam (`along`), the piece keeps one
 * uniform scale `s` across. Returns the holder (destroy it when done).
 */
const holderOf = (p: Piece): Node => {
  const h = new Node("aurelle-beam-axis");
  const parent = p.node.parent;
  if (parent) { h.parent = parent; h.setSiblingIndex(p.node.getSiblingIndex()); }
  p.node.parent = h;
  return h;
};
const poseAlong = (h: Node, p: Piece, ax: Axis, at: Pt, aim: { fx: number; fy: number; rot: number }, s: number, along: number, alpha: number): void => {
  if (!h.isValid) return;
  const pa = paintedAng(ax, aim);
  h.setPosition(at.x, at.y);
  h.angle = ((pa + aim.rot) * 180) / Math.PI;
  h.setScale(along, 1);
  const local = { fx: aim.fx, fy: aim.fy, rot: -pa };
  poseRoot(p, ax, { x: 0, y: 0 }, local, s, alpha);
};

/**
 * The bent path of a flying head: it leaves the caster centre straight toward the other row (unrotated launch), then bends onto
 * the target. Quadratic curve with its control point straight above (or below) the caster; returns the point and the heading.
 */
const bentPath = (a: Pt, b: Pt, lift = 0.4): ((u: number) => { p: Pt; ang: number }) => {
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
 * Debug log read by the recorder (_work/record-roots.mjs): distance in px from the emission root (the point the first piece
 * leaves from) to the CASTER card's real centre at play time; look.md "every skill starts at the CENTRE" wants <= 6 px.
 */
const logRoot = (key: string, ctx: VfxCtx, root: Pt): void => {
  const c = centreOf(ctx, ctx.from);
  const g = globalThis as unknown as { __vfxRoots?: { key: string; d: number }[] };
  (g.__vfxRoots ??= []).push({ key, d: Math.hypot(root.x - c.x, root.y - c.y) });
};

/** One global factor for every basic piece (hit burst ~0.85 W at the climax). */
const GB = 1.6;
/** The hit: a painted flame spike of light (separated from the mockup) pops ON the card, a hot copy over it, then it thins out. */
const spike = (layer: Layer, at: Pt, g: number): Promise<void> => {
  const a = spr(layer, "basic", "spike");
  const b = spr(layer, "basic", "spike");
  const w1 = spr(layer, "basic", "spike-w");
  const w2 = spr(layer, "basic", "spike-w");
  return over(layer, 0.42, (t) => {
    const k = g * (0.45 + 0.75 * ease.out(Math.min(1, t * 2.4)) + 0.05 * t);
    const alpha = Math.min(1, t * 10) * (1 - ease.in(Math.max(0, (t - 0.45) / 0.55)));
    const c = shift(at, 0, -16 * g);
    pose(a, c, 0, k, alpha);
    pose(b, c, 0, k * 0.75, alpha * 0.6);
    // the same flame painted white-hot (core whitened) over it, like the mockup
    pose(w1, c, 0, k * 0.7, alpha * 0.55);
    pose(w2, c, 0, k * 0.4, alpha * 0.5);
  }).then(() => drop(a, b, w1, w2));
};

/** Basic: a slim dart of light flies from her card to the target (accelerating, afterimages), hit-stop, a starburst lands ON the card, bits. */
const basic = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  for (const [i, h] of hopsOf(ctx).entries()) {
    const c = centreOf(ctx, h.to);
    if (h.kind !== "damage") {
      void strip(layer, "basic", "hit", c, { scale: GB * 0.7, secs: 0.35 });
      await wait(layer, 0.14);
      ctx.onBeat?.(i);
      continue;
    }
    const start = centreOf(ctx, h.from);
    const dir = dist(start, c) > 1 ? angleOf(start, c) : Math.PI / 2;
    // the painted dart points RIGHT, tip leading: its tip rides the bent path (straight up out of her card centre first)
    const path = bentPath(start, c);
    logRoot("basic", ctx, path(0).p);
    const tipAng = axisAng(DART);
    const f = flier(layer, "basic", "dart", (u) => {
      const q = path(u);
      const rot = q.ang - tipAng;
      return { p: centreAt(DART, DART.tip, q.p, rot, GB), rot };
    }, 3, 0);
    // launch flare on her card centre hides the root
    const lf = spr(layer, "basic", "spike-w");
    void over(layer, 0.3, (t) => pose(lf, start, 0, GB * (0.18 + 0.22 * ease.out(t)), Math.sin(Math.PI * t) * 0.8)).then(() => drop(lf));
    await over(layer, 0.42, (t) => f.set(ease.in(t * 0.5 + 0.5 * t * t) , Math.min(1, t * 6), t ** 1.2, GB));
    f.set(1, 1, 1, GB);
    await wait(layer, 0.05); // hit-stop
    ctx.onBeat?.(i);
    jolt2(layer, h.to, 5, dir);
    f.done();
    void spike(layer, c, GB * 0.8);
    void bits(layer, "basic", c, 10, { cone: TAU, speed: 150, life: 0.5, gravity: 60, radius: 10, size: GB * 0.8 });
    await wait(layer, 0.14);
  }
  await wait(layer, 0.25);
};

/** A painted body with a dark rim under it and the specular glint of fx/shine.ts sweeping over it. */
interface Shiny { rim: Piece; body: Piece; set: (phase: number) => void; done: () => void }
const shiny = (layer: Layer, name: Name, w: number): Shiny => {
  const rim = rimOf(layer, name, w);
  const b = body(layer, name, w);
  const fx = shine(layer, b.sprite, null, { ramp: LIGHT, angle: 30, width: 0.22, gain: 0.55, sparkle: 0.5, facet: 0.8, bounce: 0 });
  return { rim, body: b, set: (phase) => fx.set(phase, 1), done: () => { drop(rim, b); fx.done(); } };
};
const place = (o: Shiny, at: Pt, rad: number, s: number, a: number): void => {
  pose(o.rim, shift(at, 0, -2), rad, s * 1.06, a * 0.8);
  pose(o.body, at, rad, s, a);
};

/** Board image px per game unit (card centres 224 px apart for 210 units). */
const BS = 1.0655;
/** Board half extents in game units (inside the frame); hit pieces slide inward so they never leave it. */
/** The REAL board rectangle (all ten card centres +- 0.75 W): the board is not centred at x = 0 (look.md "Corners"). */
const boardRect = (ctx: VfxCtx): { x0: number; x1: number; y0: number; y1: number } => {
  const pts = [...ctx.rows.ally, ...ctx.rows.foe].map((p) => centreOf(ctx, p));
  return {
    x0: Math.min(...pts.map((p) => p.x)) - 0.75 * W, x1: Math.max(...pts.map((p) => p.x)) + 0.75 * W,
    y0: Math.min(...pts.map((p) => p.y)) - 0.75 * W, y1: Math.max(...pts.map((p) => p.y)) + 0.75 * W,
  };
};
const inside = (ctx: VfxCtx, p: Pt, hw: number, hh: number): Pt => {
  const r = boardRect(ctx);
  return { x: clamp(p.x, r.x0 + hw, r.x1 - hw), y: clamp(p.y, r.y0 + hh, r.y1 - hh) };
};

/**
 * Big hit bursts stay inside the board FRAME (owner rule: effects never leave the board; Valbrand R pattern): the frame is the real
 * outer card rows +- ~0.8 W sideways and ~1.3 W up/down; the burst (visible core `hwPx` x `hhPx` sheet px at scale 1, x `k`) slides
 * inward just enough at the corner cards and stays exactly on the card everywhere else.
 */
const fitBurst = (ctx: VfxCtx, c: Pt, hwPx: number, hhPx: number, k: number): Pt => {
  const pts = [...ctx.rows.ally, ...ctx.rows.foe].map((p) => centreOf(ctx, p));
  const x0 = Math.min(...pts.map((p) => p.x)) - 0.8 * W, x1 = Math.max(...pts.map((p) => p.x)) + 0.8 * W;
  const y0 = Math.min(...pts.map((p) => p.y)) - 1.3 * W, y1 = Math.max(...pts.map((p) => p.y)) + 1.3 * W;
  const hw = hwPx * K * k, hh = hhPx * K * k;
  const span = (lo: number, hi: number, v: number): number => (lo > hi ? (lo + hi) / 2 : clamp(v, lo, hi));
  return { x: span(x0 + hw, x1 - hw, c.x), y: span(y0 + hh, y1 - hh, c.y) };
};

/** P Lumen Study: an AP gain, never a heal or an attack. The painted book opens over the learner's card, motes of light drink into it, curls of light rise round the card. */
const study = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const recipients = ctx.hops !== undefined ? ctx.hops.map((h) => h.to) : [ctx.from];
  // owner rule (Lirien P): several procs in one action = ONE clean beat per card, no repeated pulses; the count lives on the
  // card icon. Duplicate hops onto one card and a proc landing while her book is still open only fire their beat.
  const keyOf = (q: Pt): string => `${Math.round(q.x / 20)},${Math.round(q.y / 20)}`;
  const seen = new Set<string>();
  await Promise.all(recipients.map(async (slot, i) => {
    const key = keyOf(slot);
    if (seen.has(key) || STUDYING.has(key)) { ctx.onBeat?.(i); return; }
    seen.add(key);
    STUDYING.add(key);
    try { await studyOne(ctx, slot, i); } finally { STUDYING.delete(key); }
  }));
  await wait(layer, 0.08);
};
/** Cards whose Lumen Study book is open right now. */
const STUDYING = new Set<string>();
const studyOne = async (ctx: VfxCtx, slot: Pt, i: number): Promise<void> => {
  const { layer } = ctx;
  {
    const at = centreOf(ctx, slot);
    // painted pieces sit at the mockup offsets from the card centre (board px / 1.0655, y up)
    const bookAt = shift(at, 3 / BS, -36 / BS);
    const curlAt = shift(at, 5 / BS, 42 / BS);
    const curls = spr(layer, "p", "p-curls");
    const curlsHot = spr(layer, "p", "p-curls");
    const book = spr(layer, "p", "p-book");
    const bookHot = spr(layer, "p", "p-book", 0, true);
    await over(layer, 0.22, (t) => {
      pose(book, shift(bookAt, 0, -8 * (1 - ease.out(t))), 0, 0.7 + 0.3 * ease.out(t), Math.min(1, t * 5));
    });
    // motes drink into the book while the curls rise
    const source = ctx.hops?.[i]?.from;
    const from = source && dist(source, at) > 12 ? centreOf(ctx, source) : shift(at, -70, 70);
    void bits(layer, "p", bookAt, 10, { item: "p-bits", cone: TAU, speed: 120, life: 0.5, gravity: -30, radius: 60, size: 0.9 });
    await over(layer, 0.4, (t) => {
      const u = ease.in(t);
      pose(book, bookAt, 0, 1, 1);
      pose(bookHot, bookAt, 0, 1.02, 0.4 * u);
      const k = 0.6 + 0.4 * ease.out(t);
      pose(curls, shift(curlAt, 0, 14 * t), 0, k, Math.min(1, t * 4));
      pose(curlsHot, shift(curlAt, 0, 14 * t), 0, k, Math.min(1, t * 4) * 0.6);
    });
    void from;
    ctx.onBeat?.(i);
    await over(layer, 0.45, (t) => {
      const f = 1 - ease.in(t);
      pose(book, shift(bookAt, 0, 8 * t), 0, 1 + 0.04 * t, f);
      pose(bookHot, shift(bookAt, 0, 8 * t), 0, 1.02, 0.4 * f);
      pose(curls, shift(curlAt, 0, 14 + 22 * t), 0, 1 + 0.1 * t, f);
      pose(curlsHot, shift(curlAt, 0, 14 + 22 * t), 0, 1 + 0.1 * t, f * 0.6);
    });
    drop(curls, curlsHot, book, bookHot);
  }
};

/** Q Light Bind: a painted spear flies in tip first, sticks in the card; a spike of light flashes ON the card and the painted ribbon winds round it. */
const lightBind = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  for (const [i, h] of hopsOf(ctx).entries()) {
    if (await support(ctx, h, i)) continue;
    const start = centreOf(ctx, h.from);
    const c = centreOf(ctx, h.to);
    const dir = dist(start, c) > 1 ? angleOf(start, c) : Math.PI / 2;
    const GQ = 1.0;
    /** The spear and its light fly 1.15x bigger than the other Q pieces (owner review 2026-12-05: spear read small vs the mockup). */
    const GS = 1.15 * GQ;
    const ribbon = spr(layer, "q", "q-ribbon");
    const ribbonHot = spr(layer, "q", "q-ribbon");
    const spear = spr(layer, "q", "q-spear");
    const ghosts = [0, 1].map(() => spr(layer, "q", "q-spear"));
    const hit = spr(layer, "q", "q-hit");
    const hitW = spr(layer, "q", "q-hit-w");
    // owner 2026-12-05 "props never bare": the spear carries her light, the icon's ribbon coiled round the shaft (sheath, additive,
    // drawn over the spear) and a speed streak behind it; both ride the spear's axis and burst open at contact
    const streak = spr(layer, "q", "q-streak");
    const sheath = spr(layer, "q", "q-sheath");
    const sheathHot = spr(layer, "q", "q-sheath");
    const auraAt = (ax: Axis, tip: Pt, ang: number, s: number): { p: Pt; rot: number } => {
      const rot = ang - axisAng(ax);
      return { p: centreAt(ax, ax.tip, tip, rot, s), rot };
    };
    const aura = (u: number, s: number, a: number, speed: number): void => {
      const q = path(u);
      const sh = auraAt(SHEATH, q.p, q.ang, s);
      pose(sheath, sh.p, sh.rot, s, a);
      pose(sheathHot, sh.p, sh.rot, s * 1.02, a * 0.45);
      const st = auraAt(STREAK, q.p, q.ang, s);
      pose(streak, st.p, st.rot, s, a * speed);
    };
    // the painted spear's tip rides the bent path: it leaves her card centre straight up (unrotated), then bends onto the target
    const path = bentPath(start, c);
    const spearAng = axisAng(SPEAR);
    const spearAt = (u: number, s: number): { p: Pt; rot: number } => {
      const q = path(u);
      const rot = q.ang - spearAng;
      return { p: centreAt(SPEAR, SPEAR.tip, q.p, rot, s), rot };
    };
    const end = spearAt(1, GS);
    logRoot("q", ctx, path(0).p);
    // anticipation: a small spike of light gathers on her card centre, the spear's tip appears in it
    await over(layer, 0.2, (t) => {
      pose(hit, start, 0, GQ * 0.3 * ease.out(t), Math.sin(Math.PI * t) * 0.9);
      const s = GS * (0.5 + 0.5 * ease.out(t));
      const q = spearAt(0, s);
      pose(spear, q.p, q.rot, s, Math.min(1, t * 5));
      aura(0, s, Math.min(1, t * 4) * 0.9, 0);
    });
    await over(layer, 0.32, (t) => {
      const u = ease.in(t);
      const q = spearAt(u, GS);
      pose(spear, q.p, q.rot, GS, 1);
      aura(u, GS, 1, Math.min(1, t * 2.5));
      ghosts.forEach((g, k) => {
        const gq = spearAt(Math.max(0, u - 0.1 * (k + 1)), GS);
        pose(g, gq.p, gq.rot, GS, (0.45 - 0.14 * k) * Math.min(1, t * 6));
      });
    });
    pose(spear, end.p, end.rot, GS, 1);
    aura(1, GS, 1, 1);
    await wait(layer, 0.05); // hit-stop
    ctx.onBeat?.(i);
    jolt2(layer, h.to, 6, dir);
    ghosts.forEach((g) => pose(g, c, 0, 0.01, 0));
    void bits(layer, "q", c, 12, { item: "q-bits", cone: TAU, speed: 170, life: 0.5, gravity: 40, radius: 12, size: GQ * 0.8 });
    // the ribbon (painted in the mockup around the card) winds in; its centre sits at the mockup offset from the card
    // its tail trails back toward her side: mirrored when she stands to the right of the target, or at the left board edge
    const rect = boardRect(ctx);
    let flip = start.x > c.x + 20 ? -1 : 1;
    if (flip === 1 && c.x - 83 / BS - 169 < rect.x0) flip = -1;
    if (flip === -1 && c.x + 83 / BS + 169 > rect.x1) flip = 1;
    let rc = shift(c, (flip * -83) / BS, -91 / BS);
    rc = inside(ctx, rc, 169 * 0.85, 157 * 0.85);
    await over(layer, 0.6, (t) => {
      const k = 0.9 + 0.1 * ease.out(Math.min(1, t * 2.2));
      const a = Math.min(1, t * 8) * (1 - ease.in(Math.max(0, (t - 0.55) / 0.45)));
      pose(ribbon, rc, flip * 0.12 * (1 - ease.out(Math.min(1, t * 2))), flip * GQ * k, a, GQ * k);
      pose(ribbonHot, rc, flip * 0.12 * (1 - ease.out(Math.min(1, t * 2))), flip * GQ * k, a * 0.5, GQ * k);
      const f = Math.min(1, t * 8) * (1 - ease.in(Math.max(0, (t - 0.3) / 0.5)));
      const hs = GQ * (0.3 + 0.35 * ease.out(Math.min(1, t * 3)));
      pose(hit, shift(c, 0, -8), 0, hs, f * 0.8);
      pose(hitW, shift(c, 0, -8), 0, hs * 0.7, f * 0.45);
      pose(spear, end.p, end.rot, GS, 1 - ease.in(Math.max(0, (t - 0.45) / 0.55)));
      // contact: the light sheath bursts open round the spear and is gone in ~0.3 s; the streak dies at once
      const b = Math.min(1, t / 0.5);
      aura(1, GS * (1 + 0.35 * ease.out(b)), 1 - ease.in(b), Math.max(0, 1 - t * 6));
    });
    drop(ribbon, ribbonHot, spear, hit, hitW, streak, sheath, sheathHot, ...ghosts);
    await wait(layer, 0.08);
  }
  await wait(layer, 0.1);
};

/** Optional caller metadata; never infer M from damage/AP or read live match state. `spend` is a preview fallback for E only. */
type ManaMeta = VfxMeta & { manaSpentThisTurn?: number; teamManaSpentThisTurn?: number };
export const aurelleOrbScale = (meta?: ManaMeta): number => {
  const mana = meta?.manaSpentThisTurn ?? meta?.teamManaSpentThisTurn ?? meta?.spend;
  return typeof mana === "number" && Number.isFinite(mana) ? 1 + 0.65 * clamp((mana - 25) / 120, 0, 1) : 1;
};

/** One global factor for the E pieces. */
const GE = 1.0;
/** The painted trail (TRAIL axis, ~37.6 deg, ~459 units root to tip) is never drawn longer than this factor of its painted length. */
const TRAIL_MAX = 1.4;
/** E Lucent Orb: the sun sphere gathers on her card, flies with a glowing beaded trail, a big ray burst blooms ON the target's card. */
const lucentOrb = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const scale = aurelleOrbScale(ctx.meta);
  for (const [i, h] of hopsOf(ctx).entries()) {
    if (await support(ctx, h, i)) continue;
    const start = centreOf(ctx, h.from);
    const c = centreOf(ctx, h.to);
    const dir = dist(start, c) > 1 ? angleOf(start, c) : Math.PI / 2;
    // head + trail: the orb (fixed size) rides the painted trail's TIP; the trail's root sits on her card centre while it grows,
    // capped at TRAIL_MAX x its painted length (far lanes: the root then trails behind the orb instead of stretching)
    const aim = aimOf(TRAIL, dir);
    logRoot("e", ctx, start);
    const tl = axisLen(TRAIL);
    const trailK = (at: Pt): number => Math.max(0.05, Math.min(TRAIL_MAX, dist(start, at) / tl));
    const trail = spr(layer, "e", "e-trail");
    const trailHot = spr(layer, "e", "e-trail");
    const trailHot2 = spr(layer, "e", "e-trail");
    const rays = spr(layer, "e", "e-rays");
    const raysHot = spr(layer, "e", "e-rays-w");
    // the solid orb is drawn LAST so it stays whole and readable over the light
    const orb = spr(layer, "e", "e-orb");
    // anticipation: the sphere swells at her card, the rays of a small flare breathe round it
    await over(layer, 0.26, (t) => {
      pose(rays, start, t, GE * 0.25 * ease.out(t), 0.6 * Math.sin(Math.PI * Math.min(1, t * 0.95 + 0.05)));
      pose(orb, start, t * 2, GE * scale * (0.25 + 0.75 * ease.out(t)), Math.min(1, t * 4));
    });
    // flight: the trail grows from her card and follows the orb (painted piece rotated and scaled to the path), the orb rides its head
    await over(layer, 0.42, (t) => {
      const u = ease.in(t);
      const at = mix(start, c, u);
      const k = trailK(at);
      const a = Math.min(1, t * 6);
      pose(orb, at, t * 6, GE * scale, 1);
      poseTip(trail, TRAIL, at, aim, k, a);
      poseTip(trailHot, TRAIL, at, aim, k, 0.9 * a);
      poseTip(trailHot2, TRAIL, at, aim, k, 0.7 * a);
      pose(rays, at, 0, GE * 0.3, 0.5);
    });
    pose(orb, c, 0, GE * scale, 1);
    await wait(layer, 0.06); // hit-stop
    ctx.onBeat?.(i);
    jolt2(layer, h.to, 8, dir);
    void bits(layer, "e", c, 14, { item: "e-bits", cone: TAU, speed: 190, life: 0.55, gravity: 40, radius: 14, size: GE * 0.8 });
    // the burst: the orb stays solid ON the card while the rays bloom behind it (hot copy over them), the trail thins out
    await over(layer, 0.5, (t) => {
      const grow = 0.6 + 0.6 * ease.out(Math.min(1, t * 2.2));
      const fade = 1 - ease.in(Math.max(0, (t - 0.4) / 0.6));
      // the burst is centred ON the target card; at the corner cards it slides inward just enough to stay inside the frame
      const rc2 = fitBurst(ctx, c, 750 * 0.3, 804 * 0.3, GE * 1.2);
      pose(rays, rc2, 0, GE * grow, Math.min(1, t * 12) * fade);
      pose(raysHot, rc2, 0.05 * t, GE * grow * 0.7, Math.min(1, t * 12) * fade * 0.22);
      pose(orb, c, t * 0.5, GE * scale * (1 + 0.1 * t), fade);
      const k = trailK(c);
      const tf = 1 - ease.in(Math.max(0, (t - 0.25) / 0.6));
      poseTip(trail, TRAIL, c, aim, k, tf);
      poseTip(trailHot, TRAIL, c, aim, k, tf * 0.9);
      poseTip(trailHot2, TRAIL, c, aim, k, tf * 0.7);
    });
    drop(orb, trail, trailHot, trailHot2, rays, raysHot);
    await wait(layer, 0.12);
  }
  await wait(layer, 0.2);
};

/** R Sunbeam: the painted beam of light grows from her card to the target; the painted flare and ring burst ON the target's card. */
const sunbeam = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const weight = 1 + 0.15 * clamp(ctx.power - 1, 0, 1);
  for (const [i, h] of hopsOf(ctx).entries()) {
    if (await support(ctx, h, i)) continue;
    const start = centreOf(ctx, h.from);
    const c = centreOf(ctx, h.to);
    const dir = dist(start, c) > 1 ? angleOf(start, c) : Math.PI / 2;
    // the painted beam's white-hot root sits on her card centre; one uniform scale (0.6-1.6 of the painted length, the tip ends
    // inside the burst), mirrored for the other side and turned at most ±55 deg from its painted angle
    const aim = aimOf(BEAM, dir);
    logRoot("r", ctx, start);
    // thickness = one uniform scale kept in 0.75-1.1; the rest of the distance is an axis-only factor (0.8-1.4) on the holder
    const reach = dist(start, c) / axisLen(BEAM);
    const k = clamp(reach, 0.75, 1.1);
    const along = clamp(reach / k, 0.8, 1.4);
    const beam = spr(layer, "r", "r-beam");
    const beamHot = spr(layer, "r", "r-beam");
    const flare = spr(layer, "r", "r-flare");
    const flareHot = spr(layer, "r", "r-flare");
    const fan = spr(layer, "e", "e-rays");
    const fanHot = spr(layer, "e", "e-rays-w");
    // anticipation: the flare gathers at her card
    await over(layer, 0.3, (t) => {
      pose(flare, start, t * 0.4, 0.09 * ease.out(t), 0.7 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.1)));
    });
    // the beam grows toward the target (pivot at its glow end, her card)
    const hb = holderOf(beam);
    const hbHot = holderOf(beamHot);
    const holders = new Map<Piece, Node>([[beam, hb], [beamHot, hbHot]]);
    const place = (p: Piece, u: number, a: number, kk: number): void => {
      const g = Math.max(0.08, u) * kk;
      poseAlong(holders.get(p) as Node, p, BEAM, start, aim, k * g, along, a);
    };
    await over(layer, 0.26, (t) => {
      const u = ease.in(t);
      place(beam, u, Math.min(1, t * 6), 1);
      place(beamHot, u, Math.min(1, t * 6) * 0.5, 1);
      pose(flare, start, 0, 0.1 + 0.02 * t, 0.6);
    });
    place(beam, 1, 1, 1);
    await wait(layer, 0.08); // hit-stop
    ctx.onBeat?.(i);
    jolt2(layer, h.to, 9, dir);
    void bits(layer, "r", c, 22, { item: "r-bits", cone: TAU, speed: 230, life: 0.7, gravity: 30, radius: 20, size: 1.2 * weight });
    await over(layer, 0.6, (t) => {
      const g = (0.55 + 0.5 * ease.out(Math.min(1, t * 2.2))) * weight;
      const f = Math.min(1, t * 10) * (1 - ease.in(Math.max(0, (t - 0.4) / 0.6)));
      // on the target card; at the corner cards the burst slides inward just enough to stay inside the frame
      const fc = fitBurst(ctx, c, 1136 * 0.3, 815 * 0.3, 0.84 * weight);
      pose(flare, fc, 0.1 * t, g * 0.8, f * 0.35);
      pose(flareHot, fc, 0.1 * t + 0.2, g * 0.45, f * 0.25);
      const fg = (0.6 + 0.5 * ease.out(Math.min(1, t * 2))) * weight;
      pose(fan, fc, 0.2 * t, fg, f * 0.95);
      pose(fanHot, fc, 0.2 * t, fg * 0.7, f * 0.22);
      const ba = 1 - ease.in(Math.max(0, (t - 0.3) / 0.7));
      place(beam, 1, ba, 1);
      place(beamHot, 1, ba * 0.5, 1);
    });
    drop(beam, beamHot, flare, flareHot, fan, fanHot);
    [hb, hbHot].forEach((h) => h.isValid && h.destroy());
    await wait(layer, 0.1);
  }
  await wait(layer, 0.1);
};

defineVariant("aurelle-vc", "aurelle", "Ánh sáng học viện · concept: icon vẽ + ánh sáng bằng shader (light.ts)", () => {
  KIT.loadSheets();
  preload(["book", "spear", "orb", "wisp"].map(S));
  registerSkillVfx(basicKey("aurelle"), basic, "Đánh thường · tia sáng");
  registerSkillVfx(skillKey("aurelle", "p"), study, "Nội tại · Lumen Study");
  registerSkillVfx(skillKey("aurelle", "q"), lightBind, "Q · Light Bind");
  registerSkillVfx(skillKey("aurelle", "e"), lucentOrb, "E · Lucent Orb");
  registerSkillVfx(skillKey("aurelle", "r"), sunbeam, "R · Sunbeam");
  registerSkillVfx("aurelle_study", study, "Học ánh sáng · mana đồng đội");
  defineReactions({ "aurelle.passive": "aurelle_study" });
  defineStackReactions({ "aurelle.lumen": "aurelle_study" });
});
