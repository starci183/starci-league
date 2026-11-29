// VFX of velothur (docs/VFX.md; kit: docs/heroes/velothur.md). Fire-orange rays on a navy base; every ray is a flame thread with a bright core.
// basic_velothur: a thin flame thread from the caster to the target (icon Q, but one strand, no branches); 1 beat per hop.
// velothur_p  (icon p-unravel): flame ribbons wind around the carrier (the Unravel mark) and tighten; the burst is an inward
//             collapse then a flash. Played on ctx.to[0] if the caller gives one, else on the caster.
// velothur_q  (icon q-splitting-ray): ONE branching flame stream. Hop 0 is the main ray, the next hops are the split tines, each
//             leaving the previous target and forking out to another enemy (hops decide the path, no random target here).
// velothur_e  (icon e-abyss-rift): every target is torn open by a ray (first hop of that target), then a navy crystal rift with
//             flame rises under it (second hop of the same target = the "missing HP" ray). Matches the two rays per target.
// velothur_r  (icon r-gaze-of-the-deep): a sun-like eye swells on the caster, then one ray per hop (random targets, repeats
//             allowed) flashes out like the rays of the icon, rays quicker as the count grows. Biggest and brightest of the set.
// A hop whose from and to coincide (an Unravel burst reported as a hop) plays a short collapse-and-flash on that unit.
// Not drawn here (caller): Unravel stack marks, status marks, quick rings, negation.
import { registerSkillVfx, basicKey, skillKey } from "../registry";
import { charge, impact, orb } from "../kit";
import { angleOf, clamp, dist, ease, emit, flash, gather, mainOf, mix, over, polar, ring, settle, sparks, spikes, TAU, UP } from "../helpers";
import { canvas, col, seeded, taper } from "../shape";
import type { Hop, Palette, Pt, VfxCtx } from "../types";
import type { Node } from "cc";

/** The hops of a play: the engine's, or one per target from the caster. */
const hopsOf = (ctx: VfxCtx): Hop[] =>
  ctx.hops ?? (ctx.to.length ? ctx.to : [ctx.from]).map((to) => ({ from: ctx.from, to, kind: "damage" as const }));

const key = (p: Pt): string => `${Math.round(p.x)},${Math.round(p.y)}`;

/**
 * A flame thread a -> b that grows to the target in `secs`: a wavy ribbon (dark haze, body, accent, near-white core) with its
 * head at the front, a few small tines forking off it, embers falling away. Resolves on contact.
 */
const flameRay = async (layer: Node, a: Pt, b: Pt, p: Palette, secs: number, w: number, seed: number, tines = 2): Promise<void> => {
  const c = canvas(layer);
  const rnd = seeded(seed);
  const d = angleOf(a, b);
  const len = Math.max(1, dist(a, b));
  const N = 12;
  const amp = Math.min(16, len * 0.06) + w * 0.6;
  const line: Pt[] = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const off = i === 0 || i === N ? 0 : (rnd() - 0.5) * 2 * amp * Math.sin(t * Math.PI);
    line.push(polar(mix(a, b, t), d + UP, off));
  }
  const tineAt = Array.from({ length: tines }, (_, k) => ({
    i: 3 + Math.floor(rnd() * 6) + k,
    s: rnd() < 0.5 ? -1 : 1,
    l: 22 + rnd() * 26,
  }));
  await over(layer, secs, (t) => {
    const u = ease.out(t);
    const head = u * N;
    const tail = Math.max(0, head - N * 0.65);
    const pts: Pt[] = [];
    for (let i = Math.ceil(tail); i <= Math.floor(head); i++) pts.push(line[i]);
    const lo = Math.floor(head);
    if (lo < N) pts.push(mix(line[lo], line[lo + 1], head - lo));
    if (pts.length >= 2) {
      c.g.clear();
      taper(c.g, pts, 0, w * 2.4, col(p.deep, 0.22));
      taper(c.g, pts, 0, w * 1.5, col(p.main, 0.5));
      taper(c.g, pts, 0, w * 0.9, col(p.accent, 0.9));
      taper(c.g, pts, 0, Math.max(1.5, w * 0.4), col(p.core, 1));
      for (const tn of tineAt) {
        if (tn.i > head) continue;
        const o = line[tn.i];
        const grow = Math.min(1, (head - tn.i) / 2);
        const tip = polar(o, d + tn.s * 0.65, tn.l * grow);
        taper(c.g, [o, mix(o, tip, 0.5), tip], w * 0.7, 0.5, col(p.main, 0.7));
        taper(c.g, [o, tip], w * 0.3, 0.3, col(p.core, 0.9));
      }
    }
    const tip = pts[pts.length - 1];
    if (tip) emit(layer, tip, { color: [p.accent, p.main, p.core], kind: "dot", life: [0.2, 0.4], size: [6, 1], alpha: 1, speed: [10, 70], angle: [0, TAU], drag: 2, gravity: -40 });
  });
  c.done();
};

/** A hit of fire: the standard impact plus a few leaf-shaped embers. */
const fireHit = (layer: Node, at: Pt, from: Pt, p: Palette, k: number): void => {
  impact(layer, at, p, k, from);
  sparks(layer, at, Math.round(5 * k), [p.accent, p.core], [90, 240], { gravity: -120, life: [0.3, 0.55] });
};

/** The Unravel burst as a hop on one unit: ribbons collapse in, then a flash and ring (true damage). */
const collapse = async (layer: Node, at: Pt, p: Palette, k: number): Promise<void> => {
  const c = canvas(layer);
  await over(layer, 0.18, (t) => {
    c.g.clear();
    const r = 60 * k * (1 - ease.out(t)) + 6;
    for (const [m, cc, al] of [[3.2, p.deep, 0.3], [1.6, p.main, 0.7], [0.6, p.core, 1]] as const) {
      c.g.lineWidth = m * 2;
      c.g.strokeColor = col(cc, al);
      c.g.circle(at.x, at.y, r);
      c.g.stroke();
    }
  });
  c.done();
  impact(layer, at, p, k);
};

/** Ribbons of fire winding around `at` (the icon of Unravel), tightening in `secs`. */
const wind = async (layer: Node, at: Pt, p: Palette, secs: number, k: number): Promise<void> => {
  const c = canvas(layer);
  await over(layer, secs, (t) => {
    c.g.clear();
    for (let band = 0; band < 2; band++) {
      const pts: Pt[] = [];
      const turns = 1.4 * clamp(t * 1.6, 0, 1);
      for (let i = 0; i <= 18; i++) {
        const s = i / 18;
        const a = band * Math.PI + s * turns * TAU - t * 3;
        const r = (50 - 24 * t) * k * (0.7 + 0.3 * Math.sin(s * Math.PI));
        pts.push({ x: at.x + Math.cos(a) * r, y: at.y - 30 + s * 60 + Math.sin(a) * r * 0.35 });
      }
      taper(c.g, pts, 0, 14, col(p.deep, 0.25));
      taper(c.g, pts, 0, 8, col(p.main, 0.75));
      taper(c.g, pts, 0, 3, col(p.core, 1));
    }
  });
  c.done();
};

// ---- basic ----
registerSkillVfx(basicKey("velothur"), async (ctx) => {
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    await flameRay(ctx.layer, h.from, h.to, ctx.palette, 0.22, 4, 11 + i, 0);
    fireHit(ctx.layer, h.to, h.from, ctx.palette, 0.6);
    ctx.onBeat?.(i);
  }
  await settle(ctx.layer, 0.2);
});

// ---- P ----
registerSkillVfx(skillKey("velothur", "p"), async (ctx) => {
  const at = mainOf(ctx);
  const p = ctx.palette;
  await wind(ctx.layer, at, p, 0.3, 1);
  flash(ctx.layer, at, [p.core], 30, 120, 0.16, 0.9);
  ring(ctx.layer, at, [p.accent], 20, 140, 0.25, 0.8);
  sparks(ctx.layer, at, 8, [p.accent, p.core, p.main], [80, 220], { gravity: -80 });
  ctx.onBeat?.(0);
  await settle(ctx.layer, 0.2);
});

// ---- Q ----
registerSkillVfx(skillKey("velothur", "q"), async (ctx) => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  await charge(ctx.layer, ctx.from, p, 0.15, 36);
  const secs = clamp(0.5 / hops.length, 0.12, 0.3);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    if (dist(h.from, h.to) < 20) await collapse(ctx.layer, h.to, p, 1);
    else {
      // the main ray is thicker, the split tines are thinner and fork off the first target
      await flameRay(ctx.layer, h.from, h.to, p, i === 0 ? secs : secs * 0.8, i === 0 ? 10 : 7, 31 + i * 7, i === 0 ? 3 : 1);
      fireHit(ctx.layer, h.to, h.from, p, i === 0 ? 0.9 : 0.75);
    }
    ctx.onBeat?.(i);
  }
  await settle(ctx.layer, 0.3);
});

// ---- E ----
registerSkillVfx(skillKey("velothur", "e"), async (ctx) => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  await charge(ctx.layer, ctx.from, p, 0.15, 40);
  const seen = new Set<string>();
  const secs = clamp(0.6 / hops.length, 0.1, 0.25);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    const k = key(h.to);
    if (!seen.has(k)) {
      // first ray: tears the target open
      seen.add(k);
      await flameRay(ctx.layer, h.from, h.to, p, secs, 9, 51 + i * 5, 2);
      fireHit(ctx.layer, h.to, h.from, p, 0.9);
    } else {
      // second ray: the rift rises, navy crystals ringed by flame, from the ground under the target
      const base = { x: h.to.x, y: h.to.y - 40 };
      flash(ctx.layer, base, [p.main], 40, 150, 0.3, 0.7);
      ring(ctx.layer, base, [p.accent], 20, 120, 0.25, 0.8);
      spikes(ctx.layer, base, 6, 26, 9, [p.deep, 0x2a3050], 90, 0.35, false);
      spikes(ctx.layer, base, 5, 30, 10, [p.main, p.accent], 70, 0.3, true);
      sparks(ctx.layer, h.to, 8, [p.core, p.accent], [120, 300], { angle: [UP - 0.7, UP + 0.7], gravity: -60 });
      impact(ctx.layer, h.to, p, 0.85);
      await over(ctx.layer, 0.1, () => {});
    }
    ctx.onBeat?.(i);
  }
  await settle(ctx.layer, 0.3);
});

// ---- R ----
registerSkillVfx(skillKey("velothur", "r"), async (ctx) => {
  const p = ctx.palette;
  const k = ctx.power;
  const hops = hopsOf(ctx);
  // the eye: a swelling sun on the caster, rays of the icon fanning out of it
  const c = canvas(ctx.layer);
  void gather(ctx.layer, ctx.from, 90, 0.28, 90, { color: [p.accent, p.core, p.main] });
  await over(ctx.layer, 0.3, (t) => {
    c.g.clear();
    orb(c.g, ctx.from, p, (20 + 40 * ease.out(t)) * k * 0.8, 0.9);
    const rnd = seeded(7);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + rnd() * 0.3 + t;
      taper(c.g, [polar(ctx.from, a, 20), polar(ctx.from, a, 20 + 70 * t)], 8, 0.5, col(p.accent, 0.7 * t));
    }
  });
  c.done();
  flash(ctx.layer, ctx.from, [p.core], 80, 230, 0.2, 1);
  const secs = clamp(1.7 / Math.max(1, hops.length), 0.07, 0.2);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    if (dist(h.from, h.to) < 20) await collapse(ctx.layer, h.to, p, 1);
    else {
      await flameRay(ctx.layer, h.from, h.to, p, secs, 8 + 3 * (k - 1), 71 + i * 13, 1);
      fireHit(ctx.layer, h.to, h.from, p, 0.8);
    }
    ctx.onBeat?.(i);
  }
  await settle(ctx.layer, 0.3);
});

