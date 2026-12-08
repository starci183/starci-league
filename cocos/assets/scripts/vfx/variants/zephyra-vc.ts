// Variant "zephyra-vc" ("concept", owner 2026-12-02): the locked VFX concept (.claude/concepts/vfx/look.md, split.md), split table
// art/style-test/heroes/zephyra/vfx/v-concept/split.md. Zephyra is a gale-sylph SUPPORT (shield specialist): her skills deal no
// damage, so nothing here is a blast. What is painted (resources/vfx/zephyra-vc/, greyscale, tinted in code by gradient-map ramps
// from the icons: mint, sky-cyan, a little cream): `feather` (the big white feather of the P icon), `leaf` (the small leaf-feather
// flakes drifting in the Q/E icons), `wing` (one wing of the R icon). What is code: the AIR (the new shared module fx/wind.ts:
// `windStreaks` gusts that carry a feather, `windSwirl` ribbons that close round the card like the icons' canopy, `warp` UV
// ripples on the painted feather and wings), the LIGHT (fx/light.ts glow and flash, fx/shine.ts sweep on the wing) and the MOTION
// (fx/motion.ts ghosts on the thrown feather, a gentle jolt of the card).
// Three beats, once, nothing stays: gather (feather forms at her hand) -> HIT (gust arrives, the swirl closes round the ally,
// white flash: the biggest frame) -> soft fade. The shield amount and icon belong to the board. Same registered keys as zephyra-v1.
import { frameOf } from "../../ui/kit";
import { angleOf, dist } from "../particles";
import { clamp, ease, mix, over, polar, shift, TAU, UP, wait } from "../helpers";
import { flash, glow } from "../fx/light";
import { gradientMap } from "../fx/gradient";
import { motionTrail } from "../fx/motion";
import { preloadShine, shine } from "../fx/shine";
import { warp, windStreaks, windSwirl } from "../fx/wind";
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import { defineReactions } from "../reactions";
import { boardCardAt } from "../swap";
import type { Hop, Pt, VfxCtx } from "../types";
import { drop, hash, piece, pose, preload, ramp, type Layer, type Piece } from "./malus-common";
import { defineVariant } from "./index";

const V = "vfx/zephyra-vc";
const S = (n: string): string => `${V}/${n}`;
/** Any soft white radial texture. */
const GLOWG = "vfx/malus/glowg";
const PIECES = ["feather", "leaf", "wing"].map(S);
/** Heading of each painted piece as drawn: tip up-right (radians, y up). Rotating by `dir - HEAD` points it along `dir`. */
const HEAD: Record<string, number> = { feather: 0.655, leaf: 0.72, wing: 0 };

/** Mint wind: the jade-white of the P/Q/R icons (dark teal -> mint -> pale mint -> white). */
const MINT = ["#0c4f4c", "#2fb59a", "#92e8d2", "#e4fff6", "#ffffff"];
const MINT_N: number[] = [0x0c4f4c, 0x2fb59a, 0x92e8d2, 0xe4fff6, 0xffffff];
/** Sky-cyan wind: the bluer currents of the P icon. */
const SKY = ["#0d4a6c", "#3ba8d2", "#a6e4f6", "#ecfdff", "#ffffff"];
/** The cream-gold glow at the heart of the E and R icons. */
const CREAM = ["#7a6420", "#e8c860", "#fff0b0", "#fffbe6", "#ffffff"];
/** Dark teal rim under the painted pieces: darker than the bright board, so the pale feather pops. */
const RIM = 0x0b4a46;

// ---- pieces ----

/** One painted feather-like piece with its code light: a glow behind, a dark rim, the tinted body, a hot additive copy. */
interface Plume {
  name: string;
  glow: Piece;
  rim: Piece;
  body: Piece;
  hot: Piece;
  wind: ReturnType<typeof warp>;
}

const plume = (layer: Layer, name: "feather" | "leaf" | "wing", w: number, ramps: string[] = MINT, flutter = 1): Plume => {
  const nums = ramps.map((h) => parseInt(h.replace("#", ""), 16));
  const glowP = piece(layer, GLOWG, w * 1.7, true);
  gradientMap(glowP.sprite, nums, true, 1);
  const rim = piece(layer, S(name), w, false);
  rim.sprite.color = rim.sprite.color.clone().set((RIM >> 16) & 255, (RIM >> 8) & 255, RIM & 255, 255);
  const body = piece(layer, S(name), w, false);
  const wind = warp(body.sprite, { ramp: ramps, strength: flutter, gain: 1.15, additive: false });
  const hot = piece(layer, S(name), w, true);
  gradientMap(hot.sprite, [0x000000, nums[2], nums[3], nums[4], nums[4]], true, 1);
  return { name, glow: glowP, rim, body, hot, wind };
};

/** Places a plume by its centre, tip along `dir` (radians). `heat` = the hot copy, `lit` = the glow behind, `secs` = wind clock. */
const place = (p: Plume, at: Pt, dir: number, s: number, a: number, heat = 0, lit = 0.5, secs = 0, bend = 1, flipX = 1): void => {
  const rot = dir - HEAD[p.name] * flipX;
  pose(p.glow, at, 0, s, a * lit);
  pose(p.rim, shift(at, 0, -2), rot, s * 1.07 * flipX, a * 0.5, s * 1.07);
  pose(p.body, at, rot, s * flipX, a, s);
  pose(p.hot, at, rot, s * flipX, a * heat * 0.55, s);
  p.wind.set(secs, bend);
};

const dropP = (...ps: Plume[]): void => ps.forEach((p) => { p.wind.done(); drop(p.glow, p.rim, p.body, p.hot); });

// ---- shared air and light ----

/** A gust a -> b that carries a thing: head runs in `secs`, then the whole gust holds a moment and fades over `tail`. */
const gust = (layer: Layer, a: Pt, b: Pt, secs: number, o: { width?: number; count?: number; length?: number; ramp?: string[]; bow?: number; tail?: number }): Promise<void> => {
  const dir = angleOf(a, b);
  const bowPt = polar(mix(a, b, 0.5), dir + UP, o.bow ?? 0);
  const g = windStreaks(layer, [a, bowPt, b], { ramp: o.ramp ?? MINT, width: o.width ?? 50, count: o.count ?? 7, length: o.length ?? 1, speed: 1.4, strength: 1 });
  const tail = o.tail ?? 0.2;
  let clock = 0;
  return over(layer, secs, (t) => {
    clock = t * secs;
    const u = ease.out(t);
    g.set(u, Math.max(0, u - 0.55), clock, Math.min(1, t * 6));
  }).then(() => over(layer, tail, (t) => g.set(1, t * 0.7, clock + t * tail, 1 - t))).then(() => g.done());
};

/** A card jolt: tiny, along `dir` (a shield seals softly, it does not hit). */
const jolt = (layer: Layer, at: Pt, dir: number, px: number): void => {
  const card = boardCardAt(layer, at);
  if (!card) return;
  const base = { x: card.position.x, y: card.position.y };
  void over(layer, 0.2, (t) => {
    const m = Math.sin(t * 30) * px * (1 - t) ** 2;
    if (card.isValid) card.setPosition(base.x + Math.cos(dir) * m, base.y + Math.sin(dir) * m);
  }).then(() => { if (card.isValid) card.setPosition(base.x, base.y); });
};

/** A few leaf-feather flakes circling out of `at` along the swirl and fading (compact: they never leave the card). */
const flakes = (layer: Layer, at: Pt, n: number, reach: number, size: number, secs: number, turn = 1): Promise<void> => {
  const seed = Math.random() * 100;
  const ps = Array.from({ length: n }, (_, i) => ({
    p: plume(layer, "leaf", size * (0.8 + 0.5 * hash(seed, i)), MINT, 0.6),
    a: (i / n) * TAU + hash(seed, i, 3),
    r: reach * (0.7 + 0.35 * hash(seed, i, 5)),
    k: 0.7 + 0.6 * hash(seed, i, 7),
  }));
  return over(layer, secs, (t) => {
    ps.forEach(({ p, a, r, k }) => {
      const ang = a + turn * k * ease.out(t) * 1.8;
      const rad = r * (0.35 + 0.65 * ease.out(t));
      const c = polar(at, ang, rad);
      place(p, c, ang + Math.PI / 2 * turn, 0.55 + 0.25 * (1 - t), 1 - ramp(t, 0.4, 1), 0.4 * (1 - t), 0.3, t * secs);
    });
  }).then(() => dropP(...ps.map(({ p }) => p)));
};

/**
 * The shield seal on a card: ribbons of wind spiral in and close round it (the Q/E/R icons' canopy), a white flash at the
 * closing (the HIT), a soft light behind, a gentle jolt. Resolves at the flash so the caller can fire its beat.
 */
const seal = async (ctx: VfxCtx, at: Pt, from: Pt, o: { k?: number; secs?: number; arms?: number; hole?: number; aspect?: number; ramp?: string[]; rays?: number; flakes?: number; beat?: () => void }): Promise<void> => {
  const layer = ctx.layer;
  const k = o.k ?? 1;
  const secs = o.secs ?? 0.2;
  const rp = o.ramp ?? MINT;
  const sw = windSwirl(layer, at, { ramp: rp, radius: 84 * k, aspect: o.aspect ?? 1.12, arms: o.arms ?? 4, hole: o.hole ?? 0.34, twist: 1.1, length: 1, speed: 1.2, strength: 1 });
  const aura = glow(layer, at, { ramp: rp, radius: 96 * k, core: 0.3, soft: 0.8, intensity: 0.8 });
  let clock = 0;
  // gather: the ribbons wind in and tighten
  await over(layer, secs, (t) => {
    clock = t * secs;
    const e = ease.out(t);
    sw.set(e * 0.85, clock, Math.min(1, t * 5));
    aura.set(0.55 * e, 0.8 + 0.2 * e, clock);
  });
  // HIT: closed. Flash (the biggest frame), jolt, the beat; flakes circle out
  void flash(layer, at, { ramp: rp, radius: 118 * k, rays: o.rays ?? 8, rayLen: 0.8, core: 0.4, soft: 0.6, secs: 0.3, intensity: 1 }).play();
  jolt(layer, at, angleOf(from, at), 2.2 * k);
  if (o.flakes) void flakes(layer, at, o.flakes, 62 * k, 40 * k, 0.5);
  o.beat?.();
  await over(layer, 0.34, (t) => {
    clock = secs + t * 0.34;
    sw.set(0.85 + 0.15 * t, clock, 1 - ramp(t, 0.15, 1));
    aura.set(0.9 * (1 - t) ** 1.5, 1 + 0.25 * t, clock);
  });
  sw.done();
  aura.done();
};

/** A short light pulse at `at` while a feather forms (anticipation). */
const gather = (layer: Layer, at: Pt, secs: number, size: number, rp: string[] = MINT): Promise<void> => {
  const g = glow(layer, at, { ramp: rp, radius: 46 * size, core: 0.4, soft: 0.7, intensity: 0.8 });
  return over(layer, secs, (t) => g.set(0.8 * ease.out(t), 0.5 + 0.7 * ease.out(t), t * secs)).then(() => g.done());
};

/** The feather flies a -> b along a gentle arc with a carrying gust and ghosts; resolves at the target. Returns the heading at arrival. */
const carry = async (ctx: VfxCtx, a: Pt, b: Pt, secs: number, w: number, o: { width?: number; count?: number; ramp?: string[]; bow?: number; ghosts?: number } = {}): Promise<void> => {
  const layer = ctx.layer;
  const dir = angleOf(a, b);
  const bow = o.bow ?? Math.min(26, dist(a, b) * 0.12);
  const p = plume(layer, "feather", w, o.ramp ?? MINT, 1);
  const trail = motionTrail(layer, p.body.node, { ramp: MINT_N, ghosts: o.ghosts ?? 2, spacing: w * 0.5, fade: 0.4, streak: 0, stretch: 1, glint: 0.7 });
  void gust(layer, a, b, secs, { width: o.width ?? w * 0.9, count: o.count ?? 6, ramp: o.ramp, bow });
  await over(layer, secs, (t) => {
    const u = ease.inOut(t);
    const base = mix(a, b, u);
    const at = polar(base, dir + UP, Math.sin(Math.PI * u) * bow);
    const prev = polar(mix(a, b, Math.max(0, u - 0.02)), dir + UP, Math.sin(Math.PI * Math.max(0, u - 0.02)) * bow);
    const d = angleOf(prev, at);
    place(p, at, d, 0.55 + 0.45 * Math.min(1, t * 4), Math.min(1, t * 6), 0.3 * t, 0.6, t * secs);
    trail.update(at, d, t);
  });
  trail.done();
  // the feather melts into the arriving seal: a quick brightening and out
  const end = polar(b, dir + UP, 0);
  void over(layer, 0.12, (t) => place(p, end, dir, 1 + 0.2 * t, 1 - t, 1 - t, 1 - t, secs + t * 0.12)).then(() => dropP(p));
};

/** No invented targets, and an explicit empty hop list remains empty. */
const hopsOfZ = (ctx: VfxCtx, kind: Hop["kind"] = "shield"): Hop[] =>
  ctx.hops ?? ctx.to.map((to) => ({ from: ctx.from, to, kind }));

const sameCard = (a: Pt, b: Pt): boolean => dist(a, b) < 20;

// ---- basic: one small feather ----

const basic = async (ctx: VfxCtx): Promise<void> => {
  const hits = hopsOfZ(ctx, "damage");
  const layer = ctx.layer;
  for (let i = 0; i < hits.length; i++) {
    const h = hits[i];
    await gather(layer, h.from, 0.08, 0.7, SKY);
    await carry(ctx, h.from, h.to, 0.2, 40, { width: 24, count: 4, ramp: SKY, ghosts: 2 });
    // HIT (small): a white flash, a couple of leaf flakes thrown back along the line
    void flash(layer, h.to, { ramp: SKY, radius: 52, rays: 5, rayLen: 0.7, core: 0.45, secs: 0.2, intensity: 1 }).play();
    void flakes(layer, h.to, 3, 36, 26, 0.3);
    jolt(layer, h.to, angleOf(h.from, h.to), 3);
    ctx.onBeat?.(i);
    await wait(layer, 0.12);
  }
  await wait(layer, 0.18);
};

// ---- P: the feather relay (Standby gift, or a broken shield handed on) ----

const tailwind = async (ctx: VfxCtx): Promise<void> => {
  const gifts = hopsOfZ(ctx);
  const layer = ctx.layer;
  if (!gifts.length) { await gather(layer, ctx.from, 0.2, 0.8); return; }
  for (let i = 0; i < gifts.length; i++) {
    const h = gifts[i];
    await gather(layer, h.from, 0.1, 0.8);
    if (!sameCard(h.from, h.to)) await carry(ctx, h.from, h.to, 0.22, 52, { width: 30, count: 5 });
    await seal(ctx, h.to, h.from, { k: 0.72, secs: 0.14, arms: 3, rays: 6, flakes: 3, beat: () => ctx.onBeat?.(i) });
  }
  await wait(layer, 0.12);
};

// ---- Q: Gale Burst, a big gust and a wide canopy ----

const galeBurst = async (ctx: VfxCtx): Promise<void> => {
  const gifts = hopsOfZ(ctx);
  const layer = ctx.layer;
  for (let i = 0; i < gifts.length; i++) {
    const h = gifts[i];
    const first = i === 0;
    // gather: leaf flakes are drawn in to her hand
    if (first) {
      void flakes(layer, h.from, 4, 70, 30, 0.2, -1);
      await gather(layer, h.from, 0.18, 1.1, SKY);
    }
    if (!sameCard(h.from, h.to)) await gust(layer, h.from, h.to, first ? 0.22 : 0.12, { width: 100, count: 10, ramp: SKY, bow: 20, tail: 0.14 });
    await seal(ctx, h.to, h.from, { k: 1.22, secs: first ? 0.18 : 0.1, arms: 5, hole: 0.3, aspect: 1.2, ramp: SKY, rays: 10, flakes: 5, beat: () => ctx.onBeat?.(i) });
  }
  await wait(layer, 0.14);
};

// ---- E: Eye of the Storm, quick and tight, a cream heart ----

const eyeOfTheStorm = async (ctx: VfxCtx): Promise<void> => {
  const gifts = hopsOfZ(ctx);
  const layer = ctx.layer;
  for (let i = 0; i < gifts.length; i++) {
    const h = gifts[i];
    if (!sameCard(h.from, h.to)) await gust(layer, h.from, h.to, 0.12, { width: 40, count: 5, bow: 10, tail: 0.1 });
    // the eye: a cream light opens at the heart of the closing ribbons
    const heart = glow(layer, h.to, { ramp: CREAM, radius: 46, core: 0.5, soft: 0.6, intensity: 0.9 });
    void over(layer, 0.5, (t) => heart.set(Math.sin(Math.PI * Math.min(1, t * 1.2)) * 0.9, 0.6 + 0.6 * ease.out(t), t * 0.5)).then(() => heart.done());
    await seal(ctx, h.to, h.from, { k: 0.95, secs: 0.1, arms: 3, hole: 0.46, aspect: 1.05, rays: 6, flakes: 3, beat: () => ctx.onBeat?.(i) });
  }
  await wait(layer, 0.1);
};

// ---- R: Bão Lốc, the wings unfold and a storm seals the whole team ----

const wings = (ctx: VfxCtx, secs: number): Promise<void> => {
  const layer = ctx.layer;
  const at = shift(ctx.from, 0, 6);
  const ws = [-1, 1].map((side) => ({ side, p: plume(layer, "wing", 128, MINT, 1.1) }));
  // a sweep of light crosses the feathers once (fx/shine.ts on the hot copy)
  preloadShine([S("wing")]);
  const sh = ws.map(({ p }) => shine(layer, p.hot.sprite, null, { ramp: CREAM, angle: 60, width: 0.22, sparkle: 0.7, gain: 1.2, additive: true }));
  const core = glow(layer, at, { ramp: CREAM, radius: 64, core: 0.4, soft: 0.7, intensity: 0.85 });
  return over(layer, secs, (t) => {
    const open = ease.out(clamp(t / 0.55, 0, 1));
    const a = Math.min(1, t * 6) * (1 - ramp(t, 0.7, 1));
    ws.forEach(({ side, p }, i) => {
      const c = shift(at, side * (22 + 52 * open), 18 + 22 * open);
      place(p, c, 0, 0.4 + 0.6 * open, a, 0.3 + 0.5 * ramp(t, 0.35, 0.6) * (1 - ramp(t, 0.6, 1)), 0.55, t * secs, 1, -side);
      sh[i].set(ramp(t, 0.2, 0.8), a);
    });
    core.set(0.9 * a, 0.7 + 0.5 * open, t * secs);
  }).then(() => { ws.forEach(({ p }) => dropP(p)); sh.forEach((s) => s.done()); core.done(); });
};

const tempest = async (ctx: VfxCtx): Promise<void> => {
  const gifts = hopsOfZ(ctx);
  const layer = ctx.layer;
  // gather: the wings open over her card (the sweep of light), then the storm leaves her
  const open = wings(ctx, 0.62);
  await wait(layer, 0.3);
  await Promise.all(gifts.map(async (h, i) => {
    await wait(layer, i * 0.06);
    if (!sameCard(h.from, h.to)) await gust(layer, h.from, h.to, 0.18, { width: 56, count: 8, bow: (i % 2 ? -1 : 1) * 14, tail: 0.12 });
    await seal(ctx, h.to, h.from, { k: 1.05, secs: 0.14, arms: 4, hole: 0.34, aspect: 1.12, rays: 8, flakes: 3, beat: () => ctx.onBeat?.(i) });
  }));
  await open;
  await wait(layer, 0.1);
};

defineVariant("zephyra-vc", "zephyra", "Gió khúc concept: lông vũ, dải gió, cánh (fx/wind.ts)", () => {
  preload(PIECES);
  preloadShine(PIECES);
  for (const n of ["feather", "leaf", "wing"]) void frameOf(S(n));
  registerSkillVfx(basicKey("zephyra"), basic, "Đánh thường");
  registerSkillVfx(skillKey("zephyra", "p"), tailwind, "Gió Thuận (P)");
  registerSkillVfx(skillKey("zephyra", "q"), galeBurst, "Gale Burst (Q)");
  registerSkillVfx(skillKey("zephyra", "e"), eyeOfTheStorm, "Mắt Bão (E)");
  registerSkillVfx(skillKey("zephyra", "r"), tempest, "Bão Lốc (R)");
  registerSkillVfx("zephyra_relay", tailwind, "Khiên vỡ · chuyển Gió liền kề");
  registerSkillVfx("zephyra_standby", tailwind, "Đầu lượt · Khiên nhỏ");
  defineReactions({ "zephyra.p": "zephyra_p", "zephyra.relay": "zephyra_relay", "zephyra.standby": "zephyra_standby" });
});
