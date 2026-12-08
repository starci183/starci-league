// Variant "krillmaw" (art/krillmaw/vfx): painted sprite sheets only, code only moves, scales, rotates, fades and repeats them.
// Sheets (resources/vfx/krillmaw/<skill>-<n>-spritesheet): basic (bubble, flare, splash strip, drop), p (current ribbon, gulp strip, mote),
// q (acid bubble, burst strip, flare, fizz, wisp), e (spout strip, glob, splash strip, drop), r (column strip, waves, crown strip, flare, mist, spray).
// Painted-only rule: no Graphics, no custom materials, no code-drawn shapes; every piece is a Sprite child of ctx.layer (copies such as Mirri
// or Lirien E replay the effect inside a wrapper node and recolour every Sprite under it).
// Krillmaw is a MARKSMAN: everything is emitted from the CENTRE of his card and flies toward the enemy row (forward = sign(target.y - from.y)).
// Keys:
//   basic_krillmaw  per hop: flare on the caster, bubble flies on a bezier (accelerates, 3 ghosts, drops shed), splash + drops + jolt on the target.
//   P / krillmaw_hunger  three current ribbons spiral INTO the caster centre, motes are pulled in, one gulp bloom, a tiny jolt.
//   Q               flare, the acid bubble (+ additive copy) is lobbed in a high arc, burst strip + fizz + wisps + jolt on the target.
//   E (cast)        self only: the spout rises from the caster centre (base at the centre), drops. Nothing reaches the enemies.
//   krillmaw_splash one glob per spread hop from the main target to each other enemy on a shallow forward arc, splash + drops on arrival.
//   R               flare on the caster, then at the target: mist, waves rise, the column rises behind them, hit-stop, crown + spray, sinks away.
import { defineReactions, defineStackReactions } from "../reactions";
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import type { Hop, Pt, VfxCtx } from "../types";
import { defineVariant } from "./index";
import { clamp, dist, drop, ease, hash, lerp, makeKit, over, polar, pose, shift, smooth, TAU, wait, type Layer, type Piece } from "./sheetkit";
import "../scenarios/krillmaw";

const KIT = makeKit("vfx/krillmaw", ["basic", "p", "q", "e", "r"]);
const { W, spr, bits, strip, centreOf, hopsOf, jolt, flier, framesOf } = KIT;

/** The real board rect as seen from the rows (cards centres +- 0.6 W), never assuming the board is centred at x = 0. */
interface Bounds {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

const boundsOf = (ctx: VfxCtx): Bounds => {
  const all = [...ctx.rows.ally, ...ctx.rows.foe, ctx.from];
  const xs = all.map((p) => p.x);
  const ys = all.map((p) => p.y);
  return { x0: Math.min(...xs) - 0.6 * W, x1: Math.max(...xs) + 0.6 * W, y0: Math.min(...ys) - 0.6 * W, y1: Math.max(...ys) + 0.6 * W };
};

const keep = (b: Bounds, p: Pt): Pt => ({ x: clamp(p.x, b.x0, b.x1), y: clamp(p.y, b.y0, b.y1) });

/** Hits the engine emitted away from the caster; the VFX never invents a target. */
const hitsOf = (ctx: VfxCtx): { hop: Hop; i: number }[] =>
  hopsOf(ctx)
    .map((hop, i) => ({ hop, i }))
    .filter(({ hop }) => hop.kind === "damage" && dist(hop.to, ctx.from) > 20);

/** 1 when the enemy row lies above the caster (side A), -1 below (side B). */
const forwardOf = (from: Pt, to: Pt): number => Math.sign(to.y - from.y) || 1;

/** Cubic bezier point and heading at u. */
const cubic = (a: Pt, b: Pt, c: Pt, d: Pt, u: number): { p: Pt; rot: number } => {
  const v = 1 - u;
  const p = { x: v ** 3 * a.x + 3 * v * v * u * b.x + 3 * v * u * u * c.x + u ** 3 * d.x, y: v ** 3 * a.y + 3 * v * v * u * b.y + 3 * v * u * u * c.y + u ** 3 * d.y };
  const dx = 3 * v * v * (b.x - a.x) + 6 * v * u * (c.x - b.x) + 3 * u * u * (d.x - c.x);
  const dy = 3 * v * v * (b.y - a.y) + 6 * v * u * (c.y - b.y) + 3 * u * u * (d.y - c.y);
  return { p, rot: Math.atan2(dy, dx) };
};

/** A piece posed far off the board. */
const hide = (p: Piece): void => pose(p, { x: 0, y: -4000 }, 0, 1, 0);

/** A quick flare pop on a point: grows and fades. */
const pop = (layer: Layer, skill: string, at: Pt, secs: number, scale = 1): Promise<void> => {
  const f = spr(layer, skill, "flare");
  return over(layer, secs, (t) => pose(f, at, 0, scale * (0.7 + 0.5 * ease.out(t)), 1 - t)).then(() => drop(f));
};

// ---- a standing strip whose BASE sits on a point (spout, column, waves) ----

interface Rise {
  secs: number;
  /** +1 grows up the screen, -1 mirrored (rot PI) down. */
  up: number;
  /** Max height in px (the board's top); the piece is scaled down to fit. */
  cap: number;
  /** Height factor over time (0..1 of the run). */
  grow: (t: number) => number;
  /** Alpha over time. */
  fade: (t: number) => number;
  hot?: number;
}

/** Crossfades the frames of a strip while it grows from its base; the centre is base + h * scale / 2 forward. Returns the finished promise. */
const riseStrip = (layer: Layer, skill: string, name: string, base: Pt, o: Rise): Promise<void> => {
  const n = framesOf(skill, name);
  const st = Array.from({ length: n }, (_, i) => ({ p: spr(layer, skill, name, i), h: o.hot ? spr(layer, skill, name, i, true) : null }));
  return over(layer, o.secs, (t) => {
    const pos = Math.min(1, t / 0.7) * (n - 1);
    const hMax = Math.max(...st.map(({ p }) => p.h));
    const capK = Math.min(1, o.cap / Math.max(1, hMax));
    const sy = capK * o.grow(t);
    st.forEach(({ p, h }, i) => {
      let a = clamp(1 - Math.abs(pos - i), 0, 1);
      if (i === n - 1) a = Math.max(a, clamp(pos - (n - 2), 0, 1));
      a *= o.fade(t);
      const at = { x: base.x, y: base.y + o.up * ((p.h * sy) / 2) };
      pose(p, at, o.up > 0 ? 0 : Math.PI, capK, a, sy);
      if (h) pose(h, at, o.up > 0 ? 0 : Math.PI, capK * 1.02, a * (o.hot ?? 0) * (1 - 0.5 * t), sy * 1.02);
    });
  }).then(() => st.forEach(({ p, h }) => drop(p, ...(h ? [h] : []))));
};

// ---- basic and Q: the shot ----

interface Shot {
  skill: "basic" | "q";
  piece: "bubble" | "acid";
  lob: boolean;
  ghosts: number;
  /** Flight time (s) near / far. */
  fly: [number, number];
  stop: number;
  /** Scale of the flying piece over u. */
  size: (u: number) => number;
  hit: "splash" | "burst";
  hitScale: number;
  shedItem: string;
  jolt: number;
}

const BASIC: Shot = { skill: "basic", piece: "bubble", lob: false, ghosts: 3, fly: [0.2, 0.34], stop: 0.07, size: () => 1, hit: "splash", hitScale: 1, shedItem: "drop", jolt: 5 };
const Q: Shot = { skill: "q", piece: "acid", lob: true, ghosts: 3, fly: [0.42, 0.6], stop: 0.1, size: (u) => 0.85 + 0.25 * Math.sin(Math.PI * u), hit: "burst", hitScale: 1.1, shedItem: "wisp", jolt: 12 };

/** One shot at `hop.to`: pop on the caster, the piece leaves straight forward then bends to the target, impact. */
const shoot = async (ctx: VfxCtx, hop: Hop, i: number, o: Shot): Promise<void> => {
  const { layer } = ctx;
  const b = boundsOf(ctx);
  const me = centreOf(ctx, ctx.from);
  let end = centreOf(ctx, hop.to);
  const sign = forwardOf(me, end);
  void pop(layer, o.skill, me, 0.12, o.skill === "q" ? 1.1 : 0.9);
  const fl = flier(layer, o.skill, o.piece, (u) => {
    const d = dist(me, end);
    const p1 = o.lob ? { x: me.x, y: me.y + sign * (0.5 * d + 0.9 * W) } : { x: me.x, y: me.y + sign * (0.25 * d + 0.2 * W) };
    const p2 = o.lob ? { x: end.x, y: end.y + sign * (0.6 * d * 0.4 + 0.9 * W) } : { x: end.x - (end.x - me.x) * 0.25, y: end.y - sign * 0.2 * d };
    const c = cubic(me, p1, p2, end, u);
    // round objects (bubble, acid bubble) never spin with the path: their glint and flames stay upright
    return { p: keep(b, c.p), rot: 0 };
  }, o.ghosts, 0, 0); // v4: no additive hot twin (the cyan/green core stays its own colour)
  const secs = lerp(o.fly[0], o.fly[1], clamp(dist(me, end) / (4 * W), 0, 1));
  let shed = 0;
  await over(layer, secs, (t) => {
    end = centreOf(ctx, hop.to);
    const u = o.lob ? ease.inOut(t) : ease.in(t);
    fl.set(u, 1, o.lob ? 0.5 : u, o.size(u));
    const k = Math.floor(t * 7);
    if (k > shed && t < 0.9) {
      shed = k;
      const c = cubic(me, me, end, end, u);
      void bits(layer, o.skill, keep(b, c.p), 2, { item: o.shedItem, cone: TAU, speed: 40, life: 0.35, gravity: o.skill === "q" ? -20 : 80, radius: 4, size: 0.9 });
    }
  });
  fl.done();
  end = centreOf(ctx, hop.to);
  ctx.onBeat?.(i);
  await wait(layer, o.stop);
  const at = shift(end, 0, -0.12 * W);
  void strip(layer, o.skill, o.hit, at, { scale: o.hitScale, secs: o.skill === "q" ? 0.5 : 0.4, hot: 0 });
  void bits(layer, o.skill, at, o.skill === "q" ? 7 : 6, { item: o.skill === "q" ? "fizz" : "drop", dir: Math.PI / 2, cone: o.skill === "q" ? TAU : 1.5, speed: o.skill === "q" ? 70 : 150, life: o.skill === "q" ? 0.7 : 0.45, gravity: o.skill === "q" ? -40 : 200, radius: 8, size: 1 });
  if (o.skill === "q") void bits(layer, "q", at, 5, { item: "wisp", dir: Math.PI / 2, cone: 2.2, speed: 90, life: 0.5, gravity: -30, radius: 8, size: 1 });
  jolt(layer, hop.to, o.jolt, sign > 0 ? Math.PI / 2 : -Math.PI / 2);
};

// ---- E torrent (round 2, fx-e.png): the armed basic is ONE water torrent column from the caster centre to the main target centre ----

/** Set by the E cast: the next basic within 10 s is the torrent (the engine fires the spread reaction on that hit). */
let eArmedAt = -1;
/** When the last torrent crowned its target: the spread reaction then throws its arcs from that crown instead of bursting again. */
let torrentAt = -1;

/** The torrent strip (3 growth stages, base at the rect bottom) stands on the caster centre and reaches the target centre along the line
 * between them. Uniform scale up to 1.25 x the painted width, the rest of a long (diagonal) reach is length only. Lingers while the
 * spread arcs leave its crown. */
const torrent = async (ctx: VfxCtx, hop: Hop, i: number): Promise<void> => {
  const { layer } = ctx;
  const n = framesOf("e", "torrent");
  const col = Array.from({ length: n }, (_, k) => spr(layer, "e", "torrent", k));
  const hMax = Math.max(1, ...col.map((p) => p.h));
  const draw = (grow: number, fade: number): void => {
    const me = centreOf(ctx, ctx.from);
    const end = centreOf(ctx, hop.to);
    const len = Math.max(0.5 * W, dist(me, end));
    const rot = Math.atan2(-(end.x - me.x), end.y - me.y);
    const ux = (end.x - me.x) / len;
    const uy = (end.y - me.y) / len;
    const pos = clamp(grow / 0.8, 0, 1) * (n - 1);
    const sy = (len / hMax) * (0.25 + 0.75 * ease.out(clamp(grow, 0, 1)));
    const sx = Math.min(1.25, len / hMax) * (0.85 + 0.15 * clamp(grow, 0, 1));
    col.forEach((p, j) => {
      let a = clamp(1 - Math.abs(pos - j), 0, 1);
      if (j === n - 1) a = Math.max(a, clamp(pos - (n - 2), 0, 1));
      const half = (p.h * sy) / 2;
      pose(p, { x: me.x + ux * half, y: me.y + uy * half }, rot, sx, a * smooth(grow, 0, 0.12) * (1 - fade), sy);
    });
  };
  const me = centreOf(ctx, ctx.from);
  void bits(layer, "e", me, 8, { item: "drop", dir: forwardOf(me, centreOf(ctx, hop.to)) * (Math.PI / 2), cone: 1.4, speed: 170, life: 0.5, gravity: 160, radius: 0.15 * W, size: 1 });
  await over(layer, 0.34, (t) => draw(t, 0));
  ctx.onBeat?.(i);
  torrentAt = Date.now();
  const end = centreOf(ctx, hop.to);
  void strip(layer, "e", "land", end, { secs: 0.5, scale: 1.45, hot: 0 });
  void bits(layer, "e", end, 10, { item: "drop", dir: Math.PI / 2, cone: 2.6, speed: 190, life: 0.55, gravity: 220, radius: 0.15 * W, size: 1 });
  jolt(layer, hop.to, 8, forwardOf(me, end) > 0 ? Math.PI / 2 : -Math.PI / 2);
  // the column stays a beat (the arcs split from its crown), then drains
  void over(layer, 1.05, (t) => draw(1, smooth(t, 0.55, 1))).then(() => drop(...col));
  await wait(layer, 0.12);
};

const shooter = (o: Shot) => async (ctx: VfxCtx): Promise<void> => {
  const hits = hitsOf(ctx);
  if (!hits.length) {
    await pop(ctx.layer, o.skill, centreOf(ctx, ctx.from), 0.2);
    return;
  }
  const armed = o.skill === "basic" && eArmedAt > 0 && Date.now() - eArmedAt < 10000;
  if (o.skill === "basic") eArmedAt = -1;
  if (armed) {
    // the engine folds the Torrent splash hits into this basic's hops: ONE torrent column to the main target, then the spread arcs
    // leave its crown for every other enemy at once (fx-e.png), each landing with its own splash on its beat
    const [main, ...rest] = hits;
    await torrent(ctx, main.hop, main.i);
    await Promise.all(rest.map(({ hop, i }, k) => glob(ctx, { ...hop, from: main.hop.to }, i, k)));
    await wait(ctx.layer, 0.15);
    return;
  }
  for (const { hop, i } of hits) {
    await shoot(ctx, hop, i, o);
    await wait(ctx.layer, 0.04);
  }
};

// ---- P Hunger: three ribbons spiral into the caster centre ----

const hunger = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const c = centreOf(ctx, ctx.from);
  // review 3: the mockup whirlpool is denser: three big ribbons plus three smaller ones half a turn behind them
  // round 2 (fx-p.png): a dense painted whirlpool spins on the card (3 growth stages), drawn under the ribbons
  const nv = framesOf("p", "vortex");
  const vortex = Array.from({ length: nv }, (_, k) => spr(layer, "p", "vortex", k));
  const swirl = (t: number, out: number): void => {
    const pos = clamp(t / 0.6, 0, 1) * (nv - 1);
    vortex.forEach((p, j) => {
      let a = clamp(1 - Math.abs(pos - j), 0, 1);
      if (j === nv - 1) a = Math.max(a, clamp(pos - (nv - 2), 0, 1));
      pose(p, c, 1.2 - 3.2 * t - 1.5 * out, (0.95 + 0.15 * ease.out(t)) * (1 - 0.45 * out), a * smooth(t, 0, 0.15) * (1 - out));
    });
  };
  const ribbons = [0, 1, 2, 3, 4, 5].map(() => spr(layer, "p", "current"));
  const motes = Array.from({ length: 14 }, (_, i) => ({ p: spr(layer, "p", "mote", i % 6), a: hash(i, 3) * TAU, r: (0.9 + 0.4 * hash(i, 4)) * W, d: 0.2 * hash(i, 5) }));
  const SECS = 0.55;
  await over(layer, SECS, (t) => {
    const k = ease.in(t);
    swirl(t, 0);
    ribbons.forEach((p, i) => {
      const small = i >= 3;
      const a = (i * TAU) / 3 + (small ? Math.PI / 3 : 0) + 2.2 * k;
      const r = lerp((small ? 0.6 : 0.85) * W, 0.1 * W, k);
      pose(p, polar(c, a, r), a + Math.PI / 2 + 0.35, lerp(small ? 0.7 : 1, 0.45, k), smooth(t, 0, 0.15) * (1 - smooth(t, 0.85, 1)));
    });
    motes.forEach(({ p, a, r, d }) => {
      const kk = ease.in(clamp((t - d) / (1 - d), 0, 1));
      pose(p, polar(c, a + 1.2 * kk, lerp(r, 0.05 * W, kk)), 0, 1 - 0.5 * kk, smooth(kk, 0, 0.15) * (1 - smooth(kk, 0.8, 1)));
    });
  });
  drop(...ribbons, ...motes.map((m) => m.p));
  ctx.hops?.forEach((_, i) => ctx.onBeat?.(i));
  void strip(layer, "p", "gulp", c, { secs: 0.4, scale: 1.3, hot: 0 });
  void over(layer, 0.45, (t) => swirl(1 + 0.3 * t, ease.in(t))).then(() => drop(...vortex));
  jolt(layer, ctx.from, 3, Math.PI / 2, 0.15);
  await wait(layer, 0.3);
};

// ---- E cast: the spout rises from the caster centre ----

const spoutCast = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const b = boundsOf(ctx);
  const c = centreOf(ctx, ctx.from);
  const sign = forwardOf(c, ctx.rows.foe[0] ?? { x: c.x, y: c.y + 1 });
  const cap = sign > 0 ? b.y1 - c.y : c.y - b.y0;
  void riseStrip(layer, "e", "spout", c, { secs: 0.55, up: sign, cap, grow: (t) => 0.4 + 0.6 * ease.out(Math.min(1, t * 2.2)), fade: (t) => 1 - smooth(t, 0.7, 1) });
  void bits(layer, "e", c, 8, { item: "drop", dir: sign * (Math.PI / 2), cone: 1.3, speed: 170, life: 0.5, gravity: 160, radius: 0.1 * W, size: 1 });
  await wait(layer, 0.3);
  ctx.hops?.forEach((_, i) => ctx.onBeat?.(i));
  eArmedAt = Date.now();
  await wait(layer, 0.25);
};

// ---- E spread: globs from the main target to each other enemy ----

const glob = async (ctx: VfxCtx, hop: Hop, i: number, rank = i): Promise<void> => {
  const { layer } = ctx;
  const b = boundsOf(ctx);
  // the arc bulges OUTWARD, away from the river: up over the top row, down under the bottom row (the reaction's own `from` may be the main target)
  const rowsY = [...ctx.rows.ally, ...ctx.rows.foe].map((q) => q.y);
  const midY = rowsY.length ? (Math.max(...rowsY) + Math.min(...rowsY)) / 2 : hop.from.y;
  const sign = hop.from.y >= midY ? 1 : -1;
  await wait(layer, 0.05 * rank);
  let a = centreOf(ctx, hop.from);
  let z = centreOf(ctx, hop.to);
  const path = (u: number): { p: Pt; rot: number } => {
    const mid = { x: (a.x + z.x) / 2, y: (a.y + z.y) / 2 + sign * (0.5 * W + 0.25 * dist(a, z)) };
    const v = 1 - u;
    const p = { x: v * v * a.x + 2 * v * u * mid.x + u * u * z.x, y: v * v * a.y + 2 * v * u * mid.y + u * u * z.y };
    const dx = 2 * v * (mid.x - a.x) + 2 * u * (z.x - mid.x);
    const dy = 2 * v * (mid.y - a.y) + 2 * u * (z.y - mid.y);
    return { p: keep(b, p), rot: Math.atan2(dy, dx) };
  };
  // round 2 (fx-e.png): the arc is a painted water stream, laid module by module behind the head (created first = drawn under it)
  const count = Math.max(2, Math.ceil((dist(a, z) * 1.25) / (0.55 * W)));
  const mods = Array.from({ length: count }, (_, k) => ({ p: spr(layer, "e", "stream", k % 2), u: (k + 0.5) / count, born: -1 }));
  const fl = flier(layer, "e", "head", path, 3, 0, 0);
  const secs = lerp(0.3, 0.45, clamp(dist(a, z) / (4 * W), 0, 1));
  const lay = (t: number, fade: number): void => {
    mods.forEach((m) => {
      if (m.born < 0 && t >= m.u) m.born = t;
      if (m.born < 0) return hide(m.p);
      const q = path(m.u);
      const age = clamp((t - m.born) / 0.15, 0, 1);
      pose(m.p, q.p, q.rot, 0.75 + 0.25 * age, (0.5 + 0.5 * age) * (1 - fade));
    });
  };
  await over(layer, secs, (t) => {
    a = centreOf(ctx, hop.from);
    z = centreOf(ctx, hop.to);
    fl.set(t, 1, 0.3 + 0.5 * t, 1);
    lay(t, 0);
  });
  fl.done();
  void over(layer, 0.4, (t) => lay(1, ease.in(t))).then(() => drop(...mods.map((m) => m.p)));
  z = centreOf(ctx, hop.to);
  ctx.onBeat?.(i);
  const at = shift(z, 0, -0.1 * W);
  void strip(layer, "e", "land", at, { secs: 0.5, scale: 1.3, hot: 0 });
  void bits(layer, "e", at, 6, { item: "drop", dir: Math.PI / 2, cone: 1.6, speed: 140, life: 0.45, gravity: 200, radius: 8, size: 1 });
};

const lerpPt = (a: Pt, b: Pt, t: number): Pt => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) });

const splash = async (ctx: VfxCtx): Promise<void> => {
  const hops = hopsOf(ctx).map((hop, i) => ({ hop, i })).filter(({ hop }) => hop.kind === "damage");
  if (!hops.length) return;
  // the armed basic already threw the torrent and its arcs: only the beats are left here
  if (Date.now() - torrentAt < 3000) {
    hops.forEach(({ i }) => ctx.onBeat?.(i));
    return;
  }
  // the torrent bursts on the main target (already hit by the shot) and throws the spread from there
  const main = centreOf(ctx, hops[0].hop.from);
  // the torrent already crowned the main target: the arcs leave that crown at once; otherwise (no torrent seen) burst there first
  if (Date.now() - torrentAt > 1500) {
    void strip(ctx.layer, "e", "land", shift(main, 0, -0.1 * W), { scale: 1.45, secs: 0.5, hot: 0 });
    void bits(ctx.layer, "e", main, 8, { item: "drop", dir: Math.PI / 2, cone: 2.4, speed: 170, life: 0.5, gravity: 200, radius: 10, size: 1 });
    await wait(ctx.layer, 0.08);
  }
  await Promise.all(hops.map(({ hop, i }) => glob(ctx, hop, i)));
  await wait(ctx.layer, 0.12);
};

// ---- R: mist, waves, the column, crown and spray ----

const geyser = async (ctx: VfxCtx, hop: Hop, i: number): Promise<void> => {
  const { layer } = ctx;
  const b = boundsOf(ctx);
  const tc = centreOf(ctx, hop.to);
  // v4: the base sits in the river below the card (fx-r.png), the tower reaches past the board top (owner: past the edge is fine)
  const base = keep(b, { x: tc.x, y: tc.y - 1.0 * W });
  // the real board frame reaches ~1 W above the top row's card centres (names, frame): the geyser may tower to there, never past it
  const top = Math.max(...[...ctx.rows.ally, ...ctx.rows.foe].map((q) => q.y)) + 1.7 * W;
  const cap = clamp(top - base.y, 1.6 * W, 2.9 * W);
  const mist = spr(layer, "r", "mist");
  const n = framesOf("r", "column");
  const col = Array.from({ length: n }, (_, k) => spr(layer, "r", "column", k));
  const waves = spr(layer, "r", "waves");
  // uniform scale up to 1.5 (x and y together, never a one-axis stretch)
  const capK = (): number => Math.min(1.5, cap / Math.max(1, ...col.map((p) => p.h)));
  const draw = (s: number, f: number): void => {
    // mist: low haze at the card bottom
    pose(mist, shift(base, 0, 0.12 * W), 0, 1, 0.8 * smooth(s, 0, 0.2) * (1 - f));
    // waves rise into place first, in front of the column's base
    const wk = ease.out(clamp(s / 0.3, 0, 1));
    const wy = (0.3 + 0.7 * wk) * (1 - 0.2 * f);
    pose(waves, { x: base.x, y: base.y + (waves.h * wy) / 2 }, 0, 1, smooth(s, 0, 0.1) * (1 - smooth(f, 0.3, 1)), wy);
    // the column rises behind them
    const k = clamp((s - 0.12) / 0.5, 0, 1);
    const pos = k * (n - 1);
    const ck = capK();
    const sy = ck * (0.3 + 0.7 * ease.out(k)) * (1 - 0.15 * f);
    col.forEach((p, j) => {
      let a = clamp(1 - Math.abs(pos - j), 0, 1);
      if (j === n - 1) a = Math.max(a, clamp(pos - (n - 2), 0, 1));
      pose(p, { x: base.x, y: base.y + (p.h * sy) / 2 }, 0, Math.max(0.85, ck), a * smooth(s, 0.12, 0.2) * (1 - smooth(f, 0, 1)), sy);
    });
  };
  await over(layer, 0.65, (t) => draw(t * 0.65, 0));
  // climax: the beat, the hit-stop, the crown at the column top, spray, a hard jolt
  ctx.onBeat?.(i);
  await wait(layer, 0.12);
  const crownAt = { x: base.x, y: Math.min(top - 0.2 * W, base.y + Math.max(...col.map((p) => p.h)) * capK() - 0.1 * W) };
  void strip(layer, "r", "crown", crownAt, { secs: 0.45, hot: 0 });
  void bits(layer, "r", crownAt, 12, { item: "spray", dir: Math.PI / 2, cone: 2.8, speed: 230, life: 0.7, gravity: 380, radius: 0.2 * W, size: 1 });
  jolt(layer, hop.to, 14, Math.PI / 2, 0.3);
  await over(layer, 0.35, (t) => draw(0.65, t));
  drop(mist, waves, ...col);
};

const depthCharge = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  void pop(layer, "r", centreOf(ctx, ctx.from), 0.25, 1.2);
  const hits = hitsOf(ctx);
  await wait(layer, 0.25);
  if (!hits.length) return;
  await Promise.all(hits.map(({ hop, i }) => geyser(ctx, hop, i)));
};

defineVariant("krillmaw", "krillmaw", "krillmaw-v5c torrent: painted sheets, nước hai màu (art/krillmaw/vfx)", () => {
  KIT.loadSheets();
  defineReactions({ "krillmaw.torrent.splash": "krillmaw_splash" });
  defineStackReactions({ "krillmaw.hunger": "krillmaw_hunger" });
  registerSkillVfx(basicKey("krillmaw"), shooter(BASIC), "Đánh thường · bong bóng nước");
  registerSkillVfx(skillKey("krillmaw", "p"), hunger, "Nội tại · Đói");
  registerSkillVfx(skillKey("krillmaw", "q"), shooter(Q), "Bọt axit (Q)");
  registerSkillVfx(skillKey("krillmaw", "e"), spoutCast, "Nạp pháo càng (E)");
  registerSkillVfx(skillKey("krillmaw", "r"), depthCharge, "Cột nước phun (R)");
  registerSkillVfx("krillmaw_splash", splash, "Pháo nước lan (E)");
  registerSkillVfx("krillmaw_hunger", hunger, "Nhận Đói (P)");
});
