// Variant "sangrath-vc" "concept" (owner 2026-12-02): the locked VFX concept (.claude/concepts/vfx/look.md, split.md); split table
// art/style-test/heroes/sangrath/vfx/v-concept/split.md. Sangrath is a MELEE fighter: his card STAYS STILL and the blade strikes
// right AT the opposite target (a crimson crescent, a greatsword stab); nothing travels from his card. Crimson LIGHT, never gore:
// no splatter, no liquid, no loose droplets. Painted pieces (resources/vfx/sangrath-vc/) carry the SHAPES of his icons: the demon
// eye (P), the serrated greatsword (P/E), the horned demon head (R), a crescent slash arc and a ring of light (greyscale, tinted
// by the blood ramp). Light is fx/light.ts (flash, glow), the blade glint is fx/shine.ts, the stab's afterimages are fx/motion.ts,
// the demon's crimson flames at R are fx/fire.ts (light and aura on his OWN card only). Three beats once: gather (short) -> HIT
// (biggest, brightest, on the target card) -> soft fade. Keys (as heroes/sangrath.ts): basic, P, Q, E, R.
import { clamp, dist, ease, emit, over, polar, shift, UP, wait } from "../helpers";
import { angleOf } from "../particles";
import { canvas, col } from "../kit";
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import { boardCardAt } from "../swap";
import { gradientMap } from "../fx/gradient";
import { fireBurst, flameLick } from "../fx/fire";
import { flash, glow } from "../fx/light";
import { motionTrail } from "../fx/motion";
import type { Ramp } from "../fx/ramps";
import { shine } from "../fx/shine";
import type { Hop, Pt, VfxCtx } from "../types";
import { drop, filled, hopsOf, piece, pose, preload, reveal, type Layer, type Piece } from "./malus-common";

import { healRise } from "./lit-common";
import { defineVariant } from "./index";
import "../scenarios/sangrath";

const ROOT = "vfx/sangrath-vc";
const S = (n: string): string => `${ROOT}/${n}`;
/** Crimson light of the icons: near-black red -> blood -> hot red -> pink -> white-hot. */
const BLOOD = ["#2b0101", "#b0121a", "#ff3a2c", "#ff9a8a", "#fff0ec"];
const BLOOD_RAMP: Ramp = [0x2b0101, 0xb0121a, 0xff3a2c, 0xff9a8a, 0xfff0ec];
/** Demon flames: deeper, they climb less far up the ramp. */
const FLAME = ["#2b0101", "#a30f18", "#e8282a", "#ff7a5a", "#ffd8c8"];
const RED = 0xff3a2c;
const HOT = 0xfff0ec;
const PIECES = ["eye", "sword", "demon", "slash", "ring"];

const body = (layer: Layer, name: string, w: number): Piece => piece(layer, S(name), w, false);
/** A greyscale light piece tinted by the blood ramp, additive. */
const lit = (layer: Layer, name: string, w: number): Piece => {
  const p = piece(layer, S(name), w, true);
  gradientMap(p.sprite, BLOOD_RAMP, true, 1);
  return p;
};
/** A painted piece with the specular glint of fx/shine.ts sweeping over it. */
interface Shiny { p: Piece; set: (phase: number) => void; done: () => void }
const shiny = (layer: Layer, name: string, w: number): Shiny => {
  const p = body(layer, name, w);
  const fx = shine(layer, p.sprite, null, { ramp: BLOOD, angle: 25, width: 0.2, gain: 0.55, sparkle: 0.5, facet: 0.8, bounce: 0 });
  return { p, set: (phase) => fx.set(phase, 1), done: () => { drop(p); fx.done(); } };
};

/** Local card push (restores only its own visual position). */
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

/** A crimson tint over a card that fades fast (the flash on the card itself). */
const tint = (layer: Layer, at: Pt, a: number, secs: number): void => {
  const c = canvas(layer);
  void over(layer, secs, (t) => {
    c.g.clear();
    c.g.fillColor = col(RED, a * (1 - t) ** 2);
    c.g.roundRect(at.x - 62, at.y - 62, 124, 124, 10);
    c.g.fill();
  }).then(() => c.done());
};

/** The crescent: the painted slash arc appears across the target and cuts through (reveal along the arc), then fades. */
const cut = async (layer: Layer, at: Pt, dir: number, w: number, flip = 1): Promise<void> => {
  const s = lit(layer, "slash", w);
  filled(s, "h");
  const rot = dir + Math.PI / 2 + 0.4 * flip;
  const c = shift(at, 0, 0);
  await over(layer, 0.1, (t) => {
    reveal(s, flip > 0 ? 0 : 1 - ease.out(t), flip > 0 ? ease.out(t) : 1);
    pose(s, c, rot, 0.85 + 0.2 * t, Math.min(1, t * 4));
  });
  void over(layer, 0.22, (t) => pose(s, c, rot, 1.05 + 0.08 * t, 1 - ease.in(t))).then(() => drop(s));
};

/**
 * The HIT: the biggest, brightest frame on the target card: a crescent cut across it, white-hot flash with blade rays, a crimson
 * tint, a jolt. Compact and gone in about 0.4 s; nothing spills.
 */
const hit = (ctx: VfxCtx, at: Pt, from: Pt, weight: number, flip = 1): void => {
  const dir = dist(from, at) > 1 ? angleOf(from, at) : UP;
  void cut(ctx.layer, at, dir, 128 * weight, flip);
  tint(ctx.layer, at, 0.4, 0.22);
  jolt(ctx.layer, at, dir, weight);
  void flash(ctx.layer, at, { ramp: BLOOD, radius: 76 * weight, rays: 8, rayLen: 0.8, core: 0.5, soft: 0.5, secs: 0.24, intensity: 0.9 }).play();
  for (let i = 0; i < 4; i++) {
    const a = dir + (Math.random() - 0.5) * 1.6;
    emit(ctx.layer, polar(at, a, 16), { color: [RED, HOT], kind: "dot", life: [0.15, 0.25], size: [8, 2], alpha: 0.9, speed: [120, 220], angle: [a, a], drag: 1 });
  }
};

/** Gather on his own card: the demon eye opens a moment (a short glint, light drawn up into it). */
const price = async (layer: Layer, at: Pt, secs: number, k = 1): Promise<void> => {
  const eye = shiny(layer, "eye", 84 * k);
  const eyeAt = shift(at, 0, 22);
  const halo = glow(layer, eyeAt, { ramp: BLOOD, radius: 70 * k, rays: 0, core: 0.4, soft: 0.8, intensity: 0.7 });
  void over(layer, secs, (t) => {
    if (t > 0.8) return;
    const x = at.x + (Math.random() - 0.5) * 110;
    const p = { x, y: at.y - 70 };
    emit(layer, p, { color: [RED, HOT], kind: "dot", life: [0.2, 0.3], size: [7, 2], alpha: 0.85, speed: [150, 230], angle: [angleOf(p, eyeAt), angleOf(p, eyeAt)] });
  });
  await over(layer, secs, (t) => {
    const open = ease.out(Math.min(1, t * 2.2));
    const beat = 1 + 0.1 * Math.max(0, Math.sin(t * Math.PI * 4)) * (1 - t);
    pose(eye.p, eyeAt, 0, (0.4 + 0.6 * open) * beat, Math.min(1, t * 3) * (1 - 0.5 * ease.in(t)), (0.1 + 0.9 * open) * beat);
    halo.set(Math.min(1, t * 2.5) * (1 - 0.4 * t), 0.8 + 0.4 * open, t * secs);
    eye.set(t);
  });
  await over(layer, 0.18, (t) => {
    pose(eye.p, eyeAt, 0, 1.05, 0.5 * (1 - t));
    halo.set(0.6 * (1 - t), 1, secs + t);
  });
  eye.done();
  halo.done();
};

/** A heal hop (lifesteal): light rising into his own card. */
const drink = (layer: Layer, h: Hop): void => {
  healRise(layer, h.to, [HOT, RED, 0xb0121a]);
};

/** A shield hop: the ring of light closes onto the card and flares once (a closing shape, never an impact). */
const ringClose = async (layer: Layer, at: Pt, hold = 0.12): Promise<void> => {
  const ring = lit(layer, "ring", 136);
  const ring2 = lit(layer, "ring", 136);
  const aura = glow(layer, at, { ramp: BLOOD, radius: 92, rays: 0, core: 0.3, soft: 0.9, intensity: 1 });
  await over(layer, 0.22, (t) => {
    const f = ease.out(t);
    pose(ring, at, 0.8 * (1 - f), 1.55 - 0.55 * f, Math.min(1, t * 3));
    pose(ring2, at, -1.2 * (1 - f), 1.62 - 0.55 * f, Math.min(1, t * 3) * 0.8);
    aura.set(f, 0.8 + 0.2 * f, t);
  });
  void flash(layer, at, { ramp: BLOOD, radius: 74, rays: 0, core: 0.5, soft: 0.7, secs: 0.22, intensity: 0.8 }).play();
  tint(layer, at, 0.28, 0.2);
  await wait(layer, hold);
  await over(layer, 0.32, (t) => {
    pose(ring, at, -0.3 * t, 1 + 0.06 * t, 1 - ease.in(t));
    pose(ring2, at, 0.5 * t, 1.03 + 0.06 * t, 0.8 * (1 - ease.in(t)));
    aura.set(0.9 * (1 - t), 1, 1 + t);
  });
  drop(ring, ring2);
  aura.done();
};

/** Plays the hops: damage strikes the foe, heals rise into him, shields close. */
const playHops = async (ctx: VfxCtx, hops: Hop[], weight: number, from = 0): Promise<void> => {
  let flip = 1;
  for (let i = from; i < hops.length; i++) {
    const h = hops[i];
    if (h.kind === "heal") drink(ctx.layer, h);
    else if (h.kind === "shield") await ringClose(ctx.layer, h.to);
    else {
      hit(ctx, h.to, h.from, weight, flip);
      flip = -flip;
    }
    ctx.onBeat?.(i);
    await wait(ctx.layer, 0.1);
  }
};

// ---- basic: a short price flicker on his card, one crescent strikes the foe opposite, hit; lifesteal rises ----

const basic = async (ctx: VfxCtx): Promise<void> => {
  void price(ctx.layer, ctx.from, 0.16, 0.7);
  await wait(ctx.layer, 0.12);
  const hops = hopsOf(ctx);
  await playHops(ctx, hops, 0.72);
  await wait(ctx.layer, 0.1);
};

// ---- P Blood Price: the eye opens and beats on his card; heal hops rise into him, damage hops hit ----

const bloodPrice = async (ctx: VfxCtx): Promise<void> => {
  await price(ctx.layer, ctx.from, 0.5, 1.2);
  const hops = ctx.hops ?? [];
  await playHops(ctx, hops, 0.7);
  if (!hops.length) ctx.onBeat?.(0);
  await wait(ctx.layer, 0.15);
};

// ---- Q Crimson Cleave: the price, then the greatsword stabs INTO the foe's card (from the near side), a crescent cuts across ----

const cleave = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const hops = hopsOf(ctx);
  const i = Math.max(0, hops.findIndex((h) => h.kind === "damage"));
  const h = hops[i];
  const to = h?.kind === "damage" ? h.to : ctx.to[0] ?? polar(ctx.from, UP, 280);
  const dir = angleOf(ctx.from, to);
  const demon = ctx.meta?.form === "demon";
  await price(layer, ctx.from, 0.3);
  // the sword forms at the foe's near edge, quivers, then drives in
  const sword = shiny(layer, "sword", 168);
  const tipAt = polar(to, dir, 22);
  const half = 84;
  const rest = polar(tipAt, dir, -62);
  const trail = motionTrail(layer, sword.p.node, { ramp: BLOOD_RAMP, ghosts: 3, spacing: 22, streak: 1, stretch: 1.06, glint: 0.8 });
  await over(layer, 0.22, (t) => {
    const q = t > 0.5 ? Math.sin(t * 95) * 2 : 0;
    const c = polar(polar(rest, dir, -half), dir + Math.PI / 2, q);
    pose(sword.p, polar(c, dir, 0), dir, 0.6 + 0.4 * ease.out(t), Math.min(1, t * 3), 0.6 + 0.4 * ease.out(t));
    sword.set(t * 0.5);
  });
  await over(layer, 0.11, (t) => {
    const r = ease.in(t);
    const tip = { x: rest.x + (tipAt.x - rest.x) * r, y: rest.y + (tipAt.y - rest.y) * r };
    const c = polar(tip, dir, -half);
    pose(sword.p, c, dir, 1, 1);
    sword.set(0.5 + 0.2 * t);
    trail.update(c, dir, t);
  });
  trail.done();
  if (h?.kind === "damage") {
    hit(ctx, to, ctx.from, demon ? 1.25 : 1.1);
    if (demon) void fireBurst(layer, shift(to, 0, -4), { ramp: FLAME, size: 60, secs: 0.45, embers: 2, turbulence: 1, heat: 0.95, additive: false }).play();
    ctx.onBeat?.(i);
  }
  const c = polar(tipAt, dir, -half);
  await over(layer, 0.3, (t) => {
    pose(sword.p, polar(c, dir, -22 * ease.out(t)), dir, 1, 1 - ease.in(t));
    sword.set(0.7 + 0.3 * t);
  });
  sword.done();
  for (let j = 0; j < i; j++) ctx.onBeat?.(j);
  await playHops(ctx, hops, 1, i + 1);
  await wait(ctx.layer, 0.12);
};

// ---- E Blood Guard: the price, the blade lies level across his card (a glint), the ring of light closes round it ----

const bloodGuard = async (ctx: VfxCtx): Promise<void> => {
  const { layer, from } = ctx;
  const hops = ctx.hops ?? [];
  await price(layer, from, 0.24);
  const sword = shiny(layer, "sword", 120);
  await over(layer, 0.22, (t) => {
    const f = ease.out(t);
    pose(sword.p, shift(from, 0, -8 + 8 * f), -0.7 * (1 - f), 0.7 + 0.3 * f, Math.min(1, t * 3));
    sword.set(t);
  });
  const si = hops.findIndex((h) => h.kind === "shield");
  void over(layer, 0.34, (t) => {
    pose(sword.p, shift(from, 0, 0), 0, 1, 1 - ease.in(t));
    sword.set(0.9);
  }).then(() => sword.done());
  await ringClose(layer, si >= 0 ? hops[si].to : from);
  hops.forEach((_, i) => ctx.onBeat?.(i));
  if (!hops.length) ctx.onBeat?.(0);
  await wait(layer, 0.12);
};

// ---- R Demon Rebirth: the price (a deep drain), the horned demon rises out of his card, roars; crimson flames lick up round it ----

const rebirth = async (ctx: VfxCtx): Promise<void> => {
  const { layer, from } = ctx;
  await price(layer, from, 0.5, 1.25);
  const head = shiny(layer, "demon", 128);
  filled(head.p, "v");
  const at = shift(from, 0, 28);
  const aura = glow(layer, from, { ramp: BLOOD, radius: 96, rays: 0, core: 0.4, soft: 0.85, intensity: 0.8 });
  const licks = [-46, 0, 46].map((dx, i) => flameLick(layer, shift(from, dx, -52), { ramp: FLAME, width: 46, height: i === 1 ? 118 : 88, turbulence: 1.3, embers: 1, heat: 0.8, additive: true }));
  // 1. rises out of the card (revealed from its bottom)
  await over(layer, 0.38, (t) => {
    const f = ease.out(t);
    reveal(head.p, 0, f);
    pose(head.p, shift(at, 0, -26 * (1 - f)), 0, 0.85 + 0.15 * f, 1);
    head.set(t * 0.4);
    aura.set(f * 0.7, 0.8 + 0.3 * f, t);
    licks.forEach((l, i) => l.set(clamp((t - 0.2 * i * 0.5) * 1.4, 0, 0.7) * f, 0, t, 0.9));
  });
  // 2. the roar: shake, flash, flames at full height
  jolt(layer, from, UP, 1.3);
  tint(layer, from, 0.5, 0.26);
  void flash(layer, from, { ramp: BLOOD, radius: 110, rays: 10, rayLen: 0.85, core: 0.5, soft: 0.5, secs: 0.3, intensity: 1 }).play();
  const hops = ctx.hops ?? [];
  hops.forEach((h, i) => {
    if (h.kind === "heal") drink(layer, h);
    ctx.onBeat?.(i);
  });
  if (!hops.length) ctx.onBeat?.(0);
  await over(layer, 0.4, (t) => {
    pose(head.p, shift(at, 0, 4 * Math.sin(t * 40) * (1 - t)), 0.06 * ease.out(t), 1 + 0.08 * ease.out(t), 1);
    head.set(0.4 + 0.5 * t);
    aura.set(0.9 - 0.3 * t, 1.1, 1 + t);
    licks.forEach((l) => l.set(0.7 + 0.3 * ease.out(t), 0, 0.4 + t, 0.95));
  });
  // 3. soft fade: the head melts into light, the flames cool away
  await over(layer, 0.5, (t) => {
    pose(head.p, shift(at, 0, 14 * t), 0.06, 1.08 + 0.05 * t, 1 - ease.in(t));
    head.set(0.9 + 0.1 * t);
    aura.set(0.6 * (1 - t), 1.1, 1.4 + t);
    licks.forEach((l) => l.set(1, ease.in(t), 0.8 + t, 1 - 0.3 * t));
  });
  head.done();
  aura.done();
  licks.forEach((l) => l.done());
  await wait(layer, 0.1);
};

defineVariant("sangrath-vc", "sangrath", "Kiếm Máu · concept: icon vẽ + ánh sáng đỏ thẫm (light, shine, fire)", () => {
  preload(PIECES.map(S));
  registerSkillVfx(basicKey("sangrath"), basic, "Đánh thường · nhát chém ở kẻ đối diện");
  registerSkillVfx(skillKey("sangrath", "p"), bloodPrice, "Nội tại · Blood Price");
  registerSkillVfx(skillKey("sangrath", "q"), cleave, "Q · Crimson Cleave");
  registerSkillVfx(skillKey("sangrath", "e"), bloodGuard, "E · Blood Guard");
  registerSkillVfx(skillKey("sangrath", "r"), rebirth, "R · Demon Rebirth");
});
