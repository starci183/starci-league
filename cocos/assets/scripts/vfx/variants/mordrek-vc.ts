// Variant "mordrek-vc" v7 (rebuilt 2026-12-05, lead C): every image is a FRESH Codex imagegen painting from Mordrek's kit pages
// (art/mordrek/vfx/kit/<skill>-<n>-kit.png, the mockups fx-*.png attached only as the look reference; nothing is cut from a mockup),
// split through empty space and packed into resources/vfx/mordrek/<skill>-<n>-spritesheet. Code only MOVES, SCALES, ROTATES and FADES
// the painted pieces. Mordrek is a melee fighter who only hits the card opposite him: every strike plays AT the target card.
//
// Owner rules applied (look.md 2026-12-05):
// - Weapon TIP only: basic, Q and E show the spade BLADE alone (painted over the locked Blender shovel, art/props/mordrek_shovel,
//   blade-only renders art/mordrek/vfx/_work/v7/guide-blade-*.png), never the haft or a hand. The blade is wrapped in Mordrek's
//   ghost-fire aura that moves with it ("Props carry the hero's energy"): an aura sleeve under the blade, fading aura copies
//   trailing the swing, a ghost-fire burst on contact. The blade TIP lands on the target card centre.
// - Light pieces (painted on black) draw as a "duo": a normal-blend copy (alpha = brightness, keeps the teal on any card) plus an
//   additive copy at <= 0.15. Cores are the mockup's mint, never white.
// - Basic is LIGHT force: blunt strike sized like Slash (hit 0.9 W, blade head <= 0.5 W, 3-frame hit-stop, 0.35 s life).
// - Passive (Grave Toll: souls to Mordrek) plays ONLY as its own reaction AFTER a link (defineStackReactions on mordrek.souls ->
//   mordrek_p), never nested inside basic / Q / E / R. The card burn written in a skill's text (Q 3, E 3.5 rolled to 3 or 4, R 5 cards; meta.count = what the engine burnt) is part of
//   that skill's own sequence; the burn of a basic attack belongs to the passive, so mordrek_p burns 1 card first when no skill
//   burn just played, then the soul flies from the foe's grave to Mordrek and only then the Soul number changes (VFX first).
// - Shield: E forms the soul swirl once; a break plays mordrek_shield_break; a dent plays nothing (look.md "a dent does not").
// Keys: basic, P, Q, E, R, mordrek_burn (the burn alone, meta.count cards) and mordrek_shield_break.
import { gfx } from "cc";
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import { defineStackReactions } from "../reactions";
import type { Pt, VfxCtx } from "../types";
import { defineVariant } from "./index";
import "../scenarios/mordrek";
import { clamp, drop, ease, hash, lerp, makeKit, over, pose, shift, smooth, wait, type Layer, type Piece } from "./sheetkit";

const KIT = makeKit("vfx/mordrek", ["basic", "p", "q", "e", "r"]);
const { spr, centreOf, jolt, bits, hopsOf, framesOf } = KIT;

/** v7 build tag (grep needle for the recorder). */
export const MORDREK_BUILD = "mordrek-v11d";

// ---- duo pieces: a light piece drawn normal-blend at full alpha (keeps its teal on any card) + an additive glow copy <= 0.15 ----

const solid = (p: Piece): Piece => {
  const b = p.sprite as unknown as { srcBlendFactor: number; dstBlendFactor: number };
  b.srcBlendFactor = gfx.BlendFactor.SRC_ALPHA;
  b.dstBlendFactor = gfx.BlendFactor.ONE_MINUS_SRC_ALPHA;
  p.additive = false;
  return p;
};
interface Duo { n: Piece; g: Piece; m?: Piece }
/** `thick`: a second normal copy stacked on the first, so faint painted flames (alpha = brightness) read on bright cards
 *  without any whitening additive light. */
const duo = (layer: Layer, skill: string, name: string, i = 0, thick = false): Duo => ({
  n: solid(spr(layer, skill, name, i)),
  m: thick ? solid(spr(layer, skill, name, i)) : undefined,
  g: spr(layer, skill, name, i, true),
});
/** Hot additive copy strength: owner cap 0.15. */
const GLOW = 0.14;
const put = (d: Duo, at: Pt, rot: number, sx: number, a: number, sy = sx, glow = GLOW): void => {
  pose(d.n, at, rot, sx, a, sy);
  if (d.m) pose(d.m, at, rot, sx, a * 0.85, sy);
  pose(d.g, at, rot, sx * 1.02, a * glow, sy * 1.02);
};
const dropDuo = (...ds: Duo[]): void => ds.forEach((d) => drop(d.n, d.g, ...(d.m ? [d.m] : [])));
/** A third normal copy for the main painted shape of a skill (alpha = brightness): it reads at the mockup's strength on any card
 *  colour without an additive white-out. */
const layer3 = (layer: Layer, skill: string, name: string): Piece => solid(spr(layer, skill, name));

/** A strip of light stages (painted on black) crossfading while it grows, drawn as duos. */
const lightStrip = (layer: Layer, skill: string, name: string, at: Pt, secs: number, scale: number, rot = 0): Promise<void> => {
  const n = framesOf(skill, name);
  const st = Array.from({ length: n }, (_, i) => duo(layer, skill, name, i, true));
  return over(layer, secs, (t) => {
    const pos = Math.min(1, t / 0.75) * (n - 1);
    const s = scale * (0.78 + 0.3 * ease.out(Math.min(1, t * 2.5)));
    st.forEach((d, i) => {
      let a = clamp(1 - Math.abs(pos - i), 0, 1);
      if (i === n - 1) a = Math.max(a, clamp(pos - (n - 2), 0, 1)) * (1 - smooth(t, 0.72, 1));
      put(d, at, rot, s, a);
    });
  }).then(() => dropDuo(...st));
};

const mixPt = (a: Pt, b: Pt, t: number): Pt => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) });
const rotV = (x: number, y: number, r: number): Pt => ({ x: x * Math.cos(r) - y * Math.sin(r), y: x * Math.sin(r) + y * Math.cos(r) });

/** The unit he hits, at the slot it stands in NOW (match-fx reads the event's target uid when the VFX plays; never a cached slot). */
const foeOf = (ctx: VfxCtx): Pt => centreOf(ctx, hopsOf(ctx)[0]?.to ?? ctx.to[0] ?? ctx.from);
/** The opponent's deck pile: 150 above / below the opponent's grave (match.ts piles: deck 320, grave 170 / mine -80, deck -230). */
const deckFoeOf = (ctx: VfxCtx): Pt => {
  const g = ctx.anchors.graveFoe;
  return shift(g, 0, g.y > 0 ? 150 : -150);
};

/** Earth clods (solid) and ghost-fire sparks (light) bursting from `at`. */
const debris = (layer: Layer, skill: string, dirt: string, spark: string, at: Pt, n: number, dir: number, cone: number, speed: number, size = 1): void => {
  void bits(layer, skill, at, n, { item: dirt, additive: false, dir, cone, speed, life: 0.5, gravity: 520, radius: 10, size });
  void bits(layer, skill, at, Math.ceil(n * 0.8), { item: spark, dir, cone: cone + 0.6, speed: speed * 1.15, life: 0.42, gravity: 60, radius: 10, size });
};

// ---- the blade TIP wrapped in ghost-fire (weapon tip only; owner 2026-12-05) ----

/** Where the blade's point sits inside its painted piece, as fractions of the piece size from its centre (x right, y up). */
const TIP: Record<string, Pt> = { "b-blade": { x: -0.46, y: -0.45 }, "q-blade": { x: 0, y: -0.47 }, "e-blade": { x: 0, y: 0.47 } };
/** Aura sleeve centre relative to the blade centre, fraction of the AURA piece size: minus the measured centre of its empty
 *  inside (art/mordrek/vfx/pieces/cut-*-aura.png), so the hollow sits exactly on the blade and the flames stream behind it. */
const AURA: Record<string, Pt> = { "b-blade": { x: 0.154, y: 0.045 }, "q-blade": { x: -0.011, y: 0.096 }, "e-blade": { x: -0.003, y: -0.034 } };

/** The blade with its aura sleeve UNDER it (created first) and `trails` fading aura copies; posed by its POINT. */
const bladeTip = (layer: Layer, skill: string, blade: string, aura: string, trails = 3) => {
  const tr = Array.from({ length: trails }, () => spr(layer, skill, aura, 0, true));
  const sleeve = duo(layer, skill, aura, 0, true);
  const b = spr(layer, skill, blade);
  const tip = TIP[blade];
  const off = AURA[blade];
  let beat = 0;
  /** Blade centre for a point at `p` with rotation `rot` and scale `s`. */
  const centre = (p: Pt, rot: number, s: number): Pt => {
    const v = rotV(-tip.x * b.w * s, -tip.y * b.h * s, rot);
    return { x: p.x + v.x, y: p.y + v.y };
  };
  const auraAt = (c: Pt, rot: number, s: number): Pt => {
    const v = rotV(off.x * sleeve.n.w * s, off.y * sleeve.n.h * s, rot);
    return { x: c.x + v.x, y: c.y + v.y };
  };
  return {
    /** Poses by the point: blade + its breathing aura. */
    set: (p: Pt, rot: number, s: number, a: number, auraA = 1): void => {
      beat += 1;
      const c = centre(p, rot, s);
      put(sleeve, auraAt(c, rot, s), rot, s * (1 + 0.03 * Math.sin(beat * 0.8)), a * auraA * (0.85 + 0.15 * Math.sin(beat * 1.6)));
      pose(b, c, rot, s, a);
    },
    /** Trail copy `i` of the aura at the point `p` (additive, faint). */
    trail: (i: number, p: Pt, rot: number, s: number, a: number): void => {
      const c = centre(p, rot, s);
      pose(tr[i], auraAt(c, rot, s), rot, s * (1 + 0.06 * i), a);
    },
    done: (): void => {
      dropDuo(sleeve);
      drop(b, ...tr);
    },
  };
};

// ---- the burn written in a skill's text: n cards lift off the foe's deck, burn in ghost-fire and drop into the foe's grave ----

/** True while a skill has just shown its own burn: the passive reaction then plays only the soul (no second burn). */
let skillBurnShown = false;

const burnCards = async (ctx: VfxCtx, n: number, delay = 0): Promise<void> => {
  const layer = ctx.layer;
  const deck = deckFoeOf(ctx);
  const grave = ctx.anchors.graveFoe;
  const left = grave.x > 0 ? -1 : 1;
  await wait(layer, delay);
  const all: Promise<void>[] = [];
  for (let i = 0; i < n; i++) {
    // one clean beat: every card lifts together as a small fan (the count lives on the deck / grave numbers)
    const fan = i - (n - 1) / 2;
    // they hang well inside the board, beside the piles, so the burn reads on the board itself
    const side = shift(mixPt(deck, grave, 0.5), left * (190 + 34 * fan), 8 * fan);
    const stages = [0, 1, 2, 3].map((k) => spr(layer, "p", "p-burn", k));
    const seed = hash(i, 7);
    all.push(
      wait(layer, 0.03 * i).then(() =>
        over(layer, 0.8, (t) => {
          // lift off the deck (0..0.25), hang beside the piles burning (..0.7), drop into the grave (..1)
          const up = ease.out(Math.min(1, t / 0.25));
          const fall = ease.in(clamp((t - 0.7) / 0.3, 0, 1));
          const p = mixPt(mixPt(deck, side, up), grave, fall);
          const rot = (seed - 0.5) * 0.2 + left * (0.22 + 0.1 * fan) * up;
          const s = 0.6 + 0.35 * up - 0.4 * fall;
          const pos = clamp((t - 0.12) / 0.62, 0, 1) * 3;
          stages.forEach((st, k) => pose(st, p, rot, s, clamp(1 - Math.abs(pos - k), 0, 1) * (k === 3 ? 1 - fall : 1) * Math.min(1, t * 8)));
        }).then(() => drop(...stages)),
      ),
    );
    if (i === 0) void wait(layer, 0.22).then(() => bits(layer, "p", side, 4 + n, { item: "p-ash", additive: false, dir: -Math.PI / 2, cone: 1.4, speed: 70, life: 0.6, gravity: 90, radius: 20 + 6 * n }));
    if (i === 0) void wait(layer, 0.3).then(() => bits(layer, "p", side, 3 + n, { item: "p-ember", dir: Math.PI / 2, cone: 1.6, speed: 60, life: 0.55, gravity: -60, radius: 16 + 6 * n }));
  }
  await Promise.all(all);
  void bits(layer, "p", grave, 6, { item: "p-ember", speed: 50, life: 0.45, gravity: -40, radius: 18 });
};

/** The passive's soul: a skull wisp rises off the foe's grave and flies to Mordrek's card centre, a soft bloom there. Its tail is
 *  CONTINUOUS (look.md "Continuous paths"): painted tail modules (p-trail, p-3 kit: a flame ribbon with soft ends, no head) laid
 *  along the flown path behind the head at ~0.6 of their length, each turned along the path, fading toward the tail end, over a
 *  thin continuous thread (p-thread) stretched along the same path. Nothing is dropped and left behind: the tail follows the head. */
const soulHome = (ctx: VfxCtx, a: Pt, s = 1.5): Promise<void> => {
  const layer = ctx.layer;
  const b = centreOf(ctx, ctx.from);
  const c = { x: lerp(a.x, b.x, 0.45), y: Math.max(a.y, b.y) + 60 };
  const at = (u: number): Pt => ({ x: lerp(lerp(a.x, c.x, u), lerp(c.x, b.x, u), u), y: lerp(lerp(a.y, c.y, u), lerp(c.y, b.y, u), u) });
  // arc-length table so the modules sit at an even pitch in px
  const N = 96;
  const pts = Array.from({ length: N + 1 }, (_, i) => at(i / N));
  const len = [0];
  for (let i = 1; i <= N; i++) len.push(len[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  const total = len[N];
  const ptAt = (d: number): { p: Pt; ang: number } => {
    const dd = clamp(d, 0, total);
    let i = 1;
    while (i < N && len[i] < dd) i++;
    const k = (dd - len[i - 1]) / Math.max(1e-6, len[i] - len[i - 1]);
    return { p: mixPt(pts[i - 1], pts[i], k), ang: Math.atan2(pts[i].y - pts[i - 1].y, pts[i].x - pts[i - 1].x) };
  };
  // depth: thread under the modules, modules under the head
  const TH = 9;
  const threads = Array.from({ length: TH }, () => duo(layer, "p", "p-thread", 0, true));
  const probe = spr(layer, "p", "p-trail");
  const modLen = probe.w * s * 0.6;
  drop(probe);
  // the mockup: one long bright thread from the grave almost all the way to the head, a small skull leading it
  const TAIL = total * 0.85;
  const M = Math.max(3, Math.ceil(TAIL / (modLen * 0.6)) + 1);
  const mods = Array.from({ length: M }, () => duo(layer, "p", "p-trail", 0, true));
  const head = duo(layer, "p", "p-soul", 0, true);
  const secs = 0.9;
  return over(layer, secs + 0.3, (tt) => {
    const now = tt * (secs + 0.3);
    const t = Math.min(1, now / secs);
    const dHead = ease.inOut(t) * total;
    // after arrival the tail drains into the head (its start runs on to the end)
    const drain = clamp((now - secs) / 0.3, 0, 1);
    const tailLen = Math.min(TAIL, dHead) * (1 - drain);
    const fadeIn = Math.min(1, t * 6);
    const h = ptAt(dHead);
    // the painted skull leads on the LEFT, its tail streams right: heading + PI turns the tail behind the motion
    put(head, h.p, h.ang + Math.PI, s * 0.75 * (1 - 0.15 * t), fadeIn * (1 - smooth(t, 0.9, 1)));
    mods.forEach((m, i) => {
      const d = dHead - (i + 0.7) * modLen * 0.6;
      const k = (dHead - d) / Math.max(1, TAIL);
      const on = d > 0 && dHead - d <= tailLen + 1;
      const q = ptAt(d);
      put(m, q.p, q.ang, s * 0.6 * (1 - 0.3 * k), on ? fadeIn * 0.95 * (1 - k) ** 0.8 * (1 - drain) : 0, s * 0.6 * (1 - 0.55 * k));
    });
    threads.forEach((th, i) => {
      const d0 = dHead - (tailLen * i) / TH;
      const d1 = dHead - (tailLen * (i + 1)) / TH;
      const p0 = ptAt(d0).p;
      const p1 = ptAt(Math.max(0, d1)).p;
      const dist = Math.hypot(p0.x - p1.x, p0.y - p1.y);
      const ang = Math.atan2(p0.y - p1.y, p0.x - p1.x);
      put(th, mixPt(p0, p1, 0.5), ang, ((dist * 1.4) / th.n.w) || 0.001, tailLen > 4 ? fadeIn * (1 - 0.7 * (i / TH)) : 0, 1.1);
    });
  }).then(async () => {
    dropDuo(head, ...mods, ...threads);
    const bloom = duo(layer, "p", "p-bloom", 0, true);
    void bits(layer, "p", b, 6, { item: "p-ember", speed: 60, life: 0.45, gravity: -80, radius: 14 });
    await over(layer, 0.35, (t) => put(bloom, b, 0, 0.6 + 0.45 * ease.out(t), 0.85 * Math.sin(Math.PI * Math.min(1, t * 1.6)) * (1 - smooth(t, 0.6, 1))));
    dropDuo(bloom);
  });
};

// ---- basic (LIGHT force, mockup size): the blade tip chops down-left through the foe's card centre and leaves the mockup's fat
// green ghost-fire crescent (b-crescent, basic-3 kit) across the card; mint glow + embers on contact. LIGHT limits the hit core
// (glow 0.9 W), the hit-stop (3 frames) and the jolt (3 px); the main painted shape keeps the mockup's size (look.md Lessons). ----

/** Crescent scale: the mockup's smear spans ~1.3 W across the card (it overhangs the card top-right). */
const CS = 1.15;

const basic = async (ctx: VfxCtx): Promise<void> => {
  const layer = ctx.layer;
  const foe = foeOf(ctx);
  const hit = shift(foe, -2, 0);
  // depth: the crescent under the blade, the glow over both
  const cres = duo(layer, "basic", "b-crescent", 0, true);
  const cres3 = layer3(layer, "basic", "b-crescent");
  const blade = bladeTip(layer, "basic", "b-blade", "b-aura");
  const from = shift(hit, 96, 110);
  const r0 = 0.42;
  const cresAt = shift(foe, 4, 6);
  // wind-up: the tip appears up-right in its ghost-fire and pulls back (0.2 s)
  await over(layer, 0.2, (t) => blade.set(shift(from, 12 * ease.out(t), 14 * ease.out(t)), r0 + 0.1 * t, 1, ease.out(t)));
  const start = shift(from, 12, 14);
  // swing (0.22 s, a little slower so the hit reads): accelerates along a shallow arc, aura copies trail, the crescent opens
  // behind the tip from its upper-right end (alpha + scale, never a mask)
  const path = (u: number): Pt => shift(mixPt(start, hit, u), -20 * Math.sin(Math.PI * u), 12 * Math.sin(Math.PI * u));
  await over(layer, 0.22, (t) => {
    const u = ease.in(t);
    blade.set(path(u), (r0 + 0.1) * (1 - u), 1, 1);
    [0, 1, 2].forEach((i) => {
      const uu = Math.max(0, u - (0.06 + 0.12 * u) * (i + 1));
      blade.trail(i, path(uu), (r0 + 0.1) * (1 - uu), 1, 0.32 * 0.6 ** i * u);
    });
    put(cres, shift(cresAt, 16 * (1 - u), 18 * (1 - u)), -0.05, CS * (0.82 + 0.18 * u), smooth(t, 0.1, 0.85));
    pose(cres3, shift(cresAt, 16 * (1 - u), 18 * (1 - u)), -0.05, CS * (0.82 + 0.18 * u), 0.7 * smooth(t, 0.1, 0.85));
  });
  [0, 1, 2].forEach((i) => blade.trail(i, hit, 0, 1, 0));
  // HIT (LIGHT): mint glow 0.9 W on the centre, flash, 3 px jolt, ~4 clods, embers; 3-frame hit-stop
  const glow = duo(layer, "basic", "b-glow", 0, true);
  const flash = lightStrip(layer, "basic", "b-flash", hit, 0.4, 0.85);
  jolt(layer, foe, 3, -Math.PI * 0.75, 0.18);
  debris(layer, "basic", "b-dirt", "b-ember", hit, 4, Math.PI / 2, 2.6, 150, 0.9);
  void bits(layer, "basic", hit, 7, { item: "b-ember", speed: 150, life: 0.5, gravity: -40, radius: 14 });
  ctx.onBeat?.(0);
  const glowP = over(layer, 0.5, (t) => put(glow, hit, 0, 0.7 + 0.3 * ease.out(t), Math.sin(Math.PI * Math.min(1, t * 2.2)) * (1 - smooth(t, 0.55, 1)) * 0.9));
  await wait(layer, 0.05);
  // the crescent holds a beat on the card, then the tip and crescent fade together (0.45 s)
  await over(layer, 0.22, (t) => {
    blade.set(shift(hit, -2 * t, -2 * t), 0, 1, 1, 1.2);
    put(cres, cresAt, -0.05, CS * (1 + 0.02 * t), 1);
    pose(cres3, cresAt, -0.05, CS * (1 + 0.02 * t), 0.7);
  });
  await over(layer, 0.5, (t) => {
    const f = 1 - ease.inOut(t);
    blade.set(shift(hit, -2 - 5 * t, -2 - 5 * t), 0, 1, f, 1 + 0.2 * (1 - t));
    put(cres, shift(cresAt, -6 * t, -4 * t), -0.05, CS * (1.02 + 0.06 * t), f);
    pose(cres3, shift(cresAt, -6 * t, -4 * t), -0.05, CS * (1.02 + 0.06 * t), 0.7 * f);
  });
  blade.done();
  dropDuo(cres);
  drop(cres3);
  await glowP;
  dropDuo(glow);
  await flash;
};

// ---- P (Grave Toll): its own reaction after the link. A basic's card burns first (the passive's burn), then the soul flies home ----

const graveToll = async (ctx: VfxCtx): Promise<void> => {
  const shown = skillBurnShown;
  skillBurnShown = false;
  if (!shown) await burnCards(ctx, 1);
  await soulHome(ctx, ctx.anchors.graveFoe);
  ctx.onBeat?.(0);
};

const burnAlone = async (ctx: VfxCtx): Promise<void> => {
  await burnCards(ctx, clamp(Math.round(ctx.meta?.count ?? 1), 1, 5));
  ctx.onBeat?.(0);
};

// ---- Q (MEDIUM): the blade tip plunges straight down onto the centre, two ghost-fire crescents close on it (the mockup's heart);
// Q's own burn (3 cards) and heal on Mordrek follow ----

const shovelStrike = async (ctx: VfxCtx): Promise<void> => {
  const layer = ctx.layer;
  const foe = foeOf(ctx);
  const hit = shift(foe, 0, -4);
  const arcL = duo(layer, "q", "q-arc", 0, true);
  const arcR = duo(layer, "q", "q-arc", 0, true);
  const blade = bladeTip(layer, "q", "q-blade", "q-aura");
  const top = shift(hit, 0, 175);
  const ARC = 1.05;
  // left arc: its bottom point (lower right of the painted piece) sits on the tip; the right arc is its mirror
  const arcAt = (side: number, lift: number): Pt => {
    const p = arcL.n;
    return shift(hit, side * -0.42 * p.w * ARC, 0.4 * p.h * ARC + lift);
  };
  // wind-up: the tip rises in its ghost-fire above the card and hangs (0.2 s)
  await over(layer, 0.2, (t) => blade.set(shift(top, 0, 16 * ease.out(t)), 0, 1, ease.out(t)));
  // the plunge: accelerating, aura copies behind, the crescents sweep up from the tip and open into the heart
  await over(layer, 0.16, (t) => {
    const u = ease.in(t);
    blade.set(mixPt(shift(top, 0, 16), hit, u), 0, 1, 1);
    [0, 1, 2].forEach((i) => blade.trail(i, mixPt(shift(top, 0, 16), hit, Math.max(0, u - (0.06 + 0.14 * u) * (i + 1))), 0, 1, 0.32 * 0.6 ** i * u));
    const a = smooth(t, 0.25, 1);
    put(arcL, arcAt(1, -26 * (1 - u)), 0, ARC * (0.7 + 0.3 * u), a, ARC * (0.6 + 0.4 * u));
    put(arcR, arcAt(-1, -26 * (1 - u)), 0, -ARC * (0.7 + 0.3 * u), a, ARC * (0.6 + 0.4 * u));
  });
  [0, 1, 2].forEach((i) => blade.trail(i, hit, 0, 1, 0));
  // HIT (MEDIUM): burst 1.0 W, 4 px jolt, ~8 clods, sparks; 4-frame hit-stop
  const burst = lightStrip(layer, "q", "q-burst", hit, 0.45, 1);
  jolt(layer, foe, 4, -Math.PI / 2, 0.24);
  void wait(layer, 0.06).then(() => debris(layer, "q", "q-dirt", "q-fleck", hit, 8, Math.PI / 2, 2.8, 200, 1));
  ctx.onBeat?.(0);
  await wait(layer, 0.07);
  await over(layer, 0.36, (t) => {
    const f = 1 - ease.out(t);
    blade.set(shift(hit, 0, -5 * t), 0, 1, f, 1 + 0.4 * (1 - t));
    put(arcL, arcAt(1, 8 * t), 0, ARC * (1 + 0.05 * t), f);
    put(arcR, arcAt(-1, 8 * t), 0, -ARC * (1 + 0.05 * t), f, ARC * (1 + 0.05 * t));
  });
  blade.done();
  dropDuo(arcL, arcR);
  await burst;
  // Q's own text: burn 3 cards, then heal on Mordrek
  skillBurnShown = true;
  await burnCards(ctx, clamp(Math.round(ctx.meta?.count ?? 3), 1, 6));
  const me = centreOf(ctx, ctx.from);
  const heal = duo(layer, "q", "q-heal");
  void bits(layer, "q", me, 5, { item: "q-fleck", dir: Math.PI / 2, cone: 1.2, speed: 60, life: 0.6, gravity: -60, radius: 30 });
  await over(layer, 0.7, (t) => put(heal, shift(me, 0, -6 + 18 * t), 0, 0.95 + 0.08 * t, Math.sin(Math.PI * Math.min(1, t * 1.15)) * 0.9));
  dropDuo(heal);
};

// ---- E (MEDIUM, Quick): the grave earth bursts up at the foe's FEET and the blade tip thrusts up out of it onto the centre, inside
// the mockup's bright green soul blaze (e-blaze, e-3 kit: green ghost-fire with two skulls filling the card). The mound stays small
// at the card's foot (it must not dominate). Then E's own burn (the count the engine rolled, meta.count) and the soul swirl on
// Mordrek (e-swirl2, e-3 kit) ----

/** Mound scale: it sits small at the card's foot like the mockup (one piece, the whole E kit keeps its painted proportions). */
const MOUND = 0.55;
/** E blade tip scale: the mockup's blade stands ~0.38 W wide inside the blaze (blade + aura sleeve scale together). */
const EB = 0.76;

const bury = async (ctx: VfxCtx): Promise<void> => {
  const layer = ctx.layer;
  const foe = foeOf(ctx);
  const hit = shift(foe, 0, -2);
  const feet = shift(foe, 0, -62); // bottom of the card picture: the mound sits there, in front of the card
  // depth (creation) order: the blaze (its two skulls are the mockup's, no second fire), then the blade (aura under it), then the mound IN FRONT hiding the blade's
  // base (look.md Compositing craft: the solid hides the emitted piece's join), then sparks
  const blaze = duo(layer, "e", "e-blaze", 0, true);
  const blaze3 = layer3(layer, "e", "e-blaze");
  const blade = bladeTip(layer, "e", "e-blade", "e-aura", 1);
  const mound = spr(layer, "e", "e-mound");
  const moundAt = (sy: number): Pt => shift(feet, 0, (mound.h * MOUND * sy) / 2 - 14);
  // the ground swells (0.14 s), then bursts: mound up, fire up, the blade thrusts up with an overshoot, the blaze flares
  await over(layer, 0.14, (t) => pose(mound, moundAt(0.3 * ease.out(t)), 0, MOUND * (0.8 + 0.2 * t), ease.out(t), MOUND * 0.3 * ease.out(t)));
  const low = shift(feet, 0, 30);
  await over(layer, 0.16, (t) => {
    const u = ease.out(t);
    pose(mound, moundAt(0.3 + 0.7 * u), 0, MOUND, 1, MOUND * (0.3 + 0.7 * u));
    const bump = Math.sin(Math.PI * t) * 10;
    blade.set(shift(mixPt(low, hit, u), 0, bump), 0, EB, smooth(t, 0.12, 0.45));
    blade.trail(0, shift(mixPt(low, hit, Math.max(0, u - 0.18)), 0, bump), 0, EB, 0.3 * u * (1 - t));
    put(blaze, shift(foe, 0, -14 + 18 * u), 0, 0.8 + 0.45 * u, smooth(t, 0.15, 0.8));
    pose(blaze3, shift(foe, 0, -14 + 18 * u), 0, 0.8 + 0.45 * u, 0.75 * smooth(t, 0.15, 0.8));
  });
  blade.trail(0, hit, 0, EB, 0);
  // HIT (MEDIUM): 4 px jolt, clods and sparks up out of the mound, green flecks, 4-frame hit-stop
  jolt(layer, foe, 4, Math.PI / 2, 0.24);
  debris(layer, "q", "q-dirt", "e-fleck", shift(feet, 0, 14), 6, Math.PI / 2, 1.5, 230, 0.8);
  void bits(layer, "e", hit, 8, { item: "e-fleck", speed: 140, life: 0.5, gravity: -40, radius: 16 });
  ctx.onBeat?.(0);
  await wait(layer, 0.07);
  // the blaze holds over the card, then everything fades together (0.5 s)
  await over(layer, 0.7, (t) => {
    const f = 1 - ease.inOut(smooth(t, 0.3, 1));
    pose(mound, moundAt(1 - 0.25 * t), 0, MOUND, f, MOUND * (1 - 0.25 * t));
    blade.set(shift(hit, 0, -14 * t), 0, EB, f, 1 + 0.3 * (1 - t));
    put(blaze, shift(foe, 0, 4 + 4 * t), 0, 1.25 + 0.06 * t, f);
    pose(blaze3, shift(foe, 0, 4 + 4 * t), 0, 1.25 + 0.06 * t, 0.75 * f);
  });
  blade.done();
  drop(mound);
  dropDuo(blaze);
  drop(blaze3);
  // E's own text: burn its rolled count of cards (meta.count from the engine's deck change; 3.5 rolls 3 or 4), then the shield
  skillBurnShown = true;
  await burnCards(ctx, clamp(Math.round(ctx.meta?.count ?? 3), 1, 6));
  await soulShield(ctx);
};

/** The shield FORMS (once, then gone; the amount lives on the hp bar): the bright soul swirl winds in round Mordrek's card. */
const soulShield = async (ctx: VfxCtx): Promise<void> => {
  const swirl = duo(ctx.layer, "e", "e-swirl2", 0, true);
  const at = centreOf(ctx, ctx.from);
  void bits(ctx.layer, "e", at, 6, { item: "e-fleck", speed: 70, life: 0.6, gravity: -50, radius: 40 });
  await over(ctx.layer, 1.1, (t) => {
    const a = smooth(t, 0, 0.25) * (1 - smooth(t, 0.75, 1));
    put(swirl, at, 0.5 * (1 - ease.out(t)), 1.45 - 0.2 * ease.out(t), a, (1.45 - 0.2 * ease.out(t)) * 0.95);
  });
  dropDuo(swirl);
};

/** Shield BREAK (look.md "Every state change has a VFX"): played once on Mordrek's card when a hit EMPTIES the soul shield
 *  (match-fx `mordrek_shield_break`): a quick dark implosion, then the swirl tears the other way, dim, and six spectral shards
 *  fling out spinning. */
const soulShieldBreak = async (ctx: VfxCtx): Promise<void> => {
  const layer = ctx.layer;
  const at = centreOf(ctx, ctx.to[0] ?? ctx.from);
  const implode = spr(layer, "e", "e-implode");
  ctx.onBeat?.(0);
  await over(layer, 0.1, (t) => pose(implode, at, 0.8 * t, 0.85 - 0.45 * ease.in(t), Math.min(1, t * 5) * 0.9));
  drop(implode);
  const ring = duo(layer, "e", "e-swirl");
  const shards = [0, 1, 2, 3, 4, 5].map((k) => ({ k, d: duo(layer, "e", "e-shard", k % Math.max(1, framesOf("e", "e-shard"))) }));
  await over(layer, 0.55, (t) => {
    const u = ease.out(t);
    put(ring, at, 0.9 * u, 0.95 + 0.4 * u, 0.5 * (1 - t) ** 1.5);
    for (const { k, d } of shards) {
      const ang = (k / 6) * Math.PI * 2 + 0.35 + hash(k, 3) * 0.4;
      const dd = (70 + 50 * hash(k, 5)) * u;
      const p = shift(at, Math.cos(ang) * dd, Math.sin(ang) * dd - 30 * t * t);
      put(d, p, (hash(k, 9) - 0.5) * 7 * t + ang, 1.1 * (0.75 + 0.25 * (1 - t)), Math.min(1, t * 10) * (1 - smooth(t, 0.55, 1)));
    }
  });
  dropDuo(ring, ...shards.map((s) => s.d));
};

// ---- R (HEAVY): the soul lantern drops in above the foe while R's 5 cards burn into the foe's grave; the skull spirit pours out
// of the lantern and dives onto the card ----

const lastRites = async (ctx: VfxCtx): Promise<void> => {
  const layer = ctx.layer;
  const foe = foeOf(ctx);
  // the lantern hangs up-right of the target, mirrored to the inner side near the right board edge
  const lampAt = shift(foe, foe.x > 300 ? -110 : 110, 160);
  const spiritAt = shift(foe, 0, 40);
  // R's own text: burn 5 cards first (part of R, alongside the lantern's anticipation); the souls go home only after R (reaction)
  skillBurnShown = true;
  const burn = burnCards(ctx, clamp(Math.round(ctx.meta?.count ?? 5), 1, 6), 0.05);
  const lamp = spr(layer, "r", "r-lamp");
  await over(layer, 0.45, (t) => pose(lamp, shift(lampAt, 0, 40 * (1 - ease.out(t))), 0.25 * Math.sin(t * 9) * (1 - t), 1, ease.out(t)));
  // the burnt cards are falling into the grave: the spirit pours out as they land (no long hang)
  await over(layer, 0.3, (t) => pose(lamp, lampAt, 0.05 * Math.sin(t * 14), 1 + 0.04 * Math.sin(Math.PI * t), 1));
  // the spirit pours out of the lantern and dives: grows from the lantern to its place, accelerating, fading copies behind
  const ghosts = [0, 1].map(() => solid(spr(layer, "r", "r-spirit")));
  const spirit = duo(layer, "r", "r-spirit");
  await over(layer, 0.36, (t) => {
    const u = ease.in(t);
    put(spirit, mixPt(lampAt, spiritAt, u), 0, 0.2 + 0.8 * u, Math.min(1, t * 4));
    ghosts.forEach((g, i) => {
      const uu = Math.max(0, u - 0.12 * (i + 1));
      pose(g, mixPt(lampAt, spiritAt, uu), 0, 0.2 + 0.8 * uu, 0.28 * 0.6 ** i * u);
    });
    pose(lamp, lampAt, 0.04 * Math.sin(t * 12), 1, 1);
  });
  drop(...ghosts);
  // HIT (HEAVY): burst 1.4 W, 8 px jolt, ~14 clods and skull wisps, 6-frame hit-stop
  const burst = lightStrip(layer, "r", "r-burst", foe, 0.6, 1);
  jolt(layer, foe, 8, -Math.PI / 2, 0.3);
  debris(layer, "q", "q-dirt", "q-fleck", foe, 10, Math.PI / 2, 4, 260, 1.1);
  void bits(layer, "r", foe, 6, { item: "r-skull", speed: 160, life: 0.6, gravity: -50, radius: 20 });
  ctx.onBeat?.(0);
  await wait(layer, 0.1);
  await over(layer, 0.5, (t) => {
    const f = 1 - ease.out(t);
    put(spirit, shift(spiritAt, 0, 16 * t), 0, 1 + 0.06 * t, f);
    pose(lamp, shift(lampAt, 0, 14 * t), 0, 1, f);
  });
  dropDuo(spirit);
  drop(lamp);
  await burst;
  await burn;
};

defineVariant("mordrek-vc", "mordrek", "Người đào mộ v7: mũi xẻng lửa hồn tại thẻ đối diện, đốt bài vào mộ địch, Hồn về sau chiêu", () => {
  KIT.loadSheets();
  registerSkillVfx(basicKey("mordrek"), basic, "Đánh thường · mũi xẻng");
  registerSkillVfx(skillKey("mordrek", "p"), graveToll, "Grave Toll (P) · đốt bài, Hồn về");
  registerSkillVfx(skillKey("mordrek", "q"), shovelStrike, "Shovel Strike (Q)");
  registerSkillVfx(skillKey("mordrek", "e"), bury, "Bury (E)");
  registerSkillVfx(skillKey("mordrek", "r"), lastRites, "Last Rites (R)");
  registerSkillVfx("mordrek_burn", burnAlone, "Đốt bài");
  registerSkillVfx("mordrek_shield_break", soulShieldBreak, "Khiên Hồn vỡ (E)");
  // the passive plays once AFTER the link that gave Souls (VFX first, the Soul number after), never nested in a skill
  defineStackReactions({ "mordrek.souls": skillKey("mordrek", "p") });
  void MORDREK_BUILD;
});
