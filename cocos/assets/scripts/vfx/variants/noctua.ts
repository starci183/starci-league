// Variant "noctua" (owner 2026-12-04 flow, art/noctua/vfx): painted sprite sheets, code only moves, scales, rotates, fades and repeats them.
// Sheets (resources/vfx/noctua/): e-1 (light: silk wisp strip, golden moths, enemy slash crescent, card afterimage glow, under-glow, sparkles),
// r-1 (light: moon, ONE moth wing, fire-burst strip, moths, dust ring, embers) and r-2 (solid: one attack card, the card-burn strip).
// Noctua is a melee FIGHTER (Đấu sĩ): she and her skills only touch the enemy OPPOSITE her; nothing travels from her card.
// E Night Glide: the enemy slash cuts empty air, her card glides sideways leaving card-shaped afterimages, a silk wisp strip twirls round
// her like a skirt, golden moths spiral off. R Moonlit Ball: the moon rises from the river between the two cards, two mirrored moth wings open
// behind her card, the enemy's attack cards fan out above the opposite foe; before each forced attack one card burns (golden fire) and its moths
// flutter back to her. basic, P and Q are minimal stand-ins until their kits land. Keys: basic, P, Q, E, R (+ the noctua_p reaction).
import { basicKey, registerSkillVfx, setAttackedHook, skillKey } from "../registry";
import { defineReactions } from "../reactions";
import { boardCardAt } from "../swap";
import type { Pt, VfxCtx } from "../types";
import { defineVariant } from "./index";
import { clamp, drop, ease, hash, lerp, mix, over, polar, pose, shift, smooth, TAU, wait, type Layer, type Piece } from "./sheetkit";
import { makeKit } from "./sheetkit";
import "../scenarios/noctua";

const KIT = makeKit("vfx/noctua", ["basic", "q", "p", "e", "r"]);
const { W, spr, bits, strip, centreOf, hopsOf, jolt: joltCard } = KIT;

/** The unit the skill aims at: the engine's target (ctx.to, read live through centreOf by the callers); only when the engine gives none (a self skill) the foe slot in her lane. */
const oppositeOf = (ctx: VfxCtx): Pt => {
  const t = ctx.to.find((p) => Math.hypot(p.x - ctx.from.x, p.y - ctx.from.y) > 20);
  if (t) return t;
  const i = ctx.rows.ally.findIndex((p) => Math.abs(p.x - ctx.from.x) < 4 && Math.abs(p.y - ctx.from.y) < 4);
  return (i >= 0 ? ctx.rows.foe[i] : undefined) ?? ctx.from;
};

/** The node under the cards (match.ts "fx-under", inside the board); the fx layer itself where there is none. */
const underOf = (layer: Layer): Layer => layer.parent?.getChildByName("board")?.getChildByName("fx-under") ?? layer.parent?.getChildByName("fx-under") ?? layer;

/** 0 -> 1 -> 0 hump over [a, b]. */
const hump = (s: number, a: number, b: number): number => Math.sin(Math.PI * clamp((s - a) / (b - a), 0, 1));
/** Wing flap: the moth's width scale, 0.5..1. */
const flap = (phase: number): number => 0.5 + 0.5 * Math.abs(Math.cos(phase));
/** Hides a piece far off the board. */
const hide = (p: Piece): void => pose(p, { x: 0, y: -4000 }, 0, 1, 0);

// ---- E Night Glide ----

/** Her card glides sideways by 0.35 W (ease out), then back; every piece is centred on the real card centre. */
const nightGlide = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const c = centreOf(ctx, ctx.from);
  const foe = oppositeOf(ctx);
  const up = foe.y >= c.y ? 1 : -1; // toward the enemy row
  const side = c.x > 0 ? -1 : 1; // glide toward the middle of the board
  const card = boardCardAt(layer, ctx.from);
  const base = card ? { x: card.position.x, y: card.position.y } : c;
  const SLIDE = 0.35 * W;
  const SECS = 1.25;

  const glow = spr(layer, "e", "glow");
  const wisps = [0, 1, 2].map((i) => spr(layer, "e", "wisp", i));
  const slash = spr(layer, "e", "slash");
  const slashGhost = [0, 1].map(() => spr(layer, "e", "slash"));
  const afters = [0, 1].map(() => spr(layer, "e", "after"));
  const MOTHS = 5;
  const moths = Array.from({ length: MOTHS }, (_, i) => spr(layer, "e", "moth", i % 6));
  const all = [glow, ...wisps, slash, ...slashGhost, ...afters, ...moths];

  let beat = false;
  let sparked = false;
  await over(layer, SECS, (t) => {
    const s = t * SECS;
    // soft gold under-glow, under the card
    pose(glow, shift(c, 0, -0.42 * W), 0, 1.2 + 0.3 * s, hump(s, 0.0, 1.2) ** 0.6);
    // the silk wisps crossfade 1 -> 3 and grow while twirling round the card like a skirt
    const pos = clamp((s - 0.02) / 0.36, 0, 1) * 2;
    const grow = 0.7 + 0.45 * ease.out(clamp((s - 0.02) / 0.45, 0, 1));
    const spin = -side * Math.sin(clamp(s / 1.2, 0, 1) * Math.PI) * 0.55;
    wisps.forEach((p, i) => {
      let a = clamp(1 - Math.abs(pos - i), 0, 1);
      if (i === 2) a = Math.max(a, clamp(pos - 1, 0, 1)) * (1 - smooth(s, 0.85, 1.25));
      pose(p, shift(c, 0, 0.12 * W), spin, grow * 1.05, a);
    });
    // the enemy slash cuts down through her spot (empty air) and fades
    const k = ease.in(clamp((s - 0.1) / 0.28, 0, 1));
    const sl = (kk: number, a: number, p: Piece): void => pose(p, shift(c, -side * 0.12 * W, up * (0.95 - 1.9 * kk) * W), -1.25 + (up < 0 ? Math.PI : 0), 1.4, a);
    const sa = smooth(s, 0.1, 0.18) * (1 - smooth(s, 0.36, 0.62));
    sl(k, Math.min(1, sa * 1.3), slash);
    slashGhost.forEach((g, i) => sl(Math.max(0, k - 0.12 * (i + 1)), sa * 0.35 / (i + 1), g));
    // the card glides sideways, afterimage glows stay at the old spot
    const g = ease.out(clamp((s - 0.3) / 0.3, 0, 1)) * (1 - ease.inOut(clamp((s - 0.75) / 0.35, 0, 1)));
    if (card?.isValid) card.setPosition(base.x + side * SLIDE * g, base.y);
    pose(afters[0], c, 0, 1.0, 0.95 * smooth(s, 0.3, 0.36) * (1 - smooth(s, 0.5, 1.0)));
    pose(afters[1], shift(c, side * SLIDE * 0.5, 0), 0, 1.0, 0.6 * smooth(s, 0.36, 0.42) * (1 - smooth(s, 0.5, 0.85)));
    // golden moths spiral up and off the card
    moths.forEach((m, i) => {
      const d = 0.2 + 0.07 * i;
      const kk = clamp((s - d) / 0.85, 0, 1);
      const a = i * (TAU / MOTHS) + (i % 2 ? 1 : -1) * kk * TAU * 0.7;
      const r = (0.3 + 1.2 * kk) * W;
      const at = { x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r * 0.55 + up * (0.15 + 1.5 * kk) * W };
      const ms = 1.3 + 0.3 * hash(i, 4);
      pose(m, at, Math.sin(kk * 14 + i * 2) * 0.5, ms, smooth(kk, 0, 0.12) * (1 - smooth(kk, 0.6, 1)), ms);
      m.node.setScale(ms * flap(kk * 34 + i * 2), ms);
    });
    if (!beat && s >= 0.34) {
      beat = true;
      ctx.onBeat?.(0);
    }
    if (!sparked && s >= 0.3) {
      sparked = true;
      void bits(layer, "e", c, 9, { item: "spark", cone: TAU, speed: 130, life: 0.6, gravity: -25, radius: 0.35 * W, size: 1.1, delay: 0.25 });
    }
  });
  if (card?.isValid) card.setPosition(base.x, base.y);
  drop(...all);
};

// ---- R Moonlit Ball ----

/** The running R: persistent pieces, the fan of attack cards, how many burns are still due. */
interface Ball {
  me: Pt;
  foe: Pt;
  mid: Pt;
  away: number;
  layer: Layer;
  clock: number;
  closeAt: number;
  dead: boolean;
  burnsLeft: number;
  fan: { at: Pt; rot: number; piece: Piece; gone: boolean; start: Pt; delay: number }[];
}
let ball: Ball | null = null;

/** Left wing (v6 repaint, violet-gold with eye spots): its root (the point where both lobes join) sits at (0.955, 0.621) of the piece, tips to the left. */
const WING_ROOT = { x: 0.955 - 0.5, y: -(0.621 - 0.5) };

const moonlitBall = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const me = centreOf(ctx, ctx.from);
  const foe = centreOf(ctx, oppositeOf(ctx));
  const under = underOf(layer);
  const mid = { x: (me.x + foe.x) / 2, y: (me.y + foe.y) / 2 };
  const away = foe.y >= me.y ? 1 : -1; // from the river toward the enemy's back row
  // forced attacks: match-fx's meta.count (attack links aimed at her) when it counts them; else the engine's damage hops of this R link (one noctua.p counter-stab per forced attack)
  const n = Math.max(1, ctx.meta?.count ?? 0, hopsOf(ctx).filter((h) => h.kind === "damage").length);
  const shown = Math.min(6, n);
  // the fan of enemy attack cards: out of the enemy HAND zone, hovering just above the opposite foe
  const hand = ctx.anchors.handFoe;
  const c0 = { x: foe.x, y: foe.y + away * 1.5 * W };
  const step = Math.min(0.62 * W, (2.5 * W) / shown);
  const fan = Array.from({ length: shown }, (_, i) => {
    const u = shown === 1 ? 0 : (i - (shown - 1) / 2) / ((shown - 1) / 2);
    return {
      at: { x: clamp(c0.x + (i - (shown - 1) / 2) * step, -440, 440), y: c0.y + away * 0.1 * W * (1 - u * u) },
      rot: -u * 0.3 * away,
      piece: spr(layer, "r", "card"),
      gone: false,
      start: { x: hand.x + (i - (shown - 1) / 2) * 16, y: hand.y },
      delay: 0.5 + 0.09 * i,
    };
  });
  const b: Ball = { me, foe, mid, away, layer, clock: 0, closeAt: -1, dead: false, burnsLeft: n, fan };
  if (ball) ball.closeAt = ball.clock; // a previous R still lingering folds away
  ball = b;

  const moon = spr(under, "r", "moon");
  const moonHalo = spr(under, "r", "moon");
  const wingL = spr(layer, "r", "wing");
  const wingR = spr(layer, "r", "wing");
  const ring = spr(under, "r", "ring");
  const bloom = spr(layer, "r", "ring");
  const MOTHS = 6;
  const moths = Array.from({ length: MOTHS }, (_, i) => spr(layer, "r", "moth", i % 6));
  const solid = [moon, moonHalo, wingL, wingR, ring, bloom, ...moths];

  /** A wing posed by its root: opens from folded (tip up) to spread, scaled, mirrored for the right one. */
  const wingPose = (p: Piece, mirror: number, open: number, sc: number, a: number): void => {
    const fold = (1 - open) * 1.25 + 0.22 * open; // radians the tip is swung up (v6 wing: its upper lobe stays raised when open, like fx-r.png)
    const cx = (-WING_ROOT.x * p.w) * sc * mirror;
    const cy = (-WING_ROOT.y * p.h) * sc;
    const rad = -mirror * fold; // the left wing swings CW (negative), the right one CCW
    const off = { x: cx * Math.cos(rad) - cy * Math.sin(rad), y: cx * Math.sin(rad) + cy * Math.cos(rad) };
    pose(p, { x: me.x + off.x, y: me.y + off.y }, rad, sc * mirror, a, sc);
  };

  const frame = (c: number): void => {
    b.clock = c;
    const off = b.closeAt >= 0 ? ease.inOut(clamp((c - b.closeAt) / 0.8, 0, 1)) : 0;
    const hold = lerp(1, 0.55, smooth(c, 1.9, 2.7)); // strong while the ball opens, faint while the burns play
    const live = 1 - off;
    // (1) the moon rises from the river
    const mi = ease.out(clamp(c / 0.7, 0, 1));
    const pulse = 1 + 0.1 * hump(c, 1.1, 1.8);
    pose(moon, { x: mid.x, y: mid.y - (1 - mi) * 0.35 * W }, 0, (0.6 + 0.4 * mi) * 1.05 * pulse, mi * live * hold);
    pose(moonHalo, { x: mid.x, y: mid.y - (1 - mi) * 0.35 * W }, 0, (0.6 + 0.4 * mi) * 1.25 * pulse, mi * live * hold * 0.28 * hump(c, 0.2, 2.2));
    // (2) two mirrored moth wings open from behind her card, breathe once, fold and fade at the end
    const open = ease.out(clamp((c - 0.3) / 0.55, 0, 1)) * (1 - off * 0.9);
    const breath = 1 + 0.06 * hump(c, 0.9, 2.0);
    // v6: the repainted violet-gold wings at their mockup size (each ~2.1 W wide), fuller alpha (the v5 wash was a 4.6 W cream ghost)
    const wa = clamp((c - 0.3) / 0.3, 0, 1) * live * lerp(0.9, 0.55, smooth(c, 1.9, 2.7));
    wingPose(wingL, 1, open, 1.15 * breath * (0.7 + 0.3 * open), wa);
    wingPose(wingR, -1, open, 1.15 * breath * (0.7 + 0.3 * open), wa);
    // the dust ring round her card (dances: a slow breath), under the cards
    const ra = smooth(c, 0.6, 1.2) * live * hold * 0.85;
    pose(ring, shift(me, 0, -0.05 * W), 0, 1.0 + 0.03 * Math.sin(c * 2.4), ra);
    // the HIT: one bloom of the ring from her card centre
    const bl = clamp((c - 1.15) / 0.7, 0, 1);
    pose(bloom, me, 0, 0.5 + 0.9 * ease.out(bl), 0.7 * Math.sin(Math.PI * bl) ** 1.5 * live);
    // (4) golden moths dance round her card
    moths.forEach((m, i) => {
      const a = c * 0.9 + (i * TAU) / MOTHS + 0.6 * Math.sin(c * 1.3 + i);
      const rr = (0.85 + 0.25 * Math.sin(c * 1.7 + i * 2)) * W;
      const at = { x: me.x + Math.cos(a) * rr * 1.1, y: me.y + Math.sin(a) * rr * 0.75 + 0.1 * W };
      const sc = 1.3 + 0.3 * hash(i, 3);
      const al = smooth(c, 0.8 + 0.08 * i, 1.1 + 0.08 * i) * live * hold;
      pose(m, at, -Math.cos(a) * 0.35 + Math.sin(c * 9 + i) * 0.15, sc, al);
      m.node.setScale(sc * flap(c * 21 + i * 2.3), sc);
    });
    // (3) the attack cards come out of the enemy hand zone in a fan, flying toward the space above the opposite foe
    fan.forEach((f, i) => {
      if (f.gone) return hide(f.piece);
      const k = ease.out(clamp((c - f.delay) / 0.55, 0, 1));
      const bob = k >= 1 ? 3 * Math.sin(c * 2 + i) : 0;
      const sc = 0.4 + 1.3 * ease.out(clamp((c - f.delay) / 0.45, 0, 1));
      const at = mix(f.start, f.at, k);
      pose(f.piece, { x: at.x, y: at.y + bob }, f.rot * k + (1 - k) * 0.5 * away, sc, smooth(c, f.delay, f.delay + 0.08) * (1 - off));
    });
  };

  void (async () => {
    // persistent loop: runs until R folds (after the last burn) or the failsafe closes it
    const failsafe = 3 + 4.5 * n;
    while (!b.dead) {
      const base0 = b.clock;
      await over(layer, 0.2, (t) => frame(base0 + t * 0.2));
      if (b.closeAt < 0 && b.clock > failsafe) b.closeAt = b.clock;
      if (b.closeAt >= 0 && b.clock > b.closeAt + 0.85) b.dead = true;
    }
    drop(...solid, ...fan.map((f) => f.piece));
    if (ball === b) ball = null;
  })();
  // the intro: moon, wings, fan, moths and bloom play ~2 s; the hit lands as the ball is fully open
  await wait(layer, 1.3);
  ctx.onBeat?.(0);
  await wait(layer, 0.8);
};

/** One attack card burns (the r-2 burn strip with the r-1 fire burst on top) and its embers rise, then the attack plays. Nothing travels to Noctua
 * (v5: the R text only spends the cards; the forced attacks are the foe's own basic VFX). */
const burnOne = async (b: Ball): Promise<void> => {
  const { layer } = b;
  const i = b.fan.findIndex((f) => !f.gone);
  const f = i >= 0 ? b.fan[i] : null;
  const at = f ? f.at : { x: b.foe.x, y: b.foe.y + b.away * 1.5 * W };
  const rot = f ? f.rot : 0;
  if (f) f.gone = true;
  const burn = [0, 1, 2, 3].map((k) => spr(layer, "r", "burn", k));
  const fire = [0, 1, 2, 3].map((k) => spr(layer, "r", "burst", k));
  const embers = Array.from({ length: 5 }, (_, k) => spr(layer, "r", "ember", k % 6));
  const seed = Math.random() * 50;
  const SECS = 0.95;
  await over(layer, SECS, (t) => {
    const s = t * SECS;
    // burn strip crossfade stage 1 -> 4 (the card is already there: stage 1 equals the card)
    const pos = clamp(s / 0.7, 0, 1) * 3;
    burn.forEach((p, k) => {
      let a = clamp(1 - Math.abs(pos - k), 0, 1);
      if (k === 3) a = Math.max(a, clamp(pos - 2, 0, 1)) * (1 - smooth(s, 0.7, 0.95));
      if (k === 0) a = Math.max(a, 1 - clamp(s / 0.06, 0, 1));
      pose(p, { x: at.x, y: at.y + 2 * s * W * 0.2 }, rot * (1 - 0.4 * s), 1, a);
    });
    // the golden fire on top (additive): crossfade 1 -> 4, peak in the middle
    const fp = clamp((s - 0.04) / 0.62, 0, 1) * 3;
    fire.forEach((p, k) => {
      const a = clamp(1 - Math.abs(fp - k), 0, 1) * smooth(s, 0.04, 0.1) * (1 - smooth(s, 0.65, 0.95));
      pose(p, shift(at, 0, 0.12 * W), rot * 0.5, 0.75 + 0.55 * ease.out(clamp(s / 0.5, 0, 1)), a * 0.95);
    });
    // a few embers rise from the burning card (they stay over it)
    embers.forEach((e, k) => {
      const kk = clamp((s - 0.1 - 0.04 * k) / 0.6, 0, 1);
      const a = (k / 5) * TAU + seed;
      pose(e, polar(shift(at, 0, 0.1 * W), a, 0.25 * W + 0.5 * W * kk), a, 1, smooth(kk, 0, 0.15) * (1 - smooth(kk, 0.5, 1)));
    });
  });
  drop(...burn, ...fire, ...embers);
  b.burnsLeft--;
  if (b.burnsLeft <= 0 && b.closeAt < 0) b.closeAt = b.clock;
};

// ---- basic and Q: the needle lunges straight into the target's current card centre ----

interface Strike {
  skill: "basic" | "q";
  item: "tip" | "long";
  /** Needle heading toward the target for a caster standing below it (rad); mirrored when she stands above. */
  ang: number;
  /** Distance (units) of the needle tip from the target centre when it starts, and how far it pulls back first. */
  start: number;
  pull: number;
  lunge: number;
  stop: number;
  star: number;
  jolt: number;
  sparks: number;
  ring: boolean;
  /** Thickness scale of the painted needle (the bare piece is a hair on the board). */
  thick: number;
  /** Size multiplier of the moonlight aura (sheath, trail, burst) around the needle; 1 = base. */
  aura: number;
  /** Thickness of the painted needle piece itself when it differs from `thick` (the aura keeps `thick`). */
  blade?: number;
}

/** One needle strike at `hop.to`: appear, pull back, accelerate in with ghosts, pressure flash, hit-stop, star strip, jolt, sparks, soft fade. */
const strike = async (ctx: VfxCtx, i: number, to: Pt, o: Strike): Promise<void> => {
  const { layer } = ctx;
  const c = centreOf(ctx, to);
  const me = centreOf(ctx, ctx.from);
  const up = c.y >= me.y ? 1 : -1; // the target lies away from her
  const ang = up > 0 ? o.ang : -o.ang;
  const dir = { x: Math.cos(ang), y: Math.sin(ang) };
  // v5 draw order = creation order: the moonlight aura (sheaths, trails, streak, curls) first, the ghosts, then the bright needle on top,
  // then the star flash and ring. No additive hot copies (cores stay gold like the mockup, never white).
  const sheath = spr(layer, o.skill, "sheath");
  const sheath2 = spr(layer, o.skill, "sheath");
  const sheath3 = spr(layer, o.skill, "sheath");
  const trails = [0, 1].map(() => spr(layer, o.skill, "trail2"));
  const trailThin = spr(layer, o.skill, "trail3");
  const trailSoft = spr(layer, o.skill, "trail1");
  const streak = o.skill === "basic" ? spr(layer, "basic", "streak", 1) : null;
  const curls = o.skill === "q" ? [0, 1].map((k) => spr(layer, "q", "wisp", k)) : [];
  const ghosts = [0, 1, 2].map(() => spr(layer, o.skill, o.item));
  const needle = spr(layer, o.skill, o.item);
  const flash = spr(layer, o.skill, "star", 0);
  const ring = o.ring ? spr(layer, "q", "ring") : null;
  const len = needle.w;
  const tipAt = (d: number): Pt => ({ x: c.x - dir.x * d, y: c.y - dir.y * d });
  const place = (p: Piece, d: number, a: number, thick = o.thick): void => pose(p, { x: tipAt(d).x - dir.x * len * 0.5, y: tipAt(d).y - dir.y * len * 0.5 }, ang, 1, a, thick);
  /** The sheath rides the needle; a trail piece trails it with its bright point end just past the needle tip. */
  const aura = (d: number, a: number, speed: number, tr: Piece = trailSoft): void => {
    place(sheath, d, a, o.thick * 1.6 * o.aura);
    place(sheath2, d, a * 0.8, o.thick * 1.0 * o.aura);
    if (o.aura > 1) place(sheath3, d, a * 0.9, o.thick * 0.7 * o.aura);
    const back = tr.w / 2 - 0.05 * W;
    pose(tr, { x: tipAt(d).x - dir.x * back, y: tipAt(d).y - dir.y * back }, ang, 1, a * (0.5 + 0.5 * speed), 1.5 * o.aura);
  };
  let shed = 0;
  const shedAlong = (d: number, t: number): void => {
    const k = Math.floor(t * 9);
    if (k <= shed) return;
    shed = k;
    const at = { x: tipAt(d).x - dir.x * len * hash(k, 3), y: tipAt(d).y - dir.y * len * hash(k, 3) };
    void bits(layer, o.skill, at, 2, { item: k % 2 ? "mote" : "dust", cone: TAU, speed: 45, life: 0.45, gravity: -15, radius: 4, size: 1 });
  };
  // Noctua's energy wraps the blade (owner rule "props carry the hero's energy"): a moonlight sheath on it, a moonlight trail behind,
  // a moth-dust burst at contact, motes and gold dust shed along the path. The needle stays the bright core (created after the aura).
  const d0 = o.start + o.pull;
  const trail = (d: number, a: number, speed: number): void => {
    if (streak) {
      const back = len * 0.75 + streak.w / 2;
      pose(streak, { x: tipAt(d).x - dir.x * back, y: tipAt(d).y - dir.y * back }, ang, 0.7 + 0.5 * speed, a * (0.35 + 0.65 * speed));
    }
    curls.forEach((cu, k) => {
      const back = len * (0.45 + 0.2 * k);
      pose(cu, { x: tipAt(d).x - dir.x * back + (k ? 6 : -6), y: tipAt(d).y - dir.y * back }, ang + (k ? 0.1 : -0.1), 0.6 + 0.3 * speed, a * 0.55);
    });
  };
  // appear a little off, pull back
  await over(layer, 0.14, (t) => {
    const d = o.start + o.pull * ease.out(t);
    place(needle, d, smooth(t, 0, 0.5), o.blade ?? o.thick);
    trail(d, smooth(t, 0, 0.5), 0.1);
    aura(d, smooth(t, 0, 0.5), 0.1, trailSoft);
  });
  // the lunge, with acceleration
  let pressed = false;
  await over(layer, o.lunge, (t) => {
    const u = t ** 2.4;
    const d = d0 * (1 - u);
    const speed = clamp(t, 0, 1) ** 1.5;
    place(needle, d, 1, o.blade ?? o.thick);
    ghosts.forEach((g, k) => place(g, d + (k + 1) * 0.05 * W * (0.4 + 2.6 * speed), 0.45 / (k + 1), o.blade ?? o.thick));
    trail(d, 1, speed);
    aura(d, 1, speed, trailThin);
    trails.forEach((tr, k) => {
      const dd = d + (k + 1) * 0.12 * W * (0.4 + 2 * speed);
      const back = tr.w / 2 - 0.05 * W;
      pose(tr, { x: tipAt(dd).x - dir.x * back, y: tipAt(dd).y - dir.y * back }, ang, 1, 0.8 * speed / (k + 1));
    });
    shedAlong(d, t);
    if (t > 0.86) {
      pressed = true;
      pose(flash, tipAt(d), 0, o.star * 0.5, 0.8 * ((t - 0.86) / 0.14));
    }
  });
  void pressed;
  place(needle, 0, 1, o.blade ?? o.thick);
  trail(0, 1, 1);
  ghosts.forEach((g) => hide(g));
  trails.forEach((tr) => hide(tr));
  aura(0, 1, 1, trailThin);
  pose(flash, c, 0, o.star * 0.6, 1);
  await wait(layer, o.stop); // hit-stop
  ctx.onBeat?.(i);
  void strip(layer, o.skill, "burst", c, { scale: 1.25 * o.aura, secs: 0.55, hot: 0 });
  void strip(layer, o.skill, "star", c, { scale: o.star, secs: o.skill === "q" ? 0.6 : 0.45, hot: 0 });
  void strip(layer, o.skill, "star", c, { scale: o.star * 0.55, secs: 0.3, hot: 0 });
  void bits(layer, o.skill, c, o.sparks, { item: "spark", cone: TAU, speed: 150, life: 0.45, gravity: 40, radius: 8, size: 0.9 });
  joltCard(layer, to, o.jolt, ang);
  if (ring) void over(layer, 0.32, (t) => pose(ring, c, 0, 0.6 + 1.1 * ease.out(t), 1 - t));
  void over(layer, 0.5, (t) => {
    // the wisps swirl off the tip, the needle slides back a little and fades
    const f = ease.out(t);
    place(needle, 0.3 * W * f, (1 - t) ** 1.3, o.blade ?? o.thick);
    aura(0.3 * W * f, (1 - t) ** 1.5, 0.6, trailSoft);
    if (streak) trail(0.3 * W * f, (1 - t) ** 1.5, 0.8);
    curls.forEach((cu, k) => pose(cu, polar(c, ang + (k ? 1 : -1) * (0.9 + 2.6 * t), 0.3 * W + 0.7 * W * f), ang + (k ? 1 : -1) * (1.3 + 3 * t), 0.7 + 0.5 * t, 0.8 * (1 - t) ** 1.2));
    pose(flash, c, 0, o.star * (0.6 + 0.3 * t), 1 - smooth(t, 0, 0.3));
  }).then(() => drop(needle, ...ghosts, sheath, sheath2, sheath3, ...trails, trailThin, trailSoft, flash, ...(streak ? [streak] : []), ...curls, ...(ring ? [ring] : [])));
  await wait(layer, 0.2);
};

const BASIC: Strike = { skill: "basic", item: "tip", ang: Math.PI / 2, start: 0.5 * W, pull: 0.14 * W, lunge: 0.2, stop: 0.07, star: 2.2, jolt: 6, sparks: 12, ring: false, thick: 2.6, aura: 1.6 };
const Q: Strike = { skill: "q", item: "long", ang: (55 * Math.PI) / 180, start: 0.9 * W, pull: 0.2 * W, lunge: 0.26, stop: 0.12, star: 1.55, jolt: 12, sparks: 12, ring: true, thick: 2.0, aura: 1, blade: 1.15 }; // v5: q "long" = the painted TIP of light (front third + fading streak), 1.4 W

/**
 * Q Needle Thrust makes the NEXT counter-stab heavier (kit text): the stance arms it, and the Owl Eyes counter-stab that follows plays the big Q
 * needle (diagonal tip of light, big star) instead of the small sting. Stale after 10 s (a Q whose attack never resolved).
 */
let qArmedAt = -1;

/** Q without a damage hop (it is a stance: its bonus rides the counter-stab): the needle is READIED on her own card, a sheathed blade rising to point at the enemy row, then it fades. Nothing is struck. */
const readyStance = async (ctx: VfxCtx, o: Strike): Promise<void> => {
  const { layer } = ctx;
  const c = centreOf(ctx, ctx.from);
  const up = (ctx.rows.foe[0]?.y ?? c.y + 1) >= c.y ? 1 : -1; // only the facing: toward the enemy row
  const ang = (up > 0 ? 1 : -1) * (Math.PI / 2);
  const sheath = spr(layer, o.skill, "sheath");
  const sheath2 = spr(layer, o.skill, "sheath");
  const trail = spr(layer, o.skill, "trail2");
  const needle = spr(layer, o.skill, o.item);
  const flash = spr(layer, o.skill, "star", 0);
  const len = needle.w;
  const dir = { x: Math.cos(ang), y: Math.sin(ang) };
  const place = (p: Piece, rise: number, a: number, thick: number): void => pose(p, { x: c.x + dir.x * (rise + len * 0.15), y: c.y + dir.y * (rise + len * 0.15) }, ang, 1, a, thick);
  await over(layer, 0.85, (t) => {
    const rise = 0.25 * W * ease.out(clamp(t / 0.5, 0, 1));
    const a = smooth(t, 0, 0.25) * (1 - smooth(t, 0.7, 1));
    place(needle, rise, a, o.blade ?? o.thick);
    place(sheath, rise, a, o.thick * 1.6);
    place(sheath2, rise, a * 0.8, o.thick);
    pose(trail, { x: c.x - dir.x * (trail.w / 2 - len * 0.35 - rise), y: c.y - dir.y * (trail.w / 2 - len * 0.35 - rise) }, ang, 1, a * 0.6, 1.5);
    pose(flash, c, 0, 0.9 + 0.2 * t, a * 0.8 * hump(t, 0, 0.8));
  });
  drop(needle, sheath, sheath2, trail, flash);
  qArmedAt = Date.now();
  ctx.onBeat?.(0);
};

const needleSkill = (o: Strike) => async (ctx: VfxCtx): Promise<void> => {
  const far = (p: Pt): boolean => Math.hypot(p.x - ctx.from.x, p.y - ctx.from.y) > 20;
  // Only hits the engine emitted: the VFX never invents a target.
  const hops = hopsOf(ctx).filter((h) => h.kind === "damage" && far(h.to));
  if (!hops.length) {
    if (o.skill === "q") await readyStance(ctx, o);
    else ctx.onBeat?.(0);
    return;
  }
  for (const [i, h] of hops.entries()) await strike(ctx, i, h.to, o);
};

// ---- P Owl Eyes: the dodge (eye opens on her card, wing-wisp swirl, the blow bends away), then the counter-stab on the unit the engine names ----

/** The small needle sting of the counter-stab (smaller than basic). */
const STING: Strike = { skill: "basic", item: "tip", ang: Math.PI / 2, start: 0.4 * W, pull: 0.1 * W, lunge: 0.16, stop: 0.05, star: 1.1, jolt: 5, sparks: 6, ring: false, thick: 2.2, aura: 1 };

/** v6: the P eye's scale (the almond eye piece ~0.95 W wide -> ~0.65 W on her card, like fx-p.png; v5's 1.25 read as a pasted disc). */
const EYE = 0.68;

const owlEyes = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const c = centreOf(ctx, ctx.from);
  // only the hits the engine emitted away from her: the counter-stab lands on those units' CURRENT cards
  const targets = hopsOf(ctx).filter((h) => h.kind === "damage" && Math.hypot(h.to.x - ctx.from.x, h.to.y - ctx.from.y) > 20).map((h) => h.to);
  const toward = targets[0] ? centreOf(ctx, targets[0]) : { x: c.x, y: c.y + 100 };
  const face = Math.atan2(toward.y - c.y, toward.x - c.x);
  // v5 draw order = creation order: halo and wings BEHIND the eye (mockup), then the swirl and the blow, the eye last on top.
  // wings and a halo behind the eye: the same painted wing as R, mirrored, rooted on the eye
  const halo = spr(layer, "r", "ring");
  const wingL = spr(layer, "r", "wing");
  const wingR = spr(layer, "r", "wing");
  const swirl = spr(layer, "p", "swirl");
  const blow = spr(layer, "p", "blow");
  const eye = spr(layer, "p", "eye");
  const wingAt = (p: Piece, mirror: number, open: number, sc: number, a: number): void => {
    const rad = -mirror * (1 - open) * 0.9;
    const cx = -WING_ROOT.x * p.w * sc * mirror;
    const cy = -WING_ROOT.y * p.h * sc;
    pose(p, { x: c.x + cx * Math.cos(rad) - cy * Math.sin(rad), y: c.y + 0.1 * W + cx * Math.sin(rad) + cy * Math.cos(rad) }, rad, sc * mirror, a, sc);
  };
  await over(layer, 0.7, (t) => {
    const wo = ease.out(clamp(t / 0.4, 0, 1));
    const wa = smooth(t, 0, 0.2) * (1 - smooth(t, 0.72, 1)) * 0.85;
    wingAt(wingL, 1, wo, 0.5 * (0.8 + 0.2 * wo), wa);
    wingAt(wingR, -1, wo, 0.5 * (0.8 + 0.2 * wo), wa);
    pose(halo, c, 0, 0.75 + 0.35 * ease.out(t), smooth(t, 0, 0.2) * (1 - smooth(t, 0.55, 1)) * 0.8);
    // the eye opens over her card centre (scaleY 0.1 -> 1, ease out), holds, closes a little at the end
    const open = ease.out(clamp(t / 0.35, 0, 1));
    const close = smooth(t, 0.75, 1);
    // v5: the eye is a SOLID painted piece (opaque dark pupil, like fx-p.png), about one card wide
    pose(eye, c, 0, EYE, smooth(t, 0, 0.12) * (1 - close), EYE * (0.1 + 0.9 * open) * (1 - 0.6 * close));
    // the heart-shaped wing-wisp swirl blooms round it
    const sw = 1.2 + 0.5 * ease.out(clamp(t / 0.6, 0, 1));
    const a = smooth(t, 0.05, 0.3) * (1 - smooth(t, 0.7, 1));
    pose(swirl, shift(c, 0, 0.05 * W), 0, sw, a * 0.9);
    // the blow bends around her card (an arc from the attacker's side to the far side) and fades
    const k = ease.inOut(clamp((t - 0.05) / 0.55, 0, 1));
    const ang = face + 0.35 + 1.8 * k;
    const at = polar(c, ang, 0.8 * W);
    const ba = smooth(t, 0.05, 0.2) * (1 - smooth(t, 0.5, 0.75));
    pose(blow, at, ang + Math.PI / 2, 0.9, ba);
  });
  void over(layer, 0.4, (t) => {
    const a = 1 - smooth(t, 0, 1);
    pose(eye, c, 0, EYE, a * 0.5, EYE * (0.4 * a + 0.05));
    pose(wingL, c, 0, 1, 0);
    pose(wingR, c, 0, 1, 0);
    pose(halo, c, 0, 1, 0);
    pose(swirl, shift(c, 0, 0.05 * W), 0, 1.7, 0);
  }).then(() => drop(eye, swirl, blow, wingL, wingR, halo));
  if (!targets.length) {
    ctx.onBeat?.(0);
    return;
  }
  const armed = qArmedAt > 0 && Date.now() - qArmedAt < 10000;
  qArmedAt = -1;
  for (const [i, to] of targets.entries()) await strike(ctx, i, to, armed && i === 0 ? Q : STING);
};

/**
 * The card zone (`noctua_wish`, played by match-fx's existing hand-diff hook once per change, only when a card id actually entered her side's hand,
 * i.e. the engine granted the temporary Q / E cards). The match screen already flies the real cards into her hand, so no card is drawn here: a
 * violet wing-wisp swirl and a gold glint bloom where they land at HER hand anchor, with flecks.
 */
const handGlint = async (ctx: VfxCtx): Promise<void> => {
  const n = 2; // a roll can grant one Q and one E card
  const { layer } = ctx;
  const hand = ctx.anchors.handAlly;
  for (let i = 0; i < n; i++) {
    const at = { x: hand.x + (i - (n - 1) / 2) * 0.9 * W, y: hand.y };
    const swirl = spr(layer, "p", "swirl");
    void over(layer, 0.6, (t) => pose(swirl, at, 0, 0.35 + 0.25 * ease.out(t), hump(t, 0, 1) * 0.9)).then(() => drop(swirl));
    void strip(layer, "basic", "star", at, { scale: 0.7, secs: 0.4, hot: 0 });
    void bits(layer, "p", at, 6, { item: "fleck", cone: TAU, speed: 90, life: 0.5, gravity: -20, radius: 6, size: 1 });
    await wait(layer, 0.18);
  }
};

// ---- stand-ins until the kits for basic, P and Q land ----

/** A small golden burst on the target (basic, Q) or on herself (P): the fire-burst strip. */
const stand = async (ctx: VfxCtx, self: boolean): Promise<void> => {
  const { layer } = ctx;
  const hops = self ? [{ from: ctx.from, to: ctx.from, kind: "damage" as const }] : hopsOf(ctx);
  for (const [i, h] of hops.entries()) {
    if (h.kind !== "damage") {
      ctx.onBeat?.(i);
      continue;
    }
    const at = centreOf(ctx, h.to);
    void strip(layer, "r", "burst", at, { scale: 0.6, secs: 0.35, hot: 0 });
    await wait(layer, 0.12);
    ctx.onBeat?.(i);
    await wait(layer, 0.2);
  }
};

defineVariant("noctua", "noctua", "noctua-v6b: lướt khỏi đòn trong tơ bạc, vũ hội dưới trăng (sprite sheet, kit 04/12)", () => {
  defineReactions({ "noctua.p": "noctua_p" });
  KIT.loadSheets();
  // R: before each forced attack on her one discarded attack card burns, then the attack plays.
  setAttackedHook("noctua", async () => {
    const b = ball;
    if (!b || b.burnsLeft <= 0) return;
    await burnOne(b);
    await wait(b.layer, 0.1);
  });
  registerSkillVfx(basicKey("noctua"), needleSkill(BASIC), "Đánh thường");
  registerSkillVfx(skillKey("noctua", "p"), owlEyes, "Owl Eyes (P)");
  registerSkillVfx(skillKey("noctua", "q"), needleSkill(Q), "Needle Thrust (Q)");
  registerSkillVfx("noctua_wish", handGlint, "Nhận lá tạm (P)");
  registerSkillVfx(skillKey("noctua", "e"), nightGlide, "Night Glide (E)");
  registerSkillVfx(skillKey("noctua", "r"), moonlitBall, "Moonlit Ball (R)");
});
