// Variant "sylvaren-v1" "Greenwood arrows" (owner 2026-12-02): docs/VFX.md sections 13, 14, 15. Sylvaren shoots SLOTS, not
// heroes: every arrow plants a glowing leaf-rune mark on an enemy slot (no damage now); the marks detonate in waves (passive ->
// Q -> R) at his side's next Standby, played by the match screen on the engine's `slotMarkDetonated` as "sylvaren_mark".
// Pieces (one Codex sheet on black, art/style-test/heroes/sylvaren/vfx/v1, cut to resources/vfx/sylvaren-v1/): arrow (his
// living-wood arrow of icon Q / arrow-ref: three leaf fletchings, leaf-thorn head; an icon OBJECT, drawn as painted), mark (leaf
// rune), snare (E's hunter noose trap), leaf (E's swirl and trails), sprout (P's seedling), burst (thorn-ray impact). Light, glow, flashes, shake,
// sparks and fades are code; each light piece is drawn three times (dark forest rim, leaf-green body, white-hot copy).
//
// basic_sylvaren   an arrow forms at his bow side, arcs to the attacked foe's slot and plunges in at the foot of the card: the
//                  rune blooms flat on the ground, a ground flare, leaves; no card flash (no damage yet). ~0.8 s.
// sylvaren_p       Seedling Arrows (icon P: the arrow sunk deep, glowing, about to burst back out; docs: an arrow in the ground
//                  sprouting): the planted arrow glows and a seedling sprouts over its rune; a heal / damage hop plays its own
//                  look. ~0.7 s.
// sylvaren_q       Thornshot (icon Q: a thorned arrow at full draw): leaves spiral in, the arrow is drawn back and quivers,
//                  flies flat and fast with a leaf trail, plants a bigger rune with a thorn-ray ground flare. ~1.4 s.
// sylvaren_e       Leafstep (icon E: a low dash in a swirl of leaves, a trap left behind): a leaf swirl wraps his card, a trap
//                  arrow flies to the attacker's slot (the foe-row point in `to`, set by the match screen) and plants its rune,
//                  and a hunter's noose snare lays itself down there (only a picture of the trap: it binds nothing). The dash is
//                  the shared lift/slide move (vfx/swap.ts) with his leaf trail. ~1.3 s.
// sylvaren_r       Verdant Volley (kit 2026-12-02: a volley of arrows into the slot opposite and the two beside it, no vines,
//                  no Root): he draws a big charge and looses a fan of arrows high; they come down in pairs on each slot in
//                  engine order and plant the R rune there. One beat per slot. ~1.9 s.
// sylvaren_mark    one wave of marks detonating (meta.form = "passive" | "Q" | "R"): arrows of light rain down onto the slot
//                  (3 / 4 / 5), the rune flares and bursts, impact on the card in the slot (one beat per hop); a wave with no
//                  hop (the occupant is down) lands and fizzles. ~0.9 s.
import { Color } from "cc";
import { ease, emit, mix, over, polar, shift, TAU, UP, wait } from "../helpers";
import { angleOf, dist } from "../particles";
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import { registerMoveTrail, type TrailMaker } from "../swap";
import type { Hop, Pt, VfxCtx } from "../types";
import { filled, footOf, hash, preload, ramp, reveal, twinkle, type Layer } from "./malus-common";
import { burnOut, cardFlash, charge, dropLit, flare, healRise, hitDir, jolt, lit, place, placeBase, placeTip, sparksOn, type Lit, type LitStyle } from "./lit-common";
import { defineVariant } from "./index";

const DIR = "vfx/sylvaren-v1";
const LIME = 0x9fe070;
const LEAF = 0x5fb04a;
const HOT = 0xf4ffe6;
const GOLD = 0xe8c860;
const ST: LitStyle = { dir: DIR, objects: new Set(["arrow"]), rim: new Color(10, 34, 12, 255), hot: HOT, body: LIME, glints: [HOT, 0xffffff, LIME, GOLD] };
const SPARKS = [HOT, LIME, GOLD];
const PIECES = ["arrow", "mark", "snare", "sprout", "leaf", "burst"];

/** Board arrow length (px). */
const ARROW = 150;

/** The ground point of a slot where its mark sits (the card's foot). */
const groundOf = (slot: Pt): Pt => shift(footOf(slot), 0, 18);

/** The impact on a card (damage): white flash, shake, thorn-ray flare, sparks and leaves thrown on along the hit. */
const hit = (layer: Layer, at: Pt, back: Pt | null, k = 1): void => {
  const dir = hitDir(back, at);
  cardFlash(layer, at, 0xf4ffe6);
  jolt(layer, at, 7 * k, dir);
  void flare(layer, ST, at, 220 * k);
  sparksOn(layer, at, dir, Math.round(6 * k), k, SPARKS);
  void leafFling(layer, at, dir, Math.round(3 * k));
  void twinkle(layer, at, 4, 70 * k, 0.4, 14, ST.glints);
};

/** Leaves of light flung on along `dir`, spinning and fading. */
const leafFling = (layer: Layer, at: Pt, dir: number, n: number, reach = 130): Promise<void> => {
  const ls = Array.from({ length: n }, (_, i) => ({ l: lit(layer, ST, "leaf", 46 + 14 * hash(i, at.x)), a: dir + (hash(i, at.y, 3) - 0.5) * 1.6, r: reach * (0.6 + 0.6 * hash(i, 7)), spin: (hash(i, 9) - 0.5) * 8 }));
  return over(layer, 0.45, (t) => {
    const f = ease.out(t);
    ls.forEach(({ l, a, r, spin }) => place(l, polar(at, a, 20 + r * f), a + spin * t, 1, 1 - ramp(t, 0.5, 1), 0.6 * (1 - t)));
  }).then(() => ls.forEach(({ l }) => dropLit(l)));
};

/** The leaf rune blooming flat on the ground of a slot: grows, flares hot, holds, then fades. `k` scales it. */
const rune = (layer: Layer, slot: Pt, k = 1, hold = 0.35): Promise<void> => {
  const g = groundOf(slot);
  const m = lit(layer, ST, "mark", 120 * k);
  void flare(layer, ST, g, 170 * k, 0.3, 0.42);
  void twinkle(layer, g, 3, 50 * k, 0.5, 12, ST.glints);
  return over(layer, 0.22 + hold + 0.25, (t) => {
    const T = 0.22 + hold + 0.25;
    const grow = ease.out(Math.min(1, (t * T) / 0.22));
    const fade = ramp(t * T, 0.22 + hold, T);
    place(m, g, 0, 0.4 + 0.6 * grow, 1 - fade, Math.max(0, 1 - (t * T) / 0.3), (0.4 + 0.6 * grow) * 0.42);
  }).then(() => dropLit(m));
};

/** An arrow from `a` that lands its tip at `tip` along a shallow arc (`bow` px up), resolving on contact. */
const shoot = (layer: Layer, arrow: Lit, a: Pt, tip: Pt, secs: number, bow = 60, s = 1, trail = true): Promise<void> => {
  let prev = a;
  return over(layer, secs, (t) => {
    const e = ease.in(t);
    const p = shift(mix(a, tip, e), 0, bow * Math.sin(e * Math.PI));
    const dir = dist(prev, p) > 0.5 ? angleOf(prev, p) : angleOf(a, tip);
    prev = p;
    placeTip(arrow, p, dir, s, 1, 0.5);
    if (trail) emit(layer, polar(p, dir, -ARROW * s * 0.7), { color: [LIME, HOT], kind: "blade", life: [0.1, 0.18], size: [50 * s, 4], alpha: 0.55, rotation: dir, stretch: 2.4 });
  });
};

/** The arrow stays planted a moment at its landing angle, then burns away from the fletching. */
const planted = (layer: Layer, arrow: Lit, tip: Pt, dir: number, s = 1, hold = 0.2): void => {
  void wait(layer, hold).then(() => burnOut(layer, arrow, 0.3, () => placeTip(arrow, tip, dir, s, 1, 0), LIME));
};

/** One shot that plants a mark on `slot`: forms at `from`, arcs in, plunges into the slot's ground, rune. Resolves on contact. */
const plantShot = async (layer: Layer, from: Pt, slot: Pt, s = 1, secs = 0.24, k = 1): Promise<void> => {
  const g = groundOf(slot);
  const dir0 = angleOf(from, g);
  const start = polar(from, dir0, 60);
  const arrow = lit(layer, ST, "arrow", ARROW);
  await over(layer, 0.1, (t) => placeTip(arrow, polar(start, dir0, -16 * (1 - t)), dir0, s * (0.6 + 0.4 * ease.out(t)), Math.min(1, t * 3), t));
  // land steeply: the tip ends a little inside the ground point, pointing down into the slot
  const tip = shift(g, 0, 6);
  await shoot(layer, arrow, start, tip, secs, 70, s);
  const landDir = angleOf(shift(tip, -(tip.x - from.x) * 0.15, 80), tip);
  placeTip(arrow, tip, landDir, s, 1, 0.8);
  void rune(layer, slot, k);
  emit(layer, g, { color: [LIME, LEAF, GOLD], kind: "dot", life: [0.25, 0.4], size: [9, 2], alpha: 0.9, speed: [60, 160], angle: [0.3, Math.PI - 0.3], gravity: -260 });
  planted(layer, arrow, tip, landDir, s);
};

// ---- slots ----

const hopsOf = (ctx: VfxCtx): Hop[] | null => (ctx.hops && ctx.hops.length ? ctx.hops : null);

/** Basic: one arrow planting a passive mark on the attacked foe's slot; a summon target (hit now) takes the impact. */
const basic = async (ctx: VfxCtx): Promise<void> => {
  const { layer, from } = ctx;
  const hops = hopsOf(ctx);
  const slots = hops ? hops.map((h) => h.to) : ctx.to.length ? ctx.to : [polar(from, UP, 280)];
  await charge(layer, ST, from, 0.12, 90);
  for (let i = 0; i < slots.length; i++) {
    await plantShot(layer, from, slots[i], 0.85, 0.22, 0.9);
    if (hops?.[i]?.kind === "damage") hit(layer, slots[i], from, 0.7);
    ctx.onBeat?.(i);
  }
  await wait(layer, 0.2);
};

/** P Seedling Arrows: the planted arrow glows in its rune and sprouts leaves (the delayed blast it carries). */
const seedling = async (ctx: VfxCtx): Promise<void> => {
  const { layer, from } = ctx;
  const slot = ctx.to[0] ?? polar(from, UP, 280);
  const g = groundOf(slot);
  const arrow = lit(layer, ST, "arrow", ARROW);
  const tip = shift(g, 0, 6);
  void rune(layer, slot, 0.9, 0.3);
  await over(layer, 0.25, (t) => placeTip(arrow, shift(tip, 0, 40 * (1 - ease.out(t))), -UP + 0.35, 0.8, Math.min(1, t * 3), 0.4 + 0.6 * t));
  const sprout = lit(layer, ST, "sprout", 70);
  [sprout.rim, sprout.body, sprout.hot].forEach((x) => filled(x, "v"));
  await over(layer, 0.28, (t) => {
    [sprout.rim, sprout.body, sprout.hot].forEach((x) => reveal(x, 0, ease.out(t)));
    placeBase(sprout, shift(g, 18, 2), 1, 1, 0.8 * (1 - t), 0.7 + 0.3 * ease.out(t));
  });
  const hops = ctx.hops ?? [];
  hops.forEach((h, i) => {
    if (h.kind === "damage") hit(layer, h.to, slot, 0.7);
    else healRise(layer, h.to, [HOT, LIME, LEAF]);
    ctx.onBeat?.(i);
  });
  if (!hops.length) ctx.onBeat?.(0);
  void burnOut(layer, sprout, 0.3, () => placeBase(sprout, shift(g, 18, 2), 1, 1, 0), LIME);
  planted(layer, arrow, tip, -UP + 0.35, 0.8, 0.05);
  await wait(layer, 0.2);
};

/** Leaves spiralling in to `at` over `secs` (the draw). */
const leafGather = (layer: Layer, at: Pt, n: number, secs: number, r0 = 120): Promise<void> => {
  const ls = Array.from({ length: n }, (_, i) => ({ l: lit(layer, ST, "leaf", 40 + 10 * hash(i, 3)), a0: (i / n) * TAU + hash(i, at.x) }));
  return over(layer, secs, (t) => {
    const f = ease.in(t);
    ls.forEach(({ l, a0 }) => {
      const a = a0 + f * 3.2;
      place(l, polar(at, a, r0 * (1 - f) + 10), a + Math.PI / 2, 1 - 0.5 * f, Math.min(1, t * 4) * (1 - ramp(t, 0.85, 1)), 0.3 + 0.7 * f);
    });
  }).then(() => ls.forEach(({ l }) => dropLit(l)));
};

/** Q Thornshot: leaves spiral in, the thorned arrow is drawn and quivers, flies flat and fast, plants a big rune. */
const thornshot = async (ctx: VfxCtx): Promise<void> => {
  const { layer, from } = ctx;
  const hops = hopsOf(ctx);
  const slots = hops ? hops.map((h) => h.to) : ctx.to.length ? ctx.to : [polar(from, UP, 280)];
  for (let i = 0; i < slots.length; i++) {
    const slot = slots[i];
    const g = groundOf(slot);
    const dir = angleOf(from, g);
    void leafGather(layer, polar(from, dir, 40), 6, 0.3);
    void charge(layer, ST, from, 0.3, 130);
    const arrow = lit(layer, ST, "arrow", ARROW);
    const nock = polar(from, dir, 70);
    // the draw: the arrow slides back to full draw, then quivers with light running along it
    await over(layer, 0.32, (t) => {
      const back = 34 * ease.out(t);
      const q = t > 0.6 ? Math.sin(t * 90) * 2.2 : 0;
      placeTip(arrow, polar(polar(nock, dir, -back), dir + Math.PI / 2, q), dir, 1.15, Math.min(1, t * 3), 0.4 + 0.6 * t);
      if (t > 0.5) emit(layer, polar(nock, dir, -back - ARROW * 0.6 * hash(t * 50)), { color: [HOT, LIME], kind: "dot", life: [0.12, 0.2], size: [7, 1], alpha: 0.9 });
    });
    const start = polar(nock, dir, -34);
    const tip = shift(g, 0, 6);
    // released: flat and fast with a leaf trail
    let n = 0;
    let prev = start;
    await over(layer, 0.2, (t) => {
      const p = mix(start, tip, ease.in(t));
      const d = dist(prev, p) > 0.5 ? angleOf(prev, p) : dir;
      prev = p;
      placeTip(arrow, p, d, 1.15, 1, 0.8);
      emit(layer, polar(p, d, -ARROW * 0.9), { color: [LIME, HOT], kind: "blade", life: [0.12, 0.2], size: [70, 5], alpha: 0.7, rotation: d, stretch: 2.8 });
      if (t > n * 0.33) {
        n++;
        void leafFling(layer, polar(p, d, -ARROW), d + Math.PI, 1, 50);
      }
    });
    ctx.onBeat?.(i);
    void rune(layer, slot, 1.25, 0.4);
    void flare(layer, ST, g, 260, 0.34, 0.45);
    sparksOn(layer, g, UP, 4, 0.6, SPARKS);
    if (hops?.[i]?.kind === "damage") hit(layer, slot, from, 1);
    planted(layer, arrow, tip, angleOf(start, tip), 1.15, 0.3);
  }
  await wait(layer, 0.25);
};

/** E Leafstep: a leaf swirl wraps his card, then a trap arrow plants its rune on the attacker's slot (to[1] or any foe-row
 * point in `to`). The dash is the shared move with the leaf trail below. */
const leafstep = async (ctx: VfxCtx): Promise<void> => {
  const { layer, from } = ctx;
  const foe = ctx.to.find((p) => Math.abs(p.y - from.y) > 60) ?? null;
  const ls = Array.from({ length: 7 }, (_, i) => ({ l: lit(layer, ST, "leaf", 44 + 12 * hash(i, 2)), a0: (i / 7) * TAU }));
  await over(layer, 0.4, (t) => {
    const f = ease.out(t);
    ls.forEach(({ l, a0 }, i) => {
      const a = a0 + t * 5;
      const p = { x: from.x + Math.cos(a) * 90 * (0.6 + 0.4 * f), y: from.y + Math.sin(a) * 50 + (i - 3) * 14 };
      place(l, p, a + Math.PI / 2, 1, Math.min(1, t * 4), 0.4 * (1 - t));
    });
  });
  ls.forEach(({ l, a0 }) => void burnOut(layer, l, 0.3, (t) => place(l, polar(from, a0 + 2 + t, 100 + 40 * t), a0, 1, 1, 0), LIME));
  if (foe) {
    await plantShot(layer, from, foe, 0.85, 0.22, 0.9);
    void snare(layer, foe);
  }
  (ctx.hops ?? []).forEach((h, i) => {
    if (h.kind === "damage") hit(layer, h.to, from, 0.8);
    else healRise(layer, h.to, [HOT, LIME, LEAF]);
    ctx.onBeat?.(i);
  });
  if (!ctx.hops?.length) ctx.onBeat?.(0);
  await wait(layer, 0.2);
};

/** The hunter's noose snare laid flat on a slot's ground: it drops in, its loop draws tight once (light runs along it), fades.
 * Only the picture of the trap: it binds nothing (the mark is the passive stack). */
const snare = (layer: Layer, slot: Pt): Promise<void> => {
  const g = shift(groundOf(slot), 0, 4);
  const n = lit(layer, ST, "snare", 130);
  void twinkle(layer, g, 3, 50, 0.5, 12, ST.glints);
  return over(layer, 0.7, (t) => {
    const drop = ease.out(Math.min(1, t * 4));
    const pull = t > 0.35 && t < 0.6 ? Math.sin(((t - 0.35) / 0.25) * Math.PI) : 0;
    const sc = 1.2 - 0.2 * drop - 0.12 * pull;
    place(n, shift(g, 0, 30 * (1 - drop)), 0, sc, drop * (1 - ramp(t, 0.75, 1)), 0.3 + 0.7 * pull, sc * 0.5);
  }).then(() => dropLit(n));
};

/** His move trail (E's dash, any lane change): leaves peel off the lifted card and drift away. */
const leafTrail: TrailMaker = (layer) => {
  let last = -1;
  return (at, t) => {
    const step = Math.floor(t * 9);
    if (step === last || t > 0.92) return;
    last = step;
    const l = lit(layer, ST, "leaf", 46);
    const a0 = hash(step, at.x) * TAU;
    const here = { ...at };
    void over(layer, 0.45, (k) => place(l, polar(shift(here, 0, -20 * k), a0, 30 + 30 * k), a0 + k * 4, 1 - 0.3 * k, 0.9 * (1 - k), 0.3 * (1 - k))).then(() => dropLit(l));
  };
};

/** R Verdant Volley: a big draw, a fan of arrows loosed high, then a pair of arrows comes down on each slot (engine order) and
 * plants the R rune. One beat per slot. */
const volley = async (ctx: VfxCtx): Promise<void> => {
  const { layer, from } = ctx;
  const k = ctx.power;
  const hops = hopsOf(ctx);
  const slots = hops ? [...new Map(hops.map((h) => [`${h.to.x},${h.to.y}`, h.to])).values()] : ctx.to.length ? ctx.to : [polar(from, UP, 280)];
  void leafGather(layer, from, 8, 0.36, 150);
  await charge(layer, ST, from, 0.36, 160);
  // the loose: a fan of arrows leaves his card upward and out of sight
  const up = Array.from({ length: 5 }, (_, i) => ({ a: lit(layer, ST, "arrow", ARROW * 0.9), d: UP + (i - 2) * 0.16 }));
  await over(layer, 0.22, (t) => {
    const e = ease.in(t);
    up.forEach(({ a, d }) => placeTip(a, polar(from, d, 70 + 420 * e), d, 0.9, 1 - ramp(t, 0.7, 1), 0.7));
    if (t < 0.8) emit(layer, polar(from, UP, 60), { color: [LIME, HOT], kind: "blade", life: [0.1, 0.16], size: [60, 4], alpha: 0.6, rotation: UP, stretch: 2.6 });
  });
  up.forEach(({ a }) => dropLit(a));
  void flare(layer, ST, polar(from, UP, 60), 160 * (1 + 0.3 * (k - 1)), 0.28);
  await wait(layer, 0.1);
  const rains = slots.map(async (slot, i) => {
    await wait(layer, i * 0.12);
    const g = groundOf(slot);
    const pair = [-1, 1].map(async (side, j) => {
      await wait(layer, j * 0.06);
      const tip = shift(g, side * 26, 6 + 6 * j);
      const top = shift(tip, side * 30 - 40, 320);
      const a = lit(layer, ST, "arrow", ARROW);
      await shoot(layer, a, top, tip, 0.2, 0, 1, true);
      emit(layer, tip, { color: [LIME, HOT, GOLD], kind: "dot", life: [0.2, 0.3], size: [8, 2], alpha: 0.9, speed: [80, 170], angle: [0.4, Math.PI - 0.4], gravity: -280 });
      planted(layer, a, tip, angleOf(top, tip), 1, 0.25);
    });
    await Promise.all(pair);
    ctx.onBeat?.(i);
    void rune(layer, slot, 1.2, 0.45);
    void flare(layer, ST, g, 240, 0.32, 0.45);
    sparksOn(layer, g, UP, 4, 0.6, SPARKS);
    if (hops?.some((h) => h.kind === "damage" && h.to === slot)) hit(layer, slot, shift(slot, 0, 200), 1);
  });
  await Promise.all(rains);
  await wait(layer, 0.25);
};

/** One wave of marks detonating on a slot: arrows rain down, the rune bursts, the occupant takes the hit (one beat per hop). */
const detonate = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const slot = ctx.to[0] ?? ctx.hops?.[0]?.to ?? ctx.from;
  const g = groundOf(slot);
  const form = ctx.meta?.form;
  const n = form === "R" ? 5 : form === "Q" ? 4 : 3;
  const s = form === "Q" ? 1.1 : 1;
  const hops = ctx.hops ?? (ctx.to.length ? [{ from: slot, to: slot, kind: "damage" as const }] : []);
  // the rune lights up under the slot as the arrows come
  const m = lit(layer, ST, "mark", 125 * s);
  void over(layer, 0.25, (t) => place(m, g, t * 0.4, 0.6 + 0.4 * ease.out(t), Math.min(1, t * 3), t, (0.6 + 0.4 * ease.out(t)) * 0.42));
  const falls = Array.from({ length: n }, async (_, i) => {
    await wait(layer, 0.06 + i * 0.07);
    const dx = (i - (n - 1) / 2) * 34 + (hash(i, slot.x) - 0.5) * 14;
    const tip = shift(g, dx * 0.9, 10 + 8 * hash(i, 4));
    const top = shift(tip, dx * 0.5 - 20, 300);
    const a = lit(layer, ST, "arrow", ARROW * 0.8);
    await shoot(layer, a, top, tip, 0.2, 0, s, true);
    emit(layer, tip, { color: [LIME, HOT, GOLD], kind: "dot", life: [0.2, 0.3], size: [8, 2], alpha: 0.9, speed: [80, 170], angle: [0.4, Math.PI - 0.4], gravity: -280 });
    planted(layer, a, tip, angleOf(top, tip), s, 0.12);
  });
  await Promise.all(falls);
  // the rune bursts: a ground flare, thorn sparks up the card, then the hit on whoever stands there
  void flare(layer, ST, g, 260 * s, 0.32, 0.45);
  sparksOn(layer, g, UP, 5, 0.7, SPARKS);
  void burnOut(layer, m, 0.3, (t) => place(m, g, 0.4, 1 + 0.25 * t, 1, 1 - t, (1 + 0.25 * t) * 0.42), LIME);
  if (!hops.length) {
    // fizzled: the leaves drift off, no impact
    void leafFling(layer, g, UP, 3, 70);
  }
  hops.forEach((h, i) => {
    if (h.kind === "damage") hit(layer, h.to, shift(h.to, 0, 200), form === "R" ? 1.1 : 1);
    else healRise(layer, h.to, [HOT, LIME, LEAF]);
    ctx.onBeat?.(i);
  });
  await wait(layer, 0.25);
};

defineVariant("sylvaren-v1", "sylvaren", "Greenwood arrows: arrows plant leaf-rune marks on slots, waves of falling arrows, vines (VFX.md 13-15)", () => {
  preload(PIECES.map((n) => `${DIR}/${n}`));
  registerSkillVfx(basicKey("sylvaren"), basic, "Đánh thường");
  registerSkillVfx(skillKey("sylvaren", "p"), seedling, "Nội tại (Seedling Arrows)");
  registerSkillVfx(skillKey("sylvaren", "q"), thornshot, "Thornshot (Q)");
  registerSkillVfx(skillKey("sylvaren", "e"), leafstep, "Leafstep (E)");
  registerMoveTrail("sylvaren", leafTrail);
  registerSkillVfx(skillKey("sylvaren", "r"), volley, "Verdant Volley (R)");
  registerSkillVfx("sylvaren_mark", detonate, "Dấu Tên nổ (một đợt)");
});

