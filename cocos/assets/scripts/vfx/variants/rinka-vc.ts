// Variant "rinka-vc" "concept" (owner 2026-12-02): the locked VFX concept (.claude/concepts/vfx/look.md, split.md); split table
// art/style-test/heroes/rinka/vfx/v-concept/split.md. Her material is fox-fire in the icons' crimson and white: the OBJECTS with a
// shape are painted (resources/vfx/rinka-vc/: the folding fan in full colour, a flame petal, a wind crescent, a charm heart); the
// fire itself is code: fx/fire.ts (`fireBurst`, `fireTrail`, `flameLick`) with a red/white ramp, fx/light.ts (`flash`, `glow`,
// `godRays`) and a fx/shine.ts glint on the fan. Greyscale pieces are tinted by a gradient map. No hand is painted (Blender gate):
// the fan appears alone. Every skill plays three beats once (gather -> HIT -> soft fade); nothing stays on the board. R draws no
// lasting state: the shared charm look owns it. Keys (same as heroes/rinka.ts): basic, P, Q, E, R.
import { clamp, dist, ease, mix, over, polar, shift, TAU, wait } from "../helpers";
import { angleOf } from "../particles";
import { canvas, col } from "../kit";
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import { boardCardAt } from "../swap";
import { fireBurst, fireTrail, flameLick } from "../fx/fire";
import { gradientMap } from "../fx/gradient";
import { flash, glow, godRays } from "../fx/light";
import type { Ramp } from "../fx/ramps";
import { shine } from "../fx/shine";
import type { Hop, Pt, VfxCtx } from "../types";
import { drop, piece, pose, preload, type Layer, type Piece } from "./malus-common";
import { defineVariant } from "./index";
import "../scenarios/rinka";

const ROOT = "vfx/rinka-vc";
const S = (n: string): string => `${ROOT}/${n}`;
/** Fox-fire of the icons: dark wine -> crimson -> vermilion -> blush -> warm white (never pure white). */
const FIRE = ["#4a0610", "#d01c30", "#ff5a48", "#ffc8b8", "#fff4ee"];
const FIRE_RAMP: Ramp = [0x4a0610, 0xd01c30, 0xff5a48, 0xffc8b8, 0xfff4ee];
const CRIMSON = 0xe8283c;
/** Dark wine under painted pieces so the red/white pops on the bright board. */
const RIM = 0x4a0610;
/** Where the painted fan points inside its sprite (radians from +x), and where the crescent's bulge points. Tuned on the cut pieces. */
const FAN_AXIS = 0.62;
const GUST_AXIS = 0;

const hopsOf = (ctx: VfxCtx): Hop[] => ctx.hops ?? (ctx.to.length ? ctx.to : [ctx.from]).map((to) => ({ from: ctx.from, to, kind: "damage" as const }));
const body = (layer: Layer, name: string, w: number): Piece => piece(layer, S(name), w, false);
/** A greyscale piece tinted by the fire ramp, additive. */
const lit = (layer: Layer, name: string, w: number, gain = 1): Piece => {
  const p = piece(layer, S(name), w, true);
  gradientMap(p.sprite, FIRE_RAMP, true, gain);
  return p;
};

/** Local card push; restores only its own visual position. */
const jolt = (layer: Layer, at: Pt, dir: number, strength: number): void => {
  const card = boardCardAt(layer, at);
  if (!card) return;
  const base = { x: card.position.x, y: card.position.y, z: card.position.z };
  void over(layer, 0.2, (t) => {
    if (!card.isValid) return;
    const push = Math.sin(t * 25) * 7 * strength * (1 - t) ** 2;
    card.setPosition(base.x + Math.cos(dir) * push, base.y + Math.sin(dir) * push, base.z);
  }).then(() => { if (card.isValid) card.setPosition(base.x, base.y, base.z); });
};

/** The HIT: the biggest, brightest frame but compact: a crimson tint on the card, a fox-fire burst of `weight` x 62 px, a flash, a jolt. */
const hit = (ctx: VfxCtx, at: Pt, from: Pt, weight: number): void => {
  const dir = dist(from, at) > 1 ? angleOf(from, at) : 0;
  const tint = canvas(ctx.layer);
  void over(ctx.layer, 0.2, (t) => {
    tint.g.clear();
    tint.g.fillColor = col(CRIMSON, 0.42 * (1 - t) ** 2);
    tint.g.roundRect(at.x - 62, at.y - 62, 124, 124, 10);
    tint.g.fill();
  }).then(() => tint.done());
  jolt(ctx.layer, at, dir, weight);
  void fireBurst(ctx.layer, at, { ramp: FIRE, size: 62 * weight, secs: 0.46, turbulence: 0.9, embers: 1, heat: 1.1 }).play();
  void flash(ctx.layer, at, { ramp: FIRE, radius: 74 * weight, rays: 8, rayLen: 0.7, core: 0.4, secs: 0.28, intensity: 0.95 }).play();
};

/** A quiet gather: a small fox-fire glow swelling on the caster. */
const gather = async (ctx: VfxCtx, at: Pt, secs: number, radius = 32): Promise<void> => {
  const g = glow(ctx.layer, at, { ramp: FIRE, radius, rays: 0, core: 0.45, soft: 0.6, intensity: 0.85 });
  await over(ctx.layer, secs, (t) => g.set(Math.sin(t * Math.PI * 0.9) * 0.9, 0.4 + 0.7 * ease.out(t), t * secs));
  g.done();
};

/** Non-damage hop (heal / shield): a quiet warm glow on the target, no jolt. */
const support = async (ctx: VfxCtx, h: Hop, i: number): Promise<boolean> => {
  if (h.kind === "damage") return false;
  const g = glow(ctx.layer, h.to, { ramp: FIRE, radius: 52, core: 0.35, intensity: 0.7 });
  await over(ctx.layer, 0.22, (t) => g.set(Math.sin(t * Math.PI), 0.7 + 0.3 * t));
  g.done();
  ctx.onBeat?.(i);
  return true;
};

/** A flame petal drifting from `at` along `dir`, fading; `n` of them, fanned. */
const petals = (ctx: VfxCtx, at: Pt, n: number, secs: number, reach: number, size: number, dir = -Math.PI / 2, fan = 1.6): Promise<void> => {
  const ps = Array.from({ length: n }, () => lit(ctx.layer, "petal", size, 0.95));
  return over(ctx.layer, secs, (t) => {
    ps.forEach((p, k) => {
      const a = dir + (n > 1 ? (k / (n - 1) - 0.5) * fan : 0);
      const r = reach * ease.out(t) * (0.7 + 0.3 * ((k * 7) % 3) / 2);
      pose(p, polar(at, a, r), a + Math.PI / 2 + t * (k % 2 ? 1 : -1), 0.55 + 0.35 * Math.sin(Math.PI * Math.min(1, t * 1.2)), Math.sin(Math.PI * Math.min(1, t * 1.1)) * 0.9);
    });
  }).then(() => drop(...ps));
};

/** Basic: one small fox-fire bolt (one shot; the loop only follows the engine hops). */
const basic = async (ctx: VfxCtx): Promise<void> => {
  const hops = hopsOf(ctx);
  const quick = 1 - 0.18 * Math.min(2, hops.length - 1);
  for (const [i, h] of hops.entries()) {
    if (await support(ctx, h, i)) continue;
    await gather(ctx, h.from, 0.1 * quick, 24);
    const len = Math.max(30, dist(h.from, h.to));
    const trail = fireTrail(ctx.layer, [h.from, h.to], { ramp: FIRE, width: 20, embers: 0, turbulence: 0.8 });
    const head = glow(ctx.layer, h.from, { ramp: FIRE, radius: 24, core: 0.5, intensity: 0.9 });
    await over(ctx.layer, 0.22 * quick, (t) => {
      const u = ease.in(t);
      trail.set(u, Math.max(0, u - Math.min(0.45, 110 / len)), t, 1);
      head.move(mix(h.from, h.to, u));
      head.set(1, 1);
    });
    trail.done();
    head.done();
    ctx.onBeat?.(i);
    hit(ctx, h.to, h.from, 0.62);
    await wait(ctx.layer, 0.05);
  }
  await wait(ctx.layer, 0.1);
};

/** P Hồ Ly Lướt: a gain, never an attack. A fox-fire tongue rises over her, flame petals drift up, a soft glint. */
const foxDash = async (ctx: VfxCtx): Promise<void> => {
  const at = ctx.hops?.[0]?.to ?? ctx.from;
  const base = shift(at, 0, -30);
  const lick = flameLick(ctx.layer, base, { ramp: FIRE, width: 30, height: 96, turbulence: 0.8, embers: 1, heat: 1.05 });
  const halo = glow(ctx.layer, shift(at, 0, 6), { ramp: FIRE, radius: 54, core: 0.4, soft: 0.6, intensity: 0.7 });
  void petals(ctx, shift(at, 0, 20), 4, 0.6, 62, 30);
  await over(ctx.layer, 0.55, (t) => {
    lick.set(ease.out(Math.min(1, t * 1.6)), ease.in(clamp((t - 0.55) / 0.45, 0, 1)), t * 0.55, 1);
    halo.set(Math.sin(Math.PI * t) * 0.85, 0.6 + 0.5 * t, t);
  });
  lick.done();
  halo.done();
  void flash(ctx.layer, shift(at, 0, 40), { ramp: FIRE, radius: 40, rays: 4, rayLen: 0.7, core: 0.4, secs: 0.2, intensity: 0.7 }).play();
  await wait(ctx.layer, 0.12);
};

/** Wisps of pale fire peeling off the target (Q's missing-health true damage): no new bolt. */
const peel = async (ctx: VfxCtx, at: Pt, i: number): Promise<void> => {
  void petals(ctx, at, 4, 0.45, 50, 26, Math.PI / 2, 2.2);
  ctx.onBeat?.(i);
  void flash(ctx.layer, at, { ramp: FIRE, radius: 56, rays: 6, rayLen: 0.6, core: 0.4, secs: 0.24, intensity: 0.8 }).play();
  await wait(ctx.layer, 0.3);
};

/** A painted fan with a dark rim under it and the specular glint of fx/shine.ts sweeping over it. */
interface Shiny { rim: Piece; body: Piece; set: (phase: number) => void; done: () => void }
const shiny = (layer: Layer, name: string, w: number): Shiny => {
  const rim = body(layer, name, w);
  rim.sprite.color = rim.sprite.color.clone().set((RIM >> 16) & 255, (RIM >> 8) & 255, RIM & 255, 255);
  const b = body(layer, name, w);
  const fx = shine(layer, b.sprite, null, { ramp: FIRE, angle: 30, width: 0.2, gain: 0.5, sparkle: 0.5, facet: 0.6, bounce: 0 });
  return { rim, body: b, set: (phase) => fx.set(phase, 1), done: () => { drop(rim, b); fx.done(); } };
};
const place = (o: Shiny, at: Pt, rad: number, s: number, a: number): void => {
  pose(o.rim, shift(at, 0, -2), rad, s * 1.06, a * 0.8);
  pose(o.body, at, rad, s, a);
};

/** Q Fan Gust: the red fan opens in front of her, flicks, and three wind crescents sweep out and cut across the foe. */
const fanGust = async (ctx: VfxCtx): Promise<void> => {
  for (const [i, h] of hopsOf(ctx).entries()) {
    if (await support(ctx, h, i)) continue;
    if (i > 0 && dist(hopsOf(ctx)[i - 1].to, h.to) < 6) { await peel(ctx, h.to, i); continue; }
    const dir = angleOf(h.from, h.to);
    const grip = polar(h.from, dir, 40);
    const fan = shiny(ctx.layer, "fan", 112);
    // the fan appears and winds up (a quarter turn back), lit by a soft glow
    const g = glow(ctx.layer, grip, { ramp: FIRE, radius: 46, core: 0.4, soft: 0.6, intensity: 0.7 });
    await over(ctx.layer, ctx.meta?.answer ? 0.12 : 0.18, (t) => {
      place(fan, grip, dir - FAN_AXIS - 0.5 * ease.out(t), 0.6 + 0.4 * ease.out(t), Math.min(1, t * 5));
      fan.set(t * 0.5);
      g.set(0.8 * t, 0.7 + 0.3 * t, t);
    });
    // the flick: the fan sweeps through the aim and throws the gusts
    const gusts = [lit(ctx.layer, "gust", 120, 1), lit(ctx.layer, "gust", 100, 0.95), lit(ctx.layer, "gust", 84, 0.9)];
    const flight = 0.26;
    await over(ctx.layer, flight, (t) => {
      const u = ease.in(t);
      place(fan, grip, dir - FAN_AXIS - 0.5 + 0.9 * ease.out(Math.min(1, t * 2)), 1, 1 - ease.in(Math.max(0, t - 0.5) * 2) * 0.8);
      fan.set(0.5 + 0.5 * t);
      gusts.forEach((w, k) => {
        const lag = Math.max(0, u - 0.07 * k);
        const side = (k - 1) * 18 * (1 - lag * 0.6);
        const at = polar(mix(grip, h.to, lag), dir + Math.PI / 2, side);
        pose(w, at, dir - GUST_AXIS + (k - 1) * 0.16, 0.5 + 0.55 * lag, Math.min(1, t * 6) * (k === 0 ? 1 : 0.8));
      });
      g.move(mix(grip, h.to, u));
      g.set(0.8, 0.8);
    });
    g.done();
    ctx.onBeat?.(i);
    hit(ctx, h.to, h.from, 1);
    // the crescents cut across the target, thin out; the fan fades
    await over(ctx.layer, 0.3, (t) => {
      place(fan, grip, dir - FAN_AXIS + 0.4, 1, Math.max(0, 0.2 - t));
      gusts.forEach((w, k) => {
        const at = polar(h.to, dir + Math.PI / 2, (k - 1) * 20 + (t - 0.3) * 40);
        pose(w, polar(at, dir, 18 * t), dir - GUST_AXIS + (k - 1) * 0.16, 1.05 + 0.15 * t, (1 - ease.in(t)) * 0.9);
      });
    });
    drop(...gusts);
    fan.done();
  }
  await wait(ctx.layer, 0.1);
};

/** E Spirit Swap: fire swirls form on Rinka and on the ally, a thread of light joins them (the cards cross by the caller), a pop on the foe opposite. */
const spiritSwap = async (ctx: VfxCtx): Promise<void> => {
  const me = ctx.from;
  const ally = ctx.to[0];
  const swirls = [fireBurst(ctx.layer, me, { ramp: FIRE, size: 56, secs: 0.5, turbulence: 1, embers: 1, heat: 1 })];
  if (ally) swirls.push(fireBurst(ctx.layer, ally, { ramp: FIRE, size: 56, secs: 0.5, turbulence: 1, embers: 1, heat: 1 }));
  const thread = ally ? godRays(ctx.layer, me, ally, { ramp: FIRE, width: 22, streaks: 0.4, intensity: 0.85 }) : null;
  const dirAB = ally ? angleOf(me, ally) : 0;
  void petals(ctx, me, 3, 0.55, 50, 28, dirAB + 0.6, 1.4);
  if (ally) void petals(ctx, ally, 3, 0.55, 50, 28, dirAB + Math.PI - 0.6, 1.4);
  await over(ctx.layer, 0.5, (t) => {
    const f = ease.out(Math.min(1, t * 1.5));
    swirls.forEach((s) => s.set(0.1 + 0.4 * f, Math.sin(Math.PI * Math.min(1, 0.15 + t * 0.9))));
    thread?.set(ease.out(Math.min(1, t * 2)), 0, t * 0.5, Math.sin(Math.PI * clamp(t * 1.05, 0, 1)) * 0.9);
  });
  swirls.forEach((s) => s.done());
  thread?.done();
  if (ally) void flash(ctx.layer, ally, { ramp: FIRE, radius: 50, rays: 6, rayLen: 0.6, core: 0.4, secs: 0.22, intensity: 0.8 }).play();
  void flash(ctx.layer, me, { ramp: FIRE, radius: 50, rays: 6, rayLen: 0.6, core: 0.4, secs: 0.22, intensity: 0.8 }).play();
  // the foe opposite her new place takes a fox-fire pop (the hop's from is her new slot)
  for (const [i, h] of (ctx.hops ?? []).entries()) {
    if (await support(ctx, h, i)) continue;
    const len = Math.max(30, dist(h.from, h.to));
    const trail = fireTrail(ctx.layer, [h.from, h.to], { ramp: FIRE, width: 26, embers: 0, turbulence: 0.9 });
    await over(ctx.layer, 0.22, (t) => {
      const u = ease.in(t);
      trail.set(u, Math.max(0, u - Math.min(0.45, 110 / len)), t, 1);
    });
    trail.done();
    ctx.onBeat?.(i);
    hit(ctx, h.to, h.from, 0.95);
  }
  await wait(ctx.layer, 0.15);
};

/** R Enthrall: a lotus of fox-fire petals blooms on the prey and a few charm hearts rise from it. No lasting state (shared charm look). */
const enthrall = async (ctx: VfxCtx): Promise<void> => {
  for (const [i, h] of hopsOf(ctx).entries()) {
    if (await support(ctx, h, i)) continue;
    await gather(ctx, h.from, 0.24, 50);
    const len = Math.max(30, dist(h.from, h.to));
    const trail = fireTrail(ctx.layer, [h.from, h.to], { ramp: FIRE, width: 34, embers: 0, turbulence: 0.9 });
    await over(ctx.layer, 0.26, (t) => {
      const u = ease.in(t);
      trail.set(u, Math.max(0, u - Math.min(0.5, 130 / len)), t, 1);
    });
    trail.done();
    ctx.onBeat?.(i);
    hit(ctx, h.to, h.from, 1.25);
    // the lotus: eight petals open around the prey, spin a little and fade
    const ps = Array.from({ length: 8 }, () => lit(ctx.layer, "petal", 64, 1));
    const hearts = Array.from({ length: 4 }, () => body(ctx.layer, "heart", 26));
    await over(ctx.layer, 0.6, (t) => {
      const open = ease.out(Math.min(1, t * 2.2));
      ps.forEach((p, k) => {
        const a = (k / 8) * TAU + t * 0.9;
        pose(p, polar(h.to, a, 30 * open), a, 0.5 + 0.6 * open, Math.sin(Math.PI * Math.min(1, t * 1.15)) * 0.9);
      });
      hearts.forEach((hh, k) => {
        const u = clamp((t - 0.15 - k * 0.07) / 0.6, 0, 1);
        pose(hh, shift(h.to, (k - 1.5) * 26 + Math.sin(u * 6 + k) * 6, 10 + 70 * ease.out(u)), Math.sin(u * 5 + k) * 0.25, 0.7 + 0.5 * Math.sin(Math.PI * u), Math.sin(Math.PI * u) * 0.95);
      });
    });
    drop(...ps, ...hearts);
  }
  await wait(ctx.layer, 0.12);
};

defineVariant("rinka-vc", "rinka", "Cao linh · concept: icon vẽ + lửa hồ ly bằng shader (fire.ts)", () => {
  preload(["fan", "gust", "petal", "heart"].map(S));
  registerSkillVfx(basicKey("rinka"), basic, "Đánh thường · lửa hồ ly");
  registerSkillVfx(skillKey("rinka", "p"), foxDash, "Nội tại · Hồ Ly Lướt");
  registerSkillVfx(skillKey("rinka", "q"), fanGust, "Q · Fan Gust");
  registerSkillVfx(skillKey("rinka", "e"), spiritSwap, "E · Spirit Swap");
  registerSkillVfx(skillKey("rinka", "r"), enthrall, "R · Enthrall");
});
