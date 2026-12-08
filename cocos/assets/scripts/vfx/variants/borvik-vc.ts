// Variant "borvik-vc" v2 (2026-12-06, VFX optimize round): every visual is a FRESH Codex imagegen kit paint
// (art/borvik/vfx/kit/<skill>-<n>-kit.png, split through empty space by _work/layouts, packed from spec.tsv into
// resources/vfx/borvik/<skill>-1-spritesheet). Nothing is cut or layer-separated from a mockup. Look targets: the 2026-12-06 mockup
// set art/borvik/vfx/mockup/fx-basic, fx-p, fx-q, fx-qbreak, fx-e, fx-r (one palette: pale glacier ice blue, mid ice blue, deep blue
// rim, bronze). Rules followed (.claude/concepts/vfx/look.md):
// - a shield shows only its EDGE (basic: the rim crescent chops down; E: the rim arch rises at his feet), never the whole shield;
// - brighter never means whiter: no white card flash, no white-hot additive twins (strips run with hot 0);
// - nothing travels from Borvik unless the kit text moves something: Q forms ON the ally (Borvik only gets a short cast flare),
//   the protection reactions show only the carried share sliding from the protected ally to Borvik (kit text: "chuyển sang Borvik");
// - lasting states are UI: a dent of Khien Bang plays nothing (no borvik_shield_absorb); the BREAK shatters the ice wall;
// - VFX first, state after: every onBeat fires when its VFX has landed;
// - draw order = creation order: back light first, then solids, then additive light on top.
import { defineReactions, defineStackReactions } from "../reactions";
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import type { Hop, Pt, VfxCtx } from "../types";
import { defineVariant } from "./index";
import "../scenarios/borvik";
import { clamp, dist, drop, ease, makeKit, mix, over, pose, shift, smooth, TAU, wait, type Piece } from "./sheetkit";

const KIT = makeKit("vfx/borvik", ["basic", "p", "q", "e", "r"]);
const { spr, centreOf, jolt, strip, bits, W } = KIT;

/** Screen up is +y. The enemy row is above the ally row on the player's screen; sg = +1 when the caster's foes are above it. */
const sgnOf = (ctx: VfxCtx): number => ((ctx.rows.foe[0]?.y ?? 1) >= (ctx.rows.ally[0]?.y ?? 0) ? 1 : -1);
/** The bottom of a card's art (its "feet"), in px below the card centre: grounded objects stand here (look.md "Grounded objects"). */
const FEET = 0.36 * W;
const UPWARD = Math.PI / 2;
const hopsOf = (ctx: VfxCtx, kind: Hop["kind"]): Hop[] =>
  ctx.hops ?? (ctx.to.length ? ctx.to : [ctx.from]).map((to) => ({ from: ctx.from, to, kind }));
const hide = (...ps: Piece[]): void => ps.forEach((p) => pose(p, { x: 0, y: -4000 }, 0, 0.01, 0));

// ---- BASIC: the shield's rim crescent chops down on the target card (LIGHT tier: 0.9 W hit, 3-frame hit-stop, 0.35 s) ----

const basic = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  for (const [i, h] of hopsOf(ctx, "damage").entries()) {
    if (h.kind !== "damage") continue;
    const c = centreOf(ctx, h.to);
    // creation order = draw order: the smear (light) behind, two afterimage ghosts, the rim, then the burst light on top
    const smear = spr(layer, "basic", "bsmear");
    const ghosts = [0, 1].map(() => spr(layer, "basic", "brim"));
    const rim = spr(layer, "basic", "brim");
    const stop = shift(c, 0, rim.h * 0.32); // the rim's belly lands on the card centre
    const start = shift(stop, 0, 0.62 * W);
    // gather: the rim forms above the card (fade + grow), a short wind-up lift
    await over(layer, 0.1, (t) => {
      pose(rim, shift(start, 0, 6 * ease.out(t)), 0, 0.8 + 0.15 * t, Math.min(1, t * 5));
      hide(smear, ...ghosts);
    });
    // chop: accelerating down, ghosts spaced wider near the hit, the smear trailing above the rim
    await over(layer, 0.11, (t) => {
      const u = ease.in(t);
      const at = mix(shift(start, 0, 6), stop, u);
      pose(rim, at, 0, 0.95 + 0.05 * u, 1);
      ghosts.forEach((g, k) => pose(g, mix(shift(start, 0, 6), stop, Math.max(0, u - 0.18 * (k + 1))), 0, 0.95, 0.32 * t * (1 - 0.35 * k)));
      pose(smear, shift(at, 0, 0.16 * W), 0, 0.9 + 0.15 * u, 0.85 * smooth(t, 0.15, 0.6));
    });
    // contact: 3-frame hit-stop on the rim, the card jolts down, the frost burst blooms ON the card
    hide(...ghosts);
    jolt(layer, h.to, 3, -UPWARD, 0.2);
    const halo = spr(layer, "q", "qflare");
    void over(layer, 0.34, (t) => pose(halo, c, 0, 1.8 + 0.5 * ease.out(t), 0.45 * (1 - smooth(t, 0.25, 1)))).then(() => drop(halo));
    void strip(layer, "basic", "bburst", c, { secs: 0.36, hot: 0, scale: 1.15 });
    void bits(layer, "basic", c, 5, { item: "bchip", additive: false, dir: UPWARD, cone: 2.6, speed: 150, life: 0.34, gravity: 420, size: 1 });
    void bits(layer, "basic", c, 4, { item: "bmote", dir: UPWARD, cone: TAU, speed: 60, life: 0.4, gravity: -20, size: 0.9 });
    drop(rim);
    const rim2 = spr(layer, "basic", "brim");
    await over(layer, 0.05, () => {
      pose(rim2, stop, 0, 1, 1);
      pose(smear, shift(stop, 0, 0.12 * W), 0, 1.05, 0.7);
    });
    // fade: the rim recoils a little and dissolves, the smear goes first
    let beat = false;
    await over(layer, 0.22, (t) => {
      if (!beat && t > 0.35) { beat = true; ctx.onBeat?.(i); }
      pose(rim2, shift(stop, 0, 7 * ease.out(t)), 0, 1, 1 - ease.in(t));
      pose(smear, shift(stop, 0, 0.12 * W), 0, 1.05, 0.7 * (1 - smooth(t, 0, 0.5)));
    });
    if (!beat) ctx.onBeat?.(i);
    drop(smear, rim2, ...ghosts);
  }
  await wait(layer, 0.12);
};

// ---- P Song Giap: frost lightning crackles round Borvik's card, bronze clasps lock on its lower corners (on self, ~0.6 s) ----

const twinArmor = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const c = centreOf(ctx, ctx.from);
  const clasps = [0, 1].map((k) => spr(layer, "p", "pclasp", k));
  const plates = [0, 1].map((k) => spr(layer, "p", "pplate", k));
  // the ring is a strip of three painted stages (forming, crackling, breaking into wisps)
  const ring = strip(layer, "p", "parc", c, { secs: 0.7, hot: 0, scale: 1.3 });
  const corner = (sx: number, sy: number): Pt => shift(c, sx * 0.42 * W, sy * 0.38 * W);
  let beat = false;
  const beats = Math.max(1, ctx.hops?.length ?? 1);
  await over(layer, 0.7, (t) => {
    const lock = ease.out(Math.min(1, t / 0.28));
    const a = Math.min(1, t * 6) * (1 - smooth(t, 0.6, 1));
    // clasps slide in from outside onto the lower corners (left one mirrored), plates settle on the upper corners
    clasps.forEach((p, k) => {
      const sx = k ? 1 : -1;
      const q = corner(sx, -1);
      pose(p, shift(q, sx * 14 * (1 - lock), -6 * (1 - lock)), sx * 0.35, sx * 1.5 * (0.9 + 0.1 * lock), a, 1.5 * (0.9 + 0.1 * lock));
    });
    plates.forEach((p, k) => {
      const sx = k ? 1 : -1;
      pose(p, shift(corner(sx, 1), sx * 10 * (1 - lock), 8 * (1 - lock)), sx * -0.5, sx * 1.35, a * 0.95, 1.35);
    });
    if (!beat && t > 0.55) { beat = true; for (let i = 0; i < beats; i++) ctx.onBeat?.(i); }
  });
  void bits(layer, "p", c, 5, { item: "pmote", dir: UPWARD, cone: TAU, speed: 50, life: 0.4, gravity: -30, radius: 0.4 * W });
  await ring;
  drop(...clasps, ...plates);
};

// ---- Q Tuong Bang: a short frost flare on Borvik (the cast), then the ice wall rises at the ally's feet; nothing travels ----

/** The wall standing on `foot` (its base), grown to `s` of its height; `a` alpha. */
const WALL = 1.15;
const wallAt = (p: Piece, foot: Pt, s: number, a: number, sx = 1): void => pose(p, shift(foot, 0, (p.h * WALL * s) / 2), 0, sx * WALL, a, s * WALL);

const iceWall = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const me = centreOf(ctx, ctx.from);
  // 1. cast: a small round frost flare on Borvik's own card centre
  const flare = spr(layer, "q", "qflare");
  await over(layer, 0.22, (t) => pose(flare, me, 0, 0.5 + 0.25 * ease.out(t), Math.sin(Math.PI * Math.min(1, t * 1.1)) * 0.5));
  drop(flare);
  // 2. the wall forms ON each shielded ally (the unit's current slot)
  const jobs = hopsOf(ctx, "shield").map((h, i) => wait(layer, 0.06 * i).then(async () => {
    const c = centreOf(ctx, h.to);
    if (dist(c, me) < 8 && ctx.hops === undefined && !ctx.to.length) return; // no target at all: nothing to raise
    const foot = shift(c, 0, -FEET);
    const spikes = [0, 1].map((k) => spr(layer, "q", "qlean", k)); // painted leaning out: 0 = left, 1 = right
    const wall = spr(layer, "q", "qwall");
    const mist = strip(layer, "q", "qmist", shift(foot, 0, 4), { secs: 0.95, hot: 0, scale: 1 });
    // rise with a small overshoot; the side spikes pop a beat later
    await over(layer, 0.24, (t) => {
      const s = 0.08 + 0.98 * ease.out(t) + 0.06 * Math.sin(Math.PI * t);
      wallAt(wall, foot, s, Math.min(1, t * 5));
      spikes.forEach((p, k) => wallAt(p, shift(foot, (k ? 1 : -1) * 0.52 * W, -2), 0.1 + 0.9 * smooth(t, 0.3, 1), smooth(t, 0.25, 0.6)));
    });
    void bits(layer, "q", shift(foot, 0, 0.2 * W), 3, { item: "qchunk", additive: false, dir: UPWARD, cone: 1.8, speed: 70, life: 0.35, gravity: 260, radius: 0.3 * W, size: 0.6 });
    // the wall stands: the shield exists now, so the shield bar may show
    ctx.onBeat?.(i);
    await over(layer, 0.32, () => {
      wallAt(wall, foot, 1, 1);
      spikes.forEach((p, k) => wallAt(p, shift(foot, (k ? 1 : -1) * 0.52 * W, -2), 1, 1));
    });
    // it plays once and is gone (the amount lives on the HP bar): a light sink and fade
    await over(layer, 0.36, (t) => {
      const a = 1 - ease.in(t);
      wallAt(wall, shift(foot, 0, -4 * t), 1 - 0.08 * t, a);
      spikes.forEach((p, k) => wallAt(p, shift(foot, (k ? 1 : -1) * 0.52 * W, -2 - 4 * t), 1 - 0.1 * t, a));
    });
    await mist;
    drop(wall, ...spikes);
  }));
  await Promise.all(jobs);
  await wait(layer, 0.05);
};

/** Khien Bang BREAK (look.md "Shield skills": the giver's break VFX; strong break: the ice wall shatters into chunks). */
const iceBreak = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const c = centreOf(ctx, ctx.to[0] ?? ctx.from);
  const foot = shift(c, 0, -FEET);
  const wall = spr(layer, "q", "qwall");
  // the wall flashes back for 4 frames, then bursts: chunks fly out and up, a frost shatter blooms on the lower card
  await over(layer, 0.07, (t) => wallAt(wall, foot, 1, Math.min(1, t * 3)));
  jolt(layer, ctx.to[0] ?? ctx.from, 3, -UPWARD, 0.22);
  const burst = strip(layer, "q", "qburst", shift(foot, 0, 0.28 * W), { secs: 0.5, hot: 0, scale: 1.05 });
  void bits(layer, "q", shift(foot, 0, 0.22 * W), 10, { item: "qchunk", additive: false, dir: UPWARD, cone: 2.9, speed: 270, life: 0.55, gravity: 520, radius: 0.35 * W, size: 1.35 });
  void bits(layer, "q", shift(foot, 0, 0.3 * W), 3, { item: "qspike", additive: false, dir: UPWARD, cone: 2.2, speed: 150, life: 0.45, gravity: 480, radius: 0.2 * W, size: 0.8 });
  await over(layer, 0.16, (t) => wallAt(wall, foot, 1 + 0.08 * t, 1 - ease.out(t), 1 + 0.12 * t));
  drop(wall);
  await burst;
  // the shield is gone: its HP-bar segment goes after the break has played
  ctx.onBeat?.(0);
};

/** E rim size: fx-e's arch spills a little past the card (1.25 x its painted 1.15 W). */
const RIM_E = 1.25;

// ---- E Dung Sau Toi: the shield's rim arch rises at Borvik's feet, frost splashes up from it (the Shield he takes first) ----

const shieldRim = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const c = centreOf(ctx, ctx.from);
  const foot = shift(c, 0, -FEET - 0.06 * W);
  const glow = spr(layer, "e", "eglow");
  const rim = spr(layer, "e", "erim");
  const top = (s: number): Pt => shift(foot, 0, RIM_E * rim.h * (s - 0.5) + 0.08 * W);
  // rise from below the card with a small overshoot
  await over(layer, 0.2, (t) => {
    const s = ease.out(t) + 0.06 * Math.sin(Math.PI * t);
    pose(glow, shift(foot, 0, 0.28 * W), 0, 0.7 + 0.3 * ease.out(t), 0.55 * Math.min(1, t * 4));
    pose(rim, top(s), 0, RIM_E * (0.9 + 0.1 * ease.out(t)), Math.min(1, t * 5));
  });
  jolt(layer, ctx.from, 3, UPWARD, 0.2);
  const splash = strip(layer, "e", "esplash", shift(foot, 0, 0.4 * W), { secs: 0.55, hot: 0, scale: 1.15 });
  void bits(layer, "e", shift(foot, 0, 0.3 * W), 7, { item: "echip", additive: false, dir: UPWARD, cone: 2.0, speed: 190, life: 0.42, gravity: 420, radius: 0.35 * W, size: 0.8 });
  let beat = false;
  await over(layer, 0.34, (t) => {
    if (!beat && t > 0.3) { beat = true; ctx.onBeat?.(0); } // the Shield shows once the rim stands
    pose(glow, shift(foot, 0, 0.28 * W), 0, 1, 0.55 * (1 - 0.4 * t));
    pose(rim, top(1), 0, RIM_E, 1);
  });
  if (!beat) ctx.onBeat?.(0);
  await over(layer, 0.3, (t) => {
    const a = 1 - ease.in(t);
    pose(glow, shift(foot, 0, 0.28 * W), 0, 1, 0.33 * a);
    pose(rim, shift(top(1), 0, -5 * t), 0, RIM_E, a);
  });
  await splash;
  drop(glow, rim);
};

/** R framing from fx-r: the dome's feet below the row's HP bars, its apex in the river; tall spires; the painted dome is flatter
 * than the mockup's, so it stands DOME_Y taller (a translucent light piece, no solid edge to distort). */
const ROW_FEET = 0.6 * W, DOME_Y = 1.55, SPIRE = 1.45;

// ---- R Phao Dai Bang: the faceted ice dome arches over the ally row on crystal spires (a no-damage team scene, ~1.2 s) ----

const fortress = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const sg = sgnOf(ctx);
  const row = ctx.rows.ally.length ? ctx.rows.ally.map((p) => centreOf(ctx, p)) : [centreOf(ctx, ctx.from)];
  const xs = row.map((p) => p.x).sort((a, b) => a - b);
  const y = row[0].y;
  const mid = (xs[0] + xs[xs.length - 1]) / 2;
  // the dome's feet sit at the row's feet (screen-down for the bottom row; mirrored for the top row)
  const feet = y - sg * ROW_FEET;
  const dome = spr(layer, "r", "rdome");
  const kx = clamp((xs[xs.length - 1] - xs[0] + 1.7 * W) / dome.w, 0.6, 1.5);
  // spires stand in the gaps between the cards and at both ends
  const gaps = [xs[0] - 0.62 * W, ...xs.slice(1).map((x, k) => (x + xs[k]) / 2), xs[xs.length - 1] + 0.62 * W];
  const spires = gaps.map((_, k) => spr(layer, "r", "rspire", k % 4));
  const spireAt = (p: Piece, x: number, s: number, a: number, k: number): void =>
    pose(p, { x, y: feet + sg * (p.h * s * SPIRE) / 2 }, 0, (k % 2 ? -1 : 1) * SPIRE, a, SPIRE * s * sg);
  const domeAt = (s: number, a: number): void => pose(dome, { x: mid, y: feet + sg * (dome.h * DOME_Y * s) / 2 }, 0, kx, a, DOME_Y * s * sg);
  // frost mist rolls along the row's feet (three mist strips across the row, painted in the Q kit)
  const mists = [-1, 0, 1].map((k) => strip(layer, "q", "qmist", { x: mid + k * 0.36 * dome.w * kx, y: feet + sg * 8 }, { secs: 1.5, hot: 0, scale: 1.5 }));
  // gather: the spires shoot up one after another from the centre out
  await over(layer, 0.32, (t) => {
    spires.forEach((p, k) => {
      const order = Math.abs(gaps[k] - mid) / Math.max(1, (xs[xs.length - 1] - xs[0]) / 2 + 0.62 * W);
      const u = smooth(t, 0.4 * order, 0.4 * order + 0.6);
      spireAt(p, gaps[k], 0.1 + 0.95 * ease.out(u), Math.min(1, u * 4), k);
    });
    domeAt(0.01, 0);
  });
  gaps.forEach((x) => void bits(layer, "r", { x, y: feet + sg * 6 }, 3, { item: "rchip", additive: false, dir: sg > 0 ? UPWARD : -UPWARD, cone: 2.2, speed: 70, life: 0.35, gravity: sg * 260, size: 0.7 }));
  // climax: the dome closes over the whole row, its facets catching light
  await over(layer, 0.34, (t) => {
    const s = 0.25 + 0.75 * ease.out(t) + 0.04 * Math.sin(Math.PI * t);
    domeAt(s, Math.min(1, t * 4) * 0.95);
    spires.forEach((p, k) => spireAt(p, gaps[k], 1, 1, k));
  });
  const glints = Array.from({ length: 7 }, (_, k) => spr(layer, "r", "rglint", k % 6));
  ctx.onBeat?.(0);
  await over(layer, 0.5, (t) => {
    domeAt(1, 0.95);
    spires.forEach((p, k) => spireAt(p, gaps[k], 1, 1, k));
    glints.forEach((g, k) => {
      const u = (k + 0.5) / glints.length;
      const ang = Math.PI * (0.12 + 0.76 * u);
      const at = { x: mid - Math.cos(ang) * dome.w * kx * 0.46, y: feet + sg * Math.sin(ang) * dome.h * DOME_Y * 0.92 };
      const tw = Math.sin(Math.PI * clamp((t - 0.08 * (k % 4)) / 0.55, 0, 1));
      pose(g, at, t * 2, 0.6 + 0.4 * tw, tw * 0.9);
    });
  });
  // dissipation: the dome fades first, the spires sink into frost
  await over(layer, 0.4, (t) => {
    const a = 1 - ease.in(t);
    domeAt(1 + 0.03 * t, 0.95 * a);
    spires.forEach((p, k) => spireAt(p, gaps[k], 1 - 0.25 * t, a, k));
    hide(...glints);
  });
  await Promise.all(mists);
  drop(dome, ...spires, ...glints);
};

// ---- Protection reactions: the carried share of a hit slides from the protected ally to Borvik (the kit's own redirect) ----

const carry = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const bor = centreOf(ctx, ctx.from);
  const hops = (ctx.hops ?? []).filter((h) => dist(h.from, h.to) > 8);
  const pairs = hops.length ? hops.map((h) => [centreOf(ctx, h.from), centreOf(ctx, h.to)] as const)
    : (ctx.meta?.protect ?? []).map((a) => [centreOf(ctx, a), bor] as const);
  await Promise.all(pairs.map(([a, b], i) => wait(layer, 0.05 * i).then(async () => {
    const wisp = spr(layer, "p", "pwisp");
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    // a soft frost wisp, head first, low arc toward Borvik's card centre; it melts into his card (no shield, no flash)
    await over(layer, 0.28, (t) => {
      const u = ease.inOut(t);
      const p = shift(mix(a, b, u), 0, Math.sin(Math.PI * u) * 0.25 * W);
      pose(wisp, p, ang, 0.7 + 0.3 * Math.sin(Math.PI * t), Math.min(1, t * 6) * (1 - smooth(t, 0.75, 1)));
    });
    void bits(layer, "p", b, 3, { item: "pmote", dir: UPWARD, cone: TAU, speed: 40, life: 0.3, gravity: -20 });
    ctx.onBeat?.(i);
    drop(wisp);
  })));
  await wait(layer, 0.08);
};

defineVariant("borvik-vc", "borvik", "Song Giáp · Tường Băng · Đứng Sau Tôi · Pháo Đài Băng (v2.4, fresh kits)", () => {
  KIT.loadSheets();
  defineReactions({ "borvik.p": "borvik_p", "borvik.q": "borvik_share", "borvik.e": "borvik_redirect", "borvik.r": "borvik_fortress" });
  // P plays whenever Song Giap grows (a hit taken directly, a share carried, a Khien Bang hit absorbed): the cause, then the number
  defineStackReactions({ "borvik.twinArmor": skillKey("borvik", "p") });
  registerSkillVfx(basicKey("borvik"), basic, "Đánh thường");
  registerSkillVfx(skillKey("borvik", "p"), twinArmor, "Song Giáp (P)");
  registerSkillVfx(skillKey("borvik", "q"), iceWall, "Tường Băng (Q)");
  registerSkillVfx(skillKey("borvik", "e"), shieldRim, "Đứng Sau Tôi (E)");
  registerSkillVfx(skillKey("borvik", "r"), fortress, "Pháo Đài Băng (R)");
  // a dent of Khien Bang plays nothing (look.md "Every lasting state"): no borvik_shield_absorb key
  registerSkillVfx("borvik_shield_break", iceBreak, "Tường Băng vỡ (Q)");
  registerSkillVfx("borvik_share", carry, "Song Giáp nhận thay (P)");
  registerSkillVfx("borvik_redirect", carry, "Nhận đòn thay đồng minh (E)");
  registerSkillVfx("borvik_fortress", carry, "Pháo Đài nhận đòn (R)");
});
