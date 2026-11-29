// VFX of Brannoch, the Woodcutter: "Cinematic" like Lirien (docs/VFX.md), in the material of a forest: the axe is NEVER drawn,
// only its trail (a tapered cel ribbon: dark body, green-gold body, near-white core, thin blood-red rim), plus what the cut
// throws up: flat ochre wood chips and splinters, falling leaves, red sap-blood drops and the V-shaped Notch carved into wood.
// No circles: light is crossed glints, beams and edge lines; hits are cuts, not blasts.
// Art: art/brannoch/final/ (card + 4 icons), palette forest green / ochre / red beard.
//
// basic_brannoch : icon = none (plain chop). One short crescent trail across the target, a few chips and drops. ~0.55 s.
// brannoch_p     : icon p-deep-notch (axe buried in a log, V cut bleeding). A V Notch is carved into the target stroke by stroke,
//                  fills with red and drips. Also the bleed tick (damage hop on the carrier): same carve, one beat. ~0.7 s.
// brannoch_q     : icon q-felling-arc (big green-gold crescent swirl, leaves, blood spray). One wide crescent across the opposite
//                  foe with leaves swirling in it; the hit cuts a Notch; then sap-blood is drawn out of the Notches
//                  back into Brannoch (the heal hop). Hops in engine order: damage, then heal. ~1.4 s.
// brannoch_e     : icon e-timber-hook (hook swing, roots and earth). A long gold-green trail flies out, curls once around the
//                  foe (the hook), bites, then speed streaks drag toward the lane facing Brannoch (the pull itself and the root
//                  status are drawn by the caller). ~1.3 s.
// brannoch_r     : icon r-last-fell (overhead fell, golden flames, splintered trunk). Leaves and light gather, a rising backswing,
//                  a thin guide line marks the foe, then one huge overhead trail drops through it: split of light, a fan of big
//                  splinters, gold flames, a deep red Notch. One hit. ~1.9 s.
//
// onBeat(i) fires on the frame the cut lands (damage) or the sap reaches Brannoch (heal), one per hop. Nothing draws a status.
import type { Graphics } from "cc";
import { aim, angleOf, bent, burst, clamp, dist, ease, emit, fly, lerp, mix, over, polar, rand, rise, settle, shift, sparks, straight, tint, TAU, UP, vortex, wait } from "../helpers";
import type { Path } from "../helpers";
import { canvas, col } from "../kit";
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import { polyline } from "../shape";
import type { Hop, Palette, Pt, VfxCtx } from "../types";

type Layer = VfxCtx["layer"];

/** The hops to play: the engine's, else one damage hop per target (the caster itself when there is none). */
const hopsOf = (ctx: VfxCtx): Hop[] => ctx.hops ?? (ctx.to.length ? ctx.to : [ctx.from]).map((to) => ({ from: ctx.from, to, kind: "damage" as const }));
/** Direction of a hop (toward the enemy when it starts on the target). */
const dirOf = (ctx: VfxCtx, h: Hop): number => (dist(h.from, h.to) > 20 ? angleOf(h.from, h.to) : aim(ctx));
const ramp = (v: number, a: number, b: number): number => clamp((v - a) / (b - a), 0, 1);
const wood = (p: Palette): number => p.dust?.[0] ?? 0xc8913a;
const leafCols = (p: Palette): number[] => [p.main, p.dust?.[1] ?? 0x6fa84a, tint(p.main, wood(p), 0.5)];
const arcPath = (c: Pt, r: number, a0: number, a1: number): Path => (u) => polar(c, lerp(a0, a1, u), r);

// ---- flat shapes ----

const fillPoly = (g: Graphics, pts: Pt[], color: number, alpha: number): void => {
  if (alpha <= 0.01 || pts.length < 3) return;
  g.fillColor = col(color, alpha);
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  g.close();
  g.fill();
};
const line = (g: Graphics, a: Pt, b: Pt, w: number, color: number, alpha: number): void => {
  if (alpha <= 0.01) return;
  g.lineWidth = w;
  g.strokeColor = col(color, alpha);
  g.moveTo(a.x, a.y);
  g.lineTo(b.x, b.y);
  g.stroke();
};
/** A 4-point twinkle (long thin cross). */
const glint4 = (g: Graphics, c: Pt, r: number, rot: number, color: number, alpha: number): void => {
  if (r < 0.5 || alpha <= 0.01) return;
  const pts: Pt[] = [];
  for (let i = 0; i < 8; i++) pts.push(polar(c, rot + (i * TAU) / 8, i % 2 === 0 ? r : r * 0.13));
  fillPoly(g, pts, color, alpha);
};
const quad = (c: Pt, rot: number, w: number, h: number): Pt[] => {
  const cs = Math.cos(rot);
  const sn = Math.sin(rot);
  return [[-w, -h], [w, -h], [w, h], [-w, h]].map(([u, v]) => ({ x: c.x + cs * u - sn * v, y: c.y + sn * u + cs * v }));
};

/** A tapered band along `pts` (thin tail, full head, blunt end), one flat colour. */
const band = (g: Graphics, pts: Pt[], w: number, color: number, alpha: number): void => {
  if (alpha <= 0.01 || pts.length < 3 || w < 0.4) return;
  const n = pts.length;
  const L: Pt[] = [];
  const R: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const pr = i / (n - 1);
    const half = Math.max(0.3, (w * pr ** 0.8 * (1 - 0.75 * pr ** 9)) / 2);
    const q = pts[Math.min(n - 1, i + 1)];
    const o = pts[Math.max(0, i - 1)];
    const d = Math.atan2(q.y - o.y, q.x - o.x);
    L.push({ x: pts[i].x - Math.sin(d) * half, y: pts[i].y + Math.cos(d) * half });
    R.push({ x: pts[i].x + Math.sin(d) * half, y: pts[i].y - Math.cos(d) * half });
  }
  fillPoly(g, [...L, ...R.reverse()], color, alpha);
};

const sample = (path: Path, u0: number, u1: number, n = 22): Pt[] => Array.from({ length: n + 1 }, (_, i) => path(lerp(u0, u1, i / n)));

/** The trail of the axe: dark body, green-gold body, light core band, soft haze, near-white core line, thin red rim. */
const ribbon = (body: Graphics, glow: Graphics, path: Path, u0: number, u1: number, w: number, p: Palette, a: number): void => {
  if (u1 - u0 < 0.01 || a <= 0.01) return;
  const pts = sample(path, u0, u1);
  band(body, pts, w, p.deep, 0.8 * a);
  band(body, pts, w * 0.7, p.main, 0.95 * a);
  band(body, pts, w * 0.4, tint(p.main, p.core, 0.6), 0.95 * a);
  band(glow, pts, w * 1.9, p.main, 0.18 * a);
  band(glow, pts, Math.max(1.6, w * 0.13), p.core, 0.95 * a);
  const edge = pts.map((q, i) => {
    const o = pts[Math.max(0, i - 1)];
    const r = pts[Math.min(pts.length - 1, i + 1)];
    const d = Math.atan2(r.y - o.y, r.x - o.x);
    const pr = i / (pts.length - 1);
    const h = w * 0.42 * pr ** 0.8 * (1 - 0.75 * pr ** 9);
    return { x: q.x - Math.sin(d) * h, y: q.y + Math.cos(d) * h };
  });
  polyline(body, edge, 1, col(p.accent, 0.75 * a));
};

interface SwingOpts {
  tail?: number;
  alpha?: number;
  /** Called every frame with the head position while it travels. */
  onHead?: (head: Pt, dir: number) => void;
}

/**
 * Runs a trail along `path`: the head travels in `secs`, then the trail drains away over `fade` s in the background. Resolves when
 * the head arrives (the contact frame).
 */
const swing = (layer: Layer, path: Path, secs: number, fade: number, w: number, p: Palette, o: SwingOpts = {}): Promise<void> => {
  const body = canvas(layer, false);
  const glow = canvas(layer, true);
  const tail = o.tail ?? 0.55;
  const total = secs + fade;
  let arrive!: () => void;
  const contact = new Promise<void>((r) => (arrive = r));
  let arrived = false;
  void over(layer, total, (k) => {
    const time = k * total;
    const hu = ramp(time, 0, secs);
    const u1 = hu ** 1.5;
    const drain = ramp(time, secs, total);
    const u0 = hu < 1 ? Math.max(0, u1 - tail) : lerp(Math.max(0, 1 - tail), 1, drain);
    const a = (o.alpha ?? 1) * (1 - drain * 0.9);
    body.g.clear();
    glow.g.clear();
    ribbon(body.g, glow.g, path, u0, u1, w, p, a);
    if (hu < 1 && u1 > 0.05) {
      const head = path(u1);
      glint4(glow.g, head, 9 + w * 0.5, time * 5, p.core, 0.9 * a);
      o.onHead?.(head, angleOf(path(Math.max(0, u1 - 0.03)), head));
    }
    if (hu >= 1 && !arrived) {
      arrived = true;
      arrive();
    }
  }).then(() => {
    body.done();
    glow.done();
    arrive();
  });
  return contact;
};

// ---- debris: wood chips, splinters, leaves, blood drops (flat cel shapes, simulated without state) ----

interface Piece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  spin: number;
  s: number;
  kind: "chip" | "splinter" | "leaf" | "drop";
  c: number;
  life: number;
  delay?: number;
  grav?: number;
  seed: number;
}

const piece = (kind: Piece["kind"], at: Pt, ang: number, speed: number, s: number, c: number, life: number, extra: Partial<Piece> = {}): Piece => ({
  x: at.x, y: at.y, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, rot: rand(0, TAU), spin: rand(-12, 12), s, kind, c, life, seed: rand(0, 100), ...extra,
});

const drawPiece = (g: Graphics, q: Piece, time: number, p: Palette): void => {
  const t = time - (q.delay ?? 0);
  if (t <= 0 || t >= q.life) return;
  const k = q.kind === "drop" ? 0.8 : q.kind === "leaf" ? 2.8 : 2;
  const grav = q.grav ?? (q.kind === "leaf" ? -90 : -900);
  const f = (1 - Math.exp(-k * t)) / k;
  const flutter = q.kind === "leaf" ? Math.sin(t * 7 + q.seed) * 7 : 0;
  const c = { x: q.x + q.vx * f + flutter, y: q.y + q.vy * f + 0.5 * grav * t * t };
  const a = Math.min(1, (q.life - t) / (q.life * 0.3));
  const rot = q.rot + q.spin * t;
  if (q.kind === "chip") {
    fillPoly(g, quad(c, rot, q.s, q.s * 0.5), tint(q.c, p.deep, 0.45), a);
    fillPoly(g, quad(shift(c, Math.cos(rot + UP) * -q.s * 0.2, Math.sin(rot + UP) * -q.s * 0.2), rot, q.s * 0.9, q.s * 0.2), tint(q.c, p.core, 0.45), a);
  } else if (q.kind === "splinter") {
    const tip = polar(c, rot, q.s);
    const tail = polar(c, rot + Math.PI, q.s * 0.7);
    const w = q.s * 0.17;
    const a1 = polar(tail, rot + UP, w);
    const b1 = polar(tail, rot - UP, w);
    fillPoly(g, [tip, a1, b1], tint(q.c, p.deep, 0.35), a);
    fillPoly(g, [tip, a1, polar(c, rot + UP, w * 0.2)], tint(q.c, p.core, 0.5), a);
  } else if (q.kind === "leaf") {
    const pts = [polar(c, rot, q.s), polar(c, rot + 0.55, q.s * 0.55), polar(c, rot + Math.PI, q.s * 0.7), polar(c, rot - 0.55, q.s * 0.55)];
    fillPoly(g, pts, q.c, a);
    line(g, pts[0], pts[2], 0.7, p.core, 0.5 * a);
  } else {
    const e = Math.exp(-k * t);
    const dir = Math.atan2(q.vy * e + grav * t, q.vx * e);
    const r = q.s * 0.5;
    fillPoly(g, [polar(c, dir + UP, r), polar(c, dir + Math.PI, q.s * 2.2), polar(c, dir - UP, r)], q.c, a);
    g.fillColor = col(q.c, a);
    g.circle(c.x, c.y, r);
    g.fill();
    g.fillColor = col(p.core, 0.8 * a);
    g.circle(c.x + r * 0.25, c.y + r * 0.3, r * 0.3);
    g.fill();
  }
};

/** Throws the pieces; runs in the background for `secs`. */
const spray = (layer: Layer, pieces: Piece[], secs: number, p: Palette): void => {
  const c = canvas(layer, false);
  void over(layer, secs, (k) => {
    c.g.clear();
    for (const q of pieces) drawPiece(c.g, q, k * secs, p);
  }).then(() => c.done());
};

/** What a cut throws up: chips and splinters out, blood along the swing, a few leaves. */
const woodHit = (layer: Layer, at: Pt, dir: number, p: Palette, k: number): void => {
  const back = dir + Math.PI;
  const ps: Piece[] = [];
  const sq = Math.sqrt(k);
  for (let i = 0; i < Math.round(7 * k); i++) ps.push(piece("chip", at, back + rand(-1.5, 1.5), rand(160, 380) * sq, rand(5, 9) * sq, wood(p), rand(0.45, 0.75)));
  for (let i = 0; i < Math.round(4 * k); i++) ps.push(piece("splinter", at, back + rand(-1, 1), rand(300, 520) * sq, rand(20, 36) * sq, wood(p), rand(0.35, 0.6)));
  for (let i = 0; i < Math.round(8 * k); i++) ps.push(piece("drop", at, dir + rand(-0.8, 0.8), rand(200, 420) * sq, rand(3, 5.5), p.accent, rand(0.5, 0.8)));
  for (let i = 0; i < 3; i++) ps.push(piece("leaf", at, rand(0, TAU), rand(60, 160), rand(8, 13), leafCols(p)[i % 3], rand(0.7, 1), { spin: rand(-4, 4) }));
  spray(layer, ps, 1, p);
  sparks(layer, at, Math.round(6 * k), [p.core, wood(p)], [200, 420 * sq], { angle: [back - 1, back + 1] });
  const c = canvas(layer, true);
  void over(layer, 0.24, (t) => {
    c.g.clear();
    const a = 1 - ramp(t, 0.15, 1);
    const len = 40 * k * (0.4 + 0.6 * ease.out(ramp(t, 0, 0.3)));
    glint4(c.g, at, len, dir + 0.8, p.core, a);
    glint4(c.g, shift(at, 0, 8), len * 0.55, dir - 0.5, p.accent, 0.8 * a);
    band(c.g, [polar(at, back, len * 1.5), at, polar(at, dir, len * 1.5)], 11 * k, p.main, 0.35 * a);
    line(c.g, polar(at, back, len * 1.3), polar(at, dir, len * 1.3), 1.4, p.core, 0.9 * a);
  }).then(() => c.done());
};

/**
 * A V Notch carved into the target, arm by arm: the left cut, the right cut, then the wedge fills red, drips and fades.
 * Resolves when the carve is finished (the drip lingers in the background).
 */
const carveNotch = (layer: Layer, at: Pt, p: Palette, size: number, secs: number, hold = 0.35, rot = 0): Promise<void> => {
  const body = canvas(layer, false);
  const glow = canvas(layer, true);
  const total = secs + hold;
  let carved!: () => void;
  const done = new Promise<void>((r) => (carved = r));
  let flagged = false;
  const T = (u: number, v: number): Pt => ({ x: at.x + Math.cos(rot) * u * size - Math.sin(rot) * v * size, y: at.y + Math.sin(rot) * u * size + Math.cos(rot) * v * size });
  const A = T(-0.9, 0.75);
  const B = T(0.9, 0.75);
  const apex = T(0, -0.55);
  void over(layer, total, (k) => {
    const time = k * total;
    const t = ramp(time, 0, secs);
    const a = 1 - ramp(time, secs + hold * 0.55, total);
    body.g.clear();
    glow.g.clear();
    const s1 = ease.out(ramp(t, 0, 0.4));
    const s2 = ease.out(ramp(t, 0.3, 0.7));
    const fill = ease.out(ramp(t, 0.6, 1));
    const e1 = mix(A, apex, s1);
    const e2 = mix(B, apex, s2);
    line(body.g, A, e1, 3.4, p.deep, 0.9 * a);
    line(body.g, B, e2, 3.4, p.deep, 0.9 * a);
    line(glow.g, A, e1, 1.2, p.core, 0.95 * a);
    line(glow.g, B, e2, 1.2, p.core, 0.95 * a);
    if (s1 < 1) glint4(glow.g, e1, 7, time * 9, p.core, a);
    else if (s2 < 1) glint4(glow.g, e2, 7, time * 9, p.core, a);
    if (fill > 0) {
      fillPoly(body.g, [A, B, apex], p.deep, 0.9 * fill * a);
      fillPoly(body.g, [mix(A, apex, 0.25), mix(B, apex, 0.25), mix(apex, mix(A, B, 0.5), 0.12)], p.accent, 0.95 * fill * a);
      const dripLen = size * 1.3 * ease.out(ramp(time, secs * 0.8, secs + hold));
      const tip = shift(apex, 0, -dripLen);
      line(body.g, shift(apex, 0, 1), tip, 2.4, p.accent, a);
      if (dripLen > 2) {
        body.g.fillColor = col(p.accent, a);
        body.g.circle(tip.x, tip.y, 2.8);
        body.g.fill();
        body.g.fillColor = col(p.core, 0.8 * a);
        body.g.circle(tip.x + 0.8, tip.y + 0.8, 0.9);
        body.g.fill();
      }
    }
    if (t >= 1 && !flagged) {
      flagged = true;
      carved();
    }
  }).then(() => {
    body.done();
    glow.done();
    carved();
  });
  return done;
};

/** A thin vertical cut of light (the felled line) at `at`, `h` tall, which fades by itself. */
const cutLine = (layer: Layer, at: Pt, h: number, w: number, p: Palette, secs: number, peak: number): void => {
  const c = canvas(layer, true);
  void over(layer, secs, (t) => {
    c.g.clear();
    const a = Math.min(ramp(t, 0, 0.12), 1 - ramp(t, 0.3, 1)) * peak;
    const a0 = shift(at, 0, h / 2);
    const b0 = shift(at, 0, -h / 2);
    band(c.g, [a0, at, b0], w * 2, p.main, 0.22 * a);
    line(c.g, a0, b0, Math.max(1.2, w * 0.18), p.core, a);
    line(c.g, shift(a0, 2, -h * 0.1), shift(b0, 2, h * 0.1), 0.8, p.accent, 0.7 * a);
  }).then(() => c.done());
};

/** Sap-blood motes pulled from `src` into `dst`, then rising green-gold: the heal drawn out of the Notches. */
const drawSap = async (layer: Layer, src: Pt | undefined, dst: Pt, p: Palette): Promise<void> => {
  if (src && dist(src, dst) > 20) {
    const flights: Promise<void>[] = [];
    for (let j = 0; j < 11; j++) {
      const bow = rand(-50, 50);
      flights.push(
        wait(layer, j * 0.022).then(() =>
          fly(layer, bent(src, dst, bow), 0.3, (pt, t) => emit(layer, pt, { color: [tint(p.accent, p.main, ease.in(t))], kind: "dot", life: [0.12, 0.2], size: [8, 2], alpha: 1, speed: [0, 12] }), ease.inOut),
        ),
      );
    }
    await Promise.all(flights);
  }
  void rise(layer, dst, 70, 0.4, 45, [p.core, p.main, leafCols(p)[1]], { life: [0.45, 0.8] });
  const ps: Piece[] = [];
  for (let i = 0; i < 5; i++) ps.push(piece("leaf", shift(dst, rand(-30, 30), rand(-30, 0)), UP + rand(-0.4, 0.4), rand(40, 90), rand(7, 11), leafCols(p)[i % 3], rand(0.6, 0.9), { grav: 130 }));
  spray(layer, ps, 1, p);
  const c = canvas(layer, true);
  void over(layer, 0.45, (t) => {
    c.g.clear();
    const a = Math.min(ramp(t, 0, 0.2), 1 - ramp(t, 0.4, 1)) * 0.8;
    band(c.g, [shift(dst, 0, -80), dst, shift(dst, 0, 100)], 52, p.main, 0.2 * a);
    line(c.g, shift(dst, 0, -70), shift(dst, 0, 95), 1.2, p.core, 0.8 * a);
  }).then(() => c.done());
};

// ---- basic: a short chop ----

registerSkillVfx(basicKey("brannoch"), async (ctx) => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    const d = dirOf(ctx, h);
    const flip = i % 2 === 0 ? 1 : -1;
    const cc = polar(h.to, d + Math.PI, 70);
    await swing(ctx.layer, arcPath(cc, 70, d + 0.9 * flip, d - 0.9 * flip), 0.13, 0.12, 13, p, { tail: 0.7, alpha: 0.9 });
    woodHit(ctx.layer, h.to, d, p, 0.6);
    ctx.onBeat?.(i);
  }
  await settle(ctx.layer, 0.3);
});

// ---- P: the Notch carved ----

registerSkillVfx(skillKey("brannoch", "p"), async (ctx) => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const at = hops[i].to;
    const d = dirOf(ctx, hops[i]);
    const ps: Piece[] = [];
    for (let j = 0; j < 4; j++) ps.push(piece("chip", at, UP + rand(-1.4, 1.4), rand(120, 260), rand(4, 7), wood(p), rand(0.4, 0.6)));
    for (let j = 0; j < 4; j++) ps.push(piece("drop", at, UP + rand(-0.9, 0.9), rand(120, 260), rand(3, 5), p.accent, rand(0.45, 0.7)));
    await carveNotch(ctx.layer, at, p, 24, 0.3, 0.4, rand(-0.2, 0.2));
    spray(ctx.layer, ps, 0.8, p);
    sparks(ctx.layer, at, 4, [p.core, wood(p)], [140, 300], { angle: [d + Math.PI - 1, d + Math.PI + 1] });
    ctx.onBeat?.(i);
  }
  await settle(ctx.layer, 0.3);
});

// ---- Q: Felling Arc ----

registerSkillVfx(skillKey("brannoch", "q"), async (ctx) => {
  const p = ctx.palette;
  const layer = ctx.layer;
  const hops = hopsOf(ctx);
  let lastFoe: Pt | undefined;
  let first = true;
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    if (h.kind === "heal") {
      await drawSap(layer, lastFoe, h.to, p);
      ctx.onBeat?.(i);
      continue;
    }
    const d = dirOf(ctx, h);
    if (first) {
      // anticipation: leaves pulled in, a short backswing trail
      void vortex(layer, h.from, 70, 0.18, 70, leafCols(p).concat(p.core));
      void swing(layer, arcPath(h.from, 56, d + 2.7, d + 0.9), 0.18, 0.1, 10, p, { tail: 0.5, alpha: 0.7 });
      await wait(layer, 0.2);
      first = false;
    }
    const R = 115;
    const cc = polar(h.to, d + Math.PI, R);
    const leaves: Piece[] = [];
    let n = 0;
    await swing(layer, arcPath(cc, R, d + 1.2, d - 1.2), 0.26, 0.3, 28, p, {
      tail: 0.6,
      onHead: (head, dir) => {
        if (n++ % 2) return;
        leaves.push(piece("leaf", head, dir + (n % 4 ? 1 : -1) * UP, rand(30, 120), rand(9, 15), leafCols(p)[n % 3], rand(0.6, 1), { spin: rand(-6, 6) }));
      },
    });
    spray(layer, leaves, 1, p);
    woodHit(layer, h.to, d, p, 1);
    void carveNotch(layer, shift(h.to, 26, -4), p, 15, 0.25, 0.3, 0.1);
    void carveNotch(layer, shift(h.to, -26, 6), p, 13, 0.25, 0.3, -0.12);
    ctx.onBeat?.(i);
    lastFoe = h.to;
  }
  await settle(layer, 0.3);
});

// ---- E: Timber Hook ----

registerSkillVfx(skillKey("brannoch", "e"), async (ctx) => {
  const p = ctx.palette;
  const layer = ctx.layer;
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    const d = dirOf(ctx, h);
    void vortex(layer, h.from, 70, 0.2, 70, leafCols(p).concat(p.core));
    void swing(layer, arcPath(h.from, 60, d + 2.7, d + 0.9), 0.2, 0.1, 11, p, { tail: 0.5, alpha: 0.7 });
    await wait(layer, 0.22);
    const dust: Piece[] = [];
    let n = 0;
    await swing(layer, bent(h.from, h.to, (h.to.x >= h.from.x ? -1 : 1) * 70), 0.3, 0.3, 22, p, {
      tail: 0.6,
      onHead: (head, dir) => {
        if (n++ % 3) return;
        dust.push(piece("leaf", head, dir + (n % 2 ? UP : -UP), rand(30, 90), rand(8, 12), leafCols(p)[n % 3], rand(0.5, 0.9), { spin: rand(-6, 6) }));
      },
    });
    spray(layer, dust, 1, p);
    // the hook curls once around the foe
    const cc = polar(h.to, d + UP, 36);
    await swing(layer, arcPath(cc, 36, d - UP, d - UP - 4.2), 0.16, 0.2, 14, p, { tail: 0.8 });
    woodHit(layer, h.to, d, p, 1.1);
    void carveNotch(layer, shift(h.to, 0, -4), p, 15, 0.25, 0.3);
    ctx.onBeat?.(i);
    // the pull: speed streaks from the foe toward the lane facing Brannoch (the unit itself is moved by the caller)
    const dest = ctx.rows.foe[Math.max(0, ctx.rows.ally.findIndex((q) => dist(q, h.from) < 40))] ?? h.from;
    for (let j = 0; j < 5; j++) {
      const off = (j - 2) * 22;
      const a = shift(h.to, off, rand(-20, 20));
      const b = shift(dest, off * 0.6, rand(-10, 10));
      void wait(layer, j * 0.02).then(() => swing(layer, straight(a, b), 0.22, 0.12, 6, p, { tail: 0.5, alpha: 0.8 }));
    }
    void burst(layer, h.to, 8, { color: [wood(p), p.core], kind: "dot", life: [0.25, 0.45], size: [6, 1.5], alpha: 0.9, speed: [60, 200], angle: [angleOf(h.to, dest) - 0.5, angleOf(h.to, dest) + 0.5], drag: 2 });
  }
  await settle(layer, 0.3);
});

// ---- R: Last Fell ----

registerSkillVfx(skillKey("brannoch", "r"), async (ctx) => {
  const p = ctx.palette;
  const layer = ctx.layer;
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    const t = h.to;
    const k = ctx.power;
    const d = dirOf(ctx, h);
    // gather: leaves and light into Brannoch, a rising backswing, a thin guide line marks the foe
    void vortex(layer, h.from, 90, 0.32, 90, leafCols(p).concat(p.core, wood(p)));
    void swing(layer, arcPath(h.from, 80, Math.PI, 0.15), 0.32, 0.12, 20, p, { tail: 0.55, alpha: 0.8 });
    cutLine(layer, t, 300, 9, p, 0.55, 0.3);
    await wait(layer, 0.34);
    await wait(layer, 0.08);
    // the fall: one huge overhead trail through the foe
    const start = shift(t, -80, 260);
    const gold: Piece[] = [];
    let n = 0;
    await swing(layer, bent(start, t, -50), 0.2, 0.4, 50, p, {
      tail: 0.6,
      onHead: (head, dir) => {
        if (n++ % 2) return;
        gold.push(piece("leaf", head, dir + (n % 4 ? UP : -UP), rand(40, 160), rand(10, 16), leafCols(p)[n % 3], rand(0.7, 1.1), { spin: rand(-7, 7) }));
        emit(layer, head, { color: [p.core, wood(p)], kind: "dot", life: [0.2, 0.4], size: [7, 1.5], alpha: 1, speed: [30, 120], angle: [0, TAU], drag: 2 });
      },
    });
    spray(layer, gold, 1.3, p);
    // impact: split of light, ground cut, big splinters and chips, gold flames, a deep Notch
    cutLine(layer, t, 320, 22, p, 0.6, 1);
    const ground = canvas(layer, true);
    const gy = shift(t, 0, -28);
    void over(layer, 0.4, (u) => {
      ground.g.clear();
      const a = Math.min(ramp(u, 0, 0.1), 1 - ramp(u, 0.2, 1));
      const half = 150 * ease.out(ramp(u, 0, 0.4));
      band(ground.g, [shift(gy, -half, 0), gy, shift(gy, half, 0)], 16, p.main, 0.3 * a);
      line(ground.g, shift(gy, -half, 0), shift(gy, half, 0), 1.4, p.core, a);
      glint4(ground.g, t, 70 * ease.out(ramp(u, 0, 0.3)), 0.5, p.core, a);
      glint4(ground.g, shift(t, 22, 36), 38 * ease.out(ramp(u, 0.05, 0.35)), -0.4, p.accent, 0.9 * a);
      glint4(ground.g, shift(t, -26, -22), 30 * ease.out(ramp(u, 0.1, 0.4)), 1.0, p.core, 0.9 * a);
    }).then(() => ground.done());
    woodHit(layer, t, d, p, k);
    const big: Piece[] = [];
    for (let j = 0; j < 12; j++) big.push(piece("splinter", t, UP + rand(-1.3, 1.3), rand(240, 560), rand(28, 52), wood(p), rand(0.5, 0.9)));
    for (let j = 0; j < 8; j++) big.push(piece("chip", t, UP + rand(-1.5, 1.5), rand(160, 400), rand(7, 12), wood(p), rand(0.5, 0.9)));
    spray(layer, big, 1, p);
    for (let j = 0; j < 8; j++) {
      emit(layer, shift(t, rand(-60, 60), rand(-30, 10)), { color: [p.core, wood(p), p.accent], kind: "glow", life: [0.3, 0.55], size: [44, 8], alpha: 0.9, speed: [60, 200], angle: [UP - 0.6, UP + 0.6], gravity: 160 });
    }
    void carveNotch(layer, shift(t, 0, 6), p, 34, 0.3, 0.45);
    ctx.onBeat?.(i);
  }
  await settle(layer, 0.3);
});
