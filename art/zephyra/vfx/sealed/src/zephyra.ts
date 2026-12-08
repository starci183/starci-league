// Variant "zephyra" (zephyra-sheet, owner 2026-12-04 flow, art/zephyra/vfx): painted sprite sheets only; code only moves, scales,
// rotates, fades and repeats them. Sheets in resources/vfx/zephyra: <skill>-1 = light pieces (additive, painted on black),
// <skill>-2 = solid pieces (feathers, leaves; normal blend). Pieces are stored at TRUE board size (256 px = one card width).
// Zephyra is a RANGED SUPPORT: every emission starts at the CENTRE of her card; the R is a whole-team skill placed at the BOARD centre.
// Shield rule (look.md "Shield skills"): each cast forms its shield once and is gone (the amount is hp-bar UI); the wind-burst BREAK
// (key zephyra_shield_break, played by match-fx on the emptied unit's slot) plays only when a shield she gave is emptied. The P
// transfer that follows starts on the broken card: the recipient's neighbour toward Zephyra (the engine does not name it).
// basic  a feather rides a gust from her card centre to the target (head + fading trail copies), star hit.
// P      Standby: a small wind cocoon blooms on the ally. Break: the cocoon bursts into wind and feathers, one feather hops to the
//        adjacent ally on a low gust and a cocoon blooms there.
// Q      a gust rises from her card centre and dives onto the ally; a tornado rises around that card and unwinds.
// E      a flare on her card, a tiled gust streak to the ally, a flat wind ring whirls round that card with a calm gold eye.
// R      a flare on her card; at the board centre two mirrored wings open, wind streams pour down onto every ally, cocoons bloom.
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import type { Hop, Pt, VfxCtx } from "../types";
import { defineVariant } from "./index";
import { clamp, drop, ease, hash, over, pose, smooth, wait, type Layer, type Piece } from "./sheetkit";
import { makeKit } from "./sheetkit";
import "../scenarios/zephyra";

const KIT = makeKit("vfx/zephyra", ["basic", "p", "q", "e", "r"]);
const { W, spr, bits, strip, centreOf, hopsOf, jolt } = KIT;

const UPR = Math.PI / 2;
const hide = (p: Piece): void => pose(p, { x: 0, y: -4000 }, 0, 1, 0);
const sub = (a: Pt, b: Pt): Pt => ({ x: a.x - b.x, y: a.y - b.y });
const len = (v: Pt): number => Math.hypot(v.x, v.y);
const lerpP = (a: Pt, b: Pt, t: number): Pt => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
/** 0 -> 1 -> 0 over [a, b]. */
const hump = (s: number, a: number, b: number): number => Math.sin(Math.PI * clamp((s - a) / (b - a), 0, 1));

/** The real board box from the outermost card centres of both rows (the board is NOT centred at x = 0). */
const boardBox = (ctx: VfxCtx): { x0: number; x1: number; y0: number; y1: number } => {
  const pts = [...ctx.rows.ally, ...ctx.rows.foe].map((p) => centreOf(ctx, p));
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  return { x0: Math.min(...xs) - 0.8 * W, x1: Math.max(...xs) + 0.8 * W, y0: Math.min(...ys) - 0.95 * W, y1: Math.max(...ys) + 0.95 * W };
};
/** Slides a piece of half-width `hw` inside the board box. */
const inside = (ctx: VfxCtx, at: Pt, hw: number, hh = hw): Pt => {
  const b = boardBox(ctx);
  return { x: clamp(at.x, b.x0 + hw, b.x1 - hw), y: clamp(at.y, b.y0 + hh, b.y1 - hh) };
};
/** The board centre: the middle of all ten card centres (the river midpoint). */
const boardCentre = (ctx: VfxCtx): Pt => {
  const pts = [...ctx.rows.ally, ...ctx.rows.foe].map((p) => centreOf(ctx, p));
  return { x: pts.reduce((s, p) => s + p.x, 0) / pts.length, y: pts.reduce((s, p) => s + p.y, 0) / pts.length };
};
/** Lane index of a point in the ally row (nearest x). */
const laneOf = (ctx: VfxCtx, p: Pt): number => {
  let best = 0;
  ctx.rows.ally.forEach((q, i) => {
    if (Math.abs(q.x - p.x) < Math.abs(ctx.rows.ally[best].x - p.x)) best = i;
  });
  return best;
};

// ---- shared moments ----

/** A soft launch flare on the caster's card centre (hides the root of whatever leaves it). */
const flareAt = (layer: Layer, skill: string, name: string, at: Pt, scale = 1, secs = 0.35): Promise<void> => {
  const f = spr(layer, skill, name);
  return over(layer, secs, (t) => pose(f, at, t * 1.2, scale * (0.6 + 0.4 * ease.out(t)), hump(t, 0, 1) * 0.95)).then(() => drop(f));
};

/** A wind cocoon blooming around a card (3 painted stages), once, then gone. */
const bloomAt = (ctx: VfxCtx, skill: string, at: Pt, scale = 1, secs = 0.6): Promise<void> => {
  const c = inside(ctx, at, 0.75 * W * scale, 0.75 * W * scale);
  return strip(ctx.layer, skill, "bloom", c, { scale, secs, hot: 0.25 });
};

/** Zephyra's shield BREAK: the wind cocoon bursts into loose wisps, a few small feathers scatter and drift down, a small spark. */
const breakAt = async (ctx: VfxCtx, at: Pt): Promise<void> => {
  const { layer } = ctx;
  const c = inside(ctx, at, 0.8 * W);
  void strip(layer, "p", "brk", c, { scale: 0.85, secs: 0.55, hot: 0.2 });
  void bits(layer, "p", c, 6, { item: "fl", additive: false, speed: 120, life: 0.75, gravity: 90, radius: 0.25 * W, size: 0.9 });
  jolt(layer, at, 3, -UPR, 0.18);
  await strip(layer, "p", "break", c, { scale: 1, secs: 0.5, hot: 0.25 });
};

/** Zephyra's shield ABSORB (a dent, Shield left): the cocoon ripples once, soft and short, and two small feathers drift off. */
const absorbAt = async (ctx: VfxCtx, at: Pt): Promise<void> => {
  const { layer } = ctx;
  const c = inside(ctx, at, 0.8 * W);
  const ring = spr(layer, "p", "bloom", 2);
  void bits(layer, "p", c, 2, { item: "fl", additive: false, speed: 60, life: 0.6, gravity: 50, radius: 0.3 * W, size: 0.7 });
  await over(layer, 0.42, (t) => pose(ring, c, 0, 0.88 + 0.16 * ease.out(t), hump(t, 0, 1) * 0.5)).then(() => drop(ring));
};

/** A quadratic path a -> b whose first segment leaves `a` straight along `launch` (unrotated), bending later. */
const curve = (a: Pt, b: Pt, launch: Pt) => (u: number): { p: Pt; rot: number } => {
  const m = { x: a.x + launch.x, y: a.y + launch.y };
  const p = { x: (1 - u) ** 2 * a.x + 2 * (1 - u) * u * m.x + u * u * b.x, y: (1 - u) ** 2 * a.y + 2 * (1 - u) * u * m.y + u * u * b.y };
  const d = { x: 2 * (1 - u) * (m.x - a.x) + 2 * u * (b.x - m.x), y: 2 * (1 - u) * (m.y - a.y) + 2 * u * (b.y - m.y) };
  return { p, rot: Math.atan2(d.y, d.x) };
};

/**
 * A head (solid painted piece, tip pointing right) flies `path` in `secs` (accelerating), with 3 fading ghosts spaced wider near the
 * end and fading copies of the basic `trail` gust dropped behind it. Resolves on contact.
 */
const headFlight = async (ctx: VfxCtx, skill: string, head: string, path: (u: number) => { p: Pt; rot: number }, secs: number, scale = 1): Promise<void> => {
  const { layer } = ctx;
  const N = 7;
  const trails = Array.from({ length: N }, () => spr(layer, "basic", "trail"));
  const passed: number[] = Array.from({ length: N }, () => -1);
  const ghosts = [0, 1, 2].map(() => spr(layer, skill, head));
  const main = spr(layer, skill, head);
  const hot = spr(layer, skill, head, 0, true);
  const tail = 0.2;
  let clock = 0;
  await over(layer, secs + tail, (t) => {
    clock = t * (secs + tail);
    const u = ease.in(clamp(clock / secs, 0, 1));
    trails.forEach((tr, i) => {
      const ui = (i + 1) / (N + 1);
      if (passed[i] < 0 && u >= ui) passed[i] = clock;
      if (passed[i] < 0) return hide(tr);
      const q = path(ui);
      const k = clamp((clock - passed[i]) / 0.22, 0, 1);
      const back = { x: q.p.x - Math.cos(q.rot) * tr.w * 0.35, y: q.p.y - Math.sin(q.rot) * tr.w * 0.35 };
      pose(tr, back, q.rot, (0.55 + 0.2 * ui) * Math.max(1, scale * 0.8), (1 - k) * 0.95);
    });
    if (clock > secs) {
      [main, hot, ...ghosts].forEach(hide);
      return;
    }
    const speed = clamp(clock / secs, 0, 1);
    ghosts.forEach((g, i) => {
      const uu = u - (0.03 + 0.07 * speed) * (i + 1);
      if (uu <= 0) return hide(g);
      const q = path(uu);
      pose(g, q.p, q.rot, scale * (1 - 0.06 * (i + 1)), (0.35 - 0.1 * i) * speed);
    });
    const q = path(u);
    pose(main, q.p, q.rot, scale, Math.min(1, clock * 12));
    pose(hot, q.p, q.rot, scale * 1.04, 0.1 + 0.15 * speed);
  });
  drop(...trails, ...ghosts, main, hot);
};

// ---- basic ----

const basic = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const hops = hopsOf(ctx);
  // A Standby shield from the passive reaches the screen as a key-less group (played as the basic key): show the P bloom instead.
  if (hops.length && hops.every((h) => h.kind === "shield")) return standby(ctx, hops);
  const c = centreOf(ctx, ctx.from);
  for (const [i, h] of hops.entries()) {
    const t = centreOf(ctx, h.to);
    const d = sub(t, c);
    const toward = Math.sign(d.y) || 1;
    void flareAt(layer, "basic", "flare", c, 0.85, 0.4);
    void bits(layer, "basic", c, 2, { item: "puff", additive: true, speed: 30, life: 0.4, gravity: -20, radius: 4, size: 0.8 });
    await wait(layer, 0.12);
    const secs = clamp(0.2 + len(d) / 2400, 0.22, 0.32);
    await headFlight(ctx, "basic", "feather", curve(c, t, { x: 0, y: 0.5 * d.y }), secs, 1.5);
    const hp = inside(ctx, t, 0.7 * W);
    // the soft mint wind tail under the star, from the hit back toward her card (created first, so the strip and star draw over it)
    const tail = spr(layer, "basic", "btail");
    const tc = { x: hp.x, y: hp.y - toward * 0.8 * W };
    void over(layer, 0.4, (u) => pose(tail, tc, 0, 1.5, hump(u, 0, 1) * 0.9, toward > 0 ? 1.0 : -1.0)).then(() => drop(tail));
    void strip(layer, "basic", "hit", hp, { scale: 1.5, secs: 0.42, hot: 0.25 });
    // the warm gold four-point star of the mockup (the painted P glint), not the green launch flare
    void flareAt(layer, "p", "glint", hp, 2.0, 0.38);
    await wait(layer, 0.07); // hit-stop
    void bits(layer, "basic", t, 6, { item: "leaf", additive: false, speed: 150, life: 0.5, gravity: 140, radius: 6, dir: toward > 0 ? UPR : -UPR, cone: 2.6 });
    jolt(layer, h.to, 5, Math.atan2(d.y, d.x), 0.2);
    ctx.onBeat?.(i);
    await wait(layer, 0.25);
  }
};

// ---- P Tailwind ----

/** Standby: the small cocoon blooms on each shielded ally, once. */
const standby = async (ctx: VfxCtx, hops: Hop[]): Promise<void> => {
  const { layer } = ctx;
  for (const [i, h] of hops.entries()) {
    const t = centreOf(ctx, h.to);
    void flareAt(layer, "p", "glint", t, 1, 0.5);
    await bloomAt(ctx, "p", t, 0.85, 0.6);
    ctx.onBeat?.(i);
  }
};

/**
 * Break + transfer: one feather hops on a low gust from the card whose Shield emptied to the adjacent ally, a cocoon blooms there.
 * match-fx starts the hop at the emptied unit (findShieldBreaks); its break VFX (zephyra_shield_break) has already played.
 * A Standby Shield has no break: its hop starts at Zephyra and no link is answered, so it only blooms.
 */
const tailwind = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const hops = hopsOf(ctx).filter((h) => h.kind === "shield");
  if (!hops.length) return;
  const z = centreOf(ctx, ctx.from);
  const passed = !!ctx.meta?.answered || hops.some((h) => len(sub(centreOf(ctx, h.from), z)) > 5);
  if (!passed) return standby(ctx, hops);
  for (const [i, h] of hops.entries()) {
    const b = centreOf(ctx, h.from);
    const r = centreOf(ctx, h.to);
    // the hop: a low gust arc between the two cards, the feather riding it
    const dx = r.x - b.x;
    const arc = spr(layer, "p", "arc");
    const span = Math.max(1, Math.abs(dx));
    const sx = clamp(span / (arc.w * 0.9), 0.6, 1.6) * Math.sign(dx || 1);
    const mid = { x: (b.x + r.x) / 2, y: (b.y + r.y) / 2 + 0.25 * W };
    void over(layer, 0.55, (t) => pose(arc, mid, 0, sx, hump(t, 0, 1) * 0.9, 1)).then(() => drop(arc));
    const path = (u: number): { p: Pt; rot: number } => {
      const p = { x: b.x + dx * u, y: b.y + (r.y - b.y) * u + Math.sin(Math.PI * u) * 0.45 * W };
      const dy = Math.cos(Math.PI * u) * Math.PI * 0.45 * W;
      return { p, rot: Math.atan2(dy, dx) };
    };
    await headFlight(ctx, "p", "feather", path, 0.36, 0.9);
    void flareAt(layer, "p", "glint", r, 1, 0.5);
    await bloomAt(ctx, "p", r, 1, 0.6);
    ctx.onBeat?.(i);
  }
};

// ---- Q Gale Burst ----

/** The tornado on `at`: grows from the card's lower edge (frames 0 -> 2), sways, unwinds (frame 3), fades. */
const tornado = async (ctx: VfxCtx, at: Pt): Promise<void> => {
  const { layer } = ctx;
  const SECS = 1.35;
  const baseY = at.y - 0.55 * W;
  const K2 = 1.4;
  // the painted tornado strip is already mockup size (about 1.9 W wide, 2.3 W tall)
  const KY = 1.4;
  // creation order = draw order: the ground base is created FIRST so it sits under the tornado frames
  const base = spr(layer, "q", "base");
  const fr = [0, 1, 2, 3].map((i) => spr(layer, "q", "torn", i));
  const frHot = [0, 1, 2, 3].map((i) => spr(layer, "q", "torn", i, true));
  const x = inside(ctx, at, 1.3 * W, 0.5 * W).x;
  void bits(layer, "q", { x, y: baseY + 0.4 * W }, 8, { item: "leaf", additive: false, speed: 110, life: 1.0, gravity: -70, radius: 0.5 * W, delay: 0.35, dir: UPR, cone: 2.2 });
  void bits(layer, "q", { x, y: baseY + 0.6 * W }, 4, { item: "fea", additive: false, speed: 90, life: 1.0, gravity: -40, radius: 0.4 * W, delay: 0.45, dir: UPR, cone: 2.0 });
  await over(layer, SECS, (t) => {
    const s = t * SECS;
    // stage position: 0..2 while growing (0 - 0.45 s), hold on 2, then 3 (0.8 - 1.0 s)
    const pos = s < 0.45 ? (s / 0.45) * 2 : s < 0.8 ? 2 : 2 + clamp((s - 0.8) / 0.2, 0, 1);
    const fade = 1 - smooth(s, 1.0, SECS);
    const sway = Math.sin(s * 9) * 0.03;
    const wob = 1 + Math.sin(s * 13) * 0.04;
    fr.forEach((p, i) => {
      const a = clamp(1 - Math.abs(pos - i), 0, 1) * fade * Math.min(1, s * 8);
      const c = { x, y: baseY + p.h * 0.5 * KY };
      pose(p, c, sway, wob * K2, a, KY);
      pose(frHot[i], c, sway, wob * K2 * 1.02, a * 0.2, KY * 1.02);
    });
    pose(base, { x, y: baseY + 0.05 * W }, 0, 1 + 0.1 * Math.sin(s * 6), hump(s, 0, SECS) * 0.9);
  });
  drop(...fr, ...frHot, base);
};

const galeBurst = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const hops = hopsOf(ctx);
  const c = centreOf(ctx, ctx.from);
  for (const [i, h] of hops.entries()) {
    const t = centreOf(ctx, h.to);
    // moment 1 (cast): a short flare on her card only; nothing travels to the ally (the skill only puts a Shield on them)
    void flareAt(layer, "e", "flare", c, 0.9, 0.3);
    await wait(layer, 0.15);
    // moments 2-3: the tornado forms at the target's feet; the Shield number shows only once it has formed
    await tornado(ctx, t);
    ctx.onBeat?.(i);
  }
};

// ---- E Eye of the Storm ----

const eyeOfTheStorm = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const hops = ctx.hops?.length ? ctx.hops : (ctx.to.length ? ctx.to : [ctx.from]).map((to) => ({ from: ctx.from, to, kind: "shield" as const }));
  const c = centreOf(ctx, ctx.from);
  for (const [i, h] of hops.entries()) {
    const t = centreOf(ctx, h.to);
    void flareAt(layer, "e", "flare", c, 0.8, 0.3);
    await wait(layer, 0.15);
    // the ring on the REAL protected card (created first), then the calm gold eye over it (creation order = draw order)
    const at = inside(ctx, { x: t.x, y: t.y + 0.2 * W }, 1.25 * W, 0.4 * W);
    void bits(layer, "r", at, 8, { item: "mote", additive: true, speed: 70, life: 0.7, gravity: -30, radius: 0.8 * W, delay: 0.2 });
    // a short gold glint flash where the ring starts (created before the ring, so the ring and eye draw over it)
    void flareAt(layer, "p", "glint", at, 1.1, 0.3);
    // the painted wind ribbon streams from the ally's card toward the board centre (grows along its length with scale + alpha; created before the ring so the ring draws over it)
    {
      const box = boardBox(ctx);
      const dirX = t.x <= boardCentre(ctx).x ? 1 : -1;
      const room = dirX > 0 ? box.x1 - t.x : t.x - box.x0;
      const rib = [spr(layer, "e", "ribbon"), spr(layer, "e", "ribbon2")];
      const spec = [{ w: 4.0, dy: 0.05, k: 1, d: 0, a: 0.85 }, { w: 3.0, dy: 0.28, k: 0.8, d: 0.1, a: 0.55 }];
      void over(layer, 1.1, (u) => rib.forEach((r, j) => {
        const sp = spec[j];
        const sx = Math.min(1, (room - 0.2 * W) / (sp.w * W)) * sp.k;
        const g = ease.out(clamp((u * 1.1 - sp.d) / 0.5, 0, 1));
        const a = smooth(u, sp.d * 0.5, sp.d * 0.5 + 0.15) * (1 - smooth(u, 0.7, 1)) * sp.a;
        const grown = sx * (0.2 + 0.8 * g);
        const root = { x: t.x + dirX * 0.3 * W, y: t.y + sp.dy * W };
        pose(r, { x: root.x + dirX * 0.5 * sp.w * W * grown, y: root.y }, dirX > 0 ? 0 : Math.PI, grown, a, grown);
      })).then(() => drop(...rib));
    }
    // a second, taller copy of the ring (offset up, softer) so the swirl reads as a ring seen at a steeper angle, like the mockup
    void strip(layer, "e", "ring", { x: at.x, y: at.y + 0.28 * W }, { scale: 1.1, secs: 0.8, hot: 0 });
    const ring = strip(layer, "e", "ring", at, { scale: 1.2, secs: 0.8, hot: 0.25 });
    const eye = spr(layer, "e", "eye");
    void over(layer, 0.9, (u) => pose(eye, t, 0, 0.9 + 0.1 * u, hump(u, 0.1, 1) * 0.8)).then(() => drop(eye));
    // about ten gold glints scattered round the ring at its peak, each twinkling in and out over 0.4 s (created after the ring: on top)
    for (let k = 0; k < 10; k++) {
      const ang = (k / 10) * Math.PI * 2 + hash(i, k) * 0.5;
      const rr = 0.8 + 0.35 * hash(k, 7);
      const g = spr(layer, "e", "spark", k % 6);
      hide(g);
      const gp = { x: at.x + Math.cos(ang) * rr * W, y: at.y + 0.15 * W + Math.sin(ang) * rr * 0.55 * W };
      void wait(layer, 0.12 + 0.035 * k).then(() => over(layer, 0.6, (u) => pose(g, gp, u * 0.6, 1.3 + 1.2 * hump(u, 0, 1), hump(u, 0, 1)))).then(() => drop(g));
    }
    await ring;
    ctx.onBeat?.(i);
  }
};

// ---- R Bão Lốc ----

const skyEmbrace = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const c = centreOf(ctx, ctx.from);
  const o = boardCentre(ctx);
  const hops = hopsOf(ctx);
  const allies = (hops.length ? hops.map((h) => h.to) : ctx.rows.ally).map((p) => centreOf(ctx, p));
  // trigger on her card
  void flareAt(layer, "r", "glow", c, 0.5, 0.35);
  await wait(layer, 0.2);
  // the wings at the board centre: the LEFT wing's root sits on the centre, the right wing is the same piece mirrored
  const wings = [spr(layer, "r", "wing"), spr(layer, "r", "wing")];
  const wingsHot = [spr(layer, "r", "wing", 0, true), spr(layer, "r", "wing", 0, true)];
  const glow = spr(layer, "r", "glow");
  const OPEN = 0.45;
  const TOTAL = 2.1;
  const wingTask = over(layer, TOTAL, (t) => {
    const s = t * TOTAL;
    const open = ease.out(clamp(s / OPEN, 0, 1));
    const fade = 1 - smooth(s, TOTAL - 0.45, TOTAL);
    const flap = Math.sin(s * 7) * 0.05 * smooth(s, OPEN, OPEN + 0.2);
    const sc = 0.4 + 0.6 * open;
    // LEFT wing: centre = root + v rotated by the fold (negative angle lifts its tips toward vertical); the right wing mirrors it
    const fold = -(0.45 * (1 - open) + flap);
    [-1, 1].forEach((side, k) => {
      const w = wings[k];
      const v = { x: -w.w * 0.47 * sc, y: w.h * 0.12 * sc };
      const rv = { x: v.x * Math.cos(fold) - v.y * Math.sin(fold), y: v.x * Math.sin(fold) + v.y * Math.cos(fold) };
      const pos = { x: o.x + rv.x * -side, y: o.y + rv.y };
      const a = Math.min(1, s * 5) * fade;
      pose(w, pos, fold * -side, sc * -side, a * 0.95, sc);
      pose(wingsHot[k], pos, fold * -side, sc * 1.02 * -side, a * 0.25, sc * 1.02);
    });
    pose(glow, o, s * 0.5, 0.7 + 0.4 * open, hump(s, 0, TOTAL) * 0.9);
  }).then(() => drop(...wings, ...wingsHot, glow));
  await wait(layer, OPEN + 0.25);
  // a stream from the centre down onto every ally, staggered outward, each ending in a cocoon bloom on that card
  const ol = laneOf(ctx, o);
  const lands = allies.map(async (a, i) => {
    const d = a.x - o.x;
    const lanes = Math.abs(laneOf(ctx, a) - ol);
    const which = Math.min(2, Math.round(Math.abs(d) / Math.max(1, Math.abs((ctx.rows.ally[1]?.x ?? 0) - (ctx.rows.ally[0]?.x ?? 0)))));
    await wait(layer, 0.06 * lanes);
    const st = spr(layer, "r", `stream${which}`);
    const dy = o.y - a.y;
    const span = which === 0 ? 1 : Math.abs(d) / (st.w * 0.85);
    const sx = (which === 0 ? 1 : clamp(span, 0.6, 1.6)) * (d < 0 ? -1 : 1);
    const sy = clamp(Math.abs(dy) / (st.h * 0.9), 0.6, 1.6);
    const mid = { x: (o.x + a.x) / 2, y: (o.y + a.y) / 2 };
    await over(layer, 0.42, (u) => pose(st, mid, 0, sx, Math.min(1, u * 3.5) * (1 - smooth(u, 0.75, 1)) * 0.9, sy));
    drop(st);
    void bits(layer, "r", a, 3, { item: "fea", additive: false, speed: 60, life: 0.9, gravity: 60, radius: 0.5 * W });
    void bits(layer, "r", a, 4, { item: "mote", additive: true, speed: 70, life: 0.6, gravity: -30, radius: 0.6 * W });
    await bloomAt(ctx, "r", a, 1, 0.65);
    ctx.onBeat?.(i);
  });
  await Promise.all(lands);
  await wingTask;
};

defineVariant("zephyra", "zephyra", "Gió và lông vũ: sprite sheet vẽ tay, kit 04/12 (zephyra-sheet)", () => {
  KIT.loadSheets();
  registerSkillVfx(basicKey("zephyra"), basic, "Đánh thường");
  registerSkillVfx(skillKey("zephyra", "p"), tailwind, "Tailwind (P)");
  registerSkillVfx(skillKey("zephyra", "q"), galeBurst, "Gale Burst (Q)");
  registerSkillVfx(skillKey("zephyra", "e"), eyeOfTheStorm, "Eye of the Storm (E)");
  registerSkillVfx(skillKey("zephyra", "r"), skyEmbrace, "Bão Lốc (R)");
  registerSkillVfx("zephyra_shield_break", (ctx) => breakAt(ctx, centreOf(ctx, ctx.from)), "Khiên gió vỡ");
  registerSkillVfx("zephyra_shield_absorb", (ctx) => absorbAt(ctx, centreOf(ctx, ctx.from)), "Khiên gió đỡ đòn");
});

// kept for the hash import (stable seeds in later tuning)
void hash;
