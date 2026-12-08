// Variant "lirien-vc" v5 (lead C, 2026-12-06): every image is a FRESH Codex imagegen kit page (art/lirien/vfx/kit/<skill>-<n>-kit.png,
// the mockup attached only as the look reference; nothing cropped or layer-separated from a mockup), split through empty space at one
// scale per page and packed to resources/vfx/lirien/<skill>-<n>-spritesheet.png/.json (1 cell = 1 card width W, true size).
// Crystals are SOLIDS (painted on flat green: violet is too close to a magenta key) drawn with normal blend; light pieces were
// painted on black and are drawn as a "duo": a normal-blend copy that keeps the violet on any card colour plus an additive glow
// copy at <= 0.15 (no white-hot twins; brighter never means whiter). Draw order = creation order: bodies first, light after.
// No fill/mask reveals anywhere: strokes are tapered painted pieces revealed by alpha and scale, heads travel with fading copies.
//
//   basic  LIGHT: a violet crystal-lightning bolt (`bbolt1..3`, painted tapered) grows from her centre straight onto the target (scale
//          reveal), hit-stop 3 frames, `bflash` 0.9 W on the card, the bolt crackles through its three painted zig-zags and fades.
//   P      Prism Shatter, once per hit card, never strobing: the `pswirl` ring gathers, the `gem` strip forms (fragments -> gem),
//          a `pflash` peak, the gem shatters and fades. Plays only when the target already carried Prisms before the cast (the
//          shatter of existing Prisms), AFTER the skill's VFX has ended (never nested); a fresh target only changes the icon number.
//   Q      Shard Bolt: the text "Số mảnh Q bắn" (shards are SHOT) and she is a mage, so it travels: the `qband` light band opens from
//          her centre to the target (created first, under the shards; constant width, stretched only along its axis), the {q1}
//          big `qshard` heads fly down it TOGETHER, spaced along the path, each with two fading copies of itself and a `qstreak`
//          wisp; one per hit; each lands with hit-stop 4 frames, a `qbig` burst 1.25 W, chips and a 4 px jolt.
//   E      Crystal Ward. Cast: the big translucent `pane` crystal rises on the warded card and fades. Reaction (the text: the blocked
//          damage becomes {e2} crystal shards fired back at the caster; no copy of the enemy skill): the crystal forms on the warded
//          card, an `eflash` on its face, the `ebeam` opens to the caster, one `eshard` per returned hit flies down the beam with
//          `etrail` copies and lands with its own `eflare` burst; beam and crystal fade together.
//   R      Shardfall, whole board (board centre): a flare on her card; the giant `rcomet` crystal falls from above the board into the
//          river midpoint while a `rshard` falls onto EVERY enemy card; all land with the climax (<= 0.08 s apart), so the pillar,
//          a smaller `rimpact`/`rboom` centre explosion fanning shards out, and the five big `rstar` card bursts share one frame.
import { gfx } from "cc";
import { angleOf, clamp, dist, drop, ease, hash, makeKit, mix, over, polar, pose, shift, smooth, TAU, wait, type Layer, type Piece } from "./sheetkit";
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import type { Hop, Pt, VfxCtx } from "../types";
import { preload } from "./malus-common";
import { defineVariant } from "./index";
import { defineReactions } from "../reactions";
import "../scenarios/lirien";

const SKILLS = ["basic", "p", "q", "e", "r"];
const KIT = makeKit("vfx/lirien", SKILLS);
const { W, spr, framesOf, centreOf, jolt, hopsOf } = KIT;
const PASSIVE = "lirien.passive";
/** Global size factor per skill (times the true sheet size). */
const SIZE = { basic: 1.35, p: 1, q: 1.45, e: 1.2, r: 1.4 };
/** Additive glow copy of a light piece, relative to its alpha (owner: no white-hot twins, <= 0.15). */
const GLOW = 0.15;

// ---- pieces: crystals (normal) and light duos (normal + faint additive) ----

/** Switches a piece to normal (alpha) blending. */
const solid = (p: Piece): Piece => {
  const b = p.sprite as unknown as { srcBlendFactor: number; dstBlendFactor: number };
  b.srcBlendFactor = gfx.BlendFactor.SRC_ALPHA;
  b.dstBlendFactor = gfx.BlendFactor.ONE_MINUS_SRC_ALPHA;
  p.additive = false;
  return p;
};
interface Duo { n: Piece; g: Piece }
/** A light piece: the normal copy is created first, the additive glow after it (so it sits on top). */
const duo = (layer: Layer, skill: string, name: string, i = 0): Duo => ({ n: solid(spr(layer, skill, name, i)), g: spr(layer, skill, name, i, true) });
const put = (d: Duo, at: Pt, rot: number, sx: number, a: number, sy = sx, glow = GLOW): void => {
  pose(d.n, at, rot, sx, a, sy);
  pose(d.g, at, rot, sx, a * glow, sy);
};
const gone = (...ds: Duo[]): void => ds.forEach((d) => drop(d.n, d.g));
/** A crystal (solid, painted on green): normal blend only. */
const gem = (layer: Layer, skill: string, name: string, i = 0): Piece => solid(spr(layer, skill, name, i));

/** A strip of light stages crossfading while it grows a little, then the last stage fades. Resolves at its end. */
const bloom = (layer: Layer, skill: string, name: string, at: Pt, o: { scale?: number; w?: number; secs?: number; rot?: number; peak?: number; a?: number } = {}): Promise<void> => {
  const n = framesOf(skill, name);
  const secs = o.secs ?? 0.45;
  const peak = o.peak ?? 0.25; // the brightest stage arrives in the first quarter (look.md impact timing)
  const st = Array.from({ length: n }, (_, i) => duo(layer, skill, name, i));
  // `w`: the widest stage's width in card widths W (else `scale` times the true size)
  const base = o.w ? (o.w * W) / Math.max(1, ...st.map((d) => d.n.w)) : (o.scale ?? 1);
  return over(layer, secs, (t) => {
    const pos = t < peak ? (t / peak) * 1 : 1 + ((t - peak) / (1 - peak)) * (n - 2);
    const s = base * (0.75 + 0.25 * ease.out(Math.min(1, t / peak)) + 0.08 * t);
    st.forEach((d, i) => {
      let a = clamp(1 - Math.abs(pos - i), 0, 1);
      if (i === n - 1) a = Math.max(a, clamp(pos - (n - 2), 0, 1)) * (1 - smooth(t, 0.6, 1));
      put(d, at, o.rot ?? 0, s, a * (o.a ?? 1));
    });
  }).then(() => gone(...st));
};

/** Particles: `n` copies of a painted particle row with random velocity, spin, size, life and fade. */
const bits = (layer: Layer, skill: string, name: string, at: Pt, n: number, o: { dir?: number; cone?: number; speed?: number; life?: number; gravity?: number; size?: number; light?: boolean } = {}): Promise<void> => {
  const seed = Math.random() * 100;
  const nf = Math.max(1, framesOf(skill, name));
  const ps = Array.from({ length: n }, (_, i) => ({
    p: o.light ? spr(layer, skill, name, Math.floor(hash(seed, i, 8) * nf) % nf, true) : gem(layer, skill, name, Math.floor(hash(seed, i, 8) * nf) % nf),
    a: (o.dir ?? 0) + (hash(seed, i, 1) - 0.5) * (o.cone ?? TAU),
    v: (o.speed ?? 140) * (0.5 + 0.7 * hash(seed, i, 2)),
    life: (o.life ?? 0.5) * (0.7 + 0.6 * hash(seed, i, 3)),
    d: 0.06 * hash(seed, i, 4),
    spin: (hash(seed, i, 5) - 0.5) * 9,
    size: (o.size ?? 1) * (0.8 + 0.5 * hash(seed, i, 6)),
  }));
  const total = Math.max(...ps.map((q) => q.life + q.d)) + 0.02;
  return over(layer, total, (t) => {
    const s = t * total;
    ps.forEach(({ p, a, v, life, d, spin, size }, i) => {
      const k = clamp((s - d) / life, 0, 1);
      if (s < d) return pose(p, { x: 0, y: -4000 }, 0, 1, 0);
      const q = shift(polar(at, a, v * life * ease.out(k)), 0, -(o.gravity ?? 80) * 0.5 * (k * life) ** 2);
      pose(p, q, spin * k * 3 + hash(i, 9) * TAU, size * (1 - 0.4 * k), (1 - smooth(k, 0.5, 1)) * Math.min(1, k * 10));
    });
  }).then(() => drop(...ps.map((q) => q.p)));
};

// ---- geometry ----

/** Quadratic path that LEAVES `a` straight toward the other row (unrotated first segment) and bends onto `b`. */
const launch = (a: Pt, b: Pt): ((u: number) => { p: Pt; rot: number }) => {
  const dy = b.y - a.y;
  const c = Math.abs(dy) > 20 ? { x: a.x, y: a.y + dy * 0.45 } : mix(a, b, 0.5);
  const at = (u: number): Pt => ({ x: (1 - u) ** 2 * a.x + 2 * (1 - u) * u * c.x + u * u * b.x, y: (1 - u) ** 2 * a.y + 2 * (1 - u) * u * c.y + u * u * b.y });
  return (u) => {
    const p = at(u);
    const q = at(Math.min(1, u + 0.01));
    const r = at(Math.max(0, u - 0.01));
    return { p, rot: dist(r, q) > 0.01 ? angleOf(r, q) : angleOf(a, b) };
  };
};

/** Splits hops into the skill's own hits and, per hit, the passive (Prism Shatter) hits that came right after it. */
const shotsOf = (all: Hop[]): { i: number; h: Hop; extra: number[] }[] => {
  const shots: { i: number; h: Hop; extra: number[] }[] = [];
  const loose: number[] = [];
  all.forEach((h, i) => {
    if (h.skillId === PASSIVE) (shots.at(-1)?.extra ?? loose).push(i);
    else shots.push({ i, h, extra: [] });
  });
  if (loose.length && shots[0]) shots[0].extra.unshift(...loose);
  return shots;
};
/** The target carried Prisms before the cast: its first hit already triggered the passive's extra damage. */
const shatters = (shots: { h: Hop; extra: number[] }[]): boolean => !!shots[0]?.extra.length;

// ---- basic: a violet crystal-lightning bolt from her centre straight to the target, a flash ON the card ----

const BOLTS = ["bbolt1", "bbolt2", "bbolt3"];

/** A painted stroke stretched from `a` toward `b`: its visible length grows with `u` (scale reveal; the painted tapered ends stay). */
const stroke = (d: Duo, a: Pt, b: Pt, u: number, alpha: number, thick: number, glow = GLOW): void => {
  const L = Math.max(1, dist(a, b) * u);
  const dir = angleOf(a, b);
  put(d, polar(a, dir, L / 2), dir, L / Math.max(1, d.n.w), alpha, thick, glow);
};

const basicAtk = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const me = centreOf(ctx, ctx.from);
  for (const [i, h] of hopsOf(ctx).entries()) {
    const c = centreOf(ctx, h.to);
    if (h.kind !== "damage") {
      await bloom(layer, "basic", "bflash", c, { w: 0.7, secs: 0.3 });
      ctx.onBeat?.(i);
      continue;
    }
    // cast: a small flare hides the bolt's root on her centre
    void bloom(layer, "basic", "bflash", me, { w: 0.5, secs: 0.3, a: 0.85 });
    const bolts = BOLTS.map((b) => duo(layer, "basic", b));
    const THICK = 2.1;
    // 1. the bolt strikes: it grows from her centre to the target in 0.09 s (scale reveal of the whole painted bolt)
    await over(layer, 0.09, (t) => bolts.forEach((d, k) => stroke(d, me, c, ease.out(t), k === 0 ? 1 : 0, THICK)));
    await wait(layer, 0.05); // hit-stop, 3 frames
    ctx.onBeat?.(i);
    jolt(layer, h.to, 2, angleOf(me, c), 0.18);
    void bloom(layer, "basic", "bflash", c, { w: 1.0, secs: 0.5, peak: 0.3 });
    void bits(layer, "basic", "bspark", c, 6, { speed: 130, life: 0.35, light: true, size: 1.2 });
    void bits(layer, "basic", "bchip", c, 4, { speed: 110, life: 0.35, size: 1.2, gravity: 160 });
    // 2. it crackles (soft crossfade through the three painted zig-zags, never a hard strobe), then thins and fades
    await over(layer, 0.42, (t) => {
      const pos = t * 2.2;
      const fade = 1 - smooth(t, 0.5, 1);
      bolts.forEach((d, k) => stroke(d, me, c, 1, clamp(1 - Math.abs(pos - k), 0, 1) * fade, THICK * (1 - 0.35 * smooth(t, 0.4, 1))));
    });
    gone(...bolts);
    await wait(layer, 0.1);
  }
  await wait(layer, 0.25);
};

// ---- Q Shard Bolt: "Số mảnh Q bắn": three crystal shards SHOT from her centre down the violet band into the target ----

const shardBolt = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const me = centreOf(ctx, ctx.from);
  const all = hopsOf(ctx);
  const shots = shotsOf(all);
  const show = shatters(shots);
  const G = SIZE.q;
  const nv = Math.max(1, framesOf("q", "qshard"));
  const c0 = shots[0] ? centreOf(ctx, shots[0].h.to) : me;
  // 1. cast: a glint on her centre; the band of light is created FIRST (under the shards) and opens toward the target
  void bloom(layer, "q", "qform", me, { scale: G, secs: 0.3, peak: 0.5, a: 0.9 });
  const band = duo(layer, "q", "qband");
  const BAND = 2.2; // constant width at any distance: stroke() stretches only along the axis
  let bandA = 0;
  let bandU = 0;
  let alive = true;
  const bandRun = (async () => {
    while (alive) await over(layer, 0.05, () => stroke(band, me, c0, bandU, bandA * 0.85, BAND, 0.12));
    await over(layer, 0.3, (t) => stroke(band, me, c0, 1, bandA * 0.85 * (1 - t), BAND * (1 - 0.3 * t), 0.12));
    gone(band);
  })();
  // the three shards are in flight TOGETHER, spaced along the band (fx-q.png), each a big readable crystal head with a faint glow and
  // two fading copies of itself behind it; a slow-in flight keeps them on the path long enough to read
  const lateral = [0, -0.16, 0.16];
  const SG = 1.15; // shard length ~0.9 W, thickness ~0.25 W at any distance (scale only, never stretched with the path)
  const runs = shots.map(async ({ i, h, extra }, k) => {
    await wait(layer, 0.05 + 0.09 * k);
    const c = centreOf(ctx, h.to);
    const dir = dist(me, c) > 1 ? angleOf(me, c) : -Math.PI / 2;
    const perp = dir + Math.PI / 2;
    const off = lateral[k % 3] * W;
    const a = shift(me, Math.cos(perp) * off * 0.5, Math.sin(perp) * off * 0.5);
    const b = shift(c, Math.cos(perp) * off * 0.35, Math.sin(perp) * off * 0.35);
    const trail = Array.from({ length: 2 }, () => duo(layer, "q", "qstreak"));
    const ghosts = [0, 1].map(() => gem(layer, "q", "qshard", k % nv));
    const shard = gem(layer, "q", "qshard", k % nv);
    const glow = spr(layer, "q", "qshard", k % nv, true);
    const half = shard.w * SG * 0.5;
    const at = (u: number): Pt => polar(mix(a, b, u), dir + Math.PI, half * u); // the tip reaches the card centre at u = 1
    const FLY = 0.34;
    await over(layer, FLY, (t) => {
      const u = ease.in(t) * 0.55 + 0.45 * t;
      if (k === 0) {
        bandU = Math.max(bandU, Math.min(1, u * 1.6));
        bandA = Math.min(1, t * 5);
      }
      const on = Math.min(1, t * 8);
      pose(shard, at(u), dir, SG * (0.85 + 0.15 * Math.min(1, t * 3)), on);
      pose(glow, at(u), dir, SG, on * GLOW);
      ghosts.forEach((g, j) => pose(g, at(Math.max(0, u - 0.1 * (j + 1))), dir, SG * (1 - 0.12 * (j + 1)), on * 0.4 * 0.55 ** j * clamp((u - 0.1 * (j + 1)) * 6, 0, 1)));
      trail.forEach((d, j) => {
        const uu = Math.max(0, u - 0.12 * (j + 1));
        const sc = G * 0.6 * (1 - 0.15 * j);
        put(d, polar(at(uu), dir + Math.PI, (d.n.w * sc) / 2 - half * 0.3), dir, sc, 0.6 * 0.7 ** j * clamp((u - 0.12 * (j + 1)) * 8, 0, 1), sc * 1.6);
      });
    });
    drop(...ghosts);
    await wait(layer, 0.066); // hit-stop, 4 frames
    ctx.onBeat?.(i);
    if (!show) extra.forEach((x) => ctx.onBeat?.(x));
    jolt(layer, h.to, 4, dir, 0.22);
    const p1 = at(1);
    void over(layer, 0.14, (t) => {
      pose(shard, polar(p1, dir, 6 * t), dir, SG * (1 - 0.35 * t), 1 - t);
      pose(glow, p1, dir, SG, 0);
      trail.forEach((d) => put(d, d.n.node.position as unknown as Pt, dir, d.n.node.scale.x, (1 - t) * 0.3, d.n.node.scale.y));
    }).then(() => {
      drop(shard, glow);
      gone(...trail);
    });
    // the burst comes after the shard (it lights the card, the crystal core is already fading)
    void bloom(layer, "q", "qbig", c, { w: 1.25, secs: 0.45, rot: (k - 1) * 0.4 });
    void bits(layer, "q", "qchip", c, 6, { speed: 160, life: 0.45, size: G, gravity: 160 });
    await bits(layer, "q", "qspark", c, 6, { speed: 130, life: 0.4, light: true, size: G });
  });
  await Promise.all(runs);
  alive = false;
  await bandRun;
  // 2. the passive, only when the target already carried Prisms, AFTER the Q has ended (never nested)
  if (show) {
    await wait(layer, 0.1);
    await prismOnce(ctx, shots.flatMap((s) => s.extra.map((x) => ({ h: all[x], i: x }))));
  }
  await wait(layer, 0.2);
};

// ---- E Crystal Ward: the crystal forms on the protected unit, then the blocked damage flies back as shards down a beam ----

/** The big translucent crystal standing on the warded card (light painted on black, drawn normal + a faint glow). */
const paneOf = (ctx: VfxCtx, at: Pt): { set: (s: number, a: number, dx?: number) => void; done: () => void } => {
  const d = duo(ctx.layer, "e", "pane");
  const c = shift(at, 0, 0.12 * W);
  const S = SIZE.e * 1.2;
  return {
    set: (s, a, dx = 0) => put(d, shift(c, dx, (1 - s) * -0.15 * W), 0, S * (0.9 + 0.1 * s), a, S * (0.8 + 0.2 * s), 0.12),
    done: () => gone(d),
  };
};

/** Cast (Quick): the crystal rises on the protected card, holds a moment and fades. */
const ward = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const spots: Pt[] = [];
  for (const h of hopsOf(ctx)) {
    const c = centreOf(ctx, h.to);
    if (!spots.some((q) => dist(q, c) < 4)) spots.push(c);
  }
  const me = centreOf(ctx, ctx.from);
  if (!spots.length) spots.push(me);
  void bloom(layer, "e", "eflare", me, { scale: 0.6, secs: 0.3, a: 0.8 });
  const panes = spots.map((c) => paneOf(ctx, c));
  await over(layer, 0.85, (t) => {
    const rise = ease.out(Math.min(1, t * 3.5));
    panes.forEach((p) => p.set(rise, Math.min(1, t * 5) * (1 - smooth(t, 0.65, 1)) * 0.95));
  });
  panes.forEach((p) => p.done());
  hopsOf(ctx).forEach((_, i) => ctx.onBeat?.(i));
};

/** Reaction after the answered skill resolved (the text: the blocked part becomes {e2} crystal shards fired at the caster; no copy). */
const reflect = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const all = hopsOf(ctx);
  const shots = shotsOf(all);
  const h0 = all[0];
  const wardSlot = h0?.from ?? ctx.from;
  const foeSlot = h0?.to ?? ctx.to[0] ?? ctx.from;
  const at = centreOf(ctx, wardSlot);
  const back = centreOf(ctx, foeSlot);
  const dir = dist(at, back) > 1 ? angleOf(at, back) : -Math.PI / 2;
  const G = SIZE.e;
  // 1. the crystal forms on the warded card
  const pane = paneOf(ctx, at);
  await over(layer, 0.18, (t) => pane.set(ease.out(t), Math.min(1, t * 5)));
  // 2. the contact flare on its face toward the caster, and the beam opens to the caster (created after the crystal: on top)
  const face = polar(at, dir, 0.35 * W);
  const beam = duo(layer, "e", "ebeam");
  void bloom(layer, "e", "eflash", face, { w: 1.1, secs: 0.5, peak: 0.3 });
  await over(layer, 0.14, (t) => {
    pane.set(1, 1, Math.sin(t * 70) * 2 * (1 - t));
    stroke(beam, face, back, ease.out(t), Math.min(1, t * 4), 2.2, 0.12);
  });
  // 3. one shard per returned hit flies down the beam, each with its own burst on the caster's card
  const n = Math.max(1, shots.length || 3);
  const nv = Math.max(1, framesOf("e", "eshard"));
  const runs = Array.from({ length: n }, async (_, k) => {
    await wait(layer, 0.12 * k);
    const s = shots[k];
    const tgt = s ? centreOf(ctx, s.h.to) : back;
    const d2 = angleOf(face, tgt);
    void bloom(layer, "e", "eflash", face, { w: 0.6, secs: 0.22, a: 0.8 });
    const trail = Array.from({ length: 3 }, () => duo(layer, "e", "etrail"));
    const head = gem(layer, "e", "eshard", k % nv);
    const half = head.w * G * 0.5;
    const pos = (u: number): Pt => polar(mix(face, tgt, u), d2 + Math.PI, half * u);
    await over(layer, 0.2, (t) => {
      const u = ease.in(t) * 0.8 + 0.2 * t;
      pose(head, pos(u), d2, G, Math.min(1, t * 8));
      trail.forEach((d, j) => {
        const uu = Math.max(0, u - 0.08 * (j + 1));
        const sc = G * 0.5 * (1 - 0.15 * j);
        put(d, polar(pos(uu), d2 + Math.PI, (d.n.w * sc) / 2), d2, sc, 0.8 * 0.7 ** j * clamp((u - 0.08 * (j + 1)) * 8, 0, 1));
      });
    });
    await wait(layer, 0.05);
    if (s) {
      ctx.onBeat?.(s.i);
      s.extra.forEach((x) => ctx.onBeat?.(x));
    }
    jolt(layer, s?.h.to ?? foeSlot, 4, d2, 0.2);
    void over(layer, 0.12, (t) => trail.forEach((d) => put(d, d.n.node.position as unknown as Pt, d2, d.n.node.scale.x, 0.5 * (1 - t)))).then(() => gone(...trail));
    drop(head);
    void bits(layer, "e", "echip", tgt, 5, { speed: 140, life: 0.4, size: G, gravity: 160 });
    void bits(layer, "e", "espark", tgt, 5, { speed: 120, life: 0.4, size: G, light: true });
    await bloom(layer, "e", "eflare", tgt, { w: 1.0, secs: 0.45 });
  });
  // the beam holds while the shards fly, the crystal stays up; both fade together after the last hit
  let alive = true;
  const hold = (async () => {
    while (alive) await over(layer, 0.05, () => stroke(beam, face, back, 1, 1, 2.2, 0.12));
  })();
  await Promise.all(runs);
  alive = false;
  await hold;
  // beats the shards did not cover (more hits than shards)
  shots.slice(n).forEach((s) => [s.i, ...s.extra].forEach((x) => ctx.onBeat?.(x)));
  await over(layer, 0.3, (t) => {
    stroke(beam, face, back, 1, 1 - t, 2.2 * (1 - 0.5 * t), 0.12);
    pane.set(1, 1 - smooth(t, 0.2, 1));
  });
  gone(beam);
  pane.done();
  await wait(layer, 0.15);
};

// ---- R Shardfall: whole board; the giant crystal falls into the river, explodes, and EACH enemy gets its own burst ----

const shardfall = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const me = centreOf(ctx, ctx.from);
  const all = hopsOf(ctx);
  const shots = shotsOf(all);
  const G = SIZE.r;
  const rowY = (r: Pt[]): number => r[2]?.y ?? r[0]?.y ?? 0;
  const foeRow = Math.abs(rowY(ctx.rows.foe) - me.y) > Math.abs(rowY(ctx.rows.ally) - me.y) ? ctx.rows.foe : ctx.rows.ally;
  const myRow = foeRow === ctx.rows.foe ? ctx.rows.ally : ctx.rows.foe;
  const foeMid = centreOf(ctx, foeRow[2] ?? ctx.to[0] ?? ctx.from);
  const myMid = myRow[2] ? centreOf(ctx, myRow[2]) : me;
  const down = foeMid.y < myMid.y ? -1 : 1; // the direction from her row to the enemy row (board y grows upward)
  const impact = mix(myMid, foeMid, 0.5); // river midpoint = board centre
  const toFoe = down < 0 ? Math.PI : 0; // the splash pieces are painted bursting up; turned to burst toward the enemy row
  // 0. trigger: a short flare on her card; the comet starts at once (no dead time after the cast highlight)
  void bloom(layer, "r", "rstar", me, { w: 0.8, secs: 0.3, a: 0.85 });
  // 1. the giant crystal pillar falls from the top of the board into the river midpoint, its tip leading, its tail fading behind
  const comet = duo(layer, "r", "rcomet");
  const CG = G * 1.35;
  const rot = down < 0 ? -Math.PI / 2 : Math.PI / 2;
  const half = comet.n.w * CG * 0.5;
  const top = shift(impact, 0, -down * 2.5 * W); // the tip enters at the board's top edge on her side, visible from the first frame
  const FALL = 0.34;
  // 1b. Shardfall: a crystal shard falls onto EVERY enemy card alongside the pillar; all land with the climax, centre card first,
  //     staggered by 0.02 s per lane (<= 0.08 s), so the pillar, the fan of shards and all five card bursts share one frame
  const nv = Math.max(1, framesOf("r", "rshard"));
  const order = shots.map((s, k) => ({ s, k, dx: Math.abs(centreOf(ctx, s.h.to).x - impact.x) })).sort((x, y) => x.dx - y.dx);
  const FLY = 0.24;
  const runs = order.map(async ({ s: { i, h, extra }, k }, rank) => {
    const c = centreOf(ctx, h.to);
    const st = Math.min(0.08, 0.02 * rank);
    await wait(layer, FALL - FLY + st);
    const dir = down < 0 ? -Math.PI / 2 : Math.PI / 2;
    const ghosts = [0, 1].map(() => gem(layer, "r", "rshard", k % nv));
    const shard = gem(layer, "r", "rshard", k % nv);
    const SG = G * 1.25;
    const half2 = shard.w * SG * 0.5;
    const from = shift(c, (c.x - impact.x) * 0.25, -down * 2.0 * W);
    const at = (u: number): Pt => polar(mix(from, c, u), angleOf(from, c) + Math.PI, half2 * u);
    const d2 = angleOf(from, c);
    await over(layer, FLY, (t) => {
      const u = ease.in(t) * 0.7 + 0.3 * t;
      pose(shard, at(u), d2, SG, Math.min(1, t * 8));
      ghosts.forEach((g, j) => pose(g, at(Math.max(0, u - 0.12 * (j + 1))), d2, SG * (1 - 0.1 * (j + 1)), 0.4 * 0.6 ** j * Math.min(1, t * 8)));
    });
    drop(...ghosts);
    await wait(layer, 0.06); // the shared hit-stop with the pillar's impact
    ctx.onBeat?.(i);
    extra.forEach((x) => ctx.onBeat?.(x));
    jolt(layer, h.to, 7, dir, 0.3);
    void over(layer, 0.1, (t) => pose(shard, at(1), d2, SG * (1 - 0.3 * t), 1 - t)).then(() => drop(shard));
    // the card's own big star burst is the focal point; the spray fans out of it
    void bits(layer, "r", "rshard", c, 5, { speed: 230, life: 0.45, size: G * 0.45, gravity: 120 });
    void bits(layer, "r", "rchip", c, 6, { speed: 170, life: 0.45, size: G, gravity: 160 });
    void bits(layer, "r", "rspark", c, 6, { speed: 150, life: 0.45, size: G, light: true });
    await bloom(layer, "r", "rstar", c, { w: 1.7, secs: 0.6, peak: 0.3, rot: hash(k, 7) * 0.6 });
  });
  await over(layer, FALL, (t) => {
    const u = ease.in(t) * 0.6 + 0.4 * t;
    put(comet, shift(mix(top, impact, u), 0, -down * half), rot, CG * (0.9 + 0.1 * u), Math.min(1, t * 6), CG * 1.2, 0.12);
  });
  // 2. impact: hit-stop, then a SMALLER centre explosion (the cards' bursts are the focal points) fanning shards outward
  await wait(layer, 0.06);
  void over(layer, 0.45, (t) => put(comet, shift(impact, 0, -down * half * (1 + 0.05 * t)), rot, CG, 1 - smooth(t, 0, 0.8), CG * 1.2 * (1 - 0.3 * t), 0.12)).then(() => gone(comet));
  void bloom(layer, "r", "rimpact", impact, { scale: G * 0.8, secs: 0.55, rot: toFoe, a: 0.85 });
  void bloom(layer, "r", "rboom", impact, { w: 2.2, secs: 0.6, rot: toFoe, peak: 0.25, a: 0.85 });
  void bits(layer, "r", "rshard", impact, 12, { speed: 460, life: 0.55, size: G * 0.6, gravity: 0 });
  void bits(layer, "r", "rspark", impact, 12, { speed: 340, life: 0.55, light: true, size: G });
  // 3. the swirl ribbons sweep along the enemy row (scale + alpha, their own tapered ends)
  const sw = [0, 1].map((k) => duo(layer, "r", "rswirl", k % Math.max(1, framesOf("r", "rswirl"))));
  void over(layer, 0.8, (t) => {
    sw.forEach((d, k) => {
      const e = ease.out(clamp((t - 0.08 * k) / 0.45, 0, 1));
      const at = shift(foeMid, (k ? 1 : -1) * W * (0.9 - 0.5 * e), -down * (0.25 + 0.15 * k) * W);
      const sc = G * 1.25 * (0.6 + 0.4 * e);
      put(d, at, k ? Math.PI : 0, sc, 0.7 * Math.min(1, e * 3) * (1 - smooth(t, 0.55, 1)), sc * (k ? -1 : 1));
    });
  }).then(() => gone(...sw));
  await Promise.all(runs);
  await wait(layer, 0.25);
};

// ---- P Prism Shatter: once per hit card, one clean beat ----

const prismAt = (ctx: VfxCtx, at: Pt, k = 0): Promise<void> => {
  const { layer } = ctx;
  const c = centreOf(ctx, at);
  const G = SIZE.p;
  const ring = duo(layer, "p", "pswirl");
  const n = Math.max(1, framesOf("p", "gem"));
  const st = Array.from({ length: n }, (_, i) => gem(layer, "p", "gem", i));
  let flashed = false;
  // 0..0.18 the ring gathers and the fragments join, 0.18..0.3 the whole gem + flash, 0.3..0.7 it shatters and fades
  return over(layer, 0.7, (t) => {
    const s = t * 0.7;
    const g = ease.out(clamp(s / 0.18, 0, 1));
    put(ring, c, (hash(k, 3) - 0.5) * 0.3, G * (1.25 - 0.3 * g), g * (1 - smooth(s, 0.35, 0.6)), G * (1.25 - 0.3 * g) * 0.9);
    const pos = s < 0.18 ? (s / 0.18) * 1 : s < 0.3 ? 1 : 1 + clamp((s - 0.3) / 0.12, 0, 1) * (n - 2);
    const fade = 1 - smooth(s, 0.45, 0.7);
    st.forEach((p, i) => pose(p, shift(c, 0, 0.04 * W * g), 0, G * (0.85 + 0.15 * g + (i === n - 1 ? 0.15 * smooth(s, 0.3, 0.7) : 0)), clamp(1 - Math.abs(pos - i), 0, 1) * Math.min(1, s * 12) * (i === n - 1 ? fade : 1)));
    if (!flashed && s >= 0.2) {
      flashed = true;
      void bloom(layer, "p", "pflash", c, { scale: G, secs: 0.4 });
      void bits(layer, "p", "pchip", c, 6, { speed: 140, life: 0.4, size: G, gravity: 150 });
    }
  }).then(() => {
    gone(ring);
    drop(...st);
  });
};

/** Plays the mark once per hit card and fires every proc's beat at that card's peak. */
const prismOnce = async (ctx: VfxCtx, hops: { h: Hop; i: number }[]): Promise<void> => {
  const byCard = new Map<string, { at: Pt; beats: number[] }>();
  for (const { h, i } of hops) {
    const key = `${Math.round(h.to.x)},${Math.round(h.to.y)}`;
    const g = byCard.get(key) ?? { at: h.to, beats: [] };
    g.beats.push(i);
    byCard.set(key, g);
  }
  await Promise.all(
    [...byCard.values()].map(async (g, k) => {
      const run = prismAt(ctx, g.at, k);
      await wait(ctx.layer, 0.22);
      g.beats.forEach((i) => ctx.onBeat?.(i));
      await run;
    }),
  );
  await wait(ctx.layer, 0.2);
};

const prismShatter = async (ctx: VfxCtx): Promise<void> => prismOnce(ctx, hopsOf(ctx).map((h, i) => ({ h, i })));

defineVariant("lirien-vc", "lirien", "Pha lê v5 · tia sét, dải mảnh, tia phản, nổ toàn bàn (lirien-v7kit)", () => {
  preload(SKILLS.map((k) => KIT.sheetPath(k)));
  KIT.loadSheets();
  registerSkillVfx(basicKey("lirien"), basicAtk, "Đánh thường · tia sét pha lê");
  registerSkillVfx(skillKey("lirien", "q"), shardBolt, "Q · Shard Bolt");
  registerSkillVfx(skillKey("lirien", "e"), ward, "E · Crystal Ward");
  registerSkillVfx(skillKey("lirien", "r"), shardfall, "R · Shardfall");
  registerSkillVfx(skillKey("lirien", "p"), prismShatter, "P · Prism Shatter");
  registerSkillVfx("lirien_reflect", reflect, "E · mảnh pha lê trả về kẻ tung");
  // Prism Shatter hits that come with the returned E shards (a casterless group) only change numbers: the passive's own VFX plays
  // only on its real P moment (Q onto a target that already carried Prisms), never as an extra beat after another clip
  registerSkillVfx("lirien_pbeat", async (ctx) => hopsOf(ctx).forEach((_, i) => ctx.onBeat?.(i)), "P · số (không VFX)");
  defineReactions({ "lirien.e": "lirien_reflect", "lirien.passive": "lirien_pbeat" });
});
