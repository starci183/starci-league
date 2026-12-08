// Preserved brannoch-cinematic effects below; the hunter kit brannoch-v1 is installed as default at the end.
// VFX of Brannoch, the Woodcutter. Owner 2026-11-30: hybrid VFX (docs/ART.md 1 + 7): hand-painted PNG sprites (Codex, from
// art/style-test/heroes/brannoch/common/ and the v2 icons) performed by code, like variants/lirien-paint.ts. Material: a forest:
// forged steel and ash wood, green-gold light, ochre wood chips, red-amber sap. No circles: hits are cuts, not blasts.
// Keyframe sheets: art/style-test/heroes/brannoch/vfx/<slot>-keys.png. Sprites: assets/resources/vfx/brannoch/, each painted
// pointing RIGHT (0 rad): trail, cut, glow, chip, leaf, notch, hook, link, tree.
//
// basic_brannoch : a plain chop: one short crescent trail across the target, a few chips and drops (procedural). ~0.55 s.
// brannoch_p     : Deep Notch (icon: the bit chopped into a trunk). The painted V notch is cut into the target in two strokes,
//                  chips fly, a red sap bead runs. Also the bleed tick (damage hop on the carrier). ~0.75 s.
// brannoch_q     : Felling Arc (icon: ONE flat horizontal sweep). The painted green-gold trail sweeps one flat arc (an ellipse
//                  seen in perspective) through the opposite foe, the cut flashes, two small notches; then sap motes are drawn out
//                  of the Notches back into Brannoch (the heal hop). Hops in engine order: damage, then heal. ~1.5 s.
// brannoch_e     : Timber Hook (icon: the hook on a taut chain). The painted iron hook flies out on one straight line paying out
//                  identical chain links behind it, bites the foe, then the chain goes taut and yanks back toward the lane facing
//                  Brannoch (the pull itself and the root status are drawn by the caller). ~1.4 s.
// brannoch_r     : Last Fell (icon: a great tree falling, cut at the base). A painted tree rises behind the foe, its base cut
//                  with a flash, and falls about its hinge onto the target card: cut of light, a fan of chips, a deep notch. ~1.9 s.
//
// onBeat(i) fires on the frame the cut lands (damage) or the sap reaches Brannoch (heal), one per hop. Nothing draws a status.
import { gfx, Sprite, UIOpacity, type Graphics, type Node } from "cc";
import { image } from "../../ui/kit";
import { aim, angleOf, clamp, dist, ease, emit, fly, bent, lerp, mix, over, polar, rise, settle, shift, straight, tint, TAU, UP, wait } from "../helpers";
import type { Path } from "../helpers";
import { canvas, col } from "../kit";
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import { polyline } from "../shape";
import type { Hop, Palette, Pt, VfxCtx } from "../types";
import { defineVariant, VARIANTS } from "../variants/index";
import "../variants/brannoch-v1";
import "../scenarios/brannoch";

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
  x: at.x, y: at.y, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, rot: ang, spin: 0, s, kind, c, life, seed: 0, ...extra,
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

/** Owner 2026-11-30: fans are exactly regular. The i-th of n directions spread evenly over [c - half, c + half]. */
const fanAt = (c: number, half: number, i: number, n: number): number => (n <= 1 ? c : c - half + (2 * half * i) / (n - 1));

/** What a cut throws up: chips and splinters out, blood along the swing, a few leaves. */
const woodHit = (layer: Layer, at: Pt, dir: number, p: Palette, k: number): void => {
  const back = dir + Math.PI;
  const ps: Piece[] = [];
  const sq = Math.sqrt(k);
  // regular fans: identical pieces at equal angles and equal speeds (owner: symmetric things are exactly regular)
  const nc = Math.max(3, Math.round(7 * k));
  for (let i = 0; i < nc; i++) ps.push(piece("chip", at, fanAt(back, 1.2, i, nc), 280 * sq, 7 * sq, wood(p), 0.6, { rot: (i * TAU) / nc, spin: i % 2 ? 8 : -8 }));
  const ns = Math.max(2, Math.round(4 * k));
  for (let i = 0; i < ns; i++) ps.push(piece("splinter", at, fanAt(back, 0.8, i, ns), 420 * sq, 28 * sq, wood(p), 0.5, { rot: fanAt(back, 0.8, i, ns), spin: 0 }));
  const nd = Math.max(3, Math.round(6 * k));
  for (let i = 0; i < nd; i++) ps.push(piece("drop", at, fanAt(dir, 0.7, i, nd), 300 * sq, 4.2, p.accent, 0.65));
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

/** Sap-blood motes pulled from `src` into `dst`, then rising green-gold: the heal drawn out of the Notches. */
const drawSap = async (layer: Layer, src: Pt | undefined, dst: Pt, p: Palette): Promise<void> => {
  if (src && dist(src, dst) > 20) {
    const flights: Promise<void>[] = [];
    for (let j = 0; j < 11; j++) {
      const bow = (j - 5) * 10; // a regular fan of bows, symmetric about the straight line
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
  for (let i = 0; i < 5; i++) ps.push(piece("leaf", shift(dst, (i - 2) * 15, -15), fanAt(UP, 0.4, i, 5), 65, 9, leafCols(p)[1], 0.75, { grav: 130 }));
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

const legacyBasic = async (ctx: VfxCtx): Promise<void> => {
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
};

// ---- painted pieces (owner 2026-11-30: hybrid VFX) ----

/** One painted piece on the VFX layer; `additive` adds light (trails, glows, flashes) instead of covering. */
type Sp = { node: Node; op: UIOpacity };

const sp = (layer: Layer, name: string, w: number, h: number, at: Pt, additive: boolean): Sp => {
  const node = image(layer, `vfx/brannoch/${name}`, w, h, at.x, at.y);
  // Sprite keeps these blend factors at runtime; the 3.8 typings do not declare them (as in particles.ts and lirien-paint.ts).
  const blend = node.getComponent(Sprite) as unknown as { srcBlendFactor: number; dstBlendFactor: number };
  blend.srcBlendFactor = gfx.BlendFactor.SRC_ALPHA;
  blend.dstBlendFactor = additive ? gfx.BlendFactor.ONE : gfx.BlendFactor.ONE_MINUS_SRC_ALPHA;
  const op = node.addComponent(UIOpacity);
  op.opacity = 0;
  return { node, op };
};

/** Places a piece: position, rotation in radians (0 = pointing right), scale (sy defaults to sx) and opacity 0..1. */
const pose = (pc: Sp, at: Pt, rad: number, sx: number, alpha: number, sy = sx): void => {
  if (!pc.node.isValid) return;
  pc.node.setPosition(at.x, at.y);
  pc.node.angle = (rad * 180) / Math.PI;
  pc.node.setScale(sx, sy);
  pc.op.opacity = Math.round(255 * clamp(alpha, 0, 1));
};

const drop = (...ps: Sp[]): void => ps.forEach((pc) => pc.node.isValid && pc.node.destroy());

/** Painted chips (and a leaf or two) thrown from `at` around direction `dir`, falling; runs in the background. */
const chips = (layer: Layer, at: Pt, dir: number, n: number, spread: number, speed: number, leaves = 0): void => {
  // ONE painted unit (chip or leaf) placed n times by code: equal angles across the fan, equal speed, size and life
  const total = n + leaves;
  for (let i = 0; i < total; i++) {
    const leaf = leaves > 0 && i % Math.max(2, Math.round(total / leaves)) === 1 && i - Math.floor(i / 2) <= leaves * 2;
    const a = fanAt(dir, spread, i, total);
    const v = speed * (leaf ? 0.4 : 1);
    const spin = i % 2 ? 8 : -8;
    const size = leaf ? 26 : 20;
    const life = leaf ? 0.95 : 0.6;
    const c = sp(layer, leaf ? "leaf" : "chip", size, size, at, false);
    const rot0 = a;
    void over(layer, life, (t) => {
      const time = t * life;
      const fall = (leaf ? -60 : -700) * time * time;
      const drift = (1 - Math.exp(-3 * time)) / 3;
      const pt = { x: at.x + Math.cos(a) * v * drift, y: at.y + Math.sin(a) * v * drift + fall };
      pose(c, pt, rot0 + spin * time, 1, Math.min(1, (1 - t) * 3));
    }).then(() => drop(c));
  }
};

/** A regular star of `n` identical painted glints (the glow unit squashed thin) at equal angles around `at`, flashing once. */
const glints = (layer: Layer, at: Pt, n: number, len: number, rot = 0): void => {
  const gs = Array.from({ length: n }, () => sp(layer, "cut", len, len * 0.16, at, true));
  void over(layer, 0.3, (t) => {
    const f = Math.sin(t * Math.PI);
    gs.forEach((g, i) => pose(g, at, rot + (i * Math.PI) / n, 0.5 + 0.5 * f, f));
  }).then(() => drop(...gs));
};

/** The cut of light: the painted `cut` sliver flashing across `at` along `dir`, plus a soft glow and a regular cross of glints. */
const cutFlash = (layer: Layer, at: Pt, dir: number, len: number, p: Palette, k = 1): void => {
  const cut = sp(layer, "cut", len, len * 0.22, at, true);
  const glow = sp(layer, "glow", len * 0.9, len * 0.9, at, true);
  void over(layer, 0.42, (t) => {
    const f = ease.out(Math.min(1, t * 3));
    pose(cut, at, dir, 0.4 + 0.7 * f, (1 - t) * k, 1 - 0.6 * t);
    pose(glow, at, 0, 0.6 + 0.5 * f, 0.55 * (1 - t) * k);
  }).then(() => drop(cut, glow));
  glints(layer, at, 2, len * 0.35, dir + Math.PI / 4);
};

/**
 * The painted V notch cut into `at` in two strokes (it opens by scale, chips after each stroke), holds with its sap bead, then
 * fades. Resolves when the second stroke lands.
 */
const notchCut = async (layer: Layer, at: Pt, size: number, p: Palette, hold = 0.45, rot = 0): Promise<void> => {
  const n = sp(layer, "notch", size, size, at, false);
  await over(layer, 0.14, (t) => pose(n, at, rot, 1, ease.out(t), 0.3 + 0.2 * ease.out(t)));
  chips(layer, shift(at, 0, 6), UP + 0.6, 3, 0.4, 300);
  await over(layer, 0.14, (t) => pose(n, at, rot, 1, 1, 0.5 + 0.5 * ease.out(t)));
  chips(layer, shift(at, 0, 6), UP - 0.6, 3, 0.4, 300);
  void over(layer, hold + 0.3, (t) => pose(n, shift(at, 0, -3 * t), rot, 1, t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4)).then(() => drop(n));
};

// ---- P: Deep Notch ----

const legacyPassive = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const at = hops[i].to;
    await notchCut(ctx.layer, shift(at, 0, 4), 58, p, 0.4);
    ctx.onBeat?.(i);
  }
  await settle(ctx.layer, 0.35);
};

// ---- Q: Felling Arc ----

/**
 * ONE flat sweep: the painted trail rides an ellipse (a horizontal circle seen from above: ry = 0.38 rx) centred on the foe, from
 * behind-left round the front (the lower half, nearer the viewer, so larger) to the right; three fading copies behind the head
 * make the smear. Resolves at contact (the front of the ellipse).
 */
const flatSweep = async (layer: Layer, at: Pt, rx: number, secs: number): Promise<void> => {
  const ry = rx * 0.38;
  const c = shift(at, 0, 14);
  const a0 = Math.PI * 0.95;
  const a1 = Math.PI * 2.1;
  const pt = (a: number): Pt => ({ x: c.x + Math.cos(a) * rx, y: c.y + Math.sin(a) * ry });
  const tangent = (a: number): number => Math.atan2(Math.cos(a) * ry, -Math.sin(a) * rx);
  const copies = [0, 0.09, 0.18, 0.27].map((lag, j) => ({ lag, s: sp(layer, "trail", 230 - j * 30, 64 - j * 10, at, true) }));
  const glow = sp(layer, "glow", 150, 150, at, true);
  let hit!: () => void;
  const contact = new Promise<void>((r) => (hit = r));
  let flagged = false;
  void over(layer, secs + 0.3, (t) => {
    const time = t * (secs + 0.3);
    for (const { lag, s } of copies) {
      const u = clamp(time / secs - lag, 0, 1);
      const a = lerp(a0, a1, ease.inOut(u));
      const near = 0.75 + 0.35 * Math.max(0, Math.sin(a - Math.PI));
      const fade = time > secs ? 1 - (time - secs) / 0.3 : 1;
      pose(s, pt(a), tangent(a), near * (1 - lag), (u > 0 && u < 1 ? 1 : u >= 1 ? 0.6 : 0) * fade * (1 - lag * 1.6));
    }
    const head = lerp(a0, a1, ease.inOut(clamp(time / secs, 0, 1)));
    pose(glow, pt(head), 0, 0.7, time < secs ? 0.35 : 0);
    if (!flagged && Math.sin(head - Math.PI) > 0.9) {
      flagged = true;
      hit();
    }
  }).then(() => {
    drop(...copies.map((c2) => c2.s), glow);
    hit();
  });
  return contact;
};

const legacyQ = async (ctx: VfxCtx): Promise<void> => {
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
    if (first) {
      // anticipation: a soft green-gold gathering on Brannoch's card
      const g = sp(layer, "glow", 170, 170, h.from, true);
      await over(layer, 0.22, (t) => pose(g, h.from, 0, 0.5 + 0.5 * ease.out(t), 0.6 * Math.sin(t * Math.PI)));
      drop(g);
      first = false;
    }
    await flatSweep(layer, h.to, 125, 0.3);
    cutFlash(layer, h.to, 0, 190, p);
    chips(layer, h.to, UP, 6, 0.9, 380, 0);
    void notchCut(layer, shift(h.to, 26, -6), 34, p, 0.35, 0.1);
    void notchCut(layer, shift(h.to, -24, 8), 30, p, 0.35, -0.12);
    ctx.onBeat?.(i);
    lastFoe = h.to;
  }
  await settle(layer, 0.3);
};

// ---- E: Timber Hook ----

const LINK_PITCH = 17;

/** Lays identical painted chain links from `a` to `b` at an equal pitch, alternating flat and edge-on (90 degrees apart). */
const layChain = (links: Sp[], layer: Layer, a: Pt, b: Pt, alpha: number): void => {
  const len = dist(a, b);
  const dir = angleOf(a, b);
  const n = Math.floor(len / LINK_PITCH);
  while (links.length < n) links.push(sp(layer, "link", 26, 14, a, false));
  for (let j = 0; j < links.length; j++) {
    if (j >= n) pose(links[j], a, dir, 1, 0);
    else pose(links[j], mix(a, b, ((j + 0.5) * LINK_PITCH) / len), dir, 1, alpha, j % 2 ? 0.45 : 1);
  }
};

const legacyE = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const layer = ctx.layer;
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    const start = shift(h.from, 0, 30);
    const dir = angleOf(start, h.to);
    const hook = sp(layer, "hook", 74, 40, start, false);
    const links: Sp[] = [];
    // 1 throw (0.3 s): the hook flies on one straight line, paying out the chain behind it
    await over(layer, 0.3, (t) => {
      const at = mix(start, h.to, ease.out(t));
      pose(hook, at, dir, 1, Math.min(1, t * 5));
      layChain(links, layer, start, at, 1);
    });
    // 2 bite: chips and a notch where the claw sinks in (the beat shows the number)
    chips(layer, h.to, dir + Math.PI, 5, 0.8, 300);
    void notchCut(layer, shift(h.to, 0, -2), 34, p, 0.3);
    glints(layer, h.to, 2, 60, Math.PI / 4);
    ctx.onBeat?.(i);
    await wait(layer, 0.12);
    // 3 yank (0.35 s): the chain goes taut and drags the hook toward the lane facing Brannoch, speed streaks behind it
    const dest = ctx.rows.foe[Math.max(0, ctx.rows.ally.findIndex((q) => dist(q, h.from) < 40))] ?? h.from;
    const pull = angleOf(h.to, dest);
    if (dist(h.to, dest) > 20) {
      for (let j = 0; j < 4; j++) {
        const off = (j - 1.5) * 18;
        const a = shift(h.to, -Math.sin(pull) * off, Math.cos(pull) * off);
        const b = shift(dest, -Math.sin(pull) * off, Math.cos(pull) * off);
        void wait(layer, j * 0.03).then(() => swing(layer, straight(a, mix(a, b, 0.9)), 0.25, 0.12, 5, p, { tail: 0.5, alpha: 0.7 }));
      }
    }
    await over(layer, 0.35, (t) => {
      const at = mix(h.to, dest, ease.inOut(t));
      pose(hook, at, angleOf(start, at), 1, 1);
      layChain(links, layer, start, at, 1);
    });
    // 4 slack and fade (0.3 s)
    await over(layer, 0.3, (t) => {
      pose(hook, dest, angleOf(start, dest), 1, 1 - t);
      layChain(links, layer, start, dest, 1 - t);
    });
    drop(hook, ...links);
  }
  await settle(layer, 0.3);
};

// ---- R: Last Fell ----

const legacyR = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const layer = ctx.layer;
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    const t = h.to;
    const k = ctx.power;
    // the hinge sits low and to the left of the foe; the tree (painted lying RIGHT: cut base at its left end) stands on it
    const TREE_W = 300;
    const hinge = shift(t, -150, -40);
    const treeAt = (ang: number): Pt => polar(hinge, ang, TREE_W / 2);
    const tree = sp(layer, "tree", TREE_W, 96, treeAt(UP), false);
    const glow = sp(layer, "glow", 200, 200, hinge, true);
    // 1 rise (0.45 s): the tree fades in upright behind the foe, leaves and light gather at its base
    await over(layer, 0.45, (u) => {
      pose(tree, treeAt(UP), UP, 1, ease.out(u));
      pose(glow, hinge, 0, 0.6 + 0.4 * u, 0.5 * u);
    });
    // 2 the cut at the base (0.15 s): a flat flash across the hinge, chips
    cutFlash(layer, hinge, 0, 130, p, 0.9);
    chips(layer, hinge, UP, 5, 0.6, 280);
    await wait(layer, 0.15);
    // 3 the fall (0.5 s): the tree rotates about its hinge, accelerating, onto the target card (ends 8 degrees above flat)
    const end = 0.14;
    await over(layer, 0.5, (u) => {
      const ang = lerp(UP, end, ease.in(u));
      pose(tree, treeAt(ang), ang, 1, 1);
      pose(glow, hinge, 0, 1, 0.5 * (1 - u));
    });
    // 4 impact: a long cut of light along the trunk, a fan of chips and leaves, a deep notch on the card
    cutFlash(layer, t, end, 260 * Math.sqrt(k), p, 1);
    woodHit(layer, t, -UP, p, k);
    chips(layer, t, UP, 9, 1.2, 460, 0);
    glints(layer, t, 4, 120 * Math.sqrt(k), end);
    void notchCut(layer, shift(t, 0, 6), 70, p, 0.5);
    ctx.onBeat?.(i);
    // 5 settle (0.5 s): the trunk shudders once and fades
    await over(layer, 0.5, (u) => {
      const ang = end + Math.sin(u * Math.PI * 3) * 0.03 * (1 - u);
      pose(tree, treeAt(ang), ang, 1, 1 - ease.in(u));
    });
    drop(tree, glow);
  }
  await settle(layer, 0.3);
};

defineVariant("brannoch-cinematic", "brannoch", "Bản cũ: vết khía, móc kéo và cây đổ", () => {
  registerSkillVfx(basicKey("brannoch"), legacyBasic);
  registerSkillVfx(skillKey("brannoch", "p"), legacyPassive);
  registerSkillVfx(skillKey("brannoch", "q"), legacyQ);
  registerSkillVfx(skillKey("brannoch", "e"), legacyE);
  registerSkillVfx(skillKey("brannoch", "r"), legacyR);
});
VARIANTS.get("brannoch-v1")?.install();
