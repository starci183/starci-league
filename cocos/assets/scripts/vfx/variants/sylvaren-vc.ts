// Variant "sylvaren-vc" "concept" (owner 2026-12-02): the locked VFX concept (.claude/concepts/vfx/look.md, split.md); split table
// art/style-test/heroes/sylvaren/vfx/v-concept/split.md. Sylvaren is a MARKSMAN: arrows really fly from his card. Every arrow is the
// locked prop (art/props/sylvaren_arrow: living-wood shaft, vine, three leaf fletchings, leaf-shaped steel head), painted as
// resources/vfx/sylvaren-vc/arrow.png LYING ON ITS AXIS: tail at the left, head at the right, shaft on the horizontal midline, so
// rotating it by the flight angle puts the shaft exactly along the flight (AXIS below corrects the painted piece's own tilt).
// Painted: `arrow`, `trunk` (the bark of icon P), `snare` (icon E's noose); `leaf` is a greyscale piece tinted by gradient map.
// Code: light (fx/light.ts flash/glow), fx/motion.ts `motionTrail` on EVERY arrow (ghosts + speed line + stretch), vines =
// fx/flow.ts `flowPath` (a thorn vine grows along Q's flight, E's spiral and noose, P's seedling), the card jolt, timing.
// Three beats once: gather (draw) -> HIT (arrow lands, ground flash, compact leaf burst) -> soft fade. Nothing stays on the board.
// The marks themselves are the kit's Dấu Tên (no damage now): a landing arrow sticks at the foot of the foe slot for a moment.
//
// basic   one small arrow flies flat and fast to the foe slot and sticks in the ground. ~0.7 s.
// P       Seedling Arrows (icon P): an arrow flies into a tree trunk, sticks, glows and sprouts a seedling vine, then BOUNCES back
//         out of the trunk, tumbling away (owner idea). ~1.5 s.
// Q       Thornshot (icon Q): the arrow is drawn to full draw and quivers, flies fast; a thorn vine grows along its path (flowPath)
//         and withdraws; a bigger landing flash. ~1.3 s.
// E       Leafstep (icon E): a leaf swirl and a spiral vine wrap his card; a trap arrow flies to the attacker's slot and a vine
//         noose grows tight on the ground (picture of the trap only). The dash itself is the shared lift/slide move. ~1.4 s.
// R       Verdant Volley (icon R): a big draw, a fan of arrows loosed high, then a pair comes down on each slot in engine order.
// sylvaren_mark  one wave of marks detonating on a slot (meta.form passive | Q | R): arrows rain onto it, then the hit.
// Keys (same as sylvaren-v1): basic, P, Q, E, R, the move trail and sylvaren_mark.
import { Color } from "cc";
import { ease, emit, mix, over, polar, shift, TAU, UP, wait } from "../helpers";
import { angleOf, dist } from "../particles";
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import { boardCardAt, registerMoveTrail, type TrailMaker } from "../swap";
import { dissolver } from "../fx/dissolve";
import { flowPath, type Flow } from "../fx/flow";
import { gradientMap } from "../fx/gradient";
import { flash as lightFlash, glow as lightGlow } from "../fx/light";
import { motionTrail, type MotionTrail } from "../fx/motion";
import type { Ramp } from "../fx/ramps";
import type { Hop, Pt, VfxCtx } from "../types";
import { drop, footOf, hash, piece, pose, poseBase, preload, ramp as smooth, type Layer, type Piece } from "./malus-common";
import { defineVariant } from "./index";

const ROOT = "vfx/sylvaren-vc";
const S = (n: string): string => `${ROOT}/${n}`;
/** Dark forest green under every painted arrow: darker than the board so the arrow reads. */
const RIM = new Color(12, 38, 14, 255);
/** The icons' light: deep forest -> leaf green -> lime -> pale lime -> white-hot. */
const LEAF: Ramp = [0x06220a, 0x2c7a1e, 0x7fcf3c, 0xd2ff94, 0xf4ffe0];
const VINE: Ramp = [0x0a2a0a, 0x3a8a20, 0x8fd44a, 0xe0ffa8, 0xffffff];
const GREEN_HEX = ["#0c3a10", "#4fb03a", "#b4f064", "#f2ffd8"];
const LIME = 0x9fe070;
const HOT = 0xf4ffe6;
const GOLD = 0xe8c860;
const SPARKS = [HOT, LIME, GOLD];
/** The arrow's board length (px) at scale 1. */
const ARROW_W = 290;
/** Thickness of the painted arrow on the board (the picture is very slim; 1 = as painted). */
const TH = 2.4;
/**
 * The painted arrow's own axis: the angle (rad) of its shaft in the picture and how far the shaft sits from the picture's
 * centre line (px at ARROW_W, + = above). Measured on the cut (see the sprite log); 0 / 0 when it is perfectly level.
 */
const AXIS = 0.0069;
const AXIS_OFFSET = -0.5;

const hopsOf = (ctx: VfxCtx): Hop[] | null => (ctx.hops && ctx.hops.length ? ctx.hops : null);
const slotsOf = (ctx: VfxCtx): Pt[] => {
  const hops = hopsOf(ctx);
  return hops ? [...new Map(hops.map((h) => [`${h.to.x},${h.to.y}`, h.to])).values()] : ctx.to.length ? ctx.to : [polar(ctx.from, UP, 280)];
};
/** The ground point of a slot where an arrow lands (the card's foot). */
const groundOf = (slot: Pt): Pt => shift(footOf(slot), 0, 18);

// ---- the arrow ----

interface Arrow {
  /** Puts the arrow with its TIP at `tip`, flying/pointing along `dir`, scale s, opacity 0..1. */
  place: (tip: Pt, dir: number, s: number, a: number) => void;
  /** Same, then updates the motion trail (call while it flies; `t` 0..1 of the flight). */
  fly: (tip: Pt, dir: number, s: number, t: number, a?: number) => void;
  done: () => void;
  body: Piece;
}

const makeArrow = (layer: Layer, trail = true, k = 1): Arrow => {
  const w = ARROW_W * k;
  const rim = piece(layer, S("arrow"), w * 1.05, false);
  rim.sprite.color = RIM;
  const body = piece(layer, S("arrow"), w, false);
  let mt: MotionTrail | null = null;
  const place: Arrow["place"] = (tip, dir, s, a) => {
    const centre = polar(tip, dir, -(w * s) / 2);
    // the shaft's own offset from the picture's centre line, turned with the arrow
    const c = polar(centre, dir + UP, -AXIS_OFFSET * k * s);
    pose(rim, shift(c, 0, -1), dir - AXIS, s, a * 0.75, s * TH * 1.15);
    pose(body, c, dir - AXIS, s, a, s * TH);
  };
  return {
    body,
    place,
    fly: (tip, dir, s, t, a = 1) => {
      place(tip, dir, s, a);
      if (!trail) return;
      if (!mt) mt = motionTrail(layer, body.node, { ramp: LEAF, ghosts: 3, spacing: 22 * k, fade: 0.45, streak: 1, streakLen: 3, stretch: 1.06, glint: 0.8 });
      mt.update(polar(tip, dir, -(w * s) / 2), dir, t);
    },
    done: () => {
      mt?.done();
      drop(rim, body);
    },
  };
};

/** Flies an arrow's tip from `a` to `b` along a shallow arc (`bow` px up) over `secs`; resolves on contact. */
const shoot = (layer: Layer, arrow: Arrow, a: Pt, b: Pt, secs: number, bow = 40, s = 1, easing: (t: number) => number = ease.in): Promise<void> => {
  let prev = a;
  return over(layer, secs, (t) => {
    const e = easing(t);
    const p = shift(mix(a, b, e), 0, bow * Math.sin(e * Math.PI));
    const dir = dist(prev, p) > 0.5 ? angleOf(prev, p) : angleOf(a, b);
    prev = p;
    arrow.fly(p, dir, s, t, Math.min(1, t * 6));
  });
};

/** A planted arrow: sticks a moment with a small quiver, then fades out soft. */
const stick = (layer: Layer, arrow: Arrow, tip: Pt, dir: number, s = 1, hold = 0.22, fade = 0.3): Promise<void> =>
  over(layer, hold + fade, (t) => {
    const T = hold + fade;
    const k = t * T;
    const quiver = k < 0.16 ? Math.sin(k * 120) * 3 * (1 - k / 0.16) : 0;
    arrow.place(polar(tip, dir, 0), dir + quiver * 0.012, s, 1 - smooth(k, hold, T));
  }).then(() => arrow.done());

// ---- leaves, light, vines ----

const leafOf = (layer: Layer, w: number, gain = 1.1): Piece => {
  const p = piece(layer, S("leaf"), w, false);
  gradientMap(p.sprite, LEAF, false, gain);
  return p;
};

/** Leaves flung along `dir`, spinning and fading (compact: they stay near the hit). */
const leafBurst = (layer: Layer, at: Pt, dir: number, n: number, reach = 70, spread = 1.6): Promise<void> => {
  const ls = Array.from({ length: n }, (_, i) => ({ p: leafOf(layer, 46 + 14 * hash(i, at.x)), a: dir + (hash(i, at.y, 3) - 0.5) * spread, r: reach * (0.6 + 0.6 * hash(i, 7)), spin: (hash(i, 9) - 0.5) * 8 }));
  return over(layer, 0.45, (t) => {
    const f = ease.out(t);
    ls.forEach(({ p, a, r, spin }) => pose(p, shift(polar(at, a, 10 + r * f), 0, 14 * t), a + spin * t, 0.8 + 0.3 * (1 - t), Math.min(1, t * 8) * (1 - smooth(t, 0.55, 1))));
  }).then(() => ls.forEach(({ p }) => drop(p)));
};

/** The HIT light on a point: a compact green-white flash with a few rays, and glints. */
const landFlash = (layer: Layer, at: Pt, radius: number, secs = 0.24): void => {
  void lightFlash(layer, at, { ramp: GREEN_HEX, radius, rays: 8, rayLen: 0.7, intensity: 1.1, secs }).play();
  emit(layer, at, { color: SPARKS, kind: "dot", life: [0.2, 0.34], size: [8, 2], alpha: 0.9, speed: [50, 140], angle: [0.3, Math.PI - 0.3], gravity: -240 });
};

/** A card jolting away from `from` (the same small shake as every hit). */
const jolt = (layer: Layer, at: Pt, from: Pt, weight = 1): void => {
  const card = boardCardAt(layer, at);
  if (!card) return;
  const dir = dist(from, at) > 1 ? angleOf(from, at) : -UP;
  const base = { x: card.position.x, y: card.position.y };
  void over(layer, 0.2, (t) => {
    const push = Math.sin(t * 34) * 7 * weight * (1 - t) ** 2;
    if (card.isValid) card.setPosition(base.x + Math.cos(dir) * push, base.y + Math.sin(dir) * push);
  }).then(() => { if (card.isValid) card.setPosition(base.x, base.y); });
};

/** A card hit now (a summon target, a heal-or-damage hop): flash, jolt, leaves. */
const hitOn = (layer: Layer, at: Pt, from: Pt, k = 1): void => {
  landFlash(layer, at, 70 * k, 0.22);
  jolt(layer, at, from, k);
  void leafBurst(layer, at, dist(from, at) > 1 ? angleOf(from, at) : UP, Math.round(4 * k), 70 * k);
};

/** Leaves of light rising from a card (a heal hop). */
const healLeaves = (layer: Layer, at: Pt): void => {
  const ls = [-18, 0, 18].map((x, i) => ({ p: leafOf(layer, 26), x, i }));
  const g = lightGlow(layer, at, { ramp: GREEN_HEX, radius: 55, intensity: 0.7 });
  void over(layer, 0.45, (t) => {
    ls.forEach(({ p, x, i }) => pose(p, shift(at, x + Math.sin(t * 5 + i) * 5, -20 + 56 * ease.out(t)), UP, 0.9, Math.min(1, t * 8) * (1 - t) ** 1.3));
    g.set(Math.sin(Math.PI * t) * 0.6, 1);
  }).then(() => { ls.forEach(({ p }) => drop(p)); g.done(); });
};

/** A thorn vine (flowPath) grown along `pts`: `set` as the head grows (reveal) and the tail withdraws (cut). */
const vineOf = (layer: Layer, pts: Pt[], width = 26): Flow => flowPath(layer, pts, { texture: "vfx/malus/flowfibre", ramp: VINE, width, head: 0.18, tail: 0.36, additive: false, density: 0.9 });

/** A shallow wave from `a` to `b` (the vine's meander). */
const wavePts = (a: Pt, b: Pt, amp: number, turns = 1.5, n = 14): Pt[] => {
  const ang = angleOf(a, b);
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    return polar(mix(a, b, t), ang + UP, Math.sin(t * Math.PI * 2 * turns) * amp * Math.sin(Math.PI * t) ** 0.7);
  });
};

/** A short quiet inward gather of leaf glints toward the caster (the draw). */
const gather = (layer: Layer, at: Pt, secs: number, r = 90): Promise<void> => {
  const ls = Array.from({ length: 6 }, (_, i) => ({ p: leafOf(layer, 28 + 8 * hash(i, 3)), a0: (i / 6) * TAU + hash(i, at.x) }));
  return over(layer, secs, (t) => {
    const f = ease.in(t);
    ls.forEach(({ p, a0 }) => {
      const a = a0 + f * 3;
      pose(p, polar(at, a, r * (1 - f) + 8), a + Math.PI / 2, 1 - 0.4 * f, Math.min(1, t * 4) * (1 - smooth(t, 0.85, 1)));
    });
  }).then(() => ls.forEach(({ p }) => drop(p)));
};

// ---- shots ----

/** One arrow that lands on `slot`'s ground: forms at the bow side, flies flat and fast, sticks. Resolves on contact. */
const plantShot = async (layer: Layer, from: Pt, slot: Pt, o: { s?: number; secs?: number; flashR?: number } = {}): Promise<void> => {
  const s = o.s ?? 0.85;
  const g = groundOf(slot);
  const dir0 = angleOf(from, g);
  const start = polar(from, dir0, 70);
  const arrow = makeArrow(layer);
  await over(layer, 0.08, (t) => arrow.place(polar(start, dir0, ARROW_W * s * 0.3 * (1 - t)), dir0, s, Math.min(1, t * 3)));
  const tip = shift(g, 0, 6);
  await shoot(layer, arrow, start, tip, o.secs ?? 0.22, 36, s);
  const land = angleOf(shift(start, 0, 0), tip);
  landFlash(layer, g, o.flashR ?? 95);
  void leafBurst(layer, g, UP, 4, 80);
  void stick(layer, arrow, tip, land, s);
};

/** Basic: one small arrow into the attacked foe's slot; a summon target (hit now) takes the impact. */
const basic = async (ctx: VfxCtx): Promise<void> => {
  const { layer, from } = ctx;
  const hops = hopsOf(ctx);
  const slots = slotsOf(ctx);
  for (let i = 0; i < slots.length; i++) {
    await plantShot(layer, from, slots[i], { s: 0.8, secs: 0.2 });
    if (hops?.[i]?.kind === "damage") hitOn(layer, slots[i], from, 0.7);
    ctx.onBeat?.(i);
  }
  await wait(layer, 0.25);
};

/** Q Thornshot: leaves gather, the arrow is drawn back and quivers, flies fast; a thorn vine grows along its path and withdraws. */
const thornshot = async (ctx: VfxCtx): Promise<void> => {
  const { layer, from } = ctx;
  const hops = hopsOf(ctx);
  const slots = slotsOf(ctx);
  for (let i = 0; i < slots.length; i++) {
    const slot = slots[i];
    const g = groundOf(slot);
    const dir = angleOf(from, g);
    void gather(layer, polar(from, dir, 40), 0.3, 100);
    const arrow = makeArrow(layer, true, 1.15);
    const s = 1;
    const nock = polar(from, dir, 80);
    const glow = lightGlow(layer, polar(nock, dir, 40), { ramp: GREEN_HEX, radius: 70, intensity: 0.8 });
    // the draw: the arrow slides back to full draw, then quivers with light along it
    await over(layer, 0.32, (t) => {
      const back = 30 * ease.out(t);
      const q = t > 0.6 ? Math.sin(t * 90) * 2.2 : 0;
      arrow.place(polar(polar(nock, dir, -back), dir + UP, q), dir, s, Math.min(1, t * 3));
      glow.set(Math.min(1, t * 1.4) * 0.8, 0.6 + 0.5 * t);
    });
    glow.done();
    const start = polar(nock, dir, -30);
    const tip = shift(g, 0, 6);
    const pts = wavePts(polar(from, dir, 60), g, 14, 1.2);
    const vine = vineOf(layer, pts, 26);
    // released: flat and fast, the vine growing along the path behind the head
    await over(layer, 0.2, (t) => {
      const p = mix(start, tip, ease.in(t));
      arrow.fly(p, dir, s, t, 1);
      vine.set(ease.in(t), Math.max(0, ease.in(t) - 0.55), t * 1.2, 0.95);
    });
    ctx.onBeat?.(i);
    landFlash(layer, g, 95, 0.28);
    void lightFlash(layer, g, { ramp: GREEN_HEX, radius: 130, rays: 12, rayLen: 0.9, intensity: 1.1, secs: 0.34 }).play();
    void leafBurst(layer, g, UP, 5, 80);
    if (hops?.[i]?.kind === "damage") hitOn(layer, slot, from, 1);
    void over(layer, 0.34, (t) => vine.set(1, ease.out(t), 0.25 + t * 0.6, 0.95 * (1 - smooth(t, 0.55, 1)))).then(() => vine.done());
    void stick(layer, arrow, tip, dir, s, 0.3);
  }
  await wait(layer, 0.3);
};

/** P Seedling Arrows: an arrow flies into a tree trunk, sticks, glows and sprouts a seedling vine, then bounces back out (owner idea). */
const seedling = async (ctx: VfxCtx): Promise<void> => {
  const { layer, from } = ctx;
  const slot = ctx.to[0] ?? polar(from, UP, 280);
  const g = groundOf(slot);
  // the trunk of icon P grows from the ground of the slot, its glow along its edge
  const trunk = piece(layer, S("trunk"), 54, false);
  const glowT = lightGlow(layer, shift(g, 0, 44), { ramp: GREEN_HEX, radius: 90, intensity: 0.55, soft: 0.8 });
  const dirIn = angleOf(from, shift(g, 0, 44));
  const hitAt = shift(g, 0, 50);
  await over(layer, 0.22, (t) => {
    const k = ease.out(t);
    poseBase(trunk, g, 1, 0.25 + 0.75 * k, Math.min(1, t * 4));
    glowT.set(0.5 * k, 0.8 + 0.3 * k);
  });
  void leafBurst(layer, g, UP, 3, 50);
  // the arrow: from the bow side, fast, into the bark
  const arrow = makeArrow(layer);
  const s = 0.95;
  const start = polar(from, dirIn, 70);
  await over(layer, 0.08, (t) => arrow.place(polar(start, dirIn, ARROW_W * s * 0.3 * (1 - t)), dirIn, s, Math.min(1, t * 3)));
  await shoot(layer, arrow, start, hitAt, 0.2, 30, s);
  landFlash(layer, hitAt, 80, 0.26);
  jolt(layer, shift(g, 0, 44), from, 0.3);
  // it sticks and quivers; the bark glows and a seedling vine curls out of the wound
  const sprout = vineOf(layer, [shift(hitAt, 6, 4), shift(hitAt, 28, 22), shift(hitAt, 22, 52), shift(hitAt, 42, 72), shift(hitAt, 36, 92)], 22);
  const heat = lightGlow(layer, hitAt, { ramp: GREEN_HEX, radius: 60, intensity: 1 });
  const sprouts = [0, 1, 2].map((i) => ({ p: leafOf(layer, 30), i }));
  await over(layer, 0.45, (t) => {
    const quiver = t < 0.3 ? Math.sin(t * 150) * 3 * (1 - t / 0.3) : 0;
    arrow.place(hitAt, dirIn + quiver * 0.012, s, 1);
    heat.set(Math.sin(Math.PI * Math.min(1, t * 1.2)) ** 0.7, 0.8 + 0.6 * t);
    sprout.set(ease.out(smooth(t, 0.1, 0.8)), 0, t, 0.95);
    sprouts.forEach(({ p, i }) => {
      const u = smooth(t, 0.35 + i * 0.12, 0.9);
      pose(p, shift(hitAt, 30 + 8 * i, 26 + 22 * i), 0.5 + i * 0.7, 0.4 + 0.7 * ease.out(u), u);
    });
  });
  // the bounce: the arrow pops out of the trunk and tumbles away back the way it came
  const hops = ctx.hops ?? [];
  hops.forEach((h, i) => {
    if (h.kind === "damage") hitOn(layer, h.to, from, 0.7);
    else healLeaves(layer, h.to);
    ctx.onBeat?.(i);
  });
  if (!hops.length) ctx.onBeat?.(0);
  landFlash(layer, hitAt, 70, 0.22);
  const back = dirIn + Math.PI;
  const out = shift(polar(hitAt, back, 150), 0, 30);
  let prev = hitAt;
  void over(layer, 0.4, (t) => {
    const e = ease.out(t);
    const p = shift(mix(hitAt, out, e), 0, 70 * Math.sin(e * Math.PI) - 36 * t * t);
    const dir = dist(prev, p) > 0.5 ? angleOf(prev, p) : back;
    prev = p;
    // the tip leaves the bark first, then it tumbles end over end
    const spin = 5 * t * (1 - t);
    arrow.fly(p, dir + spin, s, t, 1 - smooth(t, 0.65, 1));
  }).then(() => arrow.done());
  const d = dissolver(trunk.sprite, trunk.op, { edge: LIME, width: 0.1, scale: 5, additive: false });
  void over(layer, 0.5, (t) => {
    heat.set(1 - t, 1);
    d.set(ease.inOut(smooth(t, 0.2, 1)));
    glowT.set(0.5 * (1 - t), 1);
    sprout.set(1, ease.in(smooth(t, 0.3, 1)), 1 + t, 0.95 * (1 - smooth(t, 0.5, 1)));
    sprouts.forEach(({ p }) => { p.op.opacity = Math.round(255 * (1 - smooth(t, 0.3, 0.8))); });
  }).then(() => { drop(trunk); glowT.done(); heat.done(); sprout.done(); sprouts.forEach(({ p }) => drop(p)); });
  await wait(layer, 0.6);
};

/** E Leafstep: a leaf swirl and a spiral vine wrap his card, then a trap arrow flies to the attacker's slot and a noose grows. */
const leafstep = async (ctx: VfxCtx): Promise<void> => {
  const { layer, from } = ctx;
  const foe = ctx.to.find((p) => Math.abs(p.y - from.y) > 60) ?? null;
  const ls = Array.from({ length: 7 }, (_, i) => ({ p: leafOf(layer, 34 + 10 * hash(i, 2)), a0: (i / 7) * TAU }));
  const spiral = Array.from({ length: 16 }, (_, i) => {
    const u = i / 15;
    return { x: from.x + Math.cos(-0.6 + u * 7.4) * (64 - 14 * u), y: from.y - 40 + u * 96 + Math.sin(-0.6 + u * 7.4) * 20 };
  });
  const vine = vineOf(layer, spiral, 20);
  await over(layer, 0.45, (t) => {
    const f = ease.out(t);
    vine.set(ease.out(t), Math.max(0, t - 0.55) * 1.4, t * 1.5, 0.9);
    ls.forEach(({ p, a0 }, i) => {
      const a = a0 + t * 5;
      pose(p, { x: from.x + Math.cos(a) * 90 * (0.6 + 0.4 * f), y: from.y + Math.sin(a) * 50 + (i - 3) * 14 }, a + Math.PI / 2, 1, Math.min(1, t * 4) * (1 - smooth(t, 0.75, 1)));
    });
  });
  vine.done();
  ls.forEach(({ p }) => drop(p));
  if (foe) {
    await plantShot(layer, from, foe, { s: 0.85, secs: 0.22 });
    void noose(layer, foe);
  }
  (ctx.hops ?? []).forEach((h, i) => {
    if (h.kind === "damage") hitOn(layer, h.to, from, 0.8);
    else healLeaves(layer, h.to);
    ctx.onBeat?.(i);
  });
  if (!ctx.hops?.length) ctx.onBeat?.(0);
  await wait(layer, 0.3);
};

/** The hunter's noose on a slot's ground: a vine loop (flowPath) grows round, the painted snare settles in and draws tight once.
 * Only the picture of the trap: it binds nothing. */
const noose = (layer: Layer, slot: Pt): Promise<void> => {
  const g = shift(groundOf(slot), 0, 4);
  const ring = Array.from({ length: 17 }, (_, i) => ({ x: g.x + Math.cos(0.7 + (i / 16) * TAU) * 64, y: g.y + Math.sin(0.7 + (i / 16) * TAU) * 22 }));
  const vine = vineOf(layer, ring, 22);
  const trap = piece(layer, S("snare"), 150, false);
  return over(layer, 0.85, (t) => {
    const grow = ease.out(smooth(t, 0, 0.4));
    const pull = t > 0.45 && t < 0.7 ? Math.sin(((t - 0.45) / 0.25) * Math.PI) : 0;
    const fade = 1 - smooth(t, 0.78, 1);
    vine.set(grow, 0, t * 1.2, 0.95 * fade * (1 - 0.6 * smooth(t, 0.4, 0.6)));
    const sc = 1.15 - 0.15 * smooth(t, 0.35, 0.55) - 0.1 * pull;
    pose(trap, shift(g, 0, 2), 0, sc, smooth(t, 0.3, 0.5) * fade, sc);
    if (t > 0.45 && t < 0.5) landFlash(layer, g, 50, 0.2);
  }).then(() => { vine.done(); drop(trap); });
};

/** His move trail (E's dash, any lane change): leaves peel off the lifted card and drift away. */
const leafTrail: TrailMaker = (layer) => {
  let last = -1;
  return (at, t) => {
    const step = Math.floor(t * 9);
    if (step === last || t > 0.92) return;
    last = step;
    const p = leafOf(layer, 36);
    const a0 = hash(step, at.x) * TAU;
    const here = { ...at };
    void over(layer, 0.45, (k) => pose(p, polar(shift(here, 0, -20 * k), a0, 30 + 30 * k), a0 + k * 4, 1 - 0.3 * k, 0.9 * (1 - k))).then(() => drop(p));
  };
};

/** R Verdant Volley: a big draw, a fan of arrows loosed high, then a pair of arrows comes down on each slot (engine order). */
const volley = async (ctx: VfxCtx): Promise<void> => {
  const { layer, from } = ctx;
  const hops = hopsOf(ctx);
  const slots = slotsOf(ctx);
  void gather(layer, from, 0.36, 150);
  const charge = lightGlow(layer, from, { ramp: GREEN_HEX, radius: 110, intensity: 0.8, rays: 10, rayLen: 0.6, spin: 0.6 });
  await over(layer, 0.36, (t) => charge.set(Math.min(1, t * 1.3) * 0.9, 0.5 + 0.7 * ease.out(t), t));
  charge.done();
  // the loose: a fan of arrows leaves his card upward and out of sight
  const fan = Array.from({ length: 3 }, (_, i) => ({ a: makeArrow(layer, true, 0.95), d: UP + (i - 1) * 0.2 }));
  await over(layer, 0.24, (t) => {
    const e = ease.in(t);
    fan.forEach(({ a, d }) => a.fly(polar(from, d, 90 + 420 * e), d, 0.95, t, 1 - smooth(t, 0.7, 1)));
  });
  fan.forEach(({ a }) => a.done());
  landFlash(layer, polar(from, UP, 70), 80, 0.26);
  await wait(layer, 0.08);
  const rains = slots.map(async (slot, i) => {
    await wait(layer, i * 0.12);
    const g = groundOf(slot);
    const pair = [-1, 1].map(async (side, j) => {
      await wait(layer, j * 0.06);
      const tip = shift(g, side * 26, 6 + 6 * j);
      const top = shift(tip, side * 40 - 30, 330);
      const a = makeArrow(layer);
      await shoot(layer, a, top, tip, 0.2, 0, 1);
      emit(layer, tip, { color: SPARKS, kind: "dot", life: [0.2, 0.3], size: [8, 2], alpha: 0.9, speed: [80, 170], angle: [0.4, Math.PI - 0.4], gravity: -280 });
      void stick(layer, a, tip, angleOf(top, tip), 1, 0.25);
    });
    await Promise.all(pair);
    ctx.onBeat?.(i);
    landFlash(layer, g, 100, 0.28);
    void leafBurst(layer, g, UP, 4, 75);
    if (hops?.some((h) => h.kind === "damage" && h.to === slot)) hitOn(layer, slot, shift(slot, 0, 200), 1);
  });
  await Promise.all(rains);
  await wait(layer, 0.4);
};

/** One wave of marks detonating on a slot: arrows rain down, a burst of light, the occupant takes the hit (one beat per hop). */
const detonate = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const slot = ctx.to[0] ?? ctx.hops?.[0]?.to ?? ctx.from;
  const g = groundOf(slot);
  const form = ctx.meta?.form;
  const n = form === "R" ? 5 : form === "Q" ? 4 : 3;
  const s = form === "Q" ? 1.1 : 1;
  const hops = ctx.hops ?? (ctx.to.length ? [{ from: slot, to: slot, kind: "damage" as const }] : []);
  const glow = lightGlow(layer, g, { ramp: GREEN_HEX, radius: 80 * s, intensity: 0.7 });
  void over(layer, 0.3, (t) => glow.set(Math.min(1, t * 3) * 0.8, 0.6 + 0.4 * ease.out(t)));
  const falls = Array.from({ length: n }, async (_, i) => {
    await wait(layer, 0.06 + i * 0.07);
    const dx = (i - (n - 1) / 2) * 34 + (hash(i, slot.x) - 0.5) * 14;
    const tip = shift(g, dx * 0.9, 10 + 8 * hash(i, 4));
    const top = shift(tip, dx * 0.5 - 20, 300);
    const a = makeArrow(layer, true, 0.9);
    await shoot(layer, a, top, tip, 0.2, 0, s);
    void stick(layer, a, tip, angleOf(top, tip), s, 0.1, 0.25);
  });
  await Promise.all(falls);
  landFlash(layer, g, 110 * s, 0.3);
  void leafBurst(layer, g, UP, 4, 70);
  void over(layer, 0.3, (t) => glow.set(0.8 * (1 - t), 1 + 0.2 * t)).then(() => glow.done());
  if (!hops.length) void leafBurst(layer, g, UP, 3, 60);
  hops.forEach((h, i) => {
    if (h.kind === "damage") hitOn(layer, h.to, shift(h.to, 0, 200), form === "R" ? 1.1 : 1);
    else healLeaves(layer, h.to);
    ctx.onBeat?.(i);
  });
  await wait(layer, 0.3);
};

defineVariant("sylvaren-vc", "sylvaren", "Xạ thủ rừng: tên thật bay, trục tên đúng hướng bay, dây leo, tên bật ra khỏi thân cây (concept)", () => {
  preload([S("arrow"), S("trunk"), S("snare"), S("leaf"), "vfx/malus/glowg", "vfx/malus/flowfibre"]);
  registerSkillVfx(basicKey("sylvaren"), basic, "Đánh thường");
  registerSkillVfx(skillKey("sylvaren", "p"), seedling, "Nội tại (Seedling Arrows)");
  registerSkillVfx(skillKey("sylvaren", "q"), thornshot, "Thornshot (Q)");
  registerSkillVfx(skillKey("sylvaren", "e"), leafstep, "Leafstep (E)");
  registerMoveTrail("sylvaren", leafTrail);
  registerSkillVfx(skillKey("sylvaren", "r"), volley, "Verdant Volley (R)");
  registerSkillVfx("sylvaren_mark", detonate, "Dấu Tên nổ (một đợt)");
});
