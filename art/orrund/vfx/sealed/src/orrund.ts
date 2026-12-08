// Variant "orrund" (orrund-lead, owner flow 2026-12-04, art/orrund/vfx): painted sprite sheets, code only moves, scales, rotates, fades and repeats them.
// Sheets (resources/vfx/orrund/): basic-1 (stone fist, streak, crack, dust, ring, chips, sparks), p-1 (stone heart, thread, plates, halo...),
// q-1 (strata slabs, crack, seams, dust...), e-1 (rock slab, slash, spark...), r-1 (mountain peak, pillars, boulders, glow...).
// Orrund is a melee tank (Núi sống): nothing travels from his card. Every skill plays once as a short transition and leaves nothing on the board.
// Keys: basic (fist punches up under the target), P Lõi Núi (stone heart + plates on the allies), Q Núi Hút (stone seams and grips pull the 3 enemies in front),
// E Vách Đá (a rock slab bursts up and takes the blow), R Núi Lở (a peak and a palisade along the river).
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import { boardCardAt } from "../swap";
import type { Pt, VfxCtx } from "../types";
import { defineVariant } from "./index";
import { clamp, dist, drop, ease, hash, makeKit, mix, over, pose, poseBase, shift, smooth, TAU, wait, type Layer, type Piece } from "./sheetkit";
import { span } from "./malus-common";

const KIT = makeKit("vfx/orrund", ["basic", "p", "q", "e", "r"]);
const { K, W, spr, bits, flier, centreOf, jolt, hopsOf } = KIT;

/** Hides a piece far off the board. */
const hide = (p: Piece): void => pose(p, { x: 0, y: -4000 }, 0, 1, 0);
/** 0 -> 1 -> 0 hump over [a, b]. */
const hump = (s: number, a: number, b: number): number => Math.sin(Math.PI * clamp((s - a) / (b - a), 0, 1));
/** Ease out with a small overshoot (a rock bursting up and settling). */
const back = (t: number, c = 1.3): number => {
  const u = clamp(t, 0, 1) - 1;
  return 1 + (c + 1) * u * u * u + c * u * u;
};
/** One timeline: `fn` gets the authored seconds elapsed. */
const run = (layer: Layer, secs: number, fn: (s: number) => void): Promise<void> => over(layer, secs, (t) => fn(t * secs));
/** Every layer plays IN FRONT of the cards (look.md "VFX draws OVER the cards", owner 2026-12-05: "vfx k nằm sau tướng"):
 *  nothing is tucked behind a portrait any more, so the old "fx-under" slot is the fx layer itself. */
const underOf = (layer: Layer): Layer => layer;

/** +1 when the enemy row lies above the caster's row on screen, -1 when below. */
const aheadOf = (ctx: VfxCtx): number => ((ctx.rows.foe[0]?.y ?? 1) >= (ctx.rows.ally[0]?.y ?? 0) ? 1 : -1);
/** The real board rect from the card centres of both rows (the board is not centred at x = 0). */
const boardRect = (ctx: VfxCtx): { l: number; r: number } => {
  const xs = [...ctx.rows.ally, ...ctx.rows.foe].map((p) => p.x);
  return { l: Math.min(...xs) - 0.55 * W - 14, r: Math.max(...xs) + 0.55 * W + 14 };
};
/** The allies of the caster's row that hold a card: their slot, real card centre and lane. */
const alliesOf = (ctx: VfxCtx): { at: Pt; c: Pt; lane: number }[] =>
  ctx.rows.ally.flatMap((at, lane) => (boardCardAt(ctx.layer, at) ? [{ at, c: centreOf(ctx, at), lane }] : []));
const laneOf = (ctx: VfxCtx, at: Pt): number => ctx.rows.ally.findIndex((p) => dist(p, at) < 8);

// ---- basic (1 enemy, melee, LIGHT, no state): the stone fist pops in at the target and strikes ----

/** One punch on `at`, melee and LIGHT (owner 2026-12-05 v9; look.md "Melee heroes hit up close" + "Force sets the kind": a basic
 *  attack is never Heavy). Nothing travels: no rumble line from Orrund, no rising fist, no trails; his card stays still. The stone
 *  fist (<= 0.5 W) pops in AT the target's near edge and strikes; hit (core + debris) <= 0.9 W; hit-stop 3 frames (0.05 s); life
 *  0.35 s after contact; shake and debris scaled down to match. */
const FIST = 0.47; // b-fist v14 (owner 2026-12-05 "nắm đấm thôi k có cổ tay"): the clenched fist ONLY, painted 1.05 W -> ~0.49 W
const HIT_W = 0.9; // core + debris, in W
const punch = async (ctx: VfxCtx, at: Pt, beat: number): Promise<void> => {
  const { layer } = ctx;
  const tc = centreOf(ctx, at); // the target's CURRENT card, read now
  const me = centreOf(ctx, ctx.from);
  const d = Math.sign(tc.y - me.y) || aheadOf(ctx); // which edge of the target faces Orrund
  const angle = d > 0 ? 0 : Math.PI;
  const hitPos = shift(tc, 0, -d * 0.22 * W); // the fist's knuckles meet the card's near half
  const fist = spr(layer, "basic", "b-fist");
  const hot = spr(layer, "basic", "b-fist", 0, true);
  const aura = spr(layer, "basic", "b-aura"); // 1.35 W painted
  const crack = spr(layer, "basic", "b-crack"); // 1.1 W painted
  const burst = spr(layer, "basic", "b-burst"); // 1.7 W painted, behind the fist
  const dust = [0, 1].map((i) => spr(layer, "basic", "b-dust", i + 1)); // 0.9 W painted
  const all = [fist, hot, aura, crack, burst, ...dust];
  const HIT = 0.08; // the pop-in: a short punch toward the card
  const STOP = 0.05; // hit-stop: 3 frames
  const LIFE = 0.35;
  let fired = false;
  await run(layer, HIT + STOP + LIFE, (raw) => {
    const s = raw < HIT ? raw : raw < HIT + STOP ? HIT : raw - STOP; // frozen during the hit-stop
    const pop = ease.out(clamp(s / HIT, 0, 1));
    const after = clamp((s - HIT) / LIFE, 0, 1);
    const fade = 1 - smooth(after, 0.35, 0.85);
    // the fist: pops in 0.12 W short of contact and punches the last bit, then sinks a little and crumbles
    const fp = shift(hitPos, 0, -d * (0.12 * (1 - pop) - 0.04 * ease.in(after)) * W);
    pose(fist, fp, angle, FIST * (0.85 + 0.15 * pop), smooth(s, 0, 0.03) * fade);
    pose(hot, fp, angle, FIST * 1.03, 0.35 * pop * (1 - smooth(after, 0, 0.3)));
    // core (<= 0.6 W): aura glow + crack + burst behind the fist, peak right at contact
    const hk = ease.out(clamp(after / 0.25, 0, 1));
    const ha = s < HIT ? 0 : 1 - smooth(after, 0.3, 0.8);
    pose(aura, shift(fp, 0, d * 0.03 * W), 0, 0.42, 0.7 * smooth(s, 0, 0.04) * fade);
    pose(burst, shift(tc, 0, -d * 0.12 * W), 0, 0.2 + 0.15 * hk, s < HIT ? 0 : 0.85 * (1 - smooth(after, 0.35, 0.9)));
    pose(crack, shift(tc, 0, -d * 0.05 * W), 0.2, 0.35 + 0.2 * hk, ha);
    // debris: two small puffs inside 0.9 W
    dust.forEach((p, i) => {
      const side = i === 0 ? -1 : 1;
      pose(p, shift(tc, side * (0.15 + 0.12 * after) * W, -d * 0.15 * W), 0, 0.26 + 0.12 * ease.out(after), s < HIT ? 0 : 0.75 * Math.sin(Math.PI * after) ** 0.8);
    });
    if (!fired && raw >= HIT) {
      fired = true;
      ctx.onBeat?.(beat);
      jolt(layer, at, 2, d > 0 ? Math.PI / 2 : -Math.PI / 2, 0.12); // LIGHT: 2 px
      const r = (HIT_W / 2) * W; // debris stays inside the 0.9 W hit
      void bits(layer, "basic", tc, 2, { item: "b-spark", cone: TAU, speed: 110, life: 0.25, gravity: 0, radius: 4, delay: 0.01, size: 0.8 });
      void bits(layer, "basic", tc, 4, { item: "b-chip", additive: false, dir: d > 0 ? Math.PI / 2 : -Math.PI / 2, cone: 3.2, speed: Math.min(120, r / 0.3), life: 0.32, gravity: 520, radius: 6, delay: 0.02, size: 0.75 });
    }
  });
  drop(...all);
};

const basic = async (ctx: VfxCtx): Promise<void> => {
  const hops = hopsOf(ctx);
  for (const [i, h] of hops.entries()) {
    if (h.kind !== "damage") {
      ctx.onBeat?.(i);
      continue;
    }
    await punch(ctx, h.to, i);
  }
};

// ---- P Lõi Núi (whole team, passive aura, no damage, no travel): stone heart over Orrund, a plate settles on every ally at once ----

/** The p-thread arc from `a` toward `b`, grown by `g` (0..1) from `a`; its length factor stays inside 0.6..1.6 of the painted piece. */
const threadPose = (p: Piece, a: Pt, b: Pt, g: number, alpha: number, wide = 1): void => {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.max(1, Math.hypot(dx, dy));
  const f = clamp(len / p.w, 0.6, 2.4); // the arc must reach the card centre (far allies stretch it along its axis only)
  const left = dx < 0;
  const phi = Math.atan2(dy, Math.abs(dx));
  const gg = Math.max(0.02, g);
  const c = { x: a.x + (dx / len) * f * p.w * gg * 0.5, y: a.y + (dy / len) * f * p.w * gg * 0.5 };
  pose(p, c, left ? -phi : phi, (left ? -1 : 1) * f * gg, alpha, clamp(f, 0.85, 1.25) * wide);
};

const heartCore = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const A = aheadOf(ctx);
  const me = centreOf(ctx, ctx.from);
  const under = underOf(layer);
  // the receivers the match reports (auraPulse / a card that newly gets it); the gallery passes enemy slots: then every ally
  const all = alliesOf(ctx);
  const told = all.filter((a) => ctx.to.some((t) => dist(t, a.at) < 8));
  const allies = (told.length ? told : all).filter((a) => dist(a.at, ctx.from) > 8);
  const myLane = laneOf(ctx, ctx.from);
  const top = shift(me, 0, A * 1.45 * W);
  const halo = spr(under, "p", "p-halo");
  const haloHeart = spr(under, "p", "p-halo");
  const heart = spr(layer, "p", "p-heart");
  const flare = spr(layer, "p", "p-flare");
  const plates = allies.map((a) => spr(layer, "p", Math.abs(a.lane - myLane) === 1 ? "p-plate2" : "p-plate1"));
  const rims = allies.map(() => spr(layer, "p", "p-rim"));
  const T = 1.55;
  const PACE = 0.6; // the Standby pulse is short (owner 2026-12-05: it plays every Standby): the v8 timing at 0.6x, ~0.93 s
  void bits(layer, "p", me, 5, { item: "p-mote", dir: A * Math.PI / 2, cone: 1.6, speed: 70, life: 0.6, gravity: -30, radius: 0.3 * W, delay: 0.2, size: 1 });
  await run(layer, T * PACE, (raw) => {
    const s = raw / PACE;
    const fade = 1 - smooth(s, 1.15, 1.5);
    // halo behind Orrund's card, soft in and out
    // Row kind (look.md "Impact framework"): halo hugs Orrund's card ~1.1 W, heart emblem <= 1.6 W, plates <= 1.1 W per ally
    pose(halo, me, 0, 0.7 + 0.1 * smooth(s, 0, 0.5), (under === layer ? 0.3 : 1) * smooth(s, 0, 0.3) * fade);
    // the heart rises from his centre (ease out), one pulse, then fades with everything
    const rise = ease.out(clamp(s / 0.35, 0, 1));
    const hp = mix(me, top, rise);
    const pulse = 1 + 0.08 * hump(s, 0.38, 0.7);
    pose(haloHeart, hp, 0, 0.9 + 0.1 * hump(s, 0.3, 0.9), 0.85 * smooth(s, 0.1, 0.4) * fade);
    pose(heart, hp, 0, 0.8 * (0.45 + 0.55 * rise) * pulse, smooth(s, 0, 0.12) * fade);
    pose(flare, shift(hp, 0, 0.02 * W), 0, 0.6 + 0.35 * hump(s, 0.35, 0.75), 0.95 * hump(s, 0.3, 0.8));
    allies.forEach((a, i) => {
      // v9 (look.md "Read the skill text first"): the aura is simply ON every ally while Orrund lives: nothing travels from his
      // card (no threads), every plate settles at the same moment, softly (a buff, not a hit: no chips, no bounce)
      const land = 0.62;
      const k = clamp((s - land + 0.2) / 0.2, 0, 1);
      const rest = shift(a.c, 0, -A * 0.32 * W);
      const y = rest.y + A * 0.12 * W * (1 - ease.out(k));
      pose(plates[i], { x: rest.x, y }, 0, Math.abs(a.lane - myLane) === 1 ? 0.85 : 1, smooth(s, land - 0.2, land - 0.14) * fade); // p-plate2 1.3 W x 0.85 = 1.1 W
      pose(rims[i], shift(rest, 0, A * 0.1 * W), 0, 0.9 + 0.25 * clamp((s - land) / 0.2, 0, 1), 0.9 * hump(s, land - 0.02, land + 0.3));
    });
  });
  drop(halo, haloHeart, heart, flare, ...plates, ...rims);
};

// ---- Q Núi Hút (locked 2026-12-05): Quick, through the enemies' next turn the 3 enemies facing Orrund and his neighbours must
// basic-attack him; he gains armour. Not damage: nothing here may read as an impact (no hit-stop, no shake, no shards).
// 1 CAST (orrund_q, ~0.8 s): Orrund's card plants (a 3 px settle, a warm flare); a glowing stone seam runs along the ground from
// each of the 3 enemy cards to him, small stone grips (q-slab b/c, ~0.7 W, On-target light tier) close on each enemy card's near
// edge, and the card is tugged 5 px toward Orrund once: the pull.
// 2 STATE: the shared Khiêu Khích status lands on the 3 (the shared apply VFX and icon, not Orrund's art); Orrund shows the Q icon.
// 3 LASTING: no VFX. 4 END: orrund_pull_expire = a light fade on Orrund; the 3 enemies' shared taunt ends with its own shared look.
const pullCast = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const under = underOf(layer);
  const A = aheadOf(ctx);
  const me = centreOf(ctx, ctx.from);
  const myLane = laneOf(ctx, ctx.from);
  const myEdge = shift(me, 0, A * 0.6 * W);
  const foes = ctx.rows.foe
    .map((at, lane) => ({ at, lane }))
    .filter(({ at, lane }) => Math.abs(lane - myLane) <= 1 && boardCardAt(layer, at))
    .map(({ at }) => {
      const c = centreOf(ctx, at);
      return {
        at, c,
        edge: shift(c, 0, -A * 0.74 * W), // just past the enemy card's edge facing Orrund's row (under its HP bar)
        seam: spr(under, "q", "q-seam"),
        glow: spr(under, "q", "q-seam"),
        grips: [spr(layer, "q", "q-slab-b"), spr(layer, "q", "q-slab-c")],
        tugged: false,
      };
    });
  const flare = spr(layer, "q", "q-flare");
  const hops = ctx.hops ?? [];
  const beaten = new Set<number>();
  const T = 0.8;
  const TUG = 0.36;
  jolt(layer, ctx.from, 3, -Math.PI / 2 * A, 0.2);
  await run(layer, T, (s) => {
    const fade = 1 - smooth(s, 0.55, 0.78);
    pose(flare, me, 0, 0.45 + 0.6 * ease.out(clamp(s / 0.25, 0, 1)), 0.8 * hump(s, 0, 0.4));
    foes.forEach((f, i) => {
      // the seam grows from Orrund to the enemy edge (stone reaching out), then holds and fades
      const grow = ease.out(clamp((s - 0.05) / 0.22, 0, 1));
      const tip = { x: myEdge.x + (f.edge.x - myEdge.x) * grow, y: myEdge.y + (f.edge.y - myEdge.y) * grow };
      span(f.glow, myEdge, tip, 4.2, 0.45 * smooth(s, 0.04, 0.1) * fade);
      span(f.seam, myEdge, tip, 1.8, 0.95 * smooth(s, 0.04, 0.1) * fade);
      // the grips close on the enemy card's near edge as the seam arrives
      f.grips.forEach((g, j) => {
        const sj = 0.22 + 0.05 * j;
        const e = back(clamp((s - sj) / 0.14, 0, 1));
        const side = j === 0 ? -1 : 1;
        const k = 0.62; // q-slab b/c 1.11/0.92 W -> ~0.7 W wide each: On-target light tier
        const lean = (A > 0 ? 0 : Math.PI) - side * 0.3 * (1 - 0.4 * e); // the two grips lean in, closing on the card
        poseBase(g, shift(f.edge, side * 0.34 * W, 0), k * side, Math.max(0.05, k * 1.15 * e), smooth(s, sj, sj + 0.03) * fade, lean);
      });
      if (!f.tugged && s >= TUG) {
        f.tugged = true;
        jolt(layer, f.at, 5, Math.atan2(me.y - f.c.y, me.x - f.c.x), 0.24); // the pull: one tug toward Orrund
        void bits(layer, "q", f.edge, 2, { item: "q-dust", additive: false, dir: Math.PI / 2 * A, cone: 2.5, speed: 25, life: 0.5, gravity: -10, radius: 0.35 * W, size: 0.22 });
        hops.forEach((h, n) => {
          if (h.kind !== "damage" && dist(h.to, f.at) < 8 && !beaten.has(n)) {
            beaten.add(n);
            ctx.onBeat?.(n);
          }
        });
      }
      void i;
    });
  });
  drop(flare, ...foes.flatMap((f) => [f.seam, f.glow, ...f.grips]));
};

// ---- E Vách Đá: a lasting guard state in separate steps (look.md "Every lasting state", owner 2026-12-05) ----
// 1 CAST (key orrund_e): the rock slab forms on the guarded ally once (rises, glows, settles) and sinks away; nothing else.
// 2 LASTING: no VFX; the match shows the E icon above the ally's card while the status "orrund.wall" holds.
// 3 ENEMY HIT: the attacker's own VFX only (no block spark, no slab again); only the reduced damage number shows it.
// 4 END, by reason (look.md "Every state change has a VFX; a dent does not", owner 2026-12-05 final; match-fx plays
//   `orrund_wall_<reason>` on the engine's statusRemoved): BREAK (orrund_wall_break, the guarded hit landed and used it up) = the
//   slab shows once more and breaks: crack, shards, dust; EXPIRE (orrund_wall_expire, the hit never came) = light: sinks and fades.
// Size: On self (look.md "Impact framework"), the slab ~1.1 W wide (e-slab 1.5 W x 0.73), from the card bottom to chest height.

const ES = 0.73;

/** Where the slab stands on `tc`'s card (look.md "Grounded objects sit at the feet", owner 2026-12-05: "phải che dưới chân ravessa
 *  chứ sao che trên đầu như đội nón"): its foot at the card's BOTTOM edge, in front of the card, rising UP over the feet and lower
 *  body; never on top of the portrait. Screen-up, whichever row the ally is on. */
const slabBase = (_ctx: VfxCtx, tc: Pt): Pt => shift(tc, 0, -0.56 * W);
/** The slab's height scale: its top at about chest height (~0.62 W above the card bottom: the bottom 55% of the card). */
const slabSy = (slab: Piece): number => Math.min(ES, (0.62 * W) / Math.max(1, slab.h));

const wall = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const A = aheadOf(ctx);
  const me = centreOf(ctx, ctx.from);
  const ally = ctx.to[0] ?? ctx.from;
  const tc = centreOf(ctx, ally); // the guarded unit's CURRENT card
  const base = slabBase(ctx, tc);
  const trig = spr(layer, "e", "e-flare");
  const skirt = spr(layer, "e", "e-skirt");
  const slab = spr(layer, "e", "e-slab");
  const rimGlow = spr(layer, "e", "e-flare");
  const dust = [0, 1].map((i) => spr(layer, "q", "q-dust", i));
  const sy = slabSy(slab);
  const slabH = slab.h * sy;
  const T = 1.0;
  const RISE = 0.12;
  const SETTLE = RISE + 0.24;
  let beat = false;
  await run(layer, T, (s) => {
    // the cast starts at Orrund's card centre: a short flare
    pose(trig, me, 0, 0.6 + 0.4 * ease.out(clamp(s / 0.2, 0, 1)), 0.9 * hump(s, 0, 0.24));
    // the slab bursts up from the ally's feet (card bottom), overshoots and settles, holds a beat, then sinks back into the ground
    const e = back(clamp((s - RISE) / 0.2, 0, 1));
    const sink = ease.in(clamp((s - (SETTLE + 0.22)) / 0.36, 0, 1));
    const alpha = smooth(s, RISE, RISE + 0.04) * (1 - smooth(s, SETTLE + 0.3, SETTLE + 0.58));
    poseBase(slab, shift(base, 0, -sink * 0.45 * slabH), ES, Math.max(0.05, (0.2 + 0.8 * e) * (1 - 0.5 * sink)) * sy, alpha);
    pose(skirt, shift(base, 0, 0.02 * W), 0, (0.6 + 0.4 * ease.out(clamp((s - RISE) / 0.2, 0, 1))) * ES * 0.9, alpha);
    // the glow on the slab's crest as it settles (light on top, small)
    pose(rimGlow, shift(base, 0, 0.85 * slabH), 0, 0.7 + 0.3 * hump(s, RISE + 0.1, SETTLE + 0.2), 0.75 * hump(s, RISE + 0.1, SETTLE + 0.2));
    dust.forEach((p, i) => {
      const k = clamp((s - RISE - 0.04) / 0.5, 0, 1);
      pose(p, shift(base, (i === 0 ? -1 : 1) * (0.3 + 0.25 * k) * W, 0.05 * W + 0.1 * W * k), 0, 0.4 + 0.3 * ease.out(k), 0.6 * Math.sin(Math.PI * k) ** 0.8);
    });
    if (!beat && s >= SETTLE) {
      beat = true;
      ctx.onBeat?.(0); // the status lands now (its icon shows above the card)
      void bits(layer, "e", base, 6, { item: "e-chip", additive: false, dir: Math.PI / 2, cone: 2.6, speed: 150, life: 0.5, gravity: 520, radius: 0.4 * W, delay: 0.03, size: 0.85 });
    }
  });
  drop(trig, skirt, slab, rimGlow, ...dust);
};

/** Step 4, BREAK: the guarded hit landed and used the guard up: the slab shows on the card once more and breaks apart (ctx.from = the guarded unit). */
const wallBreak = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const A = aheadOf(ctx);
  const tc = centreOf(ctx, ctx.from);
  const base = slabBase(ctx, tc);
  const slab = spr(layer, "e", "e-slab");
  const crack = spr(layer, "e", "e-crack");
  const dust = [0, 1, 2].map((i) => spr(layer, "q", "q-dust", i));
  const sy = slabSy(slab);
  const slabH = slab.h * sy;
  const face = shift(base, 0, 0.55 * slabH);
  const T = 0.75;
  const CRACK = 0.1;
  const SPLIT = 0.22;
  let fired = 0;
  await run(layer, T, (s) => {
    const fall = ease.in(clamp((s - SPLIT) / 0.35, 0, 1));
    const shake = s >= CRACK && s < SPLIT ? Math.sin((s - CRACK) * 110) * 2.5 : 0;
    poseBase(slab, shift(base, shake, -fall * 0.5 * slabH), ES, Math.max(0.05, sy * (1 - 0.6 * fall)), smooth(s, 0, 0.06) * (1 - smooth(s, SPLIT + 0.05, SPLIT + 0.35)));
    pose(crack, face, -0.2, 0.9 + 0.3 * ease.out(clamp((s - CRACK) / 0.1, 0, 1)), s < CRACK ? 0 : 1 - smooth(s, SPLIT, SPLIT + 0.2));
    dust.forEach((p, i) => {
      const k = clamp((s - SPLIT) / 0.5, 0, 1);
      pose(p, shift(base, (i - 1) * (0.2 + 0.3 * k) * W, (0.1 + 0.1 * k) * W), 0, 0.35 + 0.35 * ease.out(k), s < SPLIT ? 0 : 0.65 * Math.sin(Math.PI * k) ** 0.8);
    });
    if (fired === 0 && s >= SPLIT) {
      fired = 1;
      jolt(layer, ctx.from, 3, -Math.PI / 2 * A, 0.15);
      void bits(layer, "e", face, 12, { item: "e-chip", additive: false, dir: Math.PI / 2, cone: 3.6, speed: 230, life: 0.55, gravity: 560, radius: 0.3 * W, delay: 0.02, size: 0.9 });
      void bits(layer, "e", face, 6, { item: "e-streak", cone: TAU, speed: 140, life: 0.3, gravity: 0, radius: 6, delay: 0.02, size: 0.8 });
    }
  });
  drop(slab, crack, ...dust);
};

/** Step 4, EXPIRE: the guard ended unused (the hit never came: cancelled, or the turn ended): the slab shows faintly and sinks
 *  back into the ground; no crack, no shards. */
const wallExpire = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const A = aheadOf(ctx);
  const base = slabBase(ctx, centreOf(ctx, ctx.from));
  const slab = spr(layer, "e", "e-slab");
  const dust = spr(layer, "q", "q-dust", 1);
  const sy = slabSy(slab);
  const slabH = slab.h * sy;
  await run(layer, 0.65, (s) => {
    const sink = ease.in(clamp((s - 0.15) / 0.45, 0, 1));
    poseBase(slab, shift(base, 0, -sink * 0.6 * slabH), ES, Math.max(0.05, sy * (1 - 0.7 * sink)), 0.9 * smooth(s, 0, 0.08) * (1 - smooth(s, 0.4, 0.62)));
    const k = clamp((s - 0.1) / 0.5, 0, 1);
    pose(dust, shift(base, 0, 0.06 * W), 0, 0.35 + 0.25 * k, 0.4 * Math.sin(Math.PI * k) ** 0.8);
  });
  drop(slab, dust);
};

// ---- P lost (key orrund_p_end, match-fx on auraChanged n -> 0 for a living ally: Orrund died, or the ally left his aura):
// light, in sync on those cards: their plate shows faintly, sinks and fades; no shards, no shake; the icon goes after it.
const coreEnd = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const A = aheadOf(ctx);
  const told = alliesOf(ctx).filter((a) => ctx.to.some((t) => dist(t, a.at) < 8));
  const cards = told.length ? told : alliesOf(ctx).filter((a) => dist(a.at, ctx.from) > 8); // gallery: enemy slots passed
  const plates = cards.map((a) => ({ rest: shift(a.c, 0, -A * 0.32 * W), p: spr(layer, "p", "p-plate1") }));
  await run(layer, 0.45, (s) => {
    const sink = ease.in(clamp((s - 0.08) / 0.32, 0, 1));
    const a = smooth(s, 0, 0.06) * (1 - smooth(s, 0.22, 0.43));
    plates.forEach(({ rest, p }) => pose(p, shift(rest, 0, -A * sink * 0.15 * W), 0, 0.9 * (1 - 0.2 * sink), 0.7 * a));
  });
  drop(...plates.map((q) => q.p));
};

// ---- Q / R aura ends (reason expire, the turns ran out): look.md "Every state change has a VFX" (owner 2026-12-05, final) ----
// R: the status sits on Orrund (orrund.landslide) but the aura is on every ally, so the light end plays on every ally
// card AT ONCE, in sync: the strata (Q) or rocks (R) show faintly at the card's foot, sink and fade. On self tier (<= 1.1 W per
// card), ~0.45 s, no shards, no shake. match-fx removes the icon only after it (VFX first, state after).
const EXPIRE_T = 0.45;
const sinkFade = (s: number): { sink: number; a: number } => ({
  sink: ease.in(clamp((s - 0.08) / 0.32, 0, 1)),
  a: smooth(s, 0, 0.06) * (1 - smooth(s, 0.22, 0.43)),
});

/** Q Núi Hút expired (on Orrund only: the Q armour icon's card): two small grips (q-slab b/c, ~0.7 W) show at his card's foot,
 *  sink and fade. The 3 enemies' shared taunt ends with the shared look, not here. */
const pullExpire = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const k = 0.55;
  const base = shift(centreOf(ctx, ctx.from), 0, -0.62 * W);
  const grips = [spr(layer, "q", "q-slab-b"), spr(layer, "q", "q-slab-c")];
  await run(layer, EXPIRE_T, (s) => {
    const { sink, a } = sinkFade(s);
    grips.forEach((p, j) => {
      const side = j === 0 ? -1 : 1;
      poseBase(p, shift(base, side * 0.3 * W, -sink * 0.12 * W), k * side, Math.max(0.05, k * (1 - 0.75 * sink)), 0.75 * a, side * 0.12);
    });
  });
  drop(...grips);
};

/** R Núi Lở expired: two small rock pillars at each ally card's foot (~1.1 W together) and its warm rim sink and fade. */
const landslideExpire = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const under = underOf(layer);
  const A = aheadOf(ctx);
  const cards = alliesOf(ctx).map((a) => ({
    a,
    base: shift(a.c, 0, -0.62 * W),
    rocks: [spr(under, "r", "r-pillar", 0), spr(under, "r", "r-pillar", 1)],
    rim: spr(under, "r", "r-cardglow"),
  }));
  await run(layer, EXPIRE_T, (s) => {
    const { sink, a } = sinkFade(s);
    cards.forEach(({ a: ally, base, rocks, rim }) => {
      rocks.forEach((p, i) => {
        const side = i === 0 ? -1 : 1;
        poseBase(p, shift(base, side * 0.3 * W, -sink * 0.15 * W), 0.8 * side, Math.max(0.05, 0.8 * (1 - 0.8 * sink)), 0.8 * a, side * 0.06);
      });
      pose(rim, ally.c, 0, 0.9, 0.45 * a * (1 - sink), 1.2);
    });
  });
  void A;
  drop(...cards.flatMap((c) => [...c.rocks, c.rim]));
};

// ---- R Núi Lở v12 (owner 2026-12-05: "r gốc đẹp và lực sao R chốt phèn thế??", "vfx k nằm sau tướng mà mockup chỉ tham khảo"):
// a big stone mountain with glowing amber eyes rises out of the river behind Orrund (face in the river, tip at the enemy HP
// bars), and a BROKEN field of separate boulders bursts up around and over the ally cards in a staggered wave from the mountain
// outward: tall crags beside the mountain, medium boulders in the card gaps, small stones toward the edges, a few lower stones
// over the card bottoms. Then a glowing crack network flashes between them, and everything settles lightly before sinking away.
// Every layer is IN FRONT of the cards (look.md "VFX draws OVER the cards"). No damage: no hit-stop, no shake; Armor only (the R
// icons update after it). Pieces: r-peak (kit r-4), r-rock0..7 (kit r-6, 8 boulders), r-crack0..4 (kit r-7), all Codex imagegen.

/** The boulders by size: large crags (r-rock0..2), medium (3..5), small (6, 7). */
const ROCK_L = [0, 1, 2];
const ROCK_M = [3, 4, 5];
const ROCK_S = [6, 7];

const avalanche = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const A = aheadOf(ctx);
  const me = centreOf(ctx, ctx.from);
  const allies = alliesOf(ctx);
  const xs = ctx.rows.ally.map((at) => centreOf(ctx, at).x);
  const midX = (Math.min(...xs) + Math.max(...xs)) / 2;
  const rowY = allies[0]?.c.y ?? me.y;
  const foeY = ctx.rows.foe[0] ? centreOf(ctx, ctx.rows.foe[0]).y : rowY + A * 2.7 * W;
  const box = boardRect(ctx);
  const pitch = xs.length > 1 ? Math.abs(xs[1] - xs[0]) : 1.7 * W; // card to card
  // back to front, all in front of the cards: haze, mountain glow, mountain, its foot light, cracks, back boulders, front stones
  const haze = spr(layer, "r", "r-glow");
  const peakGlow = spr(layer, "r", "r-burst");
  const peak = spr(layer, "r", "r-peak");
  const footGlow = spr(layer, "r", "r-burst");
  const trig = spr(layer, "r", "r-burst");
  // the crack network: two wide webs either side of the mountain foot, a small crack under every boulder group
  const webs = [-1, 1].map((side, i) => ({ side, p: spr(layer, "r", `r-crack${i}`) }));
  // the boulder field: one rock per slot along the row (the gaps and both ends), sized by the distance from the mountain, plus a
  // lower stone over the bottom corner of every ally card; varied pick, flip, lean and height from a fixed hash (no repeats side by side)
  type Rock = { x: number; y: number; k: number; flip: number; lean: number; d: number; p: Piece; front: boolean; crack: Piece | null };
  const rocks: Rock[] = [];
  // the end slots stay inside the board frame (over the outer card edges)
  const slots = allies.length ? [Math.max(box.l + 0.35 * W, allies[0].c.x - 0.42 * pitch), ...allies.map((a) => a.c.x), ...allies.slice(1).map((a, i) => (a.c.x + allies[i].c.x) / 2), Math.min(box.r - 0.35 * W, allies[allies.length - 1].c.x + 0.42 * pitch)] : [];
  const gaps = slots.filter((x) => !allies.some((a) => Math.abs(a.c.x - x) < 1));
  gaps.sort((x, y) => Math.abs(x - me.x) - Math.abs(y - me.x));
  gaps.forEach((x, i) => {
    const far = Math.abs(x - me.x) / pitch; // 0.5 beside Orrund ... 2.5 at the board ends
    const pool = far < 1 ? ROCK_L : far < 2 ? ROCK_M : ROCK_S;
    const pick = pool[Math.floor(hash(i, 3) * pool.length) % pool.length];
    const k = (far < 1 ? 1.0 : far < 2 ? 0.95 : 0.9) * (0.9 + 0.2 * hash(i, 5));
    rocks.push({ x: x + (hash(i, 7) - 0.5) * 0.15 * W, y: rowY - A * (0.3 + 0.15 * hash(i, 9)) * W, k, flip: x < me.x ? -1 : 1, lean: (hash(i, 11) - 0.5) * 0.12,
      d: 0.32 + 0.11 * far, p: spr(layer, "r", `r-rock${pick}`), front: false, crack: spr(layer, "r", `r-crack${2 + (i % 3)}`) });
  });
  allies.forEach((a, i) => {
    const far = Math.abs(a.c.x - me.x) / pitch;
    const side = hash(i, 13) > 0.5 ? 1 : -1;
    const pool = far < 1 ? ROCK_M : ROCK_S;
    const pick = pool[(i + 1) % pool.length];
    rocks.push({ x: a.c.x + side * 0.42 * W, y: rowY - A * 0.72 * W, k: 0.62 + 0.12 * hash(i, 17), flip: side, lean: side * 0.06,
      d: 0.42 + 0.11 * far, p: spr(layer, "r", `r-rock${pick}`), front: true, crack: null });
  });
  // draw order: the back boulders first, the low front stones over them
  rocks.sort((x, y) => Number(x.front) - Number(y.front));
  for (const r of rocks) r.p.node.setSiblingIndex(layer.children.length - 1);
  const rims = allies.map(() => spr(layer, "r", "r-cardglow"));
  // the mountain: its foot just above the ally names (over Orrund's own while it plays), tip at the enemy HP bars
  const D = Math.abs(foeY - rowY);
  const footOff = 0.6 * W;
  const H = clamp((D - footOff - 0.72 * W) / 0.97, 1.4 * W, 2.4 * W);
  const peakSx = H / Math.max(1, peak.h);
  const peakFoot = rowY + A * footOff;
  const T = 2.8;
  const FULL = 1.0; // the wave has reached the board ends
  const CRACK = 1.02; // the crack network flashes
  const OUT = 2.15; // the scene sinks away
  const chipped = new Set<Rock>();
  let beat = false;
  void bits(layer, "r", me, 8, { item: "r-ember", dir: Math.PI / 2 * A, cone: 2.4, speed: 80, life: 0.6, gravity: -20, radius: 0.3 * W, delay: 0.05, size: 1 });
  await run(layer, T, (s) => {
    const live = 1 - smooth(s, OUT + 0.15, T - 0.05);
    const sink = ease.in(clamp((s - OUT) / (T - OUT), 0, 1));
    const breathe = 1 + 0.08 * Math.sin(s * 5);
    pose(trig, me, 0, 0.45 + 0.35 * smooth(s, 0, 0.25), 0.85 * hump(s, 0, 0.4));
    const g = smooth(s, 0.1, FULL) * live;
    pose(haze, { x: midX, y: rowY + A * 0.9 * W }, 0, (box.r - box.l) * 1.05 / Math.max(1, haze.w), 0.28 * g * breathe, 1.4 * A);
    // the mountain rises out of the river first
    const m = ease.out(clamp((s - 0.12) / 0.55, 0, 1));
    const pf = { x: me.x, y: peakFoot - A * (1 - m) * 0.55 * W - A * sink * 0.6 * W };
    pose(peakGlow, shift(pf, 0, A * 0.5 * H), 0, 2.3 * (0.6 + 0.4 * m), 0.85 * m * live * breathe, 1.1);
    poseBase(peak, pf, peakSx * (0.9 + 0.1 * m), peakSx * Math.max(0.05, (0.35 + 0.65 * m) * (1 - 0.6 * sink)), smooth(s, 0.12, 0.22) * live);
    pose(footGlow, shift(pf, 0, A * 0.05 * W), 0, 0.9 + 0.3 * m, 0.8 * smooth(s, 0.4, 0.7) * live * breathe, 0.55);
    // the crack network: a white-hot flash, then a low glow while the field holds
    const flash = smooth(s, CRACK, CRACK + 0.08) * (1 - 0.6 * smooth(s, CRACK + 0.1, CRACK + 0.45)) * live;
    webs.forEach(({ side, p }) => {
      const span = Math.abs((side < 0 ? box.l : box.r) - me.x);
      pose(p, { x: me.x + side * span * 0.5, y: rowY - A * 0.3 * W }, 0, (side * span * 1.0) / Math.max(1, p.w), flash, 0.9);
    });
    // the boulders burst up in a wave from the mountain outward (overshoot), settle lightly at the crack flash, then sink
    rocks.forEach((r) => {
      const e = back(clamp((s - r.d) / 0.3, 0, 1), 1.6);
      const settle = 1 - 0.04 * hump(s, CRACK, CRACK + 0.3);
      const h = Math.max(0.05, r.k * e * settle * (1 - 0.8 * sink));
      poseBase(r.p, { x: r.x, y: r.y - A * sink * 0.35 * W }, r.k * r.flip, h, smooth(s, r.d, r.d + 0.04) * live, r.lean);
      if (r.crack) pose(r.crack, { x: r.x, y: r.y + A * 0.02 * W }, 0, 0.8 * r.k * r.flip, flash, 0.7);
      if (!chipped.has(r) && s >= r.d + 0.05) {
        chipped.add(r);
        void bits(layer, "r", { x: r.x, y: r.y }, 3, { item: "r-chip", additive: false, dir: Math.PI / 2, cone: 2.2, speed: 160, life: 0.5, gravity: 520, radius: 0.3 * W * r.k, size: 0.9 });
      }
    });
    allies.forEach((a, i) => pose(rims[i], a.c, 0, 1.3, 0.35 * smooth(s, FULL - 0.1, FULL + 0.15) * live * breathe, 1.2));
    if (!beat && s >= CRACK) {
      beat = true; // no hit-stop, no shake: it is armour, not damage
      const n = ctx.hops?.length ?? 1;
      for (let i = 0; i < n; i++) ctx.onBeat?.(i);
      void bits(layer, "r", { x: midX, y: rowY + A * 0.6 * W }, 22, { item: "r-ember", dir: Math.PI / 2 * A, cone: 2.4, speed: 90, life: 1.0, gravity: -25, radius: 3.2 * W, delay: 0.1, size: 1 });
    }
  });
  drop(haze, peakGlow, peak, footGlow, trig, ...webs.map((w) => w.p), ...rocks.flatMap((r) => (r.crack ? [r.p, r.crack] : [r.p])), ...rims);
};

defineVariant("orrund", "orrund", "Núi sống: đấm đá, tim núi, bồi tầng đá, vách đá, núi lở (painted sheets 2026-12-04, orrund-lead)", () => {
  KIT.loadSheets();
  registerSkillVfx(basicKey("orrund"), basic, "Đánh thường");
  registerSkillVfx(skillKey("orrund", "p"), heartCore, "Lõi Núi (P)");
  registerSkillVfx(skillKey("orrund", "q"), pullCast, "Núi Hút (Q)");
  registerSkillVfx(skillKey("orrund", "e"), wall, "Vách Đá (E)");
  registerSkillVfx("orrund_wall_break", wallBreak, "Vách Đá vỡ (E, đòn đã tới)");
  registerSkillVfx("orrund_wall_expire", wallExpire, "Vách Đá tan (E, hết hạn)");
  registerSkillVfx("orrund_p_end", coreEnd, "Lõi Núi mất (P, Orrund gục)");
  registerSkillVfx("orrund_pull_expire", pullExpire, "Núi Hút tan (Q, hết lượt)");
  registerSkillVfx("orrund_landslide_expire", landslideExpire, "Núi Lở tan (R, hết lượt)");
  registerSkillVfx(skillKey("orrund", "r"), avalanche, "Núi Lở (R)");
});
