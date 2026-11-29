// VFX of lirien, the Crystal Queen. Palette: ice blue / silver / near white (palettes.ts). Every shape is a flat cel crystal
// (dark body, main facet, light facet, white core edge) with a soft glow behind it; no weapon is drawn, only her crystals.
//
// basic_lirien  : one small crystal shard flies hand -> target (the card's staff and loose shards), tiny impact. Ranged.
// lirien_p      : Prism Shatter (p-prism-shatter icon): a spinning prism crystallises over the enemy that just took the hit,
//                 flares white and breaks into bright dust. One per hit, 0.5 s.
// lirien_q      : Shard Bolt (q-shard-bolt icon, three long shards trailing silk streaks): one shard per hop, flying one after
//                 the other from her side to the chosen enemy, a beat on each landing.
// lirien_e      : Crystal Ward (e-crystal-ward icon, a crystal wall with the queen inside): spires of crystal grow from the
//                 ground around the protected champion, hold, then shatter. No Quick ring here (the caller plays it).
// lirien_reflect: the reflected share of the hit: reflectBack (shared motif) in her palette, from the warded unit to the
//                 enemy that cast, beat on contact.
// lirien_r      : Shardfall (r-shardfall icon, a slanted volley of big shards onto the enemy line): she gathers light, then one
//                 big shard falls onto each enemy in engine order, staggered so it reads as one rain, a beat per landing.
import type { Graphics } from "cc";
import { burst, emit, fly, flash, over, polar, ring, shift, sparks, TAU, UP, wait } from "../helpers";
import { aura, canvas, charge, col, groundWave, impact, orb, softBeam } from "../kit";
import { reflectBack } from "../motifs";
import { registerSkillVfx, basicKey, skillKey } from "../registry";
import type { Hop, Palette, Pt, VfxCtx } from "../types";
import { seeded } from "../shape";

const KEY_REFLECT = "lirien_reflect";

/** The hops to play: the engine's, else one damage hop per target. */
const hopsOf = (ctx: VfxCtx): Hop[] => ctx.hops ?? (ctx.to.length ? ctx.to : [ctx.from]).map((to) => ({ from: ctx.from, to, kind: "damage" as const }));

/** A flat cel crystal pointing along `dir`: dark body, main body, light facet, white core edge. Opaque layer. */
const drawShard = (g: Graphics, c: Pt, dir: number, len: number, wid: number, p: Palette, a = 1): void => {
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

/** The soft light of a shard: a haze tail behind it and a round glow. Additive layer. */
const glowShard = (g: Graphics, c: Pt, dir: number, len: number, wid: number, p: Palette, tail: number, a = 1): void => {
  if (tail > 0) softBeam(g, polar(c, dir + Math.PI, tail), c, p, wid * 1.2, 0.5 * a);
  orb(g, c, p, wid * 1.1, 0.8 * a);
};

/** Flies one shard a -> b in `secs` (a slight bow), with a haze tail; resolves on contact. */
const shardFly = async (layer: VfxCtx["layer"], a: Pt, b: Pt, p: Palette, secs: number, len: number, wid: number, bow = 0, tail = 1.6): Promise<void> => {
  const body = canvas(layer, false);
  const light = canvas(layer);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const path = (t: number): Pt => {
    const o = bow * 4 * t * (1 - t);
    const l = Math.hypot(dx, dy) || 1;
    return { x: a.x + dx * t - (dy / l) * o, y: a.y + dy * t + (dx / l) * o };
  };
  await fly(layer, path, secs, (pt, _t, dir) => {
    body.g.clear();
    light.g.clear();
    glowShard(light.g, pt, dir, len, wid, p, len * tail);
    drawShard(body.g, pt, dir, len, wid, p);
    emit(layer, pt, { color: [p.accent, p.core], kind: "dot", life: [0.18, 0.32], size: [5, 1], alpha: 0.9, speed: [10, 50], drag: 2 });
  });
  body.done();
  light.done();
};

/** Fragments of crystal thrown back from a contact: bright bits that fall as dust. */
const bits = (layer: VfxCtx["layer"], at: Pt, from: Pt, p: Palette, n: number): void => {
  const back = Math.atan2(from.y - at.y, from.x - at.x);
  sparks(layer, at, n, [p.core, p.accent, p.main], [140, 340], { angle: [back - 1.1, back + 1.1], size: [16, 4], life: [0.16, 0.34] });
};

// ---- basic attack: one small shard ----

registerSkillVfx(basicKey("lirien"), async (ctx) => {
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    flash(ctx.layer, h.from, [ctx.palette.accent], 18, 50, 0.1, 0.8);
    await shardFly(ctx.layer, h.from, h.to, ctx.palette, 0.2, 34, 10, 0, 1.2);
    impact(ctx.layer, h.to, ctx.palette, 0.5, h.from);
    ctx.onBeat?.(i);
  }
});

// ---- P: a prism forms over the enemy, flares, breaks ----

registerSkillVfx(skillKey("lirien", "p"), async (ctx) => {
  const hops = hopsOf(ctx);
  const p = ctx.palette;
  for (let i = 0; i < hops.length; i++) {
    const at = shift(hops[i].to, 52, 66);
    const body = canvas(ctx.layer, false);
    const light = canvas(ctx.layer);
    await over(ctx.layer, 0.28, (t) => {
      const s = Math.min(1, t * 1.6);
      body.g.clear();
      light.g.clear();
      orb(light.g, at, p, 30 * s, 0.7);
      drawShard(body.g, at, UP + t * 2.4, 46 * s, 20 * s, p);
      // two thin orbit arcs, the swirl of the icon
      for (let k = 0; k < 2; k++) {
        const a0 = t * 5 + k * Math.PI;
        light.g.lineWidth = 2;
        light.g.strokeColor = col(p.accent, 0.8 * s);
        for (let j = 0; j <= 8; j++) {
          const q = polar(at, a0 + j * 0.1, 34 * s, 0.55);
          if (j === 0) light.g.moveTo(q.x, q.y);
          else light.g.lineTo(q.x, q.y);
        }
        light.g.stroke();
      }
    });
    body.done();
    light.done();
    flash(ctx.layer, at, [p.core], 40, 110, 0.16, 1);
    ring(ctx.layer, at, [p.accent], 20, 90, 0.22, 0.8);
    bits(ctx.layer, at, shift(at, 0, 60), p, 8);
    void burst(ctx.layer, at, 12, { color: p.dust ?? [p.accent, p.main, 0xffffff], kind: "dot", life: [0.3, 0.5], size: [6, 1], alpha: 0.9, speed: [30, 120], drag: 1.4, gravity: -60 });
    ctx.onBeat?.(i);
  }
});

// ---- Q: one shard per hop, one after the other ----

registerSkillVfx(skillKey("lirien", "q"), async (ctx) => {
  const hops = hopsOf(ctx);
  const p = ctx.palette;
  const n = hops.length;
  await charge(ctx.layer, shift(ctx.from, 0, 30), p, 0.14, 46);
  const secs = Math.min(0.17, 0.62 / Math.max(1, n));
  for (let i = 0; i < n; i++) {
    const h = hops[i];
    const fan = (i - (n - 1) / 2) * 26;
    const start = shift(h.from, fan, 40);
    await shardFly(ctx.layer, start, h.to, p, secs, 56, 15, fan * 0.5, 2.2);
    impact(ctx.layer, h.to, p, 0.75, start);
    ctx.onBeat?.(i);
  }
});

// ---- E: a crystal ward grows around the protected champion ----

registerSkillVfx(skillKey("lirien", "e"), async (ctx) => {
  const hops = hopsOf(ctx);
  const p = ctx.palette;
  const at = hops[0]?.kind === "shield" || ctx.hops ? hops[0].to : ctx.from;
  const feet = shift(at, 0, -62);
  const rnd = seeded(at.x * 7 + at.y);
  const spires = Array.from({ length: 7 }, (_, i) => {
    const a = (i / 7) * TAU + 0.3;
    return { x: Math.cos(a) * 82, y: Math.sin(a) * 30, h: 60 + rnd() * 34, lean: (rnd() - 0.5) * 0.35, w: 20 + rnd() * 6 };
  });
  spires.sort((a, b) => b.y - a.y);
  const body = canvas(ctx.layer, false);
  const light = canvas(ctx.layer);
  const draw = (grow: number, fade: number): void => {
    body.g.clear();
    light.g.clear();
    for (const s of spires) {
      const h = s.h * grow;
      const c = { x: feet.x + s.x, y: feet.y + s.y + h * 0.5 };
      glowShard(light.g, c, UP + s.lean, h, s.w, p, 0, 0.5 * fade);
      drawShard(body.g, c, UP + s.lean, h, s.w * Math.min(1, grow + 0.2), p, 0.88 * fade);
    }
  };
  await over(ctx.layer, 0.25, (t) => draw(1 - (1 - t) * (1 - t), 1));
  flash(ctx.layer, at, [p.core], 50, 150, 0.16, 0.8);
  ring(ctx.layer, at, [p.accent], 150, 60, 0.24, 0.85);
  for (let i = 0; i < Math.max(1, hops.length); i++) ctx.onBeat?.(i);
  await over(ctx.layer, 0.2, () => draw(1, 1));
  await over(ctx.layer, 0.22, (t) => draw(1, 1 - t));
  body.done();
  light.done();
  for (const s of spires) bits(ctx.layer, { x: feet.x + s.x, y: feet.y + s.y + s.h * 0.5 }, feet, p, 2);
  aura(ctx.layer, at, p, 0.6);
});

// ---- the reflected hit: the shared reflect motif in her palette ----

registerSkillVfx(
  KEY_REFLECT,
  async (ctx) => {
    const h = ctx.hops?.[0];
    const at = h?.from ?? ctx.from;
    const back = h?.to ?? ctx.to[0] ?? ctx.from;
    await reflectBack(ctx.layer, at, back, ctx.palette, 1.1);
    ctx.onBeat?.(0);
  },
  "Phản chiêu (E)",
);

// ---- R: a shard falls on every enemy ----

registerSkillVfx(skillKey("lirien", "r"), async (ctx) => {
  const hops = hopsOf(ctx);
  const p = ctx.palette;
  const k = ctx.power;
  // gather: light swells at her, small rings mark each landing spot
  for (const h of hops) ring(ctx.layer, h.to, [p.accent], 90, 30, 0.28, 0.6);
  await charge(ctx.layer, shift(ctx.from, 0, 30), p, 0.28, 90);
  void burst(ctx.layer, shift(ctx.from, 0, 40), 14, { color: [p.core, p.accent, p.main], kind: "blade", life: [0.3, 0.5], size: [26, 6], alpha: 1, speed: [120, 300], angle: [UP - 0.9, UP + 0.9], drag: 1.6, align: true, stretch: 2.4 });
  const gap = Math.min(0.12, 0.55 / Math.max(1, hops.length));
  await Promise.all(
    hops.map(async (h, i) => {
      await wait(ctx.layer, i * gap);
      const top = { x: h.to.x + 70, y: Math.min(h.to.y + 330, 500) };
      await shardFly(ctx.layer, top, h.to, p, 0.22, 120, 34, 0, 1.4);
      impact(ctx.layer, h.to, p, k * 0.8, top);
      groundWave(ctx.layer, shift(h.to, 0, -50), p, 120, 0.4);
      bits(ctx.layer, h.to, top, p, 10);
      ctx.onBeat?.(i);
    }),
  );
});
