// Variant "tiffany" (owner 2026-12-04 flow, art/tiffany/vfx): PAINTED ONLY. Every visual is a painted piece from the five kit pages
// (resources/vfx/tiffany/: basic-1, p-1 + p-2 (teal plus and bits), q-1, e-1, r-1; the e-2 microphone and r-2 lamp pages are no longer used); code only
// moves, scales, rotates, fades and repeats them. Light pieces are drawn additive (json blend "add").
// Tiffany is a RANGED support mage (Phao Thu): her card never moves; notes fly, the heal lands as soft light on the ally.
// Design: art/tiffany/vfx/_work/DESIGN.md. Rules that bind the code (.claude/concepts/vfx/look.md):
//  - every emission starts at the EXACT centre of the caster card (centreOf(ctx, ctx.from)); the first segment leaves unrotated,
//    straight toward the enemy row (quadratic bezier, control = caster + launch * 0.55 * distance);
//  - targets follow the UNIT: every target is read with centreOf(ctx, hop.to) when its piece PLAYS (flight start, hit), never cached;
//  - effects play in order, one after another, nothing lingers; the passive (Fan Love) plays ONCE per action, after the damage VFX;
//  - whole-board E and R are centred on the BOARD centre (midpoint of the two middle lanes' real card centres, never x = 0);
//    the corners use the real board rect (min / max of the ten card centres), not an assumed centre.
// basic: a small note (3 painted variants) flies with a painted trail, bursts on the target (LIGHT tier).  P Fan Love: nothing travels from her
// card; after her damage lands the ribbon heart blooms ON the healed ally with a teal plus and rising teal bits.  Q Encore Note: the note
// rises straight up, curves to the first foe, bursts, then a springy lob carries the second note to the next foe (MEDIUM).  E Healing
// Ballad: from the board centre ellipse rings sweep out and burst on every foe (no microphone prop; MEDIUM).  R Grand Concert: ring + crown
// + beamed note rise from the river, two soft corner spotlights sweep their beams over the foes, notes rain down (HEAVY on each foe).
// Keys: basic, P, Q, E, R.
import { gfx } from "cc";
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import type { Pt, VfxCtx } from "../types";
import { boardCardAt } from "../swap";
import { defineVariant } from "./index";
import { angleOf, clamp, dist, drop, ease, hash, lerp, over, pose, shift, smooth, TAU, wait, type Layer, type Piece } from "./sheetkit";
import { makeKit } from "./sheetkit";
import "../scenarios/tiffany";

const KIT = makeKit("vfx/tiffany", ["basic", "p", "q", "e", "r"]);
const { W, K, ITEMS, spr, framesOf, bits, centreOf, jolt, hopsOf } = KIT;

// ---- helpers ----

/** The normal-blend twin under each main light piece: the cut light carries alpha = brightness, so normal blend shows the painted silver-white solidly. */
const SOLID = new WeakMap<Piece, Piece>();
/** A MAIN light piece: a normal-blend copy (about 0.9 alpha) under the additive copy. */
const L = (layer: Layer, skill: string, name: string, i = 0): Piece => {
  const n = spr(layer, skill, name, i, true);
  (n.sprite as unknown as { dstBlendFactor: number }).dstBlendFactor = gfx.BlendFactor.ONE_MINUS_SRC_ALPHA;
  const a = spr(layer, skill, name, i, true);
  SOLID.set(a, n);
  return a;
};
/** A plain additive light piece (hot copies, beams). */
const H = (layer: Layer, skill: string, name: string, i = 0): Piece => spr(layer, skill, name, i, true);
/** Destroys pieces and their normal-blend twins. */
const gone = (...ps: Piece[]): void => ps.forEach((p) => drop(...[SOLID.get(p), p].filter((q): q is Piece => q !== undefined)));
/** Poses a piece and its normal-blend twin (0.9 of the alpha). */
const poseL = (p: Piece, at: Pt, rot: number, sx: number, a: number, sy = sx): void => {
  const n = SOLID.get(p);
  if (n) pose(n, at, rot, sx, a * 0.9, sy);
  pose(p, at, rot, sx, a, sy);
};
/** Poses `p` so its width is `wW` card widths (height keeps its painted ratio times `hMul`). */
const put = (p: Piece, at: Pt, rot: number, wW: number, a: number, hMul = 1): void => {
  const s = (wW * W) / p.w;
  poseL(p, at, rot, s, a, s * hMul);
};
/** The true painted width of frame 0 of an item, in card widths. */
const twW = (skill: string, name: string): number => {
  const f = ITEMS.get(`${skill}/${name}`)?.[0];
  return f ? (f.w * K * f.k) / W : 1;
};
/** A strip (stages crossfade while it grows) whose painted width ends at about `wW` card widths; every stage has its normal-blend twin and a hot copy. */
const stripW = (layer: Layer, skill: string, name: string, at: Pt, wW: number, secs: number, o: { rise?: number; hot?: number } = {}): Promise<void> => {
  const n = framesOf(skill, name);
  const sc = wW / twW(skill, name);
  const st = Array.from({ length: n }, (_, i) => ({ p: L(layer, skill, name, i), h: H(layer, skill, name, i) }));
  return over(layer, secs, (t) => {
    const pos = Math.min(1, t / 0.7) * (n - 1);
    const z = sc * (0.8 + 0.3 * ease.out(Math.min(1, t * 2.2)) + 0.05 * Math.sin(Math.PI * Math.min(1, t * 2)));
    const q = shift(at, 0, (o.rise ?? 0) * ease.out(t));
    st.forEach(({ p, h }, i) => {
      let a = clamp(1 - Math.abs(pos - i), 0, 1);
      if (i === n - 1) a = Math.max(a, clamp(pos - (n - 2), 0, 1)) * (1 - smooth(t, 0.7, 1));
      poseL(p, q, 0, z, a);
      pose(h, q, 0, z * 1.02, a * (o.hot ?? 0.45) * (1 - 0.5 * t));
    });
  }).then(() => st.forEach(({ p, h }) => gone(p, h)));
};
/** Hides a piece far off the board. */
const hide = (p: Piece): void => pose(p, { x: 0, y: -4000 }, 0, 1, 0);
const notNull = (p: Piece | null): p is Piece => p !== null;

/** Quadratic bezier a -> b with its control point at `c`. */
const bezier = (a: Pt, c: Pt, b: Pt) => (u: number): Pt => {
  const v = 1 - u;
  return { x: v * v * a.x + 2 * u * v * c.x + u * u * b.x, y: v * v * a.y + 2 * u * v * c.y + u * u * b.y };
};
/** Leaves `a` straight toward the enemy row (unrotated), then bends onto `b`: control = a + launch * k * distance. */
const launchPath = (a: Pt, b: Pt, away: number, k: number) => bezier(a, { x: a.x, y: a.y + away * k * dist(a, b) }, b);
/** A springy lob: the straight line a -> b plus `h` px of arc above it. */
const lobPath = (a: Pt, b: Pt, h: number) => (u: number): Pt => ({ x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u) + h * 4 * u * (1 - u) });

/** The geometry every skill needs, read live from the real cards (never x = 0). */
interface Board {
  /** Caster card centre. */
  me: Pt;
  /** +1 when the enemy row is above the caster's row on screen, -1 below. */
  away: number;
  /** Board centre: midpoint of the middle lane of both rows. */
  mid: Pt;
  /** The real board rect: the ten card centres +- half a card. */
  x0: number;
  x1: number;
  /** The centre of the enemy row (y of its middle card). */
  foeY: number;
  /** Distance between the two rows (card centre to card centre). */
  gap: number;
}
const boardOf = (ctx: VfxCtx): Board => {
  const me = centreOf(ctx, ctx.from);
  const a = centreOf(ctx, ctx.rows.ally[2]);
  const f = centreOf(ctx, ctx.rows.foe[2]);
  const xs = [...ctx.rows.ally, ...ctx.rows.foe].map((p) => centreOf(ctx, p).x);
  return { me, away: f.y >= a.y ? 1 : -1, mid: { x: (a.x + f.x) / 2, y: (a.y + f.y) / 2 }, x0: Math.min(...xs) - 0.5 * W, x1: Math.max(...xs) + 0.5 * W, foeY: f.y, gap: Math.abs(f.y - a.y) };
};

/** Indices of the hops of one kind. */
const idxOf = (ctx: VfxCtx, kind: "damage" | "heal"): number[] =>
  hopsOf(ctx).flatMap((h, i) => (h.kind === kind ? [i] : []));

interface CometOpts {
  skill: string;
  head: string;
  frame?: number;
  headW: number;
  /** The painted trail piece (head at its right end, rotated along the path) and its length in W; copies fade behind the head. */
  trail: string;
  trailW: number;
  /** An optional comet tail glued behind the head. */
  tail?: string;
  tailW?: number;
  /** Alpha of the nearest trail copy. */
  trailA?: number;
  /** How many trail copies (default 3). */
  copies?: number;
  /** Trail thickness factor (height of the painted trail piece, default 1). */
  thick?: number;
  /** Small painted bits that peel off the trail while it flies (never linger: ~0.35 s each). */
  peel?: { item: string; frames: number[]; n: number };
  /** Painted ribbons (q-2 qribbon) trailing the head along the path: each spans the path from u - back to u - front (revealed as the head advances, fading as it arrives). */
  ribbons?: { frame: number; back: number; front: number; a: number }[];
}

/** A painted head flying `path` in `secs` with fading painted trail copies (and an optional tail) behind it; resolves on arrival, then drops everything. */
const comet = async (layer: Layer, o: CometOpts, path: (u: number) => Pt, secs: number, curve: (k: number) => number = (k) => k * k): Promise<void> => {
  // creation order = draw order (vfx-code.md): trail copies, tail and peel bits first, the note head and its hot copy LAST so it sits on top
  const rib = (o.ribbons ?? []).map((r) => ({ ...r, p: H(layer, "q", "qribbon", r.frame) }));
  const copies = Array.from({ length: o.copies ?? 3 }, () => L(layer, o.skill, o.trail));
  const tail = o.tail ? L(layer, o.skill, o.tail) : null;
  const peels = Array.from({ length: o.peel?.n ?? 0 }, (_, j) => ({ p: L(layer, o.skill, o.peel?.item ?? "bits", (o.peel?.frames ?? [0])[j % (o.peel?.frames.length ?? 1)]), k0: 0.15 + 0.18 * j, side: j % 2 ? 1 : -1 }));
  const head = L(layer, o.skill, o.head, o.frame ?? 0);
  const hot = H(layer, o.skill, o.head, o.frame ?? 0);
  const ang = (u: number): number => angleOf(path(Math.max(0, u - 0.03)), path(Math.min(1, u + 0.03)));
  await over(layer, secs, (k) => {
    const u = clamp(curve(k), 0, 1);
    const p = path(u);
    const grow = 0.7 + 0.3 * smooth(k, 0, 0.25);
    const sway = Math.sin(k * 11) * 0.12;
    put(head, p, sway, o.headW * grow, smooth(k, 0, 0.06));
    put(hot, p, sway, o.headW * grow * 1.06, 0.45 * smooth(k, 0, 0.06));
    rib.forEach((r) => {
      // the painted ribbon at its mockup width (3.4 W), centred `back` of the path behind the head and turned along it; full strength, fading only at the ends
      const uc = Math.max(0, u - r.back);
      const q = path(uc);
      const ang0 = angleOf(path(Math.max(0, uc - 0.06)), path(Math.min(1, uc + 0.06)));
      put(r.p, q, ang0, 3.4, r.a * smooth(u, 0.02, 0.18) * (1 - smooth(u, 0.85, 1)), 1.5);
    });
    copies.forEach((c, i) => {
      const uu = Math.max(0, u - 0.07 * (i + 1));
      const q = path(uu);
      const a = ang(uu);
      const half = (o.trailW * W) / 2;
      put(c, { x: q.x - Math.cos(a) * half * 0.9, y: q.y - Math.sin(a) * half * 0.9 }, a, o.trailW, (o.trailA ?? 0.6) * 0.75 ** i * smooth(u, 0, 0.1), o.thick ?? 1);
    });
    peels.forEach(({ p: bp, k0, side }) => {
      const age = (k - k0) / (0.35 / secs);
      if (age < 0 || age > 1) return hide(bp);
      const q0 = path(clamp(curve(k0), 0, 1));
      put(bp, { x: q0.x + side * 0.4 * W * ease.out(age), y: q0.y + 0.12 * W * age }, side * age, 0.26, smooth(age, 0, 0.15) * (1 - smooth(age, 0.4, 1)));
    });
    if (tail && o.tailW) {
      const a = ang(u);
      const half = (o.tailW * W) / 2;
      put(tail, { x: p.x - Math.cos(a) * half * 0.85, y: p.y - Math.sin(a) * half * 0.85 }, a, o.tailW, 0.9 * smooth(u, 0.04, 0.25));
    }
  });
  gone(head, hot, ...rib.map((r) => r.p), ...copies, ...peels.map((q) => q.p), ...[tail].filter(notNull));
};

interface FloatOpts {
  /** Frames of the item to pick from. */
  frames: number[];
  /** Painted width of one bit in W. */
  w: number;
  /** Rise (+1) or fall (-1) of the bits, distance in W, life in s. */
  dir?: 1 | -1;
  reach?: number;
  life?: number;
  spread?: number;
  delay?: number;
  /** Additive only (no normal-blend twin): keeps a teal piece teal instead of a solid silver-white copy. */
  add?: boolean;
}

/** `n` painted bits drifting up (or down) from `at` with a soft sway, fading in and out; resolves when the last one is gone. */
const floatBits = (layer: Layer, skill: string, item: string, at: Pt, n: number, o: FloatOpts): Promise<void> => {
  const seed = Math.random() * 90;
  const dir = o.dir ?? 1;
  const life = o.life ?? 0.8;
  const ps = Array.from({ length: n }, (_, i) => ({
    p: o.add ? H(layer, skill, item, o.frames[i % o.frames.length]) : L(layer, skill, item, o.frames[i % o.frames.length]),
    x: (hash(seed, i, 1) - 0.5) * (o.spread ?? 0.7) * W,
    d: (o.delay ?? 0.15) * hash(seed, i, 2),
    reach: (o.reach ?? 0.8) * W * (0.7 + 0.6 * hash(seed, i, 3)),
    spin: (hash(seed, i, 4) - 0.5) * 0.8,
  }));
  const total = life + (o.delay ?? 0.15);
  return over(layer, total, (t) => {
    const s = t * total;
    ps.forEach(({ p, x, d, reach, spin }, i) => {
      const k = clamp((s - d) / life, 0, 1);
      if (s < d) return hide(p);
      put(p, { x: at.x + x + Math.sin(k * 6 + i) * 0.08 * W, y: at.y + dir * reach * ease.out(k) }, spin * k, o.w * (1.1 - 0.3 * k), smooth(k, 0, 0.15) * (1 - smooth(k, 0.55, 1)));
    });
  }).then(() => gone(...ps.map((q) => q.p)));
};

/** A 0.08 s squash/pop of the card on `slot` as the note leaves it. */
const popCard = (layer: Layer, slot: Pt): void => {
  const card = boardCardAt(layer, slot);
  if (!card) return;
  const { x, y, z } = card.scale;
  void over(layer, 0.08, (t) => card.isValid && card.setScale(x * (1 + 0.08 * Math.sin(Math.PI * t)), y * (1 - 0.08 * Math.sin(Math.PI * t)), z)).then(() => card.isValid && card.setScale(x, y, z));
};

/** One note-hit on `at`: the burst strip on the card, bits spraying, the card jolts, the beat lands, a short hit-stop. */
/** Impact tiers (look.md): LIGHT basic = core 0.9 W, 3 frames (0.05 s) hit-stop, 2 px shake, 0.35 s; MEDIUM Q = 1.0 W, 4 frames (0.067 s), 4 px, 0.45 s. */
const TIER = { light: { size: 0.9, stop: 0.05, shake: 2, life: 0.35 }, medium: { size: 1.0, stop: 0.067, shake: 4, life: 0.45 } };
const hitAt = async (ctx: VfxCtx, skill: string, at: Pt, slot: Pt, from: Pt, beat: number, tier: { size: number; stop: number; shake: number; life: number }, tails: Promise<void>[]): Promise<void> => {
  const { layer } = ctx;
  tails.push(stripW(layer, skill, "burst", at, tier.size, tier.life, { hot: 0.15 }));
  tails.push(bits(layer, skill, at, 5, { cone: TAU, speed: 120 * tier.size / 0.55, life: 0.4, gravity: -30, radius: 0.1 * W, size: 0.45, delay: 0.04 }));
  jolt(layer, slot, tier.shake, angleOf(from, at));
  ctx.onBeat?.(beat);
  await wait(layer, tier.stop);
};

// ---- P Fan Love (plays once, after the damage VFX of the action) ----

/** After the P merge the teal p-2 page adds its frames to p-1's (same item names, stable sort by frame index): plus = [p-1 white, p-2 teal], bits = interleaved. */
const tealPlus = (): number => (framesOf("p", "plus") >= 2 ? 1 : 0);
const tealBits = (): number[] => (framesOf("p", "bits") >= 12 ? [1, 3, 5, 7, 9, 11] : [0, 1, 2, 3, 4, 5]);

/** Nothing travels from her card: the heart blooms ON the healed ally's CURRENT centre (read when it blooms), with the bloom strip, a teal plus and teal bits drifting up. */
const fanLoveBeat = async (ctx: VfxCtx, heals: number[]): Promise<void> => {
  const { layer } = ctx;
  const target = heals.length ? hopsOf(ctx)[heals[0]].to : ctx.from;
  const dst = centreOf(ctx, target);
  // creation order = draw order: bloom strip under, then the heart, the plus last
  const tails: Promise<void>[] = [
    stripW(layer, "p", "bloom", shift(dst, 0, -0.1 * W), 1.0, 0.55, { rise: 0.1 * W }),
    floatBits(layer, "p", "bits", shift(dst, 0, -0.05 * W), 6, { frames: tealBits(), w: 0.3, reach: 0.9, life: 0.7, spread: 0.8, delay: 0.1, add: true }),
  ];
  const heart = L(layer, "p", "heart");
  const heartHot = H(layer, "p", "heart");
  const plus = H(layer, "p", "plus", tealPlus());
  // one heal number at a time on the same card (0.18 s apart; onBeat(i) takes no position offset, so time only); the first lands as the heart blooms
  const beats = heals.map((i, k) => wait(layer, 0.18 * k).then(() => ctx.onBeat?.(i)));
  await over(layer, 0.62, (t) => {
    const s = t * 0.62;
    const sc = s < 0.2 ? 0.5 + 0.55 * ease.out(s / 0.2) : 1.05 - 0.05 * smooth(s, 0.2, 0.4);
    const a = smooth(s, 0, 0.07) * (1 - smooth(s, 0.4, 0.62));
    const c = shift(dst, 0, 0.04 * W);
    put(heart, c, 0, sc * 1.68, a * 0.85);
    put(heartHot, c, 0, sc * 1.7, a * 0.3);
    put(plus, shift(dst, 0, (0.95 + 0.2 * ease.out(t)) * W), 0, 0.3 * (0.7 + 0.3 * ease.out(Math.min(1, s / 0.2))), 0.9 * smooth(s, 0.08, 0.16) * (1 - smooth(s, 0.4, 0.62)));
  });
  gone(heart, heartHot, plus);
  await Promise.all([...tails, ...beats]);
};

/** Plays Fan Love once when the action healed someone (no heal hop = no P). */
const passiveAfter = async (ctx: VfxCtx): Promise<void> => {
  const heals = idxOf(ctx, "heal");
  if (heals.length) await fanLoveBeat(ctx, heals);
};

/** The P slot played on its own (gallery, a heal outside a damage link): the same beat; without hops it blooms on herself. */
const fanLove = async (ctx: VfxCtx): Promise<void> => {
  const hops = hopsOf(ctx);
  const heals = idxOf(ctx, "heal");
  await fanLoveBeat(ctx, heals);
  hops.forEach((h, i) => h.kind !== "heal" && ctx.onBeat?.(i));
};

// ---- basic ----

/** A small note flies from the caster centre (flare, 3 painted variants, painted trail) to each target and bursts there. */
const basic = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const b = boardOf(ctx);
  const tails: Promise<void>[] = [];
  const frame = Math.floor(Math.random() * 3);
  for (const i of idxOf(ctx, "damage")) {
    const h = hopsOf(ctx)[i];
    const a = centreOf(ctx, ctx.from);
    const to = centreOf(ctx, h.to);
    const f = L(layer, "basic", "burst", 0);
    await over(layer, 0.08, (t) => put(f, a, 0, 0.35 + 0.2 * t, 1 - t * 0.3));
    gone(f);
    const secs = 0.22 + 0.1 * clamp(dist(a, to) / (5.5 * W), 0, 1);
    await comet(layer, { skill: "basic", head: "note", frame, headW: 0.85, trail: "trail", trailW: 1.1, thick: 1.6, copies: 5, trailA: 0.85, peel: { item: "bits", frames: [2, 3, 0, 2], n: 4 } }, launchPath(a, to, b.away, 0.55), secs);
    await hitAt(ctx, "basic", centreOf(ctx, h.to), h.to, a, i, TIER.light, tails);
  }
  await Promise.all([...tails, passiveAfter(ctx)]);
};

// ---- Q Encore Note (v5.3: one long painted S-ribbon q-3 qlong, revealed by scale + alpha from the root; the repainted qflare on the hit) ----

/** Max lean of the ribbon axis from the launch direction (look.md: within +-55 deg); a farther target is reached by the note head from the ribbon tip. */
const Q_LEAN = (50 * Math.PI) / 180;

/**
 * The long S-ribbon grows from `a` toward `b`: a whole painted piece (tapered ends), its root ON `a`, scaled along its axis 0.2 -> 1 and faded in
 * (never a fill or mask: the painted ends stay whole), with a mirrored fainter twin so two strands braid like the mockup; the note head rides the tip.
 * Resolves on arrival with a `fade(secs)` that dissolves both strands from the root while the hit plays.
 */
const ribbonFlight = async (layer: Layer, a: Pt, b: Pt, away: number, secs: number, lift = 1, lean = Q_LEAN): Promise<{ tip: Pt; fade: (secs: number) => Promise<void> }> => {
  // the axis leaves straight toward the enemy row, leaning at most Q_LEAN toward the target
  const up = Math.atan2(away, 0);
  let th = angleOf(a, b);
  let d = th - up;
  while (d > Math.PI) d -= TAU;
  while (d < -Math.PI) d += TAU;
  d = clamp(d, -lean, lean);
  th = up + d;
  const reach = Math.abs(d) < lean - 1e-3 ? dist(a, b) : Math.abs(b.y - a.y) / Math.max(0.3, Math.cos(d));
  const len = reach + 0.1 * W;
  const ux = Math.cos(th);
  const uy = Math.sin(th);
  // creation order = draw order: the faint twin, the main strand, then the note head and its hot copy on top
  const twin = H(layer, "q", "qlong");
  const main = H(layer, "q", "qlong");
  const main2 = H(layer, "q", "qlong");
  const head = L(layer, "q", "note");
  const hot = H(layer, "q", "note");
  const thick = 2.4 * lift;
  const place = (g: number, al: number, al2: number): Pt => {
    const l = len * g;
    const c = { x: a.x + (ux * l) / 2, y: a.y + (uy * l) / 2 };
    const sx = l / main.w;
    const sy = (len / main.w) * thick;
    pose(main, c, th, sx, al, sy);
    pose(main2, c, th, sx * 0.98, al * 0.75, sy * 0.7);
    pose(twin, c, th, sx * 0.97, al2, -sy * 0.85);
    return { x: a.x + ux * l, y: a.y + uy * l };
  };
  await over(layer, secs, (k) => {
    const g = 0.2 + 0.8 * ease.in(k);
    const tip = place(g, smooth(k, 0, 0.15), 0.7 * smooth(k, 0.05, 0.25));
    const sway = Math.sin(k * 11) * 0.12;
    put(head, tip, sway, 0.62 * (0.75 + 0.25 * k), smooth(k, 0, 0.08));
    put(hot, tip, sway, 0.66 * (0.75 + 0.25 * k), 0.4 * smooth(k, 0, 0.08));
  });
  gone(head, hot);
  const tip = { x: a.x + ux * len, y: a.y + uy * len };
  return {
    tip,
    fade: (fs: number) =>
      over(layer, fs, (t) => {
        // the strands stay whole and fade; the root thins first, nothing is cut
        // held whole through the hit (the mockup's peak = ribbon + flare), then it fades
        place(1, 1 - smooth(t, 0.35, 1), 0.7 * (1 - smooth(t, 0.3, 0.85)));
      }).then(() => gone(main, main2, twin)),
  };
};

/** The repainted impact flare (q-3 qflare: white-hot core, teal halo and loops, sampled from fx-q.png) blooming on `at`, MEDIUM tier life. */
const qFlare = (layer: Layer, at: Pt): Promise<void> => {
  const f = H(layer, "q", "qflare");
  return over(layer, 0.6, (t) => {
    const s = t * 0.6;
    const sc = s < 0.1 ? 0.55 + 0.6 * ease.out(s / 0.1) : 1.15 - 0.1 * smooth(s, 0.1, 0.3);
    put(f, at, 0.25 * t, 1.6 * sc, smooth(s, 0, 0.04) * (1 - smooth(s, 0.32, 0.6)));
  }).then(() => gone(f));
};

/** The ribbon grows from her centre toward foe 1 (the note rides its tip), the flare blooms there; a second ribbon carries the note on to foe 2. */
const encore = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const b = boardOf(ctx);
  const dmg = idxOf(ctx, "damage");
  const tails: Promise<void>[] = [];
  if (dmg.length) {
    const a = centreOf(ctx, ctx.from);
    const h1 = hopsOf(ctx)[dmg[0]];
    tails.push(stripW(layer, "q", "burst", a, 0.35, 0.12));
    const t1 = centreOf(ctx, h1.to);
    const secs = 0.42 + 0.1 * clamp(dist(a, t1) / (5.5 * W), 0, 1);
    const r1 = await ribbonFlight(layer, a, t1, b.away, secs);
    // a far diagonal: the note head finishes the last stretch from the ribbon tip (the ribbon never leans past Q_LEAN)
    if (dist(r1.tip, centreOf(ctx, h1.to)) > 0.4 * W) {
      await comet(layer, { skill: "q", head: "note", headW: 0.62, trail: "tile", trailW: 1.1, trailA: 0.5 }, bezier(r1.tip, shift(r1.tip, 0, b.away * 0.3 * W), centreOf(ctx, h1.to)), 0.16, ease.in);
    }
    const hit1 = centreOf(ctx, h1.to);
    popCard(layer, h1.to);
    tails.push(qFlare(layer, hit1), r1.fade(0.75));
    await hitAt(ctx, "q", hit1, h1.to, a, dmg[0], TIER.medium, tails);
    if (dmg.length > 1) {
      const h2 = hopsOf(ctx)[dmg[1]];
      const t2 = centreOf(ctx, h2.to);
      // the bounce: a second, slimmer ribbon from foe 1 sideways to foe 2 (the same painted piece, so it reads as one continuous song)
      const r2 = await ribbonFlight(layer, hit1, t2, b.away, 0.34, 0.8, Math.PI);
      const hit2 = centreOf(ctx, h2.to);
      tails.push(qFlare(layer, hit2), r2.fade(0.65));
      await hitAt(ctx, "q", hit2, h2.to, hit1, dmg[1], TIER.medium, tails);
    }
  }
  // the passive plays strictly AFTER the Q effect has ended (no nested VFX)
  await Promise.all(tails);
  await passiveAfter(ctx);
};

// ---- E Healing Ballad ----

/** A whole-board skill: the source pulse, rings and bursts start at the BOARD centre (no microphone prop) and wash over every foe. */
const ballad = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const b = boardOf(ctx);
  const dmg = idxOf(ctx, "damage");
  const hops = hopsOf(ctx);
  const foes = dmg.map((i) => ({ i, at: centreOf(ctx, hops[i].to) }));
  const halfW = (foes.length ? Math.max(...foes.map((f) => Math.abs(f.at.x - b.mid.x))) : 2 * W) + 0.3 * W;
  const halfGap = Math.max(0.8 * W, Math.abs(b.foeY - b.mid.y));
  // the ring starts at the board centre and drifts toward the foes while it grows; its upper arc passes through the foe row
  const halfH = halfGap * 0.95;
  const jobs: Promise<void>[] = [];

  // the board centre: a source pulse, then the rings one after another
  const pulse = L(layer, "e", "source");
  jobs.push(over(layer, 0.4, (t) => put(pulse, b.mid, 0, 0.5 + 0.9 * ease.out(t), Math.sin(Math.PI * Math.min(1, t * 1.15)))).then(() => gone(pulse)));
  const rings = [0, 1, 2, 3].map((i) => ({ p: L(layer, "e", i === 0 ? "ring2" : "ring"), full: i === 0 ? 0.75 : 1 }));
  rings.forEach(({ p, full }, i) =>
    jobs.push(
      wait(layer, 0.06 + 0.12 * i).then(() =>
        over(layer, 0.6, (t) => {
          const g = 0.15 + 0.85 * ease.out(t);
          const w = 2 * halfW * full * g;
          const h = 2 * halfH * full * g;
          const c = shift(b.mid, 0, b.away * 0.35 * halfGap * ease.out(t));
          const a = smooth(t, 0, 0.1) * (1 - smooth(t, 0.55, 1));
          pose(p, c, 0, w / p.w, a, h / p.h);
        }).then(() => gone(p)),
      ),
    ),
  );
  // the wave ring (e-3 ering, ~5 W, slightly tilted) grows out from the board centre to sit over the ENEMY row, 6-10 painted notes orbiting on its ellipse
  const ering = H(layer, "e", "ering");
  const nN = 8;
  const orbit = Array.from({ length: nN }, (_, k) => H(layer, "e", "enotes", k % 6));
  const foeX = foes.length ? foes.reduce((m, f) => m + f.at.x, 0) / foes.length : b.mid.x;
  const tilt = 0.07;
  const RING_W = 8.4;
  jobs.push(
    wait(layer, 0.1).then(() =>
      over(layer, 1.1, (t) => {
        // full size over the whole enemy row by t = 0.35 (the hits land then), held to 0.72, then it fades
        const gk = ease.out(Math.min(1, t / 0.35));
        const g = 0.25 + 0.75 * gk;
        const c = { x: lerp(b.mid.x, foeX, gk), y: lerp(b.mid.y, b.foeY, gk) };
        const a = smooth(t, 0, 0.1) * (1 - smooth(t, 0.72, 1));
        put(ering, c, tilt, RING_W * g, a, 0.85);
        const rx = 0.5 * RING_W * W * g * 0.97;
        const ry = 0.5 * RING_W * W * g * (ering.h / ering.w) * 0.85 * 0.9;
        orbit.forEach((q, k) => {
          const th = (k / nN) * TAU + t * 3.2;
          const ex = Math.cos(th) * rx;
          const ey = Math.sin(th) * ry;
          put(q, { x: c.x + ex * Math.cos(tilt) - ey * Math.sin(tilt), y: c.y + ex * Math.sin(tilt) + ey * Math.cos(tilt) }, 0, 0.3, a * smooth(g, 0.4, 0.8));
        });
      }).then(() => gone(ering, ...orbit)),
    ),
  );
  await wait(layer, 0.4);

  // the rings reach the enemy row: a burst and two floating notes on each foe, from the middle outward
  const order = [...foes].sort((p, q) => Math.abs(p.at.x - b.mid.x) - Math.abs(q.at.x - b.mid.x));
  order.forEach(({ i }, rank) =>
    jobs.push(
      wait(layer, 0.05 * rank).then(async () => {
        const at = centreOf(ctx, hops[i].to);
        const tails = [
          stripW(layer, "e", "burst", at, TIER.medium.size, TIER.medium.life, { hot: 0.15 }),
          floatBits(layer, "e", "bits", shift(at, 0, 0.1 * W), 2, { frames: [0, 1, 2, 3], w: 0.3, reach: 0.9, life: 0.8, spread: 0.5, delay: 0.1 }),
        ];
        jolt(layer, hops[i].to, TIER.medium.shake, angleOf(b.mid, at));
        ctx.onBeat?.(i);
        await wait(layer, TIER.medium.stop);
        await Promise.all(tails);
      }),
    ),
  );
  await wait(layer, 0.05 * order.length + 0.15);
  jobs.push(passiveAfter(ctx));
  await Promise.all(jobs);
};

// ---- R Grand Concert ----

/** A stage spotlight (r-3 spot, mirrored for the right corner) at one lower board corner; its WIDE cone (r-5 widecone, v5.3: a broad volumetric fan,
 * lens flare at the narrow left end) is created AFTER the spot so the flare covers the join, and sweeps the enemy row (`dir` +1 = the left corner sweeping right,
 * -1 the mirrored right one). The cone keeps its painted proportions (uniform scale): longer reach = a wider fan, never a stretched shaft. */
const cornerBeam = (layer: Layer, b: Board, x: number, dir: 1 | -1, sweepX: [number, number]): { set: (appear: number, sweep: number, fade: number) => void; done: () => void } => {
  const spot = spr(layer, "r", "spot", 0, false);
  const beam = H(layer, "r", "widecone");
  const at = { x, y: b.mid.y - 0.05 * W };
  const spotW = 0.38;
  /** The lens flare sits 6% in from the cone's narrow end (r-5 painting). */
  const LENS = 0.06;
  return {
    set: (appear, sweep, fade) => {
      const sc = (spotW * W) / spot.w;
      const lens = { x: at.x + dir * 0.22 * spotW * W, y: at.y + 0.11 * spot.h * sc };
      pose(spot, at, 0, sc * dir, appear * fade, sc);
      const tgt = { x: lerp(sweepX[0], sweepX[1], ease.inOut(sweep)), y: b.foeY + 0.25 * W * (b.away > 0 ? 1 : -1) };
      const a = angleOf(lens, tgt);
      // reach past the foe row: the fan's soft wide end lies over the enemy cards, as in fx-r.png
      const len = (dist(lens, tgt) + 0.7 * W) * (0.75 + 0.25 * smooth(appear, 0, 1));
      const k = len / (beam.w * (1 - LENS));
      const pl = beam.w * k;
      const off = (0.5 - LENS) * pl;
      pose(beam, { x: lens.x + Math.cos(a) * off, y: lens.y + Math.sin(a) * off }, a, k, 0.95 * smooth(appear, 0.3, 1) * fade, k * 1.35);
    },
    done: () => gone(spot, beam),
  };
};

/** The ring, crown and beamed note rise from the river centre, two corner spotlights sweep beams over the foes, notes rain, a burst lands on each foe. */
const concert = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const b = boardOf(ctx);
  const hops = hopsOf(ctx);
  const foes = idxOf(ctx, "damage").map((i) => ({ i, at: centreOf(ctx, hops[i].to) })).sort((p, q) => p.at.x - q.at.x);
  const fx: [number, number] = foes.length ? [foes[0].at.x - 0.3 * W, foes[foes.length - 1].at.x + 0.3 * W] : [b.x0 + W, b.x1 - W];
  const ring = L(layer, "r", "ring");
  const crown = L(layer, "r", "crown");
  // falling notes (r-4 rain), v5.3: EVEN over the enemy half (owner review: they bunched in the left corner and were too big). A fixed grid over the
  // whole board width, from above the enemy names down to the river, one small note per cell with a small jitter; the start times use a golden-ratio
  // sequence (not a random hash) so at any moment every part of the row shows notes. Additive only: they stay the mockup's teal.
  const COLS = 12;
  const ROWS = 5;
  const PHI = 0.6180339887;
  const rainSeed = Math.random() * 90;
  const topY = b.foeY + b.away * 0.95 * W;
  const botY = b.mid.y - b.away * 0.1 * W;
  const rain = Array.from({ length: COLS * ROWS }, (_, k) => {
    const c = k % COLS;
    const r = Math.floor(k / COLS);
    return {
      p: H(layer, "r", "rain", k % 8),
      x: lerp(b.x0 + 0.15 * W, b.x1 - 0.15 * W, (c + 0.3 + 0.4 * hash(rainSeed, k, 1) + (r % 2) * 0.5) / (COLS + 0.5)),
      y0: lerp(topY, botY, (r + 0.25 + 0.5 * hash(rainSeed, k, 2)) / ROWS),
      t0: 0.45 + 0.45 * ((k * PHI) % 1),
      life: 1.0 + 0.15 * hash(rainSeed, k, 4),
      sz: 0.26 + 0.08 * hash(rainSeed, k, 5),
      spin: (hash(rainSeed, k, 6) - 0.5) * 1.2,
      sway: hash(rainSeed, k, 7) * 6,
    };
  });
  const note = L(layer, "r", "note");
  const noteHot = H(layer, "r", "note");
  const midX = (fx[0] + fx[1]) / 2;
  // each corner beam sweeps ONLY its own half: leftmost foe -> middle foe, rightmost foe -> middle foe (steep, never an X)
  const left = cornerBeam(layer, b, b.x0 + 0.55 * W, 1, [fx[0], lerp(fx[0], midX, 0.6)]);
  const right = cornerBeam(layer, b, b.x1 - 0.55 * W, -1, [fx[1], lerp(fx[1], midX, 0.6)]);
  const jobs: Promise<void>[] = [];
  const TOTAL = 2.0;
  const fired = new Set<string>();
  const once = (key: string, s: number, at: number, fn: () => void): void => {
    if (s >= at && !fired.has(key)) {
      fired.add(key);
      fn();
    }
  };
  await over(layer, TOTAL, (t) => {
    const s = t * TOTAL;
    const fade = 1 - smooth(s, 1.62, 1.97);
    once("flare", s, 0, () => jobs.push(stripW(layer, "r", "burst", b.me, 0.5, 0.25).then(() => undefined)));
    // the river: ring, crown behind, the beamed note with an overshoot
    const rk = clamp((s - 0.1) / 0.4, 0, 1);
    put(ring, b.mid, 0, 4.2 * (0.3 + 0.7 * ease.out(rk)), (smooth(rk, 0, 0.2) * 0.9 - 0.3 * smooth(s, 0.9, 1.6)) * fade);
    const ck = clamp((s - 0.2) / 0.5, 0, 1);
    put(crown, shift(b.mid, 0, ((3.2 * crown.h) / crown.w / 2 - 0.15) * W), 0, 3.2 * (0.5 + 0.5 * ease.out(ck)), smooth(s, 0.2, 0.4) * 0.85 * fade);
    const nk = clamp((s - 0.3) / 0.55, 0, 1);
    const over1 = 1 + 0.18 * Math.sin(Math.PI * Math.min(1, nk * 1.2)) * (1 - nk);
    const np = shift(b.mid, 0, (-0.1 + 0.45 * ease.out(nk)) * W);
    put(note, np, 0, 2.0 * (0.55 + 0.45 * ease.out(nk)) * over1, smooth(s, 0.3, 0.5) * fade);
    put(noteHot, np, 0, 2.0 * (0.55 + 0.45 * ease.out(nk)) * over1 * 1.03, 0.3 * smooth(s, 0.3, 0.5) * fade);
    // the corner beams appear at the lower board corners and sweep their beams over the foes
    const appear = smooth(s, 0.4, 0.7);
    const sweep = clamp((s - 0.7) / 0.6, 0, 1);
    left.set(appear, sweep, fade);
    right.set(appear, sweep, fade);
    // many notes rain down over the enemy row and the board, varied size and spin, fading in and out
    rain.forEach((r) => {
      const k = (s - r.t0) / r.life;
      if (k < 0 || k > 1) return hide(r.p);
      put(r.p, { x: r.x + Math.sin(k * 5 + r.sway) * 0.06 * W, y: r.y0 - b.away * 0.3 * W * k }, r.spin * k, r.sz, 0.95 * smooth(k, 0, 0.2) * (1 - smooth(k, 0.7, 1)) * fade);
    });
    // a burst on each foe, left to right
    foes.forEach(({ i }, k) => once(`hit${k}`, s, 1.05 + 0.07 * k, () => {
      const at = centreOf(ctx, hops[i].to);
      jobs.push(stripW(layer, "r", "burst", at, 1.2, 0.6, { hot: 0.15 }));
      jolt(layer, hops[i].to, 8, angleOf(b.mid, at));
      ctx.onBeat?.(i);
    }));
  });
  gone(ring, crown, note, noteHot, ...rain.map((r) => r.p));
  left.done();
  right.done();
  await Promise.all(jobs);
  // Fan Love plays strictly AFTER the concert has ended (no nested VFX)
  await passiveAfter(ctx);
};

defineVariant("tiffany", "tiffany", "Nốt nhạc sân khấu: Fan Love, Healing Ballad, Grand Concert (sprite sheet, kit 05/12 v5.3c)", () => {
  KIT.loadSheets();
  registerSkillVfx(basicKey("tiffany"), basic, "Đánh thường");
  registerSkillVfx(skillKey("tiffany", "p"), fanLove, "Fan Love (P)");
  registerSkillVfx(skillKey("tiffany", "q"), encore, "Encore Note (Q)");
  registerSkillVfx(skillKey("tiffany", "e"), ballad, "Healing Ballad (E)");
  registerSkillVfx(skillKey("tiffany", "r"), concert, "Grand Concert (R)");
});
