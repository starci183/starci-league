// Variant "cinderclaw-vc" v2 (lead E optimize round, 2026-12-05): every image is a FRESH Codex imagegen kit painting
// (art/cinderclaw/vfx/kit/, split only through empty space into art/cinderclaw/vfx/pieces/, packed per skill into
// resources/vfx/cinderclaw/<skill>-<n>-spritesheet). Nothing is cut or layer-separated from a mockup; code only moves, scales,
// rotates and fades the painted pieces. Fire pieces are painted on black and drawn NORMAL with their hue kept (pack blend "glow"):
// brighter never means whiter, no additive hot copies.
// Kit text (docs/heroes/cinderclaw.md, 2026-12-05): Q, E and R first CREATE skill cards straight into his graveyard, then act; the passive
// takes a graveyard Q/E as a Shell in his Draw Phase. Slot spec: art/cinderclaw/vfx/spec.tsv.
//   basic  ranged mage: a flare on his card centre, the magma fireball flies to the target, LIGHT hit (0.9 W burst, 3-frame stop).
//   P      card zone: a card rises from his grave pile, basalt plates close round it (the Shell), it arcs down into his hand.
//   Q      no travel: a muzzle flare on his card, one card forged into his grave, then a flame jet ERUPTS on each target (MEDIUM).
//   E      one card forged into his grave, the basalt shell closes round his card once and is gone (shield = hp bar UI, status = icon).
//          Break (`cinderclaw_shield_break`, the shield emptied by an enemy hit): the shell cracks and its plates fly apart.
//          Burn (`cinderclaw.burn`): a magma burst on the breaker's own card, only right after a break (a dent plays nothing).
//   R      whole board: three cards forged into his grave, a volcano rises in the river centre, the column erupts, lava arcs land on
//          every enemy card with a splash crown (HEAVY).
import { defineReactions } from "../reactions";
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import type { Pt, VfxCtx } from "../types";
import { preload } from "./malus-common";
import { defineVariant } from "./index";
import { angleOf, clamp, dist, drop, ease, hash, lerp, makeKit, mix, over, polar, pose, shift, smooth, TAU, UP, wait, type Layer } from "./sheetkit";
import "../scenarios/cinderclaw";

const SKILLS = ["basic", "p", "q", "e", "r"];
const KIT = makeKit("vfx/cinderclaw", SKILLS);
const { W, spr, framesOf, centreOf, jolt, hopsOf, ITEMS } = KIT;

/** Painted size (layer units at scale 1) of frame `i` of `skill/name`. */
const sizeOf = (skill: string, name: string, i = 0): { w: number; h: number } => {
  const f = ITEMS.get(`${skill}/${name}`)?.[i];
  return f ? { w: f.w * (W / 256) * f.k, h: f.h * (W / 256) * f.k } : { w: W, h: W };
};

/** The board's portrait is 118 units: its bottom edge sits this far under the card centre. */
const FOOT = 59;
/** Hit-stop per force tier (60 fps frames): LIGHT 3, MEDIUM 4, HEAVY 6. */
const STOP = { light: 3 / 60, medium: 4 / 60, heavy: 6 / 60 };

// ---- small kit: stages, a flier without hot copies, particles ----

interface StageOpts {
  scale?: number;
  secs?: number;
  rot?: number;
  /** Anchor the stages by their bottom centre at `at` (a jet rising from the card foot) instead of their centre. */
  bottom?: boolean;
  /** Freeze the stages for this long when they reach `peakAt` (0..1 of the run): the hit-stop. */
  stop?: number;
  peakAt?: number;
  onPeak?: () => void;
  /** Fraction of the run the last stage takes to fade (default 0.3). */
  fade?: number;
  /** A second normal copy under each stage at this alpha: denser, more saturated paint (never additive). */
  dense?: number;
}

/** A strip: its painted stages crossfade one into the next while it grows a little, then the last one fades. No additive copy. */
const stages = (layer: Layer, skill: string, name: string, at: Pt, o: StageOpts = {}): Promise<void> => {
  const n = framesOf(skill, name);
  const secs = o.secs ?? 0.45;
  const under = o.dense ? Array.from({ length: n }, (_, i) => spr(layer, skill, name, i)) : [];
  const ps = Array.from({ length: n }, (_, i) => spr(layer, skill, name, i));
  const peakAt = o.peakAt ?? 0.4;
  let fired = false;
  let held = 0;
  const hold = o.stop ?? 0;
  const run = secs + hold;
  return over(layer, run, (t) => {
    const s = t * run;
    // the hit-stop: real time passes, the stages stand still at the peak
    let u = s / secs;
    if (hold > 0 && u >= peakAt) {
      if (!fired) {
        fired = true;
        o.onPeak?.();
      }
      held = Math.min(hold, s - peakAt * secs);
      u = (s - held) / secs;
    } else if (!fired && u >= peakAt) {
      fired = true;
      o.onPeak?.();
    }
    const pos = Math.min(1, u / 0.75) * (n - 1);
    const sc = (o.scale ?? 1) * (0.82 + 0.22 * ease.out(Math.min(1, u * 2.4)));
    const fade = 1 - smooth(u, 1 - (o.fade ?? 0.3), 1);
    ps.forEach((p, i) => {
      let a = clamp(1 - Math.abs(pos - i), 0, 1);
      if (i === n - 1) a = Math.max(a, clamp(pos - (n - 2), 0, 1));
      a *= fade * Math.min(1, u * 12);
      const h = sizeOf(skill, name, i).h * sc;
      const q = o.bottom ? shift(at, 0, h / 2) : at;
      pose(p, q, o.rot ?? 0, sc, a);
      if (under[i]) pose(under[i], q, o.rot ?? 0, sc * 0.97, a * (o.dense ?? 0));
    });
  }).then(() => {
    if (!fired) o.onPeak?.();
    drop(...ps, ...under);
  });
};

/** A painted piece flying along `path` with fading afterimages behind it (wider apart as it speeds up); normal blend only. */
const flier = (layer: Layer, skill: string, name: string, path: (u: number) => { p: Pt; rot: number }, ghosts = 2) => {
  const gs = Array.from({ length: ghosts }, () => spr(layer, skill, name));
  const main = spr(layer, skill, name);
  return {
    set: (u: number, a: number, speed: number, scale = 1): void => {
      const gap = 0.015 + 0.09 * speed;
      gs.forEach((g, i) => {
        const uu = u - gap * (i + 1);
        const q = path(Math.max(0, uu));
        pose(g, q.p, q.rot, scale * (1 - 0.06 * (i + 1)), a * (0.15 + 0.3 * speed) * 0.6 ** i * (uu > 0 ? 1 : 0));
      });
      const q = path(u);
      pose(main, q.p, q.rot, scale, a);
    },
    done: (): void => drop(...gs, main),
  };
};

/** `n` copies of the painted particle `item` sprayed from `at` (random speed, spin, size, life, fade), normal blend. */
const sparks = (layer: Layer, skill: string, item: string, at: Pt, n: number, o: { dir?: number; cone?: number; speed?: number; life?: number; gravity?: number; radius?: number; size?: number; delay?: number; alpha?: number } = {}): Promise<void> => {
  const seed = Math.random() * 100;
  const nf = Math.max(1, framesOf(skill, item));
  const ps = Array.from({ length: n }, (_, i) => ({
    p: spr(layer, skill, item, Math.floor(hash(seed, i, 8) * nf) % nf),
    a: (o.dir ?? UP) + (hash(seed, i, 1) - 0.5) * (o.cone ?? TAU),
    v: (o.speed ?? 140) * (0.5 + 0.7 * hash(seed, i, 2)),
    life: (o.life ?? 0.5) * (0.7 + 0.6 * hash(seed, i, 3)),
    d: (o.delay ?? 0.06) * hash(seed, i, 4),
    spin: (hash(seed, i, 5) - 0.5) * 8,
    size: (o.size ?? 1) * (0.7 + 0.6 * hash(seed, i, 6)),
    r0: (o.radius ?? 8) * hash(seed, i, 7),
  }));
  const total = Math.max(...ps.map((q) => q.life + q.d)) + 0.02;
  return over(layer, total, (t) => {
    const s = t * total;
    ps.forEach((q, i) => {
      const k = clamp((s - q.d) / q.life, 0, 1);
      if (s < q.d) return pose(q.p, { x: 0, y: -4000 }, 0, 1, 0);
      const e = ease.out(k);
      const at2 = shift(polar(at, q.a, q.r0 + q.v * q.life * e), 0, -(o.gravity ?? 120) * 0.5 * (k * q.life) ** 2);
      pose(q.p, at2, q.spin * k + hash(i, 9) * TAU, q.size * (1 - 0.35 * k), (1 - smooth(k, 0.45, 1)) * Math.min(1, k * 10) * (o.alpha ?? 1));
    });
  }).then(() => drop(...ps.map((q) => q.p)));
};

/** A single painted piece that swells in and fades (a flare, a glint, a glow). */
const puff = (layer: Layer, skill: string, name: string, at: Pt, secs: number, s0: number, s1: number, peak = 1, rot = 0): Promise<void> => {
  const p = spr(layer, skill, name);
  return over(layer, secs, (t) => pose(p, at, rot, lerp(s0, s1, ease.out(t)), peak * Math.min(1, t * 7) * (1 - smooth(t, 0.35, 1)))).then(() => drop(p));
};

// ---- card zone: a skill card forged out of fire straight into his graveyard (Q 1, E 1, R 3) ----

/**
 * `n` new skill cards appear in his grave pile (owner 2026-12-05: Q/E/R create cards "thẳng vào mộ"): over the pile a ring of fire
 * forms each card, the card shows, then settles into the pile and fades (the pile's count changes after the VFX).
 */
const forgeCards = async (ctx: VfxCtx, n: number): Promise<void> => {
  const { layer } = ctx;
  const grave = ctx.anchors.graveAlly;
  const one = async (i: number): Promise<void> => {
    await wait(layer, 0.14 * i);
    const at = shift(grave, (i - (n - 1) / 2) * 16, 30);
    const card = spr(layer, "p", "card");
    void stages(layer, "p", "forge", shift(at, 0, -6), { secs: 0.55, scale: 1.05, fade: 0.45 });
    void sparks(layer, "p", "pember", at, 5, { dir: UP, cone: 1.8, speed: 70, life: 0.6, gravity: -40, radius: 26, size: 0.9, delay: 0.2 });
    await over(layer, 0.75, (t) => {
      const show = smooth(t, 0.22, 0.45);
      const sink = ease.inOut(smooth(t, 0.55, 1));
      pose(card, shift(at, 0, -30 * sink), (i - (n - 1) / 2) * 0.06, lerp(1.12, 0.96, show) * (1 - 0.08 * sink), show * (1 - smooth(t, 0.8, 1)));
    });
    drop(card);
  };
  await Promise.all(Array.from({ length: n }, (_, i) => one(i)));
};

// ---- basic: a ranged mage's fireball (the kit says nothing else): flare on his centre, flight, LIGHT hit ----

const basic = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  for (const [i, h] of hopsOf(ctx).entries()) {
    const c = centreOf(ctx, h.to);
    const me = centreOf(ctx, h.from);
    const dir = dist(me, c) > 1 ? angleOf(me, c) : UP;
    if (h.kind === "damage") {
      void puff(layer, "basic", "flare", me, 0.32, 0.9, 1.6, 1);
      // the painted ball sits at 0.74 of the piece (tail to its left): keep the BALL on the path
      const fw = sizeOf("basic", "fireball").w;
      const bow = 22 * (i % 2 ? -1 : 1);
      const f = flier(layer, "basic", "fireball", (u) => {
        const q = shift(mix(me, c, u), -Math.sin(dir) * bow * Math.sin(Math.PI * u), Math.cos(dir) * bow * Math.sin(Math.PI * u));
        return { p: polar(q, dir + Math.PI, 0.24 * fw * 1.4), rot: dir };
      }, 2);
      const streak = spr(layer, "basic", "streak");
      await over(layer, 0.3, (t) => {
        const u = ease.in(t);
        f.set(u, Math.min(1, t * 6), t, 1.4);
        pose(streak, mix(me, c, Math.max(0, u - 0.12)), dir, 0.5 + 0.5 * t, 0.7 * smooth(t, 0.2, 0.5));
      });
      f.set(1, 1, 1, 1.4);
      drop(streak);
      await wait(layer, STOP.light);
      f.done();
    }
    jolt(layer, h.to, 2, dir, 0.18);
    void sparks(layer, "basic", "ember", c, 5, { cone: TAU, speed: 140, life: 0.4, gravity: 100, radius: 10, size: 1.3 });
    // LIGHT: about a 0.9 W bloom on the card centre, 0.35 s; the number shows at its peak
    await stages(layer, "basic", "hitburst", shift(c, 0, 6), { scale: 1.6, dense: 0.5, secs: 0.38, peakAt: 0.3, onPeak: () => ctx.onBeat?.(i) });
  }
  await wait(layer, 0.1);
};

// ---- P Scrap Shell: in his Draw Phase a graveyard Q/E card rises from the grave pile, the basalt shell closes round it, it drops into his hand ----

const scrapShell = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const grave = ctx.anchors.graveAlly;
  const hand = ctx.anchors.handAlly;
  const me = centreOf(ctx, ctx.from);
  const n = framesOf("p", "shell");
  const trail = spr(layer, "p", "trail"); // created first: it streams BEHIND the card
  const ghosts = [spr(layer, "p", "shell", n - 1), spr(layer, "p", "shell", n - 1)]; // afterimages under the card
  const shells = Array.from({ length: n }, (_, i) => spr(layer, "p", "shell", i));
  // where the card is at time s: rises over the pile (0.1-0.45), hovers while the plates close (0.45-0.95), arcs down to the hand (0.95-1.45)
  const lift = shift(mix(grave, me, 0.3), 0, 150);
  const posAt = (s: number): { q: Pt; rot: number; sc: number } => {
    if (s < 0.45) {
      const k = ease.out(clamp((s - 0.1) / 0.35, 0, 1));
      return { q: mix(shift(grave, 0, 10), lift, k), rot: -0.1 * k, sc: lerp(0.8, 1.4, k) };
    }
    if (s < 0.95) {
      const k = (s - 0.45) / 0.5;
      return { q: shift(lift, 0, 8 * Math.sin(Math.PI * k)), rot: -0.1 + 0.04 * Math.sin(Math.PI * k), sc: 1.4 + 0.06 * Math.sin(Math.PI * k) };
    }
    const k = ease.inOut(clamp((s - 0.95) / 0.5, 0, 1));
    const q = mix(lift, hand, k);
    return { q: shift(q, 0, 90 * Math.sin(Math.PI * k)), rot: lerp(-0.1, 0.12, k), sc: lerp(1.4, 1.0, k) };
  };
  const END = 1.6;
  void puff(layer, "p", "glint", shift(grave, 0, 10), 0.45, 0.6, 1.4, 1);
  void puff(layer, "p", "glint", me, 0.5, 0.5, 1.1, 0.55);
  void sparks(layer, "p", "pember", shift(grave, 0, 20), 6, { dir: UP, cone: 1.6, speed: 90, life: 0.6, gravity: -30, radius: 20, size: 0.9 });
  // the plates close: embers burst off the card as the last stage locks
  void wait(layer, 0.85).then(() => sparks(layer, "p", "chip", lift, 6, { cone: TAU, speed: 110, life: 0.5, gravity: 160, radius: 30, size: 0.8 }));
  void wait(layer, 1.42).then(() => puff(layer, "p", "glint", shift(hand, 0, 10), 0.35, 0.6, 1.2, 0.9));
  await over(layer, END, (t) => {
    const s = t * END;
    const { q, rot, sc } = posAt(s);
    // stages: 0 plain glowing card -> 1 plates half wrapped -> 2 the Shell card
    const pos = clamp((s - 0.45) / 0.45, 0, 1) * (n - 1);
    const a = Math.min(1, (s - 0.1) * 8) * (1 - smooth(s, 1.42, 1.58));
    shells.forEach((p, i) => {
      let k = clamp(1 - Math.abs(pos - i), 0, 1);
      if (i === n - 1) k = Math.max(k, clamp(pos - (n - 2), 0, 1));
      pose(p, q, rot, sc, a * k);
    });
    const moving = s > 0.95 ? Math.sin(Math.PI * clamp((s - 0.95) / 0.5, 0, 1)) : 0;
    // the ember trail streams behind the flying card, along its heading
    const back = posAt(Math.max(0.95, s - 0.12));
    pose(trail, mix(back.q, q, 0.4), angleOf(back.q, q), 1.2, a * 0.9 * moving);
    ghosts.forEach((g, i) => {
      const o = posAt(Math.max(0.95, s - 0.05 * (i + 1)));
      pose(g, o.q, o.rot, o.sc * (1 - 0.05 * (i + 1)), a * 0.22 * moving * 0.6 ** i);
    });
  });
  drop(...shells, ...ghosts, trail);
  ctx.onBeat?.(0);
};

// ---- Q Flame Pipe: no travel. Muzzle flare on his card, one card forged into his grave, a flame jet erupts ON each target ----

const flamePipe = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const me = centreOf(ctx, ctx.from);
  void puff(layer, "q", "muzzle", me, 0.42, 0.7, 1.3, 1);
  void sparks(layer, "q", "qember", me, 5, { dir: UP, cone: 1.6, speed: 110, life: 0.45, gravity: 60, radius: 10, size: 0.8 });
  const forged = forgeCards(ctx, 1);
  await wait(layer, 0.55);
  // the real targets (distinct cards), left to right
  const seen: Pt[] = [];
  const slots = hopsOf(ctx)
    .map((h, i) => ({ h, i, c: centreOf(ctx, h.to) }))
    .filter(({ h, c }) => h.kind === "damage" && !seen.some((q) => dist(q, c) < 4) && !!seen.push(c))
    .sort((a, b) => a.c.x - b.c.x);
  const jets = slots.map(async ({ h, i, c }, k) => {
    await wait(layer, 0.07 * k);
    // the heat swells on the card foot first, then the jet erupts from the foot up over the face; MEDIUM: 4-frame stop at its peak
    void puff(layer, "q", "bloom", shift(c, 0, -FOOT + 20), 0.3, 0.6, 1.1, 0.9);
    await stages(layer, "q", "jet", shift(c, 0, -FOOT - 6), {
      bottom: true, scale: 1.15, dense: 0.55, secs: 0.62, peakAt: 0.42, stop: STOP.medium, fade: 0.35,
      onPeak: () => {
        ctx.onBeat?.(i);
        jolt(layer, h.to, 4, -UP, 0.24);
        void sparks(layer, "q", "qember", shift(c, 0, 10), 8, { dir: UP, cone: 2.2, speed: 150, life: 0.55, gravity: 90, radius: 26, size: 1 });
      },
    });
  });
  await Promise.all([forged, ...jets]);
  await wait(layer, 0.08);
};

// ---- E Magma Shell (cast): one card forged into his grave, then the basalt shell closes round his card once and is gone ----

/** The shell's middle on his card: a little under the centre, so the plates hug the portrait. */
const shellAt = (me: Pt): Pt => shift(me, 0, -4);

const magmaShell = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const me = centreOf(ctx, ctx.from);
  const at = shellAt(me);
  const forged = forgeCards(ctx, 1);
  await wait(layer, 0.4);
  const half = spr(layer, "e", "half");
  const shell = spr(layer, "e", "shell");
  const ring = spr(layer, "e", "ring");
  const total = 1.05;
  let beat = false;
  await over(layer, total, (t) => {
    const s = t * total;
    // the half shell spirals in (0-0.3), the closed shell takes over (0.22-0.36), holds, then fades (0.7-1.05)
    const c = ease.out(clamp(s / 0.32, 0, 1));
    const out = 1 - smooth(s, 0.7, 1.05);
    pose(half, at, -1.1 * (1 - c), lerp(1.3, 1.0, c) * 1.15, Math.min(1, s * 6) * (1 - smooth(s, 0.22, 0.36)));
    pose(shell, at, -0.35 * (1 - c), lerp(1.25, 1.0, c) * 1.15, smooth(s, 0.22, 0.36) * out);
    // the shell locks: one molten ring flash (painted light, drawn normal)
    const r = clamp((s - 0.3) / 0.35, 0, 1);
    pose(ring, at, 0, (0.85 + 0.3 * ease.out(r)) * 1.15, Math.sin(Math.PI * r) * 0.5);
    if (!beat && s >= 0.36) {
      beat = true;
      ctx.onBeat?.(0);
    }
  });
  if (!beat) ctx.onBeat?.(0);
  drop(half, shell, ring);
  await forged;
  await wait(layer, 0.05);
};

// ---- E Magma Shell BREAK (match hook `cinderclaw_shield_break`, once when an enemy hit EMPTIES his shield): the shell shows, cracks, its plates fly apart ----

/** Real time (ms) the last break ended: the burn of that same hit plays only right after a break. */
let breakEnded = -1e9;
let breakBusy = false;

const magmaBreak = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  breakBusy = true;
  const me = centreOf(ctx, ctx.to[0] ?? ctx.from);
  const at = shellAt(me);
  const shell = spr(layer, "e", "shell");
  const nf = framesOf("e", "plate");
  const R0 = sizeOf("e", "shell").w * 0.37;
  const plates = Array.from({ length: 6 }, (_, i) => {
    const th = (i / 6) * TAU + 0.4 + (hash(i, 3, 9) - 0.5) * 0.4;
    return { p: spr(layer, "e", "plate", i % nf), th, v: 170 + 80 * hash(i, 7), w: (hash(i, 5) < 0.5 ? -1 : 1) * (4 + 4 * hash(i, 6)), r0: th - Math.PI / 2, size: 0.9 + 0.2 * hash(i, 8) };
  });
  const crack = spr(layer, "e", "crack");
  const CRACK = 0.2;
  const G = 300;
  let beat = false;
  void wait(layer, CRACK).then(() => sparks(layer, "e", "chip", at, 8, { cone: TAU, speed: 200, life: 0.6, gravity: 220, radius: 20, size: 0.9 }));
  void wait(layer, CRACK).then(() => sparks(layer, "e", "eember", at, 6, { cone: TAU, speed: 160, life: 0.5, gravity: 60, radius: 24, size: 0.9 }));
  await over(layer, 1.0, (t) => {
    const s = t * 1.0;
    const shake = s < CRACK ? Math.sin(s * 130) * 0.04 * (s / CRACK) : 0;
    pose(shell, at, shake, 1.15 * (1 + 0.05 * smooth(s, 0, CRACK)), Math.min(1, s * 14) * (1 - smooth(s, CRACK - 0.04, CRACK + 0.04)));
    const k = clamp((s - CRACK + 0.08) / 0.3, 0, 1);
    pose(crack, at, 0.3, 0.7 + 0.4 * ease.out(k), Math.sin(Math.PI * k) * 0.95);
    const u = Math.max(0, s - CRACK);
    plates.forEach((f) => {
      const a = smooth(s, CRACK - 0.05, CRACK) * (1 - smooth(u, 0.45, 0.8));
      const q = { x: at.x + Math.cos(f.th) * (R0 + f.v * u), y: at.y + Math.sin(f.th) * (R0 + f.v * u) - 0.5 * G * u * u };
      pose(f.p, q, f.r0 + f.w * u, f.size, a);
    });
    // the state changes only once the shell has split (VFX first, state after)
    if (!beat && s >= CRACK + 0.05) {
      beat = true;
      ctx.onBeat?.(0);
    }
  });
  if (!beat) ctx.onBeat?.(0);
  drop(shell, crack, ...plates.map((f) => f.p));
  breakBusy = false;
  breakEnded = Date.now();
};

// ---- E burn-back (reaction "cinderclaw.burn"): only when the hit BROKE the shell (state rules: a dent plays nothing).
// The break and its action are one effect: right after the plates fly, a magma burst blooms on the breaker's own card (no travel). ----

const magmaBurn = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  if (!breakBusy && Date.now() - breakEnded > 2500) {
    hopsOf(ctx).forEach((_, i) => ctx.onBeat?.(i));
    return;
  }
  for (const [i, h] of hopsOf(ctx).entries()) {
    const c = centreOf(ctx, h.to);
    void sparks(layer, "e", "eember", shift(c, 0, -10), 8, { dir: UP, cone: 2.4, speed: 150, life: 0.55, gravity: 120, radius: 24, size: 1 });
    await stages(layer, "e", "burst", shift(c, 0, -FOOT + 4), {
      bottom: true, scale: 0.85, secs: 0.5, peakAt: 0.4, stop: STOP.medium,
      onPeak: () => {
        ctx.onBeat?.(i);
        jolt(layer, h.to, 4, -UP, 0.22);
      },
    });
  }
  await wait(layer, 0.05);
};

// ---- R Eruption: whole board, centred on the river midpoint. Three cards forged into his grave, the volcano rises, the column erupts,
// lava arcs land on every enemy card with a splash crown (HEAVY: 6-frame stop, 8 px shake, ~14 bits) ----

/** Painted arc per column distance (root left-bottom, tip right-bottom), flipped on X for targets left of the crater. */
const ARC: Record<number, string> = { 1: "arc1", 2: "arc2", 3: "arc2" };

const eruption = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const me = centreOf(ctx, ctx.from);
  const foeRow = ctx.rows.foe.length ? ctx.rows.foe : hopsOf(ctx).map((h) => h.to);
  const allyRow = ctx.rows.ally.length ? ctx.rows.ally : [me];
  const cx = foeRow.reduce((m, p) => m + p.x, 0) / foeRow.length;
  const fy = foeRow[0].y;
  const ay = allyRow[0].y;
  // the river midpoint (board centre); the mound stands on the river, a little toward the foe row
  const river = { x: cx, y: (fy + ay) / 2 };
  const base = shift(river, 0, -36);
  void puff(layer, "q", "muzzle", me, 0.4, 0.7, 1.2, 0.9);
  const forged = forgeCards(ctx, 3);
  await wait(layer, 0.3);
  // depth, back to front: veins, crater glow, column, arcs (their roots hide behind the rim), mound, splashes, rocks
  const veins = spr(layer, "r", "veins");
  const glow = spr(layer, "r", "glow");
  const nCol = framesOf("r", "column");
  const cols = Array.from({ length: nCol }, (_, i) => spr(layer, "r", "column", i));
  const mound = spr(layer, "r", "mound");
  const MG = 1.25; // one factor on the mound (its crater and rim move with it)
  const moundH = sizeOf("r", "mound").h * MG;
  const rim = shift(base, 0, moundH * 0.78); // the crater lip, painted at ~22 % from the mound's top
  // the column rises from the crater past the foe row; the lava arcs leave its TOP (like the mockup's fountain) and fall onto the cards
  const COLY = 1.35; // column height factor at full eruption (one factor on all three stages)
  const colTop = shift(rim, 0, sizeOf("r", "column", 1).h * COLY - 40);
  // one arc per foe (not the one straight above the crater: the column itself lands on it)
  const seen: Pt[] = [];
  const slots = hopsOf(ctx)
    .map((h, i) => ({ h, i, c: centreOf(ctx, h.to) }))
    .filter(({ h, c }) => h.kind === "damage" && !seen.some((q) => dist(q, c) < 4) && !!seen.push(c))
    .sort((a, b) => a.c.x - b.c.x);
  const arcs = slots.map(({ c }) => {
    const dcol = Math.round(Math.abs(c.x - rim.x) / 210);
    if (dcol === 0) return null;
    const name = ARC[Math.min(3, dcol)];
    const sz = sizeOf("r", name);
    const sgn = c.x < rim.x ? -1 : 1;
    // painted: root at 8 % of the width, tip at 96 %, both ~10 % above the bottom; real: from just under the column top to the card centre
    const root = shift(colTop, sgn * 18, -40);
    const tip = shift(c, 0, 6);
    const dx = Math.abs(tip.x - root.x);
    const dy = tip.y - root.y;
    const chord = Math.hypot(dx, dy);
    const k = clamp(chord / (sz.w * 0.88), 0.75, 1.35);
    const phi = Math.atan2(dy, dx); // chord angle on the right side (negative: falling)
    return { p: spr(layer, "r", name), sz, sgn, root, k, phi };
  });
  const HIT = 0.95;
  const total = 2.45;
  const hold = STOP.heavy;
  const main = over(layer, total + hold, (t) => {
    let s = t * (total + hold);
    s = s < HIT ? s : s < HIT + hold ? HIT : s - hold;
    const out = (k: number): number => 1 - smooth(s, 1.55 + 0.05 * k, 1.95 + 0.05 * k);
    // 1 anticipation: veins crack open along the river, the mound rises with a rumble
    const a1 = ease.out(clamp(s / 0.45, 0, 1));
    pose(veins, river, 0, 0.7 + 0.3 * a1, Math.min(1, s * 4) * out(0) * 0.95);
    const rise = ease.out(clamp((s - 0.05) / 0.4, 0, 1));
    const shake = s > 0.05 && s < 0.55 ? Math.sin(s * 85) * 1.8 : 0;
    pose(mound, shift(base, shake, moundH / 2 - 26 * (1 - rise) - 30 * smooth(s, 1.95, 2.35)), 0, MG * (0.92 + 0.08 * rise), Math.min(1, rise * 2) * (1 - smooth(s, 1.95, 2.35)));
    pose(glow, shift(rim, 0, 6), 0, 0.9 + 0.4 * smooth(s, 0.3, 0.6), smooth(s, 0.25, 0.45) * out(1) * 0.9);
    // 2 climax: the column erupts out of the crater (bottom hidden behind the rim), its stages crossfade
    const e = clamp((s - 0.4) / 0.5, 0, 1);
    const cpos = e * (nCol - 1);
    cols.forEach((p, i) => {
      let k = clamp(1 - Math.abs(cpos - i), 0, 1);
      if (i === nCol - 1) k = Math.max(k, clamp(cpos - (nCol - 2), 0, 1));
      const h = sizeOf("r", "column", i).h;
      const ky = (e <= 0 ? 0.3 : 0.6 + 0.4 * ease.out(e)) * COLY;
      pose(p, shift(rim, 0, (h * ky) / 2 - 30), 0, 1.0, k * Math.min(1, e * 6) * out(2), ky);
    });
    // the arcs grow out of the column top toward each card (scale about the root, no fill mask), landing at HIT
    arcs.forEach((a, j) => {
      if (!a) return;
      const g = ease.out(clamp((s - 0.6 - 0.03 * j) / 0.35, 0, 1));
      const sx = a.k * (0.3 + 0.7 * g);
      const sy = a.k * (0.55 + 0.45 * g);
      // the painted root (8 % in, 10 % up) sits on `root`; the chord turns by phi (mirrored for the left side)
      const lx = (0.5 - 0.08) * a.sz.w * sx; // root -> piece centre, along the chord
      const ly = (0.5 - 0.1) * a.sz.h * sy; // and up, across it
      const cs = Math.cos(a.phi);
      const sn = Math.sin(a.phi);
      const q = { x: a.root.x + a.sgn * (lx * cs - ly * sn), y: a.root.y + lx * sn + ly * cs };
      pose(a.p, q, a.sgn * a.phi, a.sgn * sx, Math.min(1, g * 5) * out(3 + j), sy);
    });
  }).then(() => drop(veins, glow, mound, ...cols, ...arcs.flatMap((a) => (a ? [a.p] : []))));
  // 3 impact: a splash crown on every enemy card, the cards jolt, rocks and drops fly
  const hits = slots.map(async ({ h, i, c }, n) => {
    await wait(layer, HIT - 0.05 + 0.03 * n);
    void sparks(layer, "r", "drop", shift(c, 0, 0), 6, { dir: UP, cone: 2.6, speed: 170, life: 0.6, gravity: 260, radius: 26, size: 0.8 });
    await stages(layer, "r", "splash", shift(c, 0, -FOOT + 8), {
      bottom: true, scale: 1.2, dense: 0.5, secs: 0.7, peakAt: 0.3, stop: STOP.heavy,
      onPeak: () => {
        ctx.onBeat?.(i);
        jolt(layer, h.to, 8, -UP, 0.3);
      },
    });
  });
  // a spray of drops from the column top as it breaks
  void wait(layer, 0.3 + 0.75).then(() => sparks(layer, "r", "drop", colTop, 12, { dir: UP, cone: 2.4, speed: 210, life: 0.8, gravity: 300, radius: 30, size: 1 }));
  const rocks = Array.from({ length: 10 }, async (_, j) => {
    const slot = slots[j % Math.max(1, slots.length)];
    if (!slot) return;
    await wait(layer, 0.6 + 0.045 * j);
    const start = shift(colTop, (hash(j, 13) - 0.5) * 50, -30);
    const end = shift(slot.c, (hash(j, 14) - 0.5) * 50, (hash(j, 16) - 0.5) * 30);
    const lift = 40 + 40 * hash(j, 12);
    const spin = (hash(j, 17) - 0.5) * 10;
    const f = flier(layer, "r", "rock", (u) => ({ p: { x: lerp(start.x, end.x, u), y: lerp(start.y, end.y, u) + lift * 4 * u * (1 - u) }, rot: spin * u }), 1);
    const sc = 0.8 + 0.4 * hash(j, 15);
    await over(layer, 0.42, (t) => f.set(t, Math.min(1, t * 8), 0.3, sc));
    await over(layer, 0.12, (t) => f.set(1, 1 - t, 0, sc));
    f.done();
  });
  await Promise.all([main, forged, ...hits, ...rocks]);
  await wait(layer, 0.05);
};

defineVariant("cinderclaw-vc", "cinderclaw", "Cua dung nham v2 · kit vẽ mới (lead E r3)", () => {
  preload(SKILLS.map((k) => KIT.sheetPath(k)));
  KIT.loadSheets();
  registerSkillVfx(basicKey("cinderclaw"), basic, "Đánh thường · quả cầu dung nham");
  registerSkillVfx(skillKey("cinderclaw", "p"), scrapShell, "Nội tại · Scrap Shell (nhặt Vỏ)");
  registerSkillVfx(skillKey("cinderclaw", "q"), flamePipe, "Q · Flame Pipe");
  registerSkillVfx(skillKey("cinderclaw", "e"), magmaShell, "E · Magma Shell");
  registerSkillVfx(skillKey("cinderclaw", "r"), eruption, "R · Eruption");
  registerSkillVfx("cinderclaw_shell", scrapShell, "Nhặt Vỏ (Draw Phase)");
  registerSkillVfx("cinderclaw_burn", magmaBurn, "E · Magma Shell bỏng kẻ phá khiên");
  registerSkillVfx("cinderclaw_shield_break", magmaBreak, "E · Magma Shell vỡ khiên");
  defineReactions({ "cinderclaw.burn": "cinderclaw_burn" });
});

