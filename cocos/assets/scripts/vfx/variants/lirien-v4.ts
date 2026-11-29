// VFX variant lirien-v4 (PRISM LIGHT) for Lirien, the Crystal Queen. Crystals are lenses: light gathers into a faceted lens,
// refracts into clean beams, splits into soft rays with a faint spectral edge (rose / straw / mint / periwinkle at low alpha,
// hugging the ice-blue palette), and lands as caustic glints (a six-spoke star, an expanding hexagon). Geometric facets and
// thin light lines everywhere; no weapon is drawn. Every skill plays four visible phases: build-up, travel, impact, aftermath.
//
// basic_lirien  : (staff light + loose shards on the card) light gathers into a small lens at her hand, fires one fringed beam,
//                 caustic star on the target, the beam and the lens fade. ~1.0 s.
// lirien_p      : (p-prism-shatter icon) a faceted prism forms above the hit enemy, catches a falling line of light, splits it
//                 into three fringed rays onto the enemy (the beat), then shatters into glint dust. ~0.8 s.
// lirien_q      : (q-shard-bolt icon, three long shards with silk trails) a big lens forms in front of her, the light refracts
//                 into one shard per hop fanned around it with dashed aim lines, then they launch one after another on silk
//                 trails and land as caustic stars (a beat each). ~1.8 s.
// lirien_e      : (e-crystal-ward icon, crystal wall around the queen) a hexagon of light is drawn on the ground, six spires
//                 rise from its corners, panes of lens glass fill between them and a sheen sweeps across; the shield beat
//                 lands as the ward closes. ~2.0 s.
// lirien_reflect: the ward catches the hit in a lens, which refracts it with a sharp kink and sends it back along a silk
//                 trail to the caster, a caustic star on contact. ~1.0 s.
// lirien_r      : (r-shardfall icon, slanted volley of big shards) a huge lens gathers light, rays refract up into the sky
//                 above the enemy line, one big shard crystallises per enemy on a slanted dashed line, then they fall in
//                 engine order, each a caustic burst and a beat. ~3.0 s.
import type { Graphics } from "cc";
import { angleOf, burst, ease, emit, flash, mix, over, polar, rand, ring, shift, sparks, TAU, UP, wait } from "../helpers";
import { canvas, col, groundWave, orb, softBeam, strip } from "../kit";
import { registerSkillVfx, basicKey, skillKey } from "../registry";
import { arcPt, seeded, taper } from "../shape";
import type { Hop, Palette, Pt, VfxCtx } from "../types";
import { defineVariant } from "./index";

type Layer = VfxCtx["layer"];

/** The faint spectral edge: rose, straw, mint, periwinkle. Only ever used at low alpha next to ice blue. */
const SPEC = [0xffc2dc, 0xfff0bd, 0xbdf5e4, 0xbfcfff];
const spec = (i: number): number => SPEC[((i % 4) + 4) % 4];
const clamp01 = (t: number): number => Math.max(0, Math.min(1, t));
/** Progress 0..1 of the phase that runs from `a` to `b` inside t. */
const seg01 = (t: number, a: number, b: number): number => clamp01((t - a) / (b - a));

/** The hops to play: the engine's, else one damage hop per target. */
const hopsOf = (ctx: VfxCtx): Hop[] => ctx.hops ?? (ctx.to.length ? ctx.to : [ctx.from]).map((to) => ({ from: ctx.from, to, kind: "damage" as const }));

// ---- drawing primitives ----

const stroke = (g: Graphics, a: Pt, b: Pt, w: number, c: number, al: number): void => {
  if (al <= 0.01) return;
  g.lineWidth = w;
  g.strokeColor = col(c, al);
  g.moveTo(a.x, a.y);
  g.lineTo(b.x, b.y);
  g.stroke();
};

const fillPoly = (g: Graphics, pts: Pt[], c: number, al: number): void => {
  if (al <= 0.01) return;
  g.fillColor = col(c, al);
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  g.close();
  g.fill();
};

const loop = (g: Graphics, pts: Pt[], w: number, c: number, al: number): void => {
  if (al <= 0.01) return;
  g.lineWidth = w;
  g.strokeColor = col(c, al);
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  g.close();
  g.stroke();
};

const hexPts = (c: Pt, r: number, rot: number, squash = 1): Pt[] => Array.from({ length: 6 }, (_, i) => polar(c, rot + (i * TAU) / 6, r, squash));

/** A beam a..b with a faint spectral fringe on both sides: rose one side, periwinkle the other. */
const fringeRay = (g: Graphics, a: Pt, b: Pt, p: Palette, width: number, alpha: number, ph = 0): void => {
  if (alpha <= 0.01) return;
  const d = angleOf(a, b);
  const off = width * 0.3;
  const nx = -Math.sin(d) * off;
  const ny = Math.cos(d) * off;
  strip(g, { x: a.x + nx, y: a.y + ny }, { x: b.x + nx, y: b.y + ny }, Math.max(1.2, width * 0.1), col(spec(ph), 0.3 * alpha));
  strip(g, { x: a.x - nx, y: a.y - ny }, { x: b.x - nx, y: b.y - ny }, Math.max(1.2, width * 0.1), col(spec(ph + 3), 0.3 * alpha));
  softBeam(g, a, b, p, width, alpha);
};

/** A flat cel crystal along `dir`: dark body, main facet, light facet, white ridge, thin facet line. Opaque layer. */
const cut = (g: Graphics, c: Pt, dir: number, len: number, wid: number, p: Palette, a = 1): void => {
  if (len < 1 || a <= 0.01) return;
  const cs = Math.cos(dir);
  const sn = Math.sin(dir);
  const T = (u: number, v: number): Pt => ({ x: c.x + cs * u * len - sn * v * wid, y: c.y + sn * u * len + cs * v * wid });
  fillPoly(g, [T(0.5, 0), T(0.2, 0.5), T(-0.36, 0.36), T(-0.5, 0), T(-0.36, -0.36), T(0.2, -0.5)], p.deep, a);
  fillPoly(g, [T(0.45, 0), T(0.17, 0.4), T(-0.3, 0.27), T(-0.42, 0), T(-0.3, -0.27), T(0.17, -0.4)], p.main, a);
  fillPoly(g, [T(0.45, 0), T(0.17, 0.4), T(-0.3, 0.27), T(-0.05, 0)], p.accent, 0.9 * a);
  fillPoly(g, [T(0.47, 0), T(0.12, 0.07), T(-0.24, 0), T(0.12, -0.07)], p.core, a);
  stroke(g, T(0.2, 0.5), T(-0.05, 0), 1, p.core, 0.6 * a);
};

/** A hexagonal lens: six cel facets lit from the upper left, a bright inner hexagon. Opaque layer. */
const lensFill = (g: Graphics, c: Pt, r: number, rot: number, p: Palette, a: number): void => {
  const v = hexPts(c, r, rot);
  for (let i = 0; i < 6; i++) {
    const lit = Math.cos(rot + ((i + 0.5) * TAU) / 6 - 2.3);
    fillPoly(g, [c, v[i], v[(i + 1) % 6]], lit > 0.45 ? p.accent : lit > -0.25 ? p.main : p.deep, 0.92 * a);
  }
  fillPoly(g, hexPts(c, r * 0.4, rot + TAU / 12), p.core, a);
};

interface Lens {
  set: (at: Pt, s: number, rot: number, a?: number, hot?: number) => void;
  done: () => void;
}

/** A lens crystal of radius `R`: opaque facets on one canvas, glow, rim light, spokes and spectral rim on the other. */
const makeLens = (layer: Layer, p: Palette, R: number): Lens => {
  const body = canvas(layer, false);
  const light = canvas(layer);
  return {
    set: (at, s, rot, a = 1, hot = 0) => {
      body.g.clear();
      light.g.clear();
      const r = R * s;
      if (r < 1 || a <= 0.01) return;
      orb(light.g, at, p, r * (1.8 + hot * 0.8), (0.5 + hot * 0.4) * a);
      lensFill(body.g, at, r, rot, p, a);
      const v = hexPts(at, r, rot);
      for (let i = 0; i < 6; i++) stroke(light.g, at, v[i], 1, p.accent, 0.4 * a);
      loop(light.g, v, 1.6, p.core, 0.95 * a);
      loop(light.g, hexPts(at, r * 1.08, rot), 1, SPEC[0], 0.3 * a);
      loop(light.g, hexPts(at, r * 0.93, rot), 1, SPEC[3], 0.3 * a);
      loop(light.g, hexPts(at, r * 0.4, rot + TAU / 12), 1, p.core, 0.7 * a);
    },
    done: () => {
      body.done();
      light.done();
    },
  };
};

/** Thin light lines converging on `at` from all around: the light being gathered. Call every frame. */
const inflow = (layer: Layer, at: Pt, R: number, p: Palette, n: number): void => {
  for (let i = 0; i < n; i++) {
    const a = rand(0, TAU);
    const r = R * rand(0.8, 1.3);
    emit(layer, polar(at, a, r), { color: [p.core, p.accent, p.accent, p.main, spec(Math.floor(rand(0, 4)))], kind: "blade", life: [0.22, 0.28], size: [16, 5], stretch: 3.2, alpha: 0.8, speed: [r * 3.7, r * 4.2], angle: [a + Math.PI, a + Math.PI], align: true });
  }
};

/** A caustic sparkle: two crossed slivers and a soft flash. */
const glint = (layer: Layer, at: Pt, p: Palette, size: number, rot = 0, life = 0.36, tint = 0xffffff): void => {
  for (let i = 0; i < 2; i++) emit(layer, at, { color: [p.core, tint], kind: "blade", size: [size * 0.5, size * 0.16], stretch: i === 0 ? 5 : 3.4, rotation: rot + (i * Math.PI) / 2, life: [life, life], alpha: 1 });
  flash(layer, at, [p.core], size * 0.4, size * 0.9, life * 0.7, 0.8);
};

/** Small glints scattered around `at`: crystal dust catching the light. */
const glintDust = (layer: Layer, at: Pt, p: Palette, n: number, spread: number, size = 12): void => {
  for (let i = 0; i < n; i++) glint(layer, { x: at.x + rand(-spread, spread), y: at.y + rand(-spread, spread) }, p, size * rand(0.6, 1.2), rand(0, 1.5), rand(0.3, 0.55), spec(i));
};

/** An expanding hexagon of light: the facets of the lens opening on impact. Runs in the background. */
const facetBurst = (layer: Layer, at: Pt, p: Palette, k: number, secs = 0.42): void => {
  const c = canvas(layer);
  const rot = rand(0, 1);
  void over(layer, secs, (t) => {
    c.g.clear();
    const e = ease.out(t);
    const a = 1 - t;
    const r = (14 + 62 * e) * k;
    const inner = hexPts(at, r * 0.55, rot + TAU / 12 + t * 0.5);
    const outer = hexPts(at, r, rot + t * 0.35);
    for (let i = 0; i < 6; i++) stroke(c.g, inner[i], outer[i], 1.2, p.accent, 0.55 * a);
    loop(c.g, outer, 1.8, p.core, 0.95 * a);
    loop(c.g, hexPts(at, r * 1.09, rot + t * 0.35), 1, SPEC[0], 0.32 * a);
    loop(c.g, hexPts(at, r * 0.92, rot + t * 0.35), 1, SPEC[3], 0.32 * a);
    loop(c.g, inner, 1.2, p.accent, 0.6 * a);
  }).then(c.done);
};

/** Caustic impact: white core, a six-spoke star with a spectral edge, echo rings, an opening hexagon, glint dust. */
const prismImpact = (layer: Layer, at: Pt, p: Palette, k = 1, from?: Pt): void => {
  emit(layer, at, { color: [p.core], kind: "glow", life: [0.2, 0.2], size: [50 * k, 150 * k], alpha: 1 });
  emit(layer, at, { color: [p.main], kind: "glow", life: [0.38, 0.38], size: [100 * k, 210 * k], alpha: 0.55 });
  ring(layer, at, [p.accent], 20, 150 * k, 0.3, 0.9);
  ring(layer, at, [SPEC[0]], 14, 172 * k, 0.38, 0.3);
  ring(layer, at, [SPEC[3]], 10, 128 * k, 0.34, 0.3);
  const rot = rand(0, 1);
  for (let i = 0; i < 3; i++) {
    const r0 = rot + (i * Math.PI) / 3;
    emit(layer, at, { color: [p.core], kind: "blade", size: [18 * k, 6 * k], stretch: 5.5, rotation: r0, life: [0.38, 0.38], alpha: 1 });
    emit(layer, at, { color: [spec(i)], kind: "blade", size: [18 * k, 7 * k], stretch: 5.5, rotation: r0 + 0.07, life: [0.4, 0.4], alpha: 0.32 });
    emit(layer, at, { color: [spec(i + 2)], kind: "blade", size: [18 * k, 7 * k], stretch: 5.5, rotation: r0 - 0.07, life: [0.4, 0.4], alpha: 0.32 });
  }
  facetBurst(layer, at, p, k);
  glintDust(layer, at, p, Math.round(3 + 3 * k), 34 * k, 12);
  void burst(layer, at, Math.round(10 * k), { color: p.dust ?? [p.accent, p.main, 0xffffff], kind: "dot", life: [0.4, 0.7], size: [6, 1], alpha: 0.9, speed: [20, 110], drag: 1.3, gravity: 50, angle: [UP - 1.2, UP + 1.2] });
  if (from) {
    const back = angleOf(at, from);
    sparks(layer, at, Math.round(6 * k), [p.core, p.accent], [160, 380], { angle: [back - 1, back + 1], size: [14, 3], life: [0.18, 0.3] });
  }
};

/** A silk streak along recent points (oldest first): hazy body, bright core, faint spectral edges. */
const silk = (g: Graphics, pts: Pt[], w: number, p: Palette, a: number, ph = 0): void => {
  if (pts.length < 2 || a <= 0.01) return;
  const side = (d: number): Pt[] =>
    pts.map((q, i) => {
      const o = pts[Math.max(0, i - 1)];
      const n = pts[Math.min(pts.length - 1, i + 1)];
      const ang = Math.atan2(n.y - o.y, n.x - o.x);
      return { x: q.x - Math.sin(ang) * d, y: q.y + Math.cos(ang) * d };
    });
  taper(g, side(w * 0.6), 0, w * 0.22, col(spec(ph), 0.22 * a));
  taper(g, side(-w * 0.6), 0, w * 0.22, col(spec(ph + 3), 0.22 * a));
  taper(g, pts, 0, w * 1.7, col(p.main, 0.26 * a));
  taper(g, pts, 0, w, col(p.accent, 0.55 * a));
  taper(g, pts, 0, w * 0.34, col(p.core, 0.95 * a));
};

// ---- a shard that is born from a lens, waits on a dashed aim line, and flies ----

interface Volley {
  /** Where its guide ray comes from (the lens). */
  src: Pt;
  /** Where the shard crystallises and waits. */
  rest: Pt;
  to: Pt;
  build: number;
  hold: number;
  fly: number;
  len: number;
  wid: number;
  bow: number;
  /** Guide ray width. */
  ray: number;
  /** Radius of the landing mark on the ground (0: none). */
  mark: number;
  ph: number;
}

/** Plays one shard: build (guide ray, then the crystal), hold (it waits), fly (silk trail). Calls `land` on contact. */
const volleyShard = async (layer: Layer, p: Palette, v: Volley, land: () => void): Promise<void> => {
  const body = canvas(layer, false);
  const light = canvas(layer);
  const dir0 = angleOf(v.rest, v.to);
  const ground = shift(v.to, 0, -50);
  const drawRest = (guide: number, grow: number, bob: number, aim: number, fade: number, spin: number): void => {
    body.g.clear();
    light.g.clear();
    const at = shift(v.rest, 0, bob);
    if (guide > 0) fringeRay(light.g, v.src, mix(v.src, at, ease.out(guide)), p, v.ray, 0.9 * fade, v.ph);
    if (aim > 0) {
      const nd = 12;
      for (let k = 0; k < nd; k++) {
        const t0 = k / nd;
        if (t0 > aim) break;
        stroke(light.g, mix(at, v.to, t0), mix(at, v.to, Math.min(t0 + 0.5 / nd, aim)), 1.4, p.core, 0.4 * fade);
      }
    }
    if (v.mark > 0 && aim > 0) {
      const rr = v.mark * ease.out(aim);
      loop(light.g, hexPts(ground, rr, spin, 0.4), 1.6, p.accent, 0.7 * aim * fade);
      loop(light.g, hexPts(ground, rr * 0.55, -spin, 0.4), 1.2, p.core, 0.6 * aim * fade);
    }
    if (grow > 0) {
      const s = ease.out(grow);
      orb(light.g, at, p, v.wid * 1.5 * s, 0.7 * fade);
      cut(body.g, at, dir0, v.len * s, v.wid * s, p, 1);
    }
  };
  await over(layer, v.build, (t) => drawRest(seg01(t, 0, 0.5), seg01(t, 0.35, 1), 0, seg01(t, 0.3, 1), 1, t * 2));
  glint(layer, v.rest, p, v.wid * 1.4, dir0, 0.4, spec(v.ph));
  if (v.hold > 0.01) await over(layer, v.hold, (t) => drawRest(1, 1, Math.sin((t * v.hold + v.ph) * 6) * 3, 1, 1, 2 + t * v.hold * 2));
  // fly
  const pts: Pt[] = [];
  let prev = v.rest;
  await over(layer, v.fly, (t) => {
    const u = t * t;
    const pt = arcPt(v.rest, v.to, v.bow, u);
    const dir = Math.hypot(pt.x - prev.x, pt.y - prev.y) > 0.01 ? angleOf(prev, pt) : dir0;
    prev = pt;
    pts.push(pt);
    if (pts.length > 26) pts.shift();
    const f = 1 - seg01(t, 0, 0.35);
    drawRest(f > 0 ? 1 : 0, 0, 0, f, f, 3);
    silk(light.g, pts, v.wid * 0.9, p, 1, v.ph);
    orb(light.g, pt, p, v.wid * 1.5, 0.75);
    cut(body.g, pt, dir, v.len, v.wid, p, 1);
    if (Math.random() < 0.35) glint(layer, polar(pt, dir + Math.PI, rand(0, v.len * 0.8)), p, 7, rand(0, 1.5), 0.28, spec(Math.floor(rand(0, 4))));
  });
  body.g.clear();
  land();
  void over(layer, 0.34, (t) => {
    light.g.clear();
    silk(light.g, pts.slice(Math.floor(t * pts.length * 0.9)), v.wid * 0.9, p, 1 - t, v.ph);
  }).then(() => {
    body.done();
    light.done();
  });
};

/** Gathers light into a lens over `secs` and returns it (not yet released). */
const gatherLens = async (layer: Layer, at: Pt, p: Palette, secs: number, R: number, spin: number, inflowK = 1): Promise<Lens> => {
  const lens = makeLens(layer, p, R);
  ring(layer, at, [p.accent], R * 6, R * 1.4, secs, 0.5);
  flash(layer, at, [p.deep], R * 2, R * 4, secs, 0.5, false);
  await over(layer, secs, (t) => {
    lens.set(at, ease.out(Math.min(1, t * 1.25)), t * spin, 1, t * t);
    inflow(layer, at, R * 2.6, p, Math.round((1 + t * 3) * inflowK));
  });
  flash(layer, at, [p.core], R * 1.2, R * 3, 0.16, 1);
  return lens;
};

/** Holds a lens for `secs`, fading it over the last `fadeSecs`, then removes it. Background. */
const holdLens = (layer: Layer, lens: Lens, at: Pt, secs: number, fadeSecs: number, rot0: number, spin: number): void => {
  void over(layer, secs, (t) => {
    const f = clamp01((t * secs - (secs - fadeSecs)) / fadeSecs);
    lens.set(at, 1 - 0.3 * f, rot0 + spin * t * secs, 1 - f, (1 - t) * 0.4);
  }).then(lens.done);
};

// ---- the installed effects ----

const install = (): void => {
  // ---- basic: lens at her hand, one fringed beam ----
  registerSkillVfx(basicKey("lirien"), async (ctx) => {
    const hops = hopsOf(ctx);
    const p = ctx.palette;
    for (let i = 0; i < hops.length; i++) {
      const h = hops[i];
      const at = shift(h.from, 0, 40);
      const lens = await gatherLens(ctx.layer, at, p, i === 0 ? 0.42 : 0.24, 16, 4);
      const beam = canvas(ctx.layer);
      const dir = angleOf(at, h.to);
      await over(ctx.layer, 0.22, (t) => {
        const head = mix(at, h.to, ease.out(t));
        beam.g.clear();
        fringeRay(beam.g, at, head, p, 15, 1, i);
        orb(beam.g, head, p, 13, 0.9);
        lens.set(at, 1 + 0.2 * (1 - t), 4 + t * 2, 1, 1 - t);
        glint(ctx.layer, polar(head, dir + Math.PI, rand(0, 40)), p, 5, rand(0, 1.5), 0.2, spec(i));
      });
      prismImpact(ctx.layer, h.to, p, 0.62, at);
      ctx.onBeat?.(i);
      // aftermath: beam thins out, lens folds away
      void over(ctx.layer, 0.3, (t) => {
        beam.g.clear();
        fringeRay(beam.g, at, h.to, p, 15 * (1 - t * 0.8), 1 - t, i);
        lens.set(at, 1 - t, 6 + t * 2, 1 - t);
      }).then(() => {
        beam.done();
        lens.done();
      });
      if (i === hops.length - 1) await wait(ctx.layer, 0.28);
    }
  });

  // ---- P: a prism catches a line of light above the hit enemy and splits it onto him ----
  registerSkillVfx(skillKey("lirien", "p"), async (ctx) => {
    const hops = hopsOf(ctx);
    const p = ctx.palette;
    await Promise.all(
      hops.map(async (h, i) => {
        await wait(ctx.layer, i * 0.2);
        const at = shift(h.to, 44, 84);
        const body = canvas(ctx.layer, false);
        const light = canvas(ctx.layer);
        const top = shift(at, -30, 170);
        const prism = (t: number, a = 1): void => {
          const s = ease.out(seg01(t, 0, 0.85));
          if (s <= 0) return;
          orb(light.g, at, p, 34 * s, 0.55 * a);
          cut(body.g, at, UP + t * 2.6, 56 * s, 24 * s, p, a);
          const v = hexPts(at, 36 * s, t * 3.2);
          loop(light.g, v, 1.2, p.accent, 0.6 * a);
          loop(light.g, hexPts(at, 38 * s, t * 3.2), 1, spec(i), 0.28 * a);
        };
        // build: a thin line of light descends and the prism crystallises where it ends
        await over(ctx.layer, 0.42, (t) => {
          body.g.clear();
          light.g.clear();
          prism(t);
          const g = seg01(t, 0.25, 1);
          if (g > 0) stroke(light.g, top, mix(top, at, ease.out(g)), 1.6, p.core, 0.6 * g);
          if (t < 0.7) inflow(ctx.layer, at, 70, p, 1);
        });
        // refract: three fringed rays fan from the prism onto the enemy
        const fan = [-0.22, 0, 0.22];
        const dirT = angleOf(at, h.to);
        await over(ctx.layer, 0.1, (t) => {
          body.g.clear();
          light.g.clear();
          prism(1);
          orb(light.g, at, p, 40 + 20 * t, 0.7);
          for (let k = 0; k < 3; k++) {
            const end = polar(at, dirT + fan[k], 92 * (k === 1 ? 1.0 : 0.95));
            fringeRay(light.g, at, mix(at, end, ease.out(t)), p, k === 1 ? 11 : 7, 0.9, k + i);
          }
        });
        const hit = { x: h.to.x, y: h.to.y };
        flash(ctx.layer, hit, [p.core], 40, 120, 0.16, 0.9);
        ring(ctx.layer, hit, [p.accent], 16, 100, 0.26, 0.8);
        glintDust(ctx.layer, hit, p, 5, 30, 12);
        ctx.onBeat?.(i);
        // shatter: the prism breaks into its facets and glint dust
        facetBurst(ctx.layer, at, p, 0.8, 0.34);
        glintDust(ctx.layer, at, p, 7, 34, 14);
        void burst(ctx.layer, at, 12, { color: p.dust ?? [p.accent, p.main, 0xffffff], kind: "dot", life: [0.3, 0.5], size: [6, 1], alpha: 0.9, speed: [30, 120], drag: 1.4, gravity: -60 });
        await over(ctx.layer, 0.28, (t) => {
          body.g.clear();
          light.g.clear();
          prism(1 + t * 0.2, (1 - t) * (1 - t));
          for (let k = 0; k < 3; k++) fringeRay(light.g, at, polar(at, dirT + fan[k], 92), p, k === 1 ? 11 : 7, (1 - t) * 0.9, k + i);
        });
        body.done();
        light.done();
      }),
    );
  });

  // ---- Q: a big lens, one shard per hop fanned around it, launched one after another on silk ----
  registerSkillVfx(skillKey("lirien", "q"), async (ctx) => {
    const hops = hopsOf(ctx);
    const p = ctx.palette;
    const n = hops.length;
    const lp = shift(ctx.from, 0, 96);
    const lens = await gatherLens(ctx.layer, lp, p, 0.55, 26, 5);
    const gap = 0.2;
    const build = 0.35;
    const fly = 0.3;
    holdLens(ctx.layer, lens, lp, build + (n - 1) * gap + 0.15, 0.3, 5, 2);
    const aimTo = hops[0] ? angleOf(lp, hops[0].to) : UP;
    await Promise.all(
      hops.map((h, i) => {
        const ang = aimTo + (i - (n - 1) / 2) * 0.5;
        const own = Math.hypot(h.from.x - ctx.from.x, h.from.y - ctx.from.y) < 6;
        const rest = own ? polar(lp, ang, 54) : shift(h.from, 0, 40);
        const v: Volley = { src: own ? lp : rest, rest, to: h.to, build, hold: i * gap, fly, len: 74, wid: 16, bow: (i - (n - 1) / 2) * -34, ray: 9, mark: 0, ph: i };
        return volleyShard(ctx.layer, p, v, () => {
          prismImpact(ctx.layer, h.to, p, 0.85, rest);
          ctx.onBeat?.(i);
        });
      }),
    );
    await wait(ctx.layer, 0.24);
  });

  // ---- E: a hexagon of light on the ground, six spires, panes of lens glass, a sweeping sheen ----
  registerSkillVfx(skillKey("lirien", "e"), async (ctx) => {
    const hops = hopsOf(ctx);
    const p = ctx.palette;
    const list: Hop[] = hops.length ? hops : [{ from: ctx.from, to: ctx.from, kind: "shield" }];
    await Promise.all(
      list.map(async (h, i) => {
        const at = h.to;
        const feet = shift(at, 0, -58);
        const rnd = seeded(at.x * 7 + at.y + 3);
        const N = 6;
        const sp = Array.from({ length: N }, (_, k) => {
          const a = (k * TAU) / N + 0.52;
          return { base: { x: feet.x + Math.cos(a) * 100, y: feet.y + Math.sin(a) * 36 }, h: 84 + rnd() * 30, lean: Math.cos(a) * 0.14, w: 22 + rnd() * 5, a };
        });
        const order = [...sp].sort((a, b) => b.base.y - a.base.y);
        const body = canvas(ctx.layer, false);
        const light = canvas(ctx.layer);
        const topOf = (s: (typeof sp)[number], g: number): Pt => ({ x: s.base.x + Math.sin(-s.lean) * s.h * g, y: s.base.y + Math.cos(s.lean) * s.h * g });
        const draw = (A: number, B: number, fade: number, sheen: number): void => {
          body.g.clear();
          light.g.clear();
          // ground: a hexagon of light drawn corner by corner, the two triangles of a star inside it
          const per = A * N;
          for (let k = 0; k < N; k++) {
            const f = clamp01(per - k);
            if (f <= 0) break;
            const a = sp[k].base;
            const b = sp[(k + 1) % N].base;
            const e = mix(a, b, f);
            stroke(light.g, a, e, 1.8, p.core, 0.85 * fade);
            stroke(light.g, shift(a, 0, 2.5), shift(e, 0, 2.5), 1, SPEC[0], 0.25 * fade);
            stroke(light.g, shift(a, 0, -2.5), shift(e, 0, -2.5), 1, SPEC[3], 0.25 * fade);
            const c = sp[(k + 2) % N].base;
            stroke(light.g, a, mix(a, c, f), 1, p.accent, 0.45 * fade);
          }
          for (let k = 0; k < N; k++) if (per > k) orb(light.g, sp[k].base, p, 9 + Math.sin(A * 9 + k) * 2, 0.8 * fade);
          // spires and the glass between them
          const gs = sp.map((s, k) => ease.out(seg01(B, k * 0.07, 0.6 + k * 0.07)));
          for (const s of order) {
            const k = sp.indexOf(s);
            const g = gs[k];
            if (g <= 0) continue;
            const t = topOf(s, g);
            const c = mix(s.base, t, 0.5);
            orb(light.g, c, p, s.w * 1.5, 0.35 * fade);
            cut(body.g, c, UP - s.lean, s.h * g, s.w * Math.min(1, g + 0.2), p, 0.9 * fade);
          }
          for (let k = 0; k < N; k++) {
            const j = (k + 1) % N;
            const g = Math.min(gs[k], gs[j]);
            if (g <= 0) continue;
            const a0 = sp[k].base;
            const b0 = sp[j].base;
            const a1 = topOf(sp[k], g);
            const b1 = topOf(sp[j], g);
            fillPoly(light.g, [a0, b0, b1, a1], p.main, 0.1 * fade);
            fillPoly(light.g, [a0, b0, mix(b0, b1, 0.5), mix(a0, a1, 0.5)], p.accent, 0.05 * fade);
            stroke(light.g, a1, b1, 1.6, p.core, 0.9 * fade);
            stroke(light.g, shift(a1, 0, 2.5), shift(b1, 0, 2.5), 1, spec(k), 0.28 * fade);
            stroke(light.g, shift(a1, 0, -2.5), shift(b1, 0, -2.5), 1, spec(k + 3), 0.28 * fade);
            stroke(light.g, a0, b1, 1, p.accent, 0.25 * fade * g);
            // the sheen: a bright slanted line sliding across the pane
            const s = sheen - k * 0.1;
            if (s > 0 && s < 1) stroke(light.g, mix(a0, b0, s), mix(a1, b1, clamp01(s + 0.12)), 2, p.core, 0.7 * Math.sin(s * Math.PI) * fade);
          }
        };
        // build-up: light flows to the ground and draws the hexagon
        const gatherStream = over(ctx.layer, 0.8, (t) => inflow(ctx.layer, feet, 130, p, Math.round(1 + t * 2)));
        await over(ctx.layer, 0.8, (t) => draw(ease.out(t), 0, 1, 0));
        await gatherStream;
        flash(ctx.layer, feet, [p.core], 40, 200, 0.2, 0.7);
        // rise: spires grow, glass fills in
        await over(ctx.layer, 0.8, (t) => {
          draw(1, t, 1, 0);
          if (Math.random() < 0.5) glint(ctx.layer, topOf(sp[Math.floor(rand(0, N))], t), p, 9, rand(0, 1.5), 0.3, spec(Math.floor(rand(0, 4))));
        });
        // closing: the ward completes and the shield lands
        flash(ctx.layer, at, [p.core], 60, 220, 0.2, 0.8);
        ring(ctx.layer, at, [p.accent], 190, 60, 0.3, 0.9);
        ring(ctx.layer, at, [SPEC[0]], 205, 70, 0.34, 0.25);
        ring(ctx.layer, at, [SPEC[3]], 175, 52, 0.3, 0.25);
        facetBurst(ctx.layer, at, p, 1.5, 0.45);
        ctx.onBeat?.(i);
        // aftermath: the sheen sweeps, then the ward breaks into glint dust (background)
        const hold = 0.55;
        const dissolve = 0.45;
        void over(ctx.layer, hold + dissolve, (t) => {
          const e = t * (hold + dissolve);
          const f = e < hold ? 1 : 1 - (e - hold) / dissolve;
          draw(1, 1, f * f, e / hold);
          if (e > hold && Math.random() < 0.6) glint(ctx.layer, topOf(sp[Math.floor(rand(0, N))], 1), p, 10, rand(0, 1.5), 0.4, spec(Math.floor(rand(0, 4))));
        }).then(() => {
          for (const s of sp) {
            glintDust(ctx.layer, topOf(s, 1), p, 2, 16, 12);
            void burst(ctx.layer, topOf(s, 0.6), 4, { color: p.dust ?? [p.accent, p.main, 0xffffff], kind: "dot", life: [0.4, 0.8], size: [6, 1], alpha: 0.9, speed: [20, 90], drag: 1.2, gravity: 40, angle: [UP - 1, UP + 1] });
          }
          flash(ctx.layer, at, [p.accent], 120, 200, 0.4, 0.4);
          body.done();
          light.done();
        });
        await wait(ctx.layer, 0.3);
      }),
    );
  });

  // ---- reflect: the ward catches the hit in a lens, refracts it with a kink, sends it back on silk ----
  registerSkillVfx(
    "lirien_reflect",
    async (ctx) => {
      const h = ctx.hops?.[0];
      const at = h?.from ?? ctx.from;
      const back = h?.to ?? ctx.to[0] ?? ctx.from;
      const p = ctx.palette;
      const lp = shift(at, 0, 30);
      // catch: a lens opens where the hit lands
      const lens = makeLens(ctx.layer, p, 32);
      ring(ctx.layer, lp, [p.accent], 170, 50, 0.4, 0.6);
      await over(ctx.layer, 0.42, (t) => {
        lens.set(lp, ease.out(Math.min(1, t * 1.6)), t * 5, 1, Math.sin(t * Math.PI));
        inflow(ctx.layer, lp, 80, p, 2);
      });
      // refract: the lens flares and the light leaves it along a sharp kink toward the caster
      flash(ctx.layer, lp, [p.core], 50, 190, 0.2, 1);
      facetBurst(ctx.layer, lp, p, 0.9, 0.36);
      const kink = arcPt(lp, back, 80, 0.5);
      const path = (u: number): Pt => (u < 0.5 ? mix(lp, kink, u * 2) : mix(kink, back, (u - 0.5) * 2));
      const trail = canvas(ctx.layer);
      const head = canvas(ctx.layer);
      const pts: Pt[] = [];
      const lensFade = over(ctx.layer, 0.3, (t) => lens.set(lp, 1 - 0.3 * t, 5 + t * 3, 1 - t, 0)).then(lens.done);
      await over(ctx.layer, 0.4, (t) => {
        const u = ease.inOut(t);
        const pt = path(u);
        pts.push(pt);
        if (pts.length > 24) pts.shift();
        trail.g.clear();
        head.g.clear();
        silk(trail.g, pts, 12, p, 1, 1);
        orb(head.g, pt, p, 20, 0.85);
        if (u > 0.47 && u < 0.56) glint(ctx.layer, kink, p, 26, 0.5, 0.35, spec(1));
      });
      head.g.clear();
      prismImpact(ctx.layer, back, p, 1.1, kink);
      ctx.onBeat?.(0);
      void over(ctx.layer, 0.3, (t) => {
        trail.g.clear();
        silk(trail.g, pts.slice(Math.floor(t * pts.length * 0.9)), 12, p, 1 - t, 1);
      }).then(() => {
        trail.done();
        head.done();
      });
      await lensFade;
      await wait(ctx.layer, 0.1);
    },
    "Phản chiêu (E)",
  );

  // ---- R: a huge lens, rays refract up into the sky, one big shard per enemy falls on a slanted line ----
  registerSkillVfx(skillKey("lirien", "r"), async (ctx) => {
    const hops = hopsOf(ctx);
    const p = ctx.palette;
    const k = ctx.power;
    const n = hops.length;
    const lp = shift(ctx.from, 0, 124);
    const lens = await gatherLens(ctx.layer, lp, p, 1.0, 44, 4, 2);
    // refract: rays shoot up from the lens, a big shard crystallises at the end of each
    const build = 0.6;
    const gap = 0.18;
    const fly = 0.36;
    holdLens(ctx.layer, lens, lp, build + (n - 1) * gap + 0.2, 0.4, 4, 3);
    flash(ctx.layer, lp, [p.core], 90, 280, 0.3, 1);
    ring(ctx.layer, lp, [p.accent], 40, 330, 0.5, 0.8);
    ring(ctx.layer, lp, [SPEC[0]], 40, 345, 0.58, 0.25);
    await Promise.all(
      hops.map((h, i) => {
        const sky = { x: h.to.x + 70, y: Math.min(h.to.y + 330, 500) };
        const v: Volley = { src: lp, rest: sky, to: h.to, build, hold: i * gap, fly, len: 124, wid: 34, bow: 0, ray: 20, mark: 54, ph: i };
        return volleyShard(ctx.layer, p, v, () => {
          prismImpact(ctx.layer, h.to, p, k * 0.8, sky);
          groundWave(ctx.layer, shift(h.to, 0, -50), p, 130, 0.45);
          emit(ctx.layer, shift(h.to, 0, -50), { color: [SPEC[3]], kind: "ring", life: [0.5, 0.5], size: [20, 190], alpha: 0.28 });
          ctx.onBeat?.(i);
        });
      }),
    );
    await wait(ctx.layer, 0.3);
  });
};

defineVariant("lirien-v4", "lirien", "Prism Light: pha lê là thấu kính, ánh sáng tụ lại, khúc xạ thành tia sạch có viền cầu vồng rất nhạt, lấp lánh caustic khi chạm", install);
