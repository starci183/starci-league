// VFX of zephyra, the Gale Sylph. Palette: jade green / white feather / gold (palettes.ts). Shapes are flat cel leaves and feathers
// plus tapered wind ribbons (dark haze, jade body, white core), the swirls of her icons. No staff is drawn, only wind and feathers.
//
// basic_zephyra: (feather staff + wind) one small feather-leaf rides a gust from her to the opposite foe, tiny leaf-bit impact.
// zephyra_p    : Tailwind (p-tailwind icon, a feather inside wind loops): a feather spirals up around her in a wind ribbon and
//                flares gold-white as the stack grows. A self cue (no target), 0.5 s; plays the engine hops' beats only if given.
// zephyra_q    : Gale Burst (q-gale-burst icon, a green tornado with leaves): a gust flies to the chosen enemy, a funnel of
//                three ribbons rises on it with leaves thrown out, one beat when the gust lands (the Stun mark is the caller's).
// zephyra_e    : Eye of the Storm (e-eye-of-the-storm icon, jade wind loops around a gold eye): a feather streaks to the aimed
//                ally, ribbons swirl in around a gold eye and close into a ring (a shield), beat on closing. No Quick ring here.
// zephyra_r    : Sky Embrace (r-sky-embrace icon, two big feather wings): jade-white wings unfold behind her, then one gust per
//                hop goes to each ally: shield hops close a wind ring, heal hops lift motes and a soft glow. Beats in hop order.
import type { Graphics } from "cc";
import { burst, emit, ease, fly, flash, mix, over, polar, ring, rise, shift, sparks, TAU, UP, wait } from "../helpers";
import { charge, col, impact, orb } from "../kit";
import { registerSkillVfx, basicKey, skillKey } from "../registry";
import { canvas, taper } from "../shape";
import type { Hop, Palette, Pt, VfxCtx } from "../types";

/** The hops to play: the engine's, else one damage hop per target. */
const hopsOf = (ctx: VfxCtx): Hop[] => ctx.hops ?? (ctx.to.length ? ctx.to : [ctx.from]).map((to) => ({ from: ctx.from, to, kind: "damage" as const }));

/** A flat cel leaf / feather pointing along `dir`: dark body, jade body, pale half, gold rim, white midrib. Opaque layer. */
const drawLeaf = (g: Graphics, c: Pt, dir: number, len: number, wid: number, p: Palette, a = 1): void => {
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
  poly([T(0.5, 0), T(0.2, 0.5), T(-0.2, 0.46), T(-0.5, 0), T(-0.2, -0.46), T(0.2, -0.5)], p.deep, 1);
  poly([T(0.46, 0), T(0.2, 0.4), T(-0.2, 0.36), T(-0.44, 0), T(-0.2, -0.36), T(0.2, -0.4)], p.main, 1);
  poly([T(0.44, 0), T(0.2, 0.36), T(-0.2, 0.32), T(-0.4, 0)], p.core, 0.55);
  g.lineWidth = Math.max(1, wid * 0.06);
  g.strokeColor = col(p.accent, 0.9 * a);
  g.moveTo(T(-0.5, 0).x, T(-0.5, 0).y);
  g.lineTo(T(0.5, 0).x, T(0.5, 0).y);
  g.stroke();
};

/** A wind ribbon along pts: dark haze, jade body, near-white core (additive layer). */
const ribbon = (g: Graphics, pts: Pt[], w: number, p: Palette, a = 1): void => {
  taper(g, pts, w * 0.3, w * 2.4, col(p.deep, 0.16 * a));
  taper(g, pts, w * 0.2, w * 1.5, col(p.main, 0.5 * a));
  taper(g, pts, w * 0.1, w * 0.7, col(p.core, 0.95 * a));
};

/** Points of a spiral ribbon: angle a0 -> a1, radius r0 -> r1, rising from y0 by `rise` (squashed to the ground plane). */
const spiral = (c: Pt, a0: number, a1: number, r0: number, r1: number, up: number, n = 14, squash = 0.4): Pt[] => {
  const out: Pt[] = [];
  for (let j = 0; j <= n; j++) {
    const u = j / n;
    const q = polar(c, a0 + (a1 - a0) * u, r0 + (r1 - r0) * u, squash);
    out.push({ x: q.x, y: q.y + up * u });
  }
  return out;
};

/** A leaf riding a gust a -> b in `secs` (a slight bow) with a ribbon tail; resolves on contact. */
const leafFly = async (layer: VfxCtx["layer"], a: Pt, b: Pt, p: Palette, secs: number, len: number, wid: number, bow = 0): Promise<void> => {
  const body = canvas(layer, false);
  const light = canvas(layer);
  const trail: Pt[] = [];
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const l = Math.hypot(dx, dy) || 1;
  const path = (t: number): Pt => {
    const o = bow * 4 * t * (1 - t);
    return { x: a.x + dx * t - (dy / l) * o, y: a.y + dy * t + (dx / l) * o };
  };
  await fly(layer, path, secs, (pt, _t, dir) => {
    trail.push(pt);
    if (trail.length > 9) trail.shift();
    body.g.clear();
    light.g.clear();
    ribbon(light.g, trail, wid * 0.5, p, 0.7);
    orb(light.g, pt, p, wid * 1.1, 0.6);
    drawLeaf(body.g, pt, dir, len, wid, p);
    emit(layer, pt, { color: [p.accent, p.core, p.main], kind: "dot", life: [0.16, 0.3], size: [5, 1], alpha: 0.9, speed: [10, 50], drag: 2 });
  });
  body.done();
  light.done();
};

/** Leaf bits thrown back from a contact, falling as they fade. */
const bits = (layer: VfxCtx["layer"], at: Pt, from: Pt, p: Palette, n: number): void => {
  const back = Math.atan2(from.y - at.y, from.x - at.x);
  sparks(layer, at, n, [p.core, p.main, p.accent], [120, 320], { angle: [back - 1.2, back + 1.2], size: [18, 5], life: [0.18, 0.36] });
  void burst(layer, at, Math.ceil(n / 2), { color: [p.main, p.core], kind: "blade", additive: false, life: [0.4, 0.7], size: [18, 8], alpha: 0.9, speed: [50, 150], spin: [-8, 8], gravity: -260, drag: 1.6 });
};

// ---- basic attack: one small leaf on a gust ----

registerSkillVfx(basicKey("zephyra"), async (ctx) => {
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    flash(ctx.layer, h.from, [ctx.palette.accent], 18, 46, 0.1, 0.7);
    await leafFly(ctx.layer, h.from, h.to, ctx.palette, 0.2, 30, 9, 14);
    impact(ctx.layer, h.to, ctx.palette, 0.5, h.from);
    bits(ctx.layer, h.to, h.from, ctx.palette, 4);
    ctx.onBeat?.(i);
  }
});

// ---- P: a feather spirals up around her ----

registerSkillVfx(skillKey("zephyra", "p"), async (ctx) => {
  const p = ctx.palette;
  const at = shift(ctx.from, 0, -20);
  const body = canvas(ctx.layer, false);
  const light = canvas(ctx.layer);
  await over(ctx.layer, 0.42, (t) => {
    body.g.clear();
    light.g.clear();
    const u = ease.inOut(t);
    const fade = t > 0.8 ? 1 - (t - 0.8) / 0.2 : 1;
    // two ribbons chase the feather up the spiral
    for (let k = 0; k < 2; k++) {
      const head = u * 1.7 + k * 0.5;
      const pts = spiral(at, head * TAU * 0.9 + k * Math.PI, (head - 0.5) * TAU * 0.9 + k * Math.PI, 54 - head * 14, 58 - (head - 0.5) * 14, 0, 12);
      for (let j = 0; j < pts.length; j++) pts[j] = { x: pts[j].x, y: pts[j].y + (head - 0.5 * (j / (pts.length - 1)) * 1) * 56 };
      ribbon(light.g, pts, 6, p, 0.8 * fade);
    }
    const lead = u * 1.7;
    const a = lead * TAU * 0.9;
    const pt = { x: at.x + Math.cos(a) * (54 - lead * 14), y: at.y + Math.sin(a) * (54 - lead * 14) * 0.4 + lead * 56 };
    orb(light.g, pt, p, 20, 0.7 * fade);
    drawLeaf(body.g, pt, a + Math.PI / 2, 38, 13, p, fade);
  });
  body.done();
  light.done();
  const top = shift(at, 0, 62);
  flash(ctx.layer, top, [p.core], 30, 100, 0.16, 0.9);
  ring(ctx.layer, top, [p.accent], 20, 80, 0.22, 0.7);
  void rise(ctx.layer, at, 60, 0.2, 40, [p.accent, p.core, p.main]);
  ctx.hops?.forEach((_h, i) => ctx.onBeat?.(i));
  await wait(ctx.layer, 0.1);
});

// ---- Q: a gust, then a funnel of ribbons on the enemy ----

/** A funnel of three ribbons rising from `base`, spinning, with leaves thrown out; grows, holds, fades (about 0.45 s). */
const funnel = async (layer: VfxCtx["layer"], base: Pt, p: Palette, k: number): Promise<void> => {
  const body = canvas(layer, false);
  const light = canvas(layer);
  const H = 120 * k;
  await over(layer, 0.45, (t) => {
    body.g.clear();
    light.g.clear();
    const grow = ease.out(Math.min(1, t / 0.4));
    const fade = t > 0.65 ? 1 - (t - 0.65) / 0.35 : 1;
    const spin = t * TAU * 1.6;
    orb(light.g, shift(base, 0, 4), p, 34 * k * fade, 0.8);
    for (let r = 0; r < 3; r++) {
      const pts: Pt[] = [];
      for (let j = 0; j <= 14; j++) {
        const u = j / 14;
        const rad = (10 + 36 * u) * k * (0.6 + 0.4 * grow);
        const ang = spin + r * (TAU / 3) + u * 3.4;
        const q = polar(base, ang, rad, 0.4);
        pts.push({ x: q.x, y: q.y + u * H * grow });
      }
      ribbon(light.g, pts, 7 * k, p, fade);
    }
    // two cel leaves caught in the funnel
    for (let i = 0; i < 2; i++) {
      const u = (t * 1.3 + i * 0.5) % 1;
      const ang = spin * 1.2 + i * Math.PI;
      const q = polar(base, ang, (14 + 34 * u) * k, 0.4);
      drawLeaf(body.g, { x: q.x, y: q.y + u * H * grow }, ang + Math.PI / 2, 26, 9, p, fade);
    }
    if (t < 0.5) emit(layer, polar(base, Math.random() * TAU, 30 * k, 0.4), { color: [p.main, p.core, p.accent], kind: "dot", life: [0.25, 0.4], size: [6, 1], alpha: 0.9, speed: [30, 90], angle: [UP - 0.5, UP + 0.5], drag: 1.2 });
  });
  body.done();
  light.done();
};

registerSkillVfx(skillKey("zephyra", "q"), async (ctx) => {
  const hops = hopsOf(ctx);
  const p = ctx.palette;
  await charge(ctx.layer, shift(ctx.from, 0, 20), p, 0.12, 44);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    await leafFly(ctx.layer, shift(h.from, 0, 20), h.to, p, 0.2, 38, 12, 22);
    impact(ctx.layer, h.to, p, 0.8, h.from);
    bits(ctx.layer, h.to, h.from, p, 8);
    void funnel(ctx.layer, shift(h.to, 0, -50), p, 1);
    ctx.onBeat?.(i);
    await wait(ctx.layer, 0.25);
  }
});

// ---- shield and heal blocks, shared by E and R ----

/** Wind swirls in around a gold eye and closes into a ring on `at`; calls `beat` on closing. Takes `secs` before the beat. */
const shieldFx = async (layer: VfxCtx["layer"], at: Pt, p: Palette, secs: number, k: number, beat: () => void): Promise<void> => {
  const light = canvas(layer);
  await over(layer, secs, (t) => {
    light.g.clear();
    const u = ease.inOut(t);
    const r0 = 88 * k * (1 - u * 0.55);
    for (let r = 0; r < 3; r++) {
      const a0 = r * (TAU / 3) + u * 3.4;
      ribbon(light.g, spiral(at, a0, a0 + 2.2, r0, r0 * 0.75, 0, 12, 0.7), 6 * k, p, 0.4 + 0.6 * u);
    }
    // the gold eye
    light.g.fillColor = col(p.accent, 0.5 * u);
    light.g.circle(at.x, at.y, 24 * u * k);
    light.g.fill();
    orb(light.g, at, p, 22 * u * k, 0.9);
  });
  light.done();
  flash(layer, at, [p.core], 40 * k, 120 * k, 0.16, 0.7);
  ring(layer, at, [p.accent], 120 * k, 50 * k, 0.24, 0.95);
  ring(layer, at, [p.core], 90 * k, 46 * k, 0.2, 0.8);
  void burst(layer, at, 6, { color: [p.accent, p.core], kind: "dot", life: [0.3, 0.5], size: [7, 1], alpha: 1, speed: [30, 90], drag: 1.4, spread: 40 });
  beat();
};

/** Motes lift off `at` inside a soft glow (no flash, no spark); calls `beat` as they start. Takes `secs` before the beat. */
const healFx = async (layer: VfxCtx["layer"], at: Pt, p: Palette, secs: number, k: number, beat: () => void): Promise<void> => {
  flash(layer, at, [p.main], 40 * k, 130 * k, secs + 0.3, 0.45);
  await wait(layer, secs);
  void rise(layer, shift(at, 0, -30), 70 * k, 0.3, 46, [p.core, p.accent, p.main]);
  ring(layer, shift(at, 0, -40), [p.core], 40 * k, 100 * k, 0.3, 0.45);
  beat();
};

// ---- E: a feather to the aimed ally, swirl, ring closes ----

registerSkillVfx(skillKey("zephyra", "e"), async (ctx) => {
  const p = ctx.palette;
  const hops = ctx.hops ?? [{ from: ctx.from, to: ctx.to[0] ?? ctx.from, kind: "shield" as const }];
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    const far = Math.hypot(h.to.x - h.from.x, h.to.y - h.from.y) > 40;
    if (far) {
      flash(ctx.layer, h.from, [p.accent], 18, 50, 0.1, 0.7);
      await leafFly(ctx.layer, shift(h.from, 0, 20), shift(h.to, 0, 20), p, 0.18, 34, 11, 18);
    }
    if (h.kind === "heal") await healFx(ctx.layer, h.to, p, 0.2, 1, () => ctx.onBeat?.(i));
    else await shieldFx(ctx.layer, h.to, p, 0.3, 1, () => ctx.onBeat?.(i));
  }
  await wait(ctx.layer, 0.15);
});

// ---- R: wings unfold, one gust per hop to each ally ----

/** A fan of five cel feathers on each side of `at`, opened by `open` 0..1 (big: R only). */
const wings = (body: Graphics, light: Graphics, at: Pt, p: Palette, open: number, a: number, k: number): void => {
  for (const side of [-1, 1]) {
    const base = { x: at.x + side * 12, y: at.y + 26 };
    for (let i = 4; i >= 0; i--) {
      const ang = UP - side * (0.18 + i * 0.3) * open;
      const len = (150 - i * 14) * k * (0.35 + 0.65 * open);
      const wid = 34 * k * (0.5 + 0.5 * open);
      const c = mix(base, polar(base, ang, len), 0.5);
      orb(light, c, p, wid * 0.9, 0.35 * a);
      drawLeaf(body, c, ang, len, wid, p, a);
    }
  }
};

registerSkillVfx(skillKey("zephyra", "r"), async (ctx) => {
  const hops = hopsOf(ctx);
  const p = ctx.palette;
  const k = 0.8;
  const caster = shift(ctx.from, 0, 20);
  await charge(ctx.layer, caster, p, 0.22, 90);
  const body = canvas(ctx.layer, false);
  const light = canvas(ctx.layer);
  await over(ctx.layer, 0.28, (t) => {
    body.g.clear();
    light.g.clear();
    orb(light.g, caster, p, 80 * t, 0.7);
    wings(body.g, light.g, caster, p, ease.out(t), 0.9, k);
  });
  flash(ctx.layer, caster, [p.core], 60, 220, 0.18, 0.9);
  ring(ctx.layer, caster, [p.accent], 60, 300, 0.3, 0.8);
  // the wings hold behind the gusts and fade once the last one is out
  const gap = Math.min(0.09, 0.7 / Math.max(1, hops.length));
  const holding = over(ctx.layer, gap * hops.length + 0.55, (t) => {
    body.g.clear();
    light.g.clear();
    const fade = t > 0.7 ? 1 - (t - 0.7) / 0.3 : 1;
    wings(body.g, light.g, caster, p, 1, 0.9 * fade, k);
  }).then(() => {
    body.done();
    light.done();
  });
  await Promise.all(
    hops.map(async (h, i) => {
      await wait(ctx.layer, i * gap);
      const to = h.to;
      const pre = 0.18;
      await leafFly(ctx.layer, shift(h.from, 0, 30), shift(to, 0, 20), p, pre, 34, 11, 24);
      // the same time before the beat for shield and heal, so hops land in engine order
      if (h.kind === "heal") await healFx(ctx.layer, to, p, 0.2, 1, () => ctx.onBeat?.(i));
      else if (h.kind === "shield") await shieldFx(ctx.layer, to, p, 0.2, 1, () => ctx.onBeat?.(i));
      else {
        impact(ctx.layer, to, p, 0.8, h.from);
        ctx.onBeat?.(i);
      }
    }),
  );
  void holding;
  await wait(ctx.layer, 0.1);
});
