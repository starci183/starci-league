// VFX of Mirri, the Looking-Glass Witch, in the "Cinematic" style the owner approved on 2026-11-30 for every hero (docs/VFX.md,
// "Phong cách chốt"; reference heroes/lirien.ts). Her material is violet mirror glass: faceted mirror shards and hand mirrors with a
// ridge line, an inner glint and a thin bright rim, hexagonal palm sigils with a paw pad, thin claw rakes, and a mirrored ghost of
// whatever she copies. Every skill plays four phases (form facet by facet, a held beat of tension with light running along the
// rims, a clean release, a big payoff, then slow flickering dust). No circles, no expanding rings; lines are about 1 px.
// She has paws and a hand mirror, no weapon: the effects are marks left by her palm, claws and mirror.
//
// basic_mirri  (icon q-hex-palm) a mirror shard forms at her paw, quivers, flies with a silk trail; where it lands a small palm
//              sigil stamps, the shard bursts into glass splinters with mirrored ghosts, sliver dust. ~1.0 s. Heal/shield hops: soft.
// mirri_p      (icon passive-mirror) Afterimage. A hand mirror opens on her. Hit: a shard peels off it and strikes the released
//              target (hop 0 = the extra hit). No hit: memory shards stream into the mirror (it stores). ~0.8 s.
// mirri_q      (icon q-hex-palm) Hex Palm: a palm sigil (hex plate with a paw pad) draws itself edge by edge at her paw with small
//              shards condensing around it, holds quivering, flies and stamps on the target. One per hop. ~1.8 s.
// mirri_e      (icon e-mirror-feast) Mirror Feast: three long mirror claws form in a fan, hold, then rake the opposite foe as three
//              thin curved cuts; light threads stream back to her and the heal hop swells softly (rising threads, no flash). ~2.0 s.
// mirri_r      (icon r-copycat) Copycat, intro only: a big mirror forms on the opposite foe with ghosts of its skill drifting inside,
//              cracks, shatters into shards that stream to her in three ribbons and re-form into a mirror on her with a palm
//              sigil closing. No onBeat (the copied skill is played by the caller under the owner's key). ~3.0 s.
import type { Graphics } from "cc";
import { clamp, ease, emit, fly, flash, lerp, oppositeOf, over, polar, shift, sparks, TAU, tint, UP, wait } from "../helpers";
import { canvas, col, softBeam } from "../kit";
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import { taper } from "../shape";
import type { Hop, Palette, Pt, VfxCtx } from "../types";

type Layer = VfxCtx["layer"];

/** The hops to play: the engine's, else one damage hop per target. */
const hopsOf = (ctx: VfxCtx): Hop[] => ctx.hops ?? (ctx.to.length ? ctx.to : [ctx.from]).map((to) => ({ from: ctx.from, to, kind: "damage" as const }));

const ramp = (v: number, a: number, b: number): number => clamp((v - a) / (b - a), 0, 1);
/** Stable pseudo random 0..1 from numbers (a form keeps its shape between frames). */
const hash = (...n: number[]): number => {
  let s = 0;
  n.forEach((v, i) => (s += v * (12.9898 + i * 7.233)));
  const x = Math.sin(s) * 43758.5453;
  return x - Math.floor(x);
};
const pmix = (a: Pt, b: Pt, t: number): Pt => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) });
const aim = (a: Pt, b: Pt): number => Math.atan2(b.y - a.y, b.x - a.x);

/** A thin line (about 1 px). */
const line = (g: Graphics, a: Pt, b: Pt, w: number, color: number, alpha: number): void => {
  if (alpha <= 0.01) return;
  g.lineWidth = w;
  g.strokeColor = col(color, alpha);
  g.moveTo(a.x, a.y);
  g.lineTo(b.x, b.y);
  g.stroke();
};

/** A thin line along several points. */
const trace = (g: Graphics, pts: Pt[], w: number, color: number, alpha: number, closed = false): void => {
  if (alpha <= 0.01 || pts.length < 2) return;
  g.lineWidth = w;
  g.strokeColor = col(color, alpha);
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  if (closed) g.close();
  g.stroke();
};

const fillPoly = (g: Graphics, pts: Pt[], color: number, alpha: number): void => {
  if (alpha <= 0.01) return;
  g.fillColor = col(color, alpha);
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  g.close();
  g.fill();
};

/** A 4-point star glint (long thin cross) at `c`. */
const glint4 = (g: Graphics, c: Pt, r: number, rot: number, color: number, alpha: number): void => {
  if (r < 0.5 || alpha <= 0.01) return;
  const pts: Pt[] = [];
  for (let i = 0; i < 8; i++) pts.push(polar(c, rot + (i * TAU) / 8, i % 2 === 0 ? r : r * 0.14));
  fillPoly(g, pts, color, alpha);
};

/** A tiny rhombus. */
const diamond = (g: Graphics, c: Pt, r: number, color: number, alpha: number): void => fillPoly(g, [{ x: c.x, y: c.y + r * 1.5 }, { x: c.x + r, y: c.y }, { x: c.x, y: c.y - r * 1.5 }, { x: c.x - r, y: c.y }], color, alpha);

/** A mote shape: how a hero's flickering dust looks (rhombus, ember, leaf, scale...). */
type Mote = (g: Graphics, c: Pt, r: number, color: number, alpha: number, ph: number) => void;

/**
 * A faceted cel form, built facet by facet (`f` 0..1): dark body, shaded half, lit half, two light facets, a sliver facet, a ridge
 * line, an inner glint and a thin bright rim. `rim[0]` is the tip, `rim[tailIdx]` the tail; the points between them are one side.
 * `sweep` 0..1 runs one bright segment along the rim. Opaque layer.
 */
const facetForm = (g: Graphics, rim: Pt[], tailIdx: number, p: Palette, f: number, a = 1, sweep?: number): void => {
  const n = rim.length;
  const tip = rim[0];
  const tail = rim[tailIdx];
  const ridge = (t: number): Pt => pmix(tip, tail, t);
  const shade = tint(p.main, p.deep, 0.45);
  const lit = tint(p.main, p.accent, 0.45);
  const size = Math.hypot(tail.x - tip.x, tail.y - tip.y);
  fillPoly(g, rim, p.deep, Math.min(1, 0.4 + f * 3) * a);
  fillPoly(g, rim.slice(0, tailIdx + 1), shade, ramp(f, 0.2, 0.42) * a);
  fillPoly(g, [rim[0], ...rim.slice(tailIdx)], p.main, ramp(f, 0.32, 0.55) * a);
  fillPoly(g, [tip, rim[1], ridge(0.42)], p.accent, 0.9 * ramp(f, 0.5, 0.7) * a);
  fillPoly(g, [tip, rim[n - 1], ridge(0.36)], lit, 0.9 * ramp(f, 0.58, 0.78) * a);
  fillPoly(g, [ridge(0.5), rim[Math.max(1, tailIdx - 1)], ridge(0.86)], tint(p.accent, p.main, 0.4), 0.7 * ramp(f, 0.66, 0.85) * a);
  line(g, tip, tail, 0.8, p.core, 0.7 * ramp(f, 0.72, 0.92) * a);
  diamond(g, ridge(0.3), 0.8 + size * 0.03, p.core, ramp(f, 0.8, 1) * a);
  trace(g, rim, 0.9, p.accent, 0.85 * a, true);
  if (sweep !== undefined && sweep > 0 && sweep < 1 && f > 0.9) {
    const at = (u: number): Pt => {
      const x = (((u % 1) + 1) % 1) * n;
      const i = Math.floor(x);
      return pmix(rim[i], rim[(i + 1) % n], x - i);
    };
    const f0 = sweep * 1.2;
    for (let k = 0; k < 6; k++) line(g, at(f0 + k * 0.03), at(f0 + (k + 1) * 0.03), 1.3 - k * 0.1, p.core, (1 - k / 6) * a);
  }
};

/** A local frame at `c` heading `dir` for forms: `T(u, v)` with u along the heading and v to the left, in units of len / wid. */
const frame = (c: Pt, dir: number, len: number, wid: number): ((u: number, v: number) => Pt) => {
  const cs = Math.cos(dir);
  const sn = Math.sin(dir);
  return (u, v) => ({ x: c.x + cs * u * len - sn * v * wid, y: c.y + sn * u * len + cs * v * wid });
};

/** Soft elongated light behind a form (a beam along its axis, never a circle). Additive layer. */
const halo = (g: Graphics, c: Pt, dir: number, len: number, wid: number, p: Palette, k: number): void => {
  softBeam(g, polar(c, dir + Math.PI, len * 0.7), polar(c, dir, len * 0.7), p, wid * 1.8, 0.5 * k);
  softBeam(g, polar(c, dir + UP, wid * 1.4), polar(c, dir - UP, wid * 1.4), p, wid * 0.7, 0.25 * k);
};

/** Star glints at the tip and shoulder of a form, each on its own beat. Additive layer. */
const facetGlints = (g: Graphics, c: Pt, dir: number, len: number, wid: number, p: Palette, time: number, seed: number, k = 1): void => {
  const spots: [number, number][] = [[0.5, 0], [0.12, 0.4], [-0.3, -0.22]];
  spots.forEach(([u, v], i) => {
    const pulse = Math.max(0, Math.sin(time * 6 + seed * 3 + i * 2.1)) ** 8;
    const at = { x: c.x + Math.cos(dir) * u * len - Math.sin(dir) * v * wid, y: c.y + Math.sin(dir) * u * len + Math.cos(dir) * v * wid };
    glint4(g, at, (6 + len * 0.22) * pulse * k, dir + 0.2, p.core, 0.95 * pulse);
  });
};

/** Star glints that pop and fade at random moments within `secs`. */
const glints = (layer: Layer, at: Pt, p: Palette, n: number, spread: number, secs: number, size = 26): void => {
  for (let i = 0; i < n; i++) {
    const pt = { x: at.x + (Math.random() - 0.5) * spread * 2, y: at.y + (Math.random() - 0.5) * spread * 1.4 };
    const s = size * (0.5 + Math.random() * 0.8);
    const rot = (Math.random() - 0.5) * 0.6;
    void (async (): Promise<void> => {
      await wait(layer, Math.random() * secs);
      const life = 0.22 + Math.random() * 0.2;
      for (const [k, w, c] of [[1, 0.1, p.core], [0.55, 0.1, p.accent]] as [number, number, number][]) {
        emit(layer, pt, { color: [c], kind: "blade", life: [life, life], size: [s * k, s * k * w], alpha: 1, rotation: rot });
        emit(layer, pt, { color: [c], kind: "blade", life: [life, life], size: [s * k, s * k * w], alpha: 1, rotation: rot + UP });
      }
      emit(layer, pt, { color: [p.core], kind: "blade", life: [life * 0.8, life * 0.8], size: [s * 0.5, s * 0.05], alpha: 0.8, rotation: rot + 0.785 });
      emit(layer, pt, { color: [p.core], kind: "blade", life: [life * 0.8, life * 0.8], size: [s * 0.5, s * 0.05], alpha: 0.8, rotation: rot - 0.785 });
    })();
  }
};

/** Flickering dust: motes catch the light, hang, then drift (`fall` 1 down, -1 up). Background. */
const dustField = (layer: Layer, at: Pt, p: Palette, n: number, spread: number, secs = 1.3, mote: Mote = (g, c, r, k, a) => diamond(g, c, r, k, a), fall = 1): void => {
  const c = canvas(layer);
  const list = p.dust ?? [p.accent, p.core];
  const bits = Array.from({ length: n }, () => ({
    x: at.x + (Math.random() - 0.5) * spread * 2,
    y: at.y + (Math.random() - 0.5) * spread,
    vx: (Math.random() - 0.5) * 40,
    vy: 20 + Math.random() * 50,
    ph: Math.random() * TAU,
    r: 1.2 + Math.random() * 2.2,
    life: 0.6 + Math.random() * 0.4,
    col: Math.random() < 0.4 ? p.accent : list[Math.floor(Math.random() * list.length)],
  }));
  void over(layer, secs, (t) => {
    c.g.clear();
    const time = t * secs;
    for (const b of bits) {
      const u = time / (secs * b.life);
      if (u >= 1) continue;
      const flick = 0.25 + 0.75 * Math.sin(b.ph + time * 11) ** 2;
      const pt = { x: b.x + b.vx * time * (1 - 0.3 * time), y: b.y - b.vy * time * 0.55 * fall };
      mote(c.g, pt, b.r, b.col, flick * (1 - u * u) * 0.95, b.ph);
      if (flick > 0.93) glint4(c.g, pt, b.r * 3.4, 0.2, p.core, 0.9 * (1 - u));
    }
  }).then(() => c.done());
};

/** A curve of `n + 1` points from a to b, bowed `bow` px to the left of travel. */
const curve = (a: Pt, b: Pt, bow: number, n = 12): Pt[] => {
  const d = aim(a, b);
  const m = { x: (a.x + b.x) / 2 - Math.sin(d) * bow, y: (a.y + b.y) / 2 + Math.cos(d) * bow };
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const u = 1 - t;
    return { x: u * u * a.x + 2 * u * t * m.x + t * t * b.x, y: u * u * a.y + 2 * u * t * m.y + t * t * b.y };
  });
};

/** A sharp crescent along `pts`, widest in the middle: dark body, lit body, a thin bright edge and a core ridge. */
const crescent = (g: Graphics, pts: Pt[], w: number, p: Palette, a: number): void => {
  const n = pts.length;
  if (n < 3 || a <= 0.01) return;
  const side = (k: number, s: number): Pt[] =>
    pts.map((q, i) => {
      const o = pts[Math.max(0, i - 1)];
      const nx = pts[Math.min(n - 1, i + 1)];
      const d = Math.atan2(nx.y - o.y, nx.x - o.x);
      const ww = Math.sin((i / (n - 1)) * Math.PI) ** 0.8 * w * k * s;
      return { x: q.x - Math.sin(d) * ww, y: q.y + Math.cos(d) * ww };
    });
  const poly = (l: Pt[], r: Pt[]): Pt[] => [...l, ...r.slice().reverse()];
  fillPoly(g, poly(side(1, 1), side(1, -1)), p.deep, 0.9 * a);
  fillPoly(g, poly(side(0.62, 1), side(0.62, -1)), p.main, a);
  fillPoly(g, poly(side(0.4, 1), pts), p.accent, 0.75 * a);
  trace(g, side(1, 1), 0.9, p.accent, 0.9 * a);
  trace(g, pts, 0.8, p.core, 0.9 * a);
};

/** A silk trail behind a flying form: three thin tapers. */
const silk = (g: Graphics, pts: Pt[], w: number, p: Palette): void => {
  if (pts.length < 2) return;
  taper(g, pts, 0, w * 1.5, col(p.main, 0.2));
  taper(g, pts, 0, w, col(p.accent, 0.38));
  taper(g, pts, 0, w * 0.3, col(p.core, 0.9));
};

/** One flying form's whole life up to contact. */
interface Flight {
  hover: Pt;
  /** Resting direction while it forms (radians). */
  dir0: number;
  target: Pt;
  /** Seconds before it starts forming. */
  delay: number;
  formSecs: number;
  /** Seconds after the call starts when it leaves (>= delay + formSecs). */
  releaseAt: number;
  flySecs: number;
  len: number;
  wid: number;
  bow: number;
  trail: number;
  seed: number;
  /** Dir turned while forming (radians, default 0.9). */
  turn?: number;
  /** Tumble turns during the flight (default 0: it points along the path). */
  tumble?: number;
}
/** Draws the form: `phase` 0 forming, 1 held, 2 flying; `t` is 0..1 inside the phase; `sweep` runs the rim light. */
type DrawFn = (body: Graphics, light: Graphics, at: Pt, dir: number, f: number, sweep: number | undefined, t: number, phase: 0 | 1 | 2) => void;

/**
 * Anticipation (it forms facet by facet at `hover`, a glint on each new facet), tension (it quivers while light runs along its
 * rim), release (a clean flight with a silk trail and a wake of glints). Resolves exactly on contact.
 */
const formFlight = async (layer: Layer, p: Palette, o: Flight, draw: DrawFn): Promise<void> => {
  if (o.delay > 0) await wait(layer, o.delay);
  const body = canvas(layer, false);
  const light = canvas(layer);
  const marks = [0.3, 0.55, 0.8];
  let seen = 0;
  await over(layer, o.formSecs, (t) => {
    body.g.clear();
    light.g.clear();
    const at = shift(o.hover, 0, Math.sin(t * 5) * 3);
    const dir = o.dir0 + (1 - t) * (o.turn ?? 0.9);
    halo(light.g, at, dir, o.len * (0.4 + 0.6 * t), o.wid, p, 0.4 + 0.6 * t);
    draw(body.g, light.g, at, dir, t, undefined, t, 0);
    if (seen < marks.length && t >= marks[seen]) {
      glints(layer, polar(at, o.dir0 + seen * 1.9, o.len * 0.3), p, 1, 4, 0.01, o.len * 0.5);
      seen++;
    }
    facetGlints(light.g, at, dir, o.len * t, o.wid, p, t, o.seed, 0.6);
  });
  const hold = Math.max(0.05, o.releaseAt - o.delay - o.formSecs);
  await over(layer, hold, (t) => {
    body.g.clear();
    light.g.clear();
    const at = shift(o.hover, Math.sin(t * 90) * 2 * t, Math.sin(t * 5 + 5) * 3);
    halo(light.g, at, o.dir0, o.len, o.wid, p, 1 + 0.8 * t);
    draw(body.g, light.g, at, o.dir0, 1, (t * 1.6) % 1, t, 1);
    facetGlints(light.g, at, o.dir0, o.len, o.wid, p, t + 1, o.seed, 1 + t);
    if (t > 0.6) softBeam(light.g, at, polar(at, o.dir0, o.len * 1.1), p, o.wid * 0.9, (t - 0.6) * 1.5);
  });
  const a = o.hover;
  const dx = o.target.x - a.x;
  const dy = o.target.y - a.y;
  const l = Math.hypot(dx, dy) || 1;
  const path = (t: number): Pt => {
    const off = o.bow * 4 * t * (1 - t);
    return { x: a.x + dx * t - (dy / l) * off, y: a.y + dy * t + (dx / l) * off };
  };
  const pts: Pt[] = [];
  glints(layer, a, p, 3, o.len * 0.3, 0.1, o.len * 0.9);
  await fly(layer, path, o.flySecs, (pt, t, dir) => {
    body.g.clear();
    light.g.clear();
    pts.push(pt);
    if (pts.length > 16) pts.shift();
    silk(light.g, pts, o.wid * o.trail, p);
    const dd = dir + (o.tumble ?? 0) * TAU * t;
    halo(light.g, pt, dd, o.len, o.wid, p, 1.2);
    draw(body.g, light.g, pt, dd, 1, t, t, 2);
    facetGlints(light.g, pt, dd, o.len, o.wid, p, t * 2, o.seed, 1);
    if (Math.random() < 0.6) emit(layer, polar(pt, Math.random() * TAU, o.wid * 0.5), { color: [p.accent, p.core], kind: "blade", life: [0.3, 0.5], size: [9, 2], alpha: 0.9, speed: [10, 50], drag: 2, gravity: -20, rotation: Math.random() * 3 });
  }, (t) => t * t);
  body.done();
  light.done();
};

/** Soft rising light for a heal: thin threads climbing, small plus glints at their tips, a dim column. No flash, no thrown sparks. */
const healRise = (layer: Layer, at: Pt, p: Palette, secs = 0.9): void => {
  const c = canvas(layer);
  const threads = Array.from({ length: 8 }, (_, i) => ({ x: (i - 3.5) * 13 + (Math.random() - 0.5) * 6, h: 70 + Math.random() * 60, d: i * 0.05 + Math.random() * 0.1, ph: Math.random() * TAU }));
  void over(layer, secs, (t) => {
    c.g.clear();
    softBeam(c.g, shift(at, 0, -20), shift(at, 0, 90), p, 46, 0.2 * Math.sin(t * Math.PI));
    for (const th of threads) {
      const u = ramp(t, th.d, th.d + 0.7);
      if (u <= 0 || u >= 1) continue;
      const base = shift(at, th.x, -30 + u * 20);
      const top = shift(base, Math.sin(th.ph + t * 6) * 4, th.h * ease.out(u));
      const a = Math.sin(u * Math.PI);
      line(c.g, base, top, 1, p.accent, 0.7 * a);
      line(c.g, shift(top, 0, -10), top, 1.4, p.core, 0.9 * a);
      glint4(c.g, top, 5 + 3 * a, 0, p.core, a);
    }
  }).then(() => c.done());
};

/** A shield: a thin hexagonal frame of six plates closes in around the card, then twinkles at its corners. */
const shieldClose = (layer: Layer, at: Pt, p: Palette, secs = 0.6): void => {
  const c = canvas(layer);
  void over(layer, secs, (t) => {
    c.g.clear();
    const close = ease.out(ramp(t, 0, 0.6));
    const r = lerp(150, 62, close);
    const fade = Math.min(ramp(t, 0, 0.15), 1 - ramp(t, 0.7, 1));
    const v = Array.from({ length: 6 }, (_, i) => polar(at, 0.5 + (i * TAU) / 6, r, 0.85));
    const vi = v.map((q) => pmix(at, q, 0.72));
    for (let i = 0; i < 6; i += 2) fillPoly(c.g, [at, v[i], v[(i + 1) % 6]], p.accent, 0.1 * fade);
    for (let i = 0; i < 6; i++) {
      const j = (i + 1) % 6;
      line(c.g, v[i], v[j], 1, p.accent, 0.9 * fade);
      line(c.g, vi[i], vi[j], 0.7, p.core, 0.5 * fade);
      line(c.g, vi[i], v[i], 0.7, p.main, 0.5 * fade);
      diamond(c.g, v[i], 1.4, p.core, fade);
      if (close > 0.9) glint4(c.g, v[i], 8 * Math.max(0, Math.sin((t * 5 + i) * 2)) ** 4, 0, p.core, fade);
    }
  }).then(() => c.done());
};

/** A heal or shield hop: it must not look like damage. */
const softHop = (layer: Layer, h: Hop, p: Palette): void => (h.kind === "shield" ? shieldClose(layer, h.to, p) : healRise(layer, h.to, p));

/** A sliver of glass dust. */
const sliver: Mote = (g, c, r, color, a) => fillPoly(g, [{ x: c.x, y: c.y + r * 2 }, { x: c.x + r * 0.6, y: c.y - r }, { x: c.x - r * 0.6, y: c.y - r * 0.8 }], color, a);

/** The rim of a flat mirror shard along `dir`; no two seeds match. */
const shardRim = (c: Pt, dir: number, len: number, wid: number, seed: number, sc: number): Pt[] => {
  const T = frame(c, dir, len * sc, wid * sc);
  const u1 = 0.05 + 0.2 * hash(seed, 1);
  const u2 = -0.28 - 0.14 * hash(seed, 2);
  const w2 = 0.26 + 0.14 * hash(seed, 3);
  const w3 = 0.22 + 0.16 * hash(seed, 4);
  return [T(0.5, 0.06 * (hash(seed, 5) - 0.5)), T(u1, 0.5), T(u2, w2), T(-0.5, 0), T(u2 + 0.05, -w3), T(u1 + 0.06, -0.46)];
};

/** A mirror shard: faceted violet glass, with two thin reflections sliding across it. */
const drawShard = (body: Graphics, light: Graphics, c: Pt, dir: number, len: number, wid: number, p: Palette, f: number, a: number, seed: number, sweep: number | undefined, time: number): void => {
  const sc = 0.25 + 0.75 * ease.out(clamp(f, 0, 1));
  facetForm(body, shardRim(c, dir, len, wid, seed, 1).map((q) => pmix(c, q, sc)), 3, p, f, a, sweep);
  const T = frame(c, dir, len * sc, wid * sc);
  const s = (time * 0.8 + hash(seed, 9)) % 1;
  for (let k = 0; k < 2; k++) {
    const u = -0.3 + ((s + k * 0.4) % 1) * 0.65;
    line(light, T(u + 0.09, 0.28), T(u - 0.09, -0.26), 0.9, p.core, 0.65 * ramp(f, 0.8, 1) * a);
  }
};

/** The hand mirror: a faceted lens with a ridge, a slow swirl and two sliding reflections, on a thin handle. `tilt` rotates it. */
const drawLens = (body: Graphics, light: Graphics, c: Pt, h: number, w: number, p: Palette, f: number, a: number, seed: number, time: number, tilt = 0, sweep?: number): void => {
  const s = 0.25 + 0.75 * ease.out(clamp(f, 0, 1));
  const rot = (q: Pt): Pt => {
    const dx = q.x - c.x;
    const dy = q.y - c.y;
    return { x: c.x + dx * Math.cos(tilt) - dy * Math.sin(tilt), y: c.y + dx * Math.sin(tilt) + dy * Math.cos(tilt) };
  };
  const rim = Array.from({ length: 10 }, (_, i) => {
    const ang = UP - (i * TAU) / 10;
    const rf = (0.9 + 0.1 * hash(seed, i)) * s;
    return rot({ x: c.x + Math.cos(ang) * w * rf, y: c.y + Math.sin(ang) * h * rf });
  });
  facetForm(body, rim, 5, p, f, a, sweep);
  const bot = rim[5];
  const end = rot({ x: c.x, y: c.y - h * s * 1.45 });
  line(light, bot, end, 1.1, p.accent, 0.85 * ramp(f, 0.6, 1) * a);
  diamond(light, end, 1.6, p.core, ramp(f, 0.8, 1) * a);
  const swirl = ramp(f, 0.7, 1) * a;
  for (let j = 0; j < 2; j++) {
    const pts: Pt[] = [];
    for (let n = 0; n <= 16; n++) {
      const u = n / 16;
      const ang = time * 3 + u * 3.2 + j * Math.PI;
      pts.push(rot({ x: c.x + Math.cos(ang) * u * w * 0.7 * s, y: c.y + Math.sin(ang) * u * h * 0.7 * s }));
    }
    trace(light, pts, 0.8, p.accent, 0.5 * swirl);
  }
  for (let k = 0; k < 2; k++) {
    const u = (time * 0.7 + k * 0.45 + hash(seed, 21)) % 1;
    const x = lerp(-w * 0.6, w * 0.6, u) * s;
    line(light, rot({ x: c.x + x, y: c.y + h * 0.5 * s }), rot({ x: c.x + x + w * 0.3 * s, y: c.y - h * 0.5 * s }), 0.9, p.core, 0.7 * swirl * Math.sin(u * Math.PI));
  }
};

/** A hexagonal palm sigil drawn edge by edge (`f` 0..1): outer and inner hexagon, spokes, a paw pad with four toes, a glint. */
const drawGlyph = (body: Graphics, light: Graphics, c: Pt, rot: number, r: number, p: Palette, f: number, a: number, sweep?: number, sq = 1): void => {
  const V = (i: number, k: number): Pt => polar(c, rot + (i * TAU) / 6, r * k, sq);
  const outer = Array.from({ length: 6 }, (_, i) => V(i, 1));
  fillPoly(body, outer, p.deep, 0.8 * ramp(f, 0, 0.3) * a);
  for (let i = 0; i < 6; i += 2) fillPoly(body, [c, V(i, 1), V(i + 1, 1)], p.main, 0.38 * ramp(f, 0.3, 0.55) * a);
  for (let i = 0; i < 6; i++) {
    const e = ramp(f, (i / 6) * 0.5, (i / 6) * 0.5 + 0.22);
    line(light, V(i, 1), pmix(V(i, 1), V(i + 1, 1), e), 1, p.accent, 0.9 * a);
    line(light, V(i, 0.58), pmix(V(i, 0.58), V(i + 1, 0.58), ramp(f, 0.45, 0.72)), 0.7, p.core, 0.6 * a);
    line(light, V(i, 0.58), V(i, 1), 0.7, p.main, 0.55 * ramp(f, 0.5, 0.7) * a);
  }
  const P = (x: number, y: number): Pt => {
    const cs = Math.cos(rot);
    const sn = Math.sin(rot);
    return { x: c.x + (cs * x - sn * y) * r * 0.2, y: c.y + (sn * x + cs * y) * r * 0.2 * sq };
  };
  fillPoly(body, [P(-0.9, -0.5), P(0, -1), P(0.9, -0.5), P(0.6, 0.3), P(0, 0.6), P(-0.6, 0.3)], p.accent, 0.95 * ramp(f, 0.55, 0.8) * a);
  fillPoly(body, [P(-0.5, -0.4), P(0, -0.7), P(0.4, -0.4), P(0, 0.1)], p.core, 0.8 * ramp(f, 0.65, 0.85) * a);
  for (const [x, y] of [[-1.15, 0.95], [-0.45, 1.5], [0.45, 1.5], [1.15, 0.95]] as [number, number][]) diamond(body, P(x, y), r * 0.05, p.accent, ramp(f, 0.7, 0.95) * a);
  glint4(light, P(0, -0.4), r * 0.3 * Math.max(0, Math.sin(f * 9)) ** 4 * ramp(f, 0.8, 1), rot, p.core, a);
  if (sweep !== undefined && sweep > 0 && sweep < 1 && f > 0.9) {
    const x = sweep * 6;
    const i = Math.floor(x);
    for (let k = 0; k < 5; k++) line(light, pmix(V(i, 1), V(i + 1, 1), Math.min(1, (x - i) + k * 0.05)), pmix(V(i, 1), V(i + 1, 1), Math.min(1, (x - i) + (k + 1) * 0.05)), 1.4 - k * 0.2, p.core, (1 - k / 5) * a);
  }
};

/** A palm sigil that grows (r0 < r1) or closes in (r0 > r1) and fades; flat on the ground when `sq` < 1. */
const glyphBloom = (layer: Layer, at: Pt, p: Palette, r0: number, r1: number, secs: number, alpha = 0.85, sq = 0.55, rot = 0.3): Promise<void> => {
  const body = canvas(layer, false);
  const light = canvas(layer);
  return over(layer, secs, (t) => {
    body.g.clear();
    light.g.clear();
    const fade = Math.min(ramp(t, 0, 0.12), 1 - ramp(t, 0.55, 1)) * alpha;
    drawGlyph(body.g, light.g, at, rot + t * 0.4, lerp(r0, r1, ease.out(t)), p, Math.min(1, t * 2.4), fade, undefined, sq);
  }).then(() => {
    body.done();
    light.done();
  });
};

/** The hand mirror's whole life on `at`: it opens facet by facet, shimmers, then fades. */
const lensLife = (layer: Layer, at: Pt, p: Palette, k: number, secs: number): Promise<void> => {
  const body = canvas(layer, false);
  const light = canvas(layer);
  return over(layer, secs, (t) => {
    body.g.clear();
    light.g.clear();
    const f = ramp(t, 0, 0.45);
    const fade = 1 - ramp(t, 0.82, 1);
    halo(light.g, at, UP, 44 * k, 28 * k, p, (0.3 + 0.7 * f) * fade);
    drawLens(body.g, light.g, at, 46 * k, 30 * k, p, f, fade, 3, t * secs, 0.12, t > 0.45 ? ((t - 0.45) * 2.4) % 1 : undefined);
    facetGlints(light.g, at, UP, 92 * k * f, 60 * k, p, t * secs, 3, fade);
  }).then(() => {
    body.done();
    light.done();
  });
};

/** Glass splinters thrown from a contact, each with a ghost reflected through the contact point. */
const shardBurst = (layer: Layer, at: Pt, from: Pt, p: Palette, k: number): void => {
  const body = canvas(layer, false);
  const light = canvas(layer);
  const back = aim(at, from);
  const n = Math.max(5, Math.round(7 * k));
  const bits = Array.from({ length: n }, (_, i) => ({
    dir: i < n * 0.6 ? back + (hash(i, 3) - 0.5) * 2.6 : hash(i, 4) * TAU,
    dist: (34 + hash(i, 5) * 70) * k,
    len: (14 + hash(i, 6) * 28) * k,
    wid: (5 + hash(i, 7) * 8) * k,
    spin: (hash(i, 8) - 0.5) * 1.4,
    seed: i + 1,
  }));
  void over(layer, 0.8, (t) => {
    body.g.clear();
    light.g.clear();
    const fade = 1 - ramp(t, 0.55, 1);
    for (const b of bits) {
      const pos = polar(at, b.dir, b.dist * ease.out(Math.min(1, t * 1.7)));
      const pt = { x: pos.x, y: pos.y - t * t * 16 };
      drawShard(body.g, light.g, pt, b.dir + b.spin * t, b.len, b.wid, p, ramp(t, 0, 0.3), fade, b.seed, undefined, t);
      const ghost = { x: 2 * at.x - pt.x, y: 2 * at.y - pt.y - 30 };
      trace(light.g, shardRim(ghost, b.dir + Math.PI + b.spin * t, b.len, b.wid, b.seed, 1), 0.8, p.accent, 0.35 * fade, true);
    }
  }).then(() => {
    body.done();
    light.done();
  });
};

/** The big payoff at a contact: core flash, a palm sigil, glass splinters, glints, sparks, sliver dust. */
const payoff = (layer: Layer, at: Pt, from: Pt, p: Palette, k: number): void => {
  flash(layer, at, [p.core], 36 * k, 110 * k, 0.14, 1);
  void glyphBloom(layer, shift(at, 0, -26), p, 24 * k, 78 * k, 0.55, 0.85, 0.5);
  shardBurst(layer, at, from, p, k);
  glints(layer, at, p, Math.round(5 + 3 * k), 38 * k, 0.5, 34 * k);
  const back = aim(at, from);
  sparks(layer, at, Math.round(8 * k), [p.core, p.accent, p.main], [160, 400], { angle: [back - 1.2, back + 1.2], size: [22, 3], life: [0.22, 0.45] });
  dustField(layer, at, p, Math.round(24 * k), 42 * k, 1.4, sliver);
};

/** Light threads curving from `a` to `b`, each with a bright head: the feast streaming back. Resolves when the heads arrive. */
const threads = (layer: Layer, a: Pt, b: Pt, p: Palette, secs: number): Promise<void> => {
  const c = canvas(layer);
  const paths = [-70, 0, 70].map((bow) => curve(a, b, bow, 16));
  return over(layer, secs, (t) => {
    c.g.clear();
    paths.forEach((pts, j) => {
      const u = clamp(t * 1.25 - j * 0.08, 0, 1);
      if (u <= 0) return;
      const head = Math.floor(ease.inOut(u) * 16);
      const tail = Math.max(0, head - 7);
      const seg = pts.slice(tail, head + 1);
      silk(c.g, seg, 5, p);
      const hp = pts[head];
      glint4(c.g, hp, 9 + 3 * Math.sin(t * 40 + j), t * 3, p.core, 1 - ramp(u, 0.85, 1));
    });
  }).then(() => c.done());
};

// ---- basic: one shard forms at the paw, a breath, a clean flick ----

const basic = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    if (h.kind !== "damage") {
      softHop(ctx.layer, h, p);
      ctx.onBeat?.(i);
      await wait(ctx.layer, 0.3);
      continue;
    }
    const hover = shift(h.from, 22, 38);
    const dir0 = aim(hover, h.to);
    await formFlight(ctx.layer, p, { hover, dir0, target: h.to, delay: 0, formSecs: 0.34, releaseAt: 0.56, flySecs: 0.24, len: 40, wid: 13, bow: 0, trail: 1.1, seed: 5 + i }, (b, l, at, dir, f, sw, t) => drawShard(b, l, at, dir, 40, 13, p, f, 1, 5 + i, sw, t));
    payoff(ctx.layer, h.to, hover, p, 0.6);
    ctx.onBeat?.(i);
    await wait(ctx.layer, 0.2);
  }
};

// ---- P: Afterimage ----

const passive = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const at = shift(ctx.from, 0, 20);
  const hits = ctx.hops?.filter((h) => h.kind === "damage") ?? [];
  if (!hits.length) {
    // it stores: memory shards stream into the mirror
    void lensLife(ctx.layer, at, p, 0.9, 0.8);
    const body = canvas(ctx.layer, false);
    const light = canvas(ctx.layer);
    const motes = Array.from({ length: 4 }, (_, i) => ({ a: (i / 4) * TAU + 0.5, r: 100 + 20 * hash(i, 1), seed: 40 + i }));
    await over(ctx.layer, 0.7, (t) => {
      body.g.clear();
      light.g.clear();
      for (const m of motes) {
        const u = ramp(t, 0.1, 0.8);
        const pt = polar(at, m.a + u * 1.2, m.r * (1 - ease.in(u)));
        drawShard(body.g, light.g, pt, m.a + Math.PI + u * 3, 22, 7, p, 1, 1 - ramp(u, 0.8, 1), m.seed, undefined, t);
        if (u > 0 && u < 1) glint4(light.g, pt, 7 * Math.max(0, Math.sin(t * 30 + m.a)), 0.3, p.core, 0.9);
      }
    });
    body.done();
    light.done();
    glints(ctx.layer, at, p, 3, 30, 0.1, 30);
    await wait(ctx.layer, 0.1);
    return;
  }
  const hop = hits[0];
  const idx = ctx.hops?.indexOf(hop) ?? 0;
  void lensLife(ctx.layer, at, p, 0.9, 0.85);
  await formFlight(ctx.layer, p, { hover: shift(at, 14, 6), dir0: aim(at, hop.to), target: hop.to, delay: 0.25, formSecs: 0.16, releaseAt: 0.55, flySecs: 0.2, len: 36, wid: 11, bow: 20, trail: 1, seed: 17 }, (b, l, c, dir, f, sw, t) => drawShard(b, l, c, dir, 36, 11, p, f, 1, 17, sw, t));
  payoff(ctx.layer, hop.to, at, p, 0.8);
  ctx.onBeat?.(idx);
  for (let i = 0; i < (ctx.hops?.length ?? 0); i++) if (i !== idx) ctx.onBeat?.(i);
  await wait(ctx.layer, 0.1);
};

// ---- Q: Hex Palm: a palm sigil draws itself, holds, flies, stamps ----

const hexPalm = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  const home = shift(ctx.from, 26, 30);
  // anticipation on her: light is pulled in, a flat sigil closes on the ground
  void glyphBloom(ctx.layer, shift(ctx.from, 0, -34), p, 150, 56, 0.8, 0.7, 0.4, 0.9);
  void over(ctx.layer, 0.6, (t) => {
    for (let k = 0; k < 2; k++) {
      const a = Math.random() * TAU;
      const r = 90 * (1.2 - t * 0.5);
      emit(ctx.layer, polar(home, a, r), { color: [p.accent, p.core, p.main], kind: "blade", life: [0.2, 0.26], size: [9, 2], alpha: 1, speed: [r * 4, r * 4.5], angle: [a + Math.PI, a + Math.PI], rotation: a });
    }
  });
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    if (h.kind !== "damage") {
      softHop(ctx.layer, h, p);
      ctx.onBeat?.(i);
      continue;
    }
    const hover = shift(h.from, 26, 30);
    const dir0 = aim(hover, h.to);
    const r = 46;
    // small shards condense around the sigil while it forms and while it is held
    await formFlight(
      ctx.layer, p,
      { hover, dir0, target: h.to, delay: 0, formSecs: 0.62, releaseAt: 1.0, flySecs: 0.3, len: r * 2, wid: r * 2, bow: i % 2 ? -30 : 30, trail: 0.5, seed: 70 + i, turn: 0.6, tumble: 0.5 },
      (b, l, at, dir, f, sw, t, phase) => {
        drawGlyph(b, l, at, dir, r, p, f, 1, sw);
        if (phase < 2) {
          for (let s = 0; s < 3; s++) {
            const q = ramp(phase === 0 ? t : 1, 0.15 + s * 0.2, 0.6 + s * 0.2);
            const a0 = dir * 1.5 + (s * TAU) / 3 + (phase === 1 ? t * 0.8 : 0);
            drawShard(b, l, polar(at, a0, r * (0.9 + 0.5 * q), 0.8), a0 + UP, 18, 5.5, p, q, 0.95, 80 + s, undefined, t);
          }
        }
      },
    );
    // the stamp: the sigil presses onto the foe and closes, shards fly, a second smaller one follows
    flash(ctx.layer, h.to, [p.core], 36, 120, 0.14, 1);
    void glyphBloom(ctx.layer, h.to, p, 110, 46, 0.5, 0.95, 1, 0.1);
    void (async (): Promise<void> => {
      await wait(ctx.layer, 0.12);
      void glyphBloom(ctx.layer, shift(h.to, 0, -34), p, 40, 120, 0.55, 0.7, 0.45, 0.6);
    })();
    shardBurst(ctx.layer, h.to, hover, p, 0.9);
    glints(ctx.layer, h.to, p, 7, 46, 0.45, 34);
    sparks(ctx.layer, h.to, 8, [p.core, p.accent, p.main], [160, 380], { angle: [dir0 + Math.PI - 1.2, dir0 + Math.PI + 1.2], size: [22, 3], life: [0.22, 0.45] });
    dustField(ctx.layer, h.to, p, 26, 44, 1.4, sliver);
    ctx.onBeat?.(i);
  }
  await wait(ctx.layer, 0.3);
};

// ---- E: Mirror Feast: three mirror claws form, hold, rake; the feast streams back ----

const feast = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  let streaming: Promise<void> = Promise.resolve();
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    if (h.kind !== "damage") {
      await streaming;
      softHop(ctx.layer, h, p);
      ctx.onBeat?.(i);
      await wait(ctx.layer, 0.3);
      streaming = Promise.resolve();
      continue;
    }
    const home = shift(h.from, 20, 34);
    const dir = aim(h.from, h.to);
    const lean = dir + 0.5;
    const claws = [-1, 0, 1].map((k, j) => ({ dir0: aim(home, h.to) + k * 0.4, len: k === 0 ? 64 : 52, seed: 100 + j, off: k }));
    // anticipation + tension: three long mirror claws form in a fan and quiver; light runs along them
    const body = canvas(ctx.layer, false);
    const light = canvas(ctx.layer);
    void glyphBloom(ctx.layer, shift(h.from, 0, -34), p, 130, 50, 0.7, 0.6, 0.4, 0.5);
    await over(ctx.layer, 0.9, (t) => {
      body.g.clear();
      light.g.clear();
      const form = ramp(t, 0, 0.62);
      const hold = ramp(t, 0.62, 1);
      for (const c of claws) {
        const at = shift(home, Math.sin(hold * 80) * 2 * hold, c.off * 6 * form);
        const d = c.dir0 + (1 - form) * 0.8 * c.off;
        halo(light.g, at, d, c.len * form, 7, p, (0.4 + hold) * form);
        drawShard(body.g, light.g, polar(at, d, c.len * 0.2), d, c.len, 8, p, form, 1, c.seed, hold > 0 ? (hold * 1.6 + c.off * 0.1) % 1 : undefined, t);
        facetGlints(light.g, at, d, c.len * form, 8, p, t * 2, c.seed, 0.8);
      }
    });
    body.done();
    light.done();
    // the rake: three thin curved cuts laid side by side across the blow
    const cut = canvas(ctx.layer);
    const cuts = [-1, 0, 1].map((k) => ({ a: polar(polar(h.to, dir + UP, k * 20), lean + Math.PI, 74 + 10 * k), b: polar(polar(h.to, dir + UP, k * 20), lean, 74 - 8 * k), bow: 20 + 8 * k, w: k === 0 ? 5 : 4, d: (k + 1) * 0.06 }));
    glints(ctx.layer, h.to, p, 3, 30, 0.2, 40);
    await over(ctx.layer, 0.34, (t) => {
      cut.g.clear();
      for (const c of cuts) {
        const pr = ease.out(ramp(t, c.d, c.d + 0.16));
        const pts = curve(c.a, c.b, c.bow, 14).slice(0, Math.max(2, Math.ceil(pr * 14) + 1));
        crescent(cut.g, pts, c.w, p, 1);
        if (pr > 0 && pr < 1) glint4(cut.g, pts[pts.length - 1], 12, lean, p.core, 1);
      }
    });
    payoff(ctx.layer, h.to, h.from, p, 1.05);
    ctx.onBeat?.(i);
    void over(ctx.layer, 0.5, (t) => {
      cut.g.clear();
      for (const c of cuts) crescent(cut.g, curve(c.a, c.b, c.bow, 14), c.w * (1 - 0.5 * t), p, 1 - ramp(t, 0.3, 1));
    }).then(() => cut.done());
    // the feast: light threads pour from the foe back to her
    streaming = threads(ctx.layer, h.to, h.from, p, 0.5);
    const next = hops[i + 1];
    if (!next || next.kind === "damage") await wait(ctx.layer, 0.3);
  }
  await streaming;
  await wait(ctx.layer, 0.1);
};

// ---- R: Copycat (intro only): a big mirror on the foe, ghosts of the skill inside, it shatters, the glass streams to her and re-forms ----

const copycat = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette;
  const foe = ctx.to[0] ?? oppositeOf(ctx);
  const me = shift(ctx.from, 0, 30);
  const k = ctx.power / 1.3;
  const at = shift(foe, 0, 30);
  // the caster: light is pulled in and a flat palm sigil closes on the ground
  void glyphBloom(ctx.layer, shift(ctx.from, 0, -34), p, 210, 70, 1.2, 0.75, 0.4, 0.9);
  void over(ctx.layer, 1.0, (t) => {
    for (let j = 0; j < 2; j++) {
      const a = Math.random() * TAU;
      const r = 120 * (1.2 - t * 0.5);
      emit(ctx.layer, polar(me, a, r), { color: [p.accent, p.core, p.main], kind: "blade", life: [0.22, 0.3], size: [11, 2], alpha: 1, speed: [r * 3.6, r * 4.2], angle: [a + Math.PI, a + Math.PI], rotation: a });
    }
  });
  // forming (0..0.95) and held with ghosts and cracks (0.95..1.5)
  const body = canvas(ctx.layer, false);
  const light = canvas(ctx.layer);
  const sats = [0, 1, 2, 3].map((i) => ({ a: UP + (i - 1.5) * 1.1, r: 80 + 14 * hash(i, 1), seed: 120 + i }));
  const cracks = Array.from({ length: 6 }, (_, i) => ({ d: (i / 6) * TAU + 0.3, l: (28 + 22 * hash(i, 2)) * k }));
  const SECS = 1.5;
  await over(ctx.layer, SECS, (t) => {
    const s = t * SECS;
    body.g.clear();
    light.g.clear();
    const f = ramp(s, 0, 0.95);
    const tension = ramp(s, 0.95, SECS);
    const c = shift(at, Math.sin(tension * 90) * 2 * tension, Math.sin(s * 4) * 3);
    halo(light.g, c, UP, 80 * k * f, 40 * k, p, (0.3 + 0.7 * f) * (1 + tension));
    drawLens(body.g, light.g, c, 78 * k, 50 * k, p, f, 1, 7, s, 0.1, tension > 0 ? (tension * 1.5) % 1 : undefined);
    sats.forEach((m, i) => {
      const q = ramp(s, 0.15 + i * 0.15, 0.7 + i * 0.12);
      drawShard(body.g, light.g, polar(c, m.a + s * 0.4, m.r * k * (0.6 + 0.4 * q), 0.85), m.a + UP + s, 26 * k, 8 * k, p, q, 0.95, m.seed, tension > 0 ? tension : undefined, s);
    });
    // ghosts of the copied skill drift inside the glass: faint mirrored outlines
    const gh = ramp(s, 0.5, 0.8);
    for (let i = 0; i < 4; i++) {
      const ph = (s * 0.5 + i * 0.25) % 1;
      const g0 = { x: c.x + (hash(i, 8) - 0.5) * 50 * k, y: c.y - 40 * k + ph * 80 * k };
      trace(light.g, shardRim(g0, aim(c, g0) + UP, 34 * k, 10 * k, 130 + i, 1), 0.8, p.accent, 0.45 * gh * Math.sin(ph * Math.PI), true);
    }
    if (tension > 0.3) for (const cr of cracks) {
      const e = ramp(tension, 0.3, 0.9);
      line(light.g, c, polar(c, cr.d, cr.l * e), 0.9, p.core, 0.9);
      line(light.g, polar(c, cr.d, cr.l * e * 0.6), polar(c, cr.d + 0.5, cr.l * e), 0.7, p.accent, 0.7);
    }
    facetGlints(light.g, c, UP, 156 * k * f, 100 * k, p, s * 2, 7, 1.2);
  });
  body.done();
  light.done();
  // it shatters: seven shards leave in three ribbons toward her, tumbling, with silk trails
  flash(ctx.layer, at, [p.core], 60, 190 * k, 0.2, 1);
  glints(ctx.layer, at, p, 9, 60 * k, 0.3, 46);
  const flights = Array.from({ length: 7 }, (_, i) => {
    const start = polar(at, hash(i, 5) * TAU, 30 * k, 1.3);
    const end = polar(me, (i / 7) * TAU + 0.4, 46, 0.8);
    return { pts: curve(start, end, [-70, 0, 70][i % 3], 20), d: i * 0.05, seed: 140 + i, len: (24 + 14 * hash(i, 4)) * k, trail: [] as Pt[] };
  });
  const sb = canvas(ctx.layer, false);
  const sl = canvas(ctx.layer);
  await over(ctx.layer, 0.8, (t) => {
    sb.g.clear();
    sl.g.clear();
    const s = t * 0.8;
    for (const fl of flights) {
      const u = ease.inOut(ramp(s, fl.d, fl.d + 0.5));
      const pt = fl.pts[Math.min(20, Math.round(u * 20))];
      fl.trail.push(pt);
      if (fl.trail.length > 12) fl.trail.shift();
      silk(sl.g, fl.trail, 7, p);
      drawShard(sb.g, sl.g, pt, aim(fl.pts[Math.max(0, Math.round(u * 20) - 1)], pt) + s * 7, fl.len, fl.len * 0.3, p, 1, 1, fl.seed, undefined, s);
    }
  });
  // reborn: the shards close into a smaller mirror on her, a palm sigil stamps, stars and dust
  await over(ctx.layer, 0.5, (t) => {
    sb.g.clear();
    sl.g.clear();
    for (const fl of flights) {
      const end = fl.pts[20];
      drawShard(sb.g, sl.g, pmix(end, me, ease.in(t)), aim(end, me), fl.len * (1 - t), fl.len * 0.3 * (1 - t), p, 1, 1 - t, fl.seed, undefined, t);
    }
    halo(sl.g, me, UP, 40 * k, 26 * k, p, ease.in(t));
    drawLens(sb.g, sl.g, me, 44 * k, 30 * k, p, ramp(t, 0.2, 1), 1, 8, t, 0.1, t > 0.8 ? (t - 0.8) * 5 : undefined);
  });
  sb.done();
  sl.done();
  flash(ctx.layer, me, [p.core], 50, 170 * k, 0.2, 1);
  void glyphBloom(ctx.layer, me, p, 120 * k, 46 * k, 0.5, 0.9, 1, 0.2);
  void glyphBloom(ctx.layer, shift(ctx.from, 0, -34), p, 40 * k, 190 * k, 0.6, 0.7, 0.4, 0.5);
  glints(ctx.layer, me, p, 9, 60 * k, 0.35, 44);
  dustField(ctx.layer, me, p, 30, 50 * k, 1.4, sliver);
  await wait(ctx.layer, 0.3);
};

const install = (): void => {
  registerSkillVfx(basicKey("mirri"), basic, "Đánh thường");
  registerSkillVfx(skillKey("mirri", "p"), passive, "Nội tại");
  registerSkillVfx(skillKey("mirri", "q"), hexPalm, "Hex Palm (Q)");
  registerSkillVfx(skillKey("mirri", "e"), feast, "Mirror Feast (E)");
  registerSkillVfx(skillKey("mirri", "r"), copycat, "Copycat (R)");
};

install();
