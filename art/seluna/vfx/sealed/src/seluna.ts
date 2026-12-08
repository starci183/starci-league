// Variant "seluna" (painted sheets, lead 2026-12-05): Seluna the Starhealer, a ranged SUPPORT. Colours: pale lilac light, warm gold, ivory core.
// Code only moves, scales, rotates, fades and repeats the painted pieces of resources/vfx/seluna/<skill>-1-spritesheet (art/seluna/vfx/spec.tsv).
// Owner 2026-12-05: nothing travels from the caster's card unless the skill text says so. Only the basic (ranged) flies from her card centre.
// Targets are read when the effect PLAYS (ctx hops + centreOf on the real card), never cached; she works in either row (up = toward the other row).
//   basic  ghosts + trail copies, then the star head, fly centre -> centre (accelerating), hit strip (LIGHT tier), 3-frame hit-stop, 2 px jolt, sparks.
//   P      (once) her card lights up (source flare), nothing travels; on the lowest ally a star settles from just above, ring + bloom, motes drift UP from that card.
//   Q      a star falls straight DOWN onto the ally card (tail vertical above it, puffs); bloom strip + splashes at landing; no hit-stop, no shake.
//   E      only the ally card: a hand (palm down) fades in above it, light pours from the palm, a cradle ring loops once, bloom + petals at the beat.
//   R      whole board: halo + big star on the BOARD centre, thread tiles to a small star above every ally, a column pours onto each card.
// Keys: basic, P (also reactions seluna.passive / seluna.standby), Q, E, R. ctx.onBeat(i) on each hit frame (heal numbers).
import { Color, JsonAsset, Rect, resources } from "cc";
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import { defineReactions } from "../reactions";
import { frameOf } from "../../ui/kit";
import type { Pt, VfxCtx } from "../types";
import { defineVariant } from "./index";
import { angleOf, clamp, dist, drop, ease, hash, makeKit, mix, over, polar, pose, shift, smooth, TAU, wait, type Layer, type Piece } from "./sheetkit";
import "../scenarios/seluna";

const KIT = makeKit("vfx/seluna", ["basic", "p", "q", "e", "r"]);
const { ITEMS, K, W, spr, bits, strip, centreOf, jolt } = KIT;

/** The kit only walks pages 1, 2, ... of a skill until one is missing; E's page 3 (e-cradle, e-pour) is merged here by hand (all additive). */
const loadExtraPage = (path: string, skill: string): void => {
  if (!resources.getInfoWithPath(path, JsonAsset)) return;
  resources.load(path, JsonAsset, (err, js) => {
    if (err || !js) return;
    void frameOf(path).then((base) => {
      if (!base) return;
      const items = (js.json as { items: Record<string, { scale?: number; frames: { i?: number; x: number; y: number; w: number; h: number }[] }> }).items;
      for (const [name, it] of Object.entries(items)) {
        const frames = [...it.frames].sort((a, b) => (a.i ?? 0) - (b.i ?? 0)).map((fr) => {
          const sf = base.clone();
          sf.packable = false;
          sf.rect = new Rect(fr.x, fr.y, fr.w, fr.h);
          return { sf, w: fr.w, h: fr.h, k: it.scale ?? 1 };
        });
        ITEMS.set(`${skill}/${name}`, frames);
      }
    });
  });
};

/** One global factor G per skill (the pieces are painted at true size; these only tune the board look to the mockups). */
const G = { basic: 1, p: 0.65 * 1.25, q: 1.3, e: 1, r: 1.15 };
/** P's global size factor (ring, bloom, motes, flare); the star carries it through G.p. */
const PK = 1.25;

// ---- small helpers ----

/** 0 -> 1 -> 0 hump over [a, b]. */
const hump = (s: number, a: number, b: number): number => Math.sin(Math.PI * clamp((s - a) / (b - a), 0, 1));
/** True size (px at scale 1) of one painted frame. */
const sizeOf = (skill: string, name: string, i = 0): { w: number; h: number } => {
  const f = ITEMS.get(`${skill}/${name}`)?.[i];
  return f ? { w: f.w * K * f.k, h: f.h * K * f.k } : { w: 40, h: 40 };
};

/** +1 when the other row is above her (bottom row caster), -1 when below: "up" of every effect. */
const upOf = (ctx: VfxCtx): number => {
  const foe = ctx.rows.foe[2] ?? ctx.rows.foe[0];
  return foe && foe.y < ctx.from.y ? -1 : 1;
};

/** The real board rectangle (min/max of all ten card centres plus 0.75 W): the board is not centred at x = 0. */
const boardRect = (ctx: VfxCtx): { x0: number; x1: number; y0: number; y1: number } => {
  const pts = [...ctx.rows.ally, ...ctx.rows.foe].map((p) => centreOf(ctx, p));
  return {
    x0: Math.min(...pts.map((p) => p.x)) - 0.75 * W,
    x1: Math.max(...pts.map((p) => p.x)) + 0.75 * W,
    y0: Math.min(...pts.map((p) => p.y)) - 0.75 * W,
    y1: Math.max(...pts.map((p) => p.y)) + 0.75 * W,
  };
};

/** Heal / shield targets of this play, with their hop index for onBeat; the gallery's key play has no hops: `fallback` lane of the ally row. */
const healAims = (ctx: VfxCtx, fallback: number): { to: Pt; i: number }[] => {
  const list = (ctx.hops ?? []).map((h, i) => ({ to: h.to, i, kind: h.kind })).filter((x) => x.kind !== "damage");
  if (list.length) return list.map(({ to, i }) => ({ to, i }));
  return [{ to: ctx.rows.ally[fallback] ?? ctx.from, i: -1 }];
};
const beat = (ctx: VfxCtx, i: number): void => {
  if (i >= 0) ctx.onBeat?.(i);
};

/** Debug log read by the recorder: distance of the first emitted piece from the caster card centre (must be <= 6 px). */
const logRoot = (slot: string, ctx: VfxCtx, p: Piece): void => {
  const c = centreOf(ctx, ctx.from);
  const d = Math.hypot(p.node.position.x - c.x, p.node.position.y - c.y);
  const g = globalThis as unknown as { __selunaRoot?: string[] };
  (g.__selunaRoot ??= []).push(`${slot} root ${d.toFixed(2)} px from the card centre (${c.x.toFixed(0)}, ${c.y.toFixed(0)})`);
};

interface Bearing { p: Pt; ang: number }
type PathFn = (u: number) => Bearing;

/** Cubic Bezier with its tangent angle. */
const cubic = (a: Pt, c1: Pt, c2: Pt, b: Pt): PathFn => (u) => {
  const v = 1 - u;
  const p = { x: v ** 3 * a.x + 3 * v * v * u * c1.x + 3 * v * u * u * c2.x + u ** 3 * b.x, y: v ** 3 * a.y + 3 * v * v * u * c1.y + 3 * v * u * u * c2.y + u ** 3 * b.y };
  const d = {
    x: 3 * v * v * (c1.x - a.x) + 6 * v * u * (c2.x - c1.x) + 3 * u * u * (b.x - c2.x),
    y: 3 * v * v * (c1.y - a.y) + 6 * v * u * (c2.y - c1.y) + 3 * u * u * (b.y - c2.y),
  };
  return { p, ang: Math.atan2(d.y, d.x) };
};

/** Leaves the caster centre straight toward the other row, then bends onto the target (quadratic). */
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

/** A path walked by arc length (so tiles and petals are spaced evenly). */
interface Arc { len: number; at: (s: number) => Bearing }
const arcOf = (f: (u: number) => Pt, n = 72): Arc => {
  const pts = Array.from({ length: n + 1 }, (_, i) => f(i / n));
  const cum = [0];
  for (let i = 1; i <= n; i++) cum.push(cum[i - 1] + dist(pts[i - 1], pts[i]));
  const len = cum[n];
  return {
    len,
    at: (s) => {
      const ss = clamp(s, 0, len);
      let i = 0;
      while (i < n - 1 && cum[i + 1] < ss) i++;
      const seg = cum[i + 1] - cum[i] || 1;
      return { p: mix(pts[i], pts[i + 1], (ss - cum[i]) / seg), ang: angleOf(pts[i], pts[i + 1]) };
    },
  };
};

/** `n` copies of a seamless tile laid end to end along `arc` (never stretched); returns a setter revealing them outward from the start. */
const tiled = (layer: Layer, skill: string, name: string, arc: Arc, scale: number, overlap = 0.94, thick = 1) => {
  const tile = sizeOf(skill, name).w * scale;
  const step = tile * overlap;
  const n = Math.max(1, Math.ceil(arc.len / step));
  const ps = Array.from({ length: n }, () => spr(layer, skill, name));
  return {
    n,
    /** `prog` 0..1 how far the front has travelled; `a` overall alpha. */
    set: (prog: number, a: number): void => {
      const front = prog * (arc.len + step);
      ps.forEach((p, i) => {
        const s0 = i * step;
        const s1 = Math.min(arc.len, s0 + tile);
        const q0 = arc.at(s0 + (s1 - s0) * 0.0);
        const q1 = arc.at(s1);
        const mid = arc.at((s0 + s1) / 2);
        const ang = dist(q0.p, q1.p) > 1 ? angleOf(q0.p, q1.p) : mid.ang;
        pose(p, mid.p, ang, scale, a * clamp((front - s0) / (step * 0.8), 0, 1), scale * thick);
      });
    },
    done: (): void => drop(...ps),
  };
};

/** Like the kit's strip (stages crossfade while growing) but with a cap on the overall alpha, so card faces stay readable. */
const softStrip = (layer: Layer, skill: string, name: string, at: Pt, o: { scale: number; secs: number; alpha: number; hot: number }): Promise<void> => {
  const n = KIT.framesOf(skill, name);
  const st = Array.from({ length: n }, (_, i) => ({ p: spr(layer, skill, name, i), h: spr(layer, skill, name, i, true) }));
  return over(layer, o.secs, (t) => {
    const pos = Math.min(1, t / 0.7) * (n - 1);
    const sc = o.scale * (0.8 + 0.3 * ease.out(Math.min(1, t * 2.2)) + 0.05 * Math.sin(Math.PI * Math.min(1, t * 2)));
    st.forEach(({ p, h }, i) => {
      let a = clamp(1 - Math.abs(pos - i), 0, 1);
      if (i === n - 1) a = Math.max(a, clamp(pos - (n - 2), 0, 1)) * (1 - smooth(t, 0.7, 1));
      pose(p, at, 0, sc, a * o.alpha);
      pose(h, at, 0, sc * 1.02, a * o.hot * (1 - 0.6 * t));
    });
  }).then(() => st.forEach(({ p, h }) => drop(p, h)));
};

/** Painted flare on the caster centre: hides the root of the emission. */
const flare = (layer: Layer, skill: string, at: Pt, s: number, secs: number, peak = 0.8): Promise<void> => {
  const f = spr(layer, skill, "flare");
  return over(layer, secs, (t) => pose(f, at, 0, s * (0.6 + 0.6 * ease.out(t)), peak * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.05)))).then(() => drop(f));
};

/** Accelerating flight curve: starts slow, ends fast. */
const accel = (t: number): number => 0.25 * t + 0.75 * t * t;

// ---- basic: a small star flies centre -> centre (ranged, so the basic really flies); LIGHT tier hit ----

const basic = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const hops = ctx.hops ?? (ctx.to.length ? ctx.to : [ctx.from]).map((to) => ({ from: ctx.from, to, kind: "damage" as const }));
  for (const [i, h] of hops.entries()) {
    if (h.kind !== "damage") {
      beat(ctx, i);
      continue;
    }
    const start = centreOf(ctx, ctx.from);
    const c = centreOf(ctx, h.to);
    const path = bentPath(start, c);
    const dir = dist(start, c) > 1 ? angleOf(start, c) : Math.PI / 2;
    const S = G.basic;
    const trailW = sizeOf("basic", "trail").w * S;
    // creation order = draw order: launch flare, ghosts and trail copies FIRST, the star and its hot core LAST (head on top)
    void flare(layer, "basic", start, 1.0, 0.26);
    const ghosts = [0, 1, 2].map(() => spr(layer, "basic", "star"));
    const trails = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(() => spr(layer, "basic", "trail"));
    const star = spr(layer, "basic", "star");
    const hot = spr(layer, "basic", "flare");
    const draw = (u: number, a: number, sc: number, spin: number): void => {
      const q = path(u);
      // the painted trail is bright at its RIGHT end: that end sits under the star, aligned to the heading
      trails.forEach((tr, k) => {
        const uu = Math.max(0, u - (0.07 + 0.05 * u) * (k + 1));
        const g = path(uu);
        pose(tr, polar(g.p, g.ang, -0.42 * trailW), g.ang, S * sc, a * 0.8 * 0.86 ** k * smooth(uu, 0, 0.06));
      });
      ghosts.forEach((g, k) => {
        const uu = Math.max(0, u - (0.05 + 0.12 * u) * (k + 1));
        pose(g, path(uu).p, spin - 0.3 * (k + 1), S * sc * (1 - 0.14 * (k + 1)), a * 0.5 * 0.62 ** k * smooth(uu, 0, 0.05));
      });
      pose(star, q.p, spin, S * sc, a);
      pose(hot, q.p, 0, S * sc * 1.15, a * 0.6);
    };
    const SECS = 0.28;
    draw(0, 1, 0.6, 0);
    logRoot("basic", ctx, star);
    await over(layer, SECS, (t) => draw(accel(t), Math.min(1, t * 8), 0.6 + 0.4 * Math.min(1, t * 4), t * SECS * 4));
    await wait(layer, 0.05); // hit-stop 3 frames (LIGHT tier)
    beat(ctx, i);
    jolt(layer, h.to, 2, dir, 0.15);
    // hit strip and sparks are created last, so they sit on top of the star
    void strip(layer, "basic", "hit", c, { scale: 1.25 * G.basic, secs: 0.35, hot: 0.9 });
    // white-gold core at the centre of the burst (the mockup's); the lilac stays on the outer sparkles
    const core = spr(layer, "basic", "flare");
    const coreHot = spr(layer, "basic", "flare");
    void over(layer, 0.3, (t) => {
      const k = 1 + 0.5 * ease.out(t);
      const al = Math.sin(Math.PI * Math.min(1, t * 1.1 + 0.05)) ** 0.7;
      pose(core, c, 0, 1.1 * k, al);
      pose(coreHot, c, 0, 0.6 * k, al);
    }).then(() => drop(core, coreHot));
    void bits(layer, "basic", c, 4, { item: "spark", cone: TAU, speed: 120, life: 0.4, gravity: 60, radius: 6, size: 1 });
    await over(layer, 0.24, (t) => draw(1, 1 - smooth(t, 0.3, 1), 1 + 0.35 * ease.out(t), SECS * 4));
    drop(star, hot, ...ghosts, ...trails);
  }
  await wait(layer, 0.1);
};

// ---- P: her own card lights up (the source), then a star settles on the lowest ally; nothing travels (ONCE, even if several procs) ----

const rise = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const up = upOf(ctx);
  const from = centreOf(ctx, ctx.from);
  const aims = healAims(ctx, 1);
  const to = centreOf(ctx, aims[0].to);
  const SECS = 1.8;
  const T_STAR = 0.4; // the star starts to settle after her own card has lit up
  const T_LAND = 0.72;

  // creation order = draw order: source flare, ring, bloom, drifting motes, then the star stack on top
  const fl = spr(layer, "p", "flare");
  const ring = spr(layer, "p", "ring");
  const bloom = spr(layer, "p", "bloom");
  const drift = Array.from({ length: 4 }, (_, k) => ({ p: spr(layer, "p", "mote", (k + 2) % 6), x: (k - 1.5) * 0.3 * W, d: T_LAND + 0.1 + 0.1 * k }));
  const ring2 = spr(layer, "p", "ring"); // brighter ring: a second additive copy
  const ray = spr(layer, "e", "e-pour", 0, true); // short light ray from the hovering star down into the card
  const starHot = spr(layer, "p", "flare");
  // a soft dark-violet copy of the star just under it works as a rim (no outline)
  const rim = spr(layer, "p", "star");
  rim.sprite.color = new Color(0x3a, 0x2c, 0x80, 255);
  const star = spr(layer, "p", "star");
  const core = spr(layer, "p", "flare"); // additive white core on top of the star
  let beated = false;
  pose(fl, from, 0, 1, 0);
  logRoot("P", ctx, fl);

  await over(layer, SECS, (t) => {
    const s = t * SECS;
    // her own card: a small flare (the source lights up), nothing leaves it
    pose(fl, from, 0, PK * 0.8 * (0.6 + 0.6 * ease.out(clamp(s / 0.4, 0, 1))), 0.8 * hump(s, 0, 0.45));
    // the ring fades in on the ally card, turns and widens a little once (mirror symmetric), then fades
    const rk = clamp((s - T_LAND) / 1.0, 0, 1);
    pose(ring, to, 0.14 * ease.inOut(rk), PK * (0.88 + 0.18 * ease.out(rk)), 0.95 * Math.sin(Math.PI * rk) ** 0.7);
    // the star settles from just above onto the card centre, bloom under it
    const fk = ease.out(clamp((s - T_STAR) / (T_LAND - T_STAR), 0, 1));
    const sk = clamp((s - T_LAND) / 0.3, 0, 1);
    const fade = 1 - smooth(s, 1.2, 1.75);
    const ss = G.p * (0.5 + 0.5 * fk + 0.1 * ease.out(sk) + 0.06 * Math.sin(Math.PI * clamp((s - T_LAND) / 0.6, 0, 1)));
    const at = shift(to, 0, up * (0.62 * W + 0.6 * W * (1 - fk))); // hovers just above the card top
    const sa = smooth(s, T_STAR, T_STAR + 0.12) * fade;
    pose(ring2, to, 0.14 * ease.inOut(rk), PK * (0.88 + 0.18 * ease.out(rk)), 0.6 * Math.sin(Math.PI * rk) ** 0.7);
    const rayL = 0.6 * W;
    const rayK = rayL / sizeOf("e", "e-pour").h;
    pose(ray, shift(at, 0, -up * 0.5 * rayL), 0, rayK * 0.9, 0.8 * smooth(s, T_LAND - 0.1, T_LAND + 0.1) * fade, up * rayK);
    pose(bloom, to, 0, PK * (0.8 + 0.3 * ease.out(clamp((s - T_LAND) / 0.7, 0, 1))), 0.45 * hump(s, T_LAND, T_LAND + 1.0));
    const pose0 = 0.12 * ease.out(clamp((s - T_LAND) / 1.0, 0, 1));
    pose(starHot, at, 0, ss * 1.1, 0.6 * sa);
    pose(rim, at, pose0, ss * 1.1, 0.5 * sa);
    pose(star, at, pose0, ss, sa);
    pose(core, at, 0, PK * 0.6, 0.9 * sa);
    // a few motes drift UP from the ally card only
    drift.forEach((d, k) => {
      const kk = clamp((s - d.d) / 0.8, 0, 1);
      pose(d.p, { x: to.x + d.x + Math.sin(kk * 5 + k) * 6, y: to.y + up * (0.2 + 0.8 * ease.out(kk)) * W }, kk * 2, PK * (1.0 - 0.3 * kk), hump(kk, 0, 1) * 0.85);
    });
    if (!beated && s >= T_LAND) {
      beated = true;
      // one clean beat: every proc's heal number shows on the single bloom
      if (aims[0].i >= 0) aims.forEach((a) => beat(ctx, a.i));
      (ctx.hops ?? []).forEach((h, i) => h.kind !== "damage" && !aims.some((a) => a.i === i) && beat(ctx, i));
    }
  });
  drop(fl, ring, ring2, ray, bloom, rim, star, core, starHot, ...drift.map((d) => d.p));
  await wait(layer, 0.05);
};

// ---- Q: a star falls straight down onto the ally card (nothing travels from Seluna) ----

const fallingStar = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const up = upOf(ctx);
  const rect = boardRect(ctx);
  for (const aim of healAims(ctx, 3)) {
    const b = centreOf(ctx, aim.to);
    const a: Pt = { x: b.x, y: clamp(b.y + up * 1.6 * W, rect.y0, rect.y1) };
    const ang = up > 0 ? -Math.PI / 2 : Math.PI / 2; // straight down, toward the card
    const path: PathFn = (u) => ({ p: mix(a, b, u), ang });
    const S = G.q * 1.07;
    const tailScale = 0.8 * G.q;
    const TAILX = 1.4 * 1.1;
    const THICK = 1.6; // 1.6x thicker across it
    const tailW = sizeOf("q", "tail").w * tailScale * TAILX;
    // creation order = draw order: tail, second tail and puffs FIRST, the star and its hot core LAST (head on top)
    const tail = spr(layer, "q", "tail");
    const tail2 = spr(layer, "q", "tail");
    const PUFFS = 12;
    const FLY = 0.5;
    const puffs = Array.from({ length: PUFFS }, (_, k) => ({ p: spr(layer, "q", "puff", k % 3), u: ((tt) => 0.3 * tt + 0.7 * tt * tt)(Math.min(1, (0.04 * k) / FLY)), t0: -1, h: hash(k, 5) }));
    let star = spr(layer, "q", "star");
    let hot = spr(layer, "q", "star", 0, true);
    let now = 0;
    const draw = (u: number, a2: number, sc: number, a3 = a2): void => {
      const q = path(u);
      // the tail's bright round end sits on the star, the piece lies along the fall (vertical, above the star)
      pose(tail, polar(q.p, q.ang, -0.4 * tailW), q.ang, tailScale * TAILX * Math.min(1, sc), a3 * 0.95 * smooth(u, 0, 0.06), tailScale * THICK * Math.min(1, sc));
      // a second, fainter and wider copy offset to the side makes the ribbon fuller
      const t2 = polar(polar(q.p, q.ang, -0.4 * tailW), q.ang + Math.PI / 2, 0.08 * W);
      pose(tail2, t2, q.ang, tailScale * TAILX * 1.2 * Math.min(1, sc), a3 * 0.65 * smooth(u, 0, 0.06), tailScale * THICK * 1.2 * Math.min(1, sc));
      puffs.forEach((pf) => {
        if (pf.t0 < 0 && u >= pf.u) pf.t0 = now;
        if (pf.t0 < 0) return pose(pf.p, { x: 0, y: -4000 }, 0, 1, 0);
        const age = clamp((now - pf.t0) / 0.45, 0, 1);
        const g = path(pf.u);
        pose(pf.p, shift(g.p, (pf.h - 0.5) * 14 * G.q * age, up * 8 * G.q * age), g.ang + pf.h, G.q * 1.4 * (1 - 0.3 * age), 0.6 * (1 - age) ** 1.1 * a3);
      });
      pose(star, q.p, q.ang * 0.15 + now * 3, S * sc, a2);
      pose(hot, q.p, q.ang * 0.15 + now * 3, S * sc * 1.05, a2 * 0.35);
    };
    const SECS = FLY;
    draw(0, 1, 0.55);
    await over(layer, SECS, (t) => {
      now = t * SECS;
      const u = 0.3 * t + 0.7 * t * t;
      draw(u, Math.min(1, t * 8), 0.55 + 0.45 * Math.min(1, u * 3));
    });
    // landing: the heal number, bloom and splashes at once (a heal has no hit-stop and no shake)
    beat(ctx, aim.i);
    void softStrip(layer, "q", "bloom", b, { scale: 1.75 * G.q, secs: 0.8, alpha: 0.95, hot: 0.6 });
    // the tall violet swirl around the card (two frames crossfade) and the plume rising above it: pieces only, created under the star
    const swirl = [0, 1, 0, 1].map((k) => spr(layer, "q", "q-swirl", k));
    const plume = spr(layer, "q", "q-plume");
    const swC = shift(b, 0, up * 0.28 * W);
    void over(layer, 1.05, (t) => {
      const env = smooth(t, 0, 0.18) * (1 - smooth(t, 0.6, 1));
      const mixf = 0.5 - 0.5 * Math.cos(Math.PI * 2 * t);
      const sc = 1.0 + 0.08 * ease.out(t);
      pose(swirl[0], swC, 0, sc * 1.5, 1.0 * env * (1 - mixf), up * sc * 1.45);
      pose(swirl[1], swC, 0, sc * 1.5, 1.0 * env * mixf, up * sc * 1.45);
      pose(swirl[2], swC, 0.06, sc * 1.75, 0.6 * env * mixf, up * sc * 1.7);
      pose(swirl[3], swC, -0.06, sc * 1.75, 0.6 * env * (1 - mixf), up * sc * 1.7);
      pose(plume, shift(b, 0, up * (0.7 + 0.5 * t) * W), 0, 0.9, 0.8 * env, up * 0.9);
    }).then(() => drop(...swirl, plume));
    // the bloom was just created on top: redraw the star above it so the star is the focus at landing
    drop(star, hot);
    star = spr(layer, "q", "star");
    hot = spr(layer, "q", "star", 0, true);
    const sl = spr(layer, "q", "splashL");
    const sr = spr(layer, "q", "splashR");
    void bits(layer, "q", shift(b, 0, -0.1 * W), 10, { item: "spark", dir: up * Math.PI / 2, cone: 1.5, speed: 150, life: 0.55, gravity: 20, radius: 0.2 * W, size: 1 });
    await over(layer, 0.7, (t) => {
      now = SECS + t * 0.7;
      // the star stays the focus: overshoot 1.0 -> 1.2 on landing, holds ~0.15 s, then shrinks and fades into the bloom
      const hold = t * 0.7 < 0.15;
      draw(1, 1 - smooth(t, 0.3, 0.95), hold ? 1 + 0.2 * ease.out(Math.min(1, t * 0.7 / 0.08)) : 1.2 - 0.55 * smooth(t, 0.21, 0.95), 1 - smooth(t, 0.5, 1));
      const k = ease.out(Math.min(1, t * 2.5));
      const al = 1.0 * Math.sin(Math.PI * Math.min(1, t * 1.15)) ** 0.7;
      pose(sl, shift(b, -0.3 * G.q * W * (0.6 + 0.4 * k), -0.28 * G.q * W), 0, G.q * (1.0 + 0.4 * k), al);
      pose(sr, shift(b, 0.3 * G.q * W * (0.6 + 0.4 * k), -0.28 * G.q * W), 0, G.q * (1.0 + 0.4 * k), al);
    });
    drop(star, hot, tail, tail2, sl, sr, ...puffs.map((pf) => pf.p));
  }
  await wait(layer, 0.1);
};

// ---- E Quick rescue: a hand above the ally card pours light into it, a cradle ring loops around it; only the ally card shows anything ----

const quickRescue = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const up = upOf(ctx);
  const rect = boardRect(ctx);
  for (const aim of healAims(ctx, 0)) {
    const c = centreOf(ctx, aim.to);
    // the hand comes in from the side of the board centre (a corner card mirrors it)
    const side = c.x + 1.0 * W > rect.x1 ? -1 : 1;
    const HK = 1.0; // e-hand2 is painted 1.1 W wide: cuff upper right, fingers down-left, as in fx-e.png
    const handAt: Pt = { x: c.x + side * 0.39 * W, y: c.y + up * 0.91 * W }; // fingertips land on the card's upper half
    const pourK = (0.85 * W) / sizeOf("e", "e-pour").h; // the pour is as long as 0.85 W
    const pourH = sizeOf("e", "e-pour").h * pourK;
    const pourTop: Pt = { x: c.x + side * 0.1 * W, y: c.y + up * 0.8 * W };
    // creation order = draw order: hand, its glow, the pour, the cradle (two frames), petals; the bloom is created last at the beat
    const hand = spr(layer, "e", "e-hand2");
    const handGlow = spr(layer, "e", "e-hand2", 0, true);
    const pour = spr(layer, "e", "e-pour", 0, true);
    const cradle = [0, 1].map((k) => spr(layer, "e", "e-cradle", k, true));
    const cradleHot = [0, 1].map((k) => spr(layer, "e", "e-cradle", k, true)); // a second additive copy: the ring is ~40% brighter
    const SECS = 1.5;
    const T_POUR = 0.2;
    const HIT = 0.58; // the pour reaches the card centre
    let touched = false;
    await over(layer, SECS, (t) => {
      const s = t * SECS;
      // the hand fades in just above the card (palm down, cuff only), settles a little, holds, fades with the rest
      const hk = clamp(s / 0.18, 0, 1);
      const ha = smooth(s, 0, 0.18) * (1 - smooth(s, 1.05, 1.45));
      const hsc = HK * (0.92 + 0.08 * ease.out(hk));
      const hp = shift(handAt, 0, up * 0.1 * W * (1 - ease.out(hk)));
      pose(hand, hp, 0, side * hsc, ha, up * hsc);
      pose(handGlow, hp, 0, side * hsc * 1.02, 0.18 * ha, up * hsc * 1.02 * (up > 0 ? 1 : 1));
      // the light pours from the palm down into the card centre (grows from the top, fades after the beat)
      const g = ease.out(clamp((s - T_POUR) / (HIT - T_POUR), 0, 1));
      const pa = smooth(s, T_POUR, T_POUR + 0.08) * (1 - smooth(s, HIT + 0.05, HIT + 0.5));
      pose(pour, shift(pourTop, 0, -up * 0.5 * pourH * g), 0, pourK * 1.5 * (0.8 + 0.2 * g), pa, up * pourK * g);
      // the cradle loops once around the card: both frames crossfade, a slight turn, in and out
      const ck = clamp((s - 0.4) / 0.95, 0, 1);
      const ce = Math.sin(Math.PI * ck) ** 0.8;
      const mix2 = Math.sin(Math.PI * ck) ** 2;
      pose(cradle[0], c, 0.5 * (ck - 0.5), 1.45 * (0.92 + 0.12 * ck), ce * (1 - mix2));
      pose(cradle[1], c, 0.5 * (ck - 0.5), 1.45 * (0.92 + 0.12 * ck), ce * mix2);
      pose(cradleHot[0], c, 0.5 * (ck - 0.5), 1.45 * (0.92 + 0.12 * ck), 0.4 * ce * (1 - mix2));
      pose(cradleHot[1], c, 0.5 * (ck - 0.5), 1.45 * (0.92 + 0.12 * ck), 0.4 * ce * mix2);
      if (!touched && s >= HIT) {
        touched = true;
        // the heal beat: the number, a bloom on the card and a few petals / sparks (a heal has no shake)
        beat(ctx, aim.i);
        void softStrip(layer, "e", "bloom", c, { scale: 2.0 * G.e, secs: 0.8, alpha: 0.7, hot: 0.45 });
        void bits(layer, "e", c, 4, { item: "petal", dir: up * Math.PI / 2, cone: 2.4, speed: 110, life: 0.6, gravity: 0, radius: 0.2 * W, size: 1 });
        void bits(layer, "e", c, 5, { item: "spark", cone: TAU, speed: 120, life: 0.5, gravity: 10, radius: 8, size: 1 });
      }
    });
    drop(hand, handGlow, pour, ...cradle, ...cradleHot);
  }
  await wait(layer, 0.1);
};


// ---- R: whole board, centred on the board centre (river midpoint) ----

const fullBloom = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const up = upOf(ctx);
  const rect = boardRect(ctx);
  /** The node under the cards (match.ts "fx-under"): the halo sits behind them. */
  const under: Layer = layer.parent?.getChildByName("board")?.getChildByName("fx-under") ?? layer.parent?.getChildByName("fx-under") ?? layer;
  const from = centreOf(ctx, ctx.from);
  const allyC = ctx.rows.ally.map((p) => centreOf(ctx, p));
  const foeC = ctx.rows.foe.map((p) => centreOf(ctx, p));
  const mean = (ps: Pt[]): number => ps.reduce((n, p) => n + p.y, 0) / Math.max(1, ps.length);
  const bc: Pt = { x: (rect.x0 + rect.x1) / 2, y: (mean(allyC) + mean(foeC)) / 2 };
  // every real ally that is healed (any lane), else the whole ally row
  const aims = (() => {
    const list = (ctx.hops ?? []).map((h, i) => ({ to: h.to, i, kind: h.kind })).filter((x) => x.kind !== "damage");
    return list.length ? list.map(({ to, i }) => ({ to, i })) : ctx.rows.ally.map((to) => ({ to, i: -1 }));
  })();

  /** Catmull-Rom curve through `pts` (u 0..1). */
  const through = (pts: Pt[]) => (u: number): Pt => {
    const n = pts.length - 1;
    const f = Math.min(n - 1e-6, u * n);
    const i = Math.floor(f);
    const k = f - i;
    const [p0, p1, p2, p3] = [pts[Math.max(0, i - 1)], pts[i], pts[i + 1], pts[Math.min(n, i + 2)]];
    const q = (a: number, b: number, c: number, d: number): number => 0.5 * (2 * b + (-a + c) * k + (2 * a - 5 * b + 4 * c - d) * k * k + (-a + 3 * b - 3 * c + d) * k ** 3);
    return { x: q(p0.x, p1.x, p2.x, p3.x), y: q(p0.y, p1.y, p2.y, p3.y) };
  };

  const SECS = 2.2;
  const flareR = spr(layer, "r", "bloom", 0);
  // flowing river ribbons: 2 tiled copies per side (each copy crossfades both ribbon frames), from the centre star outward
  const ribbons = [1, -1].map((sd, n) => ({ sd, n, fr: [spr(layer, "r", "r-curtain"), spr(layer, "r", "r-curtain")] }));
  const halo = spr(under, "r", "halo");
  const raw = aims.map((x, m) => {
    const c = centreOf(ctx, x.to);
    return { m, i: x.i, to: x.to, c, sp: shift(c, 0, up * 0.95 * W) };
  });
  // the thread lies on a soft wave just above the ally names: from the centre star through the small stars on each side (the middle one on its own short chain)
  const chains = [-1, 0, 1].flatMap((side) => {
    const mem = raw.filter((r) => (Math.abs(r.sp.x - bc.x) < 0.3 * W ? 0 : Math.sign(r.sp.x - bc.x)) === side).sort((p, q) => Math.abs(p.sp.x - bc.x) - Math.abs(q.sp.x - bc.x));
    if (!mem.length) return [];
    const pts = [bc, ...mem.map((r) => r.sp)];
    let acc = 0;
    const cum = pts.map((p, i) => (acc += i ? dist(pts[i - 1], p) : 0));
    const arc = arcOf(through(pts));
    return [{ mem, arc, tile: tiled(layer, "r", "thread", arc, 1.3), fracs: cum.slice(1).map((c) => c / acc), front: 0 }];
  });
  const targets = raw.map((r) => {
    const ch = chains.find((c) => c.mem.includes(r))!;
    const frac = ch.fracs[ch.mem.indexOf(r)];
    const need = (frac * ch.arc.len) / (ch.arc.len + 0.94 * sizeOf("r", "thread").w * 1.3);
    return { ...r, ch, need, col: spr(layer, "r", "column"), colHot: spr(layer, "r", "column", 0, true), vcol: [0, 1, 0, 1].map((k) => spr(layer, "r", "r-vcol", k)), small: spr(layer, "r", "small"), smallHot: spr(layer, "r", "small", 0, true), hit: false };
  });
  const star = spr(layer, "r", "star");
  const starHot = spr(layer, "r", "star", 0, true);
  const colH = sizeOf("r", "column").h;
  let logged = false;

  await over(layer, SECS, (t) => {
    const s = t * SECS;
    const F = 1 - smooth(s, 1.65, 2.2);
    // trigger: a short flare on her card
    pose(flareR, from, 0, 1.1 * (0.6 + 0.5 * ease.out(clamp(s / 0.35, 0, 1))), 0.8 * hump(s, 0, 0.4));
    if (!logged) {
      logged = true;
      logRoot("R(trigger)", ctx, flareR);
    }
    // two ribbons drift along the river under the star
    const rk = smooth(s, 0.35, 0.8) * F;
    ribbons.forEach(({ sd, n, fr }) => {
      // the big ribbon curtain across the river: two copies (one mirrored) sway against each other
      const at = { x: bc.x + 0.2 * W * Math.sin(s * 1.1 + n * 2), y: bc.y + (n ? -0.12 : 0.1) * W + 0.05 * W * Math.sin(s * 1.7 + n) };
      pose(fr[0], at, 0, sd * 1.2, 0.9 * rk, 1.7);
      pose(fr[1], shift(at, 0, (n ? 0.15 : -0.15) * W), 0, sd * 1.35, 0.5 * rk, 1.3);
    });
    // the halo and the big star rise in at the board centre
    const k = ease.out(clamp((s - 0.2) / 0.5, 0, 1));
    pose(halo, bc, s * 0.25, (0.6 + 0.4 * k) * 1.25, 0.95 * k * F);
    const sc = (0.3 + 0.7 * k) * G.r * (1 + 0.04 * Math.sin(s * 5));
    pose(star, bc, 0.12 * Math.sin(s * 2), sc, k * F);
    pose(starHot, bc, 0.12 * Math.sin(s * 2), sc * 1.05, 0.3 * k * F);
    chains.forEach((ch) => {
      ch.front = ease.inOut(clamp((s - 0.55) / 0.55, 0, 1));
      ch.tile.set(ch.front, 0.75 * F);
    });
    targets.forEach((tg) => {
      const sk = ease.out(clamp((tg.ch.front - tg.need) / 0.08, 0, 1));
      pose(tg.small, tg.sp, s * 0.4, (0.3 + 0.7 * sk) * 1.0, sk * F);
      pose(tg.smallHot, tg.sp, s * 0.4, (0.3 + 0.7 * sk) * 1.1, 0.4 * sk * F);
      // the column pours from the small star down onto the card (mirrored when she is on the top row)
      const c0 = 0.55 + 0.55 * tg.need + 0.06;
      const ck = ease.out(clamp((s - c0) / 0.28, 0, 1));
      // v5.4 (review: the per-ally columns were much dimmer than fx-r.png): the column pours from the small star over the WHOLE card, 1.3 W wide at its
      // foot, ending at the card's lower edge, near full strength and held through the heal beat (numbers only: size, alpha, timing; same painted piece)
      const ca = smooth(s, c0, c0 + 0.1) * (1 - smooth(s, c0 + 0.85, c0 + 1.25));
      const colX = (1.3 * W) / sizeOf("r", "column").w;
      const colY = (0.95 * W + 0.15 * W) / colH;
      pose(tg.col, shift(tg.sp, 0, -up * 0.5 * colH * colY * ck), 0, colX, 0.8 * ca * F, colY * ck * up);
      // a second, narrower hot copy down the middle: the bright core of the shaft (same piece, additive), in its own lilac-gold hue
      pose(tg.colHot, shift(tg.sp, 0, -up * 0.5 * colH * colY * 0.9 * ck), 0, colX * 0.55, 0.22 * ca * F, colY * 0.9 * ck * up);
      // the tall violet column around the card (two frames crossfade); light kept low so the portraits stay readable
      const va = smooth(s, c0 + 0.05, c0 + 0.3) * (1 - smooth(s, c0 + 0.9, c0 + 1.3)) * 1.0 * F;
      const vm = 0.5 - 0.5 * Math.cos(s * 3);
      pose(tg.vcol[0], shift(tg.c, 0, up * 0.2 * W), 0, 1.5, va * (1 - vm), up * 1.3);
      pose(tg.vcol[1], shift(tg.c, 0, up * 0.2 * W), 0, 1.5, va * vm, up * 1.3);
      pose(tg.vcol[2], shift(tg.c, 0, up * 0.3 * W), 0, 1.85, 0.6 * va * vm, up * 1.5);
      pose(tg.vcol[3], shift(tg.c, 0, up * 0.3 * W), 0, 1.85, 0.6 * va * (1 - vm), up * 1.5);
      if (!tg.hit && s >= c0 + 0.14) {
        tg.hit = true;
        beat(ctx, tg.i);
        void softStrip(layer, "r", "bloom", tg.c, { scale: 1.35 * G.r, secs: 0.95, alpha: 0.18, hot: 0 });
        void bits(layer, "r", tg.c, 6, { item: "spark", dir: Math.PI / 2, cone: 2.2, speed: 150, life: 0.6, gravity: -10, radius: 0.25 * W, size: 0.8 });
      }
    });
  });
  drop(...ribbons.flatMap((x) => x.fr), halo, flareR, star, starHot);
  chains.forEach((ch) => ch.tile.done());
  targets.forEach((tg) => drop(tg.col, tg.colHot, ...tg.vcol, tg.small, tg.smallHot));
  await wait(layer, 0.1);
};

defineVariant("seluna", "seluna", "Seluna: sao tím vàng vẽ tay, tâm thẻ, hồi máu (sprite sheet, 05/12)", () => {
  defineReactions({ "seluna.passive": "seluna_p", "seluna.standby": "seluna_standby" });
  // build marker: the recorder greps the served bundle for it
  (globalThis as unknown as { __selunaBuild?: string }).__selunaBuild = "seluna-v542-col";
  KIT.loadSheets();
  loadExtraPage("vfx/seluna/e-3-spritesheet", "e");
  loadExtraPage("vfx/seluna/e-4-spritesheet", "e");
  registerSkillVfx(basicKey("seluna"), basic, "Đánh thường");
  registerSkillVfx(skillKey("seluna", "p"), rise, "Trăng Lên (P)");
  registerSkillVfx("seluna_standby", rise, "Trăng Lên · hồi đầu lượt");
  registerSkillVfx(skillKey("seluna", "q"), fallingStar, "Sao rơi (Q)");
  registerSkillVfx(skillKey("seluna", "e"), quickRescue, "Quick cứu (E)");
  registerSkillVfx(skillKey("seluna", "r"), fullBloom, "Sao đêm (R)");
});
