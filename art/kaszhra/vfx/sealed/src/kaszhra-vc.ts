// Variant "kaszhra-vc" (owner 2026-12-04, per-skill spritesheet kit, same method as clasp-vc): every image is painted
// (resources/vfx/kaszhra/<skill>-<n>-spritesheet.png + .json, 1 cell = 1 card width W, true board size) and code only MOVES, SCALES,
// ROTATES, FADES and REPEATS it (afterimages along a swing, additive copies for light). No light is drawn by code. One global factor per
// skill (GB, GP, GQ, GE, GR), never one piece alone. Mockups: art/kaszhra/vfx/mockup/fx-*.png.
// Kaszhra is a MELEE assassin: her card STAYS STILL and nothing travels from it. Every strike is painted and played AT the target card
// centre (basic, P, Q hit the enemy opposite, E any enemy: the pounce is the strike appearing there; R is on her own card).
//   basic  smear-s grows from the upper right to the lower left while the claw TIP tip-s leads it (2 afterimages), flash, leaves, jolt.
//   P      haze blooms on the prey; tendrils from left / right (tendril) and top / bottom (tendril-up) close on its centre; flash; leaves.
//   Q      the claw TIP (tip) sweeps across the prey card leading the big smear (afterimages), flash, leaves, jolt. Clearly bigger than basic.
//   E      two slash crescents cross in an X over the target (each grows from its tail), haze behind, big flash, leaves, jolt, long hit-stop.
//   R      light swirls + small translucent veil leaves spiral inward and fold round her card, flash, leaves; the stealth look comes after (status UI).
// Three beats: gather -> HIT (flash strip, jolt, leaves, hit-stop) -> soft fade. Nothing stays on the board. Keys: basic, P, Q, E, R.
import { UIOpacity } from "cc";
import { clamp, ease, lerp, over, polar, shift, TAU, wait } from "../helpers";
import { basicKey, registerSkillVfx, setDodgeHook, skillKey } from "../registry";
import { boardCardAt } from "../swap";
import type { Pt, VfxCtx } from "../types";
import { drop, pose, preload, type Layer, type Piece } from "./malus-common";
import { centreOf, createKit, hopsOf, jolt, smooth, W } from "./sheet-kit";
import { defineVariant } from "./index";
import "../scenarios/kaszhra";

const SKILLS = ["basic", "p", "q", "e", "r"];
const kit = createKit("vfx/kaszhra", SKILLS);
const { spr, sizeOf, strip, bits, ITEMS } = kit;

/** True when the sheets hold `<skill>/<name>` (the additive aura pieces are optional: no aura, no draw). */
const has = (skill: string, name: string): boolean => (ITEMS.get(`${skill}/${name}`)?.length ?? 0) > 0;

/** One global factor per skill (tuned against art/kaszhra/vfx/mockup). */
const GB = 0.85;
const GP = 0.75;
const GQ = 0.88;
const GE = 1.25;
const GR = 0.85;

// ---- board helpers ----

/** Which edge lane the card centre `c` stands in: -1 leftmost, 1 rightmost, 0 any other. */
const laneEdge = (ctx: VfxCtx, c: Pt): number => {
  const xs = [...ctx.rows.foe, ...ctx.rows.ally].map((p) => p.x);
  const lo = Math.min(...xs);
  const hi = Math.max(...xs);
  return c.x <= lo + W * 0.4 ? -1 : c.x >= hi - W * 0.4 ? 1 : 0;
};

/** The board rect the effects must stay in: the outer card centres plus half a card and the frame margin (0.3 W), vertically a bit more. */
const boardRect = (ctx: VfxCtx): { x0: number; x1: number; y0: number; y1: number } => {
  const all = [...ctx.rows.foe, ...ctx.rows.ally];
  const xs = all.map((p) => p.x);
  const ys = all.map((p) => p.y);
  return { x0: Math.min(...xs) - 0.8 * W, x1: Math.max(...xs) + 0.8 * W, y0: Math.min(...ys) - 1.3 * W, y1: Math.max(...ys) + 1.3 * W };
};

/** Slides the point `c` so a box with half-extents `hx`, `hy` around it stays inside the board rect (centred when the box is bigger than the board). */
const fitC = (ctx: VfxCtx, c: Pt, hx: number, hy: number): Pt => {
  const r = boardRect(ctx);
  const f = (v: number, lo: number, hi: number, h: number): number => (hi - lo < 2 * h ? (lo + hi) / 2 : clamp(v, lo + h, hi - h));
  return { x: f(c.x, r.x0, r.x1, hx), y: f(c.y, r.y0, r.y1, hy) };
};

/** Half-extents of a w x h box scaled by (sx, sy) and turned by `rot`. */
const halfBox = (w: number, h: number, rot: number, sx: number, sy: number): { hx: number; hy: number } => {
  const c = Math.abs(Math.cos(rot));
  const s = Math.abs(Math.sin(rot));
  return { hx: (c * w * Math.abs(sx) + s * h * Math.abs(sy)) / 2, hy: (s * w * Math.abs(sx) + c * h * Math.abs(sy)) / 2 };
};

/** pose() with the piece nudged inside the board rect. */
const putIn = (ctx: VfxCtx, p: Piece, at: Pt, rot: number, sx: number, a: number, sy = sx): void => {
  const { hx, hy } = halfBox(p.w, p.h, rot, sx, sy);
  pose(p, fitC(ctx, at, hx, hy), rot, sx, a, sy);
};

/** The unit the skill really hits: read from the event at play time (ctx.to / hops), so it follows swaps. The opposite slot is only for an event with no target at all. */
const preyOf = (ctx: VfxCtx): Pt => {
  const hit = ctx.hops?.find((h) => h.kind === "damage")?.to ?? ctx.to[0];
  if (hit) return hit;
  const lane = ctx.rows.ally.findIndex((p) => Math.abs(p.x - ctx.from.x) < 4);
  return ctx.rows.foe[Math.max(0, lane)] ?? shift(ctx.from, 0, 260);
};

/** A mid contact flash: stages 2-3 of the flash strip (the hot core), crossfaded, brief, additive. */
const flashMid = (layer: Layer, skill: string, at: Pt, scale: number, secs = 0.35): Promise<void> => {
  const st = [2, 3].map((i) => spr(layer, skill, "flash", i, true));
  return over(layer, secs, (t) => {
    const s = scale * (0.85 + 0.3 * ease.out(t));
    pose(st[0], at, 0, s, (1 - smooth(t, 0.35, 0.8)) * Math.min(1, t * 12));
    pose(st[1], at, 0.2, s * 0.95, smooth(t, 0.15, 0.45) * (1 - smooth(t, 0.6, 1)));
  }).then(() => drop(...st));
};

/** A small contact flash: only the first two (small) stages of the flash strip, crossfaded, additive. */
const flashLite = (layer: Layer, skill: string, at: Pt, scale: number, secs = 0.3): Promise<void> => {
  const st = [1, 2].map((i) => spr(layer, skill, "flash", i, true));
  return over(layer, secs, (t) => {
    const s = scale * (0.8 + 0.4 * ease.out(t));
    pose(st[0], at, 0, s, (1 - smooth(t, 0.2, 0.6)) * Math.min(1, t * 10));
    pose(st[1], at, 0.3, s * 0.9, smooth(t, 0.1, 0.4) * (1 - smooth(t, 0.55, 1)));
  }).then(() => drop(...st));
};

// ---- a swing: the claw TIP + smear along one line through the target centre ----

/** Hook point of each tip piece in its own box (x right, y up, fractions of w / h from the centre), measured on art/kaszhra/vfx/kit/v2/assets/cut-tip*.png. */
const TIP_POINT: Record<string, [number, number]> = { tip: [0.437, 0.384], "tip-s": [0.435, 0.428] };
/** How far (radians) each tip piece is turned back so its hook point LEADS along the travel line (the painted hook points ~40 deg up). */
const TIP_ANG: Record<string, number> = { tip: 0.3, "tip-s": 0.62 };

interface SwingOpts {
  skill: "basic" | "q";
  blade: string;
  smear: string;
  G: number;
  /** Travel angle (radians, y up) of the blade. */
  ang: number;
  /** Distance travelled before / after the contact point (px). */
  d0: number;
  d1: number;
  /** Rotation (radians) the blade turns by along the whole arc. */
  tilt: number;
  ghosts: number;
  swing: number;
  stop: number;
  fade: number;
  flash: number;
  leaves: number;
  amp: number;
  /** Small contact flash (stages 1-2 only) instead of the full strip. */
  lite?: boolean;
  /** Extra length of the smear (x scale). */
  long?: number;
  /** Thin line: one smear copy only, the claw aura edge is the line. */
  thin?: boolean;
  /** Fade the smear / afterimages in over the first part of the path (thickest at contact). */
  thinStart?: boolean;
  /** A lime contact bloom (flash stages 2-3, painted lime, never a white copy) on top of the small flash. */
  core?: boolean;
  /** Full smear length in card widths W (fits the smear onto the target card; overrides `long`). */
  smearW?: number;
  /** Contact point moved this far (px) along the travel from the card centre, so the smear arc at the peak sits centred ON the card. */
  lead?: number;
  /** A painted hit burst strip (e.g. Q `burst`, kit v2 burst page) played at the card centre at contact, and its scale. */
  burst?: string;
  burstScale?: number;
}

/** The claw accelerates into the contact point `c` (ease-in, afterimages spread wider as it speeds up), hits, holds, then runs on and fades. */
const swing = async (ctx: VfxCtx, hop: number, c: Pt, to: Pt, o: SwingOpts): Promise<void> => {
  const { layer } = ctx;
  const u = { x: Math.cos(o.ang), y: Math.sin(o.ang) };
  const left = u.x < 0;
  const sg = left ? -1 : 1;
  const rot0 = left ? o.ang - Math.PI : o.ang;
  const lead = o.lead ?? 0;
  const at = (l: number): Pt => ({ x: c.x + u.x * (l + lead), y: c.y + u.y * (l + lead) });
  const rotAt = (l: number): number => rot0 - sg * o.tilt * ((l + o.d0) / (o.d0 + o.d1) - 0.5);
  const tipAng = sg * (TIP_ANG[o.blade] ?? 0);
  const bRot = (l: number): number => rotAt(l) - tipAng;
  const gs = Array.from({ length: o.ghosts }, () => spr(layer, o.skill, o.blade));
  const smear = spr(layer, o.skill, o.smear, 0, true);
  const smear2 = spr(layer, o.skill, o.smear, 0, true);
  const smear3 = spr(layer, o.skill, o.smear, 0, true);
  const main = spr(layer, o.skill, o.blade);
  const hot = spr(layer, o.skill, o.blade, 0, true);
  // the Blender claw never shows bare: an additive painted aura rides every copy (same pose and G)
  const auraName = `${o.blade}-aura`;
  const useAura = has(o.skill, auraName);
  const aura = useAura ? spr(layer, o.skill, auraName, 0, true) : null;
  const gAura = useAura ? gs.map(() => spr(layer, o.skill, auraName, 0, true)) : [];
  const bw = sizeOf(o.skill, o.blade).w;
  const bh = sizeOf(o.skill, o.blade).h;
  const sw = sizeOf(o.skill, o.smear).w;
  // smear length factor: `smearW` fits it to that many card widths (thickness eased down with it), else `long`
  const L = o.smearW ? (o.smearW * W) / (sw * o.G) : o.long ?? 1;
  const LY = o.smearW ? Math.min(1, L * 1.4) : 1;
  // the tip piece (kit v2, tip only) is placed by its hook POINT, not its box centre: the point rides the line and lands on the card centre
  const [px, py] = TIP_POINT[o.blade] ?? [0, 0];
  const byPoint = (pt: Pt, rot: number, k: number): Pt => {
    const lx = sg * px * bw * o.G * k;
    const ly = py * bh * o.G * k;
    return { x: pt.x - (lx * Math.cos(rot) - ly * Math.sin(rot)), y: pt.y - (lx * Math.sin(rot) + ly * Math.cos(rot)) };
  };

  const place = (l: number, a: number, speed: number, fade = 1, flare = 0): void => {
    const frac = (l + o.d0) / (o.d0 + o.d1);
    // thin start (Q): the smear and afterimages come in late and weak over the first ~40% of the path, thickest at contact
    const thinIn = o.thinStart ? 0.15 + 0.85 * smooth(frac, 0.15, 0.55) : 1;
    gs.forEach((g, k) => {
      const ll = Math.max(-o.d0, l - (0.04 + 0.2 * speed) * W * (k + 1));
      putIn(ctx, g, byPoint(at(ll), bRot(ll), 1 - 0.03 * (k + 1)), bRot(ll), o.G * (1 - 0.03 * (k + 1)) * sg, a * (0.1 + 0.34 * speed) * 0.7 ** k * smooth(ll, -o.d0, -o.d0 + 0.2 * W) * fade * thinIn, o.G * (1 - 0.03 * (k + 1)));
    });
    gAura.forEach((g, k) => {
      const ll = Math.max(-o.d0, l - (0.04 + 0.2 * speed) * W * (k + 1));
      putIn(ctx, g, byPoint(at(ll), bRot(ll), 1 - 0.03 * (k + 1)), bRot(ll), o.G * (1 - 0.03 * (k + 1)) * sg, a * (0.1 + 0.34 * speed) * 0.7 ** k * smooth(ll, -o.d0, -o.d0 + 0.2 * W) * fade * 0.7 * thinIn, o.G * (1 - 0.03 * (k + 1)));
    });
    // the smear is revealed behind the claw: its head stays on the blade, its tail grows back along the line
    const r = clamp(frac * 1.3, 0.1, 1) * L;
    const head = at(l);
    // the smear trails behind the point: its bright front end sits just ahead of the point, its tail grows back along the line
    const ctr = { x: head.x + u.x * (0.05 * bw * o.G - (sw * o.G * r) / 2), y: head.y + u.y * (0.05 * bw * o.G - (sw * o.G * r) / 2) };
    putIn(ctx, smear, ctr, rotAt(l), sg * o.G * r, a * (o.thin ? 0.7 : 0.95) * fade * thinIn, o.G * LY * (o.thin ? 0.8 : 1));
    if (!o.thin) putIn(ctx, smear2, ctr, rotAt(l), sg * o.G * r * 0.96, a * 0.7 * fade * thinIn, o.G * LY * 0.9);
    // the inner smear copy stays lime (no white-hot flare: look.md 2026-12-05 "brighter never means whiter")
    if (o.lite && !o.thin) putIn(ctx, smear3, ctr, rotAt(l), sg * o.G * r * 0.9, a * 0.8 * fade * thinIn, o.G * LY * 0.7);
    putIn(ctx, main, byPoint(head, bRot(l), 1), bRot(l), sg * o.G, a * fade, o.G);
    // additive copy of the solid tip kept <= 0.15 (no white-hot twin), lime-core rule v2 2026-12-06
    putIn(ctx, hot, byPoint(head, bRot(l), 1.02), bRot(l), sg * o.G * 1.02, a * fade * Math.min(0.15, 0.04 + 0.08 * speed + 0.05 * flare), o.G * 1.02);
    if (aura) putIn(ctx, aura, byPoint(head, bRot(l), 1 + 0.06 * flare), bRot(l), sg * o.G * (1 + 0.06 * flare), (0.7 + 0.2 * flare) * a * fade, o.G * (1 + 0.06 * flare));
  };

  await over(layer, o.swing, (t) => place(-o.d0 * (1 - ease.in(t)), Math.min(1, t * 7), t ** 1.4));
  place(0, 1, 1);
  // HIT: the biggest frame on the card
  ctx.onBeat?.(hop);
  jolt(layer, to, o.amp, o.ang);
  if (o.lite) void flashLite(layer, o.skill, c, o.flash, 0.3);
  if (o.core) void flashMid(layer, o.skill, c, o.flash * 0.45, 0.22);
  // the painted lime burst with leaf sparks (mockup fx-q: the star bursts ON the card at contact), hot copy <= 0.15
  if (o.burst) void strip(layer, o.skill, o.burst, at(0), { scale: o.burstScale ?? 1, secs: 0.45, hot: 0.1 });
  else {
    void strip(layer, o.skill, "flash", c, { scale: o.flash, secs: 0.4, hot: 0.15 });
  }
  void bits(layer, o.skill, c, o.leaves, { item: "leaves", additive: false, cone: TAU, speed: 120, life: 0.45, gravity: 40, radius: 8, size: o.G * 0.55 });
  // the aura flares for ~0.1 s on contact while the hit-stop holds
  await over(layer, o.stop + 0.03, (t) => place(0, 1, 1, 1, 1 - smooth(t, 0.4, 1)));
  await over(layer, o.fade, (t) => place(o.d1 * ease.out(t), 1, 0.5 * (1 - t), 1 - smooth(t, 0.25, 1)));
  drop(...gs, ...gAura, smear, smear2, smear3, main, hot);
  if (aura) drop(aura);
};

// ---- basic ----

const basic = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  for (const [i, h] of hopsOf(ctx).entries()) {
    const c = centreOf(ctx, h.to);
    if (h.kind !== "damage") {
      void flashLite(layer, "basic", c, GB * 0.5);
      await wait(layer, 0.12);
      ctx.onBeat?.(i);
      continue;
    }
    // upper right -> lower left (35 degrees below horizontal, the mockup's "/" slash); the run-up is shortened in the rightmost lane so it stays on the board
    const edge = laneEdge(ctx, c);
    await swing(ctx, i, c, h.to, {
      // LIGHT force (look.md impact framework): 0.9 W hit, 3-frame stop, 2 px jolt, ~4 leaves; only the blade tip (tip-s, kit v2) enters
      skill: "basic", blade: "tip-s", smear: "smear-s", G: GB, ang: Math.PI + 0.61, d0: (edge > 0 ? 0.6 : 0.85) * W, d1: 0.45 * W,
      tilt: 0.25, ghosts: 2, swing: 0.2, stop: 0.05, fade: 0.18, flash: GB * 0.45, leaves: 4, amp: 2, lite: true, long: 1.25, thin: true,
    });
    await wait(layer, 0.06);
  }
  await wait(layer, 0.15);
};

// ---- Q Leaf Reap ----

const leafReap = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  for (const [i, h] of hopsOf(ctx).entries()) {
    const c = centreOf(ctx, h.to);
    if (h.kind !== "damage") {
      void strip(layer, "q", "flash", c, { scale: GQ * 0.8, secs: 0.3 });
      await wait(layer, 0.12);
      ctx.onBeat?.(i);
      continue;
    }
    // v3 (lead C): the whole swing stays ON the prey card: a short run-up inside the card, the smear arc fitted to 0.95 W and centred on
    // the card at the peak (contact 0.3 card past the centre, where the painted lime burst blooms, as in fx-q). Sweeps toward the board interior.
    const edge = laneEdge(ctx, c);
    await swing(ctx, i, c, h.to, {
      // MEDIUM force (88 / 150 dmg): 1.0 W hit, 4-frame stop, 4 px jolt, ~8 leaves; only the blade tip (tip, kit v2) enters
      skill: "q", blade: "tip", smear: "smear", G: GQ, ang: edge < 0 ? Math.PI : 0, d0: 0.55 * W, d1: 0.12 * W, lead: 0.3 * W,
      tilt: 0.35, ghosts: 3, swing: 0.26, stop: 0.067, fade: 0.26, flash: GQ * 0.5, leaves: 8, amp: 4, lite: true, smearW: 0.95,
      burst: "burst", burstScale: 1.6,
    });
    await wait(layer, 0.08);
  }
  await wait(layer, 0.1);
};

// ---- E Pounce: two crescents cross in an X over the foe ----

const pounce = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  for (const [i, h] of hopsOf(ctx).entries()) {
    const c0 = centreOf(ctx, h.to);
    if (h.kind !== "damage") {
      void flashLite(layer, "e", c0, GE * 0.4);
      await wait(layer, 0.12);
      ctx.onBeat?.(i);
      continue;
    }
    const sz = sizeOf("e", "slash");
    // the slash is a slim sickle with a HORIZONTAL chord, concave side up: its chord is fitted to 2.4 W (times GE), then it is turned +45 deg
    // ("/") and its mirrored copy -45 deg ("\"), so the two cross at the card centre as a big X
    const fit = (2.4 * W) / sz.w;
    const SC = fit * GE;
    const turn = (38 * Math.PI) / 180;
    // the sickle's teeth side is its concave top; its crossing point sits below its box centre, so the pair is lifted by 0.17 W (blockout_e.py)
    const lift = 0.17 * W;
    // the crossing stays on the REAL target centre in every lane (look.md 2026-12-05: past the board edge is fine, hits stay centred)
    const cp = shift(c0, 0, lift);
    const c = shift(cp, 0, -lift); // the crossing point = the card centre (flash, haze, leaves)
    const haze = spr(layer, "e", "haze", 0, true);
    // creation order = draw order: auras and glows first, the solid blade LAST (crisp core on top of the aura)
    const under = [1, -1].map((side) => ({
      side,
      glow: spr(layer, "e", "slash", 0, true),
      aura: has("e", "slash-aura") ? spr(layer, "e", "slash-aura", 0, true) : null,
      gAura: has("e", "slash-aura") ? spr(layer, "e", "slash-aura", 0, true) : null,
    }));
    const xh = spr(layer, "e", "haze", 0, true);
    const cuts = under.map((u) => ({ ...u, ghost: spr(layer, "e", "slash"), main: spr(layer, "e", "slash") }));
    // each crescent scales in fast from its tail side (lower left for the first, lower right for the second)
    const grow = (k: number, s: number, a: number, heat = 0): void => {
      const { side, ghost, main, glow, aura, gAura } = cuts[k];
      const sc = SC * (0.45 + 0.55 * s);
      const rot = side * turn;
      const slide = (1 - s) * 0.3 * W;
      const ctr = { x: cp.x - side * slide, y: cp.y - slide * 0.6 };
      const gs = Math.max(0.4 * fit, sc - 0.12 * SC);
      pose(ghost, { x: ctr.x - side * 0.12 * W, y: ctr.y - 0.1 * W }, rot, side * gs, a * 0.3 * (1 - s), gs);
      pose(main, ctr, rot, side * sc, a, sc);
      if (aura) pose(aura, ctr, rot, side * sc * (1 + 0.1 * (heat / 0.6)), 0.6 * (0.85 + 0.15 * (heat / 0.6)) * a, sc * (1 + 0.1 * (heat / 0.6)));
      if (gAura) pose(gAura, { x: ctr.x - side * 0.12 * W, y: ctr.y - 0.1 * W }, rot, side * gs, a * 0.3 * (1 - s) * 0.4, gs);
      pose(glow, ctr, rot, side * sc * 1.03, a * (0.4 * (0.4 + 0.6 * s) + heat), sc * 1.03);
    };
    await over(layer, 0.34, (t) => {
      pose(haze, c, 0, GE * (0.9 + 0.6 * ease.out(t)), 0.7 * smooth(t, 0, 0.6));
      grow(0, ease.in(clamp(t / 0.55, 0, 1)), Math.min(1, t * 9));
      grow(1, ease.in(clamp((t - 0.18) / 0.55, 0, 1)), Math.min(1, Math.max(0, t - 0.18) * 9));
    });
    grow(0, 1, 1, 0.6);
    grow(1, 1, 1, 0.6);
    // HIT
    ctx.onBeat?.(i);
    jolt(layer, h.to, 10, 0.8);
    void flashMid(layer, "e", c, GE * 0.7, 0.4);
    void flashMid(layer, "e", c, GE * 0.4, 0.3);
    void bits(layer, "e", c, 22, { item: "leaves", additive: false, cone: TAU, speed: 240, life: 0.6, gravity: 50, radius: 14, size: GE * 0.7 });
    await wait(layer, 0.12);
    await over(layer, 0.34, (t) => {
      const a = 1 - smooth(t, 0.2, 1);
      cuts.forEach((_, k) => grow(k, 1, a, 0.6 * (1 - t)));
      pose(haze, c, 0, GE * (1.1 + 0.2 * t), 0.7 * a);
      pose(xh, c, 0, GE * (0.3 + 0.1 * t), 0.9 * (1 - smooth(t, 0, 0.8)));
    });
    drop(haze, xh, ...cuts.flatMap(({ ghost, main, glow, aura, gAura }) => [ghost, main, glow, ...(aura ? [aura] : []), ...(gAura ? [gAura] : [])]));
    await wait(layer, 0.06);
  }
  await wait(layer, 0.1);
};

// ---- P Isolated Prey: four tendrils close on the prey, once, as one clean beat ----

const isolatedPrey = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const me = centreOf(ctx, ctx.from);
  // her own card: nothing travels, only a tiny flash on her centre (once)
  void flashLite(layer, "p", me, 0.4, 0.25);
  // the prey is read from the event now (it follows a swap); several procs in one action still play ONE beat
  const c = centreOf(ctx, preyOf(ctx));
  const GL = GP * 1.3; // left / right tendrils: big sweeping fans
  const GV = GP * 0.6; // top / bottom: short leaf tips
  const tw = sizeOf("p", "tendril").w;
  const th = sizeOf("p", "tendril-up").h;
  const tip = 0.1 * W;
  const haze = spr(layer, "p", "haze", 0, true);
  // dx / dy: side the tendril comes from; delay: stagger; bend: turn (radians) at the start, straightening as it closes
  const t4 = [
    { img: "tendril", sx: 1, sy: 1, dx: 1, dy: 0, g: GL, delay: 0, bend: 0.52 },
    { img: "tendril", sx: -1, sy: 1, dx: -1, dy: 0, g: GL, delay: 0.07, bend: 0.52 },
    { img: "tendril-up", sx: 1, sy: -1, dx: 0, dy: 1, g: GV, delay: 0.14, bend: 0.3 },
    { img: "tendril-up", sx: 1, sy: 1, dx: 0, dy: -1, g: GV, delay: 0.04, bend: -0.3 },
  ].map((d) => ({ ...d, main: spr(layer, "p", d.img), hot: spr(layer, "p", d.img, 0, true) }));
  const TOTAL = 0.5;
  const place = (u: number, a: number): void => {
    t4.forEach(({ dx, dy, sx, sy, g, delay, bend, main, hot }) => {
      const close = ease.in(clamp((u * TOTAL - delay) / (TOTAL - 0.14), 0, 1));
      const half = (dx !== 0 ? tw : th) * g / 2;
      const off = tip + half + 0.6 * W * (1 - close);
      // side fans arc in (a lateral swing that dies out as they close) while turning ~30 degrees
      const ctr = { x: c.x - dx * off, y: c.y + dy * off + dx * 0.4 * W * (1 - close) * (1 - close) };
      const rot = bend * (1 - close) * (dx !== 0 ? dx : 1);
      const al = a * Math.min(1, close * 6 + 0.2);
      pose(main, ctr, rot, sx * g, al, sy * g);
      pose(hot, ctr, rot, sx * g * 1.02, al * 0.14 * close, sy * g * 1.02); // additive copy <= 0.15 (no white-hot twin)
    });
  };
  await over(layer, TOTAL, (t) => {
    place(t, 1);
    pose(haze, c, 0, GP * (0.8 + 0.7 * ease.out(t)), 0.8 * smooth(t, 0, 0.7));
  });
  place(1, 1);
  ctx.onBeat?.(0);
  void flashLite(layer, "p", c, GP * 1.2, 0.35);
  void bits(layer, "p", c, 8, { item: "leaves", additive: false, cone: TAU, speed: 60, life: 0.7, gravity: -15, radius: 24, size: GP * 0.54 });
  await wait(layer, 0.08);
  await over(layer, 0.28, (t) => {
    const a = 1 - smooth(t, 0, 1);
    place(1, a);
    pose(haze, c, 0, GP * (1.5 + 0.2 * t), 0.8 * a);
  });
  drop(haze, ...t4.flatMap(({ main, hot }) => [main, hot]));
  await wait(layer, 0.05);
};

// ---- R Leaf Veil: light swirls spiral in round her card, a few translucent leaves fold with them ----

const leafVeil = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const c = centreOf(ctx, ctx.from);
  // Stealth is the card's lasting status look (match.ts drawStatusLook), drawn only AFTER this VFX has ended (rule v2 2026-12-06):
  // the swirl never fades her card itself.
  const haze = spr(layer, "r", "haze", 0, true);
  // six light swirls at different radii / phases / scales (most of the look), three small translucent veil leaves
  const sw = Array.from({ length: 12 }, (_, k) => ({
    k,
    p: spr(layer, "r", "swirl", k % 2, true),
    r0: 1.0 + 0.1 * (k % 3),
    r1: 0.45 + 0.07 * (k % 3),
    ph: (k * TAU) / 12,
    turns: 1.5 + 0.2 * (k % 3),
    sc: GR * (0.7 + 0.08 * (k % 3)),
  }));
  const vl = [0, 1, 2, 3, 4, 5, 6].map((k) => ({ k, p: spr(layer, "r", "veil", k % 3) }));
  const orbit = (close: number, a: number, spin: number): void => {
    sw.forEach(({ k, p, r0, r1, ph, turns, sc }) => {
      const ang = ph + spin * turns;
      const up = k % 4 === 0 ? 0.55 * W * (1 - 0.4 * close) : 0;
      putIn(ctx, p, shift(polar(c, ang, lerp(r0, r1, close) * W), 0, up), ang + Math.PI / 2 + 0.3, sc * lerp(1, 0.85, close), a * 1.0);
    });
    vl.forEach(({ k, p }) => {
      const ang = (k * TAU) / 7 + spin * 1.1 + 0.5;
      putIn(ctx, p, shift(polar(c, ang, lerp(0.75, 0.25, close) * W), 0, k < 3 ? 0.4 * W : 0), ang + Math.PI / 2 + 0.4, GR * 0.6 * lerp(1, 0.8, close), a * 0.55);
    });
  };
  await over(layer, 0.66, (t) => {
    const e = ease.inOut(t);
    orbit(e, Math.min(1, t * 6), ease.in(t) * 2.2 + t * 0.8);
    pose(haze, fitC(ctx, c, GR * 0.6 * W, GR * 0.6 * W), 0, GR * (0.9 + 0.5 * t), 0.75 * smooth(t, 0, 0.6));
  });
  orbit(1, 1, 3);
  ctx.onBeat?.(0);
  void flashLite(layer, "r", c, GR * 0.9, 0.4);
  void bits(layer, "r", c, 12, { item: "leaves", additive: false, cone: TAU, speed: 110, life: 0.6, gravity: 30, radius: 14, size: GR * 0.8 });
  await wait(layer, 0.1);
  await over(layer, 0.3, (t) => {
    const a = 1 - smooth(t, 0, 1);
    orbit(1 - 0.3 * t, a, 3 + t * 0.5);
    pose(haze, fitC(ctx, c, GR * 0.6 * W, GR * 0.6 * W), 0, GR * (1.4 + 0.2 * t), 0.75 * a);
  });
  drop(haze, ...sw.map(({ p }) => p), ...vl.map(({ p }) => p));
  await wait(layer, 0.05);
};

/** Her own dodge (OWN_DODGE): a ~0.5 s leaf-veil puff on HER card: swirls whip round her centre, the card dips to 50% and back, a few leaves. */
const veilDodge = async (layer: Layer, _attacker: Pt, target: Pt): Promise<void> => {
  const c = centreOf({ layer } as VfxCtx, target);
  const card = boardCardAt(layer, target);
  const cardOp = card ? card.getComponent(UIOpacity) ?? card.addComponent(UIOpacity) : null;
  const sw = [0, 1, 2].map((k) => ({ k, p: spr(layer, "r", "swirl", k % 2, true) }));
  void bits(layer, "r", c, 6, { item: "leaves", additive: false, cone: TAU, speed: 100, life: 0.45, gravity: 30, radius: 12, size: GR * 0.7 });
  await over(layer, 0.5, (t) => {
    const a = Math.min(1, t * 8) * (1 - smooth(t, 0.55, 1));
    sw.forEach(({ k, p }) => {
      const ang = (k * TAU) / 3 + ease.in(t) * 5;
      pose(p, shift(polar(c, ang, lerp(0.9, 0.35, t) * W), 0, k === 0 ? 0.3 * W : 0), ang + Math.PI / 2 + 0.3, GR * 0.8, a);
    });
    if (cardOp?.isValid) cardOp.opacity = Math.round(255 * (1 - 0.5 * Math.sin(Math.PI * t)));
  });
  if (cardOp?.isValid) cardOp.opacity = 255;
  drop(...sw.map(({ p }) => p));
};

defineVariant("kaszhra-vc", "kaszhra", "Bọ ngựa lá: mũi móng hái (tip v3b), tua lá khép, vết chém chéo và áo lá (sheet theo chiêu)", () => {
  preload(SKILLS.map((k) => kit.sheetPath(k)));
  kit.loadSheets();
  registerSkillVfx(basicKey("kaszhra"), basic, "Đánh thường");
  registerSkillVfx(skillKey("kaszhra", "p"), isolatedPrey, "Isolated Prey (P)");
  registerSkillVfx(skillKey("kaszhra", "q"), leafReap, "Leaf Reap (Q)");
  registerSkillVfx(skillKey("kaszhra", "e"), pounce, "Pounce (E)");
  registerSkillVfx(skillKey("kaszhra", "r"), leafVeil, "Leaf Veil (R)");
  setDodgeHook("kaszhra", veilDodge);
});
