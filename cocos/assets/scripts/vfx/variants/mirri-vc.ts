// Variant "mirri-vc": every Mirri skill is a painted sprite sheet (resources/vfx/mirri/<skill>-<n>-spritesheet, art/mirri/vfx kits and
// Blender-proofed pieces). Code only moves, scales, rotates, fades and repeats the painted pieces; nothing is drawn by code, and no
// piece is revealed by a fill or mask (v7, 2026-12-05: the E stream, R loops and Q paw are fresh imagegen pieces, e-3 / r-3 / q-2 pages).
// Keys: basic, P, Q, E, R, mirri_wish (P), mirri_copy (R intro). R is the INTRO only: the mirror catches the opposite foe's card and
// reflects it back to her; match-fx.ts plays this intro (key `<caster>_copy`) before the copied skill, which it recolours.
// Every emission leaves the CENTRE of the caster's card; every target is read from the board when the effect plays (targets follow the unit).
import { clamp, ease, mix, over, polar, shift, TAU, wait } from "../helpers";
import { angleOf, dist } from "../particles";
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import type { Pt, VfxCtx } from "../types";
import { drop, hopsOf, pose, type Layer, type Piece } from "./malus-common";
import { defineVariant } from "./index";
import { loadFxEffects } from "../fx/materials";
import { makeKit } from "./sheetkit";

const KIT = makeKit("vfx/mirri", ["basic", "q", "r", "e", "p"]);
const { ITEMS, K, W, spr, flier, strip, bits, centreOf, jolt: joltCard } = KIT;

// ---- painted sprite sheets (owner 2026-12-04 flow, art/mirri/vfx): resources/vfx/mirri/<skill>-<n>-spritesheet. Code only moves, scales,
// rotates, fades and repeats the painted pieces. Every emission leaves the CENTRE of the caster's card (look.md "LOCKED"). ----

/** Board half extents in game units (inside the frame); hit pieces slide inward so they never leave it. */
const HX = 505, HY = 335;
const inside = (p: Pt, hw: number, hh: number): Pt => ({ x: clamp(p.x, -HX + hw, HX - hw), y: clamp(p.y, -HY + hh, HY - hh) });

/** A bent path from the caster centre `a` to the target centre `b`: quadratic bezier whose control point lies straight toward the enemy row from the caster, so the first segment is unrotated. */
interface Curve { at: (u: number) => Pt; ang: (u: number) => number; len: number; arc: (s: number) => { p: Pt; ang: number } }
const curveOf = (a: Pt, b: Pt, lift = 0.55, bulge = 0): Curve => {
  const c1: Pt = Math.abs(b.y - a.y) < 1 ? mix(a, b, 0.5) : { x: a.x, y: a.y + lift * (b.y - a.y) };
  // `bulge` (units) swings the middle of the path sideways with sin^2, so both ends keep the straight launch / arrival
  const chord = Math.max(1, dist(a, b));
  const nx = -(b.y - a.y) / chord;
  const ny = (b.x - a.x) / chord;
  const at = (u: number): Pt => {
    const v = 1 - u;
    const w = bulge * Math.sin(Math.PI * u) ** 2;
    return { x: v * v * a.x + 2 * u * v * c1.x + u * u * b.x + nx * w, y: v * v * a.y + 2 * u * v * c1.y + u * u * b.y + ny * w };
  };
  const ang = (u: number): number => {
    const p = at(Math.max(0, u - 0.01));
    const q = at(Math.min(1, u + 0.01));
    return Math.atan2(q.y - p.y, q.x - p.x);
  };
  const N = 64;
  const acc = [0];
  for (let i = 1; i <= N; i++) acc.push(acc[i - 1] + dist(at((i - 1) / N), at(i / N)));
  const len = acc[N];
  const arc = (s: number): { p: Pt; ang: number } => {
    const target = clamp(s, 0, len);
    let i = 1;
    while (i < N && acc[i] < target) i++;
    const f = (target - acc[i - 1]) / Math.max(1e-6, acc[i] - acc[i - 1]);
    const u = (i - 1 + f) / N;
    return { p: at(u), ang: ang(u) };
  };
  return { at, ang, len, arc };
};

/** A whole painted piece standing between the centres `a` (its TOP end) and `b` (its BOTTOM end): rotated to the b->a axis and
 * scaled so its painted length spans `len` x the distance; the width follows by the same factor, held within 0.75..1.3 of `wk`. */
const span = (p: Piece, a: Pt, b: Pt, len: number, wk: number, alpha: number, sxk = 1, at = 0.5): void => {
  const d = Math.max(1, dist(a, b));
  const sy = (d * len) / Math.max(1, p.h);
  const sx = clamp(sy, 0.75 * wk, 1.3 * wk) * sxk;
  const rot = Math.atan2(a.y - b.y, a.x - b.x) - Math.PI / 2;
  pose(p, mix(b, a, at), rot, sx, alpha, sy);
};

/** Seconds a head needs to cross `d` units: 0.18 s near, 0.35 s across the whole board. */
const flightSecs = (d: number): number => clamp(0.18 + (0.17 * d) / 950, 0.18, 0.35);

// ---- skills ----

/** Basic factor for every basic piece (the hit burst peaks ~0.65 W like the mockup). */
const GB = 0.55;

/** Basic: a star mote (head, painted comet trail behind it, ghost heads) leaves her card centre, accelerates to the target; hit-stop; a burst strip lands ON the card, sparkles, jolt. */
const basic = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  for (const [i, h] of hopsOf(ctx).entries()) {
    if (h.kind !== "damage") { ctx.onBeat?.(i); continue; }
    const start = centreOf(ctx, h.from);
    const c = centreOf(ctx, h.to);
    const dir = dist(start, c) > 1 ? angleOf(start, c) : -Math.PI / 2;
    const curve = curveOf(start, c);
    const secs = flightSecs(dist(start, c));
    const comets = [0, 1, 2].map(() => spr(layer, "basic", "comet"));
    const cf = ITEMS.get("basic/comet")?.[0];
    // the comet's head sits ~0.365 of its length ahead of the piece centre (painted head at the right end)
    const headOff = (cf ? cf.w * K * cf.k : 150) * GB * 0.365;
    const fl = flier(layer, "basic", `head${1 + Math.floor(Math.random() * 3)}`, (u) => ({ p: curve.at(u), rot: u * 9 }), 3);
    // flare on the card centre hides the root
    const lf = spr(layer, "basic", "burst", 1);
    void over(layer, 0.3, (t) => pose(lf, start, t * 2, GB * (0.7 + 0.5 * ease.out(t)), Math.sin(Math.PI * Math.min(1, t * 1.15)) * 0.9)).then(() => drop(lf));
    await over(layer, secs, (t) => {
      const u = ease.in(t);
      const a = Math.min(1, t * 7);
      fl.set(u, a, t ** 1.3, GB);
      comets.forEach((cm, k) => {
        const uu = Math.max(0, u - 0.08 * k);
        const q = curve.at(uu);
        const ang = curve.ang(uu);
        pose(cm, { x: q.x - Math.cos(ang) * headOff, y: q.y - Math.sin(ang) * headOff }, ang, GB, a * (0.9 - 0.32 * k) * Math.min(1, u * 12));
      });
    });
    fl.set(1, 1, 1, GB);
    await wait(layer, 0.07); // hit-stop
    ctx.onBeat?.(i);
    joltCard(layer, h.to, 5, dir);
    fl.done();
    void over(layer, 0.16, (t) => comets.forEach((cm, k) => pose(cm, polar(c, dir + Math.PI, 8 * k), dir, GB, (0.9 - 0.3 * k) * (1 - t) * 0.5))).then(() => drop(...comets));
    const hc = inside(c, 0.5 * W, 0.5 * W);
    // the hit peaks ~0.65 W like fx-basic.png: the painted burst strip alone (no second additive white-hot core: brighter never means whiter)
    void strip(layer, "basic", "burst", hc, { scale: 1.15, secs: 0.45, hot: 0 });
    void bits(layer, "basic", hc, 9, { cone: TAU, speed: 160, life: 0.5, gravity: 40, radius: 8, size: 1.3 });
    await wait(layer, 0.18);
  }
  await wait(layer, 0.12);
};

/** Last time a P play ended (ms) and where: several passive procs in ONE action play the passive once (owner rule 2026-12-04). */
let lastP = { at: 0, x: 1e9, y: 1e9 };

/** P Wishing Glass (one clean beat): the hand mirror (vortex) opens over her card centre with a swirl, a Copycat card slides out of it toward her owner's hand side, a streak behind it, shards + sparkles, it fades before the board edge. */
const wishingGlass = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const hops = hopsOf(ctx);
  const fireBeats = (): void => hops.forEach((_, i) => ctx.onBeat?.(i));
  const start = centreOf(ctx, ctx.from);
  // a second proc of the same action: no repeat, no blink
  if (Date.now() - lastP.at < 1800 && dist(start, { x: lastP.x, y: lastP.y }) < 8) {
    fireBeats();
    return;
  }
  const hand = start.y < 0 ? -1 : 1; // her hand is on the side of the screen her row is on
  const glass = shift(start, 0, 0);
  const mirrorAt = (): Pt => shift(glass, 0, -hand * 0.0 * W);
  // props are never bare: Mirri's violet aura (the soft bloom of the e-burst strip) and the card's ghosts are created FIRST, so the crisp solid mirror and card draw on top of them
  const auraM = spr(layer, "e", "e-burst", 2, true);
  const auraC = spr(layer, "e", "e-burst", 2, true);
  const cardGhosts = [0, 1, 2].map(() => spr(layer, "p", "p-card"));
  const mirror = spr(layer, "p", "p-mirror");
  const swirl = spr(layer, "p", "p-swirl", 0, true); // created AFTER the mirror: the swirl turns IN the glass, over it
  const card = spr(layer, "p", "p-card");
  const trail = spr(layer, "p", "p-trail", 0, true);
  const trailHot = spr(layer, "p", "p-trail", 0, true);

  // the mirror's glass sits 0.12 of its height above the sprite centre: the glass lands on the card centre
  const dy = -0.12 * mirror.h;
  const place = (m: Pt): Pt => shift(m, 0, dy);
  // 1. swirl + mirror open (0.22 s)
  await over(layer, 0.22, (t) => {
    const e = ease.out(t);
    pose(swirl, glass, -t * 3, 0.45 + 0.27 * e, Math.min(1, t * 5) * 0.75);
    pose(mirror, place(mirrorAt()), 0, 0.6 + 0.4 * e, Math.min(1, t * 4));
    pose(auraM, glass, 0, 1.1 * (1 + 0.03 * Math.sin(t * 20)), Math.min(1, t * 4) * 0.3);
  });
  // 2. the card slides out of the glass toward the hand side (0.4 s), streak behind, shards + sparkles
  const room = clamp(HY - hand * start.y - 0.7 * W, 0.45 * W, 1.5 * W); // the card is gone before it reaches the board edge
  const end = shift(glass, 0, hand * room);
  void bits(layer, "p", glass, 6, { item: "p-shard", cone: TAU, speed: 120, life: 0.5, gravity: 40, radius: 0.5 * W, size: 1 });
  void bits(layer, "p", glass, 7, { item: "p-spark", cone: TAU, speed: 130, life: 0.55, gravity: -20, radius: 0.55 * W, size: 1 });
  fireBeats();
  await over(layer, 0.4, (t) => {
    const u = ease.out(t);
    const pos = mix(glass, end, u);
    const s = (0.45 + 0.55 * Math.min(1, t * 3)) * 0.85;
    const a = Math.min(1, t * 6) * (1 - clamp((t - 0.62) / 0.38, 0, 1));
    pose(card, pos, 0.1 * u * hand, s, a);
    // streak behind: its head (top of the piece) rides on the card, its tail trails toward the mirror
    const tp = shift(pos, 0, -hand * 0.5 * trail.h * 0.55);
    pose(trail, tp, 0, 0.55, a * 0.7, hand > 0 ? 0.55 : -0.55);
    pose(trailHot, tp, 0, 0.55, a * 0.25, hand > 0 ? 0.55 : -0.55);
    pose(swirl, glass, -(0.22 + t) * 3, 0.72 + 0.08 * t, 0.75 * (1 - ease.in(t)));
    pose(mirror, place(mirrorAt()), 0, 1, 1 - clamp((t - 0.5) / 0.5, 0, 1));
    pose(auraM, glass, 0, 1.1 * (1 + 0.03 * Math.sin(t * 20 + 4)), 0.3 * (1 - clamp((t - 0.4) / 0.6, 0, 1)));
    pose(auraC, pos, 0, 1.1 * s * (1 + 0.03 * Math.sin(t * 24)), a * (0.28 + 0.04 * Math.sin(t * 24)));
    cardGhosts.forEach((g, k) => {
      const gu = ease.out(Math.max(0, t - 0.07 * (k + 1)));
      pose(g, mix(glass, end, gu), 0.1 * gu * hand, s * (1 - 0.05 * (k + 1)), a * [0.35, 0.2, 0.1][k] * Math.min(1, t * 8));
    });
  });
  drop(swirl, mirror, card, trail, trailHot, auraM, auraC, ...cardGhosts);
  lastP = { at: Date.now(), x: start.x, y: start.y };
  await wait(layer, 0.05);
};

/** Pieces of Q (kit scale: ~130 kit px = 1 W). */
const GQ = 0.92; // paw, ghost paw (q-2 page, fresh pale-lilac paint)
const GR_RING = 1.3; // star ring (the painted ring is 1.7 W with its halo; the mockup ring reads ~1.6 W)
const GF = 0.8; // cast flare on her card

/** Q Hex Palm (1 enemy, magic damage, MEDIUM): the skill text names no travel, so nothing leaves her card but a short cast flare on
 * her centre; the paw sigil appears ABOVE the target and stamps down on it (two ghost paws behind), ring of stars, shock flash,
 * sparkles, jolt, then everything fades. The target is read when the hop plays. */
const hexPalm = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  for (const [i, h] of hopsOf(ctx).entries()) {
    if (h.kind !== "damage") { ctx.onBeat?.(i); continue; }
    const start = centreOf(ctx, h.from);
    const c = centreOf(ctx, h.to);
    const dir = dist(start, c) > 1 ? angleOf(start, c) : -Math.PI / 2;
    const up = start.y >= c.y ? 1 : -1; // toward the caster's side of the target card (the mockup ghosts stand above the card)
    const pawAt = inside(c, 0.55 * W, 0.55 * W);
    const ringAt = inside(shift(c, 0, up * 0.08 * W), 0.8 * W, 0.8 * W);
    const cast = spr(layer, "q", "q-flash", 1);
    const ghosts = [0, 1].map(() => spr(layer, "q", "q-ghost2"));
    const ring = spr(layer, "q", "q-ring");
    const paw = spr(layer, "q", "q-paw2");
    // 1. cast: a violet flare on her card centre (0.18 s); a faint ghost paw gathers above the target
    const hover = shift(pawAt, 0, up * 0.55 * W);
    await over(layer, 0.18, (t) => {
      pose(cast, start, t, GF * (0.45 + 0.35 * Math.sin(Math.PI * t)), Math.sin(Math.PI * Math.min(1, t * 1.1)) * 0.85);
      pose(ghosts[1], hover, 0, GQ * (1.2 + 0.2 * t), 0.45 * ease.out(t));
    });
    drop(cast);
    // 2. the paw stamps: from 1.4x, faint, above the card toward the caster, down to the centre in 0.14 s (ease-in), 2 ghost paws behind
    await over(layer, 0.14, (t) => {
      const u = ease.in(t);
      const s = GQ * (1.4 - 0.4 * u);
      pose(paw, mix(hover, pawAt, u), 0, s, (0.35 + 0.65 * u) * 0.85);
      ghosts.forEach((g, k) => {
        const gu = Math.max(0, u - 0.3 * (k + 1));
        pose(g, mix(hover, pawAt, gu), 0, GQ * (1.4 - 0.4 * gu), 0.55 * 0.6 ** k * (1 - 0.5 * u));
      });
    });
    // 3. contact: the star ring blooms round the card, shock flash strip, sparkles; hit-stop; jolt
    const flashAt = inside(c, 0.6 * W, 0.6 * W);
    void strip(layer, "q", "q-flash", flashAt, { scale: 0.3, secs: 0.4, hot: 0 });
    void bits(layer, "q", flashAt, 8, { item: "q-bits", cone: TAU, speed: 150, life: 0.5, gravity: 30, radius: 10, size: 0.8 });
    void over(layer, 0.18, (t) => pose(ring, ringAt, 0, GR_RING * (0.75 + 0.25 * ease.out(t)), Math.min(1, t * 6)));
    pose(paw, pawAt, 0, GQ, 0.85); // ~0.85: additive above that fuses the five pads on a bright card
    ghosts.forEach((g, k) => pose(g, shift(pawAt, 0, up * (0.55 + 0.45 * k) * W), 0, GQ * (1.0 - 0.08 * k), 0.6 * 0.7 ** k));
    await wait(layer, 0.1); // hit-stop
    ctx.onBeat?.(i);
    joltCard(layer, h.to, 6, dir);
    // 4. hold a beat, then paw, ghosts and ring fade (~0.25 s)
    await over(layer, 0.45, (t) => {
      const f = 1 - ease.in(clamp((t - 0.4) / 0.6, 0, 1));
      pose(ring, ringAt, 0, GR_RING, f);
      pose(paw, pawAt, 0, GQ, 0.85 * f);
      ghosts.forEach((g, k) => pose(g, shift(pawAt, 0, up * (0.55 + 0.45 * k + 0.1 * t) * W), 0, GQ * (1.0 - 0.08 * k), 0.6 * 0.7 ** k * (1 - ease.out(t))));
    });
    drop(paw, ring, ...ghosts);
  }
  await wait(layer, 0.1);
};

/** A few UPRIGHT painted pluses rise from her card to the sides (never rotated, so they never read as X; kept off the HP number in the middle). */
const pluses = (layer: Layer, at: Pt, n: number): Promise<void> => {
  const ps = Array.from({ length: n }, (_, i) => ({
    p: spr(layer, "e", "e-plus", 3, true),
    x: (i % 2 ? 1 : -1) * (0.58 + 0.1 * (i >> 1)) * W, // around the mirror, off its face and off the HP / heal number
    y0: (-0.15 + 0.12 * (i >> 1)) * W,
    d: 0.14 * i,
    s: 0.26, // ~0.12 W each
  }));
  return over(layer, 0.9 + 0.14 * n, (t) => {
    const sec = t * (0.9 + 0.14 * n);
    ps.forEach(({ p, x, y0, d, s }) => {
      const k = clamp((sec - d) / 0.9, 0, 1);
      pose(p, { x: at.x + x, y: at.y + y0 + 0.5 * W * ease.out(k) }, 0, s, sec < d ? 0 : Math.sin(Math.PI * Math.min(1, k * 1.1)) ** 0.7);
    });
  }).then(() => drop(...ps.map((q) => q.p)));
};

/** E stream: the painted length of e-flow spans 1.05 x the centre distance (its top end sinks under the mirror, its bottom end into the burst). */
const E_LEN = 1.05;

/** E Mirror Feast (opposite foe, magic damage + heal from the damage dealt): the calm mirror (vortex on its glass) opens on her card
 * centre with a flare BEHIND it; the foe's card is hit; a fresh painted violet stream (e-3 `e-flow`) fades and swells in between the
 * foe and the mirror while a bright head and motes run up it into the glass (a drain flows TO the drainer); the life returns (pluses
 * only when a heal hop exists). Nothing is revealed by a fill or mask. The target is read when each hop plays. */
const mirrorFeast = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const hops = hopsOf(ctx);
  const start = centreOf(ctx, ctx.from);
  // creation order = draw order: flare and bloom behind, then the stream (its top end hides under the glass), then the mirror, then the vortex in the glass
  const flare = spr(layer, "e", "e-burst", 1);
  const aura = spr(layer, "e", "e-burst", 2, true);
  const stream = spr(layer, "e", "e-flow");
  const head = spr(layer, "e", "e-burst", 1, true);
  const mirror = spr(layer, "e", "e-mirror");
  const vortex = spr(layer, "e", "e-vortex", 0, true);
  const MS = 1.7; // the mirror reads ~1.9 W tall in fx-e.png
  const dy = -0.12 * mirror.h * MS; // the glass (0.12 of the height above the sprite centre) sits on her card centre
  const place = (s: number): Pt => shift(start, 0, dy * s);
  let spin = 0;
  const showMirror = (s: number, a: number, vs = 1): void => {
    pose(mirror, place(s), 0, s * MS, a);
    pose(vortex, start, spin, 0.4 * s * vs * MS, a * 0.95, 0.62 * s * vs * MS);
    pose(aura, start, 0, 1.25 * s * (1 + 0.04 * Math.sin(spin * 5)), a * 0.45);
  };
  // 1. the mirror opens on her centre (0.24 s), flare behind it
  void over(layer, 0.3, (t) => pose(flare, start, t * 2, 0.7 + 0.4 * t, Math.sin(Math.PI * Math.min(1, t * 1.2)) * 0.9)).then(() => drop(flare));
  await over(layer, 0.24, (t) => {
    spin += 0.12;
    showMirror(0.6 + 0.4 * ease.out(t), Math.min(1, t * 4));
  });
  let foe: Pt | null = null;
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    if (h.kind === "damage") {
      // 2. the foe's card (read NOW) is struck; the stream swells in between it and the mirror, a bright head runs up into the glass
      const t0 = centreOf(ctx, h.to);
      foe = t0;
      const dir = dist(start, t0) > 1 ? angleOf(start, t0) : -Math.PI / 2;
      void strip(layer, "e", "e-burst", inside(t0, 0.5 * W, 0.5 * W), { scale: 1.0, secs: 0.45, hot: 0 });
      void bits(layer, "e", inside(t0, 0.5 * W, 0.5 * W), 6, { item: "e-mote", cone: TAU, speed: 110, life: 0.5, gravity: -50, radius: 10, size: 0.9 });
      await wait(layer, 0.07); // hit-stop
      ctx.onBeat?.(i);
      joltCard(layer, h.to, 6, dir);
      let motes = 0;
      await over(layer, 0.34, (t) => {
        spin += 0.12;
        const r = ease.out(t);
        span(stream, start, t0, E_LEN, 1, Math.min(1, t * 4), 0.55 + 0.45 * r);
        pose(head, mix(t0, start, ease.inOut(t)), t * 3, 0.42, Math.sin(Math.PI * t) * 0.8);
        showMirror(1, 1, 1 + 0.08 * Math.sin(t * 9));
        if (t > 0.2 * (motes + 1) && motes < 4) {
          // motes drift up along the stream toward the mirror
          const at = mix(t0, start, 0.2 + 0.2 * motes);
          void bits(layer, "e", at, 2, { item: "e-mote", dir: angleOf(t0, start), cone: 1.0, speed: 70, life: 0.5, gravity: 0, radius: 8, size: 0.8 });
          motes++;
        }
      });
      pose(head, start, 0, 0.42, 0);
    } else if (h.kind === "heal") {
      // 3. the life returns: pluses rise on her card (only here, where the engine heals)
      void pluses(layer, start, 4);
      ctx.onBeat?.(i);
      await wait(layer, 0.5);
    } else ctx.onBeat?.(i);
  }
  // 4. the stream thins and fades, the mirror fades
  await over(layer, 0.3, (t) => {
    spin += 0.1;
    if (foe) span(stream, start, foe, E_LEN, 1, 1 - ease.in(t), 1 - 0.3 * t);
    showMirror(1 + 0.05 * t, 1 - ease.in(t));
  });
  drop(mirror, vortex, aura, stream, head);
};

/** Pieces of R (kit scale). */
const GR_STAR = 0.8; // flare scale (r-3 `r-flare`, fresh paint)
const GR_SWIRL = 0.8;
const GR_CARD = 0.85; // the Copycat card is ~0.85 W tall
const TILT = 0.52; // the card turns tilted ~30 degrees in-plane like the diamond of fx-r.png
/** R loops: the painted figure-eight spans 1.7 x the centre distance (fx-r.png: ~600 px tall for 360 px between the two cards). */
const R_LEN = 1.7;

/** R Copycat (intro only; source = the opposite foe, no damage of its own): a swirl and star gather on her card; the fresh painted
 * gold/violet figure-eight (r-3 `r-loops`) swells in place around her card and the foe's (alpha + scale, nothing thrown); a star flare
 * blooms on the foe (the copied card) and one on her; the Copycat card appears in the crossing between them, turns 0 -> 45 -> 80 ->
 * 45 -> 0 in place and fades. Nothing travels: the text names none. The copied R is played by match-fx.ts afterwards, recoloured. */
const copycat = async (ctx: VfxCtx): Promise<void> => {
  const { layer, from } = ctx;
  // the card is copied from the event's target; played alone (gallery) the opposite lane stands in
  let foe: Pt | undefined = ctx.to[0];
  if (!foe) {
    const nearest = (row: Pt[]): { i: number; d: number } => row.reduce((b, p, i) => (dist(p, from) < b.d ? { i, d: dist(p, from) } : b), { i: -1, d: 1e9 });
    const inAlly = nearest(ctx.rows.ally);
    const inFoe = nearest(ctx.rows.foe);
    foe = inAlly.d <= inFoe.d ? ctx.rows.foe[inAlly.i] : ctx.rows.ally[inFoe.i];
  }
  if (!foe) return;
  const start = centreOf(ctx, from);
  const end = centreOf(ctx, foe);
  const mid = mix(start, end, 0.5);
  // creation order = draw order: loops and swirl behind, then the flares, then the card's bloom, then the card faces
  const loops = spr(layer, "r", "r-loops");
  const swirl = spr(layer, "r", "r-swirl", 0, true);
  const star = spr(layer, "r", "r-star", 0, true);
  const big = spr(layer, "r", "r-flare");
  const bigHome = spr(layer, "r", "r-flare");
  const cardAura = spr(layer, "e", "e-burst", 2, true);
  const faces = ["r-c0", "r-c45", "r-c45", "r-c0"].map((n) => spr(layer, "r", n));
  const hide = (p: Piece): void => pose(p, { x: 0, y: -4000 }, 0, 1, 0);
  const loopsAt = (k: number, a: number, wob = 0): void => span(loops, start, end, R_LEN * k, 1, a, 1, 0.5 + wob);
  // 1. gather (0.25 s): the swirl turns on her card with the small star in its eye
  await over(layer, 0.25, (t) => {
    const e = ease.out(t);
    pose(swirl, start, -t * 4, GR_SWIRL * (0.5 + 0.5 * e), Math.min(1, t * 5) * 0.95);
    pose(star, start, t * 2, GR_STAR * 0.55 * (0.4 + 0.6 * e), Math.min(1, t * 6));
  });
  // 2. the figure-eight swells in place round both cards (0.32 s: alpha + scale), the flare blooms on the foe's card (the card being copied)
  await over(layer, 0.32, (t) => {
    const e = ease.out(t);
    loopsAt(0.82 + 0.18 * e, Math.min(1, t * 3.5));
    pose(swirl, start, -(0.25 + t) * 4, GR_SWIRL * (1 + 0.1 * t), 0.95 * (1 - t));
    pose(star, start, (0.25 + t) * 2, GR_STAR * 0.55, 1 - 0.6 * t);
    const b = clamp((t - 0.35) / 0.65, 0, 1);
    pose(big, inside(end, 0.75 * W, 0.75 * W), t * 0.5, GR_STAR * (0.55 + 0.5 * ease.out(b)), Math.min(1, b * 4));
  });
  void bits(layer, "r", inside(end, 0.75 * W, 0.75 * W), 8, { item: "r-bits", cone: TAU, speed: 150, life: 0.5, gravity: 30, radius: 12, size: 0.9 });
  await wait(layer, 0.1); // the catch holds a beat (no damage: no jolt)
  // 3. the Copycat card appears in the crossing between the two cards and turns in place 0 -> 45 -> 80 -> 45 -> 0; her flare blooms
  void bits(layer, "r", inside(start, 0.85 * W, 0.85 * W), 8, { item: "r-bits", cone: TAU, speed: 150, life: 0.5, gravity: 30, radius: 12, size: 0.9 });
  await over(layer, 0.5, (t) => {
    const grow = 0.6 + 0.4 * ease.out(Math.min(1, t * 3));
    const k = clamp(Math.floor(t * 4), 0, 3);
    faces.forEach((f, i) => (i === k ? pose(f, mid, TILT, GR_CARD * grow * (k >= 2 ? -1 : 1), Math.min(1, t * 6), GR_CARD * grow) : hide(f)));
    pose(cardAura, mid, 0, 1.25 * grow * (1 + 0.04 * Math.sin(t * 26)), 0.42 + 0.06 * Math.sin(t * 26));
    loopsAt(1 + 0.03 * t, 1, 0.01 * Math.sin(t * 6));
    pose(big, inside(end, 0.75 * W, 0.75 * W), (0.32 + t) * 0.5, GR_STAR * 1.05, 1 - ease.in(clamp((t - 0.3) / 0.7, 0, 1)));
    const e = ease.out(Math.min(1, t * 2.5));
    pose(bigHome, inside(start, 0.85 * W, 0.85 * W), t * 0.4, GR_STAR * (0.6 + 0.45 * e), Math.min(1, t * 5));
    pose(star, start, 0, GR_STAR * 0.55, 0.4 * (1 - t));
  });
  // 4. dissipation (0.35 s): card, flares and loops fade where they are
  await over(layer, 0.35, (t) => {
    const f = 1 - ease.in(t);
    pose(faces[3], mid, TILT, -GR_CARD, f);
    pose(cardAura, mid, 0, 1.25, 0.45 * f);
    pose(bigHome, inside(start, 0.85 * W, 0.85 * W), (0.5 + t) * 0.4, GR_STAR * 1.05, f);
    loopsAt(1.03 + 0.03 * t, f);
  });
  drop(loops, swirl, star, big, bigHome, cardAura, ...faces);
  await wait(layer, 0.06);
  // No onBeat: the copied R owns its targets, damage/heal/shield beats and movement.
};

defineVariant("mirri-vc", "mirri", "Concept: painted sprite sheets (star motes, paw sigil, mirror, Copycat card and loops) v7 mirri-build-v7.2", () => {
  KIT.loadSheets();
  loadFxEffects();
  registerSkillVfx(basicKey("mirri"), basic, "Đánh thường");
  registerSkillVfx(skillKey("mirri", "p"), wishingGlass, "Gương Ước (P)");
  registerSkillVfx(skillKey("mirri", "q"), hexPalm, "Chưởng Phép (Q)");
  registerSkillVfx(skillKey("mirri", "e"), mirrorFeast, "Yến Gương (E)");
  registerSkillVfx(skillKey("mirri", "r"), copycat, "Copycat (R)");
  registerSkillVfx("mirri_wish", wishingGlass, "Nhận lá Copycat (P)");
  registerSkillVfx("mirri_copy", copycat, "Sao chép chiêu cuối đối diện (R)");
});

