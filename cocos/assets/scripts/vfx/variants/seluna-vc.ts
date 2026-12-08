// Variant "seluna-vc" ("concept", owner 2026-12-02): the locked VFX concept (.claude/concepts/vfx/look.md, split.md), split table
// art/style-test/heroes/seluna/vfx/v-concept/split.md. Seluna the Starhealer: BIG DIRECT HEALS. Colours = her icons: silver-violet
// starlight, pale gold facet edges, white-hot cores. Painted greyscale pieces (resources/vfx/seluna-vc/): the eight-pointed star
// and the small diamond sparkle, tinted by gradient maps. Code owns everything alive: fx/light.ts (flash, godRays) = the soft god
// rays of starlight falling onto the ally card, fx/motion.ts = the falling star's afterimages, fx/shine.ts bounceLight = light
// spilled on the neighbouring cards. No hands are drawn (E is two ribbons of light + the star).
// Healing numbers belong to the match screen: ctx.onBeat(i) is called on the HIT frame only.
// Three beats once: gather (short) -> HIT (the biggest, brightest frame on the ally card) -> soft fade. Nothing stays on the board.
// Same registered keys as the hero's current effects (basic, p, q, e, r).
import { Color } from "cc";
import { angleOf, dist } from "../particles";
import { clamp, ease, fly, lerp, mix, over, shift, straight, wait } from "../helpers";
import { canvas, softBeam } from "../kit";
import { col } from "../shape";
import { gradientMap } from "../fx/gradient";
import { flash, glow, godRays } from "../fx/light";
import { motionTrail } from "../fx/motion";
import { bounceLight } from "../fx/shine";
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import type { Hop, Palette, Pt, VfxCtx } from "../types";
import { drop, hash, piece, pose, preload, ramp, type Layer, type Piece } from "./malus-common";
import { defineVariant } from "./index";

const V = "vfx/seluna-vc";
const S = (n: string): string => `${V}/${n}`;
const GLOWG = "vfx/malus/glowg";
const PIECES = ["star", "diamond"].map(S);

/** Silver-violet starlight: deep indigo -> violet -> lilac -> ivory -> white (the icons' body colour). */
const SILVER: number[] = [0x1c1050, 0x6a58c8, 0xb8a8f4, 0xf2ecff, 0xffffff];
/** The star's facets: lilac shadow, pale gold edge, white-hot heart (icon P and Q). */
const STAR_TONE: number[] = [0x3a2c80, 0xa894ea, 0xffdc98, 0xfff6dc, 0xffffff];
const PAL: Palette = { core: 0xfffaf0, main: 0xa896f0, deep: 0x1c1050, accent: 0xf2d890, dust: [0xf2d890, 0xe8e0ff, 0xffffff] };
/** The same colours for the fx modules (hex strings, dark -> light). */
const LIGHT_RAMP = ["#4a3aa0", "#b8a8f4", "#f2ecff", "#fffbe8"];
const RAYS_RAMP = ["#6a58c8", "#c8b8ff", "#f6f0ff", "#fff6dc"];
const RIM = new Color(28, 16, 80, 255);

const around = (ctx: VfxCtx, at: Pt, r = 300): Pt[] => [...ctx.rows.ally, ...ctx.rows.foe].filter((p) => dist(p, at) > 20 && dist(p, at) < r);

/** The hops of a heal: the engine's heals; with no hops at all (gallery key play) the first ally of the row, else the caster. */
const healHops = (ctx: VfxCtx, fallback?: Pt): Hop[] => {
  if (ctx.hops) return ctx.hops.filter((h) => h.kind !== "damage");
  const to = fallback ?? ctx.rows.ally[3] ?? ctx.from;
  return [{ from: ctx.from, to, kind: "heal" }];
};

// ---- pieces ----

const grey = (layer: Layer, path: string, w: number, tone: number[], gain = 1): Piece => {
  const p = piece(layer, path, w, true);
  gradientMap(p.sprite, tone, true, gain);
  return p;
};

/** The painted star with its code light: glow behind, dark rim under, the body, a hot additive copy. */
interface Star { glow: Piece; rim: Piece; body: Piece; hot: Piece }
const makeStar = (layer: Layer, w: number): Star => {
  const glow = grey(layer, GLOWG, w * 2.2, SILVER);
  const rim = piece(layer, S("star"), w, false);
  rim.sprite.color = RIM;
  gradientMap(rim.sprite, [0x1c1050, 0x1c1050, 0x2a2070, 0x3a2c80, 0x3a2c80], false, 1);
  const body = grey(layer, S("star"), w, STAR_TONE, 0.8);
  const hot = grey(layer, S("star"), w, [0x000000, 0x6a58c8, 0xfff0c8, 0xffffff, 0xffffff], 1.1);
  return { glow, rim, body, hot };
};
const placeStar = (s: Star, at: Pt, rot: number, k: number, a: number, heat = 0, lit = 0.55): void => {
  pose(s.glow, at, 0, k, a * lit);
  pose(s.rim, shift(at, 0, -2), rot, k * 1.07, a * 0.5);
  pose(s.body, at, rot, k, a);
  pose(s.hot, at, rot, k, a * heat * 0.25);
};
const dropStar = (s: Star): void => drop(s.glow, s.rim, s.body, s.hot);

/** `n` small diamond sparkles drifting up from `at` and fading (the icons' floating diamonds). */
const diamonds = (layer: Layer, at: Pt, n: number, spread: number, rise: number, secs: number, size: [number, number] = [14, 26]): Promise<void> => {
  const seed = Math.random() * 100;
  const ds = Array.from({ length: n }, (_, i) => ({
    p: grey(layer, S("diamond"), lerp(size[0], size[1], hash(seed, i, 2)), SILVER, 1.3),
    x: (hash(seed, i, 4) - 0.5) * spread,
    y: hash(seed, i, 6) * spread * 0.4,
    up: rise * (0.6 + 0.6 * hash(seed, i, 8)),
    rot: (hash(seed, i, 10) - 0.5) * 0.9,
    d: hash(seed, i, 12) * 0.25,
  }));
  return over(layer, secs, (t) => {
    ds.forEach(({ p, x, y, up, rot, d }) => {
      const k = clamp((t - d) / (1 - d), 0, 1);
      const e = ease.out(k);
      pose(p, { x: at.x + x * e, y: at.y + y + up * e }, rot + k * 0.5, 0.6 + 0.5 * Math.sin(Math.PI * Math.min(1, k * 1.2)), Math.sin(Math.PI * k) ** 0.7);
    });
  }).then(() => ds.forEach(({ p }) => drop(p)));
};

/** A soft glow bloom that swells and fades on `at`, with a white-hot centre. */
const bloom = (layer: Layer, at: Pt, w: number, secs: number, peak = 1): Promise<void> => {
  const g = grey(layer, GLOWG, w, SILVER);
  const h = grey(layer, GLOWG, w * 0.45, [0x6a58c8, 0xf2ecff, 0xfff0c8, 0xffffff, 0xffffff], 1.3);
  return over(layer, secs, (t) => {
    const f = ease.out(Math.min(1, t * 5));
    const a = peak * f * (1 - ramp(t, 0.25, 1));
    pose(g, at, 0, 0.5 + 0.6 * f, a);
    pose(h, at, 0, 0.5 + 0.7 * f, 0.8 * a * (1 - ramp(t, 0.1, 0.6)));
  }).then(() => drop(g, h));
};

// ---- light from the sky: god rays falling onto a card ----

/** A shaft of starlight falling onto `at` from above: it opens fast, holds, then thins out from the top. Runs in the background. */
const fall = (layer: Layer, at: Pt, height: number, width: number, secs: number, power = 1): Promise<void> => {
  const top = shift(at, 0, height);
  const ray = godRays(layer, top, shift(at, 0, -26), { ramp: RAYS_RAMP, width, streaks: 0.75, speed: 1.4, intensity: 0.3 * power });
  return over(layer, secs, (t) => {
    ray.set(ease.out(Math.min(1, t * 5)), ramp(t, 0.2, 0.9) * 0.95, t * secs, 1 - ramp(t, 0.25, 1) * 0.8);
  }).then(() => ray.done());
};

/** The HIT of a heal on a card: a white-hot flash with rays, a soft bloom, light bounced onto the neighbours, rising diamonds. */
const healHit = (ctx: VfxCtx, at: Pt, k: number): void => {
  const layer = ctx.layer;
  void flash(layer, at, { ramp: LIGHT_RAMP, radius: 140 * k, rays: 8, rayLen: 0.8, core: 0.3, secs: 0.26, intensity: 0.5 }).play();
  void bloom(layer, at, 230 * k, 0.45, 0.3);
  const spill = bounceLight(layer, at, around(ctx, at, 330), { ramp: LIGHT_RAMP, bounce: 0.5, radius: 120 });
  void over(layer, 0.6, (t) => spill.set(t, 1)).then(() => spill.done());
  void diamonds(layer, at, Math.round(7 * k), 120 * k, 90 * k, 0.8);
};

// ---- basic: a small star glint ----

const basic = async (ctx: VfxCtx): Promise<void> => {
  const layer = ctx.layer;
  const hops = ctx.hops ?? ctx.to.map((to) => ({ from: ctx.from, to, kind: "damage" as const }));
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    const d = angleOf(h.from, h.to);
    const p = grey(layer, S("diamond"), 34, STAR_TONE, 1.2);
    const trail = motionTrail(layer, p.node, { ramp: SILVER, ghosts: 3, spacing: 18, fade: 0.5, streak: 0.8, streakLen: 3, stretch: 1, glint: 0.6 });
    await over(layer, 0.2, (t) => {
      const at = mix(h.from, h.to, ease.in(t));
      pose(p, at, d - Math.PI / 2, 1, 1);
      trail.update(at, d, t);
    });
    trail.done();
    drop(p);
    void flash(layer, h.to, { ramp: LIGHT_RAMP, radius: 90, rays: 4, rayLen: 0.7, secs: 0.22 }).play();
    void diamonds(layer, h.to, 3, 70, 36, 0.4, [10, 18]);
    ctx.onBeat?.(i);
  }
  await wait(layer, 0.12);
};

// ---- P: starlight settles on the lowest ally ----

const rise = async (ctx: VfxCtx): Promise<void> => {
  const layer = ctx.layer;
  const hops = healHops(ctx);
  for (let i = 0; i < hops.length; i++) {
    const at = hops[i].to;
    const above = shift(at, 0, 150);
    const s = makeStar(layer, 74);
    // gather: a small star lights above the ally while the caster glints
    void flash(layer, ctx.from, { ramp: LIGHT_RAMP, radius: 60, rays: 4, secs: 0.2, intensity: 0.7 }).play();
    await over(layer, 0.22, (t) => placeStar(s, above, 0, 0.3 + 0.7 * ease.out(t), ease.out(t), 0, 0.6));
    // HIT: soft shaft of starlight onto the card
    void fall(layer, at, 150, 130, 0.55, 0.85);
    healHit(ctx, at, 0.8);
    ctx.onBeat?.(i);
    await over(layer, 0.45, (t) => placeStar(s, shift(above, 0, 12 * t), t * 0.25, 1 + 0.08 * t, 1 - ramp(t, 0.25, 1), 1 - ramp(t, 0, 0.5), 0.6));
    dropStar(s);
  }
  await wait(layer, 0.1);
};

// ---- Q: a falling star with a comet tail, starlight on the ally ----

const fallingStar = async (ctx: VfxCtx): Promise<void> => {
  const layer = ctx.layer;
  const hops = healHops(ctx);
  for (let i = 0; i < hops.length; i++) {
    const to = hops[i].to;
    const start = shift(to, -150, 470);
    const s = makeStar(layer, 104);
    const tail = canvas(layer);
    const dark = canvas(layer, false);
    const trail = motionTrail(layer, s.body.node, { ramp: SILVER, ghosts: 3, spacing: 38, fade: 0.4, streak: 0, stretch: 1, glint: 0 });
    // gather: the caster's staff-star sparks and a mark of light shows where the star will land
    void flash(layer, hops[i].from, { ramp: LIGHT_RAMP, radius: 70, rays: 4, secs: 0.2, intensity: 0.8 }).play();
    const mark = glow(layer, shift(to, 0, -10), { ramp: LIGHT_RAMP, radius: 100, core: 0.25, soft: 0.7, intensity: 0.7 });
    await over(layer, 0.24, (t) => mark.set(0.8 * ease.out(t), 0.5 + 0.5 * ease.out(t)));
    const hist: Pt[] = [];
    await fly(layer, straight(start, shift(to, 0, 24)), 0.32, (pt, t, d) => {
      hist.push(pt);
      if (hist.length > 14) hist.shift();
      for (const c of [tail, dark]) c.g.clear();
      if (hist.length > 1) {
        softBeam(tail.g, hist[0], pt, PAL, 26, 0.7);
      }
      placeStar(s, pt, Math.sin(t * 3) * 0.12, 0.45 + 0.55 * ease.in(t), 1, 0.2 * t, 0.7);
      trail.update(pt, d, t);
      mark.set(0.8, 1 + 0.3 * t);
    });
    trail.done();
    tail.done();
    dark.done();
    // HIT: the biggest frame: white flash, the star bursts, a shaft of starlight falls onto the card
    void fall(layer, to, 190, 170, 0.7, 1.1);
    healHit(ctx, to, 1.15);
    void flash(layer, to, { ramp: RAYS_RAMP, radius: 190, rays: 12, rayLen: 0.9, core: 0.3, secs: 0.3, intensity: 0.5 }).play();
    ctx.onBeat?.(i);
    await over(layer, 0.4, (t) => {
      placeStar(s, shift(to, 0, 24 + 10 * t), t * 0.3, 1 + 0.55 * ease.out(t), 1 - ramp(t, 0.1, 0.85), 1 - ramp(t, 0, 0.5), 1 - t);
      mark.set(0.8 * (1 - t), 1.3 + 0.3 * t);
    });
    dropStar(s);
    mark.done();
  }
  await wait(layer, 0.12);
};

// ---- E: two ribbons of light, the star in the palm ----

const ribbonPts = (a: Pt, b: Pt, u1: number, side: number, amp: number, n = 26): Pt[] => {
  const d = angleOf(a, b);
  const len = Math.max(60, dist(a, b));
  const nx = -Math.sin(d);
  const ny = Math.cos(d);
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = (i / n) * u1;
    const q = mix(a, b, t);
    const w = Math.sin(t * Math.PI * 2.2 + side * 1.2) * amp * Math.sin(Math.min(1, t) * Math.PI) ** 0.6 * Math.min(1, len / 220);
    return { x: q.x + nx * w * side, y: q.y + ny * w * side };
  });
};

const exchange = async (ctx: VfxCtx): Promise<void> => {
  const layer = ctx.layer;
  const hops = healHops(ctx);
  for (let i = 0; i < hops.length; i++) {
    const { from, to } = hops[i];
    const self = dist(from, to) < 30;
    const a = self ? shift(from, -90, 70) : shift(from, 0, 20);
    const b = shift(to, 0, 10);
    const lead = grey(layer, S("diamond"), 36, STAR_TONE, 1.3);
    const c = canvas(layer);
    const dark = canvas(layer, false);
    const draw = (u: number, alpha: number, cut: number): void => {
      for (const g of [c.g, dark.g]) g.clear();
      for (const side of [-1, 1]) {
        const pts = ribbonPts(a, b, u, side, 34).slice(Math.floor(cut * 26));
        if (pts.length < 2) continue;
        for (const [g, w, color, al] of [[dark.g, 13, PAL.deep, 0.5], [c.g, 9, PAL.main, 0.4], [c.g, 5, PAL.accent, 0.7], [c.g, 2, PAL.core, 0.95]] as const) {
          g.lineWidth = w;
          g.strokeColor = col(color, al * alpha);
          g.moveTo(pts[0].x, pts[0].y);
          pts.slice(1).forEach((p) => g.lineTo(p.x, p.y));
          g.stroke();
        }
      }
    };
    // gather
    void flash(layer, a, { ramp: LIGHT_RAMP, radius: 80, rays: 6, secs: 0.2, intensity: 0.9 }).play();
    await over(layer, 0.14, (t) => {
      draw(0.15 * ease.out(t), 1, 0);
      pose(lead, a, 0.3, 0.5 * ease.out(t), ease.out(t));
    });
    // the ribbons run to the ally (the exchange: light goes over, the heal comes back as the star)
    await over(layer, 0.26, (t) => {
      const u = 0.15 + 0.85 * ease.inOut(t);
      draw(u, 1, 0);
      const pts = ribbonPts(a, b, u, 1, 34);
      const head = pts[pts.length - 1];
      pose(lead, head, angleOf(pts[pts.length - 2], head) - Math.PI / 2, 1, 1);
    });
    drop(lead);
    // HIT: the star opens in the palm of the ally's card
    const s = makeStar(layer, 84);
    healHit(ctx, b, 1);
    ctx.onBeat?.(i);
    await over(layer, 0.5, (t) => {
      draw(1, 1 - ramp(t, 0.1, 0.7), ramp(t, 0.1, 0.8));
      placeStar(s, shift(b, 0, 6 * t), 0, 0.35 + 0.8 * ease.out(Math.min(1, t * 2.2)), 1 - ramp(t, 0.35, 1), 1 - ramp(t, 0, 0.5), 0.7);
    });
    c.done();
    dark.done();
    dropStar(s);
  }
  await wait(layer, 0.1);
};

// ---- R: a great star in the sky, starlight falls on every ally ----

const wish = async (ctx: VfxCtx): Promise<void> => {
  const layer = ctx.layer;
  const rows = ctx.rows.ally;
  const hops = ctx.hops ? ctx.hops.filter((h) => h.kind !== "damage") : rows.map((to) => ({ from: ctx.from, to, kind: "heal" as const }));
  if (!hops.length) return;
  const xs = hops.map((h) => h.to.x);
  const mid: Pt = { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: Math.max(...hops.map((h) => h.to.y)) + 170 };
  const big = makeStar(layer, 150);
  const smalls = hops.map(() => makeStar(layer, 64));
  // gather: the great star ignites in the sky
  const crown = flash(layer, mid, { ramp: RAYS_RAMP, radius: 230, rays: 12, rayLen: 0.9, core: 0.35, secs: 0.6, intensity: 0.7 });
  void crown.play();
  await over(layer, 0.45, (t) => placeStar(big, mid, 0, 0.2 + 0.8 * ease.out(t), ease.out(t), 0.4 * t, 0.5));
  const done = hops.map(async (h, i) => {
    await wait(layer, i * 0.07);
    const above = shift(h.to, 0, 140);
    const link = godRays(layer, mid, above, { ramp: RAYS_RAMP, width: 42, streaks: 0.7, speed: 1.6, intensity: 0.85 });
    await over(layer, 0.18, (t) => {
      link.set(ease.out(t), 0, t * 0.18, 1);
      placeStar(smalls[i], above, 0, 0.3 + 0.7 * ease.out(t), ease.out(t), 0, 0.55);
    });
    // HIT on this ally
    void fall(layer, h.to, 140, 120, 0.6, 0.9);
    healHit(ctx, h.to, 0.9 + 0.3 * (ctx.power - 1));
    ctx.onBeat?.(i);
    await over(layer, 0.5, (t) => {
      link.set(1, ramp(t, 0, 0.8), 0.18 + t, 1 - ramp(t, 0.5, 1));
      placeStar(smalls[i], above, t * 0.3, 1 + 0.1 * t, 1 - ramp(t, 0.2, 1), 1 - ramp(t, 0, 0.5), 0.55);
    });
    link.done();
    dropStar(smalls[i]);
  });
  await Promise.all(done);
  await over(layer, 0.4, (t) => placeStar(big, mid, t * 0.2, 1 + 0.2 * t, 1 - ramp(t, 0, 1), 0.4 * (1 - t), 0.5));
  dropStar(big);
  crown.done();
  await wait(layer, 0.1);
};

const install = (): void => {
  preload([...PIECES, GLOWG]);
  registerSkillVfx(basicKey("seluna"), basic);
  registerSkillVfx(skillKey("seluna", "p"), rise);
  registerSkillVfx(skillKey("seluna", "q"), fallingStar);
  registerSkillVfx(skillKey("seluna", "e"), exchange);
  registerSkillVfx(skillKey("seluna", "r"), wish);
};

defineVariant("seluna-vc", "seluna", "Concept: sao vẽ tay xám pha màu, tia sáng sao rơi xuống thẻ đồng minh (god rays), hồi lớn", install);
