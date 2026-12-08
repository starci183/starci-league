// VFX variant lirien-v2 (ANIME ACTION): sakuga timing (hold, snap, hold), strong silhouettes, speed lines, smear trails and a
// hard white impact frame (2 frames: solid white star, then a dark-ink star with a white core) on every hit, followed by radial
// speed lines. Same icons as heroes/lirien.ts: basic = one shard, P = prism shatter (p-prism-shatter), Q = three long shards
// with silk trails (q-shard-bolt), E = crystal spires / ward (e-crystal-ward), R = slanted volley of big shards (r-shardfall).
// Every shape is a flat cel crystal (deep body, main facet, accent facet, white core edge); no weapon is drawn.
//
//   basic_lirien   ~0.9 s : glint, shard spins into being at her hand, hold, pull back, snap, hit frame
//   lirien_p       ~0.8 s : prism draws itself over the hit enemy, hold, white frame, shatters, fragments hang, fall
//   lirien_q       ~1.8 s : (3 hits) shards rise and fan out, hold + glint, then one by one: pull back, snap, hit frame
//   lirien_e       ~2.0 s : ground glyph draws, spires snap up, glint sweep, ring closes (beat), spires dissolve
//   lirien_r       ~3.0 s : (5 hits) dimmed board, shards rise into the sky with silk trails, target locks, hold, volley
//   lirien_reflect ~0.9 s : parry frame on the warded unit, hold, motif reflect, hit frame on the enemy
import type { Graphics } from "cc";
import { clamp, ease, emit, mix, motes, over, polar, shift, sparks, TAU, tint, UP, wait, angleOf, dist } from "../helpers";
import { canvas, col, groundWave, orb, shards } from "../kit";
import { reflectBack } from "../motifs";
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import { seeded, taper } from "../shape";
import type { Hop, Palette, Pt, VfxCtx } from "../types";
import { defineVariant } from "./index";

type Layer = VfxCtx["layer"];
const KEY_REFLECT = "lirien_reflect";

/** The hops to play: the engine's, else one damage hop per target. */
const hopsOf = (ctx: VfxCtx): Hop[] => ctx.hops ?? (ctx.to.length ? ctx.to : [ctx.from]).map((to) => ({ from: ctx.from, to, kind: "damage" as const }));

// ---------------------------------------------------------------------------------------------------------------- shapes

const fillPoly = (g: Graphics, pts: Pt[], color: number, a: number): void => {
  g.fillColor = col(color, a);
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  g.close();
  g.fill();
};

const strokeLine = (g: Graphics, a: Pt, b: Pt, w: number, color: number, al: number): void => {
  g.lineWidth = w;
  g.strokeColor = col(color, al);
  g.moveTo(a.x, a.y);
  g.lineTo(b.x, b.y);
  g.stroke();
};

/** A flat cel crystal pointing along `dir`: dark body, main body, light facet, white core edge. Opaque layer. */
const drawShard = (g: Graphics, c: Pt, dir: number, len: number, wid: number, p: Palette, a = 1): void => {
  const cs = Math.cos(dir);
  const sn = Math.sin(dir);
  const T = (u: number, v: number): Pt => ({ x: c.x + cs * u * len - sn * v * wid, y: c.y + sn * u * len + cs * v * wid });
  fillPoly(g, [T(0.5, 0), T(0.18, 0.5), T(-0.36, 0.32), T(-0.5, 0), T(-0.36, -0.32), T(0.18, -0.5)], p.deep, a);
  fillPoly(g, [T(0.45, 0), T(0.16, 0.38), T(-0.3, 0.24), T(-0.42, 0), T(-0.3, -0.24), T(0.16, -0.38)], p.main, a);
  fillPoly(g, [T(0.45, 0), T(0.16, 0.38), T(-0.3, 0.24), T(-0.05, 0)], p.accent, 0.85 * a);
  fillPoly(g, [T(0.47, 0), T(0.12, 0.08), T(-0.22, 0), T(0.12, -0.08)], p.core, a);
};

/** Half width of the main facet of a drawShard crystal at axial position u (in wid units). */
const halfWidth = (u: number): number => {
  if (u >= 0.45 || u <= -0.42) return 0;
  if (u >= 0.16) return (0.38 * (0.45 - u)) / 0.29;
  if (u >= -0.3) return 0.24 + ((u + 0.3) / 0.46) * 0.14;
  return (0.24 * (u + 0.42)) / 0.12;
};

/** An anime glint: a slanted white sliver sliding along a crystal (u from -0.4 to 0.4), drawn over its body. */
const glintSliver = (g: Graphics, c: Pt, dir: number, len: number, wid: number, u: number): void => {
  const cs = Math.cos(dir);
  const sn = Math.sin(dir);
  const T = (uu: number, v: number): Pt => ({ x: c.x + cs * uu * len - sn * v * wid, y: c.y + sn * uu * len + cs * v * wid });
  const hw = (uu: number): number => halfWidth(uu) * 0.9;
  const u0 = clamp(u, -0.4, 0.4);
  const u1 = clamp(u + 0.06, -0.4, 0.4);
  const u2 = clamp(u + 0.2, -0.4, 0.4);
  const u3 = clamp(u + 0.14, -0.4, 0.4);
  fillPoly(g, [T(u0, -hw(u0)), T(u1, -hw(u1)), T(u2, hw(u2)), T(u3, hw(u3))], 0xffffff, 0.92);
};

/** A star polygon with `spikes` points (jagged by a seed): the hard cel burst of an impact frame. */
const starPts = (c: Pt, r: number, spikes: number, seed: number, inner = 0.45, rot = 0): Pt[] => {
  const rnd = seeded(seed);
  const out: Pt[] = [];
  for (let i = 0; i < spikes * 2; i++) {
    const a = rot + (i / (spikes * 2)) * TAU;
    const rr = i % 2 === 0 ? r * (0.75 + rnd() * 0.5) : r * inner * (0.8 + rnd() * 0.4);
    out.push(polar(c, a, rr));
  }
  return out;
};

/** A faceted prism (two pyramids) seen from the side, turned by `phi`; only the front facets are drawn. */
const drawPrism = (g: Graphics, c: Pt, h: number, w: number, phi: number, p: Palette, a = 1): void => {
  const top = { x: c.x, y: c.y + h };
  const bot = { x: c.x, y: c.y - h };
  const vs = [0, 1, 2, 3].map((k) => {
    const ang = phi + (k * TAU) / 4;
    return { x: c.x + Math.cos(ang) * w, y: c.y, z: Math.sin(ang), ang };
  });
  for (let k = 0; k < 4; k++) {
    const v0 = vs[k];
    const v1 = vs[(k + 1) % 4];
    if ((v0.z + v1.z) / 2 <= 0) continue;
    const shade = clamp(0.5 + 0.5 * Math.cos((v0.ang + v1.ang) / 2 - 0.9), 0, 1);
    const lit = tint(p.main, p.accent, shade);
    fillPoly(g, [top, v0, v1], lit, a);
    fillPoly(g, [bot, v0, v1], tint(lit, p.deep, 0.45), a);
  }
  // white core edges: the silhouette and the front ridge
  const edge = col(p.core, a);
  g.lineWidth = 2;
  g.strokeColor = edge;
  for (const v of vs) {
    if (v.z < 0) continue;
    g.moveTo(top.x, top.y);
    g.lineTo(v.x, v.y);
    g.lineTo(bot.x, bot.y);
  }
  g.stroke();
};

// -------------------------------------------------------------------------------------------------------- anime building blocks

/** A 4 point twinkle (cel) that swells and shrinks: the glint of a crystal being born. */
const glintStar = (layer: Layer, at: Pt, p: Palette, r: number, secs: number, rot = 0): void => {
  const c = canvas(layer);
  void over(layer, secs, (t) => {
    c.g.clear();
    const s = Math.sin(t * Math.PI);
    const pts: Pt[] = [];
    for (let i = 0; i < 8; i++) pts.push(polar(at, rot + (i * TAU) / 8, i % 2 === 0 ? r * s : r * s * 0.16));
    orb(c.g, at, p, r * s * 0.7, 0.55);
    fillPoly(c.g, pts, p.core, 1);
  }).then(() => c.done());
};

/** Thin lines rushing INTO a point (anticipation: the power is drawn in). */
const converge = (layer: Layer, at: Pt, p: Palette, r: number, secs: number, n: number, seed: number): Promise<void> => {
  const c = canvas(layer);
  const rnd = seeded(seed);
  const list = Array.from({ length: n }, () => ({ a: rnd() * TAU, r: r * (0.8 + rnd() * 0.5), len: 26 + rnd() * 40, off: rnd() * 0.5, col: rnd() < 0.5 ? p.core : p.accent }));
  return over(layer, secs, (t) => {
    c.g.clear();
    for (const q of list) {
      const u = clamp((t - q.off) / (1 - q.off + 1e-3), 0, 1);
      if (u <= 0) continue;
      const head = polar(at, q.a, q.r * (1 - 0.85 * u * u));
      const tail = polar(at, q.a, q.r * (1 - 0.85 * u * u) + q.len * (1 - u * 0.5));
      taper(c.g, [tail, head], 0, 3.4, col(q.col, 1 - Math.max(0, (u - 0.8) * 5)));
    }
  }).then(() => c.done());
};

/**
 * The impact frame: a hard solid-white star for one frame, then a dark ink star with a white core for the next, then gone.
 * The first frame is drawn synchronously, so call it in the same tick as onBeat. Resolves when the frame is over (~0.035 s).
 */
const whiteFrame = async (layer: Layer, at: Pt, p: Palette, r: number, seed: number): Promise<void> => {
  const c = canvas(layer, false);
  fillPoly(c.g, starPts(at, r, 11, seed), 0xffffff, 1);
  let second = false;
  await over(layer, 0.034, (t) => {
    if (t < 0.5 || second) return;
    second = true;
    c.g.clear();
    fillPoly(c.g, starPts(at, r * 0.82, 11, seed + 1, 0.35), p.deep, 0.92);
    fillPoly(c.g, starPts(at, r * 0.5, 9, seed + 2, 0.4), 0xffffff, 1);
  });
  c.done();
};

/** Radial speed lines bursting out of a point (or a cone): snap out fast, then drift and thin away. */
const rays = (layer: Layer, at: Pt, p: Palette, o: { r0: number; r1: number; n: number; secs: number; seed: number; w: number; cone?: [number, number] }): Promise<void> => {
  const c = canvas(layer, false);
  const rnd = seeded(o.seed);
  const list = Array.from({ length: o.n }, (_, i) => ({
    a: o.cone ? o.cone[0] + (o.cone[1] - o.cone[0]) * rnd() : (i / o.n) * TAU + (rnd() - 0.5) * 0.35,
    len: (o.r1 - o.r0) * (0.4 + rnd() * 0.6),
    w: o.w * (0.6 + rnd() * 0.8),
    white: rnd() < 0.7,
  }));
  return over(layer, o.secs, (t) => {
    c.g.clear();
    const u = 1 - (1 - t) ** 3;
    for (const q of list) {
      const rin = o.r0 + (o.r1 - o.r0) * 0.5 * u;
      const rout = rin + q.len * (1 - t * 0.6);
      const w = q.w * (1 - t);
      const perp = (r: number, k: number): Pt => polar(polar(at, q.a, r), q.a + UP, (w * k) / 2);
      fillPoly(c.g, [perp(rin - 2, 1.8), perp(rin - 2, -1.8), polar(at, q.a, rout + 6)], p.deep, 0.85 * (1 - t * t));
      fillPoly(c.g, [perp(rin, 1), perp(rin, -1), polar(at, q.a, rout)], q.white ? 0xffffff : p.accent, 1 - t ** 1.5);
    }
  }).then(() => c.done());
};

/** A hard cel shock ring: thick dark underlay, accent body, white core line; thins as it spreads. */
const hardRing = (layer: Layer, at: Pt, p: Palette, r0: number, r1: number, secs: number, w: number, squash = 1): void => {
  const c = canvas(layer, false);
  void over(layer, secs, (t) => {
    c.g.clear();
    const r = r0 + (r1 - r0) * (1 - (1 - t) ** 3);
    const ww = w * (1 - t) + 1;
    for (const [lw, color, al] of [
      [ww + 5, p.deep, 0.85],
      [ww, p.accent, 1],
      [Math.max(1, ww * 0.4), 0xffffff, 1],
    ] as const) {
      c.g.lineWidth = lw;
      c.g.strokeColor = col(color, al * (1 - t * t));
      c.g.ellipse(at.x, at.y, r, r * squash);
      c.g.stroke();
    }
  }).then(() => c.done());
};

/** Parallel speed streaks laid along a flight path, popping in as the shard passes. */
const streaks = (layer: Layer, a: Pt, b: Pt, p: Palette, secs: number, n: number, seed: number): void => {
  const c = canvas(layer);
  const d = angleOf(a, b);
  const L = dist(a, b);
  const rnd = seeded(seed);
  const list = Array.from({ length: n }, () => ({ off: (rnd() - 0.5) * 100, s: 0.05 + rnd() * 0.8, len: 50 + rnd() * 110, t0: rnd() * 0.35 }));
  void over(layer, secs, (t) => {
    c.g.clear();
    for (const q of list) {
      if (t < q.t0) continue;
      const u = clamp((t - q.t0) / 0.55, 0, 1);
      const o = polar(polar(a, d, L * q.s), d + UP, q.off);
      const tail = polar(o, d, -q.len * (0.4 + 0.6 * Math.min(1, u * 3)));
      const al = 1 - u;
      taper(c.g, [tail, o], 0, 4, col(p.accent, 0.55 * al));
      taper(c.g, [tail, o], 0, 1.8, col(p.core, al));
    }
  }).then(() => c.done());
};

/** THE hit: white frame, then (same beat) speed lines, a hard ring, sparks, fragments. Resolves when the frame is over. */
const hitCut = (layer: Layer, at: Pt, p: Palette, k: number, from?: Pt): Promise<void> => {
  const back = from ? angleOf(at, from) : undefined;
  const cone = (w: number): [number, number] => (back === undefined ? [0, TAU] : [back - w, back + w]);
  return whiteFrame(layer, at, p, 120 * k, Math.round(at.x * 3 + at.y * 7)).then(() => {
    void rays(layer, at, p, { r0: 26 * k, r1: 210 * k, n: Math.round(16 + 8 * k), secs: 0.34, seed: Math.round(at.x + at.y * 5), w: 9 * Math.min(k, 1.5) });
    hardRing(layer, at, p, 20, 170 * k, 0.3, 9);
    emit(layer, at, { color: [p.main], kind: "glow", life: [0.3, 0.3], size: [80 * k, 150 * k], alpha: 0.5 });
    sparks(layer, at, Math.round(9 * k), [p.core, p.accent, p.main], [320, 700], { angle: cone(1.3), size: [38 * k, 5], life: [0.16, 0.3] });
    void shards(layer, at, p, Math.round(5 * k), [160, 420], cone(1.5), 16);
    motes(layer, at, Math.round(8 * k), p.dust ?? [p.accent, p.main, 0xffffff], [30, 120], { life: [0.4, 0.7], gravity: 60 });
  });
};

// --------------------------------------------------------------------------------------------------------------- the actor

interface Actor {
  /** Places the shard: s = scale 0..1, a = opacity; trail adds the smear point, ghost the two afterimages, gl a glint (-0.4..0.4). */
  put: (pt: Pt, dir: number, s: number, a: number, o?: { trail?: boolean; ghost?: boolean; gl?: number }) => void;
  hide: () => void;
  /** Lets the smear / silk trail shrink away over `secs`, then removes the actor. */
  linger: (secs: number) => Promise<void>;
  done: () => void;
}

/** One crystal with a smear / silk ribbon behind it (additive) and cel body (opaque). */
const makeActor = (layer: Layer, p: Palette, len: number, wid: number, trailMax: number): Actor => {
  const body = canvas(layer, false);
  const light = canvas(layer);
  const trail: Pt[] = [];
  const st = { pt: { x: 0, y: 0 } as Pt, dir: 0, s: 0, a: 1, ghost: false, gl: undefined as number | undefined, ta: 1 };
  const draw = (): void => {
    body.g.clear();
    light.g.clear();
    if (trail.length > 2 && dist(trail[0], trail[trail.length - 1]) > 6) {
      const w = wid * 1.25 * st.ta;
      taper(light.g, trail, 0, w * 1.6, col(p.deep, 0.25 * st.ta));
      taper(light.g, trail, 0, w, col(p.main, 0.5 * st.ta));
      taper(light.g, trail, 0, w * 0.42, col(p.accent, 0.9 * st.ta));
      taper(light.g, trail, 0, Math.max(2, w * 0.14), col(p.core, st.ta));
    }
    if (st.ghost && trail.length > 4) {
      for (const f of [0.3, 0.62]) drawShard(body.g, trail[Math.floor(trail.length * f)], st.dir, len * st.s, wid * st.s, p, 0.22);
    }
    if (st.s > 0.02) {
      orb(light.g, st.pt, p, wid * 1.5 * st.s, 0.7 * st.a);
      drawShard(body.g, st.pt, st.dir, len * st.s, wid * st.s, p, st.a);
      if (st.gl !== undefined) glintSliver(body.g, st.pt, st.dir, len * st.s, wid * st.s, st.gl);
    }
  };
  return {
    put: (pt, dir, s, a, o) => {
      st.pt = pt;
      st.dir = dir;
      st.s = s;
      st.a = a;
      st.ghost = !!o?.ghost;
      st.gl = o?.gl;
      if (o?.trail) {
        trail.push(pt);
        if (trail.length > trailMax) trail.shift();
      } else if (trail.length) trail.shift();
      draw();
    },
    hide: () => {
      st.s = 0;
      st.gl = undefined;
      st.ghost = false;
      draw();
    },
    linger: async (secs) => {
      await over(layer, secs, (t) => {
        if (trail.length > 1) trail.shift();
        st.ta = 1 - t;
        draw();
      });
      body.done();
      light.done();
    },
    done: () => {
      body.done();
      light.done();
    },
  };
};

// ----------------------------------------------------------------------------------------------------------------- basic

const installBasic = (): void => {
  registerSkillVfx(basicKey("lirien"), async (ctx) => {
    const hops = hopsOf(ctx);
    const p = ctx.palette;
    const L = ctx.layer;
    for (let i = 0; i < hops.length; i++) {
      const h = hops[i];
      const d = angleOf(h.from, h.to);
      const start = polar(h.from, d, 84);
      const a = makeActor(L, p, 58, 15, 9);
      // build-up: a glint, power drawn in, the shard spins into being
      glintStar(L, start, p, 30, 0.22);
      void converge(L, start, p, 74, 0.28, 8, i + 3);
      await over(L, 0.3, (t) => {
        const s = ease.out(t);
        a.put(start, d + (1 - s) * 1.9, s, 1);
      });
      // hold: it trembles, a white glint slides over it
      await over(L, 0.1, (t) => a.put(shift(start, Math.sin(t * 40) * 1.5, Math.cos(t * 37) * 1.5), d, 1, 1, { gl: -0.4 + 0.8 * t }));
      // snap: a small draw back, then gone in two or three frames
      const pull = polar(start, d + Math.PI, 28);
      await over(L, 0.08, (t) => a.put(mix(start, pull, ease.out(t)), d, 1, 1));
      const tip = polar(h.to, d + Math.PI, 8);
      streaks(L, pull, tip, p, 0.26, 6, i + 11);
      await over(L, 0.11, (t) => a.put(mix(pull, tip, t), d, 1, 1, { trail: true, ghost: true }));
      a.hide();
      const cut = hitCut(L, h.to, p, 0.75, h.from);
      ctx.onBeat?.(i);
      void a.linger(0.25);
      await cut;
      await wait(L, i < hops.length - 1 ? 0.1 : 0.25);
    }
  });
};

// --------------------------------------------------------------------------------------------------------------------- P

const installP = (): void => {
  registerSkillVfx(skillKey("lirien", "p"), async (ctx) => {
    const hops = hopsOf(ctx);
    const p = ctx.palette;
    const L = ctx.layer;
    for (let i = 0; i < hops.length; i++) {
      const at = shift(hops[i].to, 52, 66);
      const body = canvas(L, false);
      const light = canvas(L);
      const orbits = (s: number, t: number, al: number): void => {
        for (let k = 0; k < 2; k++) {
          const a0 = t * 7 + k * Math.PI;
          const pts: Pt[] = [];
          for (let j = 0; j <= 10; j++) pts.push(polar(at, a0 + j * 0.11, 38 * s, 0.5));
          for (let j = 1; j < pts.length; j++) strokeLine(light.g, pts[j - 1], pts[j], 2.4 * (j / 10) + 0.4, p.accent, al * (j / 10));
        }
      };
      // build: the prism draws itself, turning, with two orbit swooshes
      glintStar(L, at, p, 34, 0.2);
      await over(L, 0.34, (t) => {
        const s = ease.out(Math.min(1, t * 1.25));
        body.g.clear();
        light.g.clear();
        orb(light.g, at, p, 36 * s, 0.7);
        drawPrism(body.g, at, 50 * s, 22 * s, t * 9 + 0.4, p);
        orbits(s, t, 0.9);
      });
      // hold: it stops facing us and trembles, a cold shimmer
      await over(L, 0.12, (t) => {
        const q = shift(at, Math.sin(t * 60) * 1.6, Math.cos(t * 52) * 1.6);
        body.g.clear();
        light.g.clear();
        orb(light.g, q, p, 38 + 10 * t, 0.7 + 0.3 * t);
        drawPrism(body.g, q, 50, 22, 0.9, p);
      });
      body.done();
      light.done();
      // snap: the white frame, then the pieces fly out, hang, and fall as dust
      const cut = whiteFrame(L, at, p, 110, 5 + i);
      ctx.onBeat?.(i);
      const rnd = seeded(at.x + at.y + i);
      const pieces = Array.from({ length: 8 }, (_, k) => ({
        a: (k / 8) * TAU + rnd() * 0.5,
        d: 70 + rnd() * 50,
        s: 15 + rnd() * 13,
        spin: (rnd() - 0.5) * 9,
        r0: rnd() * TAU,
      }));
      const pb = canvas(L, false);
      const pl = canvas(L);
      void cut.then(() => {
        void rays(L, at, p, { r0: 22, r1: 190, n: 16, secs: 0.3, seed: 31 + i, w: 8 });
        hardRing(L, at, p, 16, 130, 0.28, 8);
        sparks(L, at, 8, [p.core, p.accent], [260, 540], { size: [30, 5], life: [0.14, 0.26] });
        return over(L, 0.5, (t) => {
          pb.g.clear();
          pl.g.clear();
          const u = 1 - (1 - t) ** 4;
          const fall = t * t * 46;
          const al = 1 - Math.max(0, (t - 0.55) / 0.45);
          for (const q of pieces) {
            const c = { x: at.x + Math.cos(q.a) * q.d * u, y: at.y + Math.sin(q.a) * q.d * u - fall };
            const r = q.r0 + q.spin * t;
            const tri = [polar(c, r, q.s), polar(c, r + 2.5, q.s * 0.6), polar(c, r + 4.1, q.s * 0.7)];
            orb(pl.g, c, p, q.s * 0.9, 0.45 * al);
            fillPoly(pb.g, tri, p.deep, al);
            fillPoly(pb.g, [polar(c, r, q.s * 0.85), polar(c, r + 2.5, q.s * 0.45), polar(c, r + 4.1, q.s * 0.5)], p.accent, al);
            strokeLine(pb.g, tri[0], tri[1], 1.6, p.core, al);
          }
        });
      }).then(() => {
        pb.done();
        pl.done();
      });
      await cut;
      await wait(L, i < hops.length - 1 ? 0.12 : 0.3);
    }
  });
};

// --------------------------------------------------------------------------------------------------------------------- Q

const installQ = (): void => {
  registerSkillVfx(skillKey("lirien", "q"), async (ctx) => {
    const hops = hopsOf(ctx);
    const p = ctx.palette;
    const L = ctx.layer;
    const n = hops.length;
    const base = shift(ctx.from, 0, 24);
    const anchors = hops.map((_, j) => shift(base, (j - (n - 1) / 2) * 62, 62 - Math.abs(j - (n - 1) / 2) * 16));
    const aims = hops.map((h, j) => angleOf(anchors[j], h.to));
    const actors = hops.map(() => makeActor(L, p, 120, 26, 15));
    // build: power drawn in, then the shards rise and fan out one after another, each with a glint
    void converge(L, base, p, 130, 0.46, 16, 21);
    groundWave(L, shift(ctx.from, 0, -50), p, 100, 0.5);
    const glinted = hops.map(() => false);
    await over(L, 0.52, (t) => {
      hops.forEach((_, j) => {
        const u = clamp((t * 0.52 - j * 0.1) / 0.3, 0, 1);
        const s = ease.out(u);
        const pos = shift(anchors[j], 0, -(1 - s) * 48);
        actors[j].put(pos, aims[j] + (1 - s) * (j % 2 ? 2.4 : -2.4), s, 1, { trail: u > 0 && u < 1 });
        if (u > 0.7 && !glinted[j]) {
          glinted[j] = true;
          glintStar(L, shift(anchors[j], 0, 0), p, 40, 0.2);
        }
      });
    });
    // hold: the three silhouettes tremble, a white glint slides along each
    await over(L, 0.2, (t) => {
      hops.forEach((_, j) => {
        const q = shift(anchors[j], Math.sin(t * 50 + j) * 1.6, Math.cos(t * 44 + j) * 1.6);
        actors[j].put(q, aims[j], 1, 1, { gl: -0.4 + 0.8 * clamp(t * 1.5 - j * 0.12, 0, 1) });
      });
    });
    // volley: pull back, snap, hit frame; one per hop, in engine order
    for (let i = 0; i < n; i++) {
      const h = hops[i];
      const a = actors[i];
      const d = aims[i];
      const pull = polar(anchors[i], d + Math.PI, 34);
      await over(L, 0.07, (t) => a.put(mix(anchors[i], pull, ease.out(t)), d, 1, 1));
      const tip = polar(h.to, d + Math.PI, 10);
      streaks(L, pull, tip, p, 0.3, 8, 40 + i);
      await over(L, 0.12, (t) => a.put(mix(pull, tip, t), d, 1, 1, { trail: true, ghost: true }));
      a.hide();
      const cut = hitCut(L, h.to, p, 0.9, anchors[i]);
      ctx.onBeat?.(i);
      void a.linger(0.4);
      await cut;
      await wait(L, i < n - 1 ? 0.14 : 0.28);
    }
  });
};

// --------------------------------------------------------------------------------------------------------------------- E

/** Back-out easing: overshoots and settles, the "snap" of a spire erupting. */
const backOut = (t: number): number => 1 + 2.70158 * (t - 1) ** 3 + 1.70158 * (t - 1) ** 2;

const installE = (): void => {
  registerSkillVfx(skillKey("lirien", "e"), async (ctx) => {
    const hops = hopsOf(ctx);
    const p = ctx.palette;
    const L = ctx.layer;
    await Promise.all(
      hops.map(async (hop, i) => {
        const at = hop.to;
        const feet = shift(at, 0, -62);
        const rnd = seeded(at.x * 7 + at.y + i);
        const spires = Array.from({ length: 7 }, (_, k) => {
          const a = (k / 7) * TAU + 0.3;
          return { x: Math.cos(a) * 84, y: Math.sin(a) * 30, h: 66 + rnd() * 36, lean: (rnd() - 0.5) * 0.35, w: 22 + rnd() * 6 };
        });
        spires.sort((a, b) => b.y - a.y);
        const body = canvas(L, false);
        const light = canvas(L);
        const glyph = canvas(L);
        // build: the ground glyph draws itself (two counter-turning rings and ticks)
        void converge(L, shift(at, 0, -20), p, 150, 0.4, 14, 61 + i);
        const ringArc = (rx: number, a0: number, a1: number, w: number, al: number): void => {
          const pts: Pt[] = [];
          for (let j = 0; j <= 28; j++) {
            const a = a0 + ((a1 - a0) * j) / 28;
            pts.push({ x: feet.x + Math.cos(a) * rx, y: feet.y + Math.sin(a) * rx * 0.36 });
          }
          for (let j = 1; j < pts.length; j++) {
            strokeLine(glyph.g, pts[j - 1], pts[j], w + 4, p.deep, 0.5 * al);
            strokeLine(glyph.g, pts[j - 1], pts[j], w, p.accent, al);
            strokeLine(glyph.g, pts[j - 1], pts[j], Math.max(1, w * 0.35), p.core, al);
          }
        };
        await over(L, 0.45, (t) => {
          glyph.g.clear();
          const u = ease.out(t);
          ringArc(104, 0.4, 0.4 + TAU * u, 3.4, 1);
          ringArc(70, 3.2, 3.2 - TAU * u, 2.4, 0.9);
          for (let k = 0; k < 8; k++) {
            if (u < k / 8) continue;
            const a = 0.4 + (k * TAU) / 8;
            strokeLine(glyph.g, { x: feet.x + Math.cos(a) * 92, y: feet.y + Math.sin(a) * 92 * 0.36 }, { x: feet.x + Math.cos(a) * 112, y: feet.y + Math.sin(a) * 112 * 0.36 }, 3, p.core, 1);
          }
          orb(light.g, feet, p, 70 * u, 0.18);
        });
        // snap: the spires erupt back to front, each overshooting, with a tiny glint at the base
        const draw = (grow: (k: number) => number, fade: number, gl: number | undefined): void => {
          body.g.clear();
          light.g.clear();
          spires.forEach((s, k) => {
            const g = grow(k);
            if (g <= 0.01) return;
            const h = s.h * g;
            const c = { x: feet.x + s.x, y: feet.y + s.y + h * 0.5 };
            orb(light.g, c, p, s.w * 1.6, 0.4 * fade);
            drawShard(body.g, c, UP + s.lean, h, s.w * Math.min(1, g + 0.25), p, 0.95 * fade);
            if (gl !== undefined) glintSliver(body.g, c, UP + s.lean, h, s.w, gl);
          });
        };
        const popped = spires.map(() => false);
        await over(L, 0.36, (t) => {
          draw((k) => backOut(clamp((t * 0.36 - k * 0.04) / 0.14, 0, 1)), 1, undefined);
          spires.forEach((s, k) => {
            if (!popped[k] && t * 0.36 > k * 0.04 + 0.03) {
              popped[k] = true;
              glintStar(L, { x: feet.x + s.x, y: feet.y + s.y + 10 }, p, 24, 0.14);
              motes(L, { x: feet.x + s.x, y: feet.y + s.y }, 3, p.dust ?? [p.accent, 0xffffff], [40, 130], { angle: [0.3, Math.PI - 0.3], life: [0.3, 0.5] });
            }
          });
        });
        // hold: the glyph pulses, a glint sweeps spire after spire
        await over(L, 0.46, (t) => {
          glyph.g.clear();
          ringArc(104, 0, TAU, 3.4, 0.6 + 0.4 * Math.sin(t * 9) ** 2);
          ringArc(70, 0, TAU, 2.4, 0.5);
          draw(() => 1, 1, -0.4 + 0.8 * clamp(t * 1.7, 0, 1));
        });
        // close: a hard ring snaps shut around the unit (shield), white frame, beat
        hardRing(L, at, p, 190, 78, 0.16, 7);
        const cut = whiteFrame(L, at, p, 96, 71 + i);
        ctx.onBeat?.(i);
        void cut.then(() => {
          void rays(L, at, p, { r0: 40, r1: 170, n: 14, secs: 0.3, seed: 81 + i, w: 7 });
          emit(L, at, { color: [p.accent], kind: "ring", life: [0.3, 0.3], size: [90, 130], alpha: 0.9 });
        });
        // dissolve (background): glyph fades, each spire breaks into rising dust, back to front
        void (async () => {
          await over(L, 0.55, (t) => {
            glyph.g.clear();
            ringArc(104, 0, TAU, 3.4, 0.6 * (1 - t));
            draw(() => 1, 1 - t * t, undefined);
          });
          spires.forEach((s) => motes(L, { x: feet.x + s.x, y: feet.y + s.y + s.h * 0.5 }, 4, [p.core, p.accent, p.main], [20, 100], { angle: [UP - 0.8, UP + 0.8], life: [0.4, 0.7], gravity: 80 }));
          glyph.done();
          body.done();
          light.done();
        })();
        await cut;
        await wait(L, 0.28);
      }),
    );
  });
};

// --------------------------------------------------------------------------------------------------------------- reflect

const installReflect = (): void => {
  registerSkillVfx(
    KEY_REFLECT,
    async (ctx) => {
      const L = ctx.layer;
      const p = ctx.palette;
      const h = ctx.hops?.[0];
      const at = h?.from ?? ctx.from;
      const back = h?.to ?? ctx.to[0] ?? ctx.from;
      const dir = angleOf(at, back);
      // parry: a hard white frame on the warded unit, speed lines toward the attacker, hold
      const parry = whiteFrame(L, at, p, 100, 91);
      void parry.then(() => {
        void rays(L, at, p, { r0: 20, r1: 150, n: 14, secs: 0.3, seed: 92, w: 8, cone: [dir - 1.2, dir + 1.2] });
        hardRing(L, at, p, 14, 110, 0.26, 8);
        sparks(L, at, 7, [p.core, p.accent], [260, 520], { angle: [dir + Math.PI - 1, dir + Math.PI + 1], size: [30, 5] });
      });
      await parry;
      await wait(L, 0.14);
      await reflectBack(L, at, back, p, 1.1);
      const cut = hitCut(L, back, p, 1, at);
      ctx.onBeat?.(0);
      await cut;
      await wait(L, 0.25);
    },
    "Phản chiêu (E)",
  );
};

// --------------------------------------------------------------------------------------------------------------------- R

const installR = (): void => {
  registerSkillVfx(skillKey("lirien", "r"), async (ctx) => {
    const hops = hopsOf(ctx);
    const p = ctx.palette;
    const k = ctx.power;
    const L = ctx.layer;
    const n = hops.length;
    const tops = hops.map((h) => ({ x: h.to.x + 170, y: Math.min(h.to.y + 380, 470) }));
    const aims = hops.map((h, i) => angleOf(tops[i], h.to));
    const fallDir = aims[0] ?? -UP;
    const hand = shift(ctx.from, 0, 40);
    const actors = hops.map(() => makeActor(L, p, 200, 54, 16));
    // the board dims so the volley pops (fades in during the build, out after the last hit)
    const plate = canvas(L, false);
    let dim = 0;
    const drawPlate = (): void => {
      plate.g.clear();
      plate.g.fillColor = col(p.deep, dim);
      plate.g.rect(-960, -540, 1920, 1080);
      plate.g.fill();
    };
    // slanted speed-line field across the whole board, the volley's direction made visible
    const fieldC = canvas(L);
    const fr = seeded(7);
    const field = Array.from({ length: 26 }, () => ({ x: -900 + fr() * 1800, y: -500 + fr() * 1000, len: 220 + fr() * 300, t0: fr() * 0.55, w: 2 + fr() * 2.5 }));
    const fieldDone = over(L, 1.18, (t) => {
      fieldC.g.clear();
      for (const q of field) {
        const u = clamp((t - q.t0) / 0.45, 0, 1);
        if (u <= 0) continue;
        const head = polar({ x: q.x, y: q.y }, fallDir, u * 260);
        const tail = polar(head, fallDir + Math.PI, q.len);
        const al = Math.sin(u * Math.PI) * 0.65;
        taper(fieldC.g, [tail, head], 0, q.w * 2.2, col(p.accent, al * 0.5));
        taper(fieldC.g, [tail, head], 0, q.w, col(p.core, al));
      }
    }).then(() => fieldC.done());
    // the caster's glyph: two turning rings, ticks, power drawn in
    const glyph = canvas(L);
    void converge(L, hand, p, 190, 0.7, 24, 99);
    const glyphDone = over(L, 1.15, (t) => {
      glyph.g.clear();
      const grow = ease.out(Math.min(1, t * 2));
      const fade = t > 0.85 ? 1 - (t - 0.85) / 0.15 : 1;
      for (const [r, w, dirn] of [
        [74, 3, 1],
        [104, 2.2, -1],
      ] as const) {
        for (let q = 0; q < 6; q++) {
          const a0 = t * 4 * dirn + (q * TAU) / 6;
          const pts: Pt[] = [];
          for (let j = 0; j <= 8; j++) pts.push(polar(shift(ctx.from, 0, -48), a0 + j * 0.11, r * grow, 0.34));
          for (let j = 1; j < pts.length; j++) strokeLine(glyph.g, pts[j - 1], pts[j], w, j % 3 ? p.accent : p.core, fade * 0.95);
        }
      }
      orb(glyph.g, hand, p, 70 * grow, 0.35 * fade);
    }).then(() => glyph.done());
    // target locks: a cel reticle shrinks onto every enemy and holds there until its shard lands
    const ret = canvas(L, false);
    const live = hops.map(() => true);
    let lockT = 0;
    const drawRet = (): void => {
      ret.g.clear();
      hops.forEach((h, i) => {
        if (!live[i]) return;
        const r = 92 - 46 * ease.out(lockT);
        const al = Math.min(1, lockT * 4);
        for (const [w, color] of [
          [8, p.deep],
          [3, p.accent],
          [1.4, 0xffffff],
        ] as const) {
          ret.g.lineWidth = w;
          ret.g.strokeColor = col(color, al * (color === p.deep ? 0.6 : 1));
          ret.g.ellipse(h.to.x, h.to.y, r, r);
          ret.g.stroke();
          for (let q = 0; q < 4; q++) {
            const a = (q * TAU) / 4 + Math.PI / 4;
            ret.g.moveTo(h.to.x + Math.cos(a) * (r - 10), h.to.y + Math.sin(a) * (r - 10));
            ret.g.lineTo(h.to.x + Math.cos(a) * (r + 12), h.to.y + Math.sin(a) * (r + 12));
          }
          ret.g.stroke();
        }
      });
    };
    // build: shards rise out of her hand with silk trails and hang in the sky pointing down the slant (0.95 s)
    const rise = (t: number): void => {
      hops.forEach((_, i) => {
        const u = clamp((t * 0.95 - 0.1 - i * 0.07) / 0.4, 0, 1);
        const e = ease.out(u);
        const q = mix(hand, tops[i], e);
        const arc = { x: q.x - Math.sin(u * Math.PI) * 60 * (i % 2 ? 1 : -1), y: q.y };
        const dir = u < 1 ? angleOf(hand, tops[i]) * (1 - e) + aims[i] * e : aims[i];
        actors[i].put(arc, dir, 0.25 + 0.75 * e, u > 0 ? 1 : 0, { trail: u > 0 && u < 1 });
      });
      dim = 0.26 * Math.min(1, t * 1.6);
      drawPlate();
      lockT = clamp((t * 0.95 - 0.3) / 0.55, 0, 1);
      drawRet();
    };
    await over(L, 0.95, rise);
    for (let i = 0; i < n; i++) glintStar(L, tops[i], p, 60, 0.22);
    // hold: a beat of stillness, shards tremble, the glint slides, then the cut
    await over(L, 0.26, (t) => {
      hops.forEach((_, i) => {
        const q = shift(tops[i], Math.sin(t * 55 + i) * 2, Math.cos(t * 49 + i) * 2);
        actors[i].put(q, aims[i], 1, 1, { gl: -0.4 + 0.8 * clamp(t * 1.4 - i * 0.06, 0, 1) });
      });
    });
    // volley: each shard pulls back, snaps down the slant, lands with the big impact frame; engine order, staggered
    const gap = n > 1 ? Math.min(0.32, 1.3 / (n - 1)) : 0;
    await Promise.all(
      hops.map(async (h, i) => {
        await wait(L, i * gap);
        const a = actors[i];
        const d = aims[i];
        const pull = polar(tops[i], d + Math.PI, 40);
        await over(L, 0.08, (t) => a.put(mix(tops[i], pull, ease.out(t)), d, 1, 1));
        const tip = polar(h.to, d + Math.PI, 12);
        streaks(L, pull, tip, p, 0.34, 10, 130 + i);
        await over(L, 0.12, (t) => a.put(mix(pull, tip, t), d, 1, 1, { trail: true, ghost: true }));
        a.hide();
        live[i] = false;
        drawRet();
        const cut = hitCut(L, h.to, p, k * 0.9, tops[i]);
        ctx.onBeat?.(i);
        groundWave(L, shift(h.to, 0, -50), p, 170, 0.5);
        // ground cracks: white lines racing out along the floor, then thinning
        const cr = canvas(L, false);
        const rnd = seeded(h.to.x + h.to.y + 3);
        const cracks = Array.from({ length: 9 }, (_, q) => ({ a: (q / 9) * TAU + rnd() * 0.4, len: 70 + rnd() * 70 }));
        const floor = shift(h.to, 0, -50);
        void over(L, 0.5, (t) => {
          cr.g.clear();
          const u = 1 - (1 - Math.min(1, t * 2.5)) ** 3;
          const al = 1 - Math.max(0, (t - 0.45) / 0.55);
          for (const q of cracks) {
            const b = polar(floor, q.a, q.len * u, 0.4);
            strokeLine(cr.g, floor, b, 5, p.deep, 0.7 * al);
            strokeLine(cr.g, floor, b, 2, 0xffffff, al);
          }
        }).then(() => cr.done());
        void a.linger(0.45);
        await cut;
      }),
    );
    // aftermath: the board brightens back, the glyphs end; a short tail only
    void over(L, 0.35, (t) => {
      dim = 0.26 * (1 - t);
      drawPlate();
    }).then(() => {
      plate.done();
      ret.done();
    });
    await Promise.all([fieldDone, glyphDone]);
    await wait(L, 0.2);
  });
};

// ------------------------------------------------------------------------------------------------------------------ install

defineVariant("lirien-anime", "lirien", "Anime action: khung trắng lúc chạm, tia tốc độ, vệt kéo, nhịp giữ rồi bật", () => {
  installBasic();
  installP();
  installQ();
  installE();
  installReflect();
  installR();
});
