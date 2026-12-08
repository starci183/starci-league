// Shared tools of the three Malus VFX candidates (variants malus-v1, malus-v2, malus-v3; owner 2026-12-02). Each candidate plays
// hand-painted sprites (Codex gouache, frames by scripts/art/guides/malus_vfx_sheets.py, cut by malus_vfx_cut.py) performed by code
// on computed keyframes: path, timing, scale, rotation, fade, fill-reveal and additive light. Directional sprites point RIGHT
// (0 rad); upright sprites (apple, dome, tree) stand on their bottom edge.
// Sprites: resources/vfx/malus/ (shared: glow, trail, seed, burst, leafglow, pollen, apple, pest, leaf, petal, blossom) and
// resources/vfx/malus-v1|v2|v3/ (each candidate's own pieces).
//
// Malus v4 kit (owner 2026-12-02) and what the candidates read from the context:
// - P Tao Giai: `hops` with a heal hop (the ally that ate the Apple) and a damage hop (the CC caster that gets the Pest mark);
//   without hops the ally is the caster's own slot and the CC caster is `to[0]`; one beat per hop (else one beat at the mark).
// - Q Bung Phan (Bùng Phấn): `meta.form === "pollen"` (gallery extra key `malus_qpollen`) = the target carried the Phấn Hoa (pollen) mark: the pollen bursts (Silence). v1..v3 still show the old pest sprite.
// - E Khien Hoa: Quick; the shield hop's target gets the dome. Extra key `malus_wardbreak` = the dome breaks (from = the ward,
//   to[0] = the attacker): petals burst back into the attacker with amber light.
// - R Vuon Thieng: the Guardian Tree springs from a seed in the summon slot (left of the own row). Extra key `malus_bounce` = a
//   CC the Apple removed bounces back to its caster (from = the freed ally, to[0] = the CC caster).
import { gfx, Sprite, UIOpacity, UITransform, type Graphics, type Node } from "cc";
import { frameOf, image } from "../../ui/kit";
import { clamp, dist, ease, lerp, over, polar, shift, TAU, UP, wait } from "../helpers";
import { canvas, col } from "../kit";
import { dissolver } from "../fx/dissolve";
import { loadFxEffects } from "../fx/materials";
import { flowPath, type Flow } from "../fx/flow";
import { gradientMap } from "../fx/gradient";
import { MALUS_RAMPS, type Ramp } from "../fx/ramps";
import { defineReactions } from "../reactions";
import type { Hop, Pt, VfxCtx } from "../types";

export type Layer = VfxCtx["layer"];

/** Amber-gold of the magic light, the bark, leaf, apple red and blossom of the approved icons (art/malus/style.json). */
export const AMBER = 0xf2b544;
export const AMBER_HOT = 0xffe6a8;
export const LEAF = 0x8dc04a;
export const BLOSSOM = 0xf6eef0;
export const PINK = 0xffb7cf;
export const BARK = 0x8a5a3c;
/** The dull violet-grey of a crowd control the Apple breaks (the caller draws the status itself; this is only its shards). */
export const CC_GREY = 0x8a7fa0;

export const SHARED = "vfx/malus";

// The Bloom bursting on its breaker and the Guardian tree bouncing a crowd control happen inside the enemy's link.
defineReactions({ "malus.e": "malus_wardbreak", "malus.r": "malus_bounce" });

/** Natural size of every preloaded sprite (path -> [w, h]); a piece keeps its painted aspect. */
const SIZE = new Map<string, [number, number]>();

/** Loads the sprites once (at install), so the first play shows every piece from its first frame. */
export const preload = (paths: string[]): void => {
  void loadFxEffects();
  for (const p of paths) {
    void frameOf(p).then((f) => {
      if (!f) return;
      SIZE.set(p, [f.originalSize.width, f.originalSize.height]);
      // shader pieces read uv 0..1 over the whole picture: keep every Malus frame out of the dynamic atlas
      f.packable = false;
    });
  }
};

export const SHARED_PIECES = [
  "glow", "trail", "seed", "burst", "leafglow", "pollen", "apple", "pest", "leaf", "petal", "blossom", "ccband",
  // greyscale pieces, coloured by a gradient map (fx/gradient.ts) with Malus's ramps
  "flowsap", "flowfibre", "petalg", "mote", "wisp", "spark", "glowg", "streakg",
].map((n) => `${SHARED}/${n}`);

export const RAMP = MALUS_RAMPS;

/** A greyscale piece coloured by `ramp` (gradient map; a plain tint when the shader is missing). */
export const greyPiece = (layer: Layer, name: string, w: number, ramp: Ramp, additive = true, gain = 1): Piece => {
  const p = piece(layer, `${SHARED}/${name}`, w, additive);
  gradientMap(p.sprite, ramp, additive, gain);
  return p;
};

/** Dissolves a piece away over `secs` (burning edge `edge`); `posing(t)` keeps placing it meanwhile. Drops it at the end. */
export const dissolveAway = (layer: Layer, p: Piece, secs: number, posing: (t: number) => void, edge = AMBER, width = 0.09, scale = 5): Promise<void> => {
  const d = dissolver(p.sprite, p.op, { edge, width, scale, additive: p.additive });
  return over(layer, secs, (t) => {
    posing(t);
    d.set(ease.inOut(t));
  }).then(() => drop(p));
};

/** A UV-scrolling ribbon along `pts` (fx/flow.ts) with Malus's greyscale flow strips. */
export const ribbon = (layer: Layer, pts: Pt[], ramp: Ramp, width: number, tex: "flowsap" | "flowfibre" = "flowsap", additive = true, head = 0.12, tail = 0.4): Flow =>
  flowPath(layer, pts, { texture: `${SHARED}/${tex}`, ramp, width, head, tail, additive, density: 0.7 });

/** Points along a gentle bend from `a` to `b` (bow px sideways at the middle). */
export const bendPts = (a: Pt, b: Pt, bow: number, n = 8): Pt[] => {
  const ang = Math.atan2(b.y - a.y, b.x - a.x);
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const o = bow * 4 * t * (1 - t);
    return { x: lerp(a.x, b.x, t) - Math.sin(ang) * o, y: lerp(a.y, b.y, t) + Math.cos(ang) * o };
  });
};

/** Crowd-control bands across a card that dissolve away (the Apple breaks the CC; a bounced CC burns out on its caster). */
export const ccBreak = (layer: Layer, at: Pt, secs = 0.6, edge = 0xe6e0f0): Promise<void> => {
  const bands = [-0.12, 0.1, -0.05].map((rot, i) => ({ p: piece(layer, `${SHARED}/ccband`, 150, false, 28), rot, y: 36 - i * 34 }));
  return Promise.all(
    bands.map((b, i) =>
      dissolveAway(layer, b.p, secs, (t) => pose(b.p, shift(at, (i - 1) * 6, b.y - 12 * t * t), b.rot, 1 + 0.06 * t, 1), edge, 0.1, 6 + i),
    ),
  ).then(() => undefined);
};

export const ramp = (v: number, a: number, b: number): number => clamp((v - a) / (b - a), 0, 1);
/** Stable pseudo random 0..1 from numbers. */
export const hash = (...n: number[]): number => {
  let s = 0;
  n.forEach((v, i) => (s += v * (12.9898 + i * 7.233)));
  const x = Math.sin(s) * 43758.5453;
  return x - Math.floor(x);
};

/** One painted piece on the VFX layer; `additive` adds light instead of covering. `w`, `h` = its size at scale 1. */
export interface Piece {
  node: Node;
  op: UIOpacity;
  sprite: Sprite;
  w: number;
  h: number;
  additive: boolean;
}

/** A piece `w` px wide (height from the painted aspect, or `h` when given). */
export const piece = (layer: Layer, path: string, w: number, additive = false, h?: number): Piece => {
  const s = SIZE.get(path);
  const hh = h ?? (s ? (w * s[1]) / s[0] : w);
  const node = image(layer, path, w, hh, 0, -4000);
  const sprite = node.getComponent(Sprite) as Sprite;
  // Sprite keeps these blend factors at runtime; the 3.8 typings do not declare them (as in particles.ts).
  const blend = sprite as unknown as { srcBlendFactor: number; dstBlendFactor: number };
  blend.srcBlendFactor = gfx.BlendFactor.SRC_ALPHA;
  blend.dstBlendFactor = additive ? gfx.BlendFactor.ONE : gfx.BlendFactor.ONE_MINUS_SRC_ALPHA;
  const op = node.addComponent(UIOpacity);
  op.opacity = 0;
  return { node, op, sprite, w, h: hh, additive };
};

/** Makes a piece reveal itself: "h" from its left (root) end, "v" from its bottom; `reveal` sets how much shows. */
export const filled = (p: Piece, dir: "h" | "v"): Piece => {
  p.sprite.type = Sprite.Type.FILLED;
  p.sprite.fillType = dir === "h" ? Sprite.FillType.HORIZONTAL : Sprite.FillType.VERTICAL;
  p.sprite.fillStart = 0;
  p.sprite.fillRange = 0;
  return p;
};

/** Shows the part `a`..`b` (0..1) of a filled piece. */
export const reveal = (p: Piece, a: number, b: number): void => {
  if (!p.node.isValid) return;
  const s = clamp(a, 0, 1);
  p.sprite.fillStart = s;
  p.sprite.fillRange = Math.max(0, clamp(b, 0, 1) - s);
};

/** Places a piece by its centre: rotation in radians (0 = pointing right), scale, opacity 0..1. */
export const pose = (p: Piece, at: Pt, rad: number, sx: number, alpha: number, sy = sx): void => {
  if (!p.node.isValid) return;
  p.node.setPosition(at.x, at.y);
  p.node.angle = (rad * 180) / Math.PI;
  p.node.setScale(sx, sy);
  p.op.opacity = Math.round(255 * clamp(alpha, 0, 1));
};

/** Places a directional piece by its root end (left edge centre) at `base`, pointing along `rad`. */
export const poseRoot = (p: Piece, base: Pt, rad: number, sx: number, alpha: number, sy = sx): void =>
  pose(p, polar(base, rad, (p.w * sx) / 2), rad, sx, alpha, sy);

/** Places an upright piece by its bottom centre at `base`, leaning by `lean` radians. */
export const poseBase = (p: Piece, base: Pt, sx: number, sy: number, alpha: number, lean = 0): void =>
  pose(p, polar(base, UP + lean, (p.h * sy) / 2), lean, sx, alpha, sy);

/** Stretches a directional piece from `a` to `b` (its length spans the two points). */
export const span = (p: Piece, a: Pt, b: Pt, thick: number, alpha: number): void => {
  const len = Math.max(1, dist(a, b));
  pose(p, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, Math.atan2(b.y - a.y, b.x - a.x), len / p.w, alpha, thick);
};

export const drop = (...ps: Piece[]): void => ps.forEach((p) => p.node.isValid && p.node.destroy());

/** The hops to play: the engine's, else one damage hop per target (the caster itself when there is none). */
export const hopsOf = (ctx: VfxCtx): Hop[] =>
  ctx.hops ?? (ctx.to.length ? ctx.to : [ctx.from]).map((to) => ({ from: ctx.from, to, kind: "damage" as const }));

/** P: the ally that ate the Apple and the CC caster that gets the Pest mark (see the header). */
export const passiveOf = (ctx: VfxCtx): { ally: Pt; foe: Pt | null; healBeat: number; markBeat: number } => {
  const hops = ctx.hops ?? [];
  const hi = hops.findIndex((h) => h.kind === "heal" || h.kind === "shield");
  const di = hops.findIndex((h) => h.kind === "damage");
  const ally = hi >= 0 ? hops[hi].to : ctx.from;
  const foe = di >= 0 ? hops[di].to : ctx.to.find((t) => dist(t, ally) > 20) ?? null;
  return { ally, foe, healBeat: hi, markBeat: di >= 0 ? di : hops.length ? -1 : 0 };
};

/** E: the ally the dome closes over (the shield hop, else the first target, else the caster). */
export const wardOf = (ctx: VfxCtx): { at: Pt; beat: number } => {
  const hops = ctx.hops ?? [];
  const i = hops.findIndex((h) => h.kind === "shield" || h.kind === "heal");
  if (i >= 0) return { at: hops[i].to, beat: i };
  const t = hops[0]?.to ?? ctx.to[0] ?? ctx.from;
  // a point on the foe row (the gallery aims a lane) means the ally of that lane: the ward always closes over an ally
  if (Math.abs(t.y - ctx.from.y) > 60 && ctx.rows.ally.length) {
    return { at: ctx.rows.ally.reduce((m, p) => (Math.abs(p.x - t.x) < Math.abs(m.x - t.x) ? p : m), ctx.rows.ally[0]), beat: 0 };
  }
  return { at: t, beat: 0 };
};

/** R: the summon slot of the caster's side: the target when the engine gives one on the own row, else left of the own row. */
export const summonSlotOf = (ctx: VfxCtx): Pt => {
  const own = ctx.to.find((t) => Math.abs(t.y - ctx.from.y) < 60);
  if (own) return own;
  const row = ctx.rows.ally.length ? ctx.rows.ally : [ctx.from];
  const left = row.reduce((m, p) => (p.x < m.x ? p : m), row[0]);
  return { x: left.x - 160, y: left.y };
};

/** A card's foot (where roots come up and trees stand): the bottom edge of a slot. */
export const footOf = (at: Pt): Pt => shift(at, 0, -78);

// ---- light drawn in code: thin 4-point glints and pollen specks (no circles) ----

const fillPoly = (g: Graphics, pts: Pt[], color: number, alpha: number): void => {
  if (alpha <= 0.01 || pts.length < 3) return;
  g.fillColor = col(color, alpha);
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  g.close();
  g.fill();
};

/** A 4-point star glint (long thin cross). */
export const glint4 = (g: Graphics, c: Pt, r: number, rot: number, color: number, alpha: number): void => {
  if (r < 0.5 || alpha <= 0.01) return;
  const pts: Pt[] = [];
  for (let i = 0; i < 8; i++) pts.push(polar(c, rot + (i * TAU) / 8, i % 2 === 0 ? r : r * 0.13));
  fillPoly(g, pts, color, alpha);
};

/** Glints that twinkle off-beat around `at` for `secs` (background, additive). */
export const twinkle = (layer: Layer, at: Pt, n: number, radius: number, secs: number, size = 12, colors = [AMBER_HOT, 0xffffff, AMBER]): Promise<void> => {
  const c = canvas(layer);
  const seed = Math.random() * 100;
  return over(layer, secs, (t) => {
    c.g.clear();
    for (let i = 0; i < n; i++) {
      const a = hash(seed, i) * TAU;
      const r = radius * (0.3 + 0.7 * hash(seed, i, 2));
      const t0 = hash(seed, i, 3) * 0.55;
      const k = ramp(t, t0, t0 + 0.4);
      if (k <= 0 || k >= 1) continue;
      glint4(c.g, polar(at, a, r), size * (0.5 + 0.5 * hash(seed, i, 4)) * Math.sin(k * Math.PI), 0.2 + hash(seed, i) * 0.5, colors[i % colors.length], 0.95);
    }
  }).then(() => c.done());
};

/** Thin shards of a broken crowd control falling off a card (the Apple breaks it); the status icon itself is the caller's. */
export const ccShatter = (layer: Layer, at: Pt, secs = 0.6): Promise<void> => {
  const c = canvas(layer, false);
  return over(layer, secs, (t) => {
    c.g.clear();
    for (let i = 0; i < 4; i++) {
      // two dull bands across the card that split at the middle and fall away
      const y = at.y + 30 - i * 22;
      const side = i % 2 ? 1 : -1;
      const k = ease.out(t);
      const a0 = shift({ x: at.x, y }, side * (6 + 40 * k), -60 * t * t - 6 * i * t);
      const a1 = shift(a0, side * (64 - 20 * t), side * 8 * k);
      c.g.lineWidth = 2.2;
      c.g.strokeColor = col(CC_GREY, 0.85 * (1 - t));
      c.g.moveTo(a0.x, a0.y);
      c.g.lineTo(a1.x, a1.y);
      c.g.stroke();
      c.g.lineWidth = 0.9;
      c.g.strokeColor = col(0xe6e0f0, 0.7 * (1 - t));
      c.g.moveTo(a0.x, a0.y + 1.5);
      c.g.lineTo(a1.x, a1.y + 1.5);
      c.g.stroke();
    }
  }).then(() => c.done());
};

// ---- flocks: many small painted pieces (petals, leaves, pollen) moving on computed paths ----

export interface FlockOpts {
  /** Sprite path and size range (px wide). */
  path: string;
  size: [number, number];
  additive?: boolean;
  /** Where piece i starts and where it goes (t 0..1 along its own life) */
  at: (i: number, t: number, r: number) => Pt;
  /** Rotation of piece i at t. */
  rot?: (i: number, t: number, r: number) => number;
  /** Opacity of piece i at t (default: fades in fast, out at the end). */
  alpha?: (i: number, t: number, r: number) => number;
  /** Delay of piece i, as a part of the whole duration. */
  delay?: (i: number, r: number) => number;
  scale?: (i: number, t: number, r: number) => number;
  /** Gradient-map ramp for greyscale pieces (fx/gradient.ts). */
  ramp?: Ramp;
}

/** Runs `n` pieces for `secs`; each piece gets its own stable random `r` (0..1). */
export const flock = (layer: Layer, n: number, secs: number, o: FlockOpts): Promise<void> => {
  const seed = Math.random() * 1000;
  const ps = Array.from({ length: n }, (_, i) => {
    const r = hash(seed, i);
    const p = piece(layer, o.path, lerp(o.size[0], o.size[1], hash(seed, i, 7)), o.additive ?? false);
    if (o.ramp) gradientMap(p.sprite, o.ramp, o.additive ?? false);
    return { p, r, d: o.delay?.(i, r) ?? 0 };
  });
  return over(layer, secs, (t) => {
    ps.forEach(({ p, r, d }, i) => {
      const k = clamp((t - d) / Math.max(0.05, 1 - d), 0, 1);
      if (t < d) return pose(p, { x: 0, y: -4000 }, 0, 1, 0);
      const a = o.alpha ? o.alpha(i, k, r) : Math.min(ramp(k, 0, 0.12), 1 - ramp(k, 0.7, 1));
      pose(p, o.at(i, k, r), o.rot ? o.rot(i, k, r) : r * TAU + k * (r - 0.5) * 8, o.scale ? o.scale(i, k, r) : 1, a);
    });
  }).then(() => ps.forEach(({ p }) => drop(p)));
};

/** Petals (or leaves) bursting out of `at` and drifting down, turning. */
export const petalBurst = (layer: Layer, at: Pt, n: number, secs: number, path = `${SHARED}/petal`, size: [number, number] = [14, 24], spread = 120, bias = 0, additive = false, tone?: Ramp): Promise<void> =>
  flock(layer, n, secs, {
    path,
    size,
    additive,
    ramp: tone,
    at: (i, t, r) => {
      const a = bias + (hash(r, i) - 0.5) * TAU * 0.9 + (bias ? 0 : hash(i, r) * TAU);
      const d = spread * (0.4 + 0.6 * hash(r, 3)) * ease.out(Math.min(1, t * 1.6));
      return shift(polar(at, a, d), Math.sin(t * 6 + r * 9) * 8, -40 * t * t);
    },
  });

/** Pieces flying from `a` to `b` along bent paths (petals carried back to an attacker, pollen to a target). */
export const flockTo = (layer: Layer, a: Pt, b: Pt, n: number, secs: number, path: string, size: [number, number], additive = false, bow = 90, tone?: Ramp): Promise<void> =>
  flock(layer, n, secs, {
    path,
    size,
    additive,
    ramp: tone,
    delay: (i) => (i / n) * 0.35,
    at: (i, t, r) => {
      const e = ease.inOut(t);
      const m = { x: lerp(a.x, b.x, e), y: lerp(a.y, b.y, e) };
      const ang = Math.atan2(b.y - a.y, b.x - a.x);
      const o = (r - 0.5) * 2 * bow * Math.sin(Math.PI * e);
      return { x: m.x - Math.sin(ang) * o, y: m.y + Math.cos(ang) * o };
    },
    alpha: (i, t) => Math.min(ramp(t, 0, 0.1), 1 - ramp(t, 0.85, 1)),
  });

/** Golden pollen motes (greyscale mote, amber ramp) rising and drifting round `at`. */
export const pollen = (layer: Layer, at: Pt, n: number, secs: number, spread = 70): Promise<void> =>
  flock(layer, n, secs, {
    path: `${SHARED}/mote`,
    size: [8, 16],
    additive: true,
    ramp: MALUS_RAMPS.amber,
    delay: (i) => (i / n) * 0.3,
    at: (i, t, r) => shift(at, (hash(r, i) - 0.5) * 2 * spread + Math.sin(t * 5 + r * 7) * 10, (hash(i, r) - 0.5) * spread + 60 * t),
    alpha: (i, t) => Math.min(ramp(t, 0, 0.15), 1 - ramp(t, 0.6, 1)) * (0.6 + 0.4 * Math.sin(t * 20 + i)),
    rot: () => 0,
  });

/** The removed crowd control flies back from `from` to its caster `to` on a lob (resolves on contact) and burns away there. */
export const ccFly = async (layer: Layer, from: Pt, to: Pt, secs = 0.4): Promise<void> => {
  const band = piece(layer, `${SHARED}/ccband`, 110, false, 24);
  const glow = greyPiece(layer, "glowg", 90, MALUS_RAMPS.amber);
  await over(layer, secs, (k) => {
    const t = ease.inOut(k);
    const m = { x: lerp(from.x, to.x, t), y: lerp(from.y, to.y, t) + 70 * 4 * t * (1 - t) };
    pose(band, m, k * 7, 0.8 + 0.2 * k, ramp(k, 0, 0.15));
    pose(glow, m, 0, 0.8, 0.6 * ramp(k, 0, 0.2));
  });
  drop(glow);
  void dissolveAway(layer, band, 0.5, (t) => pose(band, shift(to, 0, 10 - 20 * t), 7, 1.3 + 0.3 * t, 1), 0xe6e0f0, 0.12, 7);
};

/**
 * P Tao Giai, the owner's beat order (2026-12-02, all three candidates): the CC itself is the ally's status icon, P only shows
 * the answer. 1 an apple appears ON the ally's card and is eaten: a quick bite that dissolves the apple with a bright edge and
 * a small burst (`flair` adds the candidate's own light); the heal beat lands here. 2 an apple ICON rises from the card and
 * fades, like a floating number ("1 Apple used"). 3 the Pest pops in at the CENTRE of the CC caster's card (~0.3 s), holds
 * (~0.3 s) and shrinks into a small mark: no travel. Promise ~0.8 s at speed 1; the icon and the mark finish behind it.
 */
export const harvestBeats = async (ctx: VfxCtx, flair: (at: Pt) => void, edge = 0xffd27a): Promise<void> => {
  const { layer } = ctx;
  const { ally, foe, healBeat, markBeat } = passiveOf(ctx);
  const at = shift(ally, 0, 18);
  const apple = piece(layer, `${SHARED}/apple`, 44);
  const glow = greyPiece(layer, "glowg", 110, MALUS_RAMPS.amber);
  // 1 the apple appears on the card (0.2 s), then is bitten away (dissolve 0.25 s)
  await over(layer, 0.2, (t) => {
    const f = ease.out(t);
    pose(apple, at, Math.sin(t * 12) * 0.08, 0.5 + 0.5 * f + 0.08 * Math.sin(t * Math.PI), f);
    pose(glow, at, 0, 0.5 + 0.5 * f, 0.7 * f);
  });
  void dissolveAway(layer, apple, 0.25, (t) => pose(apple, at, 0, 1 + 0.12 * t, 1), edge, 0.14, 7);
  void over(layer, 0.3, (t) => pose(glow, at, 0, 1 + 0.4 * t, 0.7 * (1 - t))).then(() => drop(glow));
  flair(at);
  if (healBeat >= 0) ctx.onBeat?.(healBeat);
  // 2 the apple icon rises from the card and fades (background)
  const icon = piece(layer, `${SHARED}/apple`, 26);
  void over(layer, 0.75, (t) => pose(icon, shift(ally, 22, 40 + 70 * ease.out(t)), 0, 1, Math.min(ramp(t, 0, 0.15), 1 - ramp(t, 0.55, 1)))).then(() => drop(icon));
  // 3 the Pest on the CC caster's card: pop, hold, shrink into a small mark
  if (foe) {
    await wait(layer, 0.1);
    const pest = piece(layer, `${SHARED}/pest`, 70);
    const halo = greyPiece(layer, "glowg", 100, MALUS_RAMPS.amber);
    await over(layer, 0.22, (t) => {
      const f = ease.out(t);
      pose(pest, foe, 0, 0.3 + 0.8 * f - 0.1 * ramp(t, 0.7, 1), f);
      pose(halo, foe, 0, 0.6 + 0.4 * f, 0.6 * f);
    });
    if (markBeat >= 0) ctx.onBeat?.(markBeat);
    void over(layer, 0.9, (t) => {
      const s = 1 - 0.65 * ease.inOut(ramp(t, 0.33, 0.66));
      const wig = 1 + 0.06 * Math.sin(t * 30) * (1 - ramp(t, 0, 0.4));
      pose(pest, shift(foe, 0, 30 * ramp(t, 0.33, 0.66)), 0, s * wig, 1 - ramp(t, 0.8, 1), s * (2 - wig));
      pose(halo, foe, 0, 1, 0.6 * (1 - ramp(t, 0, 0.4)));
    }).then(() => drop(pest, halo));
  }
  await wait(layer, 0.2);
};

/**
 * Q on a target that carried Sâu Hại (owner rule 2026-12-02): the pest is torn out, briefly, at the centre of the card: it pops
 * up (0.15 s), is yanked down into the roots and burns away (dissolve, 0.3 s). Nothing stays: the Silence is the board's shared
 * look and icon, not a binding drawn by the skill.
 */
export const pestTornOut = async (layer: Layer, at: Pt, edge = AMBER): Promise<void> => {
  const bug = piece(layer, `${SHARED}/pest`, 60);
  await over(layer, 0.15, (t) => pose(bug, at, 0, 0.5 + 0.5 * ease.out(t), t));
  await dissolveAway(layer, bug, 0.3, (t) => pose(bug, shift(at, 0, -70 * ease.in(t)), Math.sin(t * 40) * 0.2, 1 - 0.3 * t, 1), edge, 0.14, 7);
};

/** Is this Q the one that burst the Phấn Hoa (pollen) mark (the gallery's extra key, or the engine's Silence landing with it)? */
export const pollenQ = (ctx: VfxCtx): boolean => ctx.meta?.form === "pollen" || (ctx.meta?.statuses ?? []).includes("silence");
