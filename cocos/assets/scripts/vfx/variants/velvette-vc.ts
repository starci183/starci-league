// Variant "velvette-vc" (owner 2026-12-05, per-skill spritesheet kit, same method as kaszhra-vc): every image is painted
// (resources/vfx/velvette/<skill>-<n>-spritesheet.png + .json, 1 cell = 1 card width W, true board size) and code only MOVES, SCALES,
// ROTATES, FADES and REPEATS it (ghosts along a flight, additive copies for light). No light is drawn by code. One global factor per skill
// (GB, GP, GQ, GE, GR), never one piece alone. Mockups: art/velvette/vfx/mockup/fx-*.png. Velvette never hits an enemy herself: she turns
// the enemy's OWN blows on its own team, so only the basic lands a hit of hers; Q / E / P / R draw the cause and never invent a hit.
// Every emission starts EXACTLY at the caster card centre (a flash frame covers the root), the first segment leaves straight toward the
// enemy row and only then bends to the target; flights are a head + a trail (head never stretched, ghosts spaced wider near the hit).
//   basic  flash on her card; a wine drop flies centre -> target centre (streak + droplets shed), splash + flash strip ON the card, jolt.
//   P      (redirect hook, no event) flash on her; a coin is tossed to the attacker, flips over it (halo, flash), then flies an outward arc
//          (comet + arrowhead) to the unit the engine really hit and lands with a glint ring. No jolt: the attacker's own basic is the hit.
//   Q      goblet-tip rises from her centre and tips; a wine blob arcs to the enemy hand point; one attack card per forced hop leaves the
//          hand, tumbles onto that attacker's card (flash + splash), then slides into the enemy grave with an ember trail. No hit of hers.
//   E      gold comet dashes to the protected ally; the parry crescent sweeps over the card, flash; the arrowhead curls up toward the enemy
//          row and fades mid-air (never lands: the enemy's own attack then shows where it goes).
//   R      starburst + goblet-toast rise at the BOARD centre, the wine crown bursts from the bowl (behind the goblet rim), droplets fly, then a
//          ribbon per distinct forced attacker (0 / 1 / 2 columns, mirrored) grows from the bowl to its card: glint ring + soft flash, no jolt.
// Three beats: gather -> HIT / contact -> soft fade. Nothing stays on the board. Keys: basic, P (also the redirect hook), Q, E, R.
import { angleOf, clamp, dist, ease, lerp, over, polar, shift, TAU, wait } from "../helpers";
import { basicKey, registerSkillVfx, setRedirectHook, skillKey } from "../registry";
import type { Hop, Pt, VfxCtx } from "../types";
import { drop, pose, preload, type Layer } from "./malus-common";
import { centreOf, createKit, hopsOf, jolt, smooth, W } from "./sheet-kit";
import { defineVariant } from "./index";
import "../scenarios/velvette";

const SKILLS = ["basic", "p", "q", "e", "r"];
const kit = createKit("vfx/velvette", SKILLS);
const { spr, sizeOf, strip, bits, flier } = kit;

/** One global factor per skill (tuned against art/velvette/vfx/mockup). */
const GB = 1.4;
const GP = 1.15;
const GQ = 1.25;
const GE = 1.3;
const GR = 1.8;

// ---- board helpers ----

/** The board rect the effects must stay in: the outer card centres plus half a card and the frame margin, vertically a bit more. */
const boardRect = (ctx: VfxCtx): { x0: number; x1: number; y0: number; y1: number } => {
  const all = [...ctx.rows.foe, ...ctx.rows.ally];
  const xs = all.map((p) => p.x);
  const ys = all.map((p) => p.y);
  return { x0: Math.min(...xs) - 0.8 * W, x1: Math.max(...xs) + 0.8 * W, y0: Math.min(...ys) - 1.3 * W, y1: Math.max(...ys) + 1.3 * W };
};

/** Slides the point `c` so a box with half-extents `hx`, `hy` around it stays inside the board rect. */
const fitC = (ctx: VfxCtx, c: Pt, hx: number, hy: number): Pt => {
  const r = boardRect(ctx);
  const f = (v: number, lo: number, hi: number, h: number): number => (hi - lo < 2 * h ? (lo + hi) / 2 : clamp(v, lo + h, hi - h));
  return { x: f(c.x, r.x0, r.x1, hx), y: f(c.y, r.y0, r.y1, hy) };
};

/** +1 when the enemy row lies above the ally row (the caster's "straight up"), else -1. */
const upOf = (ctx: VfxCtx): number => ((ctx.rows.foe[0]?.y ?? 1) >= (ctx.rows.ally[0]?.y ?? 0) ? 1 : -1);

/** Centre of the board's card standing on `at` (works without a full ctx: hooks only get the layer). */
const cen = (layer: Layer, at: Pt): Pt => centreOf({ layer } as VfxCtx, at);

const mid = (a: Pt, b: Pt): Pt => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

// ---- paths and flights ----

type Path = (u: number) => { p: Pt; rot: number };

/** Quadratic curve a -> b bent by control point c; rot follows the travel direction. */
const quad = (a: Pt, c: Pt, b: Pt): Path => (u) => {
  const m = 1 - u;
  const p = { x: m * m * a.x + 2 * m * u * c.x + u * u * b.x, y: m * m * a.y + 2 * m * u * c.y + u * u * b.y };
  return { p, rot: Math.atan2(2 * m * (c.y - a.y) + 2 * u * (b.y - c.y), 2 * m * (c.x - a.x) + 2 * u * (b.x - c.x)) };
};

/** Leaves `a` straight along `up` (y sign of the enemy row) for a while, then bends to `b` (the first segment is the launch direction). */
const launch = (a: Pt, b: Pt, up: number, k = 0.5): Path => {
  const ahead = (b.y - a.y) * up;
  const ch = clamp(dist(a, b) * k, 0.5 * W, Math.max(0.5 * W, 0.9 * ahead));
  return quad(a, { x: a.x + (b.x - a.x) * 0.1, y: a.y + up * ch }, b);
};

/** An arc a -> b bowing `out` (+1 up / -1 down) by `apex` px. */
const bow = (a: Pt, b: Pt, out: number, apex: number): Path => quad(a, shift(mid(a, b), 0, out * 2 * apex), b);

/** Flight time 0.18 s (near) .. 0.35 s (far). */
const secsFor = (d: number): number => clamp(0.18 + (0.17 * d) / (4 * W), 0.18, 0.35);

interface FlyOpts {
  skill: string;
  name: string;
  path: Path;
  secs: number;
  frame?: number;
  scale?: number;
  ghosts?: number;
  /** Stretched streak piece behind the head (a trail of the painted streak). */
  trail?: string;
  /** Painted comet laid behind the head (its tip touches the head). */
  tail?: string;
  /** Painted arrowhead leading the head. */
  lead?: string;
  /** Wine droplets shed along the path (skills that carry `droplets`). */
  shed?: number;
  /** Scale / alpha along the flight (u 0..1). */
  scaleAt?: (u: number) => number;
  alphaAt?: (u: number) => number;
}

/** A head + trail flight: ease-in acceleration, ghosts spaced wider as it speeds up, streak / comet behind, droplets shed. */
const fly = async (layer: Layer, o: FlyOpts): Promise<void> => {
  const sc = o.scale ?? 1;
  const st = o.trail ? spr(layer, o.skill, o.trail, 0, true) : null;
  const tl = o.tail ? spr(layer, o.skill, o.tail, 0, true) : null;
  const ld = o.lead ? spr(layer, o.skill, o.lead, 0, true) : null;
  const sw = o.trail ? sizeOf(o.skill, o.trail).w : 1;
  const tw = o.tail ? sizeOf(o.skill, o.tail).w : 1;
  const n = o.shed ?? 0;
  const ds = Array.from({ length: n }, (_, j) => ({
    p: spr(layer, o.skill, "droplets", j % 8),
    u0: 0.1 + (0.6 * j) / Math.max(1, n),
    a: (j % 2 ? 1 : -1) * (0.9 + 0.9 * ((j * 0.618) % 1)),
    v: 60 + 70 * ((j * 0.37) % 1),
  }));
  const head = flier(layer, o.skill, o.name, o.path, o.ghosts ?? 3, o.frame ?? 0, 0.35);
  await over(layer, o.secs, (t) => {
    const u = t * t; // ease-in: it speeds up into the hit
    const a = (o.alphaAt?.(u) ?? 1) * Math.min(1, t * 10);
    const s = sc * (o.scaleAt?.(u) ?? 1);
    head.set(u, a, t, s);
    const q = o.path(u);
    if (st) {
      const p0 = o.path(Math.max(0, u - 0.45)).p;
      pose(st, mid(p0, q.p), Math.atan2(q.p.y - p0.y, q.p.x - p0.x), (dist(p0, q.p) / sw) * 1.0, a * 0.95 * smooth(u, 0, 0.12), 0.9 * sc);
    }
    if (tl) pose(tl, polar(q.p, q.rot + Math.PI, (tw * sc) / 2 + 0.08 * W), q.rot, sc, a * 0.9 * smooth(u, 0, 0.12));
    if (ld) pose(ld, polar(q.p, q.rot, 0.3 * W * sc), q.rot, sc, a * 0.9);
    ds.forEach(({ p, u0, a: ang, v }) => {
      const age = (t - Math.sqrt(u0)) * o.secs;
      const at = o.path(u0);
      if (age < 0) return pose(p, at.p, 0, 1, 0);
      const d = polar(at.p, at.rot + ang, v * age);
      pose(p, shift(d, 0, -140 * age * age), age * 6 * ang, 0.8 * sc, (1 - smooth(age, 0.08, 0.3)) * a);
    });
  });
  head.done();
  drop(...ds.map((d) => d.p), ...(st ? [st] : []), ...(tl ? [tl] : []), ...(ld ? [ld] : []));
};

/** A painted light piece that swells and fades in place (halo, glint ring, ...). */
const glow = (layer: Layer, skill: string, name: string, at: Pt, scale: number, secs: number, rot = 0, a0 = 1): Promise<void> => {
  const g = spr(layer, skill, name, 0, true);
  return over(layer, secs, (t) => pose(g, at, rot, scale * (0.6 + 0.5 * ease.out(t)), a0 * Math.min(1, t * 8) * (1 - smooth(t, 0.35, 1)))).then(() => drop(g));
};

/** The flash strip centred on `at` (covers a root / marks a contact). */
const flash = (layer: Layer, skill: string, at: Pt, scale: number, secs = 0.3): Promise<void> => strip(layer, skill, "flash", at, { scale, secs, hot: 0.5 });

// ---- basic ----

const basic = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const up = upOf(ctx);
  for (const [i, h] of hopsOf(ctx).entries()) {
    const a = centreOf(ctx, h.from);
    const c = centreOf(ctx, h.to);
    void flash(layer, "basic", a, GB * 0.45, 0.25);
    if (h.kind !== "damage" || dist(a, c) < 8) {
      await wait(layer, 0.12);
      ctx.onBeat?.(i);
      continue;
    }
    await fly(layer, { skill: "basic", name: "drop", path: launch(a, c, up, 0.35), secs: secsFor(dist(a, c)), scale: GB, ghosts: 3, trail: "streak", shed: 5 });
    // HIT: on the card
    const at = fitC(ctx, c, 0.4 * W * GB, 0.2 * W * GB);
    ctx.onBeat?.(i);
    jolt(layer, h.to, 5, angleOf(a, c));
    void strip(layer, "basic", "splash", at, { scale: GB * 1.3, secs: 0.5, hot: 0.35 });
    void flash(layer, "basic", at, GB * 1.0, 0.32);
    void bits(layer, "basic", at, 5, { item: "droplets", additive: false, cone: TAU, speed: 130, life: 0.45, gravity: 160, radius: 8, size: GB });
    await wait(layer, 0.07); // hit-stop
    await wait(layer, 0.1);
  }
  await wait(layer, 0.2);
};

// ---- P Turn the Tables: the coin that bends an enemy basic onto its own ally ----

/** The redirect (hook before the enemy basic, or the gallery key): `attacker` is the enemy that attacks, `target` the unit the engine really hits. */
const redirect = async (layer: Layer, attacker: Pt, target: Pt, owner: Pt): Promise<void> => {
  const o = cen(layer, owner);
  const a = cen(layer, attacker);
  const b = cen(layer, target);
  const up = a.y >= o.y ? 1 : -1; // outward = away from the river, toward the attacker's row
  void flash(layer, "p", o, GP * 0.45, 0.25);
  // 1. toss: coin (35 degrees) + comet, owner -> attacker, up first then an arc
  await fly(layer, { skill: "p", name: "coin", frame: 1, path: launch(o, a, up, 0.6), secs: 0.28, scale: GP, ghosts: 2, tail: "comet", trail: "streak" });
  // 2. over the attacker the coin flips (1 0 1 2 3 2 1 0 1; the back half is mirrored), halo behind, flash
  const halo = spr(layer, "p", "halo", 0, true);
  const coin = [0, 1, 2, 3].map((i) => spr(layer, "p", "coin", i));
  const seq = [1, 0, 1, 2, 3, 2, 1, 0, 1];
  void flash(layer, "p", a, GP * 0.8, 0.35);
  await over(layer, 0.32, (t) => {
    const k = Math.min(seq.length - 1, Math.floor(t * seq.length));
    const at = shift(a, 0, 0.14 * W * Math.sin(Math.PI * t));
    pose(halo, a, 0, GP * (0.8 + 0.4 * t), 0.85 * smooth(t, 0, 0.25) * (1 - smooth(t, 0.8, 1)));
    coin.forEach((c, i) => pose(c, at, 0, GP * (k >= 5 && k <= 7 ? -1 : 1), i === seq[k] ? 1 : 0, GP));
  });
  drop(halo);
  // 3. the coin flies an outward arc to the unit the engine hit; nothing to draw when attacker and target are the same card
  if (dist(a, b) > 0.5 * W) {
    drop(...coin);
    const apex = clamp(0.5 * W + 0.2 * dist(a, b), 0, 1.1 * W);
    await fly(layer, { skill: "p", name: "coin", frame: 1, path: bow(a, b, up, apex), secs: 0.42, scale: GP * 1.1, ghosts: 4, tail: "comet", trail: "streak", lead: "arrow" });
    void glow(layer, "p", "glint", b, GP * 1.1, 0.45);
    void flash(layer, "p", b, GP * 0.6, 0.3);
    const ghost = spr(layer, "p", "coin", 1);
    await over(layer, 0.22, (t) => pose(ghost, b, 0, GP * (1 + 0.1 * t), 1 - smooth(t, 0, 1)));
    drop(ghost);
  } else {
    await over(layer, 0.2, (t) => coin.forEach((c, i) => pose(c, a, 0, GP, i === 1 ? 1 - smooth(t, 0, 1) : 0, GP)));
    drop(...coin);
  }
  await wait(layer, 0.05);
};

const turnTheTables = (ctx: VfxCtx): Promise<void> => redirect(ctx.layer, ctx.to[0] ?? ctx.rows.foe[1], ctx.to[1] ?? ctx.rows.foe[4], ctx.from);

// ---- Q Change of Fortune: a goblet pours the enemy's own attack cards out of its hand ----

const changeOfFortune = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const up = upOf(ctx);
  const c = centreOf(ctx, ctx.from);
  const forced: Hop[] = ctx.meta?.forced?.length
    ? ctx.meta.forced
    : [
        { from: ctx.rows.foe[2], to: ctx.rows.foe[1], kind: "damage" },
        { from: ctx.rows.foe[3], to: ctx.rows.foe[4], kind: "damage" },
      ];
  // the enemy hand point, kept inside the visible board area (the cards come FROM the hand)
  const hand = fitC(ctx, ctx.anchors.handFoe, 0.2 * W, 0.2 * W);
  const grave = ctx.anchors.graveFoe;
  const side = hand.x < c.x ? -1 : 1;
  void flash(layer, "q", c, GQ * 0.55, 0.3);
  // goblet-tip rises ~0.6 W and tips in (rotation -60 deg -> 0 = its painted pour angle), mirrored toward a hand on the left
  const gob = spr(layer, "q", "goblet-tip");
  const gs = sizeOf("q", "goblet-tip");
  const place = (k: number, tip: number, a: number): Pt => {
    const at = shift(c, 0, up * 0.6 * W * ease.out(k));
    pose(gob, at, -side * (1 - ease.out(tip)) * 1.05, GQ * side, a, GQ);
    return at;
  };
  await over(layer, 0.3, (t) => place(t, t, Math.min(1, t * 6)));
  const at0 = place(1, 1, 1);
  // the wine blob leaves the lip (down-right of the painted goblet) in a high arc to the hand point
  const lip = { x: at0.x + side * 0.4 * gs.w * GQ, y: at0.y - 0.2 * gs.h * GQ * up };
  const arc = quad(lip, { x: lerp(lip.x, hand.x, 0.3), y: lip.y + up * Math.max(0.9 * W, 0.9 * (hand.y - lip.y) * up) }, hand);
  // lead D 2026-12-06 (vv-ondspot-v2): the toast is the cast on her own card; nothing flies to the hand (the text only forces the cards)
  void arc; void lip;
  void over(layer, 0.3, (t) => place(1, 1 - ease.in(t), 1 - smooth(t, 0.35, 1))).then(() => drop(gob));
  await wait(layer, 0.12);
  void flash(layer, "q", hand, GQ * 0.6, 0.3);
  void strip(layer, "q", "splash", hand, { scale: GQ * 0.5, secs: 0.4, hot: 0.2 });
  await wait(layer, 0.2);
  // one card per forced hop, ~0.15 s apart: hand -> the attacker's card (tumbling), flash + small splash, then into the grave with embers
  await Promise.all(
    forced.map(async (h, k) => {
      await wait(layer, 0.15 * k);
      const dst = centreOf(ctx, h.from);
      const spin = (path: Path, turns: number): Path => (u) => ({ p: path(u).p, rot: turns * TAU * u });
      await fly(layer, { skill: "q", name: "atkcard", path: spin(launch(hand, dst, -up, 0.3), 1.5), secs: secsFor(dist(hand, dst)), scale: GQ * 1.25, ghosts: 3 });
      void flash(layer, "q", dst, GQ * 0.55, 0.25);
      void strip(layer, "q", "splash", dst, { scale: GQ * 0.55, secs: 0.4, hot: 0.2 });
      await wait(layer, 0.1);
      await fly(layer, { skill: "q", name: "atkcard", path: spin(quad(dst, shift(mid(dst, grave), 0, 0.5 * W), grave), 0.5), secs: 0.4, scale: GQ * 1.25, scaleAt: (u) => 1 - 0.55 * u, alphaAt: (u) => 1 - smooth(u, 0.6, 1), ghosts: 2, tail: "comet" });
    }),
  );
  await wait(layer, 0.1);
};

// ---- E Redirect: the parry that bends an enemy blow ----

const redirectE = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const up = upOf(ctx);
  const c = centreOf(ctx, ctx.from);
  const ally = centreOf(ctx, ctx.to[0] ?? ctx.meta?.protect?.[0] ?? ctx.from);
  void flash(layer, "e", c, GE * 0.5, 0.3);
  // lead D 2026-12-06 (vv-ondspot-v2): E only REDIRECTS, so nothing travels: a short flare on her card, then the parry plays ON the ally
  await wait(layer, 0.12);
  // the crescent sweeps over the card's upper half (scale 0.7 -> 1, rotation -20 -> 0 deg), halo behind, flash on the centre
  // the halo is created first so it sits BEHIND the crescent (creation order = draw order)
  const hz = spr(layer, "e", "halo", 0, true);
  const cr = spr(layer, "e", "crescent", 0, true);
  const cr2 = spr(layer, "e", "crescent", 0, true);
  const GC = GE * 1.6;
  // slid inside the real board rect at the corner lanes (the crescent is ~1.35 W x GC wide)
  const top = fitC(ctx, shift(ally, 0, up * 0.2 * W), 0.5 * sizeOf("e", "crescent").w * GC, 0.2 * W);
  await over(layer, 0.25, (t) => {
    const e = ease.out(t);
    pose(hz, ally, 0, GE * (0.8 + 0.3 * e), 0.7 * smooth(t, 0, 0.5));
    const rot = (-20 * Math.PI) / 180 * (1 - e) * (c.x > ally.x ? -1 : 1);
    pose(cr, top, rot, GC * (0.7 + 0.3 * e), Math.min(1, t * 5), GC * (0.7 + 0.3 * e) * up);
    pose(cr2, top, rot, GC * (0.72 + 0.3 * e), 0.8 * Math.min(1, t * 5), GC * (0.72 + 0.3 * e) * up);
  });
  void flash(layer, "e", ally, GE * 0.9, 0.35);
  void over(layer, 0.6, (t) => {
    pose(cr, top, 0, GC, 1 - smooth(t, 0.35, 1), GC * up);
    pose(cr2, top, 0, GC * 1.02, 0.8 * (1 - smooth(t, 0.2, 0.8)), GC * 1.02 * up);
    pose(hz, ally, 0, GE * 1.1, 0.7 * (1 - smooth(t, 0, 0.8)));
  }).then(() => drop(cr, cr2, hz));
  // the redirect, on the spot: the arrowhead flicks out of the crescent and turns toward the enemy row, moving at most ~0.3 W, then fades
  // (the enemy's own blow then plays to its new target; this VFX never travels to it)
  const cx = [...ctx.rows.foe, ...ctx.rows.ally].reduce((s, p) => s + p.x, 0) / (ctx.rows.foe.length + ctx.rows.ally.length);
  const dirX = Math.sign(cx - ally.x || 1);
  const arw = spr(layer, "e", "arrow", 0, true);
  const a0 = shift(top, 0, up * 0.05 * W);
  await over(layer, 0.45, (t) => {
    const e = ease.out(t);
    // painted arrow points along +x at rot 0 (as in fly()): start straight toward the enemy row, turn 45 deg toward the board centre
    const ang = Math.atan2(up, dirX * e);
    const p = { x: a0.x + dirX * 0.18 * W * e, y: a0.y + up * 0.22 * W * e };
    pose(arw, p, ang, GE * (1.0 + 0.3 * e), Math.min(1, t * 6) * (1 - smooth(t, 0.55, 1)));
  }).then(() => drop(arw));
  await wait(layer, 0.05);
};

// ---- R Last Call: toast at the river centre, the wine crown, a ribbon to every forced attacker ----

/** Root / tip of each painted ribbon as fractions of its box (art/velvette/vfx/_work/velvette_split.py). */
const RIB = [
  { name: "ribbon-0", rx: 0.073, ry: 0.997, tx: 0.445, ty: 0.003 },
  { name: "ribbon-1", rx: 0.001, ry: 0.997, tx: 0.948, ty: 0 },
  { name: "ribbon-2", rx: 0.002, ry: 0.997, tx: 0.961, ty: 0.003 },
];

const lastCall = async (ctx: VfxCtx): Promise<void> => {
  const { layer, rows } = ctx;
  const up = upOf(ctx);
  const all = [...rows.foe, ...rows.ally];
  // the board centre: mean x of the 10 slots, the river between the two rows
  const c0 = { x: all.reduce((s, p) => s + p.x, 0) / all.length, y: all.reduce((s, p) => s + p.y, 0) / all.length };
  const spacing = Math.abs(rows.foe[rows.foe.length - 1].x - rows.foe[0].x) / Math.max(1, rows.foe.length - 1);
  // distinct forced attackers (fallback: every enemy), by card
  const src = ctx.meta?.forced?.length ? ctx.meta.forced.map((h) => h.from) : rows.foe;
  const cards = src.filter((p, i) => src.findIndex((q) => dist(p, q) < 6) === i).map((p) => centreOf(ctx, p));
  void flash(layer, "r", centreOf(ctx, ctx.from), GR * 0.5, 0.3);
  const gs = sizeOf("r", "goblet-toast");
  const cs = sizeOf("r", "crown");
  // creation order = draw order: starburst, ribbons, crown (behind the goblet rim), goblet
  const burst = spr(layer, "r", "starburst", 0, true);
  const ribs = cards.map((p) => {
    const col = clamp(Math.round(Math.abs(p.x - c0.x) / spacing), 0, 2);
    return { p, spec: RIB[col], piece: spr(layer, "r", RIB[col].name), mir: p.x >= c0.x ? 1 : -1 };
  });
  const crown = spr(layer, "r", "crown");
  const gob = spr(layer, "r", "goblet-toast");
  let sc = 0.6;
  const bowl = (): Pt => ({ x: c0.x - 0.03 * W * GR, y: c0.y + up * 0.05 * gs.h * GR * sc });
  const setG = (k: number, a: number): void => {
    sc = k < 0.6 ? lerp(0.6, 1.05, ease.out(k / 0.6)) : lerp(1.05, 1, (k - 0.6) / 0.4);
    pose(gob, shift(c0, 0, -up * (0.3 * W * (1 - ease.out(Math.min(1, k * 1.6))) + 0.25 * gs.h * GR * sc)), 0, GR * sc, a, GR * sc * up);
  };
  await over(layer, 0.35, (t) => {
    setG(t, Math.min(1, t * 5));
    pose(burst, c0, 0, GR * (0.3 + 0.35 * ease.out(t)), smooth(t, 0, 0.5));
  });
  // the crown bursts up from the bowl, droplets fly out
  const wine = bowl();
  void bits(layer, "r", wine, 10, { item: "droplets", additive: false, dir: Math.PI / 2 * up, cone: Math.PI * 1.3, speed: 220, life: 0.6, gravity: 220, radius: 10, size: GR });
  const rootOf = (spec: (typeof RIB)[number], root: Pt, mir: number, sx: number, sy: number, a: number, piece: (typeof ribs)[number]["piece"], size: { w: number; h: number }): void =>
    pose(piece, { x: root.x + mir * (0.5 - spec.rx) * size.w * sx, y: root.y + up * (spec.ry - 0.5) * size.h * sy }, 0, mir * sx, a, up * sy);
  const fit = ribs.map(({ p, spec }) => {
    const size = sizeOf("r", spec.name);
    const tdx = (spec.tx - spec.rx) * size.w;
    const tdy = (spec.ry - spec.ty) * size.h;
    return { size, sx: tdx > 0.3 * W ? clamp(Math.abs(p.x - wine.x) / tdx, 0.6, 1.8) : 1, sy: clamp((Math.abs(p.y - wine.y) + 0.35 * W) / tdy, 1.2, 2.4) };
  });
  const T = 0.32;
  await over(layer, 0.28 + 0.06 * ribs.length + T, (t) => {
    const s = t * (0.28 + 0.06 * ribs.length + T);
    const ck = ease.out(clamp(s / 0.3, 0, 1));
    pose(crown, { x: wine.x, y: wine.y + up * (0.38 * cs.h * GR * ck) }, 0, GR * ck, Math.min(1, s * 8) * (1 - smooth(s, 0.45, 0.9)), GR * ck * up);
    setG(0.35 + Math.min(0.65, s * 1.2), 1);
    ribs.forEach(({ spec, piece, mir }, i) => {
      const g = ease.out(clamp((s - 0.12 - 0.06 * i) / T, 0, 1));
      rootOf(spec, wine, mir, fit[i].sx * Math.max(0.01, g), fit[i].sy * Math.max(0.01, g), Math.min(1, g * 3), piece, fit[i].size);
    });
    pose(burst, c0, 0, GR * 0.65, 1 - smooth(s, 0.3, 0.95));
  });
  // each ribbon ends on its enemy card: glint ring + soft flash (no jolt: the forced basics that follow are the hits)
  ribs.forEach(({ p }, i) => {
    void wait(layer, 0.04 * i).then(() => {
      void glow(layer, "r", "glint", p, GR * 1.1, 0.45);
      void flash(layer, "r", p, GR * 0.55, 0.3);
    });
  });
  await over(layer, 0.4, (t) => {
    const a = 1 - smooth(t, 0.2, 1);
    setG(1, a);
    ribs.forEach(({ spec, piece, mir }, i) => rootOf(spec, wine, mir, fit[i].sx, fit[i].sy, a, piece, fit[i].size));
  });
  drop(burst, crown, gob, ...ribs.map((r) => r.piece));
  await wait(layer, 0.05);
};

defineVariant("velvette-vc", "velvette", "Nữ chủ quán: đồng xu, chén rượu, bài và dải lụa (sheet theo chiêu)", () => {
  preload(SKILLS.map((k) => kit.sheetPath(k)));
  kit.loadSheets();
  registerSkillVfx(basicKey("velvette"), basic, "Đánh thường");
  registerSkillVfx(skillKey("velvette", "p"), turnTheTables, "Nội tại (Lật Kèo)");
  registerSkillVfx(skillKey("velvette", "q"), changeOfFortune, "Đổi Vận (Q)");
  registerSkillVfx(skillKey("velvette", "e"), redirectE, "Đổi Hướng (E) v3-onspot");
  registerSkillVfx(skillKey("velvette", "r"), lastCall, "Chầu Cuối (R)");
  setRedirectHook("velvette", (layer, attacker, target, owner) => redirect(layer, attacker, target, owner));
});
