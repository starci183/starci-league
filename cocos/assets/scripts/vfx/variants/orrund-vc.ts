// Variant "orrund-vc" "concept" (owner 2026-12-02): the locked VFX concept (.claude/concepts/vfx/look.md, split.md); split table
// art/style-test/heroes/orrund/vfx/v-concept/split.md. Orrund is the Living Mountain, a melee tank whose identity is ARMOUR FOR THE
// WHOLE TEAM: his card stays still; stone appears ON the allies (plates, a boulder layer, peaks) or AT the target. The OBJECTS of
// the icons are painted in full colour (resources/vfx/orrund-vc/: plate = a shoulder-armour plate, boulder, slab, peak) over a dark
// brown rim, and their glint is code: fx/shine.ts (a specular band sweeping across the stone + soft bounce light on the
// neighbouring cards). The stone chip is a greyscale piece tinted by a gradient map. Light is fx/light.ts, the thrust trail is
// fx/motion.ts, the lava-amber cracks are code (graphics). Every skill plays gather -> HIT/form -> soft fade once; nothing stays on
// the board (the lasting armour is the caller's status icon). Colours = the icons: sandstone, moss green, amber-gold glow.
// Keys: basic, P, Q, E, R (the hero has no reactions: his skills do no damage).
import { Color } from "cc";
import { clamp, dist, ease, emit, mix, over, polar, shift, UP, wait } from "../helpers";
import { angleOf } from "../particles";
import { canvas, col } from "../kit";
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import { boardCardAt } from "../swap";
import { gradientMap } from "../fx/gradient";
import type { Ramp } from "../fx/ramps";
import { glow, flash } from "../fx/light";
import { motionTrail } from "../fx/motion";
import { shine, type ShineHandle } from "../fx/shine";
import type { Hop, Pt, VfxCtx } from "../types";
import { drop, filled, hash, piece, pose, poseBase, preload, reveal, type Layer, type Piece } from "./malus-common";
import { defineVariant } from "./index";

const ROOT = "vfx/orrund-vc";
const S = (n: string): string => `${ROOT}/${n}`;
/** Dark brown under every painted piece: darker than the board, so the pale sandstone and its light pop. */
const RIM = new Color(46, 24, 8, 255);
/** Amber-gold light of the icons: umber -> orange -> amber -> pale gold -> white-hot. */
const AMB: Ramp = [0x5a2a08, 0xc8741a, 0xffb02e, 0xffe39a, 0xffffff];
const AMB_HEX = ["#c8741a", "#ffb02e", "#ffe39a", "#ffffff"];
const HOT = 0xfff0c0;
const GOLD = 0xffb02e;
/** Card step between lanes when the board rows are unknown. */
const LANE_STEP = 130;
/** Card width (about 92 px of art). */
const CARD = 92;

const hopsOf = (ctx: VfxCtx, kind: Hop["kind"]): Hop[] =>
  ctx.hops ?? (ctx.to.length ? ctx.to : [ctx.from]).map((to) => ({ from: ctx.from, to, kind }));

/** The centres of the cards beside `at` (same row, one lane each side) that catch the bounce light. */
const neighbours = (ctx: VfxCtx, at: Pt): Pt[] => {
  for (const row of [ctx.rows.ally, ctx.rows.foe]) {
    const i = row.findIndex((p) => dist(p, at) < 40);
    if (i >= 0) return [row[i - 1], row[i + 1]].filter((p): p is Pt => !!p);
  }
  return [shift(at, -LANE_STEP, 0), shift(at, LANE_STEP, 0)];
};

// ---- painted objects ----

/** A painted stone object: dark rim under, the painted body with its moving glint. */
interface Obj {
  rim: Piece;
  body: Piece;
  fx: ShineHandle;
  /** Body opacity factor (a layer over a card stays a little see-through so the card shows). */
  k: number;
  done: () => void;
}

const obj = (layer: Layer, name: string, w: number, cards: Pt[], at: Pt, o: { angle?: number; bounce?: number; k?: number } = {}): Obj => {
  const rim = piece(layer, S(name), w, false);
  rim.sprite.color = RIM;
  const body = piece(layer, S(name), w, false);
  const fx = shine(layer, body.sprite, cards.length ? { from: at, cards } : null, {
    ramp: AMB_HEX, angle: o.angle ?? 35, width: 0.22, speed: 1, gain: 0.55, sparkle: 0.35, facet: 0.8, bounce: o.bounce ?? 0.55, radius: 105,
  });
  return { rim, body, fx, k: o.k ?? 1, done: () => { drop(rim, body); fx.done(); } };
};

/** Poses an object by its centre; `flip` mirrors it (a left/right plate). */
const put = (o: Obj, at: Pt, s: number, a: number, rad = 0, flip = 1): void => {
  pose(o.rim, shift(at, 0, -2), rad, s * 1.05 * flip, a * 0.85 * o.k, s * 1.05);
  pose(o.body, at, rad, s * flip, a * o.k, s);
};
/** Poses an object standing on its bottom edge at `base`, `sy` tall. */
const stand = (o: Obj, base: Pt, sx: number, sy: number, a: number): void => {
  poseBase(o.rim, shift(base, 0, -2), sx * 1.05, sy * 1.05, a * 0.6 * o.k);
  poseBase(o.body, base, sx, sy, a * o.k);
};

/** The stone chip (greyscale) tinted by the amber ramp, additive. */
const chipPiece = (layer: Layer, w: number): Piece => {
  const p = piece(layer, S("chip"), w, true);
  gradientMap(p.sprite, AMB, true, 1.1);
  return p;
};

// ---- light ----

/** The HIT frame: a pale-gold flash on the card, a directional jolt and a few amber rays, exactly at `at`. */
const hit = (ctx: VfxCtx, at: Pt, from: Pt, weight = 1): void => {
  const layer = ctx.layer;
  const dir = dist(from, at) > 1 ? angleOf(from, at) : -UP;
  const fl = canvas(layer);
  void over(layer, 0.18, (t) => {
    fl.g.clear();
    fl.g.fillColor = col(HOT, 0.85 * (1 - t) ** 2);
    fl.g.roundRect(at.x - 62, at.y - 62, 124, 124, 10);
    fl.g.fill();
  }).then(() => fl.done());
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
    emit(layer, at, { color: [HOT, GOLD, 0xc8741a], kind: "blade", life: [0.14, 0.26],
      size: [(30 + hash(i, at.x) * 18) * weight, 3], alpha: 0.95, rotation: a, speed: [160 * weight, 260 * weight], angle: [a, a], drag: 3 });
  }
};

/** A compact burst of stone chips (`n` pieces) thrown from `at` around `dir`; short range, gone in 0.35 s. */
const chips = (layer: Layer, at: Pt, dir: number, n: number, reach = 58): void => {
  for (let i = 0; i < n; i++) {
    const a = dir + (i - (n - 1) / 2) * (2.0 / Math.max(1, n - 1)) + (hash(i, at.y) - 0.5) * 0.3;
    const p = chipPiece(layer, 14 + hash(i, 3) * 10);
    const r = reach * (0.7 + 0.5 * hash(i, 7));
    const spin = (hash(i, 11) - 0.5) * 5;
    void over(layer, 0.38, (t) => {
      pose(p, polar(at, a, r * ease.out(t)), a + spin * t, 0.85 + 0.4 * (1 - t), Math.min(1, t * 8) * (1 - t) ** 1.5);
    }).then(() => drop(p));
  }
};

/** Short, quiet inward gather of four amber rays. */
const charge = async (ctx: VfxCtx, at: Pt, seconds: number): Promise<void> => {
  const c = canvas(ctx.layer);
  await over(ctx.layer, seconds, (t) => {
    c.g.clear();
    for (let i = 0; i < 4; i++) {
      const dir = UP + i * Math.PI / 2;
      const tip = polar(at, dir, 12 + 50 * (1 - ease.in(t)));
      const tail = polar(tip, dir, 11);
      for (const [w, color, a] of [[5, 0x5a2a08, 0.55], [3, 0xffb02e, 0.6], [1, HOT, 0.9]]) {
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

/** Amber-glowing cracks spreading over the card at `at` from the contact point (they grow, then cool and fade). */
const crack = (layer: Layer, at: Pt, dir: number): void => {
  const c = canvas(layer);
  const arms = Array.from({ length: 8 }, (_, i) => {
    const a = dir + Math.PI + (i - 3.5) * 0.62 + (hash(i, 4) - 0.5) * 0.3;
    return { a, len: 32 + hash(i, 8) * 26, kink: (hash(i, 2) - 0.5) * 0.9, twig: hash(i, 6) > 0.4 };
  });
  void over(layer, 0.55, (t) => {
    const grow = ease.out(Math.min(1, t / 0.3));
    const fade = t < 0.45 ? 1 : (1 - (t - 0.45) / 0.55) ** 1.4;
    c.g.clear();
    for (const [w, color, al] of [[4, 0x8a3a0c, 0.35], [2, GOLD, 0.9], [0.9, HOT, 1]] as const) {
      c.g.strokeColor = col(color, al * fade);
      c.g.lineWidth = w;
      for (const arm of arms) {
        const p1 = polar(at, arm.a, arm.len * 0.55 * grow);
        const p2 = polar(p1, arm.a + arm.kink, arm.len * 0.45 * grow);
        c.g.moveTo(at.x, at.y);
        c.g.lineTo(p1.x, p1.y);
        c.g.lineTo(p2.x, p2.y);
        if (arm.twig) {
          const q = polar(p1, arm.a - arm.kink * 1.6, 13 * grow);
          c.g.moveTo(p1.x, p1.y);
          c.g.lineTo(q.x, q.y);
        }
      }
      c.g.stroke();
    }
  }).then(() => c.done());
};

/** A soft amber link that draws itself from `a` to `b` and fades (Orrund lending his stone to an ally). */
const stoneLink = (layer: Layer, a: Pt, b: Pt, secs = 0.7): Promise<void> => {
  const c = canvas(layer);
  const bow = (b.x - a.x) * 0.0 + 22;
  return over(layer, secs, (t) => {
    const grow = Math.min(1, t * 3.2);
    const fade = t < 0.4 ? 1 : (1 - (t - 0.4) / 0.6) ** 1.5;
    c.g.clear();
    const pts: Pt[] = [];
    for (let i = 0; i <= 14; i++) {
      const u = (i / 14) * grow;
      const m = mix(a, b, u);
      pts.push({ x: m.x, y: m.y + Math.sin(Math.PI * u) * bow });
    }
    for (const [w, color, al] of [[7, 0xc8741a, 0.2], [3.5, GOLD, 0.45], [1.3, HOT, 0.85]] as const) {
      c.g.strokeColor = col(color, al * fade);
      c.g.lineWidth = w;
      c.g.moveTo(pts[0].x, pts[0].y);
      pts.slice(1).forEach((q) => c.g.lineTo(q.x, q.y));
      c.g.stroke();
    }
  }).then(() => c.done());
};

/** The glint runs over the stone while it holds, then it fades softly. */
const linger = (layer: Layer, o: Obj, secs: number, fn: (a: number) => void): Promise<void> =>
  over(layer, secs, (t) => {
    const a = t < 0.55 ? 1 : 1 - ((t - 0.55) / 0.45) ** 1.6;
    fn(clamp(a, 0, 1));
    o.fx.set(clamp(t / 0.7, 0, 1), clamp(a * 1.2, 0, 1));
  }).then(() => o.done());

// ---- skills ----

/** Allies whose armour a team skill shows: every ally lane (the engine's targets only name Orrund himself). */
const teamOf = (ctx: VfxCtx): Pt[] => (ctx.rows.ally.length ? ctx.rows.ally : [ctx.from]);

/** Plates of the Mountain Core form on the card at `at`: two shoulder plates drop on, a shine sweep, a soft fade. `k` doubles the weight for a neighbour. */
const plates = async (ctx: VfxCtx, at: Pt, k: number, hold: number, quiet = false): Promise<void> => {
  const layer = ctx.layer;
  const cards = neighbours(ctx, at);
  const w = 54 + 12 * (k - 1);
  const pair = [-1, 1].map((side) => ({ side, o: obj(layer, "plate", w, cards, at, { angle: side > 0 ? 30 : 150, bounce: 0.4 + 0.2 * (k - 1) }) }));
  const spot = (side: number): Pt => shift(at, side * 33, 18);
  await over(layer, 0.2, (t) => {
    const e = ease.out(t);
    pair.forEach(({ side, o }) => {
      put(o, shift(spot(side), side * 14 * (1 - e), 36 * (1 - e)), 1.5 - 0.5 * e, Math.min(1, t * 4), 0, side);
      o.fx.set(0, 0);
    });
  });
  // contact: a small amber flash on each shoulder and a puff of chips
  pair.forEach(({ side }) => {
    if (!quiet) void flash(layer, spot(side), { ramp: AMB_HEX, radius: 34 + 8 * (k - 1), rays: 4, secs: 0.2, intensity: 0.9 }).play();
    chips(layer, spot(side), UP + side * 0.9, 3, 28);
  });
  if (k > 1) {
    const g = glow(layer, at, { ramp: AMB_HEX, radius: 64, intensity: 0.7 });
    void over(layer, 0.5, (t) => g.set(Math.sin(Math.PI * Math.min(1, t * 1.3)) * 0.8, 1)).then(() => g.done());
  }
  await Promise.all(pair.map(({ side, o }) =>
    linger(layer, o, hold, (a) => put(o, spot(side), 1 + 0.02 * (1 - a), a, 0, side))));
};

/** P: Orrund lends stone to the whole team: an amber line to every ally, a plate pair on each, double on the two beside him. */
const mountainCore = async (ctx: VfxCtx): Promise<void> => {
  const layer = ctx.layer;
  const om = ctx.from;
  await charge(ctx, om, 0.14);
  const g = glow(layer, om, { ramp: AMB_HEX, radius: 72, intensity: 0.9 });
  void over(layer, 0.7, (t) => g.set(Math.sin(Math.PI * Math.min(1, t * 1.3)) * 0.9, 1)).then(() => g.done());
  const jobs = teamOf(ctx).map((at, i) => {
    const d = Math.abs(at.x - om.x);
    const near = d > 20 && d < LANE_STEP * 1.4;
    return wait(layer, 0.04 * i).then(async () => {
      if (d > 20) void stoneLink(layer, shift(om, 0, 10), shift(at, 0, 20), 0.6);
      await plates(ctx, at, near ? 2 : 1, 0.6);
    });
  });
  await Promise.all(jobs);
  await wait(layer, 0.08);
};

/** Q: a thicker boulder layer grows over every ally; the glint runs across it. */
const boulderOn = async (ctx: VfxCtx, at: Pt, hold: number): Promise<void> => {
  const layer = ctx.layer;
  const base = shift(at, 0, -50);
  const o = obj(layer, "boulder", CARD + 16, neighbours(ctx, at), at, { angle: 25, k: 0.78, bounce: 0.5 });
  await over(layer, 0.22, (t) => {
    const e = ease.out(t);
    stand(o, base, 0.7 + 0.3 * e, 0.12 + 0.88 * e + 0.06 * Math.sin(Math.PI * t), Math.min(1, t * 5));
    o.fx.set(0, 0);
  });
  chips(layer, shift(base, 0, 14), UP, 4, 40);
  void flash(layer, shift(at, 0, -30), { ramp: AMB_HEX, radius: 46, rays: 5, secs: 0.2, intensity: 0.8 }).play();
  await linger(layer, o, hold, (a) => stand(o, base, 1, 1, a));
};

const boulders = async (ctx: VfxCtx): Promise<void> => {
  const layer = ctx.layer;
  await charge(ctx, ctx.from, 0.16);
  const g = glow(layer, ctx.from, { ramp: AMB_HEX, radius: 76, intensity: 0.9 });
  void over(layer, 0.7, (t) => g.set(Math.sin(Math.PI * Math.min(1, t * 1.3)) * 0.9, 1)).then(() => g.done());
  await Promise.all(teamOf(ctx).map((at, i) => wait(layer, 0.05 * i).then(() => boulderOn(ctx, at, 0.7))));
  await wait(layer, 0.08);
};

/** E: the stone slab drops in front of the protected ally; the HIT is the contact frame (the incoming blow stops on it). */
const slabOn = async (ctx: VfxCtx, at: Pt, width: number, hold: number): Promise<void> => {
  const layer = ctx.layer;
  const foe = ctx.rows.foe.reduce<Pt | null>((best, f) => (!best || Math.abs(f.x - at.x) < Math.abs(best.x - at.x) ? f : best), null);
  const aim = foe ? angleOf(at, foe) : UP;
  const o = obj(layer, "slab", width, neighbours(ctx, at), at, { angle: 40 });
  await over(layer, 0.16, (t) => {
    const k = ease.in(t);
    put(o, shift(at, 0, 26 * (1 - k)), 1.45 - 0.45 * k, Math.min(1, t * 4));
    o.fx.set(0, 0);
  });
  hit(ctx, at, polar(at, aim, 60), 0.9);
  void flash(layer, polar(at, aim, 20), { ramp: AMB_HEX, radius: 58, rays: 6, secs: 0.22, intensity: 1 }).play();
  chips(layer, polar(at, aim, 22), aim, 7);
  void linger(layer, o, hold, (a) => put(o, at, 1 + 0.02 * (1 - a), a));
};

const wall = async (ctx: VfxCtx): Promise<void> => {
  const layer = ctx.layer;
  const allies = ctx.meta?.protect?.length ? ctx.meta.protect : ctx.to.length ? ctx.to : [ctx.from];
  await charge(ctx, ctx.from, ctx.meta?.answer ? 0.08 : 0.14);
  const g = glow(layer, ctx.from, { ramp: AMB_HEX, radius: 70, intensity: 0.8 });
  void over(layer, 0.5, (t) => g.set(Math.sin(Math.PI * Math.min(1, t * 1.3)) * 0.8, 1)).then(() => g.done());
  await Promise.all(allies.map((at, i) => wait(layer, 0.04 * i).then(() => slabOn(ctx, at, 84, 0.7))));
  ctx.onBeat?.(0);
  await wait(layer, 0.45);
};

/** R: a ring of stone rises around every ally: a peak behind each, plates at the shoulders, Orrund's own peak towering. */
const peakOn = async (ctx: VfxCtx, at: Pt, own: boolean, hold: number): Promise<void> => {
  const layer = ctx.layer;
  const base = shift(at, 0, -52);
  const w = own ? CARD + 40 : CARD + 8;
  const o = obj(layer, "peak", w, neighbours(ctx, at), at, { angle: 70, k: 0.8, bounce: own ? 0.7 : 0.5 });
  await over(layer, 0.24, (t) => {
    const e = ease.out(t);
    stand(o, base, 0.65 + 0.35 * e, 0.1 + 0.9 * e + 0.07 * Math.sin(Math.PI * t), Math.min(1, t * 5));
    o.fx.set(0, 0);
  });
  chips(layer, shift(base, 0, 10), UP, own ? 7 : 5, 46);
  void flash(layer, shift(at, 0, -20), { ramp: AMB_HEX, radius: own ? 62 : 46, rays: 6, secs: 0.24, intensity: 0.5 }).play();
  await linger(layer, o, hold, (a) => stand(o, base, 1, 1, a));
};

const mountainFall = async (ctx: VfxCtx): Promise<void> => {
  const layer = ctx.layer;
  await charge(ctx, ctx.from, 0.2);
  const g = glow(layer, ctx.from, { ramp: AMB_HEX, radius: 90, intensity: 0.6, rays: 6 });
  void over(layer, 0.9, (t) => g.set(Math.sin(Math.PI * Math.min(1, t * 1.2)) * 0.7, 1 + 0.15 * t, t)).then(() => g.done());
  await Promise.all(teamOf(ctx).map((at, i) => {
    const own = dist(at, ctx.from) < 20;
    return wait(layer, 0.05 * i).then(async () => {
      if (!own) void stoneLink(layer, shift(ctx.from, 0, 10), shift(at, 0, 20), 0.7);
      await Promise.all([peakOn(ctx, at, own, 0.8), plates(ctx, at, 1, 0.8, true)]);
    });
  }));
  await wait(layer, 0.08);
};

/** Melee: nothing travels from Orrund's card. The slab's front tip thrusts in at the target (rim and stone). */
const slam = async (ctx: VfxCtx, from: Pt, to: Pt, beat: number): Promise<void> => {
  const layer = ctx.layer;
  const dir = angleOf(from, to);
  const W = 104;
  const rad = dir - Math.PI / 2 + 0.1;
  const rim = piece(layer, S("slab"), W, false);
  rim.sprite.color = RIM;
  const body = piece(layer, S("slab"), W, false);
  const H = body.h;
  [rim, body].forEach((p) => { filled(p, "v"); reveal(p, 0.3, 1); });
  const centre = (lead: Pt): Pt => polar(lead, dir + Math.PI, H * 0.5);
  const startLead = polar(to, dir + Math.PI, 110);
  const stopLead = polar(to, dir + Math.PI, 12);
  const place = (lead: Pt, a: number, r = rad): void => {
    const c = centre(lead);
    pose(rim, shift(c, 0, -2), r, 1.06, a * 0.85);
    pose(body, c, r, 1, a);
  };
  const trail = motionTrail(layer, body.node, { ramp: AMB, ghosts: 3, spacing: 24, fade: 0.55, streak: 1, streakLen: 3, stretch: 1, glint: 0.7 });
  await over(layer, 0.05, (t) => place(startLead, t * 0.9));
  await over(layer, 0.09, (t) => {
    const lead = mix(startLead, stopLead, ease.in(t));
    place(lead, 1);
    trail.update(centre(lead), dir, t);
  });
  trail.done();
  hit(ctx, to, from, 1.1);
  void flash(layer, to, { ramp: AMB_HEX, radius: 60, rays: 6, secs: 0.22, intensity: 1 }).play();
  crack(layer, to, dir);
  for (let i = 0; i < 6; i++) {
    const a = dir + Math.PI + (hash(i, 3) - 0.5) * 2.4;
    emit(layer, polar(to, dir + Math.PI, 18), { color: [0xe8c890, 0xc8a070, HOT], kind: "glow", life: [0.3, 0.5], size: [10, 34], alpha: 0.4,
      speed: [26, 66], angle: [a, a], drag: 3, additive: false });
  }
  chips(layer, polar(to, dir + Math.PI, 18), dir + Math.PI, 6, 42);
  ctx.onBeat?.(beat);
  void over(layer, 0.2, (t) => {
    place(polar(stopLead, dir + Math.PI, 12 * ease.out(t)), (1 - t) ** 1.6, rad - 0.1 * t);
  }).then(() => drop(rim, body));
  await wait(layer, 0.1);
};

const basic = async (ctx: VfxCtx): Promise<void> => {
  const hops = hopsOf(ctx, "damage");
  for (let i = 0; i < hops.length; i++) await slam(ctx, ctx.from, hops[i].to, i);
  await wait(ctx.layer, 0.1);
};

defineVariant("orrund-vc", "orrund", "Lõi Núi · Bồi Núi · Vách Đá · Núi Lở (concept, fx/shine)", () => {
  preload([S("plate"), S("boulder"), S("slab"), S("peak"), S("chip"), "vfx/malus/glowg"]);
  registerSkillVfx(basicKey("orrund"), basic, "Đánh thường");
  registerSkillVfx(skillKey("orrund", "p"), mountainCore, "Lõi Núi (P)");
  registerSkillVfx(skillKey("orrund", "q"), boulders, "Bồi Núi (Q)");
  registerSkillVfx(skillKey("orrund", "e"), wall, "Vách Đá (E)");
  registerSkillVfx(skillKey("orrund", "r"), mountainFall, "Núi Lở (R)");
});
