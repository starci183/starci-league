// VFX variant lirien-v3, "Soft Frost": calm and queenly. Cold mist rolls in, frost creeps over the ground and up the target's
// card edge, snowflakes drift, crystals bloom slowly like ice flowers, and a hit ends in a soft bloom of light, never a burst.
// Same icons as the base version, read slowly:
//   basic : a single small shard drifting hand -> target on a gentle bow (the card's loose shards), a small frost bloom.
//   P     : p-prism-shatter icon: a prism crystallises slowly over the hit enemy, whitens, then dissolves into drifting dust.
//   Q     : q-shard-bolt icon (three long shards, silk trails): shards bloom at her side, then glide out one by one on silk.
//   E     : e-crystal-ward icon (crystal wall): frost spreads on the ground, spires bloom like ice flowers, a ring closes.
//   R     : r-shardfall icon (slanted volley): mist and frost roll over the enemy line, big shards form in the air and fall.
// Beats follow docs/VFX.md section 5: onBeat(i) the frame hit i lands, the promise resolves right after the last beat.
import type { Graphics } from "cc";
import { burst, emit, flash, fly, gather, motes, over, ring, shift, stream, TAU, UP, wait } from "../helpers";
import { aura, canvas, col, orb } from "../kit";
import { reflectBack } from "../motifs";
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import { polar, seeded, taper } from "../shape";
import type { Hop, Palette, Pt, VfxCtx } from "../types";
import { defineVariant } from "./index";

const KEY_REFLECT = "lirien_reflect";

const easeOut = (t: number): number => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;
const smooth = (t: number): number => {
  const u = Math.min(1, Math.max(0, t));
  return u * u * (3 - 2 * u);
};
const clamp01 = (t: number): number => Math.min(1, Math.max(0, t));

/** The hops to play: the engine's, else one damage hop per target. */
const hopsOf = (ctx: VfxCtx): Hop[] => ctx.hops ?? (ctx.to.length ? ctx.to : [ctx.from]).map((to) => ({ from: ctx.from, to, kind: "damage" as const }));

// ---- shapes ----

/** A flat cel crystal along `dir`: dark body, main body, light facet, white core edge. Opaque layer. */
const drawShard = (g: Graphics, c: Pt, dir: number, len: number, wid: number, p: Palette, a = 1): void => {
  if (len < 1 || a <= 0.01) return;
  const cs = Math.cos(dir);
  const sn = Math.sin(dir);
  const T = (u: number, v: number): Pt => ({ x: c.x + cs * u * len - sn * v * wid, y: c.y + sn * u * len + cs * v * wid });
  const poly = (pts: Pt[], color: number, al: number): void => {
    g.fillColor = col(color, al * a);
    g.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
    g.close();
    g.fill();
  };
  poly([T(0.5, 0), T(0.18, 0.5), T(-0.36, 0.32), T(-0.5, 0), T(-0.36, -0.32), T(0.18, -0.5)], p.deep, 1);
  poly([T(0.45, 0), T(0.16, 0.38), T(-0.3, 0.24), T(-0.42, 0), T(-0.3, -0.24), T(0.16, -0.38)], p.main, 1);
  poly([T(0.45, 0), T(0.16, 0.38), T(-0.3, 0.24), T(-0.05, 0)], p.accent, 0.85);
  poly([T(0.47, 0), T(0.12, 0.08), T(-0.22, 0), T(0.12, -0.08)], p.core, 1);
};

/** A silk trail along `pts` (oldest first): wide soft haze, a pale body, a thin bright thread. Additive layer. */
const silk = (g: Graphics, pts: Pt[], p: Palette, wid: number, a = 1): void => {
  if (pts.length < 2) return;
  taper(g, pts, 1, wid * 1.5, col(p.main, 0.16 * a));
  taper(g, pts, 0.5, wid * 0.8, col(p.accent, 0.3 * a));
  taper(g, pts, 0.3, wid * 0.22, col(p.core, 0.75 * a));
};

/**
 * A crystal flower of six outer and six inner petals around `at`, `r` long, opening with `g` 0..1 (inner petals open later),
 * `a` = opacity, `rot` = turn.
 */
const drawFlower = (body: Graphics, light: Graphics, at: Pt, r: number, g: number, a: number, rot: number, p: Palette): void => {
  if (g <= 0.01 || a <= 0.01) return;
  orb(light, at, p, r * 0.9 * g, 0.55 * a);
  const inner = easeOut((g - 0.25) / 0.75);
  for (let k = 0; k < 6; k++) {
    const dir = rot + (k * TAU) / 6;
    const len = r * g;
    drawShard(body, polar(at, dir, len * 0.5 + r * 0.06), dir, len, r * 0.3 * g, p, 0.92 * a);
  }
  for (let k = 0; k < 6; k++) {
    const dir = rot + TAU / 12 + (k * TAU) / 6;
    const len = r * 0.55 * inner;
    drawShard(body, polar(at, dir, len * 0.5 + r * 0.05), dir, len, r * 0.2 * inner, p, 0.95 * a);
  }
  orb(light, at, p, r * 0.3 * g, 0.9 * a);
};

/** Frost creeping over the ground around `at`: branching rays flattened into the ground plane, growing, holding, fading. */
const groundFrost = async (layer: VfxCtx["layer"], at: Pt, p: Palette, r: number, grow: number, hold: number, fade: number, seed = 1): Promise<void> => {
  const c = canvas(layer);
  const rnd = seeded(seed + at.x * 3 + at.y);
  const rays = Array.from({ length: 9 }, (_, i) => ({
    a: (i / 9) * TAU + rnd() * 0.4,
    len: r * (0.7 + rnd() * 0.35),
    twigs: [0.38 + rnd() * 0.1, 0.6 + rnd() * 0.1].map((u) => ({ u, side: rnd() < 0.5 ? -1 : 1, len: r * (0.16 + rnd() * 0.1) })),
  }));
  const sq = 0.38;
  const total = grow + hold + fade;
  await over(layer, total, (t) => {
    const u = t * total;
    const gr = easeOut(u / grow);
    const al = u > grow + hold ? 1 - (u - grow - hold) / fade : 1;
    c.g.clear();
    orb(c.g, at, p, r * 0.7 * gr, 0.18 * al);
    for (const [w, color, a0] of [
      [5, p.main, 0.2],
      [2, p.accent, 0.7],
      [1, p.core, 0.95],
    ] as const) {
      c.g.lineWidth = w;
      c.g.strokeColor = col(color, a0 * al);
      for (const ray of rays) {
        const e = polar(at, ray.a, ray.len * gr, sq);
        c.g.moveTo(at.x, at.y);
        c.g.lineTo(e.x, e.y);
        for (const tw of ray.twigs) {
          if (gr < tw.u) continue;
          const o = polar(at, ray.a, ray.len * tw.u * gr, sq);
          const tip = polar(o, ray.a + tw.side * 0.9, tw.len * Math.min(1, (gr - tw.u) * 3), sq);
          c.g.moveTo(o.x, o.y);
          c.g.lineTo(tip.x, tip.y);
        }
        c.g.stroke();
      }
    }
  });
  c.done();
};

/** Frost creeping up both edges of a card from the bottom, with small inward ticks; a pale glow follows the front. */
const drawCardFrost = (g: Graphics, at: Pt, prog: number, a: number, p: Palette, seed: number): void => {
  const hw = 85;
  const hh = 115;
  const side = 2 * hh + hw; // bottom centre -> up the edge -> top centre, one side
  const pos = (s: number, sign: number): Pt => {
    if (s < hw) return { x: at.x + sign * s, y: at.y - hh };
    if (s < hw + 2 * hh) return { x: at.x + sign * hw, y: at.y - hh + (s - hw) };
    return { x: at.x + sign * (hw - (s - hw - 2 * hh)), y: at.y + hh };
  };
  const reach = side * prog;
  if (reach < 2) return;
  const rnd = seeded(seed);
  for (const sign of [-1, 1]) {
    const pts: Pt[] = [];
    for (let s = 0; s <= reach; s += 8) pts.push(pos(s, sign));
    pts.push(pos(reach, sign));
    for (const [w, color, a0] of [
      [8, p.main, 0.16],
      [3, p.accent, 0.6],
      [1.4, p.core, 0.95],
    ] as const) {
      g.lineWidth = w;
      g.strokeColor = col(color, a0 * a);
      g.moveTo(pts[0].x, pts[0].y);
      for (const q of pts) g.lineTo(q.x, q.y);
      g.stroke();
    }
    g.lineWidth = 1.6;
    g.strokeColor = col(p.accent, 0.8 * a);
    for (let s = 14; s < reach; s += 22) {
      const q = pos(s, sign);
      const len = 6 + rnd() * 10;
      const inward = s < hw ? { x: 0, y: 1 } : s < hw + 2 * hh ? { x: -sign, y: 0 } : { x: 0, y: -1 };
      const fade = Math.min(1, (reach - s) / 40);
      g.strokeColor = col(p.accent, 0.8 * a * fade);
      g.moveTo(q.x, q.y);
      g.lineTo(q.x + inward.x * len, q.y + inward.y * len);
      g.stroke();
    }
  }
};

/**
 * A slow frost landing on a card: frost climbs the card edge, and an ice flower blooms at the card's upper corner
 * (so the portrait stays visible). Runs grow + hold + fade seconds; await it or run it in the background.
 */
const frostLanding = async (layer: VfxCtx["layer"], at: Pt, p: Palette, r: number, grow: number, hold: number, fade: number, card = true): Promise<void> => {
  const body = canvas(layer, false);
  const light = canvas(layer);
  const corner = shift(at, 60, 82);
  const total = grow + hold + fade;
  const seed = at.x * 5 + at.y + r;
  await over(layer, total, (t) => {
    const u = t * total;
    const al = u > grow + hold ? 1 - (u - grow - hold) / fade : 1;
    body.g.clear();
    light.g.clear();
    drawFlower(body.g, light.g, corner, r, easeOut(u / grow), al, 0.2 + u * 0.35, p);
    if (card) drawCardFrost(light.g, at, smooth(u / (grow * 1.15)), al, p, seed);
  });
  body.done();
  light.done();
};

// ---- soft particles ----

/** Snowflakes drifting down over a box around `at` for `secs`. Background. */
const snow = (layer: VfxCtx["layer"], at: Pt, w: number, h: number, secs: number, perSec: number, p: Palette): void => {
  void stream(layer, () => ({ x: at.x + (Math.random() - 0.5) * w, y: at.y + h * (0.1 + Math.random() * 0.6) }), secs, perSec, {
    color: [p.core, p.accent, 0xffffff], kind: "dot", life: [0.9, 1.7], size: [7, 2], alpha: 0.85, speed: [6, 26], angle: [-UP - 0.6, -UP + 0.6], gravity: -26, drag: 0.8,
  });
};

/** A bank of cold mist rolling in toward `at` from both sides. Background. */
const mist = (layer: VfxCtx["layer"], at: Pt, reach: number, secs: number, perSec: number, p: Palette): void => {
  for (const sign of [-1, 1])
    void stream(layer, () => ({ x: at.x + sign * reach * (0.8 + Math.random() * 0.4), y: at.y + (Math.random() - 0.5) * 36 }), secs, perSec, {
      color: [p.accent, p.main, p.dust?.[0] ?? p.accent], kind: "glow", life: [0.8, 1.2], size: [70, 120], alpha: 0.2, speed: [reach * 0.7, reach * 0.95], angle: [sign > 0 ? Math.PI : 0, sign > 0 ? Math.PI : 0], drag: 1.2,
    });
};

/** Dust of crystal drifting up and apart, slowly. */
const frostDust = (layer: VfxCtx["layer"], at: Pt, n: number, spread: number, p: Palette): void => {
  void burst(layer, at, n, { color: p.dust ?? [p.accent, p.main, 0xffffff], kind: "dot", life: [0.8, 1.4], size: [7, 1], alpha: 0.9, speed: [14, 70], drag: 1.5, gravity: 24, spread });
};

/**
 * The soft landing of a hit on `h.to`: damage = a gentle bloom of light, a slow ring, a frost flower and frost up the card
 * edge; heal = motes rising and a soft aura; shield = a ring closing. No sparks, no burst. `k` = weight (R about 1.6).
 */
const softLand = (layer: VfxCtx["layer"], h: Hop, p: Palette, k: number, card = true, flower = 30 * Math.sqrt(k)): void => {
  if (h.kind === "heal") {
    aura(layer, h.to, p, 0.9);
    motes(layer, shift(h.to, 0, -30), 10, [p.core, p.accent], [20, 60], { angle: [UP - 0.3, UP + 0.3], gravity: 40, life: [0.7, 1.2], spread: 50 });
    return;
  }
  if (h.kind === "shield") {
    ring(layer, h.to, [p.accent], 190, 70, 0.55, 0.85);
    flash(layer, h.to, [p.main], 60, 130, 0.5, 0.45);
    return;
  }
  emit(layer, h.to, { color: [p.core], kind: "glow", life: [0.5, 0.5], size: [50 * k, 150 * k], alpha: 0.8 });
  emit(layer, h.to, { color: [p.main], kind: "glow", life: [0.85, 0.85], size: [90 * k, 220 * k], alpha: 0.4 });
  ring(layer, h.to, [p.accent], 30, 160 * k, 0.65, 0.55);
  void frostLanding(layer, h.to, p, flower, 0.6, 0.4, 0.5, card);
  snow(layer, h.to, 140, 120, 0.8, 22, p);
  frostDust(layer, h.to, Math.round(8 * k), 26, p);
};

/**
 * A shard gliding a -> b in `secs` on a gentle bow with a silk trail, resolving on contact. With `grow` > 0 the shard first
 * forms at `a` over `grow` seconds (bloom of light, then it grows to full size).
 */
const shardFly = async (layer: VfxCtx["layer"], a: Pt, b: Pt, p: Palette, secs: number, len: number, wid: number, bow = 0, grow = 0): Promise<void> => {
  const body = canvas(layer, false);
  const light = canvas(layer);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const l = Math.hypot(dx, dy) || 1;
  const face = Math.atan2(dy, dx);
  if (grow > 0) {
    await over(layer, grow, (t) => {
      const s = easeOut(t);
      body.g.clear();
      light.g.clear();
      orb(light.g, a, p, wid * 2.4 * (0.4 + s), 0.7 * s);
      drawShard(body.g, a, face, len * s, wid * s, p, Math.min(1, t * 2.5));
      if (Math.random() < 0.5) emit(layer, polar(a, Math.random() * TAU, wid * 2.2), { color: [p.accent, p.core], kind: "dot", life: [0.25, 0.4], size: [5, 1], alpha: 0.9, speed: [wid * 4, wid * 5], angle: [0, TAU], drag: 3 });
    });
  }
  const trail: Pt[] = [];
  const path = (t: number): Pt => {
    const o = bow * 4 * t * (1 - t);
    return { x: a.x + dx * t - (dy / l) * o, y: a.y + dy * t + (dx / l) * o };
  };
  await fly(
    layer,
    path,
    secs,
    (pt, _t, dir) => {
      trail.push(pt);
      if (trail.length > 20) trail.shift();
      body.g.clear();
      light.g.clear();
      silk(light.g, trail, p, wid);
      orb(light.g, pt, p, wid * 1.1, 0.6);
      drawShard(body.g, pt, dir, len, wid, p);
      if (Math.random() < 0.6) emit(layer, pt, { color: [p.accent, p.core], kind: "dot", life: [0.5, 0.9], size: [5, 1], alpha: 0.85, speed: [4, 22], drag: 1.5, gravity: -14 });
    },
    smooth,
  );
  body.done();
  // the silk does not cut off on contact: it thins out over a moment
  const tailPts = trail.slice();
  void over(layer, 0.3, (t) => {
    light.g.clear();
    silk(light.g, tailPts, p, wid * (1 - t * 0.5), 1 - t);
  }).then(() => light.done());
};

/** Slow mist-and-spark gathering at `at` (anticipation). Resolves after `secs`. */
const gatherCold = async (layer: VfxCtx["layer"], at: Pt, p: Palette, secs: number, r: number): Promise<void> => {
  emit(layer, at, { color: [p.main], kind: "glow", life: [secs + 0.15, secs + 0.15], size: [r * 0.5, r * 2], alpha: 0.4 });
  emit(layer, at, { color: [p.core], kind: "glow", life: [secs, secs], size: [r * 0.2, r * 0.9], alpha: 0.6 });
  await gather(layer, at, r * 1.4, secs, 38, { color: [p.core, p.accent, p.main], size: [6, 1.5], alpha: 0.9 });
};

// ---- the variant ----

const install = (): void => {
  // ---- basic: one shard drifting over, a small frost bloom ----
  registerSkillVfx(basicKey("lirien"), async (ctx) => {
    const hops = hopsOf(ctx);
    const p = ctx.palette;
    for (let i = 0; i < hops.length; i++) {
      const h = hops[i];
      const hand = shift(h.from, 0, 24);
      snow(ctx.layer, hand, 60, 40, 0.3, 20, p);
      await gatherCold(ctx.layer, hand, p, 0.25, 34);
      await shardFly(ctx.layer, hand, h.to, p, 0.42, 36, 10, 26 * (i % 2 ? -1 : 1));
      softLand(ctx.layer, h, p, 0.6, false);
      ctx.onBeat?.(i);
    }
    await wait(ctx.layer, 0.3);
  });

  // ---- P: a prism crystallises over the hit enemy, whitens, dissolves into drifting dust ----
  registerSkillVfx(skillKey("lirien", "p"), async (ctx) => {
    const hops = hopsOf(ctx);
    const p = ctx.palette;
    for (let i = 0; i < hops.length; i++) {
      const target = hops[i].to;
      const at = shift(target, 52, 66);
      const body = canvas(ctx.layer, false);
      const light = canvas(ctx.layer);
      mist(ctx.layer, at, 70, 0.3, 14, p);
      snow(ctx.layer, at, 90, 80, 0.5, 18, p);
      await over(ctx.layer, 0.55, (t) => {
        const s = easeOut(t / 0.8);
        const white = smooth((t - 0.6) / 0.4);
        body.g.clear();
        light.g.clear();
        orb(light.g, at, p, 34 * s + 10 * white, 0.5 + 0.4 * white);
        drawShard(body.g, at, UP + t * 1.2, 50 * s, 22 * s, p, 1 - white * 0.25);
        // two thin orbit arcs, the swirl of the icon, turning slowly
        for (let k = 0; k < 2; k++) {
          const a0 = t * 3 + k * Math.PI;
          light.g.lineWidth = 2;
          light.g.strokeColor = col(p.accent, 0.75 * s);
          for (let j = 0; j <= 10; j++) {
            const q = polar(at, a0 + j * 0.09, 36 * s, 0.55);
            if (j === 0) light.g.moveTo(q.x, q.y);
            else light.g.lineTo(q.x, q.y);
          }
          light.g.stroke();
        }
      });
      body.done();
      light.done();
      // the prism lets go softly: a bloom of light, a slow ring, facets drifting off as dust
      emit(ctx.layer, at, { color: [p.core], kind: "glow", life: [0.45, 0.45], size: [50, 140], alpha: 0.85 });
      ring(ctx.layer, at, [p.accent], 24, 110, 0.55, 0.6);
      void burst(ctx.layer, at, 7, { color: [p.core, p.accent, p.main], kind: "blade", life: [0.6, 0.95], size: [18, 5], alpha: 0.9, speed: [24, 80], drag: 1.6, spin: [-3, 3], gravity: 30, align: false });
      frostDust(ctx.layer, at, 14, 14, p);
      void frostLanding(ctx.layer, target, p, 24, 0.4, 0.15, 0.4);
      ctx.onBeat?.(i);
    }
    await wait(ctx.layer, 0.25);
  });

  // ---- Q: shards bloom at her side, then glide out one after the other on silk ----
  registerSkillVfx(skillKey("lirien", "q"), async (ctx) => {
    const hops = hopsOf(ctx);
    const p = ctx.palette;
    const n = hops.length;
    const gap = n > 4 ? 0.2 : 0.3;
    const ready = 0.55; // seconds the shards take to bloom
    const travel = 0.5;
    const launchAt = (i: number): number => ready + i * gap;
    const fan = (i: number): number => (i - (n - 1) / 2) * 34;
    const home = (i: number): Pt => shift(ctx.from, fan(i), 46);
    mist(ctx.layer, shift(ctx.from, 0, -40), 110, 0.5, 14, p);
    void groundFrost(ctx.layer, shift(ctx.from, 0, -64), p, 80, 0.5, 0.3, 0.4, 3);
    // the shards waiting at her side, growing until each one is launched
    const body = canvas(ctx.layer, false);
    const light = canvas(ctx.layer);
    const horizon = launchAt(n - 1) + 0.05;
    void over(ctx.layer, horizon, (t) => {
      const now = t * horizon;
      body.g.clear();
      light.g.clear();
      for (let i = 0; i < n; i++) {
        if (now >= launchAt(i)) continue;
        const g = easeOut((now - i * 0.08) / (ready - 0.1));
        const dir = Math.atan2(hops[i].to.y - home(i).y, hops[i].to.x - home(i).x);
        const c = shift(home(i), 0, Math.sin(now * 5 + i) * 2.5);
        orb(light.g, c, p, 30 * g, 0.55);
        drawShard(body.g, c, dir, 56 * g, 15 * g, p, Math.min(1, g * 2));
      }
    }).then(() => {
      body.done();
      light.done();
    });
    await gatherCold(ctx.layer, shift(ctx.from, 0, 46), p, ready, 52);
    await Promise.all(
      hops.map(async (h, i) => {
        await wait(ctx.layer, i * gap);
        const start = home(i);
        await shardFly(ctx.layer, start, h.to, p, travel, 56, 15, fan(i) * 0.6);
        softLand(ctx.layer, h, p, 0.95);
        ctx.onBeat?.(i);
      }),
    );
    await wait(ctx.layer, 0.3);
  });

  // ---- E: frost spreads, spires bloom like ice flowers, a ring closes ----
  registerSkillVfx(skillKey("lirien", "e"), async (ctx) => {
    const hops = hopsOf(ctx);
    const p = ctx.palette;
    const at = ctx.hops ? hops[0].to : ctx.from;
    const feet = shift(at, 0, -62);
    const rnd = seeded(at.x * 7 + at.y);
    const spires = Array.from({ length: 7 }, (_, i) => {
      const a = (i / 7) * TAU + 0.3;
      return { x: Math.cos(a) * 82, y: Math.sin(a) * 30, h: 62 + rnd() * 34, lean: (rnd() - 0.5) * 0.3, w: 20 + rnd() * 6, delay: 0.25 + rnd() * 0.45 };
    });
    spires.sort((a, b) => b.y - a.y);
    mist(ctx.layer, feet, 150, 1.0, 16, p);
    snow(ctx.layer, at, 190, 150, 1.8, 18, p);
    void groundFrost(ctx.layer, feet, p, 118, 0.85, 0.7, 0.5, 5);
    const body = canvas(ctx.layer, false);
    const light = canvas(ctx.layer);
    const draw = (now: number, fade: number, pulse: number): void => {
      body.g.clear();
      light.g.clear();
      for (const s of spires) {
        const g = easeOut((now - s.delay) / 0.75);
        if (g <= 0) continue;
        const h = s.h * g;
        const c = { x: feet.x + s.x, y: feet.y + s.y + h * 0.5 };
        orb(light.g, c, p, s.w * 1.3 * (1 + pulse * 0.2), 0.4 * fade);
        drawShard(body.g, c, UP + s.lean, h, s.w * Math.min(1, g + 0.2), p, 0.9 * fade);
      }
    };
    await over(ctx.layer, 1.25, (t) => draw(t * 1.25, 1, 0));
    // the ward closes: a ring draws in to the card, light swells softly. One beat per hop (a shield, usually one)
    ring(ctx.layer, at, [p.accent], 200, 70, 0.55, 0.8);
    emit(ctx.layer, at, { color: [p.core], kind: "glow", life: [0.6, 0.6], size: [60, 170], alpha: 0.6 });
    void frostLanding(ctx.layer, at, p, 30, 0.5, 0.4, 0.5);
    for (let i = 0; i < Math.max(1, hops.length); i++) ctx.onBeat?.(i);
    // hold with a slow shimmer, then the spires melt into dust
    void over(ctx.layer, 0.8, (t) => draw(1.25 + t * 0.8, t < 0.5 ? 1 : 1 - (t - 0.5) / 0.5, Math.sin(t * 9))).then(() => {
      body.done();
      light.done();
      for (const s of spires) frostDust(ctx.layer, { x: feet.x + s.x, y: feet.y + s.y + s.h * 0.55 }, 3, 10, p);
      aura(ctx.layer, at, p, 0.7);
    });
    await wait(ctx.layer, 0.3);
  });

  // ---- the reflected hit: a soft frost where it struck, then the shared reflect motif ----
  registerSkillVfx(
    KEY_REFLECT,
    async (ctx) => {
      const p = ctx.palette;
      const h = ctx.hops?.[0];
      const at = h?.from ?? ctx.from;
      const back = h?.to ?? ctx.to[0] ?? ctx.from;
      // the original blow meets the ward: frost blooms where it landed
      emit(ctx.layer, at, { color: [p.core], kind: "glow", life: [0.4, 0.4], size: [40, 120], alpha: 0.7 });
      ring(ctx.layer, at, [p.accent], 40, 150, 0.5, 0.6);
      void frostLanding(ctx.layer, at, p, 24, 0.4, 0.2, 0.4, false);
      snow(ctx.layer, at, 100, 80, 0.5, 20, p);
      await wait(ctx.layer, 0.32);
      await reflectBack(ctx.layer, at, back, p, 1);
      softLand(ctx.layer, { from: at, to: back, kind: "damage" }, p, 0.7);
      ctx.onBeat?.(0);
      await wait(ctx.layer, 0.25);
    },
    "Phản chiêu (E)",
  );

  // ---- R: mist and frost roll over the enemy line, big shards form in the air and fall ----
  registerSkillVfx(skillKey("lirien", "r"), async (ctx) => {
    const hops = hopsOf(ctx);
    const p = ctx.palette;
    const k = ctx.power;
    const n = hops.length;
    const crown = shift(ctx.from, 0, 70);
    // anticipation (about 0.9 s): a crown of ice blooms over her, frost and mist spread along the enemy line
    {
      const body = canvas(ctx.layer, false);
      const light = canvas(ctx.layer);
      void over(ctx.layer, 1.1, (t) => {
        const u = t * 1.1;
        const al = u > 0.8 ? 1 - (u - 0.8) / 0.3 : 1;
        body.g.clear();
        light.g.clear();
        drawFlower(body.g, light.g, crown, 70, easeOut(u / 0.85), al, u * 0.3, p);
      }).then(() => {
        body.done();
        light.done();
      });
    }
    void groundFrost(ctx.layer, shift(ctx.from, 0, -64), p, 110, 0.7, 0.5, 0.5, 11);
    const xs = hops.map((h) => h.to.x);
    const mid = { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: hops[0].to.y - 40 };
    const half = (Math.max(...xs) - Math.min(...xs)) / 2 + 190;
    mist(ctx.layer, mid, half, 1.0, 22, p);
    snow(ctx.layer, { x: mid.x, y: mid.y + 150 }, half * 2, 260, 2.2, 36, p);
    for (const h of hops) {
      void groundFrost(ctx.layer, shift(h.to, 0, -62), p, 100, 0.8, 1.6, 0.6, 17);
      ring(ctx.layer, shift(h.to, 0, -62), [p.accent], 130, 40, 0.8, 0.45);
    }
    await gatherCold(ctx.layer, crown, p, 0.9, 80);
    // the volley: staggered, each shard forms in the air above its target (slanted), then glides down on silk
    const gap = Math.min(0.26, 1.0 / Math.max(1, n));
    await Promise.all(
      hops.map(async (h, i) => {
        await wait(ctx.layer, i * gap);
        const top = { x: h.to.x + 90, y: Math.min(h.to.y + 300, 470) };
        await shardFly(ctx.layer, top, h.to, p, 0.4, 130, 34, 0, 0.35);
        // a big soft bloom, never an explosion: light swells, a wide slow ring, frost flower, frost on the card
        emit(ctx.layer, h.to, { color: [p.core], kind: "glow", life: [0.6, 0.6], size: [70 * k, 190 * k], alpha: 0.75 });
        ring(ctx.layer, shift(h.to, 0, -50), [p.accent], 50, 210, 0.8, 0.5);
        softLand(ctx.layer, h, p, k, true, 58);
        ctx.onBeat?.(i);
      }),
    );
    await wait(ctx.layer, 0.3);
  });
};

defineVariant("lirien-v3", "lirien", "Sương Giá Dịu: sương lạnh tràn vào, băng lan trên sàn và leo mép lá bài, tuyết rơi nhẹ, pha lê nở chậm như hoa băng, chạm thì toả sáng dịu thay vì nổ", install);
