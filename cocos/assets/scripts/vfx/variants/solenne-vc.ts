// Variant "solenne-vc" "concept" (owner 2026-12-02): the locked VFX concept (.claude/concepts/vfx/look.md, split.md); split table
// art/style-test/heroes/solenne/vfx/v-concept/split.md. The OBJECTS of the icons are painted in full colour (resources/vfx/solenne-vc/:
// the round sun shield of Q, the short sword with the star guard of E, the gold sun badge of the breastplate for P) and keep their own
// coral / pearl / gold colours over a dark wine rim; their glint is code (fx/shine.ts). Greyscale pieces (sunrise petal, gold flake) are
// tinted by a dawn gradient map. Light is code: fx/light.ts (flash on every hit, godRays for the R column). MELEE: Solenne's card stays
// still; the shield bash and the sword thrust appear AT the target with a fx/motion.ts speed trail and strike there. Crowd control is the
// shared stun look (cc-looks), nothing lasting is drawn here. Every skill plays three beats once: gather -> HIT -> soft fade.
// Keys (same as solenne-v1): basic, P, Q, E, R.
import { Color } from "cc";
import { clamp, dist, ease, emit, mix, over, polar, shift, UP, wait } from "../helpers";
import { angleOf } from "../particles";
import { canvas, col } from "../kit";
import { defineReactions } from "../reactions";
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import { boardCardAt } from "../swap";
import { gradientMap } from "../fx/gradient";
import type { Ramp } from "../fx/ramps";
import { flash, glow, godRays } from "../fx/light";
import { motionTrail } from "../fx/motion";
import { shine, type ShineHandle } from "../fx/shine";
import type { Hop, Pt, VfxCtx } from "../types";
import { drop, hash, piece, pose, preload, type Layer, type Piece } from "./malus-common";
import { defineVariant } from "./index";

const ROOT = "vfx/solenne-vc";
const S = (n: string): string => `${ROOT}/${n}`;
/** Dark wine under every painted piece: darker than the board, so the pearl and gold pop. */
const RIM = new Color(70, 18, 34, 255);
/** Dawn light of the icons: wine -> coral rose -> sun gold -> cream -> white-hot. Greyscale pieces, flashes and rays are tinted by it. */
const DAWN: Ramp = [0x7a2438, 0xf0788a, 0xffbf62, 0xfff0c4, 0xffffff];
const DAWN_HEX = ["#a83a4c", "#ff8f86", "#ffd078", "#fff3cc"];
const CREAM = 0xfff1d0;
const GOLD = 0xffcf70;
const ROSE = 0xff9a8c;

const hopsOf = (ctx: VfxCtx, kind: Hop["kind"]): Hop[] =>
  ctx.hops ?? (ctx.to.length ? ctx.to : [ctx.from]).map((to) => ({ from: ctx.from, to, kind }));

// ---- painted objects ----

interface Obj {
  rim: Piece;
  body: Piece;
  fx: ShineHandle;
  done: () => void;
}

/** A painted object: dark rim under, the painted body with its moving glint (no card spill: the light is the hit flash). */
const obj = (layer: Layer, name: string, w: number, o: { angle?: number } = {}): Obj => {
  const rim = piece(layer, S(name), w, false);
  rim.sprite.color = RIM;
  const body = piece(layer, S(name), w, false);
  const fx = shine(layer, body.sprite, null, { ramp: DAWN_HEX, angle: o.angle ?? 35, width: 0.22, speed: 1, gain: 0.55, sparkle: 0.35, facet: 0.4, bounce: 0 });
  return { rim, body, fx, done: () => { drop(rim, body); fx.done(); } };
};

/** Poses an object by its centre. `rim` is a little bigger and darker, offset down. */
const put = (o: Obj, at: Pt, rad: number, s: number, a: number): void => {
  pose(o.rim, shift(at, 0, -2), rad, s * 1.05, a * 0.85);
  pose(o.body, at, rad, s, a);
};

/** A greyscale light piece (petal, flake) tinted by the dawn ramp, additive. */
const grey = (layer: Layer, name: string, w: number, gain = 1): Piece => {
  const p = piece(layer, S(name), w, true);
  gradientMap(p.sprite, DAWN, true, gain);
  return p;
};

// ---- light ----

/** The HIT frame: a cream flash on the card, a directional jolt, a rose-gold flash with a few rays, exactly at `at`. */
const hit = (ctx: VfxCtx, at: Pt, from: Pt, weight = 1): void => {
  const layer = ctx.layer;
  const dir = dist(from, at) > 1 ? angleOf(from, at) : -UP;
  const wash = canvas(layer);
  void over(layer, 0.18, (t) => {
    wash.g.clear();
    wash.g.fillColor = col(CREAM, 0.9 * (1 - t) ** 2);
    wash.g.roundRect(at.x - 62, at.y - 62, 124, 124, 10);
    wash.g.fill();
  }).then(() => wash.done());
  void flash(layer, at, { ramp: DAWN_HEX, radius: 64 * weight, rays: 7, secs: 0.24, intensity: 1 }).play();
  const card = boardCardAt(layer, at);
  if (card) {
    const base = { x: card.position.x, y: card.position.y };
    void over(layer, 0.18, (t) => {
      const shove = Math.sin(t * 35) * 6 * weight * (1 - t) ** 2;
      if (card.isValid) card.setPosition(base.x + Math.cos(dir) * shove, base.y + Math.sin(dir) * shove);
    }).then(() => { if (card.isValid) card.setPosition(base.x, base.y); });
  }
  for (let i = 0; i < 5; i++) {
    const a = dir + Math.PI + (i - 2) * 0.38;
    emit(layer, at, { color: [CREAM, GOLD, ROSE], kind: "blade", life: [0.14, 0.26],
      size: [(28 + hash(i, at.x) * 16) * weight, 3], alpha: 0.95, rotation: a, speed: [150 * weight, 250 * weight], angle: [a, a], drag: 3 });
  }
};

/** A compact burst of `n` gold flakes thrown from `at` around `dir`; short range, gone in 0.35 s. */
const flakes = (layer: Layer, at: Pt, dir: number, n: number, reach = 58): void => {
  for (let i = 0; i < n; i++) {
    const a = dir + (i - (n - 1) / 2) * (2.1 / Math.max(1, n - 1)) + (hash(i, at.y) - 0.5) * 0.3;
    const p = grey(layer, "flake", 13 + hash(i, 3) * 9, 1.1);
    const r = reach * (0.7 + 0.5 * hash(i, 7));
    const spin = (hash(i, 11) - 0.5) * 5;
    void over(layer, 0.38, (t) => {
      pose(p, polar(at, a, r * ease.out(t)), a + spin * t, 0.8 + 0.4 * (1 - t), Math.min(1, t * 8) * (1 - t) ** 1.5);
    }).then(() => drop(p));
  }
};

/** Short, quiet inward gather of four dawn rays. */
const charge = async (ctx: VfxCtx, at: Pt, seconds: number): Promise<void> => {
  const c = canvas(ctx.layer);
  await over(ctx.layer, seconds, (t) => {
    c.g.clear();
    for (let i = 0; i < 4; i++) {
      const dir = UP + Math.PI / 4 + i * Math.PI / 2;
      const tip = polar(at, dir, 12 + 46 * (1 - ease.in(t)));
      const tail = polar(tip, dir, 11);
      for (const [w, color, a] of [[5, 0x7a2438, 0.5], [3, ROSE, 0.6], [1, CREAM, 0.9]] as const) {
        c.g.strokeColor = col(color, a * Math.sin(Math.PI * t));
        c.g.lineWidth = w;
        c.g.moveTo(tip.x, tip.y);
        c.g.lineTo(tail.x, tail.y);
        c.g.stroke();
      }
    }
  });
  c.done();
};

/** The glint runs over the piece while it holds, then it fades softly. */
const linger = (layer: Layer, o: Obj, secs: number, posing: (a: number) => void): Promise<void> =>
  over(layer, secs, (t) => {
    const a = t < 0.5 ? 1 : 1 - ((t - 0.5) / 0.5) ** 1.6;
    posing(clamp(a, 0, 1));
    o.fx.set(clamp(t / 0.7, 0, 1), clamp(a * 1.2, 0, 1));
  }).then(() => o.done());

// ---- melee strikes: nothing travels from Solenne's card ----

/** The sun shield slams in AT `to` from a short run-up on the target's side; flash, jolt, flakes, glint. */
const slam = async (ctx: VfxCtx, from: Pt, to: Pt, beat: number | undefined, width = 84, weight = 1): Promise<void> => {
  const layer = ctx.layer;
  const dir = dist(from, to) > 5 ? angleOf(from, to) : -UP;
  const o = obj(layer, "shield", width);
  const lean = 0.16;
  const start = polar(to, dir + Math.PI, 78);
  const stop = polar(to, dir + Math.PI, 8);
  const trail = motionTrail(layer, o.body.node, { ramp: DAWN, ghosts: 3, spacing: 22, fade: 0.5, streak: 1.1, streakLen: 3.2, stretch: 1, glint: 0.8 });
  await over(layer, 0.05, (t) => put(o, start, lean, 1.2, t * 0.9));
  await over(layer, 0.1, (t) => {
    const at = mix(start, stop, ease.in(t));
    put(o, at, lean, 1.2 - 0.2 * ease.in(t), 1);
    trail.update(at, dir, t);
  });
  trail.done();
  hit(ctx, to, from, weight);
  flakes(layer, polar(to, dir + Math.PI, 14), dir + Math.PI, 7, 52);
  if (beat !== undefined) ctx.onBeat?.(beat);
  void linger(layer, o, 0.5, (a) => put(o, polar(stop, dir + Math.PI, 8 * (1 - a)), lean, 1 + 0.02 * (1 - a), a));
};

/** The short sword thrusts in AT `to`: only its blade and the star guard show, point first, with a speed trail. */
const thrust = async (ctx: VfxCtx, from: Pt, to: Pt, beat: number | undefined, width = 34, weight = 0.7): Promise<void> => {
  const layer = ctx.layer;
  const dir = dist(from, to) > 5 ? angleOf(from, to) : -UP;
  const o = obj(layer, "sword", width, { angle: 60 });
  const rad = dir - Math.PI / 2;
  const reach = o.body.h * 0.5; // centre to the tip
  const centre = (tip: Pt): Pt => polar(tip, dir + Math.PI, reach);
  const startTip = polar(to, dir + Math.PI, 110);
  const stopTip = polar(to, dir + Math.PI, 8);
  const place = (tip: Pt, a: number): void => put(o, centre(tip), rad, 1, a);
  const trail = motionTrail(layer, o.body.node, { ramp: DAWN, ghosts: 3, spacing: 26, fade: 0.5, streak: 1.3, streakLen: 3.8, stretch: 1, glint: 0.9 });
  await over(layer, 0.05, (t) => place(startTip, t * 0.9));
  await over(layer, 0.08, (t) => {
    const tip = mix(startTip, stopTip, ease.in(t));
    place(tip, 1);
    trail.update(centre(tip), dir, t);
  });
  trail.done();
  hit(ctx, to, from, weight);
  flakes(layer, polar(to, dir + Math.PI, 10), dir + Math.PI, 4, 36);
  if (beat !== undefined) ctx.onBeat?.(beat);
  void linger(layer, o, 0.36, (a) => place(polar(stopTip, dir + Math.PI, 10 * (1 - a)), a));
};

// ---- skills ----

const basic = async (ctx: VfxCtx): Promise<void> => {
  const hops = hopsOf(ctx, "damage");
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    if (h.kind !== "damage") { ctx.onBeat?.(i); continue; }
    await thrust(ctx, ctx.from, h.to, i, 26, 0.55);
  }
  await wait(ctx.layer, 0.1);
};

/** P: the gold sun badge of the breastplate flares on Solenne's card; at each stunned-by-an-ally target a small sunrise flash and flakes. */
const dawn = async (ctx: VfxCtx): Promise<void> => {
  const layer = ctx.layer;
  const o = obj(layer, "sun", 46, { angle: 45 });
  const g = glow(layer, ctx.from, { ramp: DAWN_HEX, radius: 58, intensity: 0.9 });
  const hops = hopsOf(ctx, "damage").filter((h) => h.kind === "damage");
  await over(layer, 0.2, (t) => {
    const k = ease.out(t);
    put(o, shift(ctx.from, 26, 30), 0, 0.5 + 0.55 * k, Math.min(1, t * 5));
    g.set(Math.sin(Math.PI * Math.min(1, t * 1.1)) * 0.9, 0.7 + 0.5 * k);
    o.fx.set(0, 0);
  });
  hops.forEach((h, i) => {
    void flash(layer, h.to, { ramp: DAWN_HEX, radius: 50, rays: 8, secs: 0.22, intensity: 0.95 }).play();
    flakes(layer, h.to, UP, 5, 40);
    ctx.onBeat?.(i);
  });
  if (!hops.length) ctx.onBeat?.(0);
  void over(layer, 0.4, (t) => g.set((1 - t) ** 1.6 * 0.7, 1 + 0.3 * t)).then(() => g.done());
  await linger(layer, o, 0.45, (a) => put(o, shift(ctx.from, 26, 30), 0, 1.05 + 0.1 * (1 - a), a));
  await wait(layer, 0.05);
};

/** Q: the sun shield bash on the opposite card (the stun look is the shared one). */
const bash = async (ctx: VfxCtx): Promise<void> => {
  await charge(ctx, ctx.from, 0.12);
  const hops = hopsOf(ctx, "damage");
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    if (h.kind !== "damage") { ctx.onBeat?.(i); continue; }
    await slam(ctx, ctx.from, h.to, i, 88, 1);
  }
  await wait(ctx.layer, 0.1);
};

/** E: a brief gold armour glint on Solenne, the short sword riposting AT the attacker; no damage number, the stun is the shared look. */
const riposte = async (ctx: VfxCtx): Promise<void> => {
  const layer = ctx.layer;
  await charge(ctx, ctx.from, ctx.meta?.answer ? 0.08 : 0.12);
  // The attacker she answers: the engine's target when it names one, else the card opposite her (a status-only E has no hop).
  const lane = ctx.rows.ally.findIndex((p) => dist(p, ctx.from) < 40);
  const foe = (ctx.hops?.find((h) => h.kind === "damage" && dist(h.from, h.to) > 10)?.to) ?? ctx.to.find((p) => dist(p, ctx.from) > 10) ?? ctx.rows.foe[lane];
  const jobs = [foe ? thrust(ctx, ctx.from, foe, 0, 40, 0.9) : Promise.resolve(ctx.onBeat?.(0))];
  await Promise.all(jobs);
  // armour gain: a soft gold-rose glow closes over Solenne
  const g = glow(layer, ctx.from, { ramp: DAWN_HEX, radius: 74, intensity: 0.85, rays: 6, rayLen: 0.5 });
  await over(layer, 0.4, (t) => g.set(Math.sin(Math.PI * t) * 0.85, 0.85 + 0.2 * t, t));
  g.done();
  await wait(layer, 0.08);
};

/** R: a sun column falls AT each chosen enemy (the centre biggest), a rose-gold flash and a ring of petals; no painted beam. */
const daybreak = async (ctx: VfxCtx): Promise<void> => {
  const layer = ctx.layer;
  await charge(ctx, ctx.from, 0.2);
  const hops = hopsOf(ctx, "damage");
  const primary = hops.find((h) => h.kind === "damage")?.to;
  const jobs = hops.map((h, i) => wait(layer, 0.04 * i).then(async () => {
    if (h.kind !== "damage") { ctx.onBeat?.(i); return; }
    const main = !!primary && dist(primary, h.to) < 5;
    const top = shift(h.to, 0, main ? 210 : 170);
    const rays = godRays(layer, top, shift(h.to, 0, -6), { ramp: DAWN_HEX, width: main ? 120 : 80, streaks: 0.7, speed: 1.2, intensity: 1.25 });
    await over(layer, main ? 0.2 : 0.14, (t) => rays.set(ease.in(t), 0, t * 0.3, Math.min(1, t * 6)));
    hit(ctx, h.to, top, main ? 1.35 : 0.95);
    // sunrise petals fanning out from the contact point
    const n = main ? 10 : 6;
    for (let k = 0; k < n; k++) {
      const a = Math.PI * (0.1 + 0.8 * (k + 0.5) / n) + (hash(k, h.to.x) - 0.5) * 0.2;
      const p = grey(layer, "petal", 40 + hash(k, 5) * 16, 1.5);
      const r = (main ? 74 : 54) * (0.75 + 0.4 * hash(k, 9));
      void over(layer, 0.42, (t) => {
        pose(p, polar(shift(h.to, 0, -10), a, r * ease.out(t)), a - Math.PI / 2, 0.7 + 0.5 * t, Math.min(1, t * 7) * (1 - t) ** 1.4);
      }).then(() => drop(p));
    }
    ctx.onBeat?.(i);
    void over(layer, 0.34, (t) => rays.set(1, ease.out(t), 0.3 + t, (1 - t) ** 1.5)).then(() => rays.done());
  }));
  await Promise.all(jobs);
  await wait(layer, 0.14);
};

defineVariant("solenne-vc", "solenne", "Khiên Mặt Trời · Phản Kích · Nhật Quang (concept, fx/light, fx/shine)", () => {
  preload([S("shield"), S("sword"), S("sun"), S("petal"), S("flake"), "vfx/malus/glowg"]);
  defineReactions({ "solenne.p": "solenne_p" });
  registerSkillVfx(basicKey("solenne"), basic, "Đánh thường");
  registerSkillVfx(skillKey("solenne", "p"), dawn, "Ánh Bình Minh (P)");
  registerSkillVfx(skillKey("solenne", "q"), bash, "Khiên Bình Minh (Q)");
  registerSkillVfx(skillKey("solenne", "e"), riposte, "Phản Kích Bình Minh (E)");
  registerSkillVfx(skillKey("solenne", "r"), daybreak, "Nhật Quang (R)");
});
