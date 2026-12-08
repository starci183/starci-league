// Variant "malus-v5" "concept" (owner 2026-12-02): the locked VFX concept (.claude/concepts/vfx/look.md, split.md), split table
// art/style-test/heroes/malus/vfx/v5/split.md. The OBJECTS of the icons are painted full colour in resources/vfx/malus-v5/ (apple,
// seed, tree, mound, root, blossom, shield) and drawn with normal blend in their own colours, never recoloured; code adds the
// light around and over them (a dark rim under, a soft tinted glow behind, a hot additive copy at the hit). The material
// pieces (petal, leaf, mote) are GREYSCALE light, tinted in code by a gradient map (fx/ramps.ts MALUS_RAMPS), additive, and
// arranged by code in many small pieces (never a painted wave or burst).
// 2026-12-05 re-check (owner rules): every emission starts at the EXACT centre of the caster's card under a painted flare and
// leaves it unrotated, straight up (bottom row) or down (top row), then bends toward the target (arc); head+trail projectiles keep
// one size and only the flight time changes (0.18-0.35 s). Painted only: the card flash and the glints are painted pieces
// (mote glow, vfx/malus/spark), no Graphics shapes, no ccShatter, no reflect chevron. Shields are two one-shot hooks
// (malus_shield_absorb / malus_shield_break) played on the shielded unit; malus_wardbreak is only the petal blast at the
// attacker. The R bounce replays the ORIGINAL skill VFX of the CC caster recoloured gold by HSL.
// Every skill plays three beats once: gather on Malus (short) -> HIT on the target (white card flash, card jolt, material bursting
// outward: the biggest, brightest frame) -> soft slow fade. Nothing stays on the board. Kit, context, extra keys: malus-common.ts.
import { Color, Director, director, Graphics, Node, Sprite, UITransform } from "cc";
import { ease, lerp, lob, mix, over, polar, shift, TAU, UP, wait, type Path } from "../helpers";
import { angleOf, dist } from "../particles";
import { basicKey, effectOf, hasCustom, registerSkillVfx, skillKey } from "../registry";
import { dissolver } from "../fx/dissolve";
import { gradientMap } from "../fx/gradient";
import { hslAdjust, hslGraphics, type Hsl } from "../fx/hsl";
import { MALUS_RAMPS, type Ramp } from "../fx/ramps";
import { paletteOf } from "../palettes";
import type { Pt, VfxCtx } from "../types";
import {
  drop, footOf, hash, hopsOf, passiveOf, piece, pollenQ, pose, preload, ramp, ribbon, SHARED_PIECES, wardOf,
  type Layer, type Piece,
} from "./malus-common";
import { defineVariant } from "./index";
import { drawToken, TOKEN_SLOT, tokenArt, tokenSlotOf } from "../../ui/token-slot";
import { C } from "../../ui/kit";
import { BALANCE } from "../../shared/content/balance";

/** The engine's token kind of the Guardian Tree (content/heroes/malus.ts TREE). */
const TREE_TOKEN = "malus.tree";

const SHARED = "vfx/malus";
const V5 = "vfx/malus-v5";
const S = (n: string): string => `${V5}/${n}`;
/** Dark forest rim under every painted object: darker than the teal board, so the object and its light pop. */
const RIM = new Color(10, 30, 16, 255);
/** The hot white core of the light (the white-hot centre the board needs). */
const HOT: Ramp = [0x8a5a3c, 0xffe6a8, 0xfff4d6, 0xffffff, 0xffffff];
const GOLD = MALUS_RAMPS.amber;
/** Leaf and petal tints keep their hue at the bright end (the stock ramps end near-white: pieces read white on the board). */
const LEAFR: Ramp = [0x12261a, 0x3f6a22, 0x7fb83e, 0xaedc5e, 0xdcf29a];
const PINKR: Ramp = [0x6e3448, 0xd47a9c, 0xf7a3c2, 0xffc4d8, 0xffe4ee];
const GOLD_EDGE = 0xffd27a;
const LEAF_EDGE = 0xd8ff8a;
const PINK_EDGE = 0xffd0e0;
/** The seed sprite's tip points up-right (45 deg): rotate by this to aim it along a direction. */
const SEED_AIM = -Math.PI / 4;
/** b2 (2026-12-05): one global factor for the Q roots and blossoms (they read as small horns at the card foot at 1.0). */
const QG = 1.5;
/** b2: global factor of the R tree, its light column and burst. */
const RG = 1.7;

// ---- pieces ----

/** A greyscale light piece (petal, leaf, mote) tinted by `tone`, additive. */
const grey = (layer: Layer, name: string, w: number, tone: Ramp, gain = 1): Piece => {
  const p = piece(layer, S(name), w, true);
  gradientMap(p.sprite, tone, true, gain);
  return p;
};

/** A painted object of the icon with its code light: dark rim under, tinted glow behind, the object, a hot copy over it. */
interface Obj {
  rim: Piece;
  glow: Piece;
  body: Piece;
  hot: Piece;
}

const obj = (layer: Layer, name: string, w: number, tone: Ramp = GOLD, glowK = 1.7): Obj => {
  const glow = grey(layer, "mote", w * glowK, tone);
  const rim = piece(layer, S(name), w, false);
  rim.sprite.color = RIM;
  const body = piece(layer, S(name), w, false);
  const hot = piece(layer, S(name), w, true);
  return { rim, glow, body, hot };
};

/** Places an object by its centre. `heat` 0..1 = the hot additive copy (the hit), `shine` = the glow behind it. */
const place = (o: Obj, at: Pt, rad: number, s: number, a: number, heat = 0, shine = 0.6, sy = s): void => {
  pose(o.glow, at, 0, s, a * shine, Math.abs(sy));
  pose(o.rim, shift(at, 0, -2), rad, s * 1.05, a * 0.55, sy * 1.05);
  pose(o.body, at, rad, s, a, sy);
  pose(o.hot, at, rad, s, a * heat * 0.45, sy);
};

/** Places an upright object by its bottom centre. */
const placeBase = (o: Obj, base: Pt, sx: number, sy: number, a: number, heat = 0, shine = 0.6, rad = 0): void => {
  const c = polar(base, UP + rad, (o.body.h * sy) / 2);
  place(o, c, rad, sx, a, heat, shine, sy);
};

const dropObj = (...os: Obj[]): void => os.forEach((o) => drop(o.rim, o.glow, o.body, o.hot));

/** Eats an object away with the dissolve shader (burning edge), placing it with `posing(t)` meanwhile; the glow fades with it. */
const burnOut = (layer: Layer, o: Obj, secs: number, posing: (t: number) => void, edge = GOLD_EDGE): Promise<void> => {
  const ds = [o.rim, o.body, o.hot].map((p) => dissolver(p.sprite, p.op, { edge, width: 0.1, scale: 5, additive: p.additive }));
  return over(layer, secs, (t) => {
    posing(t);
    ds.forEach((d) => d.set(ease.inOut(t)));
    o.glow.op.opacity = Math.round(o.glow.op.opacity * (1 - t));
  }).then(() => dropObj(o));
};

/** The reverse: an object dissolves IN (noise eats in from nothing), placed by `posing(t)`. */
const burnIn = (layer: Layer, o: Obj, secs: number, posing: (t: number) => void, edge = GOLD_EDGE): Promise<void> => {
  const ds = [o.rim, o.body].map((p) => dissolver(p.sprite, p.op, { edge, width: 0.12, scale: 5, additive: p.additive }));
  return over(layer, secs, (t) => {
    posing(t);
    ds.forEach((d) => d.set(1 - ease.out(t)));
  });
};

// ---- light by code ----

/** A soft glow of light (a tinted mote) that swells and fades on `at`; `core` adds a white-hot centre. */
const bloom = (layer: Layer, at: Pt, w: number, secs: number, tone: Ramp = GOLD, peak = 1, core = true): Promise<void> => {
  const g = grey(layer, "mote", w, tone);
  const h = core ? grey(layer, "mote", w * 0.45, HOT, 1.3) : null;
  return over(layer, secs, (t) => {
    const f = ease.out(Math.min(1, t * 4));
    // b2: 0.65 of the old strength, the white core at half: additive gold stacked into flat white on the bright board
    const a = 0.65 * peak * f * (1 - ramp(t, 0.25, 1));
    pose(g, at, 0, 0.5 + 0.6 * f, a);
    if (h) pose(h, at, 0, 0.5 + 0.7 * f, 0.4 * a * (1 - ramp(t, 0.1, 0.6)));
  }).then(() => drop(g, ...(h ? [h] : [])));
};

/** Shakes the board's card at `at` (the slot holder under the board node) for `secs`; nothing when no card is there. */
const jolt = (layer: Layer, at: Pt, amp: number, secs = 0.22): void => {
  const board = layer.parent?.getChildByName("board");
  if (!board) return;
  const cards = board.children.filter((n: Node) => {
    const t = n.getComponent(UITransform);
    return !!t && t.width > 60 && t.width < 200 && Math.abs(n.position.x - at.x) < 6 && Math.abs(n.position.y - at.y) < 6;
  });
  const base = cards.map((n) => ({ n, x: n.position.x, y: n.position.y }));
  void over(layer, secs, (t) => {
    const k = amp * (1 - t) * (1 - t);
    base.forEach((b) => b.n.isValid && b.n.setPosition(b.x + Math.sin(t * 70) * k, b.y + Math.cos(t * 53) * k * 0.6));
  }).then(() => base.forEach((b) => b.n.isValid && b.n.setPosition(b.x, b.y)));
};

/** A white flash over the card (painted glow, about 1.1 card widths), gone in 0.2 s: fast in, (1-t)^2 out. */
const cardFlash = (layer: Layer, at: Pt, alpha = 0.9, secs = 0.2): void => {
  const g = grey(layer, "mote", 130, GOLD, 1.1);
  const w = grey(layer, "mote", 190, GOLD);
  void over(layer, secs, (t) => {
    // b2: gold, about half as strong (the white card wash hid the card and the gold of the hit)
    const a = 0.5 * alpha * Math.min(1, t * 8) * (1 - t) * (1 - t);
    pose(g, at, 0, 1, a);
    pose(w, at, 0, 1, a * 0.5);
  }).then(() => drop(g, w));
};

/** Painted four-point glints (vfx/malus/spark, additive) twinkling off-beat around `at`: each scales in and out once. */
const sparkle = (layer: Layer, at: Pt, n: number, radius: number, secs: number, size = 14): Promise<void> => {
  const seed = Math.random() * 100;
  const ps = Array.from({ length: n }, (_, i) => ({
    p: piece(layer, `${SHARED}/spark`, size * 2.2 * (0.5 + 0.5 * hash(seed, i, 4)), true),
    at: polar(at, hash(seed, i) * TAU, radius * (0.3 + 0.7 * hash(seed, i, 2))),
    t0: hash(seed, i, 3) * 0.55,
    rot: 0.2 + hash(seed, i) * 0.5,
  }));
  return over(layer, secs, (t) =>
    ps.forEach(({ p, at: pt, t0, rot }) => {
      const k = ramp(t, t0, t0 + 0.4);
      pose(p, pt, rot + k * 0.9, Math.sin(k * Math.PI), k <= 0 || k >= 1 ? 0 : 0.95);
    }),
  ).then(() => ps.forEach(({ p }) => drop(p)));
};

// ---- centre-first paths ----

/** +1 = launch up the screen (+y), -1 = down: toward the target's row, else up for the bottom (ally) row and down for the top row. */
const launchSign = (a: Pt, b: Pt): number => (Math.abs(b.y - a.y) > 30 ? (b.y > a.y ? 1 : -1) : a.y < TOKEN_SLOT.bottom.y ? 1 : -1);

/** A quadratic bezier from `a` (the card centre) to `b` whose first segment is straight up/down (no rotation at the start). */
const arc = (a: Pt, b: Pt, sign = launchSign(a, b)): Path => {
  const c = shift(a, 0, sign * Math.max(90, 0.45 * Math.abs(b.y - a.y)));
  return (t) => {
    const u = 1 - t;
    return { x: u * u * a.x + 2 * u * t * c.x + t * t * b.x, y: u * u * a.y + 2 * u * t * c.y + t * t * b.y };
  };
};

/** b3: centre-first arc whose apex reaches toward the river (control point 2.2x the card half-height above the row), for same-row hops. */
const highArc = (a: Pt, b: Pt, sign: number): Path => {
  const c = { x: (a.x + b.x) / 2, y: a.y + sign * 230 };
  const c0 = shift(a, 0, sign * 230);
  return (t) => {
    // cubic: leaves the centre straight up/down (c0), crests near the river, lands on b
    const u = 1 - t;
    return { x: u * u * u * a.x + 3 * u * u * t * c0.x + 3 * u * t * t * c.x + t * t * t * b.x, y: u * u * u * a.y + 3 * u * u * t * c0.y + 3 * u * t * t * c.y + t * t * t * b.y };
  };
};

/** The direction a path runs at `t` (radians). */
const tangent = (path: Path, t: number): number => angleOf(path(Math.max(0, t - 0.02)), path(Math.min(1, t + 0.02)));

/** One-size projectile flight time: distance only changes it, 0.18-0.35 s. */
const flightOf = (a: Pt, b: Pt): number => Math.max(0.18, Math.min(0.35, 0.18 + dist(a, b) / 2000));

/** Small leaf lights circling `c` closely (the aura of a flying object). */
const aura = (layer: Layer, n = 4, size = 22): { at: (c: Pt, t: number, alpha?: number) => void; done: () => void } => {
  const ps = Array.from({ length: n }, () => grey(layer, "leaf", size, LEAFR));
  return {
    at: (c, t, alpha = 0.9) => ps.forEach((p, i) => pose(p, polar(c, t * 14 + (i * TAU) / n, 32), t * 14 + (i * TAU) / n + Math.PI / 2, 1, alpha)),
    done: () => drop(...ps),
  };
};

/** Many small light pieces thrown out of `at` (biased toward `dir` when given), turning, slowing, falling a little. */
const spray = (
  layer: Layer, at: Pt, n: number, name: string, tone: Ramp, size: [number, number], reach: number, secs: number, dir: number | null = null, cone = TAU,
): Promise<void> => {
  const seed = Math.random() * 100;
  const ps = Array.from({ length: n }, (_, i) => {
    const r = hash(seed, i);
    const a = dir === null ? (i / n) * TAU + r * 0.6 : dir + (r - 0.5) * cone;
    return { p: grey(layer, name, lerp(size[0], size[1], hash(seed, i, 2)), tone), a, d: reach * (0.55 + 0.45 * hash(seed, i, 3)), spin: (hash(seed, i, 4) - 0.5) * 6 };
  });
  return over(layer, secs, (t) => {
    const f = ease.out(t);
    ps.forEach(({ p, a, d, spin }) => pose(p, shift(polar(at, a, 12 + d * f), 0, -26 * t * t), a + spin * t, 1 - 0.3 * t, Math.min(1, t * 8) * (1 - ramp(t, 0.45, 1))));
  }).then(() => ps.forEach(({ p }) => drop(p)));
};

/** Light pieces pulled IN to `at` from a ring (the gather), with a glow swelling under them. */
const gather = (layer: Layer, at: Pt, secs: number, name = "leaf", tone: Ramp = LEAFR, n = 6, r0 = 95): Promise<void> => {
  const seed = Math.random() * 100;
  const ps = Array.from({ length: n }, (_, i) => ({ p: grey(layer, name, 26 + 10 * hash(seed, i), tone), a: (i / n) * TAU + hash(seed, i, 2) * 0.5 }));
  const g = grey(layer, "mote", 130, GOLD);
  return over(layer, secs, (t) => {
    const f = ease.in(t);
    ps.forEach(({ p, a }, i) => pose(p, polar(at, a + t * 1.2, r0 * (1 - f)), a + Math.PI + t * 2 * (i % 2 ? 1 : -1), 1 - 0.5 * f, Math.min(1, t * 4) * (1 - ramp(t, 0.85, 1))));
    pose(g, at, 0, 0.4 + 0.6 * f, 0.85 * f);
  }).then(() => drop(g, ...ps.map(({ p }) => p)));
};

/** Gold motes drifting from `a` to `b` along gentle bows, staggered (a stream of pollen light). */
const motesTo = (layer: Layer, a: Pt, b: Pt, n: number, secs: number, tone: Ramp = GOLD, size: [number, number] = [18, 30], bow = 40): Promise<void> => {
  const seed = Math.random() * 100;
  const dir = angleOf(a, b);
  const ps = Array.from({ length: n }, (_, i) => ({ p: grey(layer, "mote", lerp(size[0], size[1], hash(seed, i)), tone, 1.2), d: (i / n) * 0.4, o: (hash(seed, i, 2) - 0.5) * 2 * bow }));
  return over(layer, secs, (t) => {
    ps.forEach(({ p, d, o }) => {
      const k = ramp(t, d, d + 0.6);
      const at = polar(mix(a, b, ease.inOut(k)), dir + Math.PI / 2, o * Math.sin(k * Math.PI));
      pose(p, at, 0, 1 - 0.3 * k, k <= 0 ? 0 : Math.min(1, k * 6) * (1 - ramp(k, 0.85, 1)));
    });
  }).then(() => ps.forEach(({ p }) => drop(p)));
};

/** Pieces flying from `a` (a card centre) to `b`, each on a slightly offset copy of the centre-first arc, staggered. */
const arcStream = (layer: Layer, a: Pt, b: Pt, n: number, secs: number, name: string, tone: Ramp, size: [number, number], spread = 30): Promise<void> => {
  const seed = Math.random() * 100;
  const path = arc(a, b);
  const dir = angleOf(a, b);
  const ps = Array.from({ length: n }, (_, i) => ({ p: grey(layer, name, lerp(size[0], size[1], hash(seed, i)), tone, 1.1), d: (i / n) * 0.35, o: (hash(seed, i, 2) - 0.5) * 2 * spread }));
  return over(layer, secs, (t) =>
    ps.forEach(({ p, d, o }, i) => {
      const k = ramp(t, d, d + 0.65);
      const at = polar(path(ease.inOut(k)), dir + Math.PI / 2, o * Math.sin(k * Math.PI));
      pose(p, at, k * 5 * (i % 2 ? 1 : -1), 1 - 0.3 * k, k <= 0 ? 0 : Math.min(1, k * 6) * (1 - ramp(k, 0.85, 1)));
    }),
  ).then(() => ps.forEach(({ p }) => drop(p)));
};

/** A trail of motes left behind a flying object: call `drip(at)` each frame; each mote fades where it was left. */
const trail = (layer: Layer, tone: Ramp = GOLD, size = 22, life = 0.25, name = "mote"): ((at: Pt) => void) => {
  let last: Pt | null = null;
  return (at: Pt) => {
    if (last && dist(last, at) < 12) return;
    last = at;
    const m = grey(layer, name, size * (0.7 + 0.5 * Math.random()), tone);
    void over(layer, life, (t) => pose(m, at, 0, 1 - 0.5 * t, 0.8 * (1 - t))).then(() => drop(m));
  };
};

/** THE hit on a card: white card flash, card jolt, a white-hot bloom, material (leaves) bursting outward, sparks thrown back
 * toward the caster, glints. `k` = weight; `card` false = an empty slot (no card flash, no jolt). */
const hit = (layer: Layer, at: Pt, back: Pt | null, k = 1, card = true, name = "leaf", tone: Ramp = LEAFR): void => {
  if (card) {
    // b3 (main): softer peak, gold only (the white-hot core read as a white flash at the Q hit peak)
    cardFlash(layer, at, 0.45, 0.16);
    jolt(layer, at, 7 * k);
  }
  void bloom(layer, at, 210 * k, 0.4, GOLD, 0.6, false);
  void spray(layer, at, Math.round(10 * k), name, tone, [26 * k, 42 * k], 120 * k, 0.55);
  if (back) void spray(layer, at, 4, "mote", HOT, [16, 26], 150 * k, 0.32, angleOf(at, back), 1.1);
  void sparkle(layer, at, 6, 70 * k, 0.5, 16);
};

// ---- skills ----

/** Basic: a golden seed (icon R's seed) pops out of the centre of Malus's card in a gather flare, leaves it straight up/down (first
 * segment unrotated), curves into the foe's card leaving gold motes, circled by small leaf lights; hit on the card. */
const basic = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    const sign = launchSign(h.from, h.to);
    const up = sign > 0 ? Math.PI / 2 : -Math.PI / 2;
    const s = obj(layer, "seed", 46);
    const halo = aura(layer);
    void gather(layer, h.from, 0.12, "mote", GOLD, 4, 70);
    void bloom(layer, h.from, 110, 0.2, GOLD, 0.9);
    await over(layer, 0.12, (t) => {
      place(s, h.from, up + SEED_AIM, 0.4 + 0.6 * ease.out(t), t, 0.3, 0.8);
      halo.at(h.from, 0, t);
    });
    const path = arc(h.from, h.to, sign);
    const drip = trail(layer);
    await over(layer, flightOf(h.from, h.to), (k) => {
      const e = ease.in(k);
      const p = path(e);
      place(s, p, tangent(path, e) + SEED_AIM, 1, 1, 0.3, 0.8);
      halo.at(p, k);
      drip(p);
    });
    dropObj(s);
    halo.done();
    ctx.onBeat?.(i);
    hit(layer, h.to, h.from, 0.7);
  }
  await wait(layer, 0.12);
};

/** P Tao Giai: the red apple of icon P pops out of the centre of MALUS's card (flare), leaves it straight up/down and arcs over the
 * ally (circled by leaf lights, gold motes behind), is eaten (dips into the card in a gold bloom), the CC breaks (the shared look
 * is the board's), green-gold heal light rises; then gold pollen motes drift onto the CC caster (Phấn Hoa) and puff. One beat. */
const harvest = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const { ally, foe, healBeat, markBeat } = passiveOf(ctx);
  const src = ctx.from;
  const self = dist(src, ally) < 20;
  const sign = launchSign(src, self ? shift(src, 0, 0) : ally);
  const over0 = self ? shift(src, 0, sign * 58) : shift(ally, 0, 58);
  const apple = obj(layer, "apple", 50);
  const halo = aura(layer);
  void bloom(layer, src, 120, 0.22, GOLD, 0.9);
  await over(layer, 0.1, (t) => {
    const f = ease.out(t);
    place(apple, src, Math.sin(t * 10) * 0.08, 0.5 + 0.5 * f, f, 0, 0.7);
    halo.at(src, 0, f);
  });
  // b3 (main 2026-12-05): an ally on the same row gets a high arc up toward the river, so the apple never skims across the card faces
  const path = self ? (t: number): Pt => mix(src, over0, t) : Math.abs(over0.y - src.y) < 120 ? highArc(src, over0, sign) : arc(src, over0, sign);
  const drip = trail(layer, GOLD, 20);
  await over(layer, self ? 0.14 : flightOf(src, over0), (t) => {
    const p = path(ease.inOut(t));
    place(apple, p, Math.sin(t * 10) * 0.08, 1, 1, 0, 0.7);
    halo.at(p, t);
    drip(p);
  });
  halo.done();
  // eaten: it dips into the card and shrinks into a gold bloom (the heal is light, no white flash, no jolt)
  await over(layer, 0.16, (t) => {
    const f = ease.in(t);
    place(apple, mix(over0, ally, f), 0, 1 - 0.8 * f, 1 - ramp(t, 0.7, 1), 0.6 * f, 0.7 + 0.3 * f);
  });
  dropObj(apple);
  void bloom(layer, ally, 190, 0.45, GOLD, 0.6);
  void sparkle(layer, ally, 4, 60, 0.45, 14);
  void spray(layer, ally, 6, "leaf", LEAFR, [22, 32], 80, 0.5);
  // heal light rising through the card (motes tinted leaf-gold)
  const rise = [0, 1, 2, 3, 4].map((i) => ({ p: grey(layer, "mote", 26, LEAFR, 1.2), x: (i - 2) * 26, d: hash(i, ally.x) * 0.25 }));
  void over(layer, 0.6, (t) =>
    rise.forEach(({ p, x, d }) => {
      const k = ramp(t, d, d + 0.75);
      pose(p, shift(ally, x, -40 + 120 * ease.out(k)), 0, 1 - 0.4 * k, Math.min(1, k * 5) * (1 - ramp(k, 0.5, 1)));
    }),
  ).then(() => rise.forEach(({ p }) => drop(p)));
  if (healBeat >= 0) ctx.onBeat?.(healBeat);
  if (foe) {
    // Phấn Hoa: gold pollen motes drift onto the CC caster and puff there
    await motesTo(layer, ally, foe, 7, 0.24);
    if (markBeat >= 0) ctx.onBeat?.(markBeat);
    jolt(layer, foe, 4);
    // b3 (main): the Phấn Hoa impact stays gold, no white-hot core
    void bloom(layer, foe, 170, 0.4, GOLD, 0.75, false);
    void spray(layer, foe, 10, "mote", GOLD, [14, 26], 70, 0.6);
    void sparkle(layer, foe, 5, 55, 0.5, 14);
  } else if (markBeat >= 0) ctx.onBeat?.(markBeat);
  await wait(layer, 0.1);
};

/** Q Bung Phan: green light gathers on Malus and skims to the foe's foot; three roots of icon Q burst up around the card's base
 * and coil in (scale, swing, dissolve in), blossoms pop on them, then the hit (flash, jolt, leaves thrown back). On a Phấn Hoa
 * carrier: a big gold pollen burst with petals and a sneeze (second sharp shake). Roots dissolve away; nothing stays. */
const uproot = async (ctx: VfxCtx, burst = pollenQ(ctx)): Promise<void> => {
  const { layer } = ctx;
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    await gather(layer, h.from, 0.14, "leaf", LEAFR, 6, 90);
    // travel: a leaf-gold head leaves the CENTRE of Malus's card straight up/down, then curves onto the lower half of the target card
    const b = footOf(h.to);
    {
      const end = shift(h.to, 0, -40);
      const path = arc(h.from, end);
      const head = grey(layer, "leaf", 58, LEAFR, 1);
      const hglow = grey(layer, "mote", 66, GOLD);
      const drip = trail(layer, LEAFR, 24, 0.25, "leaf");
      void bloom(layer, h.from, 110, 0.2, LEAFR, 0.8, false);
      await over(layer, flightOf(h.from, end), (k) => {
        const e = ease.in(k);
        const p = path(e);
        pose(hglow, p, 0, 1, 0.8);
        pose(head, p, tangent(path, e), 1, Math.min(1, k * 8));
        drip(p);
      });
      drop(head, hglow);
    }
    // the roots: left and right coil inward over the card's base, a smaller one behind in the middle
    const roots = [
      { o: obj(layer, "root", 84 * QG, LEAFR, 1.3), base: shift(b, -52 * QG, 6), mir: 1, lean0: -0.55, lean1: 0.12, s: 1 },
      { o: obj(layer, "root", 84 * QG, LEAFR, 1.3), base: shift(b, 52 * QG, 6), mir: -1, lean0: 0.55, lean1: -0.12, s: 1 },
      { o: obj(layer, "root", 66 * QG, LEAFR, 1.3), base: shift(b, 6, 2), mir: 1, lean0: -0.3, lean1: 0.05, s: 0.9 },
    ];
    const poseRoot = (r: (typeof roots)[number], t: number, heat: number, alpha = 1): void => {
      const f = ease.out(t);
      placeBase(r.o, r.base, r.mir * r.s * (0.7 + 0.3 * f), r.s * (0.25 + 0.75 * f), alpha, heat, 0.45, lerp(r.lean0, r.lean1, f));
    };
    void bloom(layer, b, 160, 0.35, LEAFR, 0.8, false);
    await Promise.all(roots.map((r, k) => burnIn(layer, r.o, 0.18, (t) => poseRoot(r, ramp(t, k * 0.12, 1), 0.2), LEAF_EDGE)));
    // blossoms pop open on the roots
    const tips = [shift(b, -34 * QG, 62 * QG), shift(b, 30 * QG, 70 * QG), shift(b, 2, 48 * QG)];
    const blossoms = tips.map(() => obj(layer, "blossom", 30 * QG, PINKR, 1.6));
    await over(layer, 0.08, (t) => blossoms.forEach((o, k) => place(o, tips[k], k * 0.7, 1.15 * ease.out(t), Math.min(1, t * 3), 0.3, 0.7)));
    // HIT
    ctx.onBeat?.(i);
    hit(layer, h.to, h.from, 1);
    void spray(layer, h.to, 6, "leaf", LEAFR, [30, 44], 160, 0.5, angleOf(h.to, h.from), 1.4);
    void over(layer, 0.12, (t) => {
      roots.forEach((r) => poseRoot(r, 1, 1 - t));
      blossoms.forEach((o, k) => place(o, tips[k], k * 0.7, 1.15 - 0.15 * t, 1, 1 - t, 0.7));
    }).then(() => {
      roots.forEach((r) => void burnOut(layer, r.o, 0.35, () => poseRoot(r, 1, 0), LEAF_EDGE));
      blossoms.forEach((o, k) => void burnOut(layer, o, 0.35, (t) => place(o, shift(tips[k], 0, 10 * t), k * 0.7 + t, 1, 1, 0, 0.5), PINK_EDGE));
    });
    if (burst) {
      // the pollen bursts: a big gold mote burst with petals
      await wait(layer, 0.1);
      cardFlash(layer, h.to, 0.35, 0.16);
      void bloom(layer, h.to, 240, 0.45, GOLD, 0.7, false);
      void spray(layer, h.to, 18, "mote", GOLD, [18, 34], 150, 0.6);
      void spray(layer, h.to, 8, "petal", PINKR, [22, 34], 130, 0.6);
      // the sneeze: a sharp shake and a puff of motes blown off the card
      await wait(layer, 0.16);
      jolt(layer, h.to, 9, 0.18);
      void spray(layer, shift(h.to, 0, 20), 6, "mote", GOLD, [16, 26], 120, 0.4, angleOf(h.from, h.to) + 0.5, 0.6);
    }
  }
  await wait(layer, 0.18);
};

/** E Khien Hoa: pink petals gather on Malus, fly to the ally and swirl in around it while the round blossom shield of icon E
 * forms over the card; the seal is the hit (glow, soft flash, petals ripple out); then the shield dissolves away softly. */
const ward = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const { at, beat } = wardOf(ctx);
  await gather(layer, ctx.from, 0.12, "petal", PINKR, 6, 90);
  if (dist(ctx.from, at) > 20) await arcStream(layer, ctx.from, at, 6, 0.26, "petal", PINKR, [18, 28], 24);
  // petals swirl in on the ally while the shield forms
  const seed = Math.random() * 100;
  const petals = Array.from({ length: 10 }, (_, i) => ({ p: grey(layer, "petal", 26 + 8 * hash(seed, i), PINKR), a: (i / 10) * TAU }));
  const shield = obj(layer, "shield", 140, PINKR, 1.4);
  await over(layer, 0.24, (t) => {
    const f = ease.inOut(t);
    petals.forEach(({ p, a }, i) => pose(p, polar(at, a + f * 3.2, lerp(120, 40, f)), a + f * 3.2 + Math.PI / 2, 1 - 0.3 * f, Math.min(1, t * 5) * (1 - ramp(t, 0.8, 1)) * (i % 2 ? 1 : 0.85)));
    place(shield, at, 0, 0.4 + 0.6 * ease.out(t), ease.out(t), 0.3 * t, 0.6);
  });
  petals.forEach(({ p }) => drop(p));
  // HIT: the seal
  ctx.onBeat?.(beat);
  cardFlash(layer, at, 0.3, 0.16);
  void bloom(layer, at, 210, 0.4, PINKR, 0.5);
  void spray(layer, at, 10, "petal", PINKR, [22, 34], 130, 0.55);
  void sparkle(layer, at, 6, 70, 0.5, 14);
  void over(layer, 0.18, (t) => place(shield, at, 0, 1 + 0.04 * Math.sin(t * Math.PI), 1, 0.5 * (1 - t), 0.5)).then(() =>
    burnOut(layer, shield, 0.35, (t) => place(shield, at, 0, 1, 1 - 0.3 * t, 0, 0.5), PINK_EDGE),
  );
  await wait(layer, 0.18);
};

/** Extra key: the shield broke and the PROTECTED ally strikes back: its petals blast straight into the attacker (a hit there).
 * The shield itself is drawn by malus_shield_break. The caller gives the ally as hops[0].from and the attacker as hops[0].to; the
 * gallery falls back to from / to[0]. */
const wardBreak = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const ally = ctx.hops?.[0]?.from ?? ctx.from;
  const foe = ctx.hops?.[0]?.to ?? ctx.to[0] ?? shift(ally, 0, 340);
  // the petals blast from the ally into the attacker
  const dir = angleOf(ally, foe);
  const seed = Math.random() * 100;
  const ps = Array.from({ length: 12 }, (_, i) => ({ p: grey(layer, "petal", 24 + 10 * hash(seed, i), PINKR), o: (hash(seed, i, 2) - 0.5) * 70, d: hash(seed, i, 3) * 0.3 }));
  await over(layer, 0.24, (t) =>
    ps.forEach(({ p, o, d }) => {
      const k = ramp(t, d, d + 0.7);
      const at = polar(mix(ally, foe, ease.in(k)), dir + Math.PI / 2, o * Math.sin(k * Math.PI));
      pose(p, at, dir + k * 4, 1, k <= 0 ? 0 : Math.min(1, k * 5));
    }),
  );
  ps.forEach(({ p }) => drop(p));
  ctx.onBeat?.(0);
  hit(layer, foe, ally, 1, true, "petal", PINKR);
  await wait(layer, 0.12);
};

/** Shield hook (match-fx findShieldBreaks): a hit emptied the Bloom shield. On the shielded unit (ctx.from): the shield pops in whole,
 * swells while it dissolves, petals and leaves spray out, a pink-gold bloom and a soft flash. One shot, about 0.45 s. */
const shieldBreak = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const at = ctx.from;
  const shield = obj(layer, "shield", 140, PINKR, 1.4);
  await over(layer, 0.06, (t) => place(shield, at, 0, 1, t, t, 0.6));
  void burnOut(layer, shield, 0.28, (t) => place(shield, at, 0, 1 + 0.15 * t, 1, 1 - t, 0.6), PINK_EDGE);
  // b3 (main): no white-hot core and a lighter flash (the left-corner break read white)
  void bloom(layer, at, 190, 0.32, PINKR, 0.7, false);
  void bloom(layer, at, 130, 0.28, GOLD, 0.5, false);
  cardFlash(layer, at, 0.18, 0.16);
  void spray(layer, at, 14, "petal", PINKR, [22, 34], 130, 0.45);
  void spray(layer, at, 6, "leaf", LEAFR, [22, 32], 110, 0.45);
  void sparkle(layer, at, 5, 65, 0.4, 14);
  await wait(layer, 0.4);
};

/** Shield hook: a hit only dented the Bloom shield. Small and soft: the shield fades in to 0.55 and out over 0.25 s with a tiny
 * pulse (once), a few petals fall short. No flash, no jolt. */
const shieldAbsorb = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const at = ctx.from;
  const shield = obj(layer, "shield", 140, PINKR, 1.4);
  void spray(layer, at, 5, "petal", PINKR, [20, 28], 60, 0.3);
  await over(layer, 0.25, (t) => {
    const a = 0.55 * Math.sin(t * Math.PI);
    place(shield, at, 0, 1 + 0.04 * Math.sin(t * Math.PI), a, 0, 0.5);
  });
  dropObj(shield);
  await wait(layer, 0.08);
};

/** The summon slot of the caster's side (ui/token-slot.ts, where the board draws the token). */
const tokenSlot = (ctx: VfxCtx): Pt => tokenSlotOf(ctx.from.y < TOKEN_SLOT.bottom.y);

/** R Vuon Thieng: PLANTING. Gold light gathers on Malus; the golden seed arcs into the summon slot where a mound of earth has
 * risen, and sinks into it; roots spread from the mound (flowPath) and the guardian tree of icon R RISES from it in a column
 * of golden light (the hit: bloom, petals and leaves burst, glints); then the token card with frame and HP bar pops in
 * (drawToken) as the tree, mound and light fade, and hands over to the identical board token. */
const plant = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const slot = tokenSlot(ctx);
  const ground = shift(slot, 0, -34);
  await gather(layer, ctx.from, 0.22, "mote", GOLD, 7, 110);
  const seed = obj(layer, "seed", 46);
  const mound = obj(layer, "mound", 110 * 1.35, GOLD, 1.2);
  // b2: centre-first (straight up out of Malus, then over into the slot), not a diagonal lob
  const path = arc(ctx.from, ground, ctx.from.y < TOKEN_SLOT.bottom.y ? 1 : -1);
  const drip = trail(layer);
  let prev = ctx.from;
  await over(layer, 0.32, (k) => {
    const p = path(ease.inOut(k));
    place(seed, p, (dist(prev, p) > 0.5 ? angleOf(prev, p) : 0) + SEED_AIM, 1, 1, 0.3, 0.9);
    drip(p);
    prev = p;
    // the mound of earth heaves up in the slot as the seed comes
    const m = ramp(k, 0.4, 1);
    placeBase(mound, shift(ground, 0, -14), 0.6 + 0.4 * ease.out(m), 0.3 + 0.7 * ease.out(m), m, 0, 0.3);
  });
  // the seed sinks into the earth; the mound squashes and glows
  await over(layer, 0.12, (t) => {
    place(seed, shift(ground, 0, -10 * t), SEED_AIM, 1 - 0.7 * t, 1 - t, 0.6, 0.9);
    placeBase(mound, shift(ground, 0, -14), 1 + 0.08 * Math.sin(t * Math.PI), 1 - 0.12 * Math.sin(t * Math.PI), 1, 0.5 * t, 0.6);
  });
  dropObj(seed);
  void bloom(layer, ground, 140, 0.3, GOLD, 0.9);
  // roots spread from the mound along the ground (code ribbons)
  const roots = [-1, 1, -1, 1].map((side, k) => {
    const a = shift(ground, side * 10, -10);
    const len = k < 2 ? 70 : 46;
    const pts = Array.from({ length: 7 }, (_, j) => {
      const s = j / 6;
      return shift(a, side * len * s, -(k < 2 ? 8 : 18) * s * s - 4 * Math.sin(s * 3 + k));
    });
    return ribbon(layer, pts, MALUS_RAMPS.bark, 14, "flowfibre", false, 0.08, 0.35);
  });
  void over(layer, 0.55, (t) => roots.forEach((r) => r.set(ease.out(ramp(t, 0, 0.45)), ramp(t, 0.6, 1), t * 1.5, 1 - ramp(t, 0.6, 1)))).then(() => roots.forEach((r) => r.done()));
  // the column of golden light and the tree rising out of the mound
  // b2: R is the biggest shape of the kit: tree, column and burst at RG (the tree read as a sapling at 92 px)
  const col1 = grey(layer, "mote", 70 * RG, GOLD, 1.2);
  const core = grey(layer, "mote", 30 * RG, HOT, 1.2);
  const tree = obj(layer, "tree", 92 * RG, GOLD, 1.3);
  const base = shift(ground, 0, -6);
  await over(layer, 0.3, (t) => {
    const f = ease.out(t);
    pose(col1, shift(base, 0, 55 * RG * f), 0, 1, Math.min(1, t * 4) * 0.95, 0.6 + 1.8 * f);
    pose(core, shift(base, 0, 50 * RG * f), 0, 1, Math.min(1, t * 4), 0.6 + 2.6 * f);
    placeBase(tree, base, 0.5 + 0.5 * f, 0.15 + 0.9 * f - 0.05 * ramp(t, 0.8, 1), Math.min(1, t * 3), 0.5, 0.6);
  });
  // HIT: the tree stands; bloom, petals and leaves burst, glints
  (ctx.hops ?? []).forEach((_, i) => ctx.onBeat?.(i));
  void bloom(layer, shift(base, 0, 50 * RG), 240 * RG, 0.45, GOLD, 0.6);
  void spray(layer, shift(base, 0, 60 * RG), 12, "petal", PINKR, [22, 34], 130 * RG, 0.6);
  void spray(layer, shift(base, 0, 60 * RG), 12, "leaf", LEAFR, [24, 36], 120 * RG, 0.55);
  void sparkle(layer, shift(base, 0, 50 * RG), 8, 80 * RG, 0.55, 18);
  // the token pops in WHOLE (frame, art, HP bar: drawToken) while tree, mound and light fade
  const bottom = ctx.from.y < TOKEN_SLOT.bottom.y;
  const maxHp = BALANCE.malus.r2;
  const token = drawToken(layer, { heroId: TREE_TOKEN, frame: bottom ? "slot-ally" : "slot-enemy", hp: maxHp, maxHp, hpColor: bottom ? C.teal : C.enemy }, slot.x, slot.y);
  token.setScale(0, 0, 1);
  void over(layer, 0.4, (t) => {
    pose(col1, shift(base, 0, 55 * RG), 0, 1, 0.95 * (1 - t), 2.4);
    pose(core, shift(base, 0, 50 * RG), 0, 1, 1 - t, 3.2);
    placeBase(tree, base, 1, 1, 1 - ramp(t, 0.3, 1), 0.5 * (1 - t), 0.6);
    placeBase(mound, shift(ground, 0, -14), 1, 1, 1 - ramp(t, 0.2, 0.8), 0, 0.3);
  }).then(() => {
    drop(col1, core);
    dropObj(tree, mound);
  });
  await over(layer, 0.28, (t) => {
    const s = t < 0.6 ? 1.15 * ease.out(t / 0.6) : 1.15 - 0.15 * ease.inOut((t - 0.6) / 0.4);
    const wob = Math.sin(t * Math.PI * 2) * 0.1 * (1 - t);
    if (token.isValid) token.setScale(s * (1 + wob), s * (1 - wob), 1);
  });
  if (token.isValid) token.setScale(1, 1, 1);
  // hand-over: the board draws the identical token under this one once the link has resolved; this one leaves after that
  void wait(layer, 1.0).then(() => token.isValid && token.destroy());
  await wait(layer, 0.15);
};

/** Golden recolour of the replayed CC skill (the Guardian tree gives it back in the colour of the Apple). */
const BOUNCE_HSL: Hsl = { toward: 45, pull: 0.97 };

/** Plays `key` from `from` to `to` inside its own wrapper, every sprite and Graphics recoloured by `hsl` each frame, and waits until
 * it ends (capped at 3 s). The reaction's single beat fires on the replay's beat (or after it). Local copy of lirien-vc's replay. */
const replay = async (ctx: VfxCtx, key: string, from: Pt, to: Pt, hsl: Hsl): Promise<void> => {
  const { layer } = ctx;
  const wrap = new Node("malus-bounce-replay-b3");
  wrap.layer = layer.layer;
  layer.addChild(wrap);
  const recolour = (n: Node): void => {
    const sp = n.getComponent(Sprite);
    if (sp) hslAdjust(sp, hsl);
    const gx = n.getComponent(Graphics);
    if (gx) hslGraphics(gx, hsl);
    n.children.forEach(recolour);
  };
  let fired = false;
  const hero = key.startsWith("basic_") ? key.slice(6) : key.slice(0, key.lastIndexOf("_"));
  const run = effectOf(key)({
    ...ctx,
    layer: wrap,
    from,
    to: [to],
    hero,
    palette: paletteOf(hero),
    hops: [{ from, to, kind: "damage" as const }],
    meta: undefined,
    onBeat: (i) => {
      if (i < 0 || fired) return;
      fired = true;
      ctx.onBeat?.(0);
    },
  }).catch((err) => console.warn("[malus-v5] bounce replay failed", key, err));
  // recolour after every update, so sprites the effect adds later get the material too (once each)
  const tick = (): void => {
    if (wrap.isValid) recolour(wrap);
  };
  director.on(Director.EVENT_AFTER_UPDATE, tick);
  await Promise.race([run, wait(layer, 3)]);
  if (!fired) ctx.onBeat?.(0);
  void wait(layer, 1.2).then(() => {
    director.off(Director.EVENT_AFTER_UPDATE, tick);
    if (wrap.isValid) wrap.destroy();
  });
};

/** Extra key: a CC the Apple removed bounces back to its caster: a short golden bloom on the freed ally, then the ORIGINAL VFX of
 * that CC skill (ctx.meta.answered) replays from the ally to the CC caster, recoloured gold. Without a replayable key: gold motes
 * stream into the CC caster (a hit there). */
const bounce = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const ally = ctx.hops?.[0]?.from ?? ctx.from;
  const foe = ctx.hops?.[0]?.to ?? ctx.to[0] ?? shift(ally, 0, 340);
  const answered = ctx.meta?.answered;
  void bloom(layer, ally, 150, 0.3, GOLD, 0.8);
  if (answered && !answered.startsWith("malus") && hasCustom(answered)) {
    await wait(layer, 0.1);
    await replay(ctx, answered, ally, foe, BOUNCE_HSL);
    await wait(layer, 0.08);
    return;
  }
  await motesTo(layer, ally, foe, 8, 0.24, GOLD, [18, 30], 30);
  ctx.onBeat?.(0);
  hit(layer, foe, ally, 0.9, true, "mote", GOLD);
  await wait(layer, 0.12);
};

defineVariant("malus-v5", "malus", "Malus v5 (concept)", () => {
  preload([...SHARED_PIECES, ...["apple", "seed", "tree", "mound", "root", "blossom", "shield", "petal", "leaf", "mote"].map(S), tokenArt(TREE_TOKEN)]);
  registerSkillVfx(basicKey("malus"), basic, "Đánh thường");
  registerSkillVfx(skillKey("malus", "p"), harvest, "Nội tại (Táo Giải)");
  registerSkillVfx(skillKey("malus", "q"), (ctx) => uproot(ctx), "Bùng Phấn (Q)");
  registerSkillVfx(skillKey("malus", "e"), ward, "Khiên Hoa (E)");
  registerSkillVfx(skillKey("malus", "r"), plant, "Vườn Thiêng (R)");
  registerSkillVfx("malus_qpollen", (ctx) => uproot(ctx, true), "Q · địch có Phấn Hoa");
  registerSkillVfx("malus_wardbreak", wardBreak, "Khiên Hoa vỡ (E)");
  registerSkillVfx("malus_bounce", bounce, "Cây dội khống chế (R)");
  registerSkillVfx("malus_shield_absorb", shieldAbsorb, "Khiên Hoa đỡ đòn");
  registerSkillVfx("malus_shield_break", shieldBreak, "Khiên Hoa vỡ (khiên)");
});
