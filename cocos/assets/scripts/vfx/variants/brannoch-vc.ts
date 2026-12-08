// Variant "brannoch-vc" "concept" (owner 2026-12-03): the locked VFX concept (.claude/concepts/vfx/look.md, split.md) and the owner's
// diagrams art/style-test/heroes/brannoch/vfx/concept2/diagram-{basic,p,q,e,r}.png + NOTES.md. Brannoch is a fighter: every effect lands
// ONLY on the opposite card (the engine hops); nothing is made up. His card stays still and nothing travels from it (melee rule): the
// blow happens AT the target. Everything is one shot; nothing (notch, crack, chain) stays on the board.
// The ONE weapon object is the AXE SEGMENT (painted `axeseg`: crisp flint head + lashing + a short cut-off haft stub, no hand,
// resources/vfx/brannoch-vc/axeseg.png), flown fast by code with afterimages and a soft stone-grey / ember smear ribbon behind it.
// Basic, Q and E use the same object with different motion:
//   basic  small, quick, one VERTICAL chop straight down onto the target centre (0.1 s gather, 0.2 s swing, 0.07 s hit-stop).
//   Q      BIG HORIZONTAL sweep through the card centre (3 smear layers), heavier hit-stop, big burst, then green heal leaves on Brannoch.
//   E      UNDERHAND HOOK from below up into the card's lower edge, the target card tugged toward Brannoch, violet chain links wrap its base.
//   R      gather ember swirl on the target, a big segment falls vertically (blurred), HIT with a golden crack, shockwave, large burst.
//   P      an ember spark flies from the opposite foe back to Brannoch, a fire ring (Momentum +1) lights his card and settles.
// Greyscale `chip` (wood/stone chips) and `glint` leaf sparks are tinted by gradient maps; the violet `chain` link is the E icon's.
// Keys (same as brannoch-v1): basic, P, Q, E, R and brannoch_chainbreak / brannoch_downed / brannoch_return.
import { frameOf } from "../../ui/kit";
import { Color, UITransform, type Graphics, type Node } from "cc";
import { clamp, dist, ease, lerp, mix, over, polar, shift, UP, wait } from "../helpers";
import { angleOf } from "../particles";
import { canvas, col } from "../kit";
import { basicKey, registerSkillVfx, SELF_MOVING, skillKey } from "../registry";
import { defineStackReactions } from "../reactions";
import { boardCardAt } from "../swap";
import { gradientMap } from "../fx/gradient";
import { flash as lightFlash, glow as lightGlow } from "../fx/light";
import type { Ramp } from "../fx/ramps";
import type { Hop, Pt, VfxCtx } from "../types";
import { drop, hash, piece, pose, preload, ramp as smooth, type Layer, type Piece } from "./malus-common";
import { defineVariant } from "./index";

const ROOT = "vfx/brannoch-vc";
const S = (n: string): string => `${ROOT}/${n}`;
/** The icons' light: deep amber -> orange gold -> bright gold -> cream -> white-hot. */
const GOLD: Ramp = [0x5a2204, 0xe07a10, 0xffc23a, 0xfff0b0, 0xffffff];
const GOLD_HEX = ["#8a3a06", "#ffb02e", "#ffe08a", "#fff6d6"];
const WOOD: Ramp = [0x2e1204, 0xa8601a, 0xf0b868, 0xfff2d0, 0xffffff];
const STONE: Ramp = [0x23252f, 0x6c6f80, 0xb4b7c8, 0xeceef8, 0xffffff];
const LEAF: Ramp = [0x0c3a1a, 0x2f9a4a, 0x8fe07a, 0xeaffd8, 0xffffff];
const LEAF_HEX = ["#0c3a1a", "#3aa856", "#9fe88a", "#eaffd8"];
const VIOLET_HEX = ["#3a1470", "#8a4fe0", "#c9a8ff", "#f1e6ff"];
const EMBER = 0xff8a1e;
const HOT = 0xfff3c8;
/** Card size on the board, for the notch, the crack and the chain. */
const HALF_W = 58;
const HALF_H = 62;
/** Direction the painted cutting edge faces in `axeseg` (radians, 0 = right): right and a little down. */
const EDGE = -0.55;

/** The VISUAL centre of the card standing on `at` (the node position is not its centre when the card's anchor is not 0.5). */
let jolted: Node | null = null;
const centreOf = (ctx: VfxCtx, at: Pt): Pt => {
  const card = boardCardAt(ctx.layer, at);
  jolted = card;
  const ut = card?.getComponent(UITransform);
  if (!card || !ut) return at;
  return { x: card.position.x + (0.5 - ut.anchorX) * ut.width, y: card.position.y + (0.5 - ut.anchorY) * ut.height };
};

/** The axe segment sprite is optional: without it the head of the blow is a white-hot point of light. */
let hasSeg = false;
let hasAccel = false;

const hopsOf = (ctx: VfxCtx): Hop[] => ctx.hops ?? ctx.to.map((to) => ({ from: ctx.from, to, kind: "damage" as const }));

// ---- soft drawn light ----

const polygon = (g: Graphics, pts: Pt[], color: number, alpha: number): void => {
  if (pts.length < 3 || alpha <= 0) return;
  g.fillColor = col(color, alpha);
  g.moveTo(pts[0].x, pts[0].y);
  pts.slice(1).forEach((p) => g.lineTo(p.x, p.y));
  g.close();
  g.fill();
};

const lineOf = (g: Graphics, pts: Pt[], w: number, color: number, alpha: number): void => {
  if (pts.length < 2 || alpha <= 0) return;
  g.strokeColor = col(color, alpha);
  g.lineWidth = w;
  g.moveTo(pts[0].x, pts[0].y);
  pts.slice(1).forEach((p) => g.lineTo(p.x, p.y));
  g.stroke();
};

/** Half width of a smear at u (0 tail .. 1 head): thin at both ends, thick in the middle. */
const bulge = (u: number): number => Math.sin(Math.PI * clamp(u, 0, 1)) ** 0.85;

/** Point `t` (0..1) on the quadratic bezier a -> c -> b. */
const quad = (a: Pt, c: Pt, b: Pt, t: number): Pt => mix(mix(a, c, t), mix(c, b, t), t);

/**
 * One smear frame: the ribbon along `pts` (tail -> head), its leading edge on the side `outward(i)` points to. Layers, all feathered:
 * a wide soft ember halo (additive), the stone-grey body, a glowing ember-orange edge and a thin white-hot core.
 */
const smearFrame = (body: Graphics, light: Graphics, pts: Pt[], outward: (i: number) => number, width: number, alpha: number, tint = EMBER): void => {
  if (pts.length < 3 || alpha <= 0) return;
  const n = pts.length;
  const side = (k: number): Pt[] => pts.map((p, i) => polar(p, outward(i), k * width * bulge(i / (n - 1))));
  const ring = (inner: number, outer: number): Pt[] => [...side(outer), ...side(inner).reverse()];
  for (const [k, a] of [[1.9, 0.07], [1.5, 0.1], [1.2, 0.14]] as const) polygon(light, ring(-k * 0.7, k), tint, alpha * a);
  polygon(body, ring(-1.0, 0.8), 0x3a3d4c, alpha * 0.7);
  polygon(body, ring(-0.85, 0.65), 0x7a7d90, alpha * 0.9);
  polygon(body, ring(-0.5, 0.5), 0xc4c7d8, alpha * 0.9);
  polygon(light, ring(0.3, 1.0), tint, alpha * 0.8);
  polygon(light, ring(0.62, 0.92), 0xffc23a, alpha * 0.9);
  polygon(light, ring(0.78, 0.9), HOT, alpha);
};

const grey = (layer: Layer, name: string, w: number, ramp: Ramp = GOLD, gain = 1.1): Piece => {
  const p = piece(layer, S(name), w, true);
  gradientMap(p.sprite, ramp, true, gain);
  return p;
};

// ---- the flying axe segment ----

interface Flight {
  size: number;
  /** Where the segment is at u (0..1 along its whole path). */
  path: (u: number) => Pt;
  width: number;
  /** Perpendicular offsets of the smear layers (one ribbon each). */
  layers?: number[];
  /** Keep the segment's cutting edge facing this angle whatever the path does (R: always down). */
  fixedDir?: number;
  /** Length of the speed streaks at full speed, px (default 1.5 x size). */
  streak?: number;
}

/** Motion direction at u, from the path itself. */
const heading = (f: Flight, u: number): number => f.fixedDir ?? angleOf(f.path(Math.max(0, u - 0.02)), f.path(Math.min(1, u + 0.02)));

/** Slow then fast: the ease-in every swing uses (power 2.2; `hard` = 3 for the R plunge). */
const accelerate = (hard = 2.2) => (t: number): number => clamp(t, 0, 1) ** hard;

/**
 * The axe segment flying along `f.path`, SPEEDING UP: the painted piece with three afterimages spaced by position (close together at
 * the start, spreading wider near the hit), `accel` speed streaks (greyscale sprite tinted ember) growing longer and brighter with the
 * speed, a bright compressed-air wave just before contact, and a soft smear ribbon per layer behind it. `run` plays up to u1; `release`
 * fades everything out. Without the sprites it falls back to ribbons and a white-hot point.
 */
const flight = (ctx: VfxCtx, f: Flight) => {
  const layer = ctx.layer;
  const body = canvas(layer, false);
  const light = canvas(layer);
  // the streaks and the air wave are created first so they sit BEHIND the segment
  const streaks = hasAccel ? piece(layer, S("accel"), f.streak ?? f.size * 1.5, true) : null;
  const wave = hasAccel ? piece(layer, S("accel"), f.size * 1.5, true) : null;
  const ghosts = hasSeg ? [0, 1, 2].map(() => piece(layer, S("axeseg"), f.size, false)) : [];
  const seg = hasSeg ? piece(layer, S("axeseg"), f.size, false) : null;
  const hot = hasSeg ? piece(layer, S("axeseg"), f.size, true) : null;
  // ember sparks peeling off the cutting edge in the fast part
  const sparks = [0, 1, 2, 3, 4].map(() => grey(layer, "glint", 11, GOLD, 1.2));
  if (streaks) gradientMap(streaks.sprite, GOLD, true, 1.25);
  if (wave) gradientMap(wave.sprite, [0x6a3410, 0xffc23a, 0xfff3c8, 0xffffff, 0xffffff], true, 1.4);
  const offsets = f.layers ?? [0];
  const draw = (u: number, a: number, speed: number, clock = 0): void => {
    body.g.clear(); light.g.clear();
    const dir = heading(f, u);
    const lo = Math.max(0, u - 0.5);
    if (speed > 0.12) offsets.forEach((off, i) => {
      const pts = Array.from({ length: 20 }, (_, j) => {
        const uu = lerp(lo, u, j / 19);
        return polar(f.path(uu), heading(f, uu) + UP, off);
      });
      smearFrame(body.g, light.g, pts, (j) => angleOf(pts[Math.max(0, j - 1)], pts[Math.min(pts.length - 1, j + 1)]) + UP, f.width * (1 - 0.25 * i) * speed, a * (1 - 0.22 * i));
    });
    const at = f.path(u);
    const rot = dir - EDGE;
    // afterimages spaced by POSITION: the gap along the path grows with the speed
    const gap = 0.012 + 0.11 * speed;
    if (seg && hot) {
      ghosts.forEach((g, i) => pose(g, f.path(Math.max(0, u - gap * (i + 1))), rot, 1 - 0.04 * (i + 1), a * (0.1 + 0.3 * speed) * (1 - i * 0.28)));
      pose(seg, at, rot, 1, a);
      pose(hot, at, rot, 1.04, a * (0.25 + 0.3 * speed));
    } else {
      light.g.fillColor = col(0xffffff, 0.95 * a);
      light.g.circle(at.x, at.y, 5 + f.width * 0.25);
      light.g.fill();
    }
    if (streaks) {
      const k = 0.25 + 0.95 * speed;
      pose(streaks, polar(at, dir + Math.PI, f.size * 0.5 * k), dir, k, a * speed * 0.95, k * (0.8 + 0.3 * speed));
    }
    if (wave) {
      const w = smooth(speed, 0.8, 1);
      pose(wave, polar(at, dir, f.size * 0.2), dir, 0.22 + 0.14 * w, a * w * 0.4, 0.3 + 0.16 * w);
    }
    const edge = polar(at, dir, f.size * 0.3);
    sparks.forEach((sp, i) => {
      const age = (clock * 2.2 + i / sparks.length) % 1;
      const side = i % 2 ? 0.7 : -0.7;
      const on = smooth(speed, 0.4, 0.7);
      pose(sp, polar(polar(edge, dir + UP * (i % 2 ? 1 : -1), 8 + 6 * age), dir + Math.PI + side, 8 + 40 * age * (0.5 + speed)), dir, 0.7 + 0.4 * (1 - age), a * on * (1 - age) ** 1.2);
    });
  };
  let at = 0;
  let speed = 0;
  return {
    /** Plays up to `u1` in `secs`; `accel` true = the speed builds up (streaks, ghosts, wave grow), false = a steady sweep. */
    run: async (u1: number, secs: number, easing: (t: number) => number = accelerate(), accel = true): Promise<void> => {
      const u0 = at;
      await over(layer, secs, (t) => {
        at = lerp(u0, u1, easing(t));
        speed = accel ? clamp(t, 0, 1) ** 1.6 : 0.2;
        draw(at, Math.min(1, 0.4 + t * 4), speed, t);
      });
      at = u1;
      draw(at, 1, speed, 1);
    },
    /** Holds for the hit-stop (the caller waits), then fades out and removes everything. */
    release: (secs = 0.18): void => {
      void over(layer, secs, (t) => draw(at, 1 - ease.out(t), speed * (1 - t), 1 + t)).then(() => {
        body.done(); light.done(); drop(...ghosts);
        if (seg && hot) drop(seg, hot);
        if (streaks && wave) drop(streaks, wave);
        drop(...sparks);
      });
    },
  };
};

// ---- the hit ----

/** Opens a wood-notch crack at `at`: a V cut along the blow, dark wood inside, gold lips, a white-hot seam; fades away (one shot). */
const notch = (ctx: VfxCtx, at: Pt, blow: number, size: number, secs = 0.45): void => {
  const body = canvas(ctx.layer, false);
  const light = canvas(ctx.layer);
  void over(ctx.layer, secs, (t) => {
    body.g.clear(); light.g.clear();
    const open = ease.out(Math.min(1, t * 8));
    const a = t < 0.25 ? 1 : (1 - (t - 0.25) / 0.75) ** 1.4;
    const len = size * (0.4 + 0.6 * open);
    const spread = 0.36 * open;
    const tip = polar(at, blow + Math.PI, len * 0.3);
    const l = polar(at, blow + spread, len * 0.55);
    const r = polar(at, blow - spread, len * 0.55);
    const l2 = polar(tip, blow + spread * 1.3, len), r2 = polar(tip, blow - spread * 1.3, len);
    polygon(body.g, [tip, l2, polar(at, blow, len * 0.2), r2], 0x6a3a14, a * 0.3);
    lineOf(light.g, [l2, tip, r2], size * 0.22, EMBER, a * 0.35);
    lineOf(light.g, [l2, tip, r2], size * 0.1, 0xffc23a, a * 0.85);
    lineOf(light.g, [l2, tip, r2], 1.6, HOT, a);
    lineOf(light.g, [l, polar(l, blow + spread + 0.5, size * 0.18)], 1.5, 0xffe08a, a * 0.8 * (1 - open * 0.3));
    lineOf(light.g, [r, polar(r, blow - spread - 0.5, size * 0.18)], 1.5, 0xffe08a, a * 0.8 * (1 - open * 0.3));
  }).then(() => { body.done(); light.done(); });
};

/** A golden crack running down the card from top to bottom like a felled trunk splitting (R); fades away. */
const trunkCrack = (ctx: VfxCtx, at: Pt): void => {
  const c = canvas(ctx.layer);
  const top = shift(at, 4, HALF_H + 8);
  const pts = Array.from({ length: 12 }, (_, i) => {
    const u = i / 11;
    return { x: top.x + (hash(i, 5) - 0.5) * 16 * Math.sin(Math.PI * u) - 6 * u, y: top.y - u * (HALF_H * 2 + 16) };
  });
  const branches = [3, 6, 9].map((i, k) => [pts[i], polar(pts[i], (k % 2 ? 0.2 : Math.PI - 0.2) + (hash(k, 3) - 0.5) * 0.5, 22 + 8 * k)]);
  void over(ctx.layer, 0.7, (t) => {
    c.g.clear();
    const run = ease.out(Math.min(1, t * 5));
    const a = t < 0.3 ? 1 : (1 - (t - 0.3) / 0.7) ** 1.5;
    const n = Math.max(2, Math.round(pts.length * run));
    const live = pts.slice(0, n);
    for (const [w, color, k] of [[14, EMBER, 0.28], [7, 0xffb02e, 0.6], [3.5, 0xffe08a, 0.9], [1.4, 0xffffff, 1]] as const) {
      lineOf(c.g, live, w, color, a * k);
      branches.forEach((b, i) => { if (run > (i + 2) / 5) lineOf(c.g, b, w * 0.5, color, a * k * 0.9); });
    }
  }).then(() => c.done());
};

/**
 * The HIT frame at `at`: white-gold flash, a card jolt (along `jdir`, default the blow), a compact wood + stone chip burst
 * (no loose debris) and the notch. `jolt` scales the jolt.
 */
const hit = (ctx: VfxCtx, at: Pt, blow: number, weight = 1, wood = 6, stone = 3, jolt = 1, jdir = blow): void => {
  const layer = ctx.layer;
  void lightFlash(layer, at, { ramp: GOLD_HEX, radius: 90 * weight, rays: 8, rayLen: 0.7, intensity: 1.15, secs: 0.24 }).play();
  const plate = canvas(layer);
  const centre = jolted ? centreOf(ctx, jolted.position) : at;
  void over(layer, 0.16, (t) => {
    plate.g.clear();
    plate.g.fillColor = col(0xfff0c0, 0.7 * (1 - t) ** 2);
    plate.g.roundRect(centre.x - HALF_W, centre.y - HALF_H, HALF_W * 2, HALF_H * 2, 10);
    plate.g.fill();
  }).then(() => plate.done());
  const card = jolted && jolted.isValid ? jolted : boardCardAt(layer, at);
  if (card) {
    const base = { x: card.position.x, y: card.position.y };
    void over(layer, 0.24, (t) => {
      const push = Math.sin(t * 38) * 11 * weight * jolt * (1 - t) ** 2;
      if (card.isValid) card.setPosition(base.x + Math.cos(jdir) * push, base.y + Math.sin(jdir) * push * 0.8);
    }).then(() => { if (card.isValid) card.setPosition(base.x, base.y); });
  }
  const total = wood + stone;
  for (let i = 0; i < total; i++) {
    const isStone = i >= wood;
    const a = blow + (i - (total - 1) / 2) * (2 / Math.max(1, total - 1)) + (hash(i, at.y) - 0.5) * 0.3;
    const p = grey(layer, "chip", isStone ? 9 + hash(i, 3) * 4 : 15 + hash(i, 3) * 8, isStone ? STONE : WOOD, 1.15);
    const reach = (isStone ? 48 : 62 + 24 * hash(i, 7)) * weight;
    const spin = (hash(i, 11) - 0.5) * 6;
    void over(layer, 0.3, (t) => {
      pose(p, shift(polar(at, a, reach * ease.out(t)), 0, -10 * t * t), a + spin * t, 0.8 + 0.4 * (1 - t), Math.min(1, t * 9) * (1 - t) ** 1.4);
    }).then(() => drop(p));
  }
  notch(ctx, at, blow, 50 * weight);
};

const burstRing = (ctx: VfxCtx, at: Pt, size: number, secs = 0.36): void => {
  const c = canvas(ctx.layer);
  void over(ctx.layer, secs, (t) => {
    c.g.clear();
    const r = size * ease.out(t);
    const a = (1 - t) ** 1.6;
    for (const [w, color, k] of [[10, 0xb4560a, 0.3], [4, 0xffc23a, 0.7], [1.5, 0xffffff, 0.95]]) {
      c.g.strokeColor = col(color, a * k);
      c.g.lineWidth = w * (1 - 0.5 * t);
      c.g.ellipse(at.x, at.y - 6, r, r * 0.55);
      c.g.stroke();
    }
  }).then(() => c.done());
};

/** Green heal leaves rising on Brannoch's card (Q's heal): soft leaf sparks and a green glow, on the caster only. */
const heal = async (ctx: VfxCtx, at: Pt, beat: number): Promise<void> => {
  const leaves = [-24, -8, 8, 24].map((x, i) => ({ p: grey(ctx.layer, "glint", 15, LEAF, 1.15), x, i }));
  const glow = lightGlow(ctx.layer, at, { ramp: LEAF_HEX, radius: 62, intensity: 0.75 });
  ctx.onBeat?.(beat);
  await over(ctx.layer, 0.55, (t) => {
    leaves.forEach(({ p, x, i }) => {
      const u = clamp(t * 1.25 - i * 0.07, 0, 1);
      pose(p, shift(at, x + Math.sin(u * 6 + i) * 7, -26 + 64 * ease.out(u)), UP + Math.sin(u * 5 + i) * 0.5, 0.8 + 0.4 * Math.sin(Math.PI * u), Math.sin(Math.PI * u) ** 0.8);
    });
    glow.set(Math.sin(Math.PI * t) * 0.65, 1);
  });
  leaves.forEach(({ p }) => drop(p));
  glow.done();
};

// ---- skills ----

/** A bright diagonal slash flash through `at` (upper-right to lower-left), thin and long, fading fast. */
const slashFlash = (ctx: VfxCtx, at: Pt, len: number): void => {
  const c = canvas(ctx.layer);
  const dir = angleOf(shift(at, len / 2, len / 2.6), shift(at, -len / 2, -len / 2.6));
  void over(ctx.layer, 0.22, (t) => {
    c.g.clear();
    const a = (1 - t) ** 1.7;
    const run = ease.out(Math.min(1, t * 6));
    const from = polar(at, dir + Math.PI, len * 0.5);
    const to = polar(from, dir, len * run);
    for (const [w, color, k] of [[16, EMBER, 0.3], [8, 0xffc23a, 0.6], [3.5, 0xfff3c8, 0.95], [1.4, 0xffffff, 1]] as const) {
      lineOf(c.g, [from, to], w * (1 - 0.4 * t), color, a * k);
    }
  }).then(() => c.done());
};

/** Basic: a small, quick DIAGONAL BACKHAND cut, upper-right to lower-left across the card centre (0.1 gather, 0.15 accelerate). */
const basicChop = async (ctx: VfxCtx, at: Pt): Promise<void> => {
  const start = shift(at, 105, 78);
  const glow = lightGlow(ctx.layer, start, { ramp: GOLD_HEX, radius: 42, intensity: 0.8 });
  await over(ctx.layer, 0.1, (t) => glow.set(Math.sin(Math.PI * t * 0.9), 1)); // gather: ember glow
  glow.done();
  const ctrl = shift(at, 70, 100); // a slight backhand curve
  const f = flight(ctx, { size: 74, width: 14, path: (u) => quad(start, ctrl, at, u) });
  await f.run(1, 0.15, accelerate(2.4));
  const blow = angleOf(ctrl, at);
  await wait(ctx.layer, 0.07); // hit-stop
  hit(ctx, at, blow, 1, 4, 2, 1.4);
  slashFlash(ctx, at, 150);
  burstRing(ctx, at, 70, 0.24);
  f.release(0.25);
};

/** Q: a BIG HORIZONTAL sweep through the card centre, 3 smear layers, heavier hit-stop, big burst. */
const bigSweep = async (ctx: VfxCtx, at: Pt): Promise<void> => {
  const path = (u: number): Pt => ({ x: at.x + (u - 0.5) * 340, y: at.y + 46 * (2 * u - 1) ** 2 - 4 });
  const f = flight(ctx, { size: 124, width: 30, layers: [0, 20, -20], path });
  const glow = lightGlow(ctx.layer, path(0), { ramp: GOLD_HEX, radius: 56, intensity: 0.8 });
  await over(ctx.layer, 0.12, (t) => glow.set(Math.sin(Math.PI * t * 0.9), 1));
  glow.done();
  await f.run(0.5, 0.3);
  await wait(ctx.layer, 0.1); // heavier hit-stop
  hit(ctx, at, 0, 1.25, 8, 4, 1.4);
  burstRing(ctx, at, 100);
  await f.run(0.72, 0.1, ease.out, false);
  f.release(0.2);
};

/** Violet chain links wrapping the base of the card centred at `at`, then fading (E, after the hit). */
const chainWrap = async (ctx: VfxCtx, at: Pt): Promise<void> => {
  const layer = ctx.layer;
  const links = [-42, -14, 14, 42].map((x, i) => {
    const p = piece(layer, S("chain"), 56, false);
    p.sprite.color = new Color(170, 110, 245, 255);
    return { p, x, i };
  });
  const glow = canvas(layer);
  const base = (x: number): Pt => ({ x: at.x + x, y: at.y - HALF_H + 8 + 5 * Math.cos((x / HALF_W) * 1.4) });
  await over(layer, 0.32, (t) => {
    const a = Math.min(1, t * 6) * (1 - smooth(t, 0.6, 1));
    glow.g.clear();
    const run = ease.out(Math.min(1, t * 3));
    links.forEach(({ p, x, i }) => pose(p, base(x), (i % 2 ? 0.25 : -0.25) + (hash(i, 1) - 0.5) * 0.2, 0.7 + 0.3 * run, a * (run > i / 5 ? 1 : 0)));
    const line = [-HALF_W, -24, 0, 24, HALF_W].map((x) => base(x));
    lineOf(glow.g, line, 12, 0x7a3fd8, a * 0.3);
    lineOf(glow.g, line, 4, 0xc9a8ff, a * 0.6);
  });
  links.forEach(({ p }) => drop(p));
  glow.done();
};

const inOut = (t: number): number => (t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t));

/**
 * E (it PULLS, owner 2026-12-03): an UNDERHAND HOOK from below catches the chosen enemy card's lower edge. If it is not already
 * opposite Brannoch, the card is DRAGGED flat (the hooked card and the one opposite trade places) into the opposite slot with the
 * segment riding its edge; then the hit and the violet chain links wrap the card base. An already-opposite target is just hit
 * (the card tugged a little toward Brannoch). The effect moves the cards itself (SELF_MOVING): the board applies the engine's lane
 * change silently afterwards.
 */
const hookUp = async (ctx: VfxCtx, target: Pt, beat: number): Promise<void> => {
  const layer = ctx.layer;
  const mine = ctx.rows.ally.findIndex((p) => dist(p, ctx.from) < 40);
  const opposite = (mine >= 0 ? ctx.rows.foe[mine] : null) ?? target;
  const pulled = dist(target, opposite) > 30;
  const cardT = boardCardAt(layer, target);
  const cardO = pulled ? boardCardAt(layer, opposite) : null;
  const edge = (p: Pt): Pt => shift(p, 6, -HALF_H + 18);
  const contact = edge(target);
  const start = shift(target, -70, -170);
  const ctrl = shift(target, -76, -62);
  const f = flight(ctx, { size: 104, width: 18, layers: [0, 10], path: (u) => quad(start, ctrl, contact, u) });
  await f.run(1, 0.22);
  await wait(layer, 0.05);
  let landed = target;
  if (pulled) {
    // hooked: a small catch flash, then the cards trade places while the segment drags the hooked card's edge
    void lightFlash(layer, contact, { ramp: GOLD_HEX, radius: 46, rays: 6, intensity: 0.9, secs: 0.18 }).play();
    f.release(0.05);
    const drag = flight(ctx, { size: 104, width: 14, path: (u) => mix(contact, edge(opposite), u) });
    const baseT = cardT ? { x: cardT.position.x, y: cardT.position.y } : null;
    const baseO = cardO ? { x: cardO.position.x, y: cardO.position.y } : null;
    const dx = opposite.x - target.x, dy = opposite.y - target.y;
    const slide = over(layer, 0.34, (t) => {
      const k = inOut(t);
      if (cardT?.isValid && baseT) cardT.setPosition(baseT.x + dx * k, baseT.y + dy * k);
      if (cardO?.isValid && baseO) cardO.setPosition(baseO.x - dx * k, baseO.y - dy * k);
    });
    await Promise.all([drag.run(1, 0.34, inOut, false), slide]);
    landed = opposite;
    jolted = cardT && cardT.isValid ? cardT : null;
    const centre = jolted ? centreOf(ctx, landed) : landed;
    jolted = cardT && cardT.isValid ? cardT : jolted;
    hit(ctx, centre, UP, 1, 5, 2, 1.0);
    ctx.onBeat?.(beat);
    drag.release(0.2);
    await chainWrap(ctx, landed);
    return;
  }
  hit(ctx, contact, UP, 1, 5, 2, 0.55, angleOf(target, ctx.from));
  ctx.onBeat?.(beat);
  f.release(0.2);
  await chainWrap(ctx, landed);
};

const hook = async (ctx: VfxCtx): Promise<void> => {
  const hops = hopsOf(ctx);
  if (!hops.length) return;
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    if (h.kind !== "damage") { ctx.onBeat?.(i); continue; }
    await hookUp(ctx, centreOf(ctx, h.to), i);
    await wait(ctx.layer, 0.12);
  }
};

/**
 * R: a long rise (0.35 s) high above the target with embers and dust sucked up, then a straight vertical plunge (0.25 s) that
 * accelerates hard (pressure cone, streaks, air wave), a 0.12 s hit-stop, a big impact + ground shockwave rings + chips, a slow fade.
 */
const felling = async (ctx: VfxCtx, at: Pt): Promise<void> => {
  const layer = ctx.layer;
  const apex = shift(at, 0, 270);
  const low = shift(at, 0, 60);
  const path = (u: number): Pt => (u < 0.4 ? mix(low, apex, u / 0.4) : mix(apex, at, (u - 0.4) / 0.6));
  const f = flight(ctx, { size: 160, width: 36, layers: [0, 14, -14], path, fixedDir: -UP, streak: 330 });
  const glow = lightGlow(layer, at, { ramp: GOLD_HEX, radius: 82, intensity: 0.85, rays: 4, rayLen: 0.5 });
  const motes = Array.from({ length: 10 }, (_, i) => grey(layer, "glint", 10 + (i % 3) * 3, GOLD, 1.1));
  const rise = f.run(0.4, 0.35, ease.out, false);
  // embers and dust sucked up around the target and toward the rising segment
  void over(layer, 0.35, (t) => {
    glow.set(Math.sin(Math.PI * t * 0.95) * 0.9, 0.7 + 0.5 * t, t * 2);
    motes.forEach((m, i) => {
      const u = clamp(t * 1.2 - i * 0.04, 0, 1);
      const a = i * 0.63 + u * 3;
      pose(m, shift(at, Math.cos(a) * 44 * (1 - u * 0.6), -50 + 250 * ease.in(u) * 0.6 + Math.sin(a) * 10), UP, 0.7, Math.sin(Math.PI * u) ** 0.8);
    });
  }).then(() => { motes.forEach((m) => drop(m)); glow.done(); });
  await rise;
  await wait(layer, 0.03);
  await f.run(1, 0.25, accelerate(3));
  await wait(layer, 0.12);
  hit(ctx, at, -UP, 1.6, 10, 5, 1.7);
  burstRing(ctx, at, 150, 0.45);
  burstRing(ctx, at, 100, 0.3);
  f.release(0.4);
};

/** Plays the damage hops of a slot; never invents a target (opposite only). The caster's card stays still. */
const strike = async (ctx: VfxCtx, slot: "basic" | "q" | "r"): Promise<void> => {
  const hops = hopsOf(ctx);
  if (!hops.length) return;
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    if (h.kind === "heal") { await heal(ctx, h.to, i); continue; }
    if (h.kind !== "damage") { ctx.onBeat?.(i); continue; }
    const to = centreOf(ctx, h.to);
    if (slot === "basic") await basicChop(ctx, to);
    else if (slot === "q") await bigSweep(ctx, to);
    else await felling(ctx, to);
    ctx.onBeat?.(i);
    await wait(ctx.layer, 0.16);
  }
  await wait(ctx.layer, 0.08);
};

/**
 * P: Momentum. An ember spark flies from the opposite foe back to Brannoch (0.2 s), a fire ring lights his card (+1), then settles
 * (0.3 s). A glow only: no flash, no jolt, so it never looks like he hits himself. `loss`: no spark, the ring only dims and sinks.
 */
const momentum = async (ctx: VfxCtx, loss = false): Promise<void> => {
  const layer = ctx.layer;
  const me = ctx.from;
  const idx = ctx.rows.ally.findIndex((p) => dist(p, me) < 40);
  const foe = (idx >= 0 ? ctx.rows.foe[idx] : null) ?? ctx.rows.foe[2] ?? shift(me, 0, 230);
  if (!loss) {
    const ctrl = shift(mix(foe, me, 0.5), 70, 40);
    const body = canvas(layer, false);
    const light = canvas(layer);
    await over(layer, 0.2, (t) => {
      body.g.clear(); light.g.clear();
      const u = ease.in(t);
      const pts = Array.from({ length: 16 }, (_, j) => quad(foe, ctrl, me, lerp(Math.max(0, u - 0.5), u, j / 15)));
      smearFrame(body.g, light.g, pts, (j) => angleOf(pts[Math.max(0, j - 1)], pts[Math.min(15, j + 1)]) + UP, 9, Math.min(1, t * 6), 0xff6a14);
      const head = quad(foe, ctrl, me, u);
      light.g.fillColor = col(0xffffff, 0.95);
      light.g.circle(head.x, head.y, 5);
      light.g.fill();
    });
    body.done(); light.done();
  }
  const ring = canvas(layer);
  const halo = lightGlow(layer, me, { ramp: GOLD_HEX, radius: 84, intensity: loss ? 0.35 : 0.75, soft: 0.7 });
  const sparks = [0, 1, 2].map((i) => grey(layer, "glint", 13 - i * 2, GOLD, loss ? 0.7 : 1.15));
  await over(layer, loss ? 0.4 : 0.45, (t) => {
    ring.g.clear();
    const grow = ease.out(Math.min(1, t / 0.33));
    const a = (t < 0.33 ? 1 : (1 - (t - 0.33) / 0.67) ** 1.4) * (loss ? 0.55 : 1);
    const r = (loss ? 80 - 22 * t : 52 + 18 * grow) * (loss ? 1 : 1);
    for (let k = 0; k < 3; k++) {
      const a0 = t * 7 + k * 2.1;
      const pts = Array.from({ length: 12 }, (_, j) => polar(me, a0 + (j / 11) * 1.5, r));
      lineOf(ring.g, pts, 9, EMBER, a * 0.35);
      lineOf(ring.g, pts, 4, 0xffc23a, a * 0.85);
      lineOf(ring.g, pts, 1.4, HOT, a);
    }
    halo.set(a * 0.8, 1);
    sparks.forEach((p, i) => {
      const u = clamp(t * 1.4 - i * 0.12, 0, 1);
      pose(p, polar(me, 1 + i * 2.1 + t * 3, r - 4), UP, 0.8, Math.sin(Math.PI * u) * a);
    });
  });
  ring.done(); halo.done();
  sparks.forEach((p) => drop(p));
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    if (hops[i].kind === "heal") await heal(ctx, hops[i].to, i);
    else ctx.onBeat?.(i);
  }
};

/** The R card coming back to the hand: a small gold card flying up from Brannoch (explicit reaction key only). */
const returnedCard = async (ctx: VfxCtx): Promise<void> => {
  const c = canvas(ctx.layer, false), glow = canvas(ctx.layer);
  const start = shift(ctx.from, 0, 45);
  const end = shift(ctx.from, 0, ctx.from.y < 0 ? -160 : 160);
  await over(ctx.layer, 0.28, (t) => {
    const at = mix(start, end, ease.in(t));
    const s = 1 - t * 0.5, a = Math.min(1, t * 6) * (1 - smooth(t, 0.65, 1));
    c.g.clear(); glow.g.clear();
    c.g.fillColor = col(0x4a2208, a);
    c.g.roundRect(at.x - 20 * s, at.y - 28 * s, 40 * s, 56 * s, 4); c.g.fill();
    c.g.strokeColor = col(0xffc23a, a); c.g.lineWidth = 1.4;
    c.g.roundRect(at.x - 20 * s, at.y - 28 * s, 40 * s, 56 * s, 4); c.g.stroke();
    lineOf(glow.g, [shift(at, 0, 18 * s), at, shift(at, 0, -18 * s)], 6 * s, 0xffc23a, a);
  });
  c.done(); glow.done();
  hopsOf(ctx).forEach((_h, i) => ctx.onBeat?.(i));
};

defineVariant("brannoch-vc", "brannoch", "Thợ săn: Đà, mảnh rìu đá, móc xích và nhát đốn cuối (concept)", () => {
  preload([S("chain"), S("chip"), S("glint"), "vfx/malus/glowg"]);
  void frameOf(S("accel")).then((f) => { if (f) { f.packable = false; hasAccel = true; preload([S("accel")]); } });
  void frameOf(S("axeseg")).then((f) => { if (f) { f.packable = false; hasSeg = true; preload([S("axeseg")]); } });
  // a Momentum gain (a hit that lands on the opposite) plays P on Brannoch once per change, after the links
  defineStackReactions({ "brannoch.momentum": skillKey("brannoch", "p") });
  registerSkillVfx(basicKey("brannoch"), (ctx) => strike(ctx, "basic"), "Đánh thường");
  registerSkillVfx(skillKey("brannoch", "p"), (ctx) => momentum(ctx), "Momentum (P)");
  registerSkillVfx(skillKey("brannoch", "q"), (ctx) => strike(ctx, "q"), "Felling Arc (Q)");
  registerSkillVfx(skillKey("brannoch", "e"), hook, "Timber Hook (E)");
  SELF_MOVING.add(skillKey("brannoch", "e")); // the hook drags the card itself
  registerSkillVfx(skillKey("brannoch", "r"), (ctx) => strike(ctx, "r"), "Last Fell (R)");
  registerSkillVfx("brannoch_chainbreak", (ctx) => momentum(ctx, true), "Đứt chuỗi · mất Đà");
  registerSkillVfx("brannoch_downed", (ctx) => momentum(ctx, true), "Bị hạ · mất Đà");
  registerSkillVfx("brannoch_return", returnedCard, "Hạ gục · lá R về tay");
});
