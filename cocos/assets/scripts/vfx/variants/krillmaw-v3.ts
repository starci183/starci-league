// Krillmaw v3 (owner 2026-12-02, split table art/style-test/heroes/krillmaw/vfx/v3/split.md): the icon objects come alive.
// Painted FULL COLOUR objects (normal blend, never recoloured): bubble (basic shot), head (P), acidbubble (Q), claw (E cannon),
// geyser (R column). Painted GREYSCALE pieces (alpha = brightness, white rgb): droplet, fizz; tinted by code from the two-tone
// ocean-blue + sea-green ramps, drawn additively over a darker normal-blend rim. Glow, white-hot core, flash, card jolt, the
// water ribbons and the flowing streams (fx/flow.ts) are code. Three beats per shot: gather -> HIT -> soft fade; nothing stays.
// Same registered keys as krillmaw-v2 (basic, p, q, e, r, krillmaw_splash, krillmaw_hunger).
import { type Graphics } from "cc";
import { frameOf } from "../../ui/kit";
import { angleOf, clamp, dist, ease, lerp, lob, mix, over, polar, shift, TAU, UP, wait } from "../helpers";
import { canvas, col } from "../kit";
import { dissolver } from "../fx/dissolve";
import { flowPath } from "../fx/flow";
import { gradientMap } from "../fx/gradient";
import { waterColumn, waterSplash, waterStream } from "../fx/water";
import { loadFxEffects } from "../fx/materials";
import type { Ramp } from "../fx/ramps";
import { defineReactions, defineStackReactions } from "../reactions";
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import { boardCardAt } from "../swap";
import type { Hop, Pt, VfxCtx } from "../types";
import { drop, hash, piece, pose, preload, ramp, type Piece } from "./malus-common";
import { defineVariant } from "./index";

type Layer = VfxCtx["layer"];
type Sprite3 = "bubble" | "acidbubble" | "head" | "claw" | "geyser" | "droplet" | "fizz";
const ROOT = "vfx/krillmaw-v3";
const ALL: Sprite3[] = ["bubble", "acidbubble", "head", "claw", "geyser", "droplet", "fizz"];
const aspect = new Map<Sprite3, number>();
let artReady: Promise<void> = Promise.resolve();

// The icons' two-tone water: ocean blue + sea green, white-hot crest; lime acid for Q.
const BLUE = 0x2b9ff0;
const BLUE_DEEP = 0x0a3a78;
const GREEN = 0x36e08e;
const GREEN_DEEP = 0x0b5a3c;
const CORE = 0xf2fffc;
const LIME = 0xa6f24c;
const LIME_DEEP = 0x2c6a16;
/** Deep blue -> ocean blue -> sea green -> mint -> white (the streams' gradient map). */
const SEA: Ramp = [0x062a50, 0x1a74d0, 0x2cc8a0, 0xb4ffe0, 0xffffff];
/** The water shader's ramps (dark -> light): ocean blue body, sea green highlights, white foam; lime acid for Q. */
const KRILL_WATER = ["#0a3a78", "#1f6fd1", "#3fe0a8", "#b8ffe6", "#ffffff"];
const ACID_WATER = ["#1a4a0e", "#4aa828", "#a6f24c", "#e6ffb0", "#ffffff"];
const GREEN_GLOW: Ramp = [0x05301c, 0x14905a, 0x3fe08f, 0xc4ffe0, 0xffffff];
const BLUE_GLOW: Ramp = [0x041c3a, 0x0f5aa8, 0x2fa8f0, 0xb0ecff, 0xffffff];
const ACID_GLOW: Ramp = [0x0d2a0a, 0x3c9a22, 0x9cf04a, 0xecffb4, 0xffffff];

const damageHops = (ctx: VfxCtx): Hop[] => ctx.hops ?? ctx.to.map((to) => ({ from: ctx.from, to, kind: "damage" }));

/** A painted object `w` px wide at its painted aspect (normal blend unless `additive`). */
const obj = (layer: Layer, name: Sprite3, w: number, additive = false): Piece =>
  piece(layer, `${ROOT}/${name}`, w, additive, w * (aspect.get(name) ?? 1));

/** A soft code glow (shared greyscale glow coloured by a ramp, additive). */
const glow = (layer: Layer, w: number, tone: Ramp): Piece => {
  const p = piece(layer, "vfx/malus/glowg", w, true, w);
  gradientMap(p.sprite, tone, true);
  return p;
};

// ---- code light: white flash on a card and the jolt ----

/** White-hot flash over the card (rounded, card-sized), then a soft tinted bloom. */
const cardFlash = (layer: Layer, at: Pt, tint: number, k = 1): void => {
  const c = canvas(layer);
  void over(layer, 0.2, (t) => {
    c.g.clear();
    const a = (1 - t) ** 2;
    c.g.fillColor = col(0xffffff, 0.85 * a * Math.min(1, k));
    c.g.roundRect(at.x - 72 * k, at.y - 92 * k, 144 * k, 184 * k, 14);
    c.g.fill();
    c.g.fillColor = col(tint, 0.35 * a);
    c.g.roundRect(at.x - 90 * k, at.y - 110 * k, 180 * k, 220 * k, 22);
    c.g.fill();
  }).then(() => c.done());
};

/** The card under `at` jolts along `dir` (radians) and settles; `up` lifts it instead (R). */
const jolt = (layer: Layer, at: Pt, dir: number, k = 1, secs = 0.22): void => {
  const card = boardCardAt(layer, at);
  if (!card) return;
  const base = { x: card.position.x, y: card.position.y };
  void over(layer, secs, (t) => {
    const push = Math.sin(t * Math.PI * 3.2) * 10 * k * (1 - t) ** 1.6;
    if (card.isValid) card.setPosition(base.x + Math.cos(dir) * push, base.y + Math.sin(dir) * push);
  }).then(() => { if (card.isValid) card.setPosition(base.x, base.y); });
};

// ---- droplets: greyscale piece tinted blue / green by code, additive over a darker rim copy ----

interface Drop { core: Piece; rim: Piece }
const DROP_COLS = [BLUE, GREEN];
const DROP_SCALE = 1.7;
const makeDrop = (layer: Layer, w0: number, tintCol: number, rimCol: number): Drop => {
  const w = w0 * DROP_SCALE;
  const rim = obj(layer, "droplet", w * 1.15);
  rim.sprite.color = col(rimCol, 1);
  const core = obj(layer, "droplet", w, true);
  core.sprite.color = col(tintCol, 1);
  return { core, rim };
};
/** The droplet's round end leads: the painted tip points up, so it is rotated to trail behind `dir`. */
const poseDrop = (d: Drop, at: Pt, dir: number, s: number, a: number): void => {
  const rot = dir + Math.PI / 2;
  pose(d.rim, at, rot, s, a * 0.3);
  pose(d.core, at, rot, s, a);
};

/** Droplets bursting out of `at` (fan `spread` around `dir`, or all round), arcing down under gravity, fading. */
const splash = (layer: Layer, at: Pt, n: number, o: { dir?: number; spread?: number; dist?: [number, number]; size?: [number, number]; secs?: number; cols?: number[]; rim?: number; gravity?: number } = {}): Promise<void> => {
  const seed = Math.random() * 100;
  const cols = o.cols ?? DROP_COLS;
  const [d0, d1] = o.dist ?? [60, 130];
  const [s0, s1] = o.size ?? [12, 22];
  const g = o.gravity ?? 150;
  const ds = Array.from({ length: n }, (_, i) => {
    const r = hash(seed, i);
    const a = o.dir === undefined ? (i / n) * TAU + r * 0.6 : o.dir + (r - 0.5) * (o.spread ?? 1.6);
    const d = lerp(d0, d1, hash(seed, i, 2));
    const w = lerp(s0, s1, hash(seed, i, 3));
    return { a, d, w, drop: makeDrop(layer, w, cols[i % cols.length], i % 2 ? GREEN_DEEP : (o.rim ?? BLUE_DEEP)) };
  });
  return over(layer, o.secs ?? 0.5, (t) => {
    for (const s of ds) {
      const k = ease.out(t);
      const p = shift(polar(at, s.a, 18 + s.d * k), 0, -g * t * t);
      // velocity direction (outward, then bending down)
      const v = { x: Math.cos(s.a) * s.d * 3 * (1 - t) ** 2, y: Math.sin(s.a) * s.d * 3 * (1 - t) ** 2 - 2 * g * t };
      poseDrop(s.drop, p, Math.atan2(v.y, v.x), 1 - 0.35 * t, Math.min(1, t * 8) * (1 - ramp(t, 0.55, 1)));
    }
  }).then(() => ds.forEach((s) => drop(s.drop.core, s.drop.rim)));
};

/** Small droplets pulled IN to `at` from a ring (the gather), tinted two-tone. */
const suck = (layer: Layer, at: Pt, n: number, radius: number, secs: number, cols = DROP_COLS): Promise<void> => {
  const seed = Math.random() * 100;
  const ds = Array.from({ length: n }, (_, i) => ({
    a: (i / n) * TAU + hash(seed, i) * 0.7,
    r: radius * (0.7 + 0.3 * hash(seed, i, 2)),
    drop: makeDrop(layer, 9 + 6 * hash(seed, i, 3), cols[i % cols.length], i % 2 ? GREEN_DEEP : BLUE_DEEP),
  }));
  return over(layer, secs, (t) => {
    for (const s of ds) {
      const k = ease.in(t);
      const a = s.a + k * 1.4;
      const p = polar(at, a, s.r * (1 - k) + 6);
      poseDrop(s.drop, p, a + Math.PI, 0.6 + 0.6 * (1 - k), Math.min(1, t * 5) * (1 - ramp(t, 0.85, 1)));
    }
  }).then(() => ds.forEach((s) => drop(s.drop.core, s.drop.rim)));
};

// ---- code water ribbons (v2's three-layer water, two-tone) ----

const ribbonFill = (g: Graphics, points: Pt[], width: number, color: number, alpha: number): void => {
  if (alpha <= 0 || width <= 0) return;
  const sides = [-1, 1].map((sign) => points.map((p, i) => {
    const dir = angleOf(points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 1)]);
    const t = i / (points.length - 1);
    return polar(p, dir + UP, width * 0.5 * Math.sin(Math.PI * t) ** 0.6 * sign);
  }));
  const outline = [...sides[0], ...sides[1].reverse()];
  g.fillColor = col(color, alpha);
  g.moveTo(outline[0].x, outline[0].y);
  outline.slice(1).forEach((p) => g.lineTo(p.x, p.y));
  g.close();
  g.fill();
};

/** Two-tone water: a dark rim, a blue body twisted with a green current, an additive white crest. */
const water = (layer: Layer) => {
  const body = canvas(layer, false);
  const light = canvas(layer);
  return {
    clear: (): void => { body.g.clear(); light.g.clear(); },
    draw: (pts: Pt[], width: number, alpha: number, heat = 0.6, phase = 0): void => {
      ribbonFill(body.g, pts, width + 4, BLUE_DEEP, alpha * 0.85);
      ribbonFill(body.g, pts, width, BLUE, alpha * 0.92);
      const twist = pts.map((p, i) => {
        const t = i / (pts.length - 1);
        const dir = angleOf(pts[Math.max(0, i - 1)], pts[Math.min(pts.length - 1, i + 1)]);
        return polar(p, dir + UP, Math.sin(t * TAU * 1.5 + phase) * width * 0.22);
      });
      ribbonFill(light.g, twist, width * 0.55, GREEN, alpha * 0.75);
      ribbonFill(light.g, pts, Math.max(1.5, width * 0.18), CORE, alpha * (0.55 + heat * 0.45));
    },
    done: (): void => { body.done(); light.done(); },
  };
};

const pathPoints = (a: Pt, b: Pt, bow = 0, phase = 0, n = 24): Pt[] => {
  const dir = angleOf(a, b);
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const offset = Math.sin(Math.PI * t) * (bow + Math.sin(t * TAU * 1.5 + phase) * bow * 0.2);
    return polar(mix(a, b, t), dir + UP, offset);
  });
};

// ---- the HIT payoff shared by every damage beat ----

/** HIT: white flash, card jolt along the blow, one compact shader water burst + a short bloom. Painted droplets only without the shader. */
const hitAt = (ctx: VfxCtx, at: Pt, from: Pt, k = 1, tone: Ramp = SEA, cols = DROP_COLS, wr: string[] = KRILL_WATER, bomb = false): void => {
  const { layer } = ctx;
  const dir = angleOf(from, at);
  cardFlash(layer, at, cols[0], bomb ? 0.5 : 0.8 + 0.2 * k);
  jolt(layer, at, dir, bomb ? 0.6 : k);
  const bloom = glow(layer, 220 * k, tone);
  void over(layer, bomb ? 0.22 : 0.3, (t) => pose(bloom, at, 0, 0.6 + 0.6 * ease.out(t), 0.95 * (1 - t) ** 1.5)).then(() => drop(bloom));
  const sp = bomb
    ? waterSplash(layer, at, { ramp: wr, radius: 110, crown: 1.8, droplets: 3, secs: 0.5, foam: 1, glint: 0.9 })
    : waterSplash(layer, at, { ramp: wr, radius: 150 * k, droplets: 3, secs: 0.65, foam: 0.65, glint: 0.7 });
  void sp.play();
  if (bomb) {
    // short white core flash of the bomb going off
    const core = glow(layer, 120, [0xffffff, 0xffffff, 0xf2fffc, 0xb4ffe0, 0xffffff]);
    void over(layer, 0.14, (t) => pose(core, at, 0, 0.5 + 0.8 * ease.out(t), 0.95 * (1 - t) ** 2)).then(() => drop(core));
  }
  if (!sp.shader) void splash(layer, at, Math.round(10 * k), { dir, spread: 2.6, dist: [70 * k, 150 * k], size: [12, 24], secs: 0.5, cols });
};

/** Gather on Krillmaw: a two-tone glow swells while droplets are pulled in. */
const gather = async (layer: Layer, at: Pt, secs: number, radius = 60, tone: Ramp = SEA, cols = DROP_COLS): Promise<void> => {
  const g = glow(layer, 150, tone);
  const pull = suck(layer, at, 8, radius, secs, cols);
  await over(layer, secs, (t) => pose(g, at, 0, 0.4 + 0.5 * ease.in(t), 0.75 * ease.out(t)));
  void over(layer, 0.15, (t) => pose(g, at, 0, 0.9 + 0.3 * t, 0.75 * (1 - t))).then(() => drop(g));
  await pull;
};

// ---- Basic: the water bubble shot ----

const bubbleShot = async (ctx: VfxCtx, h: Hop, beat: number, secs: number): Promise<void> => {
  const { layer } = ctx;
  const b = obj(layer, "bubble", 72);
  const halo = glow(layer, 118, BLUE_GLOW);
  // a water bomb lobbed in a clean arc: no jet, no droplet trail
  const path = lob(h.from, h.to, 46);
  await over(layer, secs, (t) => {
    const f = ease.inOut(t);
    const p = path(f);
    pose(halo, p, 0, 1, 0.7);
    pose(b, p, t * 2.4, 0.9 + 0.1 * Math.sin(t * 14), 1);
  });
  ctx.onBeat?.(beat);
  // impact: squash flat, then burst
  void over(layer, 0.09, (t) => {
    pose(b, h.to, 0, 1 + 0.35 * t, 1 - 0.3 * t, 1 - 0.4 * t);
    pose(halo, h.to, 0, 1 + 0.5 * t, 0.7);
  }).then(() => { drop(b, halo); });
  hitAt(ctx, h.to, path(0.9), 0.5, SEA, DROP_COLS, KRILL_WATER, true);
};

// ---- E's torrent: the claw cannon on Krillmaw and the two-tone streams ----

/** The claw cannon on Krillmaw's card pointing at `aim` (radians); muzzle position in world for that pose. */
const CLAW_W = 140;
const muzzleOf = (at: Pt, aim: number, kick = 0): Pt => polar(at, aim, CLAW_W * 0.05 - kick);
const clawPose = (c: Piece, at: Pt, aim: number, kick: number, s: number, a: number): void =>
  pose(c, polar(at, aim, -kick), aim, s, a);

/** One two-tone stream from `a` to `b`: flowing textured strip (blue/green ramp) over a code water body. */
const stream = async (ctx: VfxCtx, a: Pt, b: Pt, beat: number, secs: number, bow: number): Promise<void> => {
  const { layer } = ctx;
  const jet = waterStream(layer, pathPoints(a, b, bow, 0, 14), { ramp: KRILL_WATER, width: 42, head: 1, tail: 0.6, foam: 0.65, glint: 0.8 });
  if (jet.shader) {
    await over(layer, secs, (t) => jet.set(ease.in(t), 0, t * secs * 3, 1));
    ctx.onBeat?.(beat);
    hitAt(ctx, b, jet.at(0.9), 1);
    void over(layer, 0.3, (t) => jet.set(1, ease.out(t), secs * 3 + t, 1 - ramp(t, 0.5, 1))).then(() => jet.done());
    return;
  }
  jet.done();
  return streamFallback(ctx, a, b, beat, secs, bow);
};

/** Fallback without the shader: the code ribbons over a flowing strip. */
const streamFallback = async (ctx: VfxCtx, a: Pt, b: Pt, beat: number, secs: number, bow: number): Promise<void> => {
  const { layer } = ctx;
  const pts = pathPoints(a, b, bow, 0, 14);
  const body = water(layer);
  const flow = flowPath(layer, pts, { texture: "vfx/malus/flowsap", ramp: SEA, width: 46, head: 0.2, tail: 0.32, additive: true, density: 0.9 });
  await over(layer, secs, (t) => {
    const f = ease.in(t);
    body.clear();
    body.draw(pathPoints(a, mix(a, b, f), bow * f, t * 4, 20), 18, 0.95, 0.8, t * 6);
    flow.set(f, 0, -t * 3, 1);
  });
  ctx.onBeat?.(beat);
  hitAt(ctx, b, pts[pts.length - 3], 0.8);
  void over(layer, 0.22, (t) => {
    body.clear();
    body.draw(pathPoints(mix(a, b, ease.out(t)), b, bow * (1 - t), t * 4, 20), 18 * (1 - t), 1 - t, 0.6, t * 6);
    flow.set(1, ease.out(t), -1 - t * 2, 1 - t);
  }).then(() => { body.done(); flow.done(); });
};

/** The claw appears on Krillmaw, gathers, kicks back; resolves at the kick (`fire` runs on the kick frame). */
const clawFire = async (layer: Layer, at: Pt, aim: number, secs: number, fire: () => void): Promise<Piece> => {
  const c = obj(layer, "claw", CLAW_W);
  const g = glow(layer, 120, SEA);
  const pull = suck(layer, muzzleOf(at, aim), 8, 70, secs);
  await over(layer, secs, (t) => {
    const f = ease.out(Math.min(1, t * 2));
    clawPose(c, at, aim, -6 * f, 0.6 + 0.4 * f, f);
    pose(g, muzzleOf(at, aim), 0, 0.3 + 0.6 * ease.in(t), 0.85 * ease.in(t));
  });
  await pull;
  fire();
  // recoil: a hard kick back then a spring forward, the muzzle flashes white
  const flash = canvas(layer);
  void over(layer, 0.24, (t) => {
    const kick = 22 * Math.sin(Math.min(1, t * 2.2) * Math.PI) * (1 - t * 0.6);
    clawPose(c, at, aim, kick, 1 + 0.06 * (1 - t), 1);
    pose(g, muzzleOf(at, aim, kick), 0, 1 + 0.6 * t, 0.9 * (1 - t));
    flash.g.clear();
    const m = muzzleOf(at, aim, kick);
    flash.g.fillColor = col(0xffffff, 0.9 * (1 - t) ** 2);
    flash.g.circle(m.x, m.y, 18 + 26 * t);
    flash.g.fill();
  }).then(() => { flash.done(); drop(g); });
  return c;
};
const clawAway = (layer: Layer, c: Piece, at: Pt, aim: number): void => {
  void over(layer, 0.22, (t) => clawPose(c, at, aim, 0, 1 - 0.15 * t, 1 - t)).then(() => drop(c));
};

/** Torrent hops (E active): each distinct victim gets its own stream from the hop's source, in engine order. */
const torrentHops = async (ctx: VfxCtx, hops: Hop[], gatherSecs: number): Promise<void> => {
  const { layer, from } = ctx;
  const aim = angleOf(from, hops[0].to);
  const c = await clawFire(layer, from, aim, gatherSecs, () => undefined);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    const src = dist(h.from, from) < 6 ? muzzleOf(from, angleOf(from, h.to), 10) : h.from;
    // alternate the bend side so neighbouring streams fan out
    await stream(ctx, src, h.to, i, i === 0 ? 0.17 : 0.07, (i % 2 ? 1 : -1) * (18 + 6 * i));
  }
  clawAway(layer, c, from, aim);
};

const attack = async (ctx: VfxCtx): Promise<void> => {
  await artReady;
  const hops = damageHops(ctx);
  if (!hops.length) return;
  const spread = hops.some((h) => dist(h.to, hops[0].to) > 5);
  if (spread) {
    await torrentHops(ctx, hops, 0.16);
  } else {
    await gather(ctx.layer, ctx.from, 0.12, 44);
    for (let i = 0; i < hops.length; i++) await bubbleShot(ctx, hops[i], i, i === 0 ? 0.22 : 0.16);
  }
  await wait(ctx.layer, 0.12);
};

/** Torrent damage inside another unit's link (a borrowed E): streams only, from each hop's source. */
const splashKey = async (ctx: VfxCtx): Promise<void> => {
  await artReady;
  const hops = damageHops(ctx);
  if (!hops.length) return;
  await gather(ctx.layer, ctx.from, 0.1, 36);
  for (let i = 0; i < hops.length; i++) await stream(ctx, hops[i].from, hops[i].to, i, i ? 0.07 : 0.15, (i % 2 ? 1 : -1) * 20);
  await wait(ctx.layer, 0.12);
};

// ---- P: Hunger gained, the head gulps ----

const appetite = async (ctx: VfxCtx): Promise<void> => {
  await artReady;
  const { layer } = ctx;
  const at = shift(ctx.from, 0, 10);
  const W = 140;
  const head = obj(layer, "head", W);
  const hH = W * (aspect.get("head") ?? 1);
  // the painted mouth (green glow) sits a little left of centre, low on the head
  const mouth = shift(at, -0.06 * W, -0.2 * hH);
  const g = glow(layer, 170, GREEN_GLOW);
  // pop in
  await over(layer, 0.15, (t) => {
    const f = ease.out(t);
    pose(head, at, 0, 0.4 + 0.7 * f - 0.1 * ramp(t, 0.7, 1), f);
    pose(g, mouth, 0, 0.4 + 0.4 * f, 0.6 * f);
  });
  // gulp: green motes are sucked into the mouth while the head squashes, the glow flares on the swallow
  const pull = suck(layer, mouth, 7, 80, 0.16, [GREEN, LIME, GREEN]);
  await over(layer, 0.16, (t) => {
    const sq = Math.sin(t * Math.PI);
    pose(head, at, 0, 1 + 0.1 * sq, 1, 1 - 0.1 * sq);
    pose(g, mouth, 0, 0.8 + 0.5 * ease.in(t), 0.6 + 0.4 * t);
  });
  await pull;
  (ctx.hops ?? [{ to: ctx.from }]).forEach((_, i) => ctx.onBeat?.(i));
  cardFlash(layer, ctx.from, GREEN, 0.7);
  const d = dissolver(head.sprite, head.op, { edge: GREEN, width: 0.07 });
  void over(layer, 0.3, (t) => {
    pose(head, shift(at, 0, 10 * t), 0, 1 - 0.1 * t, 1);
    d.set(ease.in(t));
    pose(g, mouth, 0, 1.3 + 0.4 * t, (1 - t) ** 2);
  }).then(() => drop(head, g));
  await wait(layer, 0.12);
};

// ---- Q: the acid bubble bursts and fizz eats the card ----

const acidBubble = async (ctx: VfxCtx): Promise<void> => {
  await artReady;
  const { layer } = ctx;
  const ACIDS = [LIME, GREEN];
  await gather(layer, ctx.from, 0.15, 56, ACID_GLOW, ACIDS);
  const hops = damageHops(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    const b = obj(layer, "acidbubble", 110);
    const halo = glow(layer, 170, ACID_GLOW);
    const path = lob(h.from, h.to, 60);
    await over(layer, 0.3, (t) => {
      const f = ease.inOut(t);
      const p = path(f);
      const wob = Math.sin(t * 22) * 0.06;
      pose(halo, p, 0, 0.9, 0.65);
      pose(b, p, Math.sin(t * 6) * 0.15, 0.85 + 0.2 * Math.sin(Math.PI * t) + wob, 1, 0.85 + 0.2 * Math.sin(Math.PI * t) - wob);
    });
    ctx.onBeat?.(i);
    drop(halo);
    // HIT: the bubble bursts (swells and dissolves with a lime edge), green acid spatters out, fizz eats the card
    hitAt(ctx, h.to, path(0.9), 1, ACID_GLOW, ACIDS, ACID_WATER);
    const d = dissolver(b.sprite, b.op, { edge: LIME, width: 0.1 });
    void over(layer, 0.18, (t) => { pose(b, h.to, 0, 1.05 + 0.35 * ease.out(t), 1); d.set(t); }).then(() => drop(b));
    void fizzOn(layer, h.to);
  }
  await wait(layer, 0.18);
};

/** Fizz clusters (greyscale, tinted lime / sea green, additive) bubbling over the card and rising away: the armour eaten. */
const fizzOn = (layer: Layer, at: Pt): Promise<void> => {
  const seed = Math.random() * 100;
  const spots: Pt[] = [shift(at, -38, 34), shift(at, 30, 10), shift(at, -12, -34), shift(at, 40, -44), shift(at, 0, 54)];
  const fs = spots.map((p, i) => {
    const rim = obj(layer, "fizz", 66 + 12 * (i % 2));
    rim.sprite.color = col(LIME_DEEP, 1);
    const core = obj(layer, "fizz", 60 + 12 * (i % 2), true);
    core.sprite.color = col(i % 2 ? GREEN : LIME, 1);
    return { p, core, rim, d: hash(seed, i) * 0.25 };
  });
  return over(layer, 0.6, (t) => {
    for (const f of fs) {
      const k = clamp((t - f.d) / (1 - f.d), 0, 1);
      const a = Math.min(1, k * 6) * (1 - ramp(k, 0.5, 1));
      const s = 0.5 + 0.6 * ease.out(k);
      const p = shift(f.p, Math.sin(k * 14 + f.d * 30) * 3, 26 * k);
      pose(f.rim, p, 0, s * 1.05, a * 0.5);
      pose(f.core, p, 0, s, a);
    }
  }).then(() => fs.forEach((f) => drop(f.core, f.rim)));
};

// ---- E cast: the claw cannon is primed (no damage on cast; the streams play on the empowered attacks) ----

const torrentCast = async (ctx: VfxCtx): Promise<void> => {
  await artReady;
  const { layer, from } = ctx;
  const aim = UP;
  const c = await clawFire(layer, from, aim, 0.2, () => undefined);
  (ctx.hops ?? [{ to: from }]).forEach((_, i) => ctx.onBeat?.(i));
  // a pressure blast out of the muzzle: a short two-tone gush and droplets thrown forward (no target is hit)
  const m = muzzleOf(from, aim, 10);
  const gush = [-1, 0, 1].map((sign) => waterStream(layer, [m, polar(m, aim + sign * 0.35, 130)], { ramp: KRILL_WATER, width: sign ? 20 : 31, head: 0.6, tail: 0.6, foam: 0.6 }));
  void over(layer, 0.34, (t) => gush.forEach((j) => j.set(ease.out(t), ramp(t, 0.35, 1), t * 0.9, 1 - ramp(t, 0.6, 1)))).then(() => gush.forEach((j) => j.done()));
  if (!gush[0].shader) void splash(layer, m, 9, { dir: aim, spread: 1.4, dist: [80, 140], size: [12, 20], secs: 0.45 });
  await wait(layer, 0.12);
  clawAway(layer, c, from, aim);
  await wait(layer, 0.1);
};

// ---- R: the geyser erupts under the target ----

const depthCharge = async (ctx: VfxCtx): Promise<void> => {
  await artReady;
  const { layer } = ctx;
  const k = Math.min(1.35, 1 + Math.max(0, ctx.power - 1) * 0.5);
  await gather(layer, ctx.from, 0.24, 70);
  const hops = damageHops(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    // the board under the target card: the column stands on the card's bottom edge
    const foot = shift(h.to, 0, -100);
    const W = 150 * k;
    // a short swell under the card first: a glow and bubbling droplets
    const swell = glow(layer, 200, SEA);
    await over(layer, 0.16, (t) => pose(swell, shift(foot, 0, 10), 0, 0.5 + 0.5 * t, 0.85 * t, 0.35 + 0.25 * t));
    // the geyser rises (scale Y from 0) and its head passes the card centre on the beat
    const gy = obj(layer, "geyser", W);
    const gH = W * (aspect.get("geyser") ?? 1.45);
    const sy = (dist(foot, h.to) + 170) / gH;
    const core = glow(layer, W * 1.1, BLUE_GLOW);
    // the shader column is the water; the painted geyser stays faintly under it so the icon still reads
    const col = waterColumn(layer, foot, { ramp: KRILL_WATER, width: W * 0.5, height: gH * sy, crown: 0.7, droplets: 10, foam: 0.6, glint: 0.7 });
    const t0 = Date.now();
    let spray = 0;
    const place = (s: number, a: number, sway = 0): void => {
      const height = gH * s;
      const paint = col.shader ? 0.3 : 1;
      pose(gy, shift(foot, sway, height / 2), sway * 0.003, 1 + 0.08 * (1 - s / sy), a * paint, Math.max(0.001, s));
      pose(core, shift(foot, sway, height * 0.55), 0, 0.8, a * 0.6 * (col.shader ? 0.5 : 1), Math.max(0.05, s * 1.3));
      col.set(s / sy, spray, (Date.now() - t0) / 1000, a);
    };
    await over(layer, 0.14, (t) => place(sy * ease.out(t), 1));
    ctx.onBeat?.(i);
    // HIT: white flash, the card is thrown UP and drops back, droplets burst off the column's head and rain down
    cardFlash(layer, h.to, BLUE, 1.15);
    void over(layer, 0.7, (t) => { spray = t; });
    const card = boardCardAt(layer, h.to);
    if (card) {
      const base = { x: card.position.x, y: card.position.y };
      void over(layer, 0.42, (t) => {
        const up = t < 0.35 ? 34 * k * ease.out(t / 0.35) : 34 * k * (1 - ease.in((t - 0.35) / 0.65)) + Math.sin((t - 0.35) * 30) * 4 * (1 - t);
        if (card.isValid) card.setPosition(base.x + Math.sin(t * 40) * 2 * (1 - t), base.y + up);
      }).then(() => { if (card.isValid) card.setPosition(base.x, base.y); });
    }
    const top = shift(foot, 0, gH * sy);
    const bloom = glow(layer, 260 * k, SEA);
    void over(layer, 0.34, (t) => pose(bloom, mix(h.to, top, 0.4), 0, 0.7 + 0.5 * ease.out(t), (1 - t) ** 1.5)).then(() => drop(bloom));
    if (!col.shader) {
      void splash(layer, top, Math.round(12 * k), { dir: UP, spread: 2.8, dist: [70, 150], size: [14, 26], secs: 0.6, gravity: 320 });
      void rain(layer, h.to, Math.round(14 * k), 0.75);
    }
    void over(layer, 0.2, (t) => pose(swell, shift(foot, 0, 10), 0, 1 + 0.3 * t, 0.85 * (1 - t), 0.6)).then(() => drop(swell));
    // fade: the column sways, then sinks back into the board and is gone
    void over(layer, 0.5, (t) => {
      const s = sy * (1 + 0.06 * Math.sin(t * 9) * (1 - t)) * (1 - ease.in(ramp(t, 0.35, 1)));
      place(Math.max(0.001, s), 1 - ramp(t, 0.6, 1), Math.sin(t * 7) * 6 * (1 - t));
    }).then(() => { drop(gy, core); col.done(); });
  }
  await wait(layer, 0.25);
};

/** Droplet rain falling over the card from above (two-tone), each drop pointing down. */
const rain = (layer: Layer, at: Pt, n: number, secs: number): Promise<void> => {
  const seed = Math.random() * 100;
  const ds = Array.from({ length: n }, (_, i) => ({
    x: (hash(seed, i) - 0.5) * 220,
    y0: 150 + 120 * hash(seed, i, 2),
    v: 300 + 160 * hash(seed, i, 3),
    d: hash(seed, i, 4) * 0.35,
    drop: makeDrop(layer, 12 + 8 * hash(seed, i, 5), DROP_COLS[i % 2], i % 2 ? GREEN_DEEP : BLUE_DEEP),
  }));
  return over(layer, secs, (t) => {
    for (const s of ds) {
      const k = clamp((t - s.d) / (1 - s.d), 0, 1);
      const a = t < s.d ? 0 : Math.min(1, k * 6) * (1 - ramp(k, 0.6, 1));
      poseDrop(s.drop, shift(at, s.x, s.y0 - s.v * k * secs), -Math.PI / 2, 1, a);
    }
  }).then(() => ds.forEach((s) => drop(s.drop.core, s.drop.rim)));
};

defineVariant("krillmaw-v3", "krillmaw", "Icon sống: bong bóng nước, đầu tôm nuốt, bọt axit sủi, pháo càng hai màu, cột nước phun", () => {
  void loadFxEffects();
  preload([...ALL.map((n) => `${ROOT}/${n}`), "vfx/malus/glowg", "vfx/malus/flowsap"]);
  artReady = Promise.all(ALL.map((name) =>
    frameOf(`${ROOT}/${name}`).then((frame) => {
      if (frame) { frame.packable = false; aspect.set(name, frame.originalSize.height / frame.originalSize.width); }
    }),
  )).then(() => undefined);
  defineReactions({ "krillmaw.torrent.splash": "krillmaw_splash" });
  defineStackReactions({ "krillmaw.hunger": "krillmaw_hunger" });
  registerSkillVfx(basicKey("krillmaw"), attack, "Đánh thường · bong bóng nước");
  registerSkillVfx(skillKey("krillmaw", "p"), appetite, "Nội tại · Đói");
  registerSkillVfx(skillKey("krillmaw", "q"), acidBubble, "Bọt axit (Q)");
  registerSkillVfx(skillKey("krillmaw", "e"), torrentCast, "Nạp pháo càng (E)");
  registerSkillVfx(skillKey("krillmaw", "r"), depthCharge, "Cột nước phun (R)");
  registerSkillVfx("krillmaw_splash", splashKey, "Pháo nước lan (E)");
  registerSkillVfx("krillmaw_hunger", appetite, "Nhận Đói (P)");
});
