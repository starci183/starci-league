// Variant "valbrand-vc" (valbrand-vc tips v7.2, 2026-12-05): Valbrand, the steel fighter, from PAINTED sprite sheets only. Sources: art/valbrand/vfx
// (spec.tsv, mockup/fx-*.png = the look targets, kit/ = the packed pages) packed to resources/vfx/valbrand/<skill>-1-spritesheet.png/.json
// (1 cell 256 px = 1 card width W, pieces at TRUE board size). Nothing is drawn in code: code only places, rotates, scales, fades and repeats
// the painted pieces (look.md "Painted only"). Colours: blue light, silver steel, gold; violet only for Q's chain.
// v7 (owner rule "weapons show the tip, never the whole weapon"): every slot shows only the painted blade TIP (`tip` + its light `tipaura`, one
// shared frame, rear end tapering to nothing), never hilt/guard/grip; the strips have no additive white-hot copy (brighter never means whiter).
// Valbrand is a MELEE fighter: basic, Q, E and R hit ONLY the card opposite him and nothing ever flies from his card; P is on his own card.
// The target is read when the effect PLAYS (centreOf at play time, from the engine hop), never a cached slot. Three beats everywhere: short
// gather, HIT (the biggest frame, on the target card, in front of it, with hit-stop and a jolt), soft fade; it plays once and nothing lingers.
// Corners: big pieces slide inward by the REAL board rect (the outer card rows +- the frame margin), never by an assumed x = 0 centre, and
// the diagonals mirror when a piece would leave the frame. Keys (same as before): basic, P, Q, E, R. P also plays once on the unit whose
// "valbrand.attackReady" flag was just earned (defineStackReactions), never repeated.
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import { defineStackReactions } from "../reactions";
import type { Pt, VfxCtx } from "../types";
import { defineVariant } from "./index";
import { clamp, drop, ease, hash, lerp, makeKit, mix, over, pose, shift, smooth, UP, wait, type Layer, type Piece } from "./sheetkit";

const KIT = makeKit("vfx/valbrand", ["basic", "p", "q", "e", "r"]);
const { W, K, spr, flier, bits, centreOf, jolt, framesOf, hopsOf } = KIT;

/** One global factor per skill (never one piece alone): the sheet piece sizes are true size, these match the mockup hit frames. */
const GB = 1.1; // basic
const GQ = 1.0; // Q
const GE = 1.1; // E
const GR = 0.9; // R: the gold tip + shaft (fx-r: the tip ~0.95 W, the shaft above it)

/** The painted blade tips (pieces/solid/tip2-*.png, point UP in the frame): the point and the tapered rear end as fractions of the frame height. */
const TIP_PT = { basic: 114 / 932, q: 114 / 932, e: 114 / 932, r: 122 / 980 } as Record<string, number>;

/** Sheet pixels -> game units at factor `g`. */
const px = (n: number, g = 1): number => n * K * g;

// ---- the real board rect ----

interface Rect { x0: number; x1: number; y0: number; y1: number }

/** The board frame from the REAL card rows (the board is not centred at x = 0): the outer cards +- the frame margin (~0.8 W sideways, ~1.3 W up and down). */
const boardOf = (ctx: VfxCtx): Rect => {
  const pts = [...ctx.rows.foe, ...ctx.rows.ally];
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  return { x0: Math.min(...xs) - 0.8 * W, x1: Math.max(...xs) + 0.8 * W, y0: Math.min(...ys) - 1.3 * W, y1: Math.max(...ys) + 1.3 * W };
};

const span = (lo: number, hi: number, v: number): number => (lo > hi ? (lo + hi) / 2 : clamp(v, lo, hi));

/** Slides `p` so a piece of half size (hw, hh) stays inside the board frame (never crops, never leaves it). */
const fit = (r: Rect, p: Pt, hw: number, hh: number): Pt => ({ x: span(r.x0 + hw, r.x1 - hw, p.x), y: span(r.y0 + hh, r.y1 - hh, p.y) });

// ---- painted-piece helpers ----

interface StageOpts {
  /** Overall scale on top of the true size. */
  k: number;
  secs: number;
  /** Per stage: how many sheet px the hot point sits BELOW the frame centre (the fan of R's burst), so the hot point lands on `at`. */
  dy?: number[];
  /** First stage to play (skips the big round stages before it) and an overall alpha. */
  from?: number;
  alpha?: number;
}

/** The stage pieces of a strip, created now (hidden) so a piece created later (the blade tip) draws OVER them: draw order = creation order. */
const prep = (layer: Layer, skill: string, name: string): Piece[] =>
  Array.from({ length: framesOf(skill, name) }, (_, i) => { const p = spr(layer, skill, name, i); pose(p, { x: 0, y: -4000 }, 0, 1, 0); return p; });

/** A strip of stages crossfading one into the next while it grows (a small overshoot), the last one fading: the HIT flash. `pre` = pieces from prep(). */
const stages = (layer: Layer, skill: string, name: string, at: Pt, o: StageOpts, pre?: Piece[]): Promise<void> => {
  const st = pre ?? prep(layer, skill, name); // no white-hot additive copy: the painted colours only
  const n = st.length;
  return over(layer, o.secs, (t) => {
    const f0 = o.from ?? 0;
    const pos = f0 + Math.min(1, t / 0.7) * (n - 1 - f0);
    const s = o.k * (0.8 + 0.3 * ease.out(Math.min(1, t * 2.2)) + 0.05 * Math.sin(Math.PI * Math.min(1, t * 2)));
    st.forEach((p, i) => {
      let a = clamp(1 - Math.abs(pos - i), 0, 1) * (o.alpha ?? 1);
      if (i === n - 1) a = Math.max(a, clamp(pos - (n - 2), 0, 1) * (o.alpha ?? 1)) * (1 - smooth(t, 0.7, 1));
      const q = shift(at, 0, (o.dy?.[i] ?? 0) * K * s);
      pose(p, q, 0, s, a);
    });
  }).then(() => drop(...st));
};

interface RiseOpts {
  /** Sideways spread of the start points, px of the board. */
  spread: number;
  /** How far they rise. */
  height: number;
  /** Extra sideways drift while rising (embers fan out). */
  drift?: number;
  secs: number;
  size?: number;
  delay?: number;
}

/** Painted particles (motes, embers, flecks) that start spread around `at`, rise and fade; each picks one of the painted frames. */
const rise = (layer: Layer, skill: string, name: string, at: Pt, n: number, o: RiseOpts): Promise<void> => {
  const seed = Math.random() * 100;
  const frames = Math.max(1, framesOf(skill, name));
  const ps = Array.from({ length: n }, (_, i) => ({
    p: spr(layer, skill, name, Math.floor(hash(seed, i, 1) * frames) % frames),
    x: (hash(seed, i, 2) - 0.5) * o.spread,
    dx: (hash(seed, i, 3) - 0.5) * (o.drift ?? 0),
    d: (o.delay ?? 0.2) * hash(seed, i, 4),
    hh: o.height * (0.6 + 0.5 * hash(seed, i, 5)),
    sz: (o.size ?? 1) * (0.8 + 0.5 * hash(seed, i, 6)),
  }));
  const life = o.secs * 0.7;
  return over(layer, o.secs, (t) => {
    const s = t * o.secs;
    ps.forEach((q) => {
      if (s < q.d) return pose(q.p, { x: 0, y: -4000 }, 0, 1, 0);
      const k = clamp((s - q.d) / life, 0, 1);
      pose(q.p, { x: at.x + q.x + q.dx * ease.out(k), y: at.y + q.hh * ease.out(k) }, 0, q.sz * (1 - 0.3 * k), Math.min(1, k * 8) * (1 - smooth(k, 0.5, 1)));
    });
  }).then(() => drop(...ps.map((q) => q.p)));
};

/** Sheet frame size of an item (game units at factor `g`), with a fallback before the sheets are in. */
const sizeOf = (skill: string, name: string, g = 1, i = 0): { w: number; h: number } => {
  const f = KIT.ITEMS.get(`${skill}/${name}`)?.[i];
  return f ? { w: f.w * K * f.k * g, h: f.h * K * f.k * g } : { w: 100 * g, h: 100 * g };
};

/** Pose of a blade tip whose POINT sits on `point`, facing `dir` (radians): the frame centre sits behind the point along the blade. */
const tipAt = (skill: string, g: number, point: Pt, dir: number): { p: Pt; rot: number } => {
  const back = sizeOf(skill, "tip", g).h * (0.5 - TIP_PT[skill]);
  return { p: { x: point.x - Math.cos(dir) * back, y: point.y - Math.sin(dir) * back }, rot: dir - UP };
};

/** The blade TIP wrapped in Valbrand's light (owner 2026-12-05 "props carry the hero's energy"; the tip only, never the whole sword): the painted
 * `tipaura` shares the tip's frame 1:1 and is drawn additive at the same pose on top of it; the afterimage ghosts are the aura alone. */
const armed = (layer: Layer, skill: string, sword: string, aura: string, path: (u: number) => { p: Pt; rot: number }, ghosts = 3, auraK = 0.85) => {
  const trail = flier(layer, skill, aura, path, ghosts);
  const body = spr(layer, skill, sword);
  const top = spr(layer, skill, aura);
  return {
    set: (u: number, a: number, speed: number, scale = 1): void => {
      trail.set(u, a, speed, scale);
      const q = path(u);
      pose(body, q.p, q.rot, scale, a);
      pose(top, q.p, q.rot, scale, a * auraK);
    },
    done: (): void => { trail.done(); drop(body, top); },
  };
};

// ---- basic: a short diagonal cut across the opposite card (~0.7 s) ----

/** Basic (v3): a thin sword CUT like fx-basic.png: a soft `wind` smear behind, the `slash` line revealed fast from its upper-right end through the target centre,
 * a fainter parallel `slash2` a beat later, the tip + gold aura sweeping the same line; HIT = whiter, bigger starburst + goldburst, hit-stop, jolt, sparks. */
const basic = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  for (const [i, h] of hopsOf(ctx).entries()) {
    if (h.kind !== "damage") { ctx.onBeat?.(i); continue; }
    const c = centreOf(ctx, h.to);
    const r = boardOf(ctx);
    // the cut runs upper-right -> lower-left; at the right corner it mirrors so the line stays in the frame
    const mx = c.x > r.x1 - 1.1 * W ? -1 : 1;
    const d: Pt = { x: -0.81 * mx, y: -0.59 };
    const phi = Math.atan2(d.y, d.x);
    const v: Pt = { x: -d.x, y: -d.y }; // from the centre toward the upper-right end
    const rot = Math.atan2(v.y, v.x); // the sheet draws wind/slash horizontal: its +x axis goes to the upper-right end
    const along = (s: number): Pt => ({ x: c.x + d.x * s, y: c.y + d.y * s });
    const perp: Pt = { x: -d.y, y: d.x };
    const wind = spr(layer, "basic", "wind");
    const slash = spr(layer, "basic", "slash");
    const slashB = spr(layer, "basic", "slash"); // stacked second additive copy
    const slash2 = spr(layer, "basic", "slash2");
    const lenS = sizeOf("basic", "slash", GB).w;
    const lenS2 = sizeOf("basic", "slash2", GB).w;
    const off = 0.12 * W;
    const star = prep(layer, "basic", "star"); // created before the tip so the tip draws over the contact star
    const tip = armed(layer, "basic", "tip", "tipaura", (u) => tipAt("basic", GB, along(lerp(-1.0 * W, 0.7 * W, u)), phi), 3);
    const U_HIT = 1.0 / 1.7;
    /** A cut line revealed along its own axis from the upper-right end (scaleX f0 -> 1): the end stays put, the centre slides toward the card. */
    const reveal = (p: ReturnType<typeof spr>, len: number, base: Pt, f: number, a: number): void => {
      const end = { x: base.x + v.x * len / 2, y: base.y + v.y * len / 2 };
      pose(p, { x: end.x - v.x * len * f / 2, y: end.y - v.y * len * f / 2 }, rot, GB * f, a, GB);
    };
    const base2 = shift(c, perp.x * off, perp.y * off);
    const cut = (t: number, a: number): void => {
      pose(wind, c, rot, GB, 0.5 * a);
      const f1 = lerp(0.3, 1, ease.out(clamp(t / 0.08, 0, 1)));
      reveal(slash, lenS, c, f1, a * smooth(t, 0, 0.04));
      reveal(slashB, lenS, c, f1, a * smooth(t, 0, 0.04));
      const t2 = clamp((t - 0.03) / 0.08, 0, 1);
      reveal(slash2, lenS2, base2, lerp(0.3, 1, ease.out(t2)), 0.8 * a * smooth(t2, 0, 0.5));
    };
    // 1. gather (0.1 s): the soft wind smear fades in behind the card
    await over(layer, 0.1, (t) => { pose(wind, c, rot, GB, 0.5 * smooth(t, 0, 1)); });
    // 2. the cut: slash revealed in ~0.08 s, slash2 0.03 s later, the tip accelerates along the same line through the centre
    await over(layer, 0.17, (t) => {
      cut(t * 0.17, 1);
      tip.set(U_HIT * ease.in(t), smooth(t, 0, 0.2), t, GB);
    });
    cut(0.17, 1);
    tip.set(U_HIT, 1, 1, GB);
    await wait(layer, 0.07); // hit-stop
    // 3. HIT on the card: whiter, bigger starburst + goldburst, jolt, sparks; the cut + tip fade
    ctx.onBeat?.(i);
    jolt(layer, h.to, 5, phi);
    // no gold burst: fx-basic.png has none (colour law); the blue-white contact star only
    void stages(layer, "basic", "star", c, { k: 1.6, secs: 0.32, from: 1 }, star);
    void bits(layer, "basic", c, 7, { item: "sparks", cone: Math.PI * 2, speed: 170, life: 0.4, gravity: 60, radius: 6, size: 0.9 * GB });
    await over(layer, 0.3, (t) => {
      const a = 1 - smooth(t, 0.4, 1); // the cut stays at full strength ~0.12 s after the hit, then fades
      cut(0.17, a);
      tip.set(lerp(U_HIT, 1, ease.out(Math.min(1, t * 2))), a, 0.8, GB);
    });
    tip.done();
    drop(wind, slash, slashB, slash2);
    await wait(layer, 0.04);
  }
};

// ---- P: the helm of Steadfast on his own card, once (~0.9 s) ----

/** P: bloom, the rising wisps, the great helm settling over the card centre, three orbs flowing in from below; one clean beat, then gone. */
const steadfast = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const c = centreOf(ctx, ctx.from);
  const SECS = 0.9;
  const bloom = spr(layer, "p", "bloom");
  const nW = framesOf("p", "wisps");
  const wisps = Array.from({ length: nW }, (_, i) => spr(layer, "p", "wisps", i));
  const wispsHot = Array.from({ length: nW }, (_, i) => spr(layer, "p", "wisps", i));
  const helm = spr(layer, "p", "helm");
  const frame = spr(layer, "p", "helmframe"); // thin gold helm outline + rim light (additive), the main piece; the portrait stays visible
  const orbs = [0, 1, 2].map((k) => spr(layer, "p", "orbs", k));
  void rise(layer, "p", "flecks", shift(c, 0, -0.35 * W), 6, { spread: 0.8 * W, height: 0.7 * W, secs: 0.7, size: 1, delay: 0.3 });
  await over(layer, SECS, (t) => {
    const s = t * SECS;
    const env = smooth(s, 0, 0.15) * (1 - smooth(s, 0.62, 0.9));
    pose(bloom, c, 0, 0.75 + 0.2 * s, env * 0.55);
    const pos = clamp((s - 0.05) / 0.6, 0, 1) * (nW - 1);
    wisps.forEach((p, i) => {
      const a = clamp(1 - Math.abs(pos - i), 0, 1) * env;
      const at = shift(c, 0, 0.1 * W + 0.3 * W * (s / SECS));
      pose(p, at, 0, 1.15 + 0.15 * (s / SECS), Math.min(1, a * 1.3));
      pose(wispsHot[i], at, 0, 1.17 + 0.15 * (s / SECS), a * 1.0);
    });
    const hs = 0.85 + 0.15 * ease.out(smooth(s, 0.1, 0.4));
    const ha = 0.15 * smooth(s, 0.1, 0.3) * (1 - smooth(s, 0.66, 0.9));
    pose(helm, c, 0, hs, ha);
    const pulse = Math.sin(Math.PI * clamp((s - 0.1) / 0.45, 0, 1)); // one gold pulse at the peak
    const fenv = smooth(s, 0.1, 0.3) * (1 - smooth(s, 0.66, 0.9));
    pose(frame, shift(c, 0, 0.12 * W), 0, 1.2 * (0.9 + 0.1 * ease.out(smooth(s, 0.1, 0.4))) * (1 + 0.04 * pulse), fenv * (0.85 + 0.15 * pulse)); // fx-p: the helm ~1.1 cards tall, crest above the card
    orbs.forEach((o, k) => {
      const kk = clamp((s - 0.1 - 0.05 * k) / 0.35, 0, 1);
      const from = shift(c, (k - 1) * 0.36 * W, -0.9 * W);
      const to = shift(c, (k - 1) * 0.3 * W, -0.52 * W); // fx-p: the three orbs (empty item slots) settle in a row at the card's foot
      pose(o, mix(from, to, ease.out(kk)), 0, 0.8 + 0.3 * kk, smooth(kk, 0, 0.2) * (1 - smooth(s, 0.66, 0.9)) * (s > 0.1 ? 1 : 0));
    });
  });
  drop(bloom, ...wisps, ...wispsHot, helm, frame, ...orbs);
  const hops = ctx.hops ?? [];
  if (hops.length) hops.forEach((_h, i) => ctx.onBeat?.(i));
  else ctx.onBeat?.(0);
};

// ---- Q: the blade tip cuts through the card, the violet chain snaps tight (~1.2 s) ----

/** Q Silencing Strike (fx-q.png v7): the steel blade TIP appears upper-left, cuts down-right to the card centre (3 light ghosts) while the two blue arcs
 * open around it; HIT (blue-white flash, no gold: the mockup has none); the violet chain snaps tight across the centre. The shared silence mark follows. */
const silencing = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  for (const [i, h] of hopsOf(ctx).entries()) {
    if (h.kind !== "damage") { ctx.onBeat?.(i); continue; }
    const c = centreOf(ctx, h.to);
    const r = boardOf(ctx);
    const L = sizeOf("q", "tip", GQ).h; // the tip frame (blade ~0.95 W)
    const D0 = 1.1 * W;
    // the cut comes from the upper left; when the tip's tail would leave the frame (left corner) it mirrors to the upper right
    const mx = c.x - 0.82 * (L + D0) < r.x0 + 0.1 * W ? -1 : 1;
    const d: Pt = { x: 0.82 * mx, y: -0.57 };
    const phi = Math.atan2(d.y, d.x);
    const k = K * GQ;
    // the POINT lands just past the card centre at the hit: `s` = distance of the point from the card centre along the cut
    const pointAt = (s: number): Pt => ({ x: c.x + d.x * s, y: c.y + d.y * s });
    // arcs wrap the card: arcA's circle centre sits on the card, arcB (turned half a circle) opens on the other side
    const aSize = sizeOf("q", "arcA", GQ);
    const bSize = sizeOf("q", "arcB", GQ);
    const arcAAt = fit(r, { x: c.x + 28 * mx * k, y: c.y + 46 * k }, aSize.w / 2, aSize.h / 2);
    const arcBAt = fit(r, { x: c.x - 0.15 * W * mx - 23 * mx * k, y: c.y - 0.1 * W - 26 * k }, bSize.w / 2, bSize.h / 2);
    const chainSize = sizeOf("q", "chain", GQ);
    const chainAt = fit(r, shift(c, 0, -0.04 * W), chainSize.w * 0.65, chainSize.h / 2);
    const chainRot = 0.5 * mx; // fx-q: the chain crosses the cut, rising to the upper right
    const arcA = spr(layer, "q", "arcA");
    const arcB = spr(layer, "q", "arcB");
    const flare = spr(layer, "q", "flash", 0);
    const qFlash = prep(layer, "q", "flash"); // created before the tip so the tip stays visible over the hit flash
    const sword = armed(layer, "q", "tip", "tipaura", (u) => tipAt("q", GQ, pointAt(lerp(-D0, 0.12 * W, u)), phi), 3);
    const arcsAt = (t: number, a: number): void => {
      const e = ease.out(t);
      pose(arcA, arcAAt, (1 - e) * -0.3 * mx, GQ * (0.9 + 0.1 * e) * mx, a * smooth(t, 0, 0.8), GQ * (0.9 + 0.1 * e));
      pose(arcB, arcBAt, Math.PI + (1 - e) * 0.3 * mx, GQ * (0.9 + 0.1 * e) * mx, a * 0.9 * smooth(t, 0.1, 0.9), GQ * (0.9 + 0.1 * e));
    };
    // 1. the tip appears upper-left (0.25 s), a small flare behind it
    await over(layer, 0.25, (t) => {
      sword.set(0, smooth(t, 0, 0.7), 0, GQ);
      pose(flare, pointAt(-D0 - L * 0.5), 0, 0.5 * GQ * (0.7 + 0.5 * t), Math.sin(Math.PI * t) * 0.8);
    });
    // 2. the cut (0.2 s, ease-in): the tip reaches the card centre, the arcs reveal around it
    await over(layer, 0.2, (t) => {
      sword.set(ease.in(t), 1, t, GQ);
      arcsAt(t, 1);
      pose(flare, pointAt(-D0 - L * 0.5), 0, 0.5 * GQ, 0);
    });
    drop(flare);
    sword.set(1, 1, 1, GQ);
    arcsAt(1, 1);
    await wait(layer, 0.1); // hit-stop
    // 3. HIT: flash stages, jolt, violet sparks, two streaks across the cut
    ctx.onBeat?.(i);
    jolt(layer, h.to, 6, phi);
    void stages(layer, "q", "flash", c, { k: GQ * 1.15, secs: 0.5 }, qFlash);
    void bits(layer, "q", c, 8, { item: "sparks", cone: Math.PI * 2, speed: 190, life: 0.45, gravity: 60, radius: 8, size: 0.9 * GQ });
    const streaks = [0, 1].map((n) => spr(layer, "q", "streak", n));
    void over(layer, 0.25, (t) => streaks.forEach((p, n) => pose(p, c, phi + (n ? 0.5 : -0.1), GQ * (0.7 + 0.7 * ease.out(t)), (1 - t) * 0.9))).then(() => drop(...streaks));
    // created after the flash so it draws on top of it
    const chain = spr(layer, "q", "chain");
    const chainHot = spr(layer, "q", "chain");
    // 4. the chain snaps tight across the centre (scaleX 1.3 -> 1.0), holds, fades; the tip and arcs fade
    await over(layer, 0.95, (t) => {
      const s = t * 0.95;
      const snap = ease.out(clamp(s / 0.15, 0, 1));
      const ca = Math.min(1, s / 0.08) * (1 - smooth(s, 0.55, 0.9));
      pose(chain, chainAt, chainRot, 0.85 * GQ * lerp(1.3, 1, snap), ca, 0.85 * GQ);
      pose(chainHot, chainAt, chainRot, 0.85 * GQ * lerp(1.3, 1, snap) * 1.02, ca * 0.8, 0.85 * GQ * 1.02);
      sword.set(1 + 0.04 * ease.out(t), 1 - smooth(s, 0.45, 0.8), 0, GQ);
      arcsAt(1, 1 - smooth(s, 0.2, 0.6));
    });
    sword.done();
    drop(arcA, arcB, chain, chainHot);
    await wait(layer, 0.05);
  }
};

// ---- E: the blade tip whirls round the card on an ellipse (~1.3 s), then the heal rises on his own card ----

/** E Iron Whirl (fx-e.png v7): back arc (dimmer), the blade TIP riding the ellipse point first (back half dimmer, front half brighter, 3 light ghosts),
 * front arc; HIT (blue-white flash, no gold: the mockup has none) as it crosses the front centre; then the heal motes on his own card. */
const ironWhirl = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  for (const [i, h] of hopsOf(ctx).entries()) {
    if (h.kind === "heal") {
      const home = centreOf(ctx, h.to);
      void rise(layer, "e", "motes", home, 7, { spread: 0.6 * W, height: 0.8 * W, secs: 0.8, size: 1.1 });
      ctx.onBeat?.(i);
      await wait(layer, 0.6);
      continue;
    }
    if (h.kind !== "damage") { ctx.onBeat?.(i); continue; }
    const c = centreOf(ctx, h.to);
    const r = boardOf(ctx);
    const fSize = sizeOf("e", "front", GE);
    const bSize = sizeOf("e", "back", GE);
    // the whirl is centred on the target; at the corner cards it slides inward so the arcs stay inside the frame
    const SY = 1.4; // a thicker, taller vortex (the mockup ring is bold)
    const ec = fit(r, c, fSize.w / 2, ((fSize.h + bSize.h) / 2) * SY);
    const k = K * GE;
    const rx = px(229, GE) * 0.95;
    const ryF = px(84, GE) * SY * 0.95;
    const ryB = px(68, GE) * SY * 0.95;
    const END = -Math.PI / 2 - 0.3; // just past the front centre: fx-e has the tip's point left of the card centre, its body across it
    const TURN = 2.5 * Math.PI; // 1.25 turns
    const ellipse = (th: number): Pt => ({ x: ec.x + rx * Math.cos(th), y: ec.y + (Math.sin(th) < 0 ? ryF : ryB) * Math.sin(th) });
    const tangent = (th: number): number => Math.atan2(-(Math.sin(th) < 0 ? ryF : ryB) * Math.cos(th), rx * Math.sin(th));
    const frontness = (th: number): number => clamp(0.5 - 0.5 * Math.sin(th), 0, 1);
    const backArc = spr(layer, "e", "back");
    const backHot = spr(layer, "e", "back");
    const eFlash = prep(layer, "e", "flash"); // behind the front arc and the tip
    const frontArc = spr(layer, "e", "front");
    const frontHot = spr(layer, "e", "front"); // created before the tip: fx-e has the tip IN FRONT of the ring
    const sword = armed(layer, "e", "tip", "tipaura", (u) => {
      const th = END + TURN * (1 - u);
      return tipAt("e", GE, ellipse(th), tangent(th)); // the point rides the ring, leading it
    }, 3);
    const arcs = (open: number, aBack: number, aFront: number): void => {
      const sx = GE * lerp(0.6, 1, ease.out(open));
      const yB = shift(ec, 0, 33 * k * SY);
      const yF = shift(ec, 0, -41.5 * k * SY);
      pose(backArc, yB, 0, sx, aBack * smooth(open, 0, 0.7), GE * SY);
      pose(frontArc, yF, 0, sx, aFront * smooth(open, 0.15, 0.9), GE * SY);
      pose(backHot, yB, 0, sx, aBack * 0.8 * smooth(open, 0, 0.7), GE * SY);
      pose(frontHot, yF, 0, sx, aFront * 0.9 * smooth(open, 0.15, 0.9), GE * SY);
    };
    // 1. the arcs open (0.3 s): back first and dimmer, the front one brighter
    await over(layer, 0.3, (t) => {
      arcs(t, 0.7, 1);
      sword.set(0, smooth(t, 0.5, 1) * (0.55 + 0.45 * frontness(END + TURN)), 0, GE);
    });
    // 2. the whirl (0.5 s, accelerating): the tip rides the ellipse, fainter on the back half
    await over(layer, 0.5, (t) => {
      const u = ease.in(t);
      const th = END + TURN * (1 - u);
      arcs(1, 0.7, 1);
      sword.set(u, 0.55 + 0.45 * frontness(th), t, GE);
    });
    sword.set(1, 1, 1, GE);
    await wait(layer, 0.07); // hit-stop as the blade crosses the front centre
    // 3. HIT
    ctx.onBeat?.(i);
    jolt(layer, h.to, 5, Math.PI);
    void stages(layer, "e", "flash", c, { k: GE * 1.7, secs: 0.45 }, eFlash);
    void bits(layer, "e", c, 8, { item: "sparks", cone: Math.PI * 2, speed: 180, life: 0.45, gravity: 60, radius: 8, size: 0.9 * GE });
    await over(layer, 0.55, (t) => {
      arcs(1, 0.7 * (1 - smooth(t, 0.3, 1)), 1 - smooth(t, 0.25, 1));
      sword.set(1 + 0.03 * ease.out(t), 1 - smooth(t, 0.55, 0.95), 0, GE);
    });
    sword.done();
    drop(backArc, frontArc, backHot, frontHot);
    await wait(layer, 0.05);
  }
};

// ---- R: the golden blade tip drops from above onto the card (~1.6 s) ----

/** R Vanguard's Verdict (fx-r.png v7): a small flare on his card, the light shaft and the gold blade TIP (point down, no hilt) above the target, the tip
 * DROPS (ease-in, ghosts), its point on the card centre; HIT: burst, wings open upward, strong jolt, embers; it stays planted a beat, then all fades. */
const verdict = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  for (const [i, h] of hopsOf(ctx).entries()) {
    if (h.kind !== "damage") { ctx.onBeat?.(i); continue; }
    const c = centreOf(ctx, h.to);
    const r = boardOf(ctx);
    const start = centreOf(ctx, ctx.from);
    const L = 1.4 * W; // where the shaft stands: from the point up through the tip and above it
    // the point lands on the card centre (only the tip is drawn, so nothing has to fit above it)
    const T: Pt = { x: c.x, y: c.y };
    const shaftSize = sizeOf("r", "shaft", GR);
    const shaftAt: Pt = { x: T.x, y: Math.min(T.y + L / 2, r.y1 - shaftSize.w / 2) };
    const GW = 1.15; // wings and burst are bigger than the tip factor (fx-r: wings ~2.4 W)
    const wingsSize = sizeOf("r", "wings", GW);
    const pivot = fit(r, c, wingsSize.w / 2, 0);
    const wingsLift = px(281 / 2 - 9, GW);
    const HIGH = 0.9 * W;
    const flare = spr(layer, "r", "burst", 0);
    const shaft = spr(layer, "r", "shaft");
    const wings = spr(layer, "r", "wings");
    const rBurst = prep(layer, "r", "burst"); // created before the tip: fx-r keeps the planted tip visible over the burst
    // the aura at half strength: fx-r shows a SILVER tip edged in gold, so the painted blade must read through its light
    const sword = armed(layer, "r", "tip", "tipaura", (u) => tipAt("r", GR, { x: T.x, y: T.y + (1 - u) * HIGH }, -UP), 3, 0.45);
    const wingsAt = (s: number, a: number): void => pose(wings, { x: pivot.x, y: pivot.y + wingsLift * s }, 0, GW * s, a, GW * s);
    // 1. trigger flare on the caster card (0.15 s)
    await over(layer, 0.15, (t) => pose(flare, start, 0, GR * (0.6 + 0.3 * t), Math.sin(Math.PI * t)));
    drop(flare);
    // 2. the shaft stands up above the target, the tip appears above it (0.25 s)
    await over(layer, 0.25, (t) => {
      pose(shaft, shaftAt, Math.PI / 2, GR, smooth(t, 0, 0.8));
      sword.set(0, smooth(t, 0.3, 1), 0, GR);
    });
    // 3. the drop (0.35 s, ease-in), ghosts spaced wider near the hit
    await over(layer, 0.35, (t) => {
      pose(shaft, shaftAt, Math.PI / 2, GR, 1);
      sword.set(ease.in(t), 1, t, GR);
    });
    sword.set(1, 1, 1, GR);
    await wait(layer, 0.12); // hit-stop
    // 4. HIT: burst on the card, wings open upward, strong jolt, embers
    ctx.onBeat?.(i);
    jolt(layer, h.to, 9, -UP, 0.25);
    void stages(layer, "r", "burst", c, { k: GW * 1.2, secs: 0.55, dy: [-3, 35, 37, 17] }, rBurst);
    void rise(layer, "r", "embers", c, 12, { spread: 0.5 * W, height: 0.9 * W, drift: 0.9 * W, secs: 0.9, size: 1 });
    await over(layer, 0.75, (t) => {
      const s = t * 0.75;
      const open = ease.out(clamp(s / 0.3, 0, 1));
      wingsAt(lerp(0.7, 1, open), smooth(s, 0, 0.1) * (1 - smooth(s, 0.35, 0.75)));
      pose(shaft, shaftAt, Math.PI / 2, GR, 1 - smooth(s, 0.1, 0.55));
      sword.set(1, 1 - smooth(s, 0.4, 0.75), 0, GR);
    });
    sword.done();
    drop(shaft, wings);
    await wait(layer, 0.05);
  }
};

defineVariant("valbrand-vc", "valbrand", "Thép kiên định: sprite sheet vẽ tay (valbrand-vc tips v7.2)", () => {
  KIT.loadSheets();
  registerSkillVfx(basicKey("valbrand"), basic, "Đánh thường");
  registerSkillVfx(skillKey("valbrand", "p"), steadfast, "Steadfast (P)");
  registerSkillVfx(skillKey("valbrand", "q"), silencing, "Silencing Strike (Q)");
  registerSkillVfx(skillKey("valbrand", "e"), ironWhirl, "Iron Whirl (E)");
  registerSkillVfx(skillKey("valbrand", "r"), verdict, "Vanguard's Verdict (R)");
  // P plays ONCE when the flag of the next boosted basic attack is earned (a turn without a skill)
  defineStackReactions({ "valbrand.attackReady": skillKey("valbrand", "p") });
});
