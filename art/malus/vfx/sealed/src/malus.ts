// Variant "malus" (lead D, lead-v1, 2026-12-05): Malus, the Orchard Warden, rebuilt from the full-kit board mockups
// art/malus/vfx/mockup/fx-{basic,p,q,qpollen,e,r}.png (one palette, one brush) with FRESH painted kit pages
// (art/malus/vfx/kit -> resources/vfx/malus-lead/<slot>-<n>-spritesheet). Code only moves, scales, rotates, fades and repeats
// the painted pieces. No white-hot cores: light pieces are painted honey-gold on black and drawn as a "duo" (normal-blend copy
// at full alpha that keeps the gold + a weak additive copy for the glow), so nothing bleaches toward white on bright portraits.
// lead-v2 (lead review of v1): basic bloom as big as fx-basic; R column peaks WITH the tree; Q roots repainted to drape
// diagonally + their painted gold light strip `qglow` (page q-3), pollen pop at fx-qpollen size while the roots grip; P pollen
// puff bigger and denser, its Phấn Hoa beat after the puff's peak.
// Read from docs/heroes/malus.md + content/heroes/malus.ts (art/malus/vfx/spec.tsv): ONLY the basic travels (a thrown seed).
//   basic  bflare on Malus's centre; the golden `seed` flies (head + `bstreak` copies, 3 ghosts) to the foe; LIGHT hit: 3-frame
//          hit-stop, 2 px jolt, `bburst` strip (0.9 W) + leaves, petals, motes ON the card.
//   P      a `pglint` on Malus (the passive fired); the `apple` appears ON the freed ally (whole -> bitten -> breaking into leaves),
//          `pheal` light rises through the card (heal beat); then, as the next beat, the `ppollen` cloud puffs ON the CC caster
//          (Phấn Hoa beat). Nothing flies between cards.
//   Q      `qflare` on Malus (cast); the `roots` strip grows up from the target card's FOOT (bottom anchored), coils over it; at full
//          height: 4-frame hit-stop, 4 px jolt, `qgrip` burst + blossoms + bark chips (beat). Pollen form: the `qpop` pollen
//          explosion on the card after the grip; the Silence is the board's shared apply look + icon after this VFX.
//   E      `eflare` on Malus (the Apple turns into the shield); the blossom `dome` strip forms ON the ally (shield beat at full
//          dome), petals settle, gone. Hooks: malus_shield_break = `ebreak` on the shielded unit; malus_shield_absorb = nothing
//          (a dent is not a state change); malus_wardbreak = the `eblast` petal burst ON the breaker (no travel).
//   R      `rflare` on Malus; in the own summon slot a `rseed` glows, the `tree` strip springs up (bottom anchored) in front of
//          its `rbeam` light column (r-3), `rburst` + leaves + motes at full height; the token card pops in (drawToken) as the scene fades.
//   bounce (reaction malus.r) Malus's OWN moment first (`rburst` + leaves on the freed ally, ends); THEN, as its own moment,
//          the original CC skill VFX replays ally -> CC caster, HSL-shifted gold (look.md "Reflected and copied skills").
import { Director, director, gfx, Graphics, Node, Sprite } from "cc";
import { angleOf, clamp, dist, drop, ease, hash, makeKit, mix, over, polar, pose, shift, smooth, TAU, wait, type Layer, type Piece } from "./sheetkit";
import { basicKey, effectOf, hasCustom, registerSkillVfx, skillKey } from "../registry";
import { hslAdjust, hslGraphics, type Hsl } from "../fx/hsl";
import { paletteOf } from "../palettes";
import type { Pt, VfxCtx } from "../types";
import { passiveOf, pollenQ, preload, wardOf } from "./malus-common";
import { defineVariant } from "./index";
import { drawToken, TOKEN_SLOT, tokenArt, tokenSlotOf } from "../../ui/token-slot";
import { C } from "../../ui/kit";
import { BALANCE } from "../../shared/content/balance";
import "../scenarios/malus";

/** Marker for the build check (rec-lead.sh greps the served bundle for it). */
const TAG = "malus-lead-v3";
const KIT = makeKit("vfx/malus-lead", ["basic", "p", "q", "e", "r"]);
const { ITEMS, K, W, spr, framesOf, centreOf, jolt, vary } = KIT;

/** The engine's token kind of the Guardian Tree (content/heroes/malus.ts TREE). */
const TREE_TOKEN = "malus.tree";
/** Global size factor per skill (times the true sheet size, which already matches the mockup). */
// lead-v1b: E dome, Q roots and R tree read smaller than their mockups at 1.0 (peak-vs-mockup stills of lead-v1)
// lead-v2: the basic burst's main cluster as big as fx-basic's bloom. R stays 1.25: measured on r-peak-vs-mockup the tree
// at 1.25 is already ~2.2 W tall against fx-r's ~1.3 W; 1.35 hid the whole light column behind the crown (lead-v2 clip)
const SIZE = { basic: 1.0, p: 1.0, q: 1.2, e: 1.25, r: 1.25 };
/** lead-v3: the Q roots fill the target card and spill past its edges like fx-q (~1.9 W wide, ~1.7 W tall from the foot). */
const ROOTS = 1.55;
/** Hit-stop by force tier (60 fps frames): LIGHT 3, MEDIUM 4. */
const STOP = { light: 3 / 60, medium: 4 / 60 };

// ---- duo pieces: a normal-blend frame at full alpha plus a weak additive glow copy ----

interface Duo { n: Piece; g: Piece }
const solid = (p: Piece): Piece => {
  const b = p.sprite as unknown as { srcBlendFactor: number; dstBlendFactor: number };
  b.srcBlendFactor = gfx.BlendFactor.SRC_ALPHA;
  b.dstBlendFactor = gfx.BlendFactor.ONE_MINUS_SRC_ALPHA;
  p.additive = false;
  return p;
};
const duo = (layer: Layer, skill: string, name: string, i = 0): Duo => ({ n: solid(spr(layer, skill, name, i)), g: spr(layer, skill, name, i, true) });
const put = (d: Duo, at: Pt, rot: number, sx: number, a: number, glow = 0.25, sy = sx): void => {
  pose(d.n, at, rot, sx, a, sy);
  pose(d.g, at, rot, sx * 1.02, a * glow, sy * 1.02);
};
const gone = (...ds: Duo[]): void => ds.forEach((d) => drop(d.n, d.g));
const hide = (d: Duo): void => put(d, { x: 0, y: -4000 }, 0, 1, 0);
/** Painted height of a frame at scale 1 (0 until the sheet is loaded). */
const heightOf = (skill: string, name: string, i = 0): number => {
  const fr = ITEMS.get(`${skill}/${name}`)?.[i];
  return fr ? fr.h * fr.k * K : 0;
};

// ---- geometry ----

/** Bottom edge of a card (its foot): roots and trees rise from here. */
const footOf = (c: Pt): Pt => shift(c, 0, -0.62 * W);

interface Bearing { p: Pt; ang: number }
type PathFn = (u: number) => Bearing;
/** Leaves the caster centre straight up/down (unrotated launch), then bends onto the target (quadratic). */
const bentPath = (a: Pt, b: Pt, lift = 0.4): PathFn => {
  if (Math.abs(b.y - a.y) < 1) {
    const ang = angleOf(a, b);
    return (u) => ({ p: mix(a, b, u), ang });
  }
  const c1 = { x: a.x, y: a.y + lift * (b.y - a.y) };
  return (u) => {
    const v = 1 - u;
    const p = { x: v * v * a.x + 2 * u * v * c1.x + u * u * b.x, y: v * v * a.y + 2 * u * v * c1.y + u * u * b.y };
    const d = { x: 2 * v * (c1.x - a.x) + 2 * u * (b.x - c1.x), y: 2 * v * (c1.y - a.y) + 2 * u * (b.y - c1.y) };
    return { p, ang: Math.atan2(d.y, d.x) };
  };
};
const secsFor = (a: Pt, b: Pt, lo: number, hi: number): number => lo + (hi - lo) * clamp(dist(a, b) / (4 * W), 0, 1);
/** Accelerating flight: starts slow, ends fast. */
const accel = (t: number): number => 0.2 * t + 0.8 * t * t;

// ---- hops ----

interface Aim { to: Pt; idx: number[] }
const aimsOf = (ctx: VfxCtx, group: boolean): Aim[] => {
  const hops = ctx.hops ?? [];
  if (!hops.length) return ctx.to.length ? [{ to: ctx.to[0], idx: [] }] : [];
  const out: Aim[] = [];
  hops.forEach((h, i) => {
    if (h.kind !== "damage") return void ctx.onBeat?.(i);
    const same = group ? out.find((a) => dist(a.to, h.to) < 20) : undefined;
    if (same) same.idx.push(i);
    else out.push({ to: h.to, idx: [i] });
  });
  return out;
};
const beats = (ctx: VfxCtx, a: Aim): void => {
  if (!a.idx.length && !(ctx.hops ?? []).length) return void ctx.onBeat?.(0);
  a.idx.forEach((i) => ctx.onBeat?.(i));
};

// ---- strips, particles, flares ----

interface StripOpts {
  scale?: number;
  from?: number;
  secs: number;
  rot?: number;
  /** Anchor each frame's BOTTOM centre on `at` (roots, trees) instead of its centre. */
  base?: boolean;
  keys?: [number, number][];
  fade?: number;
  rise?: number;
  glow?: number;
  /** Fires once when the strip's frame position first reaches `at`. */
  onFrame?: { at: number; fn: () => void };
}
const strip = (layer: Layer, skill: string, name: string, at: Pt | (() => Pt), o: StripOpts): Promise<void> => {
  const n = framesOf(skill, name);
  const st = Array.from({ length: n }, (_, i) => duo(layer, skill, name, i));
  const keys = o.keys ?? [[0, 0], [0.7, n - 1]];
  let fired = false;
  const posAt = (t: number): number => {
    if (t <= keys[0][0]) return keys[0][1];
    for (let j = 1; j < keys.length; j++) {
      if (t <= keys[j][0]) return keys[j - 1][1] + (keys[j][1] - keys[j - 1][1]) * ((t - keys[j - 1][0]) / Math.max(1e-6, keys[j][0] - keys[j - 1][0]));
    }
    return keys[keys.length - 1][1];
  };
  return over(layer, o.secs, (t) => {
    const pos = posAt(t);
    if (o.onFrame && !fired && pos >= o.onFrame.at) {
      fired = true;
      o.onFrame.fn();
    }
    const f0 = o.from ?? 0.85;
    const s = (o.scale ?? 1) * (f0 + (1 - f0) * ease.out(Math.min(1, t * 2.2)));
    const fade = 1 - smooth(t, o.fade ?? 0.7, 1);
    const p0 = typeof at === "function" ? at() : at;
    st.forEach((d, i) => {
      const a = clamp(1 - Math.abs(pos - i), 0, 1) * fade;
      const hh = o.base ? heightOf(skill, name, i) : 0;
      put(d, shift(p0, 0, (o.rise ?? 0) * ease.out(t) + (hh * s) / 2), o.rot ?? 0, s, a, o.glow ?? 0.25);
    });
  }).then(() => {
    if (o.onFrame && !fired) o.onFrame.fn();
    gone(...st);
  });
};

interface SparkOpts { dir?: number; cone?: number; speed?: number; life?: number; gravity?: number; delay?: number; radius?: number; size?: number; glow?: number }
/** `n` copies of a painted particle with random velocity, spin, size, life and fade. */
const sparks = (layer: Layer, skill: string, item: string, at: Pt, n: number, o: SparkOpts = {}): Promise<void> => {
  const seed = Math.random() * 100;
  const nf = Math.max(1, framesOf(skill, item));
  const ps = Array.from({ length: n }, (_, i) => ({
    d: duo(layer, skill, item, i % nf),
    a: (o.dir ?? 0) + (hash(seed, i, 1) - 0.5) * (o.cone ?? TAU),
    v: (o.speed ?? 140) * (0.5 + 0.7 * hash(seed, i, 2)),
    life: (o.life ?? 0.5) * (0.7 + 0.6 * hash(seed, i, 3)),
    d0: (o.delay ?? 0.05) * hash(seed, i, 4),
    spin: (hash(seed, i, 5) - 0.5) * 9,
    size: (o.size ?? 1) * vary(seed, i),
    r0: (o.radius ?? 6) * hash(seed, i, 7),
  }));
  const total = Math.max(...ps.map((q) => q.life + q.d0)) + 0.02;
  return over(layer, total, (t) => {
    const s = t * total;
    ps.forEach(({ d, a, v, life, d0, spin, size, r0 }, i) => {
      if (s < d0) return hide(d);
      const k = clamp((s - d0) / life, 0, 1);
      const q = shift(polar(at, a, r0 + v * life * ease.out(k)), 0, -(o.gravity ?? 100) * 0.5 * (k * life) ** 2);
      put(d, q, spin * k * 3 + hash(i, 9) * TAU, size * (1 - 0.35 * k), (1 - smooth(k, 0.5, 1)) * Math.min(1, k * 10), o.glow ?? 0.2);
    });
  }).then(() => gone(...ps.map((q) => q.d)));
};

/** A soft flare on a point: swells and fades once. */
const flare = (layer: Layer, skill: string, name: string, at: Pt, s: number, secs: number, glow = 0.3): Promise<void> => {
  const d = duo(layer, skill, name, 0);
  return over(layer, secs, (t) => put(d, at, 0, s * (0.6 + 0.5 * ease.out(t)), Math.sin(Math.PI * Math.min(1, t * 0.95 + 0.03)), glow)).then(() => gone(d));
};

// ---- basic: the thrown golden seed ----

/** Fading copies of a trail piece dropped where the seed passes (rotated to the heading). */
const trailCopies = (layer: Layer, path: PathFn, n: number, s: number, life: number) => {
  const cs = Array.from({ length: n }, (_, k) => ({ d: duo(layer, "basic", "bstreak"), u: 0.08 + (0.84 * (k + 0.5)) / n, t0: -1, s: s * vary(k, n, 7) }));
  return {
    set: (u: number, now: number): void =>
      cs.forEach((c) => {
        if (c.t0 < 0 && u >= c.u) c.t0 = now;
        if (c.t0 < 0) return hide(c.d);
        const age = clamp((now - c.t0) / life, 0, 1);
        const q = path(c.u);
        put(c.d, polar(q.p, q.ang, -0.25 * W), q.ang - Math.PI / 2, c.s, 0.75 * (1 - age) ** 1.3, 0.3);
      }),
    done: (): void => gone(...cs.map((c) => c.d)),
  };
};

const basic = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const aims = aimsOf(ctx, false);
  await Promise.all(
    aims.map(async (aim, k) => {
      await wait(layer, 0.12 * k);
      const start = centreOf(ctx, ctx.hops?.[aim.idx[0]]?.from ?? ctx.from);
      const c0 = centreOf(ctx, aim.to);
      const dir = dist(start, c0) > 1 ? angleOf(start, c0) : Math.PI / 2;
      const path = bentPath(start, c0);
      const S = SIZE.basic;
      // creation order = draw order: flare, trail, ghosts, seed
      const cast = flare(layer, "basic", "bflare", start, 0.6, 0.24);
      const tr = trailCopies(layer, path, 6, 0.9, 0.18);
      const ghosts = Array.from({ length: 3 }, () => duo(layer, "basic", "seed"));
      const seed = duo(layer, "basic", "seed");
      const placeSeed = (u: number, a: number, speed: number): void => {
        ghosts.forEach((g, i) => {
          const uu = u - (0.03 + 0.09 * speed) * (i + 1);
          const b = path(Math.max(0, uu));
          put(g, b.p, b.ang + Math.PI / 2, S * (1 - 0.06 * (i + 1)), a * (0.15 + 0.35 * speed) * 0.65 ** i * smooth(uu, -0.001, 0.04), 0.2);
        });
        const b = path(u);
        put(seed, b.p, b.ang + Math.PI / 2, S, a, 0.25); // the seed's pointed end leads, the sprout trails
      };
      await wait(layer, 0.08);
      const secs = secsFor(start, c0, 0.24, 0.34);
      await over(layer, secs, (t) => {
        const u = accel(t);
        placeSeed(u, Math.min(1, t * 10), clamp((u - 0.1) * 1.2, 0, 1));
        tr.set(u, t * secs);
      });
      placeSeed(1, 1, 1);
      await wait(layer, STOP.light); // hit-stop, 3 frames
      const c = centreOf(ctx, aim.to); // the target where it stands now
      beats(ctx, aim);
      jolt(layer, aim.to, 2, dir, 0.18);
      // lead-v2: the main bloom (frame 2) reaches fx-basic's size (~1.2 W cluster) and holds, life ~0.35 s
      void strip(layer, "basic", "bburst", c, { scale: 1.3 * S, from: 0.9, secs: 0.36, glow: 0.35, keys: [[0, 0], [0.12, 2], [0.62, 2], [0.85, 3]], fade: 0.75 });
      void sparks(layer, "basic", "bleaf", c, 4, { speed: 170, life: 0.4, gravity: 90, radius: 14, size: 1.1 });
      void sparks(layer, "basic", "bpetal", c, 3, { speed: 150, life: 0.4, gravity: 60, radius: 14, size: 1.1 });
      void sparks(layer, "basic", "bmote", c, 6, { speed: 130, life: 0.35, gravity: -20, radius: 16, size: 1.0, glow: 0.3 });
      await over(layer, 0.12, (t) => {
        put(seed, c, dir + Math.PI / 2, S * (1 - 0.6 * t), 1 - t, 0.25);
        ghosts.forEach(hide);
        tr.set(1, secs + t * 0.12);
      });
      gone(seed, ...ghosts);
      tr.done();
      await cast;
    }),
  );
  await wait(layer, 0.3);
};

// ---- P: the Apple eaten ON the freed ally, then Phấn Hoa puffs ON the CC caster ----

const harvest = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const { ally: allySlot, foe: foeSlot, healBeat, markBeat } = passiveOf(ctx);
  const ally = centreOf(ctx, allySlot);
  const self = centreOf(ctx, ctx.from);
  // the passive fired: one small glint on Malus (no stream, nothing leaves his card)
  void flare(layer, "p", "pglint", self, 0.7, 0.3, 0.3);
  await wait(layer, 0.1);
  // the apple appears ON the ally: whole (0) -> bitten (1) -> breaking into leaves (2), crossfaded
  const apples = Array.from({ length: framesOf("p", "apple") }, (_, i) => duo(layer, "p", "apple", i));
  const heal = strip(layer, "p", "pheal", shift(ally, 0, -0.55 * W), { secs: 0.9, base: true, keys: [[0, 0], [0.35, 2], [0.6, 2], [0.9, 3]], fade: 0.75 });
  let healed = false;
  await over(layer, 0.85, (t) => {
    const s = SIZE.p * (t < 0.15 ? 0.6 + 0.4 * ease.out(t / 0.15) : 1 + 0.03 * Math.sin(t * 9));
    const pos = t < 0.3 ? 0 : t < 0.42 ? (t - 0.3) / 0.12 : t < 0.6 ? 1 : t < 0.72 ? 1 + (t - 0.6) / 0.12 : 2;
    const a = smooth(t, 0, 0.1) * (1 - smooth(t, 0.78, 1));
    apples.forEach((d, i) => put(d, shift(ally, 0, 0.05 * W + 0.06 * W * Math.sin(t * 6)), 0.06 * Math.sin(t * 7), s, clamp(1 - Math.abs(pos - i), 0, 1) * a, 0.15));
    if (!healed && t >= 0.45) {
      healed = true;
      if (healBeat >= 0) ctx.onBeat?.(healBeat);
      void sparks(layer, "p", "pleaf", ally, 5, { dir: Math.PI / 2, cone: 2.4, speed: 90, life: 0.55, gravity: -30, radius: 16, size: 0.7 });
    }
  });
  gone(...apples);
  await heal;
  if (!foeSlot) {
    if (markBeat >= 0) ctx.onBeat?.(markBeat);
    return;
  }
  // next moment: the golden pollen puffs ON the CC caster's card (no travel), then the Phấn Hoa icon
  const foe = centreOf(ctx, foeSlot);
  // lead-v2: a bigger, denser puff (fx-p: about one card wide, thick with grains); the Phấn Hoa beat (status text + icon)
  // comes only after the puff has peaked and is fading, so the text never covers it
  void sparks(layer, "p", "pgrain", foe, 18, { speed: 80, life: 0.8, gravity: -15, radius: 0.4 * W, size: 0.8, delay: 0.2, glow: 0.35 });
  void sparks(layer, "p", "pglint", foe, 4, { speed: 40, life: 0.6, gravity: -10, radius: 0.35 * W, size: 0.6, delay: 0.25, glow: 0.35 });
  await strip(layer, "p", "ppollen", foe, { scale: 1.6 * SIZE.p, from: 0.8, secs: 0.85, glow: 0.4, keys: [[0, 0], [0.25, 2], [0.6, 2], [0.85, 3]], fade: 0.72, onFrame: { at: 2.9, fn: () => markBeat >= 0 && ctx.onBeat?.(markBeat) } });
  await wait(layer, 0.1);
};

// ---- Q: roots rise from the target's foot ----

const uproot = async (ctx: VfxCtx, burst = pollenQ(ctx)): Promise<void> => {
  const { layer } = ctx;
  const self = centreOf(ctx, ctx.from);
  for (const aim of aimsOf(ctx, true)) {
    const live = (): Pt => centreOf(ctx, aim.to);
    const dir = Math.PI / 2;
    // the cast: a small flare on Malus only (nothing travels)
    void flare(layer, "q", "qflare", self, 0.7, 0.26);
    await wait(layer, 0.12);
    let hit: Promise<unknown> = Promise.resolve();
    // lead-v2: the roots drape DIAGONALLY over the card (repainted q-1, mound at the card's lower left, tips at its upper
    // right, like fx-q) and the honey-gold light that wraps them is its own painted light strip (`qglow`, q-3) drawn over
    // them with the same keys. The pollen form holds the roots longer so the pollen explodes while they still grip.
    const rootKeys: [number, number][] = burst
      ? [[0, 0], [0.08, 1], [0.17, 2], [0.75, 2], [0.88, 3]]
      : [[0, 0], [0.12, 1], [0.26, 2], [0.62, 2], [0.8, 3]];
    const rootSecs = burst ? 1.6 : 1.05;
    const roots = strip(layer, "q", "roots", () => footOf(live()), {
      scale: ROOTS, secs: rootSecs, base: true, from: 0.95, glow: 0.2,
      keys: rootKeys, fade: burst ? 0.82 : 0.72,
      onFrame: {
        at: 2,
        fn: () => {
          // full height: 4-frame hit-stop is the hold on frame 2; jolt, grip burst ON the card, blossoms and chips
          const c = live();
          beats(ctx, aim);
          jolt(layer, aim.to, 4, dir, 0.22);
          const grip = Promise.all([
            strip(layer, "q", "qgrip", shift(c, 0, -0.08 * W), { scale: 0.75, secs: 0.45, keys: [[0, 0], [0.18, 2], [0.4, 2], [0.75, 3]], fade: 0.7 }),
            sparks(layer, "q", "qblossom", c, 4, { speed: 120, life: 0.6, gravity: 70, radius: 20, size: 1.0, glow: 0.12 }),
            sparks(layer, "q", "qchip", footOf(c), 5, { dir: Math.PI / 2, cone: 1.6, speed: 160, life: 0.45, gravity: 260, radius: 20, size: 1.0, glow: 0.05 }),
          ]);
          hit = !burst
            ? grip
            : Promise.all([
                grip,
                wait(layer, 0.28).then(async () => {
                  // the Phấn Hoa on the card explodes (Bùng Phấn) while the roots still grip; fx-qpollen size (~2 W puff).
                  // The Silence is the board's shared apply look + icon after this VFX.
                  const c2 = shift(live(), 0, 0.1 * W);
                  jolt(layer, aim.to, 4, dir, 0.2);
                  await Promise.all([
                    strip(layer, "q", "qpop", c2, { scale: 1.45 * SIZE.q, from: 0.75, secs: 0.75, glow: 0.4, keys: [[0, 0], [0.18, 2], [0.55, 2], [0.85, 3]], fade: 0.72 }),
                    sparks(layer, "q", "qgrain", c2, 18, { speed: 190, life: 0.7, gravity: -10, radius: 0.3 * W, size: 1.1, glow: 0.3 }),
                    sparks(layer, "q", "qblossom", c2, 4, { speed: 170, life: 0.7, gravity: 50, radius: 0.3 * W, size: 0.9, glow: 0.12 }),
                  ]);
                }),
              ]);
        },
      },
    });
    void strip(layer, "q", "qglow", () => footOf(live()), { scale: ROOTS, secs: rootSecs, base: true, from: 0.95, glow: 0.45, keys: rootKeys, fade: burst ? 0.82 : 0.72 });
    await roots;
    await hit;
  }
  await wait(layer, 0.1);
};

// ---- E: the blossom dome forms ON the ally ----

const ward = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const { at: slot, beat } = wardOf(ctx);
  const self = centreOf(ctx, ctx.from);
  // the Apple turns into the shield: a flare on Malus only
  void flare(layer, "e", "eflare", self, 0.7, 0.26);
  await wait(layer, 0.12);
  const c = centreOf(ctx, slot);
  void sparks(layer, "e", "epetal", c, 6, { speed: 60, life: 0.8, gravity: 40, radius: 0.5 * W, size: 1.0, delay: 0.25, glow: 0.12 });
  await strip(layer, "e", "dome", c, {
    scale: SIZE.e, secs: 0.95, from: 0.8, glow: 0.2,
    keys: [[0, 0], [0.25, 1], [0.42, 2], [0.7, 2], [0.9, 3]], fade: 0.75,
    onFrame: { at: 2, fn: () => ctx.onBeat?.(beat) },
  });
  await wait(layer, 0.1);
};

/** Shield hook: a hit emptied the Bloom shield: the dome bursts apart into petals on the shielded unit (strong break). */
const shieldBreak = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const c = centreOf(ctx, ctx.from);
  jolt(layer, ctx.from, 3, Math.PI / 2, 0.18);
  void sparks(layer, "e", "epetal", c, 9, { speed: 200, life: 0.55, gravity: 120, radius: 0.35 * W, size: 1.0, glow: 0.12 });
  await strip(layer, "e", "ebreak", c, { scale: SIZE.e, secs: 0.5, keys: [[0, 0], [0.5, 3]], fade: 0.65 });
};

/** Shield hook: a dent is NOT a state change (look.md "Every state change has a VFX; a dent does not"): nothing plays. */
const shieldAbsorb = async (): Promise<void> => {};

/** Extra key: the shield broke and bursts ON the breaker (magic damage there). The caller gives the attacker as hops[0].to. */
const wardBreak = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const foeSlot = ctx.hops?.[0]?.to ?? ctx.to[0] ?? ctx.from;
  const c = centreOf(ctx, foeSlot);
  jolt(layer, foeSlot, 4, Math.PI / 2, 0.22);
  void sparks(layer, "e", "epetal", c, 8, { speed: 180, life: 0.55, gravity: 80, radius: 14, size: 1.0, glow: 0.12 });
  await strip(layer, "e", "eblast", c, { scale: 1.0, secs: 0.5, keys: [[0, 0], [0.2, 2], [0.4, 2], [0.75, 3]], fade: 0.7, onFrame: { at: 2, fn: () => ctx.onBeat?.(0) } });
  await wait(layer, 0.1);
};

// ---- R: the Guardian Tree springs up in the summon slot ----

const tokenSlot = (ctx: VfxCtx): Pt => tokenSlotOf(ctx.from.y < TOKEN_SLOT.bottom.y);

const plant = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const slot = tokenSlot(ctx);
  const ground = shift(slot, 0, -0.3 * W);
  const self = centreOf(ctx, ctx.from);
  void flare(layer, "r", "rflare", self, 0.6, 0.3);
  await wait(layer, 0.15);
  // creation order = draw order: ground glow, light column, tree, seed, burst
  const glowP = flare(layer, "r", "rglow", ground, 0.8 * SIZE.r, 1.5, 0.3);
  // lead-v2: the gold column stands BEHIND the tree and peaks WITH it (fx-r): it rises with the tree's growth, is at full
  // height (~3 W, broad soft body, its painted soft-tapered top rising clear above the ~2.2 W crown) while the tree is full,
  // and fades with the tree. lead-v2c: the column is the freshly painted broad `rbeam` (page r-3, fx-r's column); the thin
  // r-2 `rcol` hid behind the crown. Uniform scale only.
  const col = duo(layer, "r", "rbeam");
  const colH = (): number => heightOf("r", "rbeam");
  const BEAM = 1.45;
  const seed = duo(layer, "r", "rseed");
  void over(layer, 0.4, (t) => put(seed, shift(ground, 0, 0.08 * W), 0, SIZE.r * (0.6 + 0.4 * ease.out(t)), smooth(t, 0, 0.2) * (1 - smooth(t, 0.7, 1)), 0.3)).then(() => gone(seed));
  await wait(layer, 0.18);
  const TREE_SECS = 1.3;
  void over(layer, TREE_SECS, (t) => {
    const grow = ease.out(smooth(t, 0, 0.36)); // the tree reaches its full frame at t = 0.36
    const a = smooth(t, 0.02, 0.3) * (1 - smooth(t, 0.78, 1)); // full while the tree is full, fades with its fade
    const s = BEAM * (0.6 + 0.4 * grow);
    put(col, shift(ground, 0, (colH() * s) / 2 - 0.12 * W), 0, s, 0.9 * a, 0.35);
  }).then(() => gone(col));
  let burst: Promise<unknown> = Promise.resolve();
  const tree = strip(layer, "r", "tree", ground, {
    scale: SIZE.r, secs: TREE_SECS, base: true, from: 0.92, glow: 0.12,
    keys: [[0, 0], [0.12, 1], [0.24, 2], [0.36, 3], [1, 3]], fade: 0.78,
    onFrame: {
      at: 3,
      fn: () => {
        (ctx.hops ?? []).forEach((_, i) => ctx.onBeat?.(i));
        if (!(ctx.hops ?? []).length) ctx.onBeat?.(0);
        const crown = shift(ground, 0, 0.62 * heightOf("r", "tree", 3) * SIZE.r);
        burst = Promise.all([
          strip(layer, "r", "rburst", crown, { scale: 0.95 * SIZE.r, secs: 0.6, keys: [[0, 0], [0.2, 2], [0.45, 2], [0.8, 3]], fade: 0.7 }),
          sparks(layer, "r", "rleaf", crown, 10, { speed: 160, life: 0.7, gravity: 60, radius: 30, size: 0.6, glow: 0.12 }),
          sparks(layer, "r", "rmote", crown, 10, { speed: 120, life: 0.7, gravity: -20, radius: 40, size: 1.0, glow: 0.3 }),
        ]);
      },
    },
  });
  // the token card pops in WHOLE as the tree fades (hands over to the identical board token)
  await wait(layer, 1.15);
  const bottom = ctx.from.y < TOKEN_SLOT.bottom.y;
  const maxHp = BALANCE.malus.r2;
  const token = drawToken(layer, { heroId: TREE_TOKEN, frame: bottom ? "slot-ally" : "slot-enemy", hp: maxHp, maxHp, hpColor: bottom ? C.teal : C.enemy }, slot.x, slot.y);
  token.setScale(0, 0, 1);
  await over(layer, 0.28, (t) => {
    const s = t < 0.6 ? 1.1 * ease.out(t / 0.6) : 1.1 - 0.1 * ease.inOut((t - 0.6) / 0.4);
    if (token.isValid) token.setScale(s, s, 1);
  });
  if (token.isValid) token.setScale(1, 1, 1);
  void wait(layer, 1.0).then(() => token.isValid && token.destroy());
  await Promise.all([tree, burst, glowP]);
};

// ---- bounce (reaction malus.r): Malus's own moment, then the CC replayed as its own moment ----

const BOUNCE_HSL: Hsl = { toward: 45, pull: 0.97 };

/** Plays `key` from `from` to `to` in its own wrapper, recoloured by `hsl` every frame; waits until it ends (capped 3 s). */
const replay = async (ctx: VfxCtx, key: string, from: Pt, to: Pt, hsl: Hsl): Promise<void> => {
  const { layer } = ctx;
  const wrap = new Node(`${TAG}-bounce-replay`);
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
  }).catch((err) => console.warn("[malus] bounce replay failed", key, err));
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

const bounce = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const allySlot = ctx.hops?.[0]?.from ?? ctx.from;
  const foeSlot = ctx.hops?.[0]?.to ?? ctx.to[0] ?? shift(allySlot, 0, 340);
  const ally = centreOf(ctx, allySlot);
  // 1) Malus's own moment: the Guardian's gold leaf flare on the freed ally, played to its end
  await Promise.all([
    strip(layer, "r", "rburst", ally, { scale: 0.7 * SIZE.r, secs: 0.45, keys: [[0, 0], [0.25, 2], [0.75, 3]], fade: 0.65 }),
    sparks(layer, "r", "rleaf", ally, 5, { speed: 110, life: 0.45, gravity: 40, radius: 16, size: 0.55, glow: 0.12 }),
  ]);
  // 2) its own moment: the eaten CC skill's original VFX goes back to its caster, recoloured gold
  const answered = ctx.meta?.answered;
  if (answered && !answered.startsWith("malus") && hasCustom(answered)) {
    await replay(ctx, answered, allySlot, foeSlot, BOUNCE_HSL);
    return;
  }
  // no replayable key: the gold flare lands on the CC caster itself
  ctx.onBeat?.(0);
  await strip(layer, "r", "rburst", centreOf(ctx, foeSlot), { scale: 0.7 * SIZE.r, secs: 0.45, keys: [[0, 0], [0.25, 2], [0.75, 3]], fade: 0.65 });
};

defineVariant("malus", "malus", "malus-lead v1 · hạt vàng, táo giải, rễ bùng phấn, vòm hoa, cây hộ vệ (painted kit 2026-12-05)", () => {
  KIT.loadSheets();
  preload([tokenArt(TREE_TOKEN)]);
  registerSkillVfx(basicKey("malus"), basic, "Đánh thường · hạt vàng");
  registerSkillVfx(skillKey("malus", "p"), harvest, "Nội tại · Táo Giải");
  registerSkillVfx(skillKey("malus", "q"), (ctx) => uproot(ctx), "Q · Bùng Phấn");
  registerSkillVfx(skillKey("malus", "e"), ward, "E · Khiên Hoa");
  registerSkillVfx(skillKey("malus", "r"), plant, "R · Vườn Thiêng");
  registerSkillVfx("malus_qpollen", (ctx) => uproot(ctx, true), "Q · địch có Phấn Hoa");
  registerSkillVfx("malus_wardbreak", wardBreak, "Khiên Hoa vỡ: nổ vào kẻ đánh");
  registerSkillVfx("malus_bounce", bounce, "Cây dội khống chế (R)");
  registerSkillVfx("malus_shield_absorb", shieldAbsorb, "Khiên Hoa đỡ đòn (không VFX)");
  registerSkillVfx("malus_shield_break", shieldBreak, "Khiên Hoa vỡ");
});
