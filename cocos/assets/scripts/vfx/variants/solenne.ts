// Variant "solenne" (painted-only, 2026-12-05): every image comes from resources/vfx/solenne/<skill>-<n>-spritesheet (art/solenne/vfx:
// mockups fx-*.png on the real board, layers separated from them, Blender-locked solids for the sword and the shield, kit rows for the
// small bits). Code only MOVES, SCALES, ROTATES, FADES and REPEATS the painted pieces: no Graphics drawing.
// Solenne is a melee tank: every strike is painted AT the target card (nothing crosses the river from her card). Three beats each:
// short anticipation, a bright HIT (hit-stop + jolt of the target card), a soft fade; nothing stays on the board.
// Positions always come from the CURRENT card of the unit (centreOf at the moment the piece plays), never a cached slot.
// Keys: basic, P, Q, E, R (P = reaction "solenne.p", plays once per action). Kit of 2026-12-05 ("Thầy chốt lại"): Q Quick sure stun,
// E Quick three stabs, R two waves over the whole enemy board. Every layer draws in ctx.layer, IN FRONT of the cards (owner 2026-12-05:
// "vfx k nằm sau tướng"); the mockups are a reference for spirit and wow, not a layout to copy.
// Not the default variant (heroes/solenne.ts stays as is).
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import { defineReactions } from "../reactions";
import type { Hop, Pt, VfxCtx } from "../types";
import { defineVariant } from "./index";
import { dist, drop, ease, lerp, makeKit, over, pose, shift, smooth, wait } from "./sheetkit";

const KIT = makeKit("vfx/solenne", ["basic", "p", "q", "e", "r"]);
const { spr, centreOf, jolt, strip, bits, hopsOf, W } = KIT;

/** The board frame (match.ts: board image 1050 x 700 at BOARD_X -33, BOARD_Y 35). It is NOT centred at x 0: pieces slide inside it. */
const BOARD = { x0: -558, x1: 492, y0: -315, y1: 385 };
// ---- impact framework + force tiers (look.md "Force sets the kind", owner 2026-12-05): the weapon sets the SHAPE, the kit's force the SIZE ----
// Slot spec (art/solenne/vfx/spec.tsv, read from docs/heroes/solenne.md + the engine content file):
// basic = LIGHT (a basic is never Heavy): sword tip 0.5 W, 0.9 W flash, 3 frames, 0.35 s, 2 px, ~4 debris, core 50%.
// P and Q = HEAVY (each applies Stun): 1.2 W, 6 frames, 0.6 s, 8 px, ~14 debris, core 100%.
// E = three LIGHT stabs in sequence (each a hit that may stun through P; the stun lands after the VFX).
// R = two whole-board waves (look.md exception: centred on the board centre), each a HEAVY landing; the second starts after the first ends.
// The mockups (fx-*.png) are a reference for spirit and wow (owner 2026-12-05 "mockup chỉ tham khảo thôi"): the light layers cut from
// them keep their richness, the force tier sets the core, the hit-stop, the shake, the debris and the life.
// Stun is the shared CC look: it lands (icon, "Choáng") only AFTER these VFX end (VFX first, state changes after).
/** Force tiers (look.md, chart art/vfx-posters/_force-scale.png). */
const LIGHT = { w: 0.9, frames: 3, life: 0.35, shake: 2, debris: 4, core: 0.5 };
const HEAVY = { w: 1.2, frames: 6, life: 0.6, shake: 8, debris: 14, core: 1 };
/** Visible share (alpha > 25%) of each piece's width, measured on the cut images: the size counts what you see, not the soft rim. */
const VIS: Record<string, number> = {
  "b-flash": 0.92, "b-smear": 0.97, "b-star": 0.96, "e-flash": 0.93, "e-parry": 0.91, "q-shield": 0.84, "q-burst": 0.91,
  "r-crown": 0.97, "r-side": 0.9, "r-beam": 0.92, "r-flash": 0.99, "p-burst": 0.9,
};
/** Scale that makes `name` (a piece of true width `w` design units) show `want` card widths wide. */
const wide = (name: string, w: number, want: number): number => (want * W) / Math.max(1, (VIS[name] ?? 1) * w);
/** Hit-stop frames at 60 fps (look.md). */
const FRAMES = (n: number): number => n / 60;
/** The sword tips: where the point sits in the box (fractions from the top-left) and the blade length as a share of the box height. */
const TIP: Record<string, { fx: number; fy: number; len: number }> = {
  "b-tip": { fx: 0.178, fy: 0.847, len: 0.652 },
  "e-tip": { fx: 0.467, fy: 0.84, len: 0.75 },
};

/** The box centre that puts a piece's painted hot point (fractions from the top-left, measured on the cut) at `p`, at scale k. */
const hotAt = (p: Pt, pc: { w: number; h: number }, k: number, hx: number, hy: number): Pt => ({ x: p.x - (hx - 0.5) * pc.w * k, y: p.y - (0.5 - hy) * pc.h * k });
/** Painted hot points of the burst pieces (measured on the cuts). */
const HOT = { "q-feather": [0.492, 0.665], "e-coral": [0.503, 0.607] } as const;
const mixPt = (a: Pt, b: Pt, t: number): Pt => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) });
/** A piece that is not a hit on a target (heal / shield / status hops) never gets an offensive impact. */
const damageHops = (ctx: VfxCtx): { h: Hop; i: number }[] =>
  hopsOf(ctx).map((h, i) => ({ h, i })).filter(({ h }) => h.kind === "damage" && !isStun(h));
/** A stun beat of her passive inside her own cast (match-fx STATUS_BEATS passes it as a hop): a state, not a hit. */
const isStun = (h: Hop): boolean => h.skillId === "solenne.p";
/** The stun beats that follow hop `i` (the passive rolls right after the hit that triggered it), up to the next hit. */
const stunsAfter = (ctx: VfxCtx, i: number): number[] => {
  const hops = hopsOf(ctx);
  const out: number[] = [];
  for (let j = i + 1; j < hops.length && isStun(hops[j]); j++) out.push(j);
  return out;
};

// ---- a prop carries the hero's energy: the painted solid + its additive aura, same pose, with afterimages ----

interface Pose {
  p: Pt;
  rot: number;
}

/** A solid prop + its aura drawn at the SAME pose (the aura is additive and brightens by `flare`), with fading copies of both behind it. */
const carry = (layer: Layer, skill: string, solid: string, aura: string, path: (u: number) => Pose, ghosts: number, flip = 1) => {
  const gs = Array.from({ length: ghosts }, () => ({ s: spr(layer, skill, solid), a: spr(layer, skill, aura) }));
  const main = spr(layer, skill, solid);
  const glow = spr(layer, skill, aura);
  return {
    /** u = place along the path; a = overall alpha; speed 0..1 = how wide the ghosts are spaced; flare = aura strength (1 = normal, >1 at contact). */
    set: (u: number, a: number, speed: number, scale = 1, flare = 1): void => {
      gs.forEach((g, i) => {
        const uu = Math.max(0, u - (0.012 + 0.1 * speed) * (i + 1));
        const q = path(uu);
        const ga = a * (0.1 + 0.32 * speed) * 0.7 ** i * smooth(uu, -0.001, 0.04);
        pose(g.s, q.p, q.rot, flip * scale * (1 - 0.04 * (i + 1)), ga, scale * (1 - 0.04 * (i + 1)));
        pose(g.a, q.p, q.rot, flip * scale * (1 - 0.04 * (i + 1)), ga, scale * (1 - 0.04 * (i + 1)));
      });
      const q = path(u);
      pose(main, q.p, q.rot, flip * scale, a, scale);
      pose(glow, q.p, q.rot, flip * scale, Math.min(1, a * 0.75 * flare), scale);
    },
    done: (): void => gs.forEach((g) => drop(g.s, g.a)),
    drop: (): void => drop(main, glow),
    main,
  };
};
type Layer = VfxCtx["layer"];

// ---- basic: the sword swings down-left into the target card, a star flash at contact ----

const slash = async (ctx: VfxCtx, h: Hop, i: number): Promise<void> => {
  const layer = ctx.layer;
  const tgt = centreOf(ctx, h.to);
  // v16 (kit mockup art/style-test/solenne-kit/basic2.png): ONE broad blade tip of cream-gold light (b-blade2, ~1 W of blade, tips
  // only) drives down into the target card centre on a slight slant (mirrored near the right board edge), then the radiant flash
  // (b-flash2: cream core, gold halo, rose-coral wisps, ~1.4 W) at contact. LIGHT: 3-frame hit-stop, 2 px jolt, ~4 sparks, 0.35 s.
  const sg = tgt.x + 0.8 * W > BOARD.x1 ? -1 : 1;
  const rot = -sg * 0.2;
  const tip = spr(layer, "basic", "b-blade2");
  const glow = spr(layer, "basic", "b-blade2");
  const k = (1.3 * W) / Math.max(1, tip.h);
  const kx = k * 1.5; // the mockup's blade is broad (~0.45 W): wider than painted
  const c = Math.cos(rot);
  const sn = Math.sin(rot);
  const up = { x: -sn, y: c };
  const ox = (0.529 - 0.5) * tip.w * kx;
  const oy = (0.5 - 0.98) * tip.h * k;
  const off = { x: ox * c - oy * sn, y: ox * sn + oy * c };
  const posAt = (u: number): Pt => ({ x: tgt.x + up.x * 0.7 * W * (1 - u) - off.x, y: tgt.y + up.y * 0.7 * W * (1 - u) - off.y });
  const flash = spr(layer, "basic", "b-flash2");
  const hotF = spr(layer, "basic", "b-flash2");
  const kf = (1.4 * W) / Math.max(1, 0.92 * flash.w);
  const fAt = (g: number): Pt => hotAt(tgt, flash, kf * g, 0.495, 0.562);
  // anticipation 0.08 s: the blade appears up its line; the thrust 0.1 s accelerates in, a soft copy over it
  await over(layer, 0.08, (t) => pose(tip, posAt(-0.08 * ease.out(t)), rot, k, ease.out(t)));
  await over(layer, 0.1, (t) => {
    const u = -0.08 + 1.08 * ease.in(t);
    pose(tip, posAt(u), rot, kx, 1, k);
    pose(glow, posAt(u), rot, kx, 0.4 * t, k);
  });
  // HIT (LIGHT): the radiant flash at the centre, the blade in the card, hit-stop, jolt, sparks
  pose(tip, posAt(1), rot, kx, 1, k);
  pose(flash, fAt(1), 0, kf, 1);
  pose(hotF, hotAt(tgt, hotF, kf * 0.5, 0.495, 0.562), 0, kf * 0.5, LIGHT.core);
  jolt(layer, tgt, LIGHT.shake, -Math.PI / 2 + rot, 0.18);
  void bits(layer, "basic", tgt, LIGHT.debris, { item: "b-sparks", speed: 120, life: 0.3, gravity: 200, radius: 4, size: 0.7 });
  ctx.onBeat?.(i);
  await wait(layer, FRAMES(LIGHT.frames));
  // quick fade: gone 0.35 s after contact
  await over(layer, LIGHT.life - FRAMES(LIGHT.frames), (t) => {
    const f = 1 - ease.out(t);
    pose(tip, posAt(1 - 0.05 * ease.in(t)), rot, kx, f, k);
    pose(glow, posAt(1), rot, kx, 0.4 * f * f, k);
    pose(flash, fAt(1 + 0.12 * t), 0, kf * (1 + 0.12 * t), f);
    pose(hotF, hotAt(tgt, hotF, kf * 0.5, 0.495, 0.562), 0, kf * 0.5, LIGHT.core * f * f);
  });
  drop(tip, glow, flash, hotF);
};

const basic = async (ctx: VfxCtx): Promise<void> => {
  for (const { h, i } of damageHops(ctx)) {
    await slash(ctx, h, i);
    // a stun this hit rolled (match-fx STATUS_BEATS): her passive proc burst on the card, then the beat (shared stun mark, then icon)
    const stuns = stunsAfter(ctx, i);
    if (stuns.length) await pBurst(ctx, centreOf(ctx, h.to));
    stuns.forEach((j) => ctx.onBeat?.(j));
  }
  // any hop not played above (a stun before the first hit, none today) still gets its beat
  const played = new Set(damageHops(ctx).flatMap(({ i }) => [i, ...stunsAfter(ctx, i)]));
  hopsOf(ctx).forEach((_, i) => !played.has(i) && ctx.onBeat?.(i));
};

// ---- Q (Quick): only the shield's EDGE, a gold crescent rim (belly down, horns up), chops straight down into the opposite card ----

/**
 * The painted crescent rim (v16 q-crescent3, matched to the approved kit mockup art/style-test/solenne-kit/q.png: slim, white-hot cream
 * lower edge, gold inner edge; owner 2026-12-05 "Q là hiệu ứng đầu khiên như lưỡi liềm đâm xuống", "ngược hướng trên"): a
 * U-shaped gold rim, belly down (the white-hot cutting edge leads the chop), horns up, no shield face. Its belly's lowest point in the
 * box (fractions) and its shown width (~1.1 W).
 */
const CRESCENT = { fx: 0.508, fy: 0.92, w: 1.65 };

/**
 * Q (partial-weapon rule: only the shield's rim), HEAVY (a sure Stun, no damage): the crescent appears above the opposite card, hangs
 * a beat, chops straight down in 0.15 s with a light trail (r-shaft2, a whole painted beam that fades out at its top) and bites into
 * the card centre: Q's impact, the soft radiant dawn flash (e-bloom, the kit's one palette) with a hot core, a 6-frame hit-stop, an
 * 8 px jolt, sparks and petals; gone 0.6 s after. The stun's shared mark and icon land after (match-fx). In front of the card.
 */
const bash = async (ctx: VfxCtx, at: Pt): Promise<void> => {
  const layer = ctx.layer;
  const tgt = centreOf(ctx, at);
  const trail = spr(layer, "r", "r-shaft2");
  // Q's impact (kit q.png): the big flame-feather burst, wings of coral and peach feathers and a white-gold ray, ~2.3 W
  const flashP = spr(layer, "q", "q-feather");
  const hotF = spr(layer, "q", "q-feather");
  const rim = spr(layer, "q", "q-crescent3");
  const ghost = spr(layer, "q", "q-crescent3");
  const rimHot = spr(layer, "q", "q-crescent3"); // over the burst at the bite: the crescent stays readable inside the feathers
  const rimHot2 = spr(layer, "q", "q-crescent3"); // a second painted copy: the mockup's crescent is the brightest thing in the frame
  const kq = (CRESCENT.w * W) / Math.max(1, 0.92 * rim.w);
  // the rim's box centre for its belly point at p
  const rimAt = (p: Pt): Pt => ({ x: p.x - (CRESCENT.fx - 0.5) * rim.w * kq, y: p.y + (CRESCENT.fy - 0.5) * rim.h * kq });
  // the belly lands 0.3 W under the card centre, near the HP bar (kit q.png); the burst stays on the centre
  const bel = shift(tgt, 0, -0.3 * W);
  const high = shift(bel, 0, 1.05 * W);
  const posAt = (u: number): Pt => mixPt(high, bel, u);
  // the trail: a narrow painted beam whose foot rides on the belly, reaching up toward where the rim came from
  const ktx = (0.55 * W) / Math.max(1, trail.w);
  const kty = (1.4 * W) / Math.max(1, trail.h);
  const trailAt = (p: Pt): Pt => ({ x: p.x, y: p.y + (0.97 - 0.5) * trail.h * kty });
  // 1. appears above the card (0.12 s), hangs a beat (0.06 s)
  await over(layer, 0.12, (t) => pose(rim, rimAt(shift(high, 0, 0.15 * W * (1 - ease.out(t)))), 0, kq * (0.85 + 0.15 * ease.out(t)), ease.out(t)));
  await wait(layer, 0.06);
  // 2. chops straight down in 0.15 s, accelerating, a ghost and the light trail behind it
  await over(layer, 0.15, (t) => {
    const u = ease.in(t);
    pose(rim, rimAt(posAt(u)), 0, kq, 1);
    pose(ghost, rimAt(posAt(Math.max(0, u - 0.2))), 0, kq * 0.97, 0.35 * t);
    pose(trail, trailAt(posAt(u)), 0, ktx, 0.8 * t, kty * (0.4 + 0.6 * u));
  });
  drop(ghost);
  // 3. BITE: the rim sinks into the card centre, Q's impact flash blooms there, white-hot core, hold 6 frames
  const kf = (2.0 * W) / Math.max(1, 0.93 * flashP.w); // a bit under the mockup's wings so the crescent in front reads
  const [fhx, fhy] = HOT["q-feather"];
  pose(rim, rimAt(bel), 0, kq * 1.04, 1, kq * 0.92);
  pose(rimHot, rimAt(bel), 0, kq * 1.04, 1, kq * 0.92);
  pose(rimHot2, rimAt(bel), 0, kq * 1.04, 0.6, kq * 0.92);
  const life = HEAVY.life;
  const bloom = over(layer, life, (t) => {
    const g = 0.8 + 0.2 * ease.out(Math.min(1, t / 0.2));
    const a = smooth(t, 0, 0.04) * (1 - smooth(t, 0.4, 1));
    pose(flashP, hotAt(tgt, flashP, kf * g, fhx, fhy), 0, kf * g, a);
    pose(hotF, hotAt(tgt, hotF, kf * g * 0.45, fhx, fhy), 0, kf * g * 0.45, 0.3 * a * (1 - smooth(t, 0.2, 0.6)));
    pose(trail, trailAt(bel), 0, ktx, 0.8 * (1 - smooth(t, 0, 0.5)), kty);
  }).then(() => drop(flashP, hotF, trail));
  const lean = tgt.x < BOARD.x0 + 200 ? -0.55 : tgt.x > BOARD.x1 - 200 ? 0.55 : 0;
  void bits(layer, "q", tgt, 8, { item: "q-sparks", dir: Math.PI / 2 + lean, cone: lean ? 2 : 3, speed: 230, life: 0.45, gravity: 320, radius: 8, size: 0.85 });
  void bits(layer, "q", tgt, HEAVY.debris - 8, { item: "q-petals", dir: Math.PI / 2 + lean, cone: lean ? 2 : 3, speed: 170, life: 0.5, gravity: 80, radius: 10, size: 0.8 });
  jolt(layer, tgt, HEAVY.shake, -Math.PI / 2, 0.25);
  await wait(layer, FRAMES(HEAVY.frames));
  // the rim settles from the bite and fades in the card
  await over(layer, life - FRAMES(HEAVY.frames) - 0.05, (t) => {
    pose(rim, rimAt(bel), 0, kq * (1.04 - 0.04 * t), 1 - smooth(t, 0.4, 1), kq * (0.92 + 0.08 * ease.out(Math.min(1, t * 3))));
    pose(rimHot, rimAt(bel), 0, kq * (1.04 - 0.04 * t), 1 - smooth(t, 0.3, 0.8), kq * (0.92 + 0.08 * ease.out(Math.min(1, t * 3))));
    pose(rimHot2, rimAt(bel), 0, kq * (1.04 - 0.04 * t), 0.6 * (1 - smooth(t, 0.2, 0.6)), kq * (0.92 + 0.08 * ease.out(Math.min(1, t * 3))));
  });
  await bloom;
  drop(rim, rimHot, rimHot2);
};

/** Q has no damage hop: it strikes the card the engine chose (the opposite enemy, ctx.to); a hop, if any, is beaten after the hit. */
const shieldBash = async (ctx: VfxCtx): Promise<void> => {
  const at = ctx.to[0] ?? hopsOf(ctx)[0]?.to;
  if (at) await bash(ctx, at);
  hopsOf(ctx).forEach((_, i) => ctx.onBeat?.(i));
};

// ---- E (Quick riposte), v14 (owner 2026-12-05 "3 mũi kiếm đâm tuần tự"): a sunrise arc on Solenne, then three blade TIPS of light
// stabbing one after another into the attacker's card centre: stab 1 from the left, stab 2 straight down, stab 3 from the right.
// Tips only (whole-weapon rule: never a hilt, a guard or a sword). Look and colour from art/solenne/vfx/mockup/fx-e-3blades.png. ----

/** The three stabs: the tilt of each tip (radians, + = the tip's tail to the upper left) in order left, straight, right. */
const STABS = [{ rot: 0.45 }, { rot: 0 }, { rot: -0.45 }];
/**
 * The painted blade tip of light (v16 e-spear, matched to the approved kit mockup art/style-test/solenne-kit/e2.png: a long slim
 * tapering blade of golden-cream light, white-hot core line, sharp point, fading upward; tips only): its point in the box, shown
 * 2.4 W long: ~1 W of bright blade like the kit mockup e2.png (the upper part is its fading light).
 */
const LTIP = { fx: 0.524, fy: 0.98, len: 2.4, broad: 1.25 };

/**
 * One stab (v14), LIGHT, snappy: the painted tip of light (e-ltip: white-silver blade tip leading its own light smear) enters along
 * its tilt and drives into the card centre with a ghost a beat behind; at contact the painted white star burst (e-burst) with a hot
 * copy, the painted ring of dawn petals and feathers (e-petals) flung outward, sparks, a hit-stop and a jolt. It returns while its
 * fade is still running so the next tip comes in as this one fades (the fade promise is handed back to the caller, boxed so await does not flatten it).
 */
const stab = async (ctx: VfxCtx, at: Pt, beat: number, n: number): Promise<{ fade: Promise<void> }> => {
  const layer = ctx.layer;
  const point = centreOf(ctx, at);
  const rot = STABS[n % STABS.length].rot;
  // the bloom where the tips meet (kit e2.png): white-hot cream core, peach halo, rose-coral wisps, gold sparks; one soft hot copy.
  // Made BEFORE the tip pieces so the tip draws in front of the coral and stays readable (v16g)
  const burst = spr(layer, "e", "e-coral");
  const hot = spr(layer, "e", "e-coral");
  const [bhx, bhy] = HOT["e-coral"];
  const petals = spr(layer, "e", "e-petals");
  const tip = spr(layer, "e", "e-spear");
  const ghost = spr(layer, "e", "e-spear");
  const glow = spr(layer, "e", "e-spear"); // a soft second copy (half strength): the slim tip holds its form on a red card
  const k = (LTIP.len * W) / Math.max(1, tip.h);
  const kx = k * LTIP.broad; // a little broader than painted: the blade reads as a real sword at board scale
  const c = Math.cos(rot);
  const sn = Math.sin(rot);
  const up = { x: -sn, y: c };
  // the point's offset from the box centre at scale k (the smear stretches along the tip in y by `sy`)
  const posAt = (u: number, sy: number): Pt => {
    const ox = (LTIP.fx - 0.5) * tip.w * kx;
    const oy = (0.5 - LTIP.fy) * tip.h * k * sy;
    const off = { x: ox * c - oy * sn, y: ox * sn + oy * c };
    const reach = 0.9 * W * (1 - u);
    return { x: point.x + up.x * reach - off.x, y: point.y + up.y * reach - off.y };
  };
  const kb = (3.0 * W) / Math.max(1, 0.94 * burst.w); // the kit mockup e2.png bloom: ~2.2 W of visible light at peak
  const kp = (1.2 * W) / Math.max(1, 0.96 * petals.w);
  // enter 0.05 s (appears up its line, smear long), drive 0.08 s accelerating, ghost behind
  await over(layer, 0.05, (t) => {
    pose(tip, posAt(-0.1 * ease.out(t), 1.25), rot, kx, ease.out(t), k * 1.25);
    pose(glow, posAt(-0.1 * ease.out(t), 1.25), rot, kx, 0.5 * ease.out(t), k * 1.25);
  });
  await over(layer, 0.08, (t) => {
    const u = -0.1 + 1.1 * ease.in(t);
    const sy = 1.25 - 0.25 * t;
    pose(tip, posAt(u, sy), rot, kx, 1, k * sy);
    pose(glow, posAt(u, sy), rot, kx, 0.5, k * sy);
    pose(ghost, posAt(u - 0.2, 1.3), rot, kx, 0.4 * t, k * 1.3);
  });
  // HIT: the star burst at the point, petals flung out, sparks, the hold
  drop(ghost);
  pose(tip, posAt(1, 1), rot, kx, 1, k);
  pose(glow, posAt(1, 1), rot, kx, 0.5, k);
  pose(burst, hotAt(point, burst, kb, bhx, bhy), 0, kb, 1);
  pose(hot, hotAt(point, hot, kb * 0.5, bhx, bhy), 0, kb * 0.5, 0.6);
  pose(petals, point, rot * 0.5, kp * 0.6, 1);
  jolt(layer, point, 3, -Math.PI / 2 - rot, 0.14);
  void bits(layer, "e", point, 8, { item: "e-sparks", speed: 190, life: 0.35, gravity: 220, radius: 6, size: 0.8 });
  if (beat >= 0) ctx.onBeat?.(beat);
  await wait(layer, FRAMES(6));
  const fade = over(layer, 0.3, (t) => {
    const f = 1 - ease.out(t);
    pose(tip, posAt(1 - 0.06 * ease.in(t), 1), rot, kx, f * f, k);
    pose(glow, posAt(1 - 0.06 * ease.in(t), 1), rot, kx, 0.5 * f * f, k);
    pose(burst, hotAt(point, burst, kb * (1 + 0.15 * t), bhx, bhy), 0, kb * (1 + 0.15 * t), f);
    pose(hot, hotAt(point, hot, kb * 0.5, bhx, bhy), 0, kb * 0.5, 0.6 * f * f * f);
    pose(petals, point, rot * 0.5 + 0.25 * t, kp * (0.6 + 0.7 * ease.out(t)), 1 - smooth(t, 0.35, 1));
  }).then(() => drop(tip, glow, burst, hot, petals));
  // the next tip comes in while this one fades
  await wait(layer, 0.1);
  return { fade };
};

/**
 * The cast moment on Solenne (once, before the stabs), v15: the painted white-cream sunrise half-arc (e-sunrise2) rising over the top
 * of her card like fx-e-3blades.png (its band reaching the card top), ~1.9 W wide, held clearly (0.7 s), a hot copy on the band.
 */
const sunriseArc = async (ctx: VfxCtx): Promise<void> => {
  const layer = ctx.layer;
  const sol = centreOf(ctx, ctx.from);
  const arc = spr(layer, "e", "e-sunrise2");
  const hot = spr(layer, "e", "e-sunrise2");
  const core = spr(layer, "e", "e-sunrise2");
  const ka = (1.9 * W) / Math.max(1, 0.9 * arc.w);
  await over(layer, 0.7, (t) => {
    const g = 0.8 + 0.2 * ease.out(Math.min(1, t / 0.3));
    const a = smooth(t, 0, 0.15) * (1 - smooth(t, 0.78, 1));
    const at = shift(sol, 0, (0.32 + 0.16 * ease.out(Math.min(1, t / 0.4))) * W);
    pose(arc, at, 0, ka * g, a, ka * g);
    pose(hot, at, 0, ka * g, a, ka * g);
    pose(core, at, 0, ka * g, 0.5 * a, ka * g);
  });
  drop(arc, hot, core);
};

/**
 * E in the engine's order (look.md "no nested VFX"): the sunrise arc on Solenne, then the three tips one after another (each its
 * damage number at its own contact); a stun its roll caused lands right after that stab (VFX first, state after).
 * The target is the caster of the answered link (the stabs' hops; meta.attacker when the hops are missing).
 */
const riposte = async (ctx: VfxCtx): Promise<void> => {
  await sunriseArc(ctx);
  const hits = damageHops(ctx);
  const tails: Promise<void>[] = [];
  if (hits.length) {
    for (const [n, { h, i }] of hits.entries()) {
      tails.push((await stab(ctx, h.to, i, n)).fade);
      // a stun this stab rolled: her passive proc burst on the card, then the beat (the shared stun mark, then the icon)
      const stuns = stunsAfter(ctx, i);
      if (stuns.length) await pBurst(ctx, centreOf(ctx, hopsOf(ctx)[stuns[0]].to));
      stuns.forEach((j) => ctx.onBeat?.(j));
    }
  } else if (ctx.meta?.attacker) {
    for (let n = 0; n < 3; n++) tails.push((await stab(ctx, ctx.meta.attacker, -1, n)).fade);
  }
  await Promise.all(tails);
  // any hop not played above (a stun before the first hit, none today) still gets its beat
  const played = new Set(hits.flatMap(({ i }) => [i, ...stunsAfter(ctx, i)]));
  hopsOf(ctx).forEach((_, i) => !played.has(i) && ctx.onBeat?.(i));
};

/**
 * Solenne's passive proc on one card (her P burst): the radial dawn starburst strip, HEAVY (it applies Stun). Played wherever her P
 * stuns: once per stunned card for an ally's hit (dawn), and before each stun beat of her own E stabs and R waves, so every stun reads
 * proc burst -> the shared stun mark -> icon (owner 2026-12-05). Resolves when the burst has faded.
 */
const pBurst = async (ctx: VfxCtx, c: Pt): Promise<void> => {
  const layer = ctx.layer;
  const life = HEAVY.life;
  // v16 (kit mockup art/style-test/solenne-kit/p.png): a ring of rose-coral and peach flame feathers wrapping the card, a white-hot
  // cream glow rising from its foot, ~1.6 W; it blooms open (0.8 -> 1), peaks at 25% of the life, holds, fades. One soft hot copy.
  const ring = spr(layer, "p", "p-feather");
  const hot = spr(layer, "p", "p-feather");
  const k = (1.6 * W) / Math.max(1, 0.94 * ring.w);
  void wait(layer, 0.15).then(() => {
    jolt(layer, c, HEAVY.shake, -Math.PI / 2, 0.25);
    return bits(layer, "p", c, HEAVY.debris, { item: "p-bits", dir: Math.PI / 2, cone: 3, speed: 140, life: 0.4, gravity: -30, radius: 20, size: 0.8 });
  });
  await over(layer, life, (t) => {
    const g = 0.8 + 0.2 * ease.out(Math.min(1, t / 0.25));
    const a = smooth(t, 0, 0.12) * (1 - smooth(t, 0.55, 1));
    pose(ring, c, 0, k * g, a);
    pose(hot, c, 0, k * g * 0.98, 0.5 * a * (1 - smooth(t, 0.3, 0.6)));
  });
  drop(ring, hot);
};

// ---- P: a glint on Solenne, then one dawn burst per stunned enemy card, once per action ----

const dawn = async (ctx: VfxCtx): Promise<void> => {
  const layer = ctx.layer;
  const G = 1;
  const hops = hopsOf(ctx);
  const sol = centreOf(ctx, ctx.from);
  // one sun per distinct stunned card, however many procs there were (no strobing)
  const foes: Pt[] = [];
  for (const h of hops) {
    const c = centreOf(ctx, h.to);
    if (dist(c, sol) > 10 && !foes.some((f) => dist(f, c) < 10)) foes.push(c);
  }
  // cast: a short glint on Solenne's card (the aura that causes it), over before the burst starts (one moment after the other)
  const glint = spr(layer, "p", "p-glint");
  await over(layer, 0.25, (t) => pose(glint, sol, 0, G * (0.6 + 0.4 * ease.out(t)), Math.sin(Math.PI * t)));
  drop(glint);
  // P applies Stun = HEAVY (look.md "Force sets the kind"): a RADIAL starburst strip (main's pick 2026-12-05, _work/pburst/paint2.sh
  // r2: spark, opening, FULL with the white-hot round core, fading), each stage centred on the card at ONE scale so the full stage shows
  // 1.2 W; life 0.6 s: peak at 0.15 s (25%), held 6 frames, an 8 px jolt, ~14 bits, core 100%.
  await Promise.all(foes.map((c) => pBurst(ctx, c)));
  // VFX first, state changes after (owner 2026-12-05): the Stun's name and icon land only now, once the burst is gone
  hops.forEach((_, i) => ctx.onBeat?.(i));
};

// ---- R: two dawn waves over the whole enemy board, from the board centre ----

type Beat = { h: Hop; i: number };

/**
 * Splits R's hops into its waves in engine order: a wave ends when a damage hop hits a card already hit in it. A stun hop of the
 * passive (skillId "solenne.p", only present when match-fx passes link statuses as beats) belongs to the wave whose hit rolled it.
 */
const wavesOf = (ctx: VfxCtx): { hits: Beat[]; stuns: Beat[] }[] => {
  const waves: { hits: Beat[]; stuns: Beat[] }[] = [{ hits: [], stuns: [] }];
  hopsOf(ctx).forEach((h, i) => {
    const cur = waves[waves.length - 1];
    if (h.skillId === "solenne.p") return void cur.stuns.push({ h, i });
    if (cur.hits.some((x) => dist(x.h.to, h.to) < 10)) waves.push({ hits: [{ h, i }], stuns: [] });
    else cur.hits.push({ h, i });
  });
  // always two waves on screen (BALANCE r1 = 2), even when every enemy fell in the first
  while (waves.length < 2) waves.push({ hits: [], stuns: [] });
  return waves;
};

/** The lotus of light frames (v16h, repainted on one kit page: bud, opening, full bloom, petals flying, fading): one shared box, the base at (0.50, 0.94) of it. */
const LOTUS = { frames: ["r-lotus-k1", "r-lotus-k2", "r-lotus-k3", "r-lotus-k4", "r-lotus-k5"], fx: 0.5, fy: 0.94, bloom: 0.794 };
/** When each lotus frame peaks within the bloom's life (fractions) and how wide its crossfade window is. */
const LOTUS_AT = [0.0, 0.12, 0.3, 0.55, 0.78];
const LOTUS_HALF = [0.1, 0.12, 0.18, 0.16, 0.22];

/**
 * One dawn wave (owner 2026-12-05 "để ánh sáng chiếu vô 5 con tướng", "vẽ lại vfx"): a PAINTED dawn beam (r-shaft: white core,
 * peach and rose-coral rays, motes, colours from fx-r) falls straight down from above onto EACH enemy card, all together with a slight
 * left-to-right stagger; where it lands, that card's own PAINTED flame lotus plays its frames (bud, opening, full bloom ~1.3 W tall
 * over the card, scatter, embers), with its damage number at the bloom. Wave 2 (n = 1): bigger, brighter beams and lotuses.
 * Code only times, scales and fades the painted frames (additive light) and throws small particles. In front of the cards.
 * The stuns this wave rolled land after it fades, never before.
 */
const dawnWave = async (ctx: VfxCtx, w: { hits: Beat[]; stuns: Beat[] }, n: number): Promise<void> => {
  const layer = ctx.layer;
  const g = n ? 1.2 : 1;
  // the foe cards this wave reaches (the hit cards, else the whole enemy row), left to right
  const cards: { p: Pt; beats: number[] }[] = [];
  for (const { h, i } of w.hits) {
    const p = centreOf(ctx, h.to);
    const known = cards.find((x) => dist(x.p, p) < 10);
    if (known) known.beats.push(i);
    else cards.push({ p, beats: [i] });
  }
  if (!cards.length) ctx.rows.foe.forEach((p) => p && cards.push({ p: centreOf(ctx, p), beats: [] }));
  cards.sort((x, y) => x.p.x - y.p.x);
  // the beams fall from above onto the card; the box top stays inside the board so the painted beam's own fade shows (owner 2026-12-05
  // "whole shapes": r-shaft2 grows out of nothing ~9% below its box top, never cut by the frame top)
  const beamTop = BOARD.y1 - 0.1 * W;
  const strikes = cards.map(async (card, j) => {
    await wait(layer, 0.035 * j);
    const beam = spr(layer, "r", "r-shaft2");
    const hotBeam = spr(layer, "r", "r-shaft2");
    // the painted shaft is about 0.8 of its trimmed box wide: ~0.6 W of beam; its landing splash sits 97% down the box
    const kx = ((0.75 * W) / Math.max(1, beam.w)) * g;
    const H = Math.max(1.6 * W, (beamTop - card.p.y) / 0.97);
    const ky = H / Math.max(1, beam.h);
    const shaftAt = (f: number): Pt => ({ x: card.p.x, y: beamTop - (H * f) / 2 });
    // falling (0.14 s): the shaft grows down from above the board until its foot is on the card
    await over(layer, 0.14, (t) => {
      const f = 0.08 + 0.92 * ease.in(t);
      pose(beam, shaftAt(f), 0, kx, Math.min(1, t * 3), ky * f);
      pose(hotBeam, shaftAt(f), 0, kx * 0.6, (n ? 0.7 : 0.45) * Math.min(1, t * 3), ky * f);
    });
    // LANDING: the lotus frames play on the card, the beam holds through the bloom then fades
    const lot = LOTUS.frames.map((f) => spr(layer, "r", f));
    const box = lot[2];
    const kl = ((0.9 * W) / Math.max(1, LOTUS.bloom * box.h)) * g; // the kit mockup r.png lotus height (v16h: wider than tall, ~1.25 W wide)
    const base = shift(card.p, 0, -0.55 * W); // at the HP bar: the beams show above the bloom (kit mockup r.png)
    const lotusAt = { x: base.x + (0.5 - LOTUS.fx) * box.w * kl, y: base.y + (LOTUS.fy - 0.5) * box.h * kl };
    jolt(layer, card.p, 5, Math.PI / 2, 0.22);
    void bits(layer, "r", base, 6, { item: "r-petals", dir: Math.PI / 2, cone: 1.8, speed: 150, life: 0.6, gravity: -40, radius: 10, size: 0.7 });
    void bits(layer, "r", card.p, 6, { item: "r-bits", speed: 180, life: 0.45, gravity: 120, radius: 8, size: 0.7 });
    const life = 0.85;
    let beaten = false;
    await over(layer, life, (t) => {
      lot.forEach((pc, i) => {
        const a = Math.max(0, 1 - Math.abs(t - LOTUS_AT[i]) / LOTUS_HALF[i]);
        // the full bloom holds a little longer at its peak
        const hold = i === 2 ? Math.max(a, smooth(t, 0.22, 0.3) * (1 - smooth(t, 0.4, 0.55))) : a;
        pose(pc, lotusAt, 0, kl, Math.min(1, hold * 1.1), kl);
      });
      if (!beaten && t >= LOTUS_AT[2]) {
        beaten = true;
        card.beats.forEach((i) => ctx.onBeat?.(i));
      }
      const ba = 1 - smooth(t, 0.55, 1); // the beams hold through the bloom like the kit mockup r.png (beam + lotus together)
      pose(beam, shaftAt(1), 0, kx * (1 + 0.04 * t), ba, ky);
      pose(hotBeam, shaftAt(1), 0, kx * 0.6, (n ? 0.7 : 0.45) * ba * ba, ky);
    });
    if (!beaten) card.beats.forEach((i) => ctx.onBeat?.(i));
    drop(beam, hotBeam, ...lot);
  });
  await Promise.all(strikes);
  // VFX first, state changes after: the stuns this wave rolled land only now, each stunned card first showing her passive proc burst
  // (one per card), then the beats (the shared stun mark, then the icon)
  const stunned: Pt[] = [];
  for (const { h } of w.stuns) if (!stunned.some((c) => dist(c, h.to) < 10)) stunned.push(h.to);
  await Promise.all(stunned.map((c) => pBurst(ctx, centreOf(ctx, c))));
  w.stuns.forEach(({ i }) => ctx.onBeat?.(i));
};

/** R: a short flare on Solenne (the trigger), then wave 1, and only when it has fully ended, wave 2 (no nested VFX). */
const daybreak = async (ctx: VfxCtx): Promise<void> => {
  const layer = ctx.layer;
  await strip(layer, "r", "r-flash", centreOf(ctx, ctx.from), { secs: 0.3, scale: 0.5, hot: 0.3 });
  const waves = wavesOf(ctx);
  for (const [n, w] of waves.entries()) await dawnWave(ctx, w, n);
  // any hop not placed in a wave (none today) still gets its beat
  const placed = new Set(waves.flatMap((w) => [...w.hits, ...w.stuns].map((b) => b.i)));
  hopsOf(ctx).forEach((_, i) => !placed.has(i) && ctx.onBeat?.(i));
};

defineVariant("solenne", "solenne", "Bình minh painted (2026-12-05)", () => {
  KIT.loadSheets();
  defineReactions({ "solenne.p": "solenne_p" });
  registerSkillVfx(basicKey("solenne"), basic, "Đánh thường");
  registerSkillVfx(skillKey("solenne", "p"), dawn, "Ánh Bình Minh (P)");
  registerSkillVfx(skillKey("solenne", "q"), shieldBash, "Khiên Bình Minh (Q)");
  registerSkillVfx(skillKey("solenne", "e"), riposte, "Phản Kích Bình Minh (E)");
  registerSkillVfx(skillKey("solenne", "r"), daybreak, "Nhật Quang (R)");
});

