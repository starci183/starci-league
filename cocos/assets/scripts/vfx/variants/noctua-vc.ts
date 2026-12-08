// Variant "noctua-vc" "concept" (owner 2026-12-02), NEW KIT of 02/12: the locked VFX concept (.claude/concepts/vfx/look.md, split.md);
// split table art/style-test/heroes/noctua/vfx/v-concept/split.md. Noctua is a fighter: her card STAYS STILL (except the dodge, where
// it side-steps / spins in place) and every strike appears AT the target; nothing travels from her card.
// Painted pieces (resources/vfx/noctua-vc/): `needle` = the thin gold rapier of the Q icon (greyscale, tinted gold), `moth` = a moth of
// the R icon (full colour; also its wing afterimage in P and E), `wisp` = a silver wing-sweep of the P icon (greyscale, tinted).
// Light is code: fx/light.ts (flash, glow), the needle's glint is fx/shine.ts, its speed trail is fx/motion.ts.
// Palette: lantern gold + moonlit silver (the icons). Three beats once: gather (short) -> HIT (biggest, brightest) -> soft fade.
// Keys (same as heroes/noctua.ts): basic, P Owl Eyes (a moth-wing dodge afterimage on her card, then a quick needle counter-stab AT
// the opposite attacker), Q Needle Thrust (a bright big thrust at the opposite attacker), E Night Glide (a spinning dodge: moths and
// silver wisps wheel round her while the enemy blow cuts empty air), R Moonlit Ball (moonlight + a ring of moths round her and the
// opposite enemy, lasting while the forced attacks play).
import { Color, UIOpacity } from "cc";
import { drawCardBack } from "../../ui/card";
import { clamp, ease, lerp, over, polar, shift, wait } from "../helpers";
import { star, motes } from "../helpers";
import { angleOf } from "../particles";
import { canvas, col } from "../kit";
import { basicKey, registerSkillVfx, setAttackedHook, skillKey } from "../registry";
import { boardCardAt } from "../swap";
import { gradientMap } from "../fx/gradient";
import { flash as lightFlash, glow as lightGlow } from "../fx/light";
import { motionTrail } from "../fx/motion";
import type { Ramp } from "../fx/ramps";
import { shine } from "../fx/shine";
import type { Pt, VfxCtx } from "../types";
import { drop, hash, hopsOf, piece, pose, preload, type Layer, type Piece } from "./malus-common";
import { defineVariant } from "./index";
import { defineReactions } from "../reactions";
import "../scenarios/noctua";

const ROOT = "vfx/noctua-vc";
const S = (n: string): string => `${ROOT}/${n}`;
/** Dark violet-brown under every painted piece so it reads on the bright board. */
const RIM = new Color(43, 30, 52, 255);
/** Lantern gold (the Q needle and its light): deep amber -> gold -> pale gold -> cream. */
const GOLD: Ramp = [0x3a2406, 0xb8801c, 0xf2b94a, 0xffe3a0, 0xfff8e4];
const GOLD_HEX = ["#8a5a10", "#f2b94a", "#ffe3a0", "#fff8e4"];
/** Moonlit silver (wings, wisps, the ball). */
const SILVER: Ramp = [0x2b2638, 0x7d7694, 0xb9b2d0, 0xe0d8f0, 0xf8f4ff];
const SILVER_HEX = ["#4a4262", "#b9b2d0", "#e0d8f0", "#f8f4ff"];
/** Lantern-gold tint of the moths (the dodge afterimages, the ball). */
const MOTH_GOLD: Ramp = [0x5a3a08, 0xc88a1e, 0xf2b94a, 0xffe3a0, 0xfff6dc];
const HOT = 0xfff0c8;

/** The enemy opposite the caster: the engine's pick, else the foe slot in the caster's lane. */
const oppositeOf = (ctx: VfxCtx): Pt => {
  const i = ctx.rows.ally.findIndex((p) => Math.abs(p.x - ctx.from.x) < 4 && Math.abs(p.y - ctx.from.y) < 4);
  return (i >= 0 ? ctx.rows.foe[i] : undefined) ?? ctx.to[0] ?? ctx.from;
};

// ---- painted pieces: dark rim + additive tinted light ----

interface Duo { rim: Piece; lit: Piece; set: (at: Pt, rad: number, s: number, a: number, sy?: number) => void; done: () => void }

const duo = (layer: Layer, name: string, w: number, ramp: Ramp, gain = 0.9): Duo => {
  const rim = piece(layer, S(name), w, false);
  rim.sprite.color = RIM;
  const lit = piece(layer, S(name), w, true);
  gradientMap(lit.sprite, ramp, true, gain);
  return {
    rim, lit,
    set: (at, rad, s, a, sy = s) => {
      pose(rim, shift(at, 0, -2), rad, s * 1.05, a * 0.7, sy * 1.05);
      pose(lit, at, rad, s, a, sy);
    },
    done: () => drop(rim, lit),
  };
};

/** A moth, full colour, on a dark rim, plus an additive silver halo copy (the glow). `flap` 0..1 narrows the wings. */
interface Moth { set: (at: Pt, rad: number, s: number, a: number, flap?: number) => void; done: () => void }
const makeMoth = (layer: Layer, w: number, halo = 0.45, tint: Ramp = MOTH_GOLD, bodyTint?: Color): Moth => {
  const rim = piece(layer, S("moth"), w, false);
  rim.sprite.color = RIM;
  const body = piece(layer, S("moth"), w, false);
  if (bodyTint) body.sprite.color = bodyTint;
  const lit = piece(layer, S("moth"), w, true);
  gradientMap(lit.sprite, tint, true, 0.7);
  return {
    set: (at, rad, s, a, flap = 1) => {
      const sy = s;
      const sx = s * (0.55 + 0.45 * flap);
      pose(rim, shift(at, 0, -2), rad, sx * 1.07, a * 0.55, sy * 1.07);
      pose(body, at, rad, sx, a, sy);
      pose(lit, at, rad, sx * 1.04, a * halo, sy * 1.04);
    },
    done: () => drop(rim, body, lit),
  };
};

/** Card jolt: a short shove along `dir`, then back. */
const jolt = (layer: Layer, at: Pt, dir: number, power: number): void => {
  const card = boardCardAt(layer, at);
  if (!card) return;
  const base = { x: card.position.x, y: card.position.y };
  void over(layer, 0.24, (t) => {
    const push = Math.sin(t * 30) * 10 * power * (1 - t) ** 2;
    if (card.isValid) card.setPosition(base.x + Math.cos(dir) * push, base.y + Math.sin(dir) * push);
  }).then(() => { if (card.isValid) card.setPosition(base.x, base.y); });
};

/** Speed builds up: slow start, fast at the end (the lunge visibly ACCELERATES). */
const accelerate = (hard = 2.2) => (t: number): number => clamp(t, 0, 1) ** hard;

/** Violet-silver mist lit with lantern gold (the wisps of her Q icon). */
const MIST: Ramp = [0x2b2638, 0x8a80a8, 0xc8c0e0, 0xf2d890, 0xfff6dc];

/** One painted mist ribbon (dark rim + tinted additive light), posed by centre, rotation, scale and alpha. */
const mistRibbon = (layer: Layer, w: number): Duo => duo(layer, "mist", w, MIST, 1);

/** The rapier's FRONT TIP SEGMENT (no guard, no grip): full-colour glowing blade piece, its point toward +x when unrotated. */
interface Tip { set: (tipPt: Pt, ang: number, a: number, k?: number) => void; done: () => void }
const makeTip = (layer: Layer, len: number, thick = 6): Tip => {
  const body = piece(layer, S("tip"), len, false);
  const glowy = piece(layer, S("tip"), len, true);
  return {
    set: (tipPt, ang, a, k = 1) => {
      const at = polar(tipPt, ang, -(len * k) / 2);
      pose(body, at, ang, k, a, thick * k);
      pose(glowy, at, ang, k, a * 0.85, thick * 1.6 * k);
    },
    done: () => drop(body, glowy),
  };
};

/**
 * One needle LUNGE AT `at`: moon-glint wind-up on the caster, then the rapier's tip segment appears about half a card from the target
 * (angled), pulls back a little and LUNGES into the target's CENTRE with acceleration (ease-in; ghosts spaced wider near the hit; a thin
 * speed line behind the tip; a small pressure flash just before contact; dreamy mist ribbons flowing along the line), stops at the
 * centre with a hit-stop and a puncture star, mist swirling off the tip, then withdraws and fades. Resolves at contact.
 */
const thrust = async (ctx: VfxCtx, at: Pt, o: { size: number; dir: number; secs: number; weight: number; windup?: number; ang?: number; stop?: number }): Promise<void> => {
  const layer = ctx.layer;
  const me = ctx.from;
  const ang = o.ang ?? o.dir + 0.6;
  const d0 = 95 + 30 * o.weight;
  const tipAt = (d: number): Pt => polar(at, ang, -d);
  // wind-up: a moon glint gathers on her
  const wu = o.windup ?? 0.22;
  const g = lightGlow(layer, me, { ramp: GOLD_HEX, radius: 60 + 20 * o.weight, intensity: 0.9, soft: 0.7 });
  star(layer, me, 22 + 12 * o.weight, [0xe0d8f0, 0xffe3a0], wu, 0.4);
  await over(layer, wu, (t) => g.set(t, 0.7 + 0.4 * t));
  g.done();
  const tip = makeTip(layer, o.size);
  const ghosts = [0, 1, 2].map(() => makeTip(layer, o.size));
  const mists = [0, 1, 2].map(() => mistRibbon(layer, o.size * 0.95));
  const line = canvas(layer);
  const tipGlow = lightGlow(layer, tipAt(d0), { ramp: GOLD_HEX, radius: 36 + 10 * o.weight, intensity: 0.9, soft: 0.6, core: 0.6 });
  const nrm = ang + Math.PI / 2;
  // appear + pull back
  await over(layer, 0.1, (t) => {
    tip.set(tipAt(d0 + 14 * ease.out(t)), ang, Math.min(1, t * 3));
    mists.forEach((m, i) => m.set(polar(tipAt(d0 + 14 * t), ang, -o.size * 0.35 + (i - 1) * 8), ang + (i - 1) * 0.18, 0.7, 0.55 * t * (1 - 0.2 * i)));
  });
  // the lunge
  const ease2 = accelerate(2.4);
  let pressed = false;
  const total = d0 + 14;
  await over(layer, o.secs, (t) => {
    const d = total * (1 - ease2(t));
    const speed = clamp(t, 0, 1) ** 1.6;
    const p = tipAt(d);
    tip.set(p, ang, 1);
    tipGlow.move(p);
    tipGlow.set(0.4 + 0.6 * speed, 0.8 + 0.6 * speed);
    ghosts.forEach((gh, i) => gh.set(tipAt(d + (i + 1) * 14 * (0.4 + 2.6 * speed)), ang, 0.4 / (i + 1)));
    mists.forEach((m, i) => m.set(polar(p, ang, -o.size * (0.4 + 0.15 * i)), ang + (i - 1) * 0.12 * (1 - t), 0.8 + 0.5 * speed, 0.65 * (1 - 0.2 * i)));
    // speed line: thin, only behind the tip, growing
    line.g.clear();
    const len = 30 + o.size * 0.9 * speed;
    for (const [off, c, al] of [[-4, 0xe0d8f0, 0.45], [4, 0xffe3a0, 0.5], [0, 0xffffff, 0.8]] as const) {
      line.g.lineWidth = 1.2 + 1.4 * speed;
      line.g.strokeColor = col(c, al * (0.3 + 0.7 * speed));
      const a0 = polar(polar(p, ang, -o.size * 0.5), nrm, off);
      const a1 = polar(a0, ang, -len);
      line.g.moveTo(a0.x, a0.y);
      line.g.lineTo(a1.x, a1.y);
      line.g.stroke();
    }
    if (!pressed && t > 0.86) {
      pressed = true;
      void lightFlash(layer, polar(at, ang, -26), { ramp: GOLD_HEX, radius: 40 + 12 * o.weight, rays: 6, rayLen: 0.7, intensity: 1.2, secs: 0.12 }).play();
    }
  });
  line.g.clear();
  tip.set(at, ang, 1);
  tipGlow.move(at);
  tipGlow.set(1, 1.5);
  star(layer, at, 46 + 18 * o.weight, [0xffffff, 0xffe3a0], 0.18, ang);
  // hit-stop, then the burst
  await wait(layer, o.stop ?? 0.05);
  void lightFlash(layer, at, { ramp: GOLD_HEX, radius: Math.max(140, 115 * o.weight), rays: 10, rayLen: 0.9, intensity: 1.45, secs: 0.3 }).play();
  star(layer, at, 58 * o.weight + 20, [HOT, 0xf2b94a], 0.3, ang + Math.PI / 4, 0, 1);
  star(layer, at, 38 * o.weight + 12, [0xffffff, 0xe0d8f0], 0.24, ang - Math.PI / 4);
  jolt(layer, at, ang, o.weight);
  motes(layer, at, Math.round(4 + 3 * o.weight), [0xffe3a0, 0xf2b94a, 0xe0d8f0, 0xffffff], [70 * o.weight, 170 * o.weight], { angle: [ang - 1, ang + 1], life: [0.3, 0.55], size: [6, 1.5] });
  // withdraw + fade, mist swirling off the tip and dissolving
  void over(layer, 0.42, (t) => {
    const back = polar(at, ang, -38 * ease.out(t));
    tipGlow.set((1 - t) ** 1.5, 1.5 - 0.5 * t);
    tip.set(back, ang, (1 - t) ** 1.4);
    ghosts.forEach((gh) => gh.set(back, ang, 0));
    mists.forEach((m, i) => m.set(polar(at, ang + t * (2.2 + i), -10 + i * 6), ang + t * (3 + i) + i, 1 + 0.8 * t + 0.2 * i, 0.75 * (1 - t) ** 1.3));
  }).then(() => { tip.done(); ghosts.forEach((gh) => gh.done()); mists.forEach((m) => m.done()); line.done(); tipGlow.done(); });
};

// ---- dodge pieces ----

/** Moth-wing afterimage of a dodge: ghosts of the moth smear sideways from `at` along `dx`, then fade. */
const wingBlur = (layer: Layer, at: Pt, dx: number, secs: number): Promise<void> => {
  const ghosts = [0, 1, 2, 3].map(() => makeMoth(layer, 170, 0.35));
  return over(layer, secs, (t) => {
    ghosts.forEach((g, i) => {
      const k = (i + 1) / 4;
      const a = Math.min(1, t * 7) * (1 - t) ** 1.1 * (0.85 - 0.16 * i);
      g.set(shift(at, dx * k * ease.out(t), 4), 0, 0.95 + 0.1 * k, a, 0.6 + 0.4 * Math.cos(t * 16 + i));
    });
  }).then(() => ghosts.forEach((g) => g.done()));
};

/** A silver wisp swept through `at` along `dir` (the air she left, or the blow passing through). */
const wispSweep = (layer: Layer, at: Pt, dir: number, secs: number, size = 130, reach = 110): Promise<void> => {
  const w = duo(layer, "wisp", size, SILVER, 1);
  return over(layer, secs, (t) => {
    const k = ease.out(t);
    w.set(polar(at, dir, lerp(-reach, reach, k)), dir, 0.8 + 0.4 * t, Math.min(1, t * 5) * (1 - ease.in(t)) ** 1);
  }).then(() => w.done());
};

// ---- skills ----

/** Basic attack: a small quick needle jab AT the opposite hero. */
const basic = async (ctx: VfxCtx): Promise<void> => {
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    if (h.kind === "damage") await thrust(ctx, h.to, { size: 130, dir: angleOf(h.from, h.to), ang: -2.4, secs: 0.15, weight: 0.8, windup: 0.08 });
    ctx.onBeat?.(i);
    await wait(ctx.layer, 0.08);
  }
  await wait(ctx.layer, 0.06);
};

/** P Owl Eyes: the dodge (moth-wing afterimage + a side-step, a silver wisp where the blow was) then a quick counter-stab AT the attacker. */
const owlEyes = async (ctx: VfxCtx): Promise<void> => {
  const layer = ctx.layer;
  const me = ctx.from;
  const foe = ctx.to[0] ?? oppositeOf(ctx);
  const dir = angleOf(me, foe);
  const card = boardCardAt(layer, me);
  const g = lightGlow(layer, me, { ramp: SILVER_HEX, radius: 78, intensity: 0.7, soft: 0.8 });
  void wingBlur(layer, me, -78, 0.5);
  const base = card ? { x: card.position.x, y: card.position.y } : me;
  await over(layer, 0.4, (t) => {
    const side = Math.sin(Math.min(1, t * 1.15) * Math.PI) * 22;
    if (card?.isValid) card.setPosition(base.x - side, base.y);
    g.set(Math.sin(t * Math.PI) * 0.9, 1);
  });
  if (card?.isValid) card.setPosition(base.x, base.y);
  g.done();
  await thrust(ctx, foe, { size: 260, dir, ang: dir, secs: 0.15, weight: 1.15, windup: 0.06 });
  ctx.onBeat?.(0);
  await wait(layer, 0.3);
};

/** Q Needle Thrust: a gold glow gathers on her, then ONE big bright needle thrusts AT the opposite attacker. */
const needleThrust = async (ctx: VfxCtx): Promise<void> => {
  const layer = ctx.layer;
  const me = ctx.from;
  const foe = oppositeOf(ctx);
  const dir = angleOf(me, foe);
  // wind-up on her: silver moth-wings open over her card (the dodge she is answering), fading as the thrust starts
  const wings = makeMoth(layer, 190, 0.3, SILVER);
  void over(layer, 0.26, (t) => wings.set(shift(me, 0, 6), 0, 0.9 + 0.15 * t, Math.sin(t * Math.PI) * 0.8, 0.8 + 0.2 * Math.cos(t * 10))).then(() => wings.done());
  await thrust(ctx, foe, { size: 340, dir, ang: 0.05, secs: 0.24, weight: 1.7, windup: 0.18, stop: 0.09 });
  ctx.onBeat?.(0);
  await wait(layer, 0.22);
};

/** E Night Glide: she spins in place, moths and silver wisps wheel round her, the enemy blow (a wisp) cuts empty air through her slot. */
const nightGlide = async (ctx: VfxCtx): Promise<void> => {
  const layer = ctx.layer;
  const me = ctx.from;
  const foe = oppositeOf(ctx);
  const dir = angleOf(foe, me);
  const card = boardCardAt(layer, me);
  const moths = [0, 1, 2].map(() => makeMoth(layer, 112, 0.35));
  const wisps = [0, 1].map(() => duo(layer, "wisp", 140, SILVER, 1));
  const g = lightGlow(layer, me, { ramp: GOLD_HEX, radius: 86, intensity: 0.8, soft: 0.8 });
  const ring = (t: number): void => {
    const spin = ease.inOut(t) * Math.PI * 3;
    const open = Math.sin(Math.min(1, t) * Math.PI);
    moths.forEach((m, i) => {
      const a = spin + (i * Math.PI * 2) / 3;
      const p = polar(me, a, 78 * (0.7 + 0.5 * open));
      m.set(p, a, 0.8 + 0.1 * open, Math.min(1, t * 6) * (1 - ease.in(Math.max(0, (t - 0.75) / 0.25))), 0.6 + 0.4 * Math.cos(t * 30 + i));
    });
    wisps.forEach((w, i) => {
      const a = spin * 1.3 + i * Math.PI;
      w.set(polar(me, a, 44 + 14 * open), a + Math.PI / 2, 0.8, Math.min(1, t * 5) * (1 - ease.in(t)) * 0.9);
    });
    g.set(open * 0.9, 1);
  };
  void wispSweep(layer, me, dir, 0.4, 150, 130);
  await over(layer, 0.5, (t) => {
    ring(t);
    if (card?.isValid) card.angle = Math.sin(Math.min(1, t * 1.05) * Math.PI * 2) * 22;
  });
  if (card?.isValid) card.angle = 0;
  moths.forEach((m) => m.done());
  wisps.forEach((w) => w.done());
  g.done();
  ctx.onBeat?.(0);
  void lightFlash(layer, me, { ramp: GOLD_HEX, radius: 64, rays: 6, rayLen: 0.5, intensity: 0.8, secs: 0.24 }).play();
  await wait(layer, 0.3);
};

/** The sword mark of a basic-attack card (the R icon): a small upright sword, pale gold, drawn by code on the card at `p`. */
const swordMark = (g: ReturnType<typeof canvas>["g"], p: Pt, s: number, a: number): void => {
  g.clear();
  if (a <= 0) return;
  for (const [w, c, al] of [[7, 0x5a4a2c, 0.55], [4.5, 0xf2d890, 0.95], [1.8, 0xffffff, 1]] as const) {
    g.lineWidth = w * s;
    g.strokeColor = col(c, al * a);
    g.moveTo(p.x, p.y - 22 * s); g.lineTo(p.x, p.y + 12 * s);      // blade
    g.moveTo(p.x - 11 * s, p.y + 8 * s); g.lineTo(p.x + 11 * s, p.y + 8 * s);  // guard
    g.moveTo(p.x, p.y + 8 * s); g.lineTo(p.x, p.y + 20 * s);       // grip
    g.stroke();
  }
};

/**
 * A discarded basic-attack card (a card back with the sword mark) dropping straight down the lane axis to the centre between the two
 * cards, where it BURNS in gold mist: symmetric (no tilt, mirrored mist rising left and right, centred star).
 */
const burnCard = async (layer: Layer, from: Pt, to: Pt): Promise<void> => {
  const card = drawCardBack(layer, 64, from.x, from.y);
  const op = card.addComponent(UIOpacity);
  const mark = canvas(layer);
  const embers = [0, 1].map(() => mistRibbon(layer, 190));
  await over(layer, 0.5, (t) => {
    const k = ease.in(t);
    const p = { x: to.x, y: lerp(from.y, to.y, k) };
    card.setPosition(p.x, p.y);
    op.opacity = 255;
    swordMark(mark.g, p, 1, 1);
  });
  star(layer, to, 38, [0xfff0c8, 0xf2b94a], 0.26, 0);
  void lightFlash(layer, to, { ramp: GOLD_HEX, radius: 80, rays: 8, rayLen: 0.7, intensity: 1.1, secs: 0.3 }).play();
  for (const sx of [-1, 1]) motes(layer, to, 4, [0xffe3a0, 0xf2b94a, 0xfff6dc], [30, 110], { angle: [sx > 0 ? -0.5 : Math.PI - 0.5, sx > 0 ? 0.5 : Math.PI + 0.5], life: [0.4, 0.8], size: [6, 1.5] });
  await over(layer, 0.5, (t) => {
    const sc = 1 + 0.12 * t;
    if (card.isValid) { card.setScale(sc, sc); op.opacity = Math.round(255 * (1 - t) ** 1.5); card.setPosition(to.x, to.y + 14 * t); }
    swordMark(mark.g, { x: to.x, y: to.y + 14 * t }, sc, (1 - t) ** 1.5);
    embers.forEach((e, i) => {
      const sx = i ? 1 : -1;
      e.set({ x: to.x + sx * (30 + 60 * t), y: to.y + 20 + 50 * t }, sx > 0 ? 0.9 - 0.3 * t : Math.PI - 0.9 + 0.3 * t, 0.7 + 0.8 * t, 0.9 * (1 - t) ** 1.2, sx > 0 ? undefined : -(0.7 + 0.8 * t));
    });
  });
  if (card.isValid) card.destroy();
  mark.done();
  embers.forEach((e) => e.done());
};

/**
 * R Moonlit Ball (icon: sword-marked cards burning in a big swirl of golden mist with silver moths): first each discarded basic-attack card
 * (the engine burns them all as the R resolves; `meta.count` = how many forced attacks follow) flies out and burns in the vortex, one after
 * another; SYMMETRIC gold mist wings (mirrored about the lane axis) with mirrored silver moth pairs then breathe behind both cards while the forced attacks and the
 * counter-stabs play (they come as separate links after this one). The moon is only a very faint glow.
 */
const moonlitBall = async (ctx: VfxCtx): Promise<void> => {
  const layer = ctx.layer;
  const me = ctx.from;
  const foe = oppositeOf(ctx);
  const n = Math.max(1, ctx.meta?.count ?? 3);
  const mid = { x: (me.x + foe.x) / 2, y: (me.y + foe.y) / 2 };
  const ry = Math.hypot(me.x - foe.x, me.y - foe.y) / 2;
  // SYMMETRIC about the lane axis (the vertical line through both cards): two mirrored gold mist WINGS and mirrored silver moth pairs.
  const WING = [
    { dx: 135, dy: -70, ang: 0.55, w: 300 },
    { dx: 175, dy: 10, ang: 0.95, w: 330 },
    { dx: 150, dy: 95, ang: 1.3, w: 290 },
  ];
  const wings = WING.flatMap((w) => [-1, 1].map((sx) => ({ w, sx, r: mistRibbon(layer, w.w) })));
  // spec art/style-test/heroes/noctua/vfx/concept2/r-symmetric.png: a big moth-wing pair rises from HER card (owl-eye spots on each wing),
  // moth pairs hover at the sides of her card (positions relative to her card, mirrored)
  const big = makeMoth(layer, 300, 0.9, MOTH_GOLD, new Color(255, 190, 90, 255));
  const eyes = canvas(layer);
  const MOTH = [{ dx: 125, dy: me.y - mid.y + 5 }, { dx: 105, dy: me.y - mid.y + 100 }, { dx: 140, dy: me.y - mid.y - 95 }];
  const pairs = MOTH.flatMap((m) => [-1, 1].map((sx) => ({ m, sx, mo: makeMoth(layer, 66, 0.4, SILVER) })));
  const moon = lightGlow(layer, mid, { ramp: SILVER_HEX, radius: ry * 1.4, intensity: 0.22, soft: 0.95 });
  const gold = lightGlow(layer, mid, { ramp: GOLD_HEX, radius: ry * 1.2, intensity: 0.45, soft: 0.9 });
  const secs = 3.5 + 8.5 * n;
  // one burn per forced attack: setAttackedHook (below) plays one while burns are left
  burnsLeft = 99; // R is on: the hook burns one card before EVERY forced attack until the wings fold (cleanup sets 0)
  burnMid = mid;
  const vortex = over(layer, secs, (t) => {
    const grow = ease.out(Math.min(1, t / 0.12));
    const out = ease.in(Math.max(0, (t - 0.9) / 0.1));
    const on = grow * (1 - out);
    const breath = 0.5 + 0.5 * Math.sin(t * secs * 2.4);
    // the wings OPEN as they rise (grow), then breathe in and out, mirrored exactly
    wings.forEach(({ w, sx, r }, i) => {
      const lift = 40 * (1 - grow) - 14 * breath;
      const at = { x: mid.x + sx * w.dx * (0.7 + 0.3 * grow + 0.06 * breath), y: mid.y + w.dy + 40 - lift };
      const rad = sx > 0 ? w.ang : Math.PI - w.ang;
      const sc = 0.9 + 0.18 * breath + 0.5 * out;
      r.set(at, rad, sc, (0.35 + 0.3 * breath) * on, sx > 0 ? undefined : -sc);
    });
    // the big moth wings OPEN from her card (0.4 s), breathe, then FOLD at the end; owl-eye spots mirrored on each wing
    const open = ease.out(Math.min(1, t * secs / 0.4)) * (1 - out);
    const wingAt = { x: me.x, y: me.y + 80 };
    big.set(wingAt, 0, 0.95 + 0.05 * breath, 0.55 * on, 0.25 + 0.75 * open);
    eyes.g.clear();
    for (const sx of [-1, 1]) {
      const c = { x: wingAt.x + sx * 74 * (0.3 + 0.7 * open), y: wingAt.y + 14 };
      for (const [r, col2, al] of [[20, 0x5a3a14, 0.5], [16, 0xf2b94a, 0.8], [10, 0x2b1a2e, 0.8], [4, 0xfff0c8, 0.9]] as const) {
        eyes.g.fillColor = col(col2, al * on * open);
        eyes.g.circle(c.x, c.y, r * (0.5 + 0.5 * open));
        eyes.g.fill();
      }
    }
    pairs.forEach(({ m, sx, mo }, i) => {
      const bob = 8 * Math.sin(t * secs * 3 + i);
      const at = { x: me.x + sx * (m.dx + 10 * breath + 120 * out), y: me.y + (m.dy - (me.y - mid.y)) + (me.y - mid.y) * 0 + bob };
      mo.set(at, sx > 0 ? -0.35 : 0.35, 0.85, 0.85 * on, 0.55 + 0.45 * Math.abs(Math.cos(t * secs * 11)));
    });
    moon.set(on * (0.7 + 0.3 * breath), 1);
    gold.set(on * (0.65 + 0.3 * breath), 1 + 0.04 * breath);
    if (Math.random() < 0.2 * on) {
      const y = mid.y + (hash(Math.floor(t * 90), 7) - 0.5) * ry * 2;
      const x = 90 + hash(Math.floor(t * 90), 3) * 90;
      for (const sx of [-1, 1]) motes(layer, { x: mid.x + sx * x, y }, 1, [0xffe3a0, 0xe0d8f0], [8, 26], { life: [0.4, 0.7], size: [5, 1] });
    }
  }).then(() => {
    burnsLeft = 0;
    wings.forEach(({ r }) => r.done());
    pairs.forEach(({ mo }) => mo.done());
    big.done();
    eyes.done();
    moon.done();
    gold.done();
  });
  void vortex;
  await wait(layer, 0.7);
  ctx.onBeat?.(0);
};

/** Burns left in the running R, and the vortex centre they burn in (read by the attacked hook). */
let burnsLeft = 0;
let burnMid: Pt = { x: 0, y: 0 };

defineVariant("noctua-vc", "noctua", "Bướm đêm: kim vàng, né cánh bạc, vũ hội dưới trăng (concept, kit 02/12)", () => {
  defineReactions({ "noctua.p": "noctua_p" });
  preload([S("tip"), S("mist"), S("moth"), S("wisp"), "vfx/malus/glowg"]);
  // R: before each forced attack on her, one discarded attack card flies from the attacker's hand side and burns in the vortex.
  setAttackedHook("noctua", async (layer, attacker, target) => {
    if (burnsLeft <= 0) return;
    burnsLeft--;
    await burnCard(layer, shift(attacker, 0, 150), { x: (attacker.x + target.x) / 2, y: (attacker.y + target.y) / 2 });
    await wait(layer, 0.3);
  });
  registerSkillVfx(basicKey("noctua"), basic, "Đánh thường");
  registerSkillVfx(skillKey("noctua", "p"), owlEyes, "Owl Eyes (P)");
  registerSkillVfx(skillKey("noctua", "q"), needleThrust, "Needle Thrust (Q)");
  registerSkillVfx(skillKey("noctua", "e"), nightGlide, "Night Glide (E)");
  registerSkillVfx(skillKey("noctua", "r"), moonlitBall, "Moonlit Ball (R)");
});
