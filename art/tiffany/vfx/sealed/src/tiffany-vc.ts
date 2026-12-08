// Variant "tiffany-vc" "concept" (owner 2026-12-02): the locked VFX concept (.claude/concepts/vfx/look.md, split.md); split table
// art/style-test/heroes/tiffany/vfx/v-concept/split.md. Tiffany is a RANGED support mage: her card stays still, notes fly, heals land
// as soft light on allies. Painted full colour (resources/vfx/tiffany-vc/): the big eighth note of Q, the beamed pair of notes of R,
// the silver microphone with the turquoise bow of E, the ribbon heart of P, the stage lamp of R. Greyscale pieces (silky sound ribbon,
// small note) are tinted by a teal gradient map. Light is code: fx/light.ts (flash on every hit, glow, godRays = the stage lights of R),
// the painted pieces glint with fx/shine.ts, the flying notes leave fx/motion.ts trails. No stacks are drawn (Fan Love marks live on the
// card). Heals are soft: a teal glow, rising hearts and glints, no flash. Every skill plays three beats once: gather -> HIT -> fade.
// Keys (same as the hero's own file): basic, P, Q, E, R.
import { Color } from "cc";
import { clamp, dist, ease, emit, lob, over, polar, rand, shift, star, UP, wait, type Path } from "../helpers";
import { angleOf } from "../particles";
import { canvas, col } from "../kit";
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import { boardCardAt } from "../swap";
import { gradientMap } from "../fx/gradient";
import type { Ramp } from "../fx/ramps";
import { flash as lightFlash, glow, godRays } from "../fx/light";
import { motionTrail } from "../fx/motion";
import { shine, type ShineHandle } from "../fx/shine";
import type { Hop, Pt, VfxCtx } from "../types";
import { drop, filled, hash, piece, pose, preload, reveal, span, type Layer, type Piece } from "./malus-common";
import { defineVariant } from "./index";
import "../scenarios/tiffany";

const ROOT = "vfx/tiffany-vc";
const S = (n: string): string => `${ROOT}/${n}`;
/** Deep teal under every painted piece: darker than the board, so the white-mint pieces pop. */
const RIM = new Color(8, 58, 66, 255);
/** Stage light of the icons: deep teal -> turquoise -> mint -> ice white -> white-hot. Grey pieces, flashes and rays are tinted by it. */
const TEAL: Ramp = [0x0a4a52, 0x19b5b0, 0x6ff0de, 0xd8fff8, 0xffffff];
const TEAL_HEX = ["#0f6e72", "#2fd8c8", "#a4f7ec", "#eafffb"];
const ICE = 0xe6fffb;
const MINT = 0x7ff0e0;
const SILVER = 0xc6d6e8;

const hopsOf = (ctx: VfxCtx, kind: Hop["kind"]): Hop[] =>
  ctx.hops?.length ? ctx.hops : (ctx.to.length ? ctx.to : [ctx.from]).map((to) => ({ from: ctx.from, to, kind }));

// ---- painted objects ----

interface Obj {
  rim: Piece;
  body: Piece;
  fx: ShineHandle;
  done: () => void;
}

/** A painted object: dark rim under, the painted body with its moving glint. */
const obj = (layer: Layer, name: string, w: number, o: { angle?: number } = {}): Obj => {
  const rim = piece(layer, S(name), w, false);
  rim.sprite.color = RIM;
  const body = piece(layer, S(name), w, false);
  const fx = shine(layer, body.sprite, null, { ramp: TEAL_HEX, angle: o.angle ?? 35, width: 0.22, speed: 1, gain: 0.5, sparkle: 0.4, facet: 0.3, bounce: 0 });
  return { rim, body, fx, done: () => { drop(rim, body); fx.done(); } };
};

/** Poses an object by its centre; the rim is a little bigger and offset down. */
const put = (o: Obj, at: Pt, rad: number, s: number, a: number): void => {
  pose(o.rim, shift(at, 0, -2), rad, s * 1.06, a * 0.8);
  pose(o.body, at, rad, s, a);
};

/** A greyscale light piece (ribbon, small note) tinted by the teal ramp, additive. */
const grey = (layer: Layer, name: string, w: number, gain = 1): Piece => {
  const p = piece(layer, S(name), w, true);
  gradientMap(p.sprite, TEAL, true, gain);
  return p;
};

// ---- light ----

/** The HIT frame: an ice flash on the card, a small jolt, a mint flash with rays, tiny notes and sparks, exactly at `at`. */
const hit = (ctx: VfxCtx, at: Pt, from: Pt, weight = 1): void => {
  const layer = ctx.layer;
  const dir = dist(from, at) > 1 ? angleOf(from, at) : -UP;
  const wash = canvas(layer);
  void over(layer, 0.18, (t) => {
    wash.g.clear();
    wash.g.fillColor = col(ICE, 0.85 * (1 - t) ** 2);
    wash.g.roundRect(at.x - 62, at.y - 62, 124, 124, 10);
    wash.g.fill();
  }).then(() => wash.done());
  void lightFlash(layer, at, { ramp: TEAL_HEX, radius: 62 * weight, rays: 7, secs: 0.24, intensity: 1 }).play();
  const card = boardCardAt(layer, at);
  if (card) {
    const base = { x: card.position.x, y: card.position.y };
    void over(layer, 0.18, (t) => {
      const shove = Math.sin(t * 35) * 5 * weight * (1 - t) ** 2;
      if (card.isValid) card.setPosition(base.x + Math.cos(dir) * shove, base.y + Math.sin(dir) * shove);
    }).then(() => { if (card.isValid) card.setPosition(base.x, base.y); });
  }
  for (let i = 0; i < 4; i++) {
    const a = dir + Math.PI + (i - 1.5) * 0.5;
    emit(layer, at, { color: [ICE, MINT, SILVER], kind: "blade", life: [0.14, 0.24],
      size: [(22 + hash(i, at.x) * 12) * weight, 3], alpha: 0.95, rotation: a, speed: [130 * weight, 220 * weight], angle: [a, a], drag: 3 });
  }
};

/** Small tinted notes drifting up from `at` and fading (a compact burst, gone in 0.55 s). */
const notes = (layer: Layer, at: Pt, n: number, reach = 54, spread = 1.6): void => {
  for (let i = 0; i < n; i++) {
    const a = UP + (i - (n - 1) / 2) * (spread / Math.max(1, n - 1)) + (hash(i, at.y) - 0.5) * 0.3;
    const p = grey(layer, "notegrey", 22 + hash(i, 3) * 12, 1.3);
    const r = reach * (0.7 + 0.5 * hash(i, 7));
    const spin = (hash(i, 11) - 0.5) * 1.2;
    void over(layer, 0.55, (t) => {
      pose(p, polar(at, a, r * ease.out(t)), spin * t, 0.8 + 0.3 * (1 - t), Math.min(1, t * 8) * (1 - t) ** 1.3);
    }).then(() => drop(p));
  }
};

/** Short, quiet inward gather of four teal light lines (a breath before she sings). */
const charge = async (ctx: VfxCtx, at: Pt, seconds: number): Promise<void> => {
  const c = canvas(ctx.layer);
  await over(ctx.layer, seconds, (t) => {
    c.g.clear();
    for (let i = 0; i < 4; i++) {
      const dir = UP + Math.PI / 4 + i * Math.PI / 2;
      const tip = polar(at, dir, 12 + 44 * (1 - ease.in(t)));
      const tail = polar(tip, dir, 11);
      for (const [w, color, a] of [[5, 0x0a4a52, 0.5], [3, 0x2fd8c8, 0.6], [1, ICE, 0.9]] as const) {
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

/** The glint runs over a piece while it holds, then it fades softly. */
const linger = (layer: Layer, o: Obj, secs: number, posing: (a: number) => void): Promise<void> =>
  over(layer, secs, (t) => {
    const a = t < 0.5 ? 1 : 1 - ((t - 0.5) / 0.5) ** 1.6;
    posing(clamp(a, 0, 1));
    o.fx.set(clamp(t / 0.7, 0, 1), clamp(a * 1.2, 0, 1));
  }).then(() => o.done());

/** A soft additive plus sign (the heal) at `at`, size `r`, `a` alpha. */
const plus = (layer: Layer, at: Pt, r: number, secs: number): void => {
  const c = canvas(layer, true);
  void over(layer, secs, (t) => {
    c.g.clear();
    const a = Math.min(1, t * 6) * (1 - t) ** 1.4;
    const y = at.y + 26 * ease.out(t);
    for (const [w, color, al] of [[r * 0.62, MINT, 0.3], [r * 0.34, ICE, 0.95]] as const) {
      c.g.fillColor = col(color, al * a);
      c.g.roundRect(at.x - r, y - w / 2, r * 2, w, w / 2);
      c.g.roundRect(at.x - w / 2, y - r, w, r * 2, w / 2);
      c.g.fill();
    }
  }).then(() => c.done());
};

/** Soft landing of a heal on `at`: a teal glow (no flash), a plus, two hearts and small notes rising, glints. */
const healLand = (layer: Layer, at: Pt): void => {
  const g = glow(layer, at, { ramp: TEAL_HEX, radius: 100, intensity: 0.95, core: 0.4, soft: 0.7 });
  void over(layer, 0.6, (t) => g.set(Math.sin(Math.PI * Math.min(1, t * 1.15)) * 0.9, 0.8 + 0.35 * t)).then(() => g.done());
  plus(layer, shift(at, 0, 8), 10, 0.55);
  for (let i = 0; i < 2; i++) {
    const h = piece(layer, S("heart"), 32 - i * 6, false);
    const x = (i ? 1 : -1) * 18;
    void over(layer, 0.6, (t) => pose(h, shift(at, x + Math.sin(t * 5 + i) * 4, -6 + 46 * ease.out(t)), Math.sin(t * 4 + i) * 0.15, 0.8 + 0.25 * t, Math.min(1, t * 7) * (1 - t) ** 1.3)).then(() => drop(h));
  }
  notes(layer, shift(at, 0, 4), 3, 40, 1.2);
  for (let i = 0; i < 4; i++) {
    const p = shift(at, rand(-26, 26), rand(-20, 20));
    star(layer, p, 5 + rand(0, 4), [ICE, MINT], 0.3 + rand(0, 0.15), rand(0, 1), 0, 0.8);
  }
};

// ---- flights ----

/** A painted note/heart flying along `path` with a motion trail; resolves on arrival. The piece is dropped at the end. */
const flyObj = async (ctx: VfxCtx, name: string, w: number, path: Path, secs: number, rise = 0): Promise<void> => {
  const layer = ctx.layer;
  const o = obj(layer, name, w, { angle: 50 });
  const trail = motionTrail(layer, o.body.node, { ramp: TEAL, ghosts: 3, spacing: 20, fade: 0.5, streak: 1.1, streakLen: 3, stretch: 1.05, glint: 0.8 });
  let prev = path(0);
  await over(layer, secs, (t) => {
    const at = path(ease.inOut(t));
    const dir = dist(prev, at) > 0.5 ? angleOf(prev, at) : 0;
    prev = at;
    put(o, at, Math.sin(t * 8) * 0.18 + rise, 1 + 0.06 * Math.sin(t * Math.PI), Math.min(1, t * 8));
    trail.update(at, dir, t);
  });
  trail.done();
  o.done();
};

/** Hearts and a small note fly from `src` to the ally the engine healed, then land softly; resolves on landing. */
const healHop = async (ctx: VfxCtx, src: Pt, to: Pt, secs = 0.3): Promise<void> => {
  if (dist(src, to) > 24) {
    const jobs = [0, 1].map((k) => wait(ctx.layer, k * 0.07).then(() => flyObj(ctx, k ? "note" : "heart", k ? 24 : 32, lob(src, to, 40 + k * 16), secs)));
    await Promise.all(jobs);
  } else await wait(ctx.layer, secs * 0.3);
  healLand(ctx.layer, to);
};

/** A ribbon of grey light streaking from `a` to `b` (revealed head first, then the tail catches up). */
const sweepRibbon = (layer: Layer, a: Pt, b: Pt, secs: number, thick = 0.5): Promise<void> => {
  const r = filled(grey(layer, "ribbon", 130, 1.4), "h");
  return over(layer, secs, (t) => {
    reveal(r, clamp((t - 0.35) * 1.5, 0, 1), clamp(t * 1.8, 0, 1));
    span(r, a, b, thick, Math.min(1, t * 6) * (1 - ease.in(clamp((t - 0.7) / 0.3, 0, 1))));
  }).then(() => drop(r));
};

// ---- skills ----

/** Basic: one small note flicked at the foe; the Fan Love heal follows as a heal hop. */
const basic = async (ctx: VfxCtx): Promise<void> => {
  const hops = hopsOf(ctx, "damage");
  const layer = ctx.layer;
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    if (h.kind === "damage") {
      const start = polar(h.from, angleOf(h.from, h.to), 40);
      const g = glow(layer, start, { ramp: TEAL_HEX, radius: 26, intensity: 0.8 });
      await over(layer, 0.08, (t) => g.set(t, 0.6 + 0.4 * t));
      g.done();
      await flyObj(ctx, "note", 30, lob(start, h.to, 12), 0.2);
      hit(ctx, h.to, h.from, 0.8);
      notes(layer, h.to, 3, 50);
    } else await healHop(ctx, h.from, h.to, 0.2);
    ctx.onBeat?.(i);
  }
  await wait(layer, 0.1);
};

/** P Fan Love: a ribbon heart blooms above her, then hearts and notes flow to the ally the engine healed. */
const fanLove = async (ctx: VfxCtx): Promise<void> => {
  const layer = ctx.layer;
  const src = shift(ctx.from, 0, 58);
  const heals = hopsOf(ctx, "heal").filter((h) => h.kind === "heal");
  const o = obj(layer, "heart", 84, { angle: 70 });
  const g = glow(layer, src, { ramp: TEAL_HEX, radius: 96, intensity: 0.95, rays: 6, rayLen: 0.5 });
  await over(layer, 0.22, (t) => {
    const k = ease.out(t);
    put(o, src, 0, 0.4 + 0.65 * k, Math.min(1, t * 5));
    g.set(Math.sin(Math.PI * Math.min(1, t * 1.1)) * 0.9, 0.7 + 0.5 * k);
    o.fx.set(0, 0);
  });
  star(layer, src, 18, [ICE, MINT], 0.22, 0.2, 0, 0.9);
  notes(layer, src, 3, 44);
  void over(layer, 0.4, (t) => g.set((1 - t) ** 1.6 * 0.7, 1 + 0.3 * t)).then(() => g.done());
  void linger(layer, o, 0.45, (a) => put(o, src, 0, 1.05 + 0.1 * (1 - a), a));
  for (let i = 0; i < heals.length; i++) {
    await healHop(ctx, src, heals[i].to, 0.28);
    ctx.onBeat?.(i);
  }
  if (!heals.length) { healLand(layer, ctx.from); ctx.onBeat?.(0); }
  await wait(layer, 0.2);
};

/** Q Encore Note: one big note swoops in with a ribbon behind it; a second, smaller flight carries the bounce. */
const encore = async (ctx: VfxCtx): Promise<void> => {
  const layer = ctx.layer;
  await charge(ctx, ctx.from, 0.12);
  const hops = hopsOf(ctx, "damage");
  let first = true;
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    if (h.kind !== "damage") { await healHop(ctx, h.from, h.to, 0.22); ctx.onBeat?.(i); continue; }
    const start = first ? polar(h.from, angleOf(h.from, h.to), 46) : h.from;
    const big = first ? 66 : 46;
    if (first) {
      const o = obj(layer, "note", big, { angle: 50 });
      await over(layer, 0.14, (t) => { put(o, start, -0.1 + (1 - t) * 0.4, 0.3 + 0.7 * ease.out(t), Math.min(1, t * 5)); o.fx.set(t, 1); });
      o.done();
    }
    void sweepRibbon(layer, start, h.to, 0.38, 1.0);
    await flyObj(ctx, "note", big, lob(start, h.to, first ? 16 : 60), first ? 0.24 : 0.22);
    hit(ctx, h.to, start, first ? 1.4 : 1.1);
    notes(layer, h.to, first ? 5 : 4, 70);
    first = false;
    ctx.onBeat?.(i);
  }
  await wait(layer, 0.12);
};

/** E Healing Ballad: the microphone flares by her, a sound ribbon sweeps every foe, small notes burst where it lands. */
const ballad = async (ctx: VfxCtx): Promise<void> => {
  const layer = ctx.layer;
  const hops = hopsOf(ctx, "damage");
  const top = shift(ctx.from, 0, 62);
  const o = obj(layer, "mic", 68, { angle: 60 });
  const g = glow(layer, top, { ramp: TEAL_HEX, radius: 100, intensity: 0.9, rays: 8, rayLen: 0.55 });
  await over(layer, 0.2, (t) => {
    put(o, top, 0, 0.5 + 0.55 * ease.out(t), Math.min(1, t * 5));
    g.set(Math.sin(Math.PI * Math.min(1, t * 1.1)) * 0.85, 0.7 + 0.5 * t);
    o.fx.set(0, 0);
  });
  star(layer, top, 22, [ICE, MINT], 0.22, 0, 0, 0.9);
  const foes = hops.filter((h) => h.kind === "damage");
  foes.forEach((h, j) => void wait(layer, 0.03 * j).then(() => sweepRibbon(layer, shift(top, 0, 14), h.to, 0.34, 0.9)));
  void over(layer, 0.45, (t) => g.set((1 - t) ** 1.6 * 0.8, 1 + 0.3 * t)).then(() => g.done());
  void linger(layer, o, 0.6, (a) => put(o, top, 0, 1.05, a));
  await wait(layer, 0.2);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    if (h.kind === "damage") {
      hit(ctx, h.to, top, 1.3);
      notes(layer, h.to, 4, 64);
      await wait(layer, 0.04);
    } else await healHop(ctx, top, h.to, 0.2);
    ctx.onBeat?.(i);
  }
  await wait(layer, 0.15);
};

/** R Grand Concert: a beamed pair of notes blooms over her, then a stage light drops on every foe (biggest hit of her kit). */
const concert = async (ctx: VfxCtx): Promise<void> => {
  const layer = ctx.layer;
  const hops = hopsOf(ctx, "damage");
  const top = shift(ctx.from, 0, 66);
  const o = obj(layer, "pair", 110, { angle: 50 });
  const g = glow(layer, top, { ramp: TEAL_HEX, radius: 150, intensity: 1, rays: 10, rayLen: 0.6 });
  await over(layer, 0.3, (t) => {
    put(o, top, -0.08, 0.35 + 0.7 * ease.out(t), Math.min(1, t * 5));
    g.set(Math.min(1, t * 1.4) * 0.95, 0.6 + 0.6 * t);
    o.fx.set(t, 1);
  });
  void lightFlash(layer, top, { ramp: TEAL_HEX, radius: 160, rays: 10, secs: 0.3, intensity: 1.1 }).play();
  notes(layer, top, 6, 70, 2.4);
  void over(layer, 0.5, (t) => g.set((1 - t) ** 1.6 * 0.8, 1.1 + 0.3 * t)).then(() => g.done());
  void linger(layer, o, 0.5, (a) => put(o, top, -0.08, 1.05, a));
  let j = 0;
  const lights: Promise<void>[] = [];
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    if (h.kind !== "damage") { await healHop(ctx, top, h.to, 0.2); ctx.onBeat?.(i); continue; }
    const side = h.to.x < ctx.from.x - 10 ? 1 : h.to.x > ctx.from.x + 10 ? -1 : j % 2 ? 1 : -1; // lamps lean in from the board side
    const src = shift(h.to, side * 56, 150);
    const lamp = obj(layer, "lamp", 50, { angle: 60 });
    const rad = angleOf(src, h.to) + (3 * Math.PI) / 4; // the painted lamp aims down-left
    const rays = godRays(layer, src, shift(h.to, 0, -6), { ramp: TEAL_HEX, width: 120, streaks: 0.8, speed: 1.2, intensity: 1.2 });
    await over(layer, 0.16, (t) => {
      put(lamp, src, rad, 1, Math.min(1, t * 8));
      rays.set(ease.in(t), 0, t * 0.3, Math.min(1, t * 6));
    });
    hit(ctx, h.to, src, 1.8);
    notes(layer, h.to, 6, 80, 2.2);
    ctx.onBeat?.(i);
    lights.push(over(layer, 0.34, (t) => {
      rays.set(1, ease.out(t), 0.3 + t, (1 - t) ** 1.5);
      put(lamp, src, rad, 1, 1 - ease.in(t));
    }).then(() => { rays.done(); lamp.done(); }));
    j++;
  }
  await Promise.all(lights);
  await wait(layer, 0.14);
};

defineVariant("tiffany-vc", "tiffany", "Nốt Nhạc · Fan Love · Healing Ballad · Grand Concert (concept, fx/light, fx/shine)", () => {
  preload([S("note"), S("pair"), S("mic"), S("heart"), S("lamp"), S("ribbon"), S("notegrey"), "vfx/malus/glowg"]);
  registerSkillVfx(basicKey("tiffany"), basic, "Đánh thường");
  registerSkillVfx(skillKey("tiffany", "p"), fanLove, "Fan Love (P)");
  registerSkillVfx(skillKey("tiffany", "q"), encore, "Encore Note (Q)");
  registerSkillVfx(skillKey("tiffany", "e"), ballad, "Healing Ballad (E)");
  registerSkillVfx(skillKey("tiffany", "r"), concert, "Grand Concert (R)");
});
