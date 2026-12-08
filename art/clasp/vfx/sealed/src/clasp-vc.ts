// Variant "clasp-vc" (owner 2026-12-04, per-skill spritesheet kit, same method as cinderclaw-vc): every image is painted
// (resources/vfx/clasp-vc/<skill>-<n>-spritesheet.png + .json, 1 cell = 1 card width W, true board size) and code only MOVES,
// SCALES, ROTATES and FADES it (afterimages along the path; no stacked additive copies, round 1 2026-12-06). One global factor per skill.
// Clasp is a TANK (melee): nothing flies, shoots or beams from his card. Strikes APPEAR AT the target; whole-board skills sit on the BOARD
// centre; the only things that travel are real cards (drawCardBack) between hands and graves, with a head + card-trail afterimages.
// Items per skill (art/clasp/vfx/kit):
//   basic  the horseshoe clamp APPEARS next to the target, accelerates in (afterimages), hit-stop, hit-burst strip, bits, clamp redrawn on top.
//   P      p-glow swell on his card, p-plate and p-gear snap on, p-parts burst; a faint card-trail landing into his hand.
//   Q      kit order: a small magnet hooks a card out of the foe hand (Q icon 2026-12-05), it flips and flies a curve to his hand;
//          THEN the magnet APPEARS on the target and bites (bloom, grab-burst, bits) and the damage lands.
//   E      kit order: the answered card shows at the board centre, the lock ring (Blender clasp_lockring) slams shut round it, a
//          lightning X burns on it (negate); then it lifts out of the foe grave and arcs to his hand (steal); then the overload zaps
//          the enemy caster (stun proc), after which match-fx plays the shared stun apply and the icon.
//   R      emblem + rings on the BOARD centre, a painted bolt (r-bolt1|2|3 by lane distance) from the centre to every foe, r-burst on each,
//          r-static over the foe hand and two cards knocked out of it tumble into the foe grave.
// Nothing stays on the board. Keys (same as heroes/clasp.ts): basic, P, Q, E, R and clasp_steal.
import { UIOpacity } from "cc";
import { heroesPlugin } from "../../shared/content/index";
import { drawCard, drawCardBack, type CardFace } from "../../ui/card";
import { clamp, dist, ease, mix, over, shift, TAU, UP, wait } from "../helpers";
import { angleOf } from "../particles";
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import type { Pt, VfxCtx } from "../types";
import { drop, hash, pose, poseRoot, preload, type Layer } from "./malus-common";
import { centreOf, createKit, hopsOf, jolt, smooth, vary } from "./sheet-kit";
import { defineVariant } from "./index";

const SKILLS = ["basic", "p", "q", "e", "r"];
const kit = createKit("vfx/clasp-vc", SKILLS);
const { spr, framesOf, sizeOf, flier, strip, bits } = kit;

/** One global factor per skill. */
const GB = 1.1;
/** basic clamp scale: the 0.45 W clamp reads ~0.6 W on the board (owner 2026-12-05 via coordinator; was GB = 0.5 W) */
const GCLAMP = 0.7 / 0.45;
/** The mockup hit is a small crisp ring: the burst is drawn at 0.6x of the skill factor. */
const HB = 0.85;
const GP = 1.1;
const GQ = 1.0;
const GE = 1.45;
const GR = 1.3;

/** Card width on the board (sheet-kit W). */
const W_GAME = 116;

const damageHops = (ctx: VfxCtx): ReturnType<typeof hopsOf> => hopsOf(ctx).filter((h) => h.kind === "damage");

/** +1 when the foe row is above the ally row (caster at the bottom), -1 when mirrored. */
const sgnOf = (ctx: VfxCtx): number => ((ctx.rows.foe[2]?.y ?? 1) >= (ctx.rows.ally[2]?.y ?? 0) ? 1 : -1);

/** The board centre: the river midpoint between the rows, on the middle lane. */
const boardC = (ctx: VfxCtx): Pt => ({
  x: ctx.rows.foe[2]?.x ?? 0,
  y: ((ctx.rows.foe[2]?.y ?? 0) + (ctx.rows.ally[2]?.y ?? 0)) / 2,
});

/** Lane (0..4) of the foe whose card is nearest to `c`. */
const foeLane = (ctx: VfxCtx, c: Pt): number => {
  let best = 2;
  ctx.rows.foe.forEach((q, i) => {
    if (Math.abs(q.x - c.x) < Math.abs(ctx.rows.foe[best].x - c.x)) best = i;
  });
  return best;
};

// ---- cards that travel between hands and graves: a real card node as the head, card-trail afterimages behind it ----

const quad = (a: Pt, c: Pt, b: Pt, u: number): Pt => {
  const v = 1 - u;
  return { x: v * v * a.x + 2 * v * u * c.x + u * u * b.x, y: v * v * a.y + 2 * v * u * c.y + u * u * b.y };
};
const quadDir = (a: Pt, c: Pt, b: Pt, u: number): number =>
  Math.atan2(2 * (1 - u) * (c.y - a.y) + 2 * u * (b.y - c.y), 2 * (1 - u) * (c.x - a.x) + 2 * u * (b.x - c.x));

/** Control point of a curve a -> b that bows `k` of the chord away from `from` (a point on the board). */
const bowAway = (a: Pt, b: Pt, k: number, from: Pt): Pt => {
  const m = mix(a, b, 0.5);
  const len = dist(a, b);
  const nx = -(b.y - a.y) / Math.max(1, len);
  const ny = (b.x - a.x) / Math.max(1, len);
  const p1 = { x: m.x + nx * len * k * 2, y: m.y + ny * len * k * 2 };
  const p2 = { x: m.x - nx * len * k * 2, y: m.y - ny * len * k * 2 };
  return dist(p1, from) >= dist(p2, from) ? p1 : p2;
};

/** Control point that makes the curve a -> b cross height `y` at the given x (the y is linear in u when the control sits at the mid height). */
const crossCtl = (a: Pt, b: Pt, y: number, x: number): Pt => {
  const t = clamp((y - a.y) / (b.y - a.y || 1), 0.15, 0.85);
  const k = 2 * t * (1 - t);
  return { x: (x - (1 - t) * (1 - t) * a.x - t * t * b.x) / k, y: (a.y + b.y) / 2 };
};

interface Flight {
  from: Pt;
  to: Pt;
  ctl: Pt;
  /** Card width (game px, fixed all the way). */
  w: number;
  /** Seconds of the flight proper. */
  secs: number;
  /** Lifts out of the fan with a halo and a flare first (0.2 s). */
  lift?: boolean;
  flip?: boolean;
  /** Radians the card tumbles by the end of the flight. */
  spin?: number;
  /** Progress (0..1) at which the card starts to fade out; without it the card fades after landing. */
  fade?: number;
  delay?: number;
  onLand?: () => void;
}

const TRAIL_SCALE = 1.25;

/** One card flight: lift (halo + flare, optional flip), ease-in-out curve with fading card-trail copies behind, landing flare. */
const flyCard = async (layer: Layer, o: Flight): Promise<void> => {
  if (o.delay) await wait(layer, o.delay);
  const N = 6;
  // ONE additive trail per afterimage (round 1, 2026-12-06: no doubled hot trail, no white-hot head spark)
  const trails = Array.from({ length: N }, () => spr(layer, "q", "card-trail", 0, true));
  const card = drawCardBack(layer, o.w, o.from.x, o.from.y);
  const op = card.addComponent(UIOpacity);
  op.opacity = 0;
  const halo = spr(layer, "q", "card-halo", 0, true);
  const flare = spr(layer, "q", "q-flare", 0, true);
  const land = spr(layer, "q", "q-flare", 0, true);
  const len = sizeOf("q", "card-trail").w * TRAIL_SCALE;
  const head = quadDir(o.from, o.ctl, o.to, 0);
  const start = o.lift ? shift(o.from, Math.cos(head) * 16, Math.sin(head) * 16) : o.from;
  const place = (p: Pt, sx: number, sc: number, rot: number, a: number): void => {
    if (!card.isValid) return;
    card.setPosition(p.x, p.y);
    card.setScale(sx * sc, sc);
    card.angle = (rot * 180) / Math.PI;
    op.opacity = Math.round(255 * clamp(a, 0, 1));
  };
  if (o.lift) {
    await over(layer, 0.2, (t) => {
      const p = mix(o.from, start, ease.out(t));
      const sx = o.flip ? Math.max(0.05, Math.abs(Math.cos(Math.PI * t))) : 1;
      place(p, sx, 1 + 0.1 * Math.sin(Math.PI * t), 0, Math.min(1, t * 10 + 0.1));
      pose(halo, p, 0, 1.35, Math.sin(Math.PI * t) * 0.95);
      pose(flare, p, 0, 0.9 + 0.5 * t, Math.sin(Math.PI * Math.min(1, t * 1.3)) * 0.9);
    });
  }
  const spin = o.spin ?? 0;
  let rot = 0;
  await over(layer, o.secs, (t) => {
    const u = ease.inOut(t);
    const sp = Math.sin(Math.PI * t);
    const p = quad(start, o.ctl, o.to, u);
    const d = quadDir(start, o.ctl, o.to, u);
    rot = spin * u + (spin ? 0 : -0.3 * Math.cos(d));
    const fade = o.fade === undefined ? 1 : 1 - smooth(t, o.fade, 1);
    place(p, 1, 1, rot, Math.max(fade, o.fade === undefined ? 1 : 0));
    trails.forEach((tr, i) => {
      const uu = Math.max(0, u - 0.035 * (i + 1));
      const q = quad(start, o.ctl, o.to, uu);
      const dd = quadDir(start, o.ctl, o.to, uu);
      const at = shift(q, -Math.cos(dd) * len * 0.5, -Math.sin(dd) * len * 0.5);
      const a = Math.min(1, sp * 1.8) * (1 - i * 0.13) * fade * (t > 0.03 ? 1 : 0);
      pose(tr, at, dd, TRAIL_SCALE, a);
    });
    pose(halo, p, rot, 1.35, 0.55 * (1 - smooth(t, 0, 0.3)));
  });
  o.onLand?.();
  await over(layer, o.fade === undefined ? 0.32 : 0.22, (t) => {
    pose(land, o.to, 0, 1.2 + 0.5 * t, (1 - t) * 0.75);
    place(o.to, 1, 1, rot, o.fade === undefined ? 1 - smooth(t, 0.35, 1) : 0);
    trails.forEach((tr) => pose(tr, { x: 0, y: -4000 }, 0, 1, 0));
    pose(halo, o.to, 0, 1.35, 0);
  });
  drop(...trails, halo, flare, land);
  if (card.isValid) card.destroy();
};

// ---- basic: the clamp appears at the target, snaps in, bites ----

const basic = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const sgn = sgnOf(ctx);
  for (const [i, h] of hopsOf(ctx).entries()) {
    const c = centreOf(ctx, h.to);
    if (h.kind !== "damage") {
      void strip(layer, "basic", "hit-burst", c, { scale: GB * HB, secs: 0.35, hot: 0.2 });
      await wait(layer, 0.14);
      ctx.onBeat?.(i);
      continue;
    }
    const me = centreOf(ctx, h.from);
    const dir = dist(me, c) > 1 ? angleOf(me, c) : UP;
    // one clamp frame: its additive aura (clamp-aura, painted in the same Blender framing) rides it exactly
    const frame = 0;
    // starts a little toward the lower-left of the target (toward his side), opened and bigger, then snaps onto the centre
    const start = shift(c, -0.3 * W_GAME, -0.3 * W_GAME * sgn);
    const rot0 = 0.35 * sgn;
    const f = flier(layer, "basic", "clamp", (u) => ({ p: mix(start, c, u), rot: rot0 * (1 - u) }), 3, frame);
    // the clamp is never bare (owner 2026-12-05 "props carry the hero's energy"): teal arcs wrap it, trail it, burst at contact
    const aura = spr(layer, "basic", "clamp-aura", 0, true);
    await over(layer, 0.22, (t) => {
      const u = ease.in(t);
      f.set(u, Math.min(1, t * 6), t ** 1.4, GCLAMP * (1.4 - 0.4 * t));
      pose(aura, mix(start, c, u), rot0 * (1 - u), GCLAMP * (1.4 - 0.4 * t), Math.min(1, t * 6) * 0.85);
    });
    f.set(1, 1, 1, GCLAMP);
    pose(aura, c, 0, GCLAMP * 1.1, 1);
    await wait(layer, 0.07); // hit-stop
    ctx.onBeat?.(i);
    jolt(layer, h.to, 6, dir);
    // LIGHT force: the burst reads ~1.0 W on the card centre like fx-basic.png (round 1 was ~0.8 W and faint)
    void strip(layer, "basic", "hit-burst", c, { scale: 1.5 * vary(i, 2), secs: 0.45, rot: hash(i, 3) * 0.5, hot: 0.25 });
    void bits(layer, "basic", c, 8, { cone: TAU, speed: 120, life: 0.4, gravity: 40, radius: 8, size: GB * 0.6 });
    // at the hit the clamp is redrawn ON TOP of the burst at full opacity, then fades
    f.done();
    const top = spr(layer, "basic", "clamp", frame);
    const aura2 = spr(layer, "basic", "clamp-aura", 0, true);
    await over(layer, 0.4, (t) => {
      const a = t < 0.45 ? 1 : 1 - smooth(t, 0.45, 1);
      pose(top, c, 0, GCLAMP, a);
      pose(aura2, c, 0, GCLAMP * (1.1 + 0.2 * ease.out(t)), a * (1 - 0.3 * t));
    });
    drop(top, aura, aura2);
    await wait(layer, 0.1);
  }
  await wait(layer, 0.3);
};

// ---- P Spare Parts ----

/** Overshoot easing: lands past 1 and settles. */
const back = (t: number): number => 1 + 2.70158 * (t - 1) ** 3 + 1.70158 * (t - 1) ** 2;

const spareParts = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const at = centreOf(ctx, ctx.from);
  const sgn = sgnOf(ctx);
  const hand = ctx.anchors.handAlly;
  // subtle landing streak of the stolen card into his hand (head at the hand), just before the parts snap on
  const streak = spr(layer, "q", "card-trail", 0, true);
  const sdir = angleOf(at, hand);
  const slen = sizeOf("q", "card-trail").w * 0.7;
  const glow = spr(layer, "p", "p-glow", 0, true);
  const plate = spr(layer, "p", "p-plate");
  const gear = spr(layer, "p", "p-gear");
  // the plate sits on the lower-left of his card, the gear on its right (lower = toward his own side)
  const plateTo = shift(at, -0.16 * W_GAME, -0.1 * W_GAME * sgn);
  const gearTo = shift(at, 0.3 * W_GAME, -0.2 * W_GAME * sgn);
  const plateFrom = shift(plateTo, 0.5 * W_GAME, 0.4 * W_GAME * sgn);
  const gearFrom = shift(gearTo, 0.5 * W_GAME, 0.35 * W_GAME * sgn);
  const TOTAL = 1.05;
  let fired = false;
  await over(layer, TOTAL, (t) => {
    const s = t * TOTAL;
    const out = 1 - smooth(s, 0.75, TOTAL);
    pose(streak, shift(hand, -Math.cos(sdir) * slen * 0.5, -Math.sin(sdir) * slen * 0.5), sdir, 0.7, 0.7 * Math.sin(Math.PI * clamp(s / 0.4, 0, 1)));
    pose(glow, at, 0, GP * (1.05 + 0.12 * Math.sin(Math.PI * clamp((s - 0.1) / 0.55, 0, 1))), 0.85 * smooth(s, 0.05, 0.3) * out);
    const kp = clamp((s - 0.1) / 0.22, 0, 1);
    const ep = back(kp);
    pose(plate, mix(plateFrom, plateTo, ep), 0.25 * (1 - ep), GP * (1 + 0.5 * (1 - ep)), smooth(kp, 0, 0.3) * out);
    const kg = clamp((s - 0.18) / 0.3, 0, 1);
    const eg = back(kg);
    pose(gear, mix(gearFrom, gearTo, eg), -TAU * 1.5 * (1 - ease.out(kg)), GP * (1 + 0.5 * (1 - eg)), smooth(kg, 0, 0.25) * out);
    if (!fired && s >= 0.3) {
      fired = true;
      ctx.onBeat?.(0);
      void bits(layer, "p", at, 10, { cone: TAU, speed: 120, life: 0.55, gravity: 80, radius: 24, item: "p-parts", size: GP * 0.9, additive: false });
    }
  });
  drop(streak, glow, plate, gear);
};

const passive = (ctx: VfxCtx): Promise<void> => spareParts(ctx);

// ---- mockup anchors ----

/** Game px per mockup px. */
const MK = W_GAME / 130;
const mockOff = (dx: number, dy: number): Pt => ({ x: dx * MK, y: -dy * MK });

/** Where a hit piece of half-width `half` (px) lands: target + offset, mirrored in X or slid inward so it stays on the board. */
const landOf = (ctx: VfxCtx, c: Pt, off: Pt, half: number, halfH = half): Pt => {
  const xs = [...ctx.rows.foe, ...ctx.rows.ally].map((q) => q.x);
  // the top of the piece stays under the board's top edge (about 1.2 cards above the foe row centre)
  const hiY = Math.max(...ctx.rows.foe.map((q) => q.y)) + 1.2 * W_GAME - halfH;
  const lo = Math.min(...xs) - 0.7 * W_GAME + half;
  const hi = Math.max(...xs) + 0.7 * W_GAME - half;
  let x = c.x + off.x;
  if (x < lo || x > hi) x = c.x - off.x;
  return { x: clamp(x, lo, Math.max(lo, hi)), y: Math.min(c.y + off.y, hiY) };
};

// ---- Q Magnet Grab ----

/** The stolen card: lifts out of the foe hand with halo + flare, flips, flies a curve that bows away from his card to his own hand. */
const stealCard = async (ctx: VfxCtx, me: Pt): Promise<void> => {
  const { layer, anchors } = ctx;
  const a = anchors.handFoe;
  const b = anchors.handAlly;
  // bows out to the right side of the board (mockup: the curve runs past the grave stacks), crossing his row beyond the last lane
  const xT = Math.max(...ctx.rows.ally.map((q) => q.x)) + 1.2 * W_GAME;
  const ctl = crossCtl(a, b, ctx.rows.ally[2]?.y ?? me.y, xT);
  // the Q icon (2026-12-05): the clamp HOOKS the card out of the fanned hand. A small magnet snaps onto the card from the board side
  // (its jaws toward the hand, its pole toward the board), bites with a flare, then lets the card fly.
  const towardBoard = (ctx.rows.ally[2]?.y ?? 0) < a.y ? -1 : 1;
  // the foe hand sits half off the screen edge: the hook bites the visible lower part of the card
  const hookAt = shift(a, 0, towardBoard * 0.7 * W_GAME);
  const hook = spr(layer, "q", "magnet");
  // never a bare prop (owner 2026-12-05): its additive teal-arc aura, painted in the same Blender framing, rides it
  const hookA = spr(layer, "q", "magnet-aura", 0, true);
  const hookP = (p: Pt, r: number, k: number, a: number): void => {
    pose(hook, p, r, k, a);
    pose(hookA, p, r, k * 1.02, a * 0.9);
  };
  const bite = spr(layer, "q", "q-flare", 0, true);
  const hrot = towardBoard < 0 ? 0 : Math.PI;
  await over(layer, 0.2, (t) => {
    const e = ease.in(t);
    hookP(shift(hookAt, 0, towardBoard * 0.25 * W_GAME * (1 - e)), hrot, GQ * 0.55 * (1.3 - 0.3 * e), e);
  });
  await over(layer, 0.16, (t) => {
    hookP(hookAt, hrot, GQ * 0.55, 1);
    pose(bite, shift(hookAt, 0, -towardBoard * 0.15 * W_GAME), 0, 0.8 + 0.4 * t, Math.sin(Math.PI * t) * 0.9);
  });
  drop(bite);
  // the hook pulls back toward the board as the card lifts, and fades
  void over(layer, 0.25, (t) => hookP(shift(hookAt, 0, towardBoard * 0.2 * W_GAME * ease.out(t)), hrot, GQ * 0.55, 1 - t)).then(() => drop(hook, hookA));
  return flyCard(layer, {
    from: shift(a, 0, towardBoard * 0.3 * W_GAME), to: b, ctl, w: 104, secs: 0.62, lift: true, flip: true,
    onLand: () => void bits(layer, "q", b, 6, { cone: TAU, speed: 90, life: 0.4, gravity: 40, radius: 10, item: "q-bits", size: GQ * 0.7 }),
  });
};

/** Magnet HEAD piece (round 2): distance (game px) from the piece centre up to the middle of its jaw hole (sheet px 23 x K). */
const MAGNET_HOLE = 23 * (W_GAME / 256);
/** q-bloom (fresh round-1 paint) relative to the skill factor. */
const QBLOOM = 1.0;
/** e-aura (fresh round-1 paint) relative to the skill factor. */
const EAURA = 1.0;

const magnetGrab = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const me = centreOf(ctx, ctx.from);
  const sgn = sgnOf(ctx);
  // the kit text order (round 1, 2026-12-06): FIRST the card is stolen from the foe hand (its own beat), THEN the magnet bites the
  // chosen enemy and the damage lands (onBeat), one after another, never synced (owner 2026-12-04)
  await stealCard(ctx, me);
  await wait(layer, 0.08);
  const hops = damageHops(ctx);
  const seen: Pt[] = [];
  for (const [n, h] of hops.entries()) {
    const c = centreOf(ctx, h.to);
    if (seen.some((q) => dist(q, c) < 4)) continue;
    seen.push(c);
    const dir = dist(me, c) > 1 ? angleOf(me, c) : UP;
    const off = mockOff(3.5, 1);
    // the painted magnet has its jaws on top and the collar below: the jaw hole (not the piece centre) sits on the card, so the piece
    // centre is MAGNET_HOLE px below it (above it, turned over, when the caster stands in the top row)
    const hole = landOf(ctx, c, { x: off.x, y: off.y * sgn }, 0.64 * W_GAME);
    const land = shift(hole, 0, -MAGNET_HOLE * GQ * sgn);
    const rot = sgn > 0 ? 0 : Math.PI;
    const bloom = spr(layer, "q", "q-bloom", 0, true);
    const magnet = spr(layer, "q", "magnet");
    // never a bare prop (owner 2026-12-05): its additive teal-arc aura, painted in the same Blender framing, rides it
    const magnetA = spr(layer, "q", "magnet-aura", 0, true);
    const magnetP = (p: Pt, r: number, k: number, a: number): void => {
      pose(magnet, p, r, k, a);
      pose(magnetA, p, r, k * 1.02, a * 0.9);
    };
    // the magnet APPEARS on the target: bigger and transparent, settling in
    await over(layer, 0.25, (t) => {
      const e = ease.in(t);
      magnetP(shift(hole, 0, -MAGNET_HOLE * (1.35 - 0.35 * e) * GQ * sgn), rot, GQ * (1.35 - 0.35 * e), e);
      pose(bloom, hole, 0, GQ * QBLOOM, 0.6 * e);
    });
    magnetP(land, rot, GQ, 1);
    await wait(layer, 0.06); // hit-stop: the jaws bite
    ctx.onBeat?.(hopsOf(ctx).indexOf(h));
    jolt(layer, h.to, 7, dir);
    void strip(layer, "q", "grab-burst", c, { scale: GQ * vary(n, 3), secs: 0.5, hot: 0.2 });
    void bits(layer, "q", c, 10, { cone: TAU, speed: 150, life: 0.5, gravity: 60, radius: 14, item: "q-bits", size: GQ * 0.8 });
    // at the bite the magnet is redrawn ON TOP of the burst, then fades
    const top = spr(layer, "q", "magnet");
    const topA = spr(layer, "q", "magnet-aura", 0, true);
    await over(layer, 0.45, (t) => {
      const a = 1 - smooth(t, 0.35, 1);
      pose(top, land, rot, GQ, a);
      pose(topA, land, rot, GQ * 1.02, a * 0.8);
      pose(bloom, hole, 0, GQ * QBLOOM * (1 + 0.1 * t), 0.9 * (1 - smooth(t, 0.1, 0.9)));
    });
    drop(bloom, magnet, top, magnetA, topA);
  }
  await wait(layer, 0.1);
};

// ---- E Overload Clamp ----


/**
 * The REAL face of the card Clasp's E countered (coordinator 2026-12-05: a countered card goes to a public grave, so its face is
 * information). The caller names it as the VFX key of the negated link ("mirri_q") in `meta.negated` (shared change asked of
 * main); this rebuilds the same face the hand UI draws (match.ts faceOf, the skill branch). Null when unknown: then a card back.
 */
const countered = (ctx: VfxCtx): CardFace | null => {
  const key = (ctx.meta as { negated?: string } | undefined)?.negated;
  const m = key ? /^(.+)_([pqer])$/.exec(key) : null;
  if (!m) return null;
  const hero = heroesPlugin.heroes?.find((h) => h.id === m[1]);
  const skill = (hero?.skills as Record<string, { name?: string; speed?: string; cost?: unknown }> | undefined)?.[m[2].toUpperCase()];
  if (!hero || !skill) return null;
  const quick = skill.speed === "quick";
  return {
    theme: quick ? "skill-quick" : "skill",
    art: `art/heroes/${hero.id}/${m[2]}`,
    name: skill.name ?? key ?? "",
    type: `${quick ? "Chiêu Quick" : "Chiêu"} · ${hero.name}`,
    mana: typeof skill.cost === "number" ? skill.cost : "?",
    key: m[2].toUpperCase(),
    quick,
    hero: `art/heroes/${hero.id}/portrait`,
  };
};

const overload = async (ctx: VfxCtx): Promise<void> => {
  const { layer, anchors } = ctx;
  const C = boardC(ctx);
  // E icon (2026-12-05): a thick gold-rimmed LOCK RING (Blender art/props/clasp_lockring) holds the answered card in its hole,
  // a lightning X burns over the card. Card height = 0.8 x the hole = 0.464 x the ring's outer width (README of the prop).
  // Kit text order (round 1, 2026-12-06): NEGATE (ring shuts, X burns on the card), then STEAL (the card flies from the foe grave to
  // his hand), then STUN (Clasp's overload zap on the enemy caster = the hero proc; the shared stun apply and its icon follow in
  // match-fx after this effect). onBeat only at the very end: VFX first, state after.
  const ringW = sizeOf("e", "lock-ring").w * GE;
  const CARD_W = Math.round(ringW * 0.464 * 0.72);
  const aura = spr(layer, "e", "e-aura", 0, true);
  // the answered enemy card shows at the board centre with its REAL face (countered); a card back only if the caller gave no key
  const face = countered(ctx);
  const card = face ? drawCard(layer, face, CARD_W, C.x, C.y) : drawCardBack(layer, CARD_W, C.x, C.y);
  const cop = card.addComponent(UIOpacity);
  cop.opacity = 0;
  const setCard = (at: Pt, sc: number, a: number): void => {
    if (!card.isValid) return;
    card.setPosition(at.x, at.y);
    card.setScale(sc, sc);
    cop.opacity = Math.round(255 * clamp(a, 0, 1));
  };
  await over(layer, 0.2, (t) => setCard(C, 0.85 + 0.15 * ease.out(t), Math.min(1, t * 5)));
  const ring = spr(layer, "e", "lock-ring");
  // never a bare prop (owner 2026-12-05): its additive teal-arc aura, painted in the same Blender framing, rides it
  const ringA = spr(layer, "e", "lockring-aura", 0, true);
  const ringP = (p: Pt, r: number, k: number, a: number): void => {
    pose(ring, p, r, k, a);
    pose(ringA, p, r, k * 1.02, a * 0.9);
  };
  const xmark = spr(layer, "e", "e-xmark", 0, true);
  // the lock ring APPEARS round the card: bigger and transparent, slamming shut
  await over(layer, 0.24, (t) => {
    const e = ease.in(t);
    ringP(C, 0, GE * (1.5 - 0.5 * e), e);
    pose(aura, C, 0, GE * EAURA * (1.2 - 0.2 * e), 0.5 * e);
  });
  ringP(C, 0, GE, 1);
  await wait(layer, 0.08); // hit-stop: the lock clicks shut
  void strip(layer, "e", "zap", shift(C, 0, 0.5 * ringW * 0.9), { scale: GE * 0.8, secs: 0.5, hot: 0.15 });
  void bits(layer, "e", C, 10, { cone: TAU, speed: 160, life: 0.5, gravity: 60, radius: 0.3 * ringW, item: "e-bits", size: GE * 0.8 });
  await over(layer, 0.8, (t) => {
    const aa = (1 - smooth(t, 0.55, 1));
    pose(aura, C, 0, GE * EAURA * (1 + 0.12 * ease.out(t)), aa * 0.8);
    // the lightning X burns onto the card (one clean beat), the card shakes (overload), then card and ring fade out together
    const xa = smooth(t, 0, 0.12) * (1 - smooth(t, 0.5, 0.85));
    pose(xmark, C, 0, GE * (0.7 + 0.3 * ease.out(clamp(t / 0.15, 0, 1))), xa);
    const shake = t < 0.45 ? 4 * (1 - t / 0.45) : 0;
    const out = 1 - smooth(t, 0.55, 1);
    // the card's Graphics plate ignores UIOpacity, so the card is crushed INTO the lock (scale to 0) as it fades, never left dark
    setCard(shift(C, Math.sin(t * 160) * shake, Math.cos(t * 130) * shake * 0.6), Math.max(0.001, 1 - smooth(t, 0.5, 0.92)), out);
    ringP(C, 0, GE * (1 - 0.06 * smooth(t, 0.55, 1)), out);
  });
  drop(aura, ring, xmark, ringA);
  if (card.isValid) card.destroy();
  // STEAL: the countered card flies from the foe grave to his hand
  const b = anchors.handAlly;
  const a = anchors.graveFoe;
  await flyCard(layer, {
    from: a, to: b, ctl: bowAway(a, b, 0.22, C), w: 92, secs: 0.7, lift: true,
    onLand: () => void bits(layer, "q", b, 6, { cone: TAU, speed: 90, life: 0.4, gravity: 40, radius: 10, item: "q-bits", size: 0.7 }),
  });
  // STUN, hero proc: the overload discharges on the enemy who cast the countered card (meta.attacker), a zap and a jolt
  const foe = ctx.meta?.attacker;
  if (foe) {
    const fc = centreOf(ctx, foe);
    jolt(layer, foe, 6, UP);
    void bits(layer, "e", fc, 8, { cone: TAU, speed: 140, life: 0.4, gravity: 40, radius: 16, item: "e-bits", size: GE * 0.6 });
    await strip(layer, "e", "zap", fc, { scale: GE * 0.6, secs: 0.4, hot: 0.15 });
  }
  const hops = hopsOf(ctx);
  (hops.length ? hops : [null]).forEach((_, i) => ctx.onBeat?.(i));
  await wait(layer, 0.05);
};

// ---- R Static Burst ----

/** One factor for the three bolt pieces: raw distance/length ratios 1.09, 1.13, 1.23 become 0.99, 1.03, 1.12. */
const GBOLT = 1.1;
/** R lightning thickness and impact bursts at 85 % of v4 (owner 2026-12-05) */
const RB = 0.85;
/** r-rings (fresh round-1 paint, flat ellipses) relative to the board width. */
const RRINGS = 0.72;

const burst = async (ctx: VfxCtx): Promise<void> => {
  const { layer, anchors } = ctx;
  const me = centreOf(ctx, ctx.from);
  const C = boardC(ctx);
  const sgn = sgnOf(ctx);
  const slots: { i: number; c: Pt; to: Pt }[] = [];
  damageHops(ctx).forEach((h) => {
    const c = centreOf(ctx, h.to);
    if (!slots.some((s) => dist(s.c, c) < 4)) slots.push({ i: hopsOf(ctx).indexOf(h), c, to: h.to });
  });
  // the rings never leave the board frame: width capped to the card rows plus the frame margin
  const bx = [...ctx.rows.foe, ...ctx.rows.ally].map((q) => q.x);
  const boardW = Math.max(...bx) - Math.min(...bx) + 1.7 * W_GAME;
  // tighter than the board (v3 rings read wider and looser than fxf-r.png)
  // rings at 85 % of the v4 size (owner 2026-12-05: R ring and lightning ~85 %)
  // the fresh round-1 rings are painted flat (ellipses lying on the river), so they scale uniformly
  const kr = RRINGS * Math.min(1, boardW / sizeOf("r", "r-rings").w);
  const rings = spr(layer, "r", "r-rings", 0, true);
  const emblem = spr(layer, "r", "r-emblem");
  // never a bare prop (owner 2026-12-05): the emblem wears its teal-arc aura (same Blender framing)
  const emblemA = spr(layer, "r", "emblem-aura", 0, true);
  const trig = spr(layer, "q", "q-flare", 0, true);
  // phase 1 (gather): the trigger flare on his card, the emblem rises at the board centre, the rings widen
  const draw = (s: number, fadeAt: number): void => {
    const grow = ease.out(clamp((s - 0.08) / 0.5, 0, 1));
    const out = 1 - smooth(s, fadeAt, fadeAt + 0.5);
    const rk = (0.4 + 0.6 * grow) * kr;
    const ra = Math.min(1, s * 6) * out;
    // flatter than wide: the mockup rings lie on the river between the two rows
    pose(rings, C, 0, rk, ra * 0.95);
    const ek = ease.out(clamp((s - 0.05) / 0.35, 0, 1));
    const ep = shift(C, 0, 15 * sgn * ek);
    const ea = Math.min(1, s * 8) * (1 - smooth(s, fadeAt - 0.1, fadeAt + 0.4));
    pose(emblem, ep, 0, GR * (0.6 + 0.4 * ek), ea);
    pose(emblemA, ep, 0, GR * (0.6 + 0.4 * ek) * 1.02, ea * 0.9);
    pose(trig, me, 0, 1.1, 0.9 * Math.sin(Math.PI * clamp(s / 0.4, 0, 1)));
  };
  const HIT = 0.5;
  await over(layer, HIT, (t) => draw(t * HIT, 1.3));
  await wait(layer, 0.12); // hit-stop
  // HIT: a bolt from the board centre to every foe, a burst on each (staggered 0.02 s), the emblem and rings hold, then fade
  const hits = slots.map(({ i, c, to }, n) =>
    wait(layer, 0.02 * n).then(async () => {
      // VFX first, state after: the number lands when the bolt reaches the card (0.06 s), not as it leaves the centre
      void wait(layer, 0.06).then(() => {
        ctx.onBeat?.(i);
        jolt(layer, to, 8, angleOf(C, c));
      });
      const lane = foeLane(ctx, c);
      const kind = Math.min(2, Math.abs(lane - 2)) + 1;
      const name = `r-bolt${kind}`;
      // ONE painted bolt per foe (round 1, 2026-12-06: no stacked additive copies pushing toward white), its own light on each card
      const bolt = spr(layer, "r", name, 0, true);
      const ratio = dist(C, c) / (sizeOf("r", name).w * GBOLT);
      const k = GBOLT * clamp(ratio, 0.9, 1.1);
      const ang = angleOf(C, c);
      void strip(layer, "r", "r-burst", c, { scale: GR * 0.85 * RB * vary(i, 9), secs: 0.55, hot: 0.15 });
      void bits(layer, "r", shift(c, 0, 10), 8, { cone: TAU, speed: 170, life: 0.55, gravity: 60, radius: 20, item: "r-bits", size: GR * 0.7 });
      await over(layer, 0.45, (t) => {
        const fl = 0.9 + 0.1 * Math.sin(t * 90 + n * 2);
        const a = Math.min(1, t * 10) * (1 - smooth(t, 0.55, 1)) * fl;
        // length still spans centre -> foe; thickness at 85 % (owner 2026-12-05)
        poseRoot(bolt, C, ang, k, a, k * RB * 1.8);
      });
      drop(bolt);
      return ratio;
    }),
  );
  const main = over(layer, 0.9, (t) => draw(HIT + t * 0.9, 0.9 + HIT - 0.5)).then(() => drop(rings, emblem, emblemA, trig));
  // events play one after another (owner 2026-12-04): the strike on the board first, THEN the foe hand crackles with static,
  // THEN two cards are knocked out of the fan and tumble into the foe grave
  await Promise.all([main, ...hits]);
  const hand = anchors.handFoe;
  const grave = anchors.graveFoe;
  const staticBand = spr(layer, "r", "r-static", 0, true);
  await over(layer, 0.45, (t) => {
    const fl = 0.9 + 0.1 * Math.sin(t * 110);
    const a = Math.sin(Math.PI * clamp(t * 1.1, 0, 1)) * fl;
    pose(staticBand, hand, 0, 1.0, a);
  });
  drop(staticBand);
  await Promise.all(
    [0, 1].map((n) => {
      const from = shift(hand, n ? 22 : -22, 0);
      return flyCard(layer, {
        from, to: grave, ctl: bowAway(from, grave, 0.25 + 0.08 * n, C), w: 92, secs: 0.6, spin: (n ? -1 : 1) * TAU * (1.1 + 0.3 * n), fade: 0.7,
        delay: 0.12 * n,
      });
    }),
  );
  await wait(layer, 0.1);
};

defineVariant("clasp-vc", "clasp", "Phụ Tùng · Nam Châm · Kẹp Quá Tải · Xả Tĩnh Điện (sheet theo chiêu: piece, strip, particle; clasp-r3)", () => {
  preload(SKILLS.map((k) => kit.sheetPath(k)));
  kit.loadSheets();
  registerSkillVfx(basicKey("clasp"), basic, "Đánh thường");
  registerSkillVfx(skillKey("clasp", "p"), passive, "Phụ Tùng (P)");
  registerSkillVfx("clasp_spare", passive, "Phụ Tùng (xem trước)");
  registerSkillVfx(skillKey("clasp", "q"), magnetGrab, "Magnet Grab (Q)");
  registerSkillVfx("clasp_steal", magnetGrab, "Cướp lá");
  registerSkillVfx(skillKey("clasp", "e"), overload, "Overload Clamp (E)");
  registerSkillVfx(skillKey("clasp", "r"), burst, "Static Burst (R)");
});
