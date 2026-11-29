// VFX variant lirien-v5, direction "HEAVY POWER": crystals have weight. Every blow is wound up, falls with an accelerating
// crash, and leaves a shockwave along the ground, cracks of light that spread from the impact, and crystal debris that
// falls with gravity. The effect layer node (never the board) shakes a few px on big hits. Shapes stay flat cel crystals.
// Icons: Q = three long shards with silk trails (spires rise at her feet, then each launches), E = crystal ward wall
// (a ring of spires slams up around the protected unit), R = slanted volley of big shards (a crown of crystal above her
// calls them, they fall one after the other), P = prism shatter over the hit enemy.
//
// Timing (nominal, before the 0.6 speed): basic ~0.95 s, P ~0.8 s, Q 1.6-2.2 s, E 1.3 s to the ward closing (the ward
// holds and crumbles in the background until 2.0 s), R ~2.0-2.7 s.
import type { Graphics, Node } from "cc";
import { angleOf, burst, clamp, ease, emit, fly, flash, mix, over, polar, rand, ring, shift, star, straight, TAU, UP, wait } from "../helpers";
import { aura, canvas, charge, col, groundWave, impact, orb, softBeam } from "../kit";
import { reflectBack } from "../motifs";
import { registerSkillVfx, basicKey, skillKey } from "../registry";
import { polyline, seeded, taper } from "../shape";
import type { Hop, Palette, Pt, VfxCtx } from "../types";
import { defineVariant } from "./index";

const KEY_REFLECT = "lirien_reflect";

/** The hops to play: the engine's, else one damage hop per target. */
const hopsOf = (ctx: VfxCtx): Hop[] => ctx.hops ?? (ctx.to.length ? ctx.to : [ctx.from]).map((to) => ({ from: ctx.from, to, kind: "damage" as const }));

// ---- weight: layer shake ----

const shakes = new WeakMap<Node, { base: Pt & { z: number }; n: number }>();

/** Shakes the effect layer node (never the board) by up to `amp` px, dying out over `secs`; overlapping shakes share one base. */
const shake = (layer: Node, amp: number, secs: number): void => {
  let st = shakes.get(layer);
  if (!st || st.n <= 0) {
    const p = layer.position;
    st = { base: { x: p.x, y: p.y, z: p.z }, n: 0 };
    shakes.set(layer, st);
  }
  const s = st;
  s.n++;
  void over(layer, secs, (t) => {
    const k = amp * (1 - t) * (1 - t);
    layer.setPosition(s.base.x + (Math.random() * 2 - 1) * k, s.base.y + (Math.random() * 2 - 1) * k * 0.8, s.base.z);
  }).then(() => {
    s.n--;
    if (s.n <= 0) layer.setPosition(s.base.x, s.base.y, s.base.z);
  });
};

// ---- shapes ----

/** A flat cel crystal pointing along `dir`: dark body, main body, light facet, white core edge. Opaque layer. */
const drawShard = (g: Graphics, c: Pt, dir: number, len: number, wid: number, p: Palette, a = 1): void => {
  len = Math.max(1, len);
  wid = Math.max(1, wid);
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

interface Pose {
  c: Pt;
  dir: number;
  len: number;
  wid: number;
}

/** Draws one crystal in a pose that changes over `secs` (growing, turning, pulling back); motes gather into it if asked. */
const shardPose = async (layer: Node, p: Palette, secs: number, pose: (t: number) => Pose, gather = false): Promise<void> => {
  const body = canvas(layer, false);
  const light = canvas(layer);
  await over(layer, secs, (t) => {
    const s = pose(t);
    body.g.clear();
    light.g.clear();
    orb(light.g, s.c, p, s.wid * (1.3 + 0.6 * t), 0.8);
    drawShard(body.g, s.c, s.dir, s.len, s.wid, p);
    if (gather) {
      for (let i = 0; i < 2; i++) {
        const a = rand(0, TAU);
        const r = 80 * rand(0.8, 1.4);
        emit(layer, polar(s.c, a, r), { color: [p.accent, p.core, p.main], kind: "dot", life: [0.14, 0.18], size: [7, 2], alpha: 1, speed: [r * 6, r * 7], angle: [a + Math.PI, a + Math.PI] });
      }
    }
  });
  body.done();
  light.done();
};

/** Flies one heavy crystal a -> b, accelerating (it falls, it does not glide) with a haze tail and silk ribbons. Resolves on contact. */
const flyShard = async (layer: Node, a: Pt, b: Pt, p: Palette, secs: number, len: number, wid: number, silk: boolean): Promise<void> => {
  const body = canvas(layer, false);
  const light = canvas(layer);
  const hist: Pt[] = [];
  await fly(layer, straight(a, b), secs, (pt, _t, dir) => {
    hist.push(pt);
    if (hist.length > 18) hist.shift();
    body.g.clear();
    light.g.clear();
    if (hist.length > 1) {
      softBeam(light.g, hist[0], pt, p, wid * 1.5, 0.45);
      taper(light.g, hist, 0, wid * 0.9, col(p.accent, 0.5));
      taper(light.g, hist.slice(-9), 0, wid * 0.4, col(p.core, 0.8));
      if (silk) {
        const nx = -Math.sin(dir);
        const ny = Math.cos(dir);
        for (const sgn of [-1, 1]) {
          const w = hist.map((q, j) => {
            const f = j / (hist.length - 1);
            const o = sgn * wid * 0.55 * f + Math.sin(j * 0.8 + sgn) * 6 * f;
            return { x: q.x + nx * o, y: q.y + ny * o };
          });
          taper(light.g, w, 0, 4, col(p.accent, 0.7));
        }
      }
    }
    orb(light.g, pt, p, wid * 1.4, 0.8);
    drawShard(body.g, pt, dir, len, wid, p);
    emit(layer, pt, { color: [p.accent, p.core], kind: "dot", life: [0.2, 0.36], size: [6, 1], alpha: 0.9, speed: [10, 60], drag: 2 });
  });
  body.done();
  light.done();
};

/** Cracks of light spreading over the ground from `at` (flattened), holding, then fading over `secs`. */
const cracks = (layer: Node, at: Pt, p: Palette, n: number, reach: number, secs: number, seed: number): void => {
  const STEPS = 7;
  const rnd = seeded(seed);
  const lines: Pt[][] = [];
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * TAU + (rnd() - 0.5) * 0.7;
    const len = reach * (0.55 + rnd() * 0.45);
    const pts: Pt[] = [at];
    for (let j = 1; j <= STEPS; j++) pts.push(polar(at, a0 + (rnd() - 0.5) * 0.55, (len * j) / STEPS, 0.5));
    lines.push(pts);
  }
  const c = canvas(layer);
  void over(layer, secs, (t) => {
    c.g.clear();
    const f = ease.out(Math.min(1, t / 0.22)) * STEPS;
    const fade = t < 0.45 ? 1 : Math.max(0, 1 - (t - 0.45) / 0.55);
    const whole = Math.min(STEPS, Math.floor(f));
    for (const pts of lines) {
      const part = pts.slice(0, whole + 1);
      if (whole < STEPS) part.push(mix(pts[whole], pts[whole + 1], f - whole));
      for (const [w, cc, aa] of [
        [7, p.main, 0.28],
        [3, p.accent, 0.8],
        [1.5, p.core, 1],
      ] as const)
        polyline(c.g, part, w, col(cc, aa * fade));
    }
  }).then(() => c.done());
};

/** Crystal debris thrown up that falls back with gravity: solid cel chunks plus bright bits. */
const debris = (layer: Node, at: Pt, p: Palette, n: number, k = 1): void => {
  void burst(layer, at, n, { color: [p.deep, p.main, p.accent], kind: "blade", additive: false, life: [0.55, 1.0], size: [26 * k, 12 * k], alpha: 1, speed: [160, 480 * k], angle: [UP - 1.0, UP + 1.0], gravity: -1500, drag: 0.25, spin: [-10, 10], stretch: 1.1, spread: 14 });
  void burst(layer, at, n, { color: [p.core, p.accent], kind: "blade", life: [0.4, 0.7], size: [16 * k, 4], alpha: 1, speed: [200, 520 * k], angle: [UP - 1.1, UP + 1.1], gravity: -1500, drag: 0.25, spin: [-12, 12], stretch: 1.6 });
};

/** The ground part of a crash: two shock waves, cracks of light, debris, and a short layer shake. */
const crash = (layer: Node, at: Pt, p: Palette, k: number, amp: number): void => {
  const ground = shift(at, 0, -50);
  groundWave(layer, ground, p, 130 * k, 0.5);
  void wait(layer, 0.09).then(() => groundWave(layer, ground, p, 190 * k, 0.6, 0.4));
  cracks(layer, ground, p, 6 + Math.round(k * 3), 120 * k, 0.95, at.x * 3 + at.y);
  debris(layer, at, p, Math.round(8 * k), k);
  shake(layer, amp, 0.28);
};

/** A full blow: the standard impact plus the crash. */
const slam = (layer: Node, at: Pt, p: Palette, k: number, from: Pt, amp: number): void => {
  impact(layer, at, p, k, from);
  crash(layer, at, p, k, amp);
};

// ---- basic: wind up, hurl, crash ----

const basic = async (ctx: VfxCtx): Promise<void> => {
  const hops = hopsOf(ctx);
  const p = ctx.palette;
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    const dir = angleOf(h.from, h.to);
    const hand = shift(h.from, 22, 44);
    groundWave(ctx.layer, shift(h.from, 0, -50), p, 70, 0.4);
    // the shard grows in her hand, then draws back a little before the throw
    await shardPose(
      ctx.layer,
      p,
      0.4,
      (t) => {
        const e = ease.out(t);
        const pull = t > 0.75 ? ((t - 0.75) / 0.25) * 16 : 0;
        return { c: polar(hand, dir + Math.PI, pull), dir, len: 78 * e, wid: 24 * e };
      },
      true,
    );
    const start = polar(hand, dir + Math.PI, 16);
    await flyShard(ctx.layer, start, h.to, p, 0.24, 78, 24, false);
    slam(ctx.layer, h.to, p, 0.85, start, 3);
    ctx.onBeat?.(i);
  }
  await wait(ctx.layer, 0.3);
};

// ---- P: a prism forms over the enemy, flares, shatters and falls ----

const passive = async (ctx: VfxCtx): Promise<void> => {
  const hops = hopsOf(ctx);
  const p = ctx.palette;
  const s = hops.length > 1 ? 0.7 : 1;
  for (let i = 0; i < hops.length; i++) {
    const to = hops[i].to;
    const at = shift(to, 0, 80);
    ring(ctx.layer, at, [p.accent], 150, 30, 0.3 * s, 0.8);
    await shardPose(
      ctx.layer,
      p,
      0.42 * s,
      (t) => {
        const e = ease.out(t);
        return { c: at, dir: UP + (1 - e) * 5, len: 70 * e, wid: 28 * e };
      },
      true,
    );
    // flare: light lines out of the prism, then it breaks
    flash(ctx.layer, at, [p.core], 60, 170, 0.2, 1);
    star(ctx.layer, at, 130, [p.core, p.accent], 0.22, 0.3);
    await wait(ctx.layer, 0.07 * s);
    ring(ctx.layer, at, [p.accent], 30, 150, 0.3, 0.9);
    debris(ctx.layer, at, p, 12, 1);
    groundWave(ctx.layer, shift(to, 0, -50), p, 120, 0.5);
    cracks(ctx.layer, shift(to, 0, -50), p, 6, 110, 0.9, to.x * 5 + to.y);
    shake(ctx.layer, 3.5, 0.25);
    ctx.onBeat?.(i);
  }
  await wait(ctx.layer, 0.25);
};

// ---- Q: spires rise at her feet, then one launches per hop ----

const shardBolt = async (ctx: VfxCtx): Promise<void> => {
  const hops = hopsOf(ctx);
  const p = ctx.palette;
  const layer = ctx.layer;
  const n = hops.length;
  const m = Math.max(3, n);
  const build = 1.05 - 0.15 * Math.min(3, n);
  const lean = (angleOf(ctx.from, hops[0].to) - UP) * 0.3;
  const spires = Array.from({ length: m }, (_, j) => {
    const x = (j - (m - 1) / 2) * 62;
    return { x: ctx.from.x + x, y: ctx.from.y - 62 + (j % 2) * 14, h: 120, w: 30, t0: 0.05 + j * 0.12, landed: false, gone: false };
  });
  let closed = false;
  let fade = 0;
  const body = canvas(layer, false);
  const light = canvas(layer);
  const total = build + n * 0.5 + 0.6;
  void over(layer, total, (t) => {
    if (closed) return;
    const tm = t * total;
    body.g.clear();
    light.g.clear();
    const tremble = tm > 0.45 ? Math.sin(tm * 60) * 1.4 * Math.min(1, (tm - 0.45) / 0.3) : 0;
    for (const s of spires) {
      const g = clamp((tm - s.t0) / 0.2, 0, 1);
      if (g <= 0 || s.gone) continue;
      const base = { x: s.x, y: s.y };
      if (!s.landed && g >= 1) {
        s.landed = true;
        groundWave(layer, shift(base, 0, -6), p, 80, 0.4);
        debris(layer, base, p, 4, 0.7);
        flash(layer, base, [p.core], 30, 100, 0.14, 0.9);
        shake(layer, 2.4, 0.2);
      }
      const e = 1 - (1 - g) ** 3;
      const len = s.h * e * (1 - fade);
      const c = { x: base.x + tremble, y: base.y + len / 2 };
      orb(light.g, c, p, s.w * 1.3, (0.35 + 0.35 * Math.min(1, tm / build)) * (1 - fade));
      drawShard(body.g, c, UP + lean, len, s.w * (0.6 + 0.4 * e), p, 1 - fade);
    }
  }).then(() => {
    body.done();
    light.done();
  });
  cracks(layer, shift(ctx.from, 0, -56), p, 8, 150, 1.4, ctx.from.x * 3 + 1);
  await wait(layer, build - 0.3);
  await charge(layer, shift(ctx.from, 0, 20), p, 0.3, 80);
  for (let i = 0; i < n; i++) {
    const h = hops[i];
    const sp = spires[i];
    const aim = angleOf({ x: sp.x, y: sp.y + sp.h / 2 }, h.to);
    const c0 = { x: sp.x, y: sp.y + sp.h / 2 };
    sp.gone = true;
    // it turns toward the enemy and draws back, then goes
    await shardPose(layer, p, 0.1, (t) => ({ c: polar(c0, aim + Math.PI, 16 * t), dir: UP + lean + (aim - UP - lean) * ease.out(t), len: 120, wid: 30 }));
    const start = polar(c0, aim + Math.PI, 16);
    await flyShard(layer, start, h.to, p, 0.28, 130, 30, true);
    slam(layer, h.to, p, 1, start, 5);
    ctx.onBeat?.(i);
    if (i < n - 1) await wait(layer, 0.06);
  }
  // the spires that were not needed crumble
  for (const sp of spires) if (!sp.gone) debris(layer, { x: sp.x, y: sp.y + sp.h / 2 }, p, 4, 0.7);
  closed = true;
  body.g.clear();
  light.g.clear();
  await wait(layer, 0.3);
};

// ---- E: a ring of crystal spires slams up around the protected unit ----

const wardAt = (ctx: VfxCtx, at: Pt, beat: () => void): Promise<void> =>
  new Promise<void>((resolve) => {
    const p = ctx.palette;
    const layer = ctx.layer;
    const feet = shift(at, 0, -62);
    const rnd = seeded(at.x * 7 + at.y);
    const N = 8;
    const spires = Array.from({ length: N }, (_, i) => {
      const a = (i / N) * TAU + 0.3;
      const x = Math.cos(a) * 84;
      const y = Math.sin(a) * 32;
      const front = y < 0;
      return { x, y, h: (front ? 54 : 78) + rnd() * 34, lean: (rnd() - 0.5) * 0.35 - x * 0.0016, w: (front ? 22 : 28) + rnd() * 6, t0: 0, landed: false };
    });
    spires.sort((a, b) => b.y - a.y);
    spires.forEach((s, i) => (s.t0 = 0.45 + i * 0.07));
    const tb = 0.45 + (N - 1) * 0.07 + 0.14;
    const T = 2.0;
    let beaten = false;
    let crumbled = false;
    cracks(layer, feet, p, 9, 120, 1.3, at.x * 11 + at.y);
    const body = canvas(layer, false);
    const light = canvas(layer);
    void over(layer, T, (t) => {
      const tm = t * T;
      body.g.clear();
      light.g.clear();
      // the rune ring under the unit swells while the spires are called
      const rune = ease.out(clamp(tm / 0.45, 0, 1)) * (tm > 1.62 ? 1 - (tm - 1.62) / 0.38 : 1);
      if (rune > 0) {
        for (const [w, cc, aa] of [
          [6, p.main, 0.3],
          [2.5, p.accent, 0.85],
        ] as const) {
          light.g.lineWidth = w;
          light.g.strokeColor = col(cc, aa * rune);
          light.g.ellipse(feet.x, feet.y, 90 * rune, 34 * rune);
          light.g.stroke();
        }
      }
      const cf = tm > 1.62 ? Math.min(1, (tm - 1.62) / 0.38) : 0;
      const pulse = tm > tb ? 0.6 + 0.25 * Math.sin((tm - tb) * 9) : 0.5;
      for (const s of spires) {
        const g = clamp((tm - s.t0) / 0.14, 0, 1);
        if (g <= 0) continue;
        const base = shift(feet, s.x, s.y);
        if (!s.landed && g >= 1) {
          s.landed = true;
          groundWave(layer, base, p, 70, 0.4);
          debris(layer, base, p, 3, 0.6);
          flash(layer, base, [p.core], 30, 90, 0.14, 0.9);
          shake(layer, 2.2, 0.18);
        }
        const e = 1 - (1 - g) ** 3;
        const h = s.h * e * (1 - cf * 0.3);
        const c = { x: base.x, y: base.y + h / 2 - cf * 14 };
        orb(light.g, c, p, s.w * 1.2, pulse * (1 - cf) * 0.7);
        drawShard(body.g, c, UP + s.lean, h, s.w * (0.6 + 0.4 * e), p, 0.92 * (1 - cf));
      }
      if (!beaten && tm >= tb) {
        beaten = true;
        // the wall closes: a ring shrinking onto the unit (shield), a white flare, a heavy thud
        ring(layer, at, [p.accent], 240, 80, 0.34, 0.9);
        flash(layer, at, [p.core], 60, 180, 0.2, 0.8);
        shake(layer, 5, 0.3);
        beat();
        resolve();
      }
      if (!crumbled && tm >= 1.62) {
        crumbled = true;
        for (const s of spires) debris(layer, shift(feet, s.x, s.y + 20), p, 2, 0.6);
        aura(layer, at, p, 0.7);
      }
    }).then(() => {
      body.done();
      light.done();
    });
  });

const ward = async (ctx: VfxCtx): Promise<void> => {
  const hops = hopsOf(ctx);
  const p = ctx.palette;
  void charge(ctx.layer, shift(ctx.from, 0, 30), p, 0.38, 80);
  const groups = new Map<string, { at: Pt; idx: number[] }>();
  hops.forEach((h, i) => {
    const key = `${Math.round(h.to.x)},${Math.round(h.to.y)}`;
    const g = groups.get(key) ?? { at: h.to, idx: [] };
    g.idx.push(i);
    groups.set(key, g);
  });
  await Promise.all([...groups.values()].map((g) => wardAt(ctx, g.at, () => g.idx.forEach((i) => ctx.onBeat?.(i)))));
  await wait(ctx.layer, 0.3);
};

// ---- reflect: the ward throws the blow back ----

const reflect = async (ctx: VfxCtx): Promise<void> => {
  const h = ctx.hops?.[0];
  const at = h?.from ?? ctx.from;
  const back = h?.to ?? ctx.to[0] ?? ctx.from;
  const p = ctx.palette;
  const dir = angleOf(at, back);
  // a mirror crystal erupts at the warded unit, facing the attacker, and cracks the ground
  const mirror = polar(at, dir, 28);
  cracks(ctx.layer, shift(at, 0, -50), p, 6, 100, 0.8, at.x * 13 + at.y);
  shake(ctx.layer, 3, 0.2);
  await shardPose(ctx.layer, p, 0.22, (t) => {
    const e = ease.out(t);
    return { c: mirror, dir, len: 96 * e, wid: 34 * e };
  });
  flash(ctx.layer, at, [p.core], 50, 150, 0.16, 1);
  await reflectBack(ctx.layer, at, back, p, 1.5);
  crash(ctx.layer, back, p, 1.1, 5);
  ctx.onBeat?.(0);
  await wait(ctx.layer, 0.3);
};

// ---- R: a crown of crystal calls the volley, the shards fall one after the other ----

const shardfall = async (ctx: VfxCtx): Promise<void> => {
  const hops = hopsOf(ctx);
  const p = ctx.palette;
  const layer = ctx.layer;
  const k = ctx.power;
  const n = hops.length;
  const gap = clamp(0.9 / Math.max(1, n), 0.12, 0.26);
  const GATHER = 1.4;
  const fall = n < 3 ? 0.36 : 0.3;
  const feet = shift(ctx.from, 0, -56);
  const src = shift(ctx.from, 0, 50);
  const crown = { x: ctx.from.x + 90, y: 430 };
  const T = GATHER + gap * (n - 1) + 0.45;
  const landed: number[] = hops.map(() => -1);
  const body = canvas(layer, false);
  const light = canvas(layer);
  let tm = 0;
  let launched = false;
  void over(layer, T, (t) => {
    tm = t * T;
    body.g.clear();
    light.g.clear();
    const e = ease.out(clamp(tm / 1.0, 0, 1));
    const out = tm > T - 0.25 ? (T - tm) / 0.25 : 1;
    // a thin line of light from her up to the crown, motes riding it
    softBeam(light.g, src, crown, p, 18 * e, 0.6 * e * out);
    if (tm < GATHER + 0.2) {
      const q = mix(src, crown, Math.random());
      emit(layer, q, { color: [p.core, p.accent], kind: "dot", life: [0.3, 0.5], size: [7, 2], alpha: 1, speed: [120, 260], angle: [UP - 0.15, UP + 0.15] });
    }
    // the crown: one big crystal turning slowly, four small ones orbiting it
    const pulse = tm > 1.0 ? 0.15 * Math.sin(tm * 22) : 0;
    orb(light.g, crown, p, 120 * e * (1 + pulse) * out, 0.85);
    drawShard(body.g, crown, UP + Math.sin(tm * 2) * 0.12, 170 * e, 58 * e, p, out);
    for (let j = 0; j < 4; j++) {
      const a = tm * 2.5 + (j / 4) * TAU;
      const c = polar(crown, a, 98 * e, 0.45);
      drawShard(body.g, c, UP + Math.cos(a) * 0.4, 56 * e, 18 * e, p, out);
    }
    // marks on the ground where each shard will land
    hops.forEach((h, i) => {
      const gr = ease.out(clamp((tm - 0.2) / 0.8, 0, 1));
      const hit = landed[i] >= 0 ? clamp(1 - (tm - landed[i]) / 0.25, 0, 1) : 1;
      if (gr * hit <= 0) return;
      const at = shift(h.to, 0, -50);
      for (const [w, cc, aa] of [
        [6, p.main, 0.3],
        [2.5, p.accent, 0.9],
      ] as const) {
        light.g.lineWidth = w;
        light.g.strokeColor = col(cc, aa * gr * hit);
        light.g.ellipse(at.x, at.y, 74 * gr, 29 * gr);
        light.g.stroke();
      }
      light.g.lineWidth = 2;
      light.g.strokeColor = col(p.core, 0.9 * gr * hit);
      for (let q = 0; q < 4; q++) {
        const a = (q / 4) * TAU + tm * 1.5;
        const i0 = polar(at, a, 52 * gr, 0.4);
        const i1 = polar(at, a, 86 * gr, 0.4);
        light.g.moveTo(i0.x, i0.y);
        light.g.lineTo(i1.x, i1.y);
        light.g.stroke();
      }
    });
    if (!launched && tm >= GATHER) {
      launched = true;
      flash(layer, crown, [p.core], 120, 360, 0.3, 1);
      ring(layer, crown, [p.accent], 60, 300, 0.4, 0.9);
      shake(layer, 4, 0.3);
    }
  }).then(() => {
    body.done();
    light.done();
  });
  // under her: a wide sigil, cracks, a low rumble
  groundWave(layer, feet, p, 220, 1.0);
  cracks(layer, feet, p, 8, 160, 1.5, ctx.from.x * 5 + 3);
  shake(layer, 2, 0.5);
  await wait(layer, GATHER - 0.5);
  await charge(layer, src, p, 0.45, 100);
  await wait(layer, 0.05);
  await Promise.all(
    hops.map(async (h, i) => {
      await wait(layer, i * gap);
      const start = shift(crown, (i - (n - 1) / 2) * 34, -10);
      await flyShard(layer, start, h.to, p, fall, 190, 54, true);
      landed[i] = tm;
      slam(layer, h.to, p, k * 0.95, start, 6.5);
      if (i === n - 1) {
        // the last crash: the whole enemy line rings
        const mid = ctx.rows.foe[2] ?? h.to;
        shake(layer, 10, 0.55);
        groundWave(layer, shift(mid, 0, -50), p, 330, 0.7, 0.35);
        ring(layer, mid, [p.accent], 80, 340, 0.5, 0.8);
        flash(layer, mid, [p.core], 100, 300, 0.25, 0.6);
      }
      ctx.onBeat?.(i);
    }),
  );
  await wait(layer, 0.3);
};

const install = (): void => {
  registerSkillVfx(basicKey("lirien"), basic);
  registerSkillVfx(skillKey("lirien", "p"), passive);
  registerSkillVfx(skillKey("lirien", "q"), shardBolt);
  registerSkillVfx(skillKey("lirien", "e"), ward);
  registerSkillVfx(skillKey("lirien", "r"), shardfall);
  registerSkillVfx(KEY_REFLECT, reflect, "Phản chiêu (E)");
};

defineVariant("lirien-v5", "lirien", "Sức nặng: pha lê khổng lồ lao xuống, sóng chấn dọc mặt đất, vết nứt ánh sáng lan ra, mảnh vỡ rơi theo trọng lực, lớp hiệu ứng rung nhẹ; R là khoảnh khắc tối thượng", install);
