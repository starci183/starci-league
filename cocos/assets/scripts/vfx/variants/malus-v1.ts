// Variant "malus-v1" "Orchard gouache" (owner 2026-12-02, one of three candidates): closest to the approved icons
// (art/style-test/heroes/malus/v8/paint/{p,q,e,r}.png). Painted apples, gnarled bark roots, the woven blossom dome and the young
// apple tree, all as solid gouache pieces, lit by warm amber light. Kit, context and extra keys: malus-common.ts header.
// Icons: basic = the P apple thrown; P = p.png (the apple drops into amber light); Q = q.png (bare bark roots burst and coil);
// E = e.png (the dome of blossoms and leaves closes; petals burst back with amber light); R = r.png (a tree springs from a seed).
// Techniques (owner upgrades 2026-12-02): dissolve (vfx-dissolve) for the eaten apple (P), roots withdrawing (Q), the dome breaks
// (E break) and the bounced CC burns out (R bounce); a UV-scrolling bark-fibre ribbon runs under the board to the Q target; greyscale
// pollen motes coloured by the amber ramp. Full-colour painted objects (apple, pest, roots, dome, tree, petals, leaves) stay as
// painted: their colour is the point of this candidate.
// Timings (speed 1): basic ~1.0, P ~1.1, Q ~1.5 (pest ~1.9), E ~1.6, R ~2.3; onBeat on each landing / close.
import { ease, lob, mix, over, polar, shift, UP, wait } from "../helpers";
import { angleOf, dist } from "../particles";
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import type { Pt, VfxCtx } from "../types";
import {
  pollenQ, pestTornOut, bendPts, harvestBeats, dissolveAway, drop, pollen, RAMP, ribbon, flockTo, footOf, hopsOf, passiveOf, petalBurst, piece, pose, poseBase, poseRoot, preload, ramp, SHARED, SHARED_PIECES,
  span, summonSlotOf, twinkle, wardOf, type Layer,
} from "./malus-common";
import { defineVariant } from "./index";

const V1 = "vfx/malus-v1";
/** Burning edge of the breaking dome: amber-gold. */
const AMBER_EDGE = 0xffc75a;
const S = (n: string): string => `${SHARED}/${n}`;
const OWN = (n: string): string => `${V1}/${n}`;

/** An amber flash: the five-ray blossom of light growing and fading. */
const amberHit = (layer: Layer, at: Pt, w: number, secs = 0.4): Promise<void> => {
  const b = piece(layer, S("burst"), w, true);
  const g = piece(layer, S("glow"), w * 1.3, true);
  return over(layer, secs, (t) => {
    const f = ease.out(t);
    pose(b, at, t * 0.6, 0.5 + 0.6 * f, 1 - t);
    pose(g, at, 0, 0.6 + 0.5 * f, 0.8 * (1 - t));
  }).then(() => drop(b, g));
};

/** Heal light: two leaf-green hazes rising through the card. */
const healRise = (layer: Layer, at: Pt, secs = 0.7): Promise<void> => {
  const a = piece(layer, S("leafglow"), 120, true);
  const b = piece(layer, S("leafglow"), 90, true);
  return over(layer, secs, (t) => {
    const al = Math.min(ramp(t, 0, 0.2), 1 - ramp(t, 0.5, 1));
    pose(a, shift(at, -16, -40 + 90 * t), UP, 1, 0.8 * al, 0.7);
    pose(b, shift(at, 20, -30 + 110 * t), UP, 1, 0.6 * al, 0.6);
  }).then(() => drop(a, b));
};

/** Basic: an apple swells above Malus in amber light, is lobbed at the foe opposite and bursts in amber with leaves. */
const basic = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    const hover = shift(h.from, 30, 80);
    const apple = piece(layer, S("apple"), 40);
    const glow = piece(layer, S("glow"), 110, true);
    const trail = piece(layer, S("trail"), 120, true);
    await over(layer, 0.3, (t) => {
      const f = ease.out(t);
      pose(glow, hover, 0, 0.5 + 0.5 * f, 0.7 * f);
      pose(apple, shift(hover, 0, Math.sin(t * 30) * 1.5 * f), 0, 0.3 + 0.7 * f, f);
    });
    const path = lob(hover, h.to, 70);
    let prev = hover;
    await over(layer, 0.34, (k) => {
      const t = ease.in(k);
      const p = path(t);
      pose(apple, p, -k * 6, 1, 1);
      pose(glow, hover, 0, 1 - k, 0.7 * (1 - k));
      if (dist(prev, p) > 0.5) pose(trail, mix(p, prev, 0.5), angleOf(prev, p), 0.9, 0.85, 0.7);
      prev = mix(prev, p, 0.6);
    });
    drop(glow, trail);
    ctx.onBeat?.(i);
    void amberHit(layer, h.to, 120, 0.4);
    void petalBurst(layer, h.to, 6, 0.8, S("leaf"), [14, 22], 90);
    void twinkle(layer, h.to, 5, 50, 0.5, 12);
    void over(layer, 0.16, (t) => pose(apple, h.to, 0, 1 + 0.4 * t, 1 - t, 1 - 0.4 * t)).then(() => drop(apple));
  }
  await wait(layer, 0.25);
};

/** P Tao Giai (owner beat order, malus-common harvestBeats): the apple on the ally's card is eaten in amber light with petals. */
const harvest = (ctx: VfxCtx): Promise<void> =>
  harvestBeats(ctx, (at) => {
    void amberHit(ctx.layer, at, 100, 0.4);
    void healRise(ctx.layer, ctx.hops?.find((h) => h.kind === "heal")?.to ?? ctx.from, 0.7);
    void petalBurst(ctx.layer, at, 5, 0.7, S("petal"), [12, 18], 60);
  });

/** Q Nho Sau: amber light runs under the board to the foe, bare bark roots burst up round its card; with the Pest mark the
 * roots coil shut (Silence) and the pest is torn out and thrown off. */
const uproot = async (ctx: VfxCtx, pest = pollenQ(ctx)): Promise<void> => {
  const { layer } = ctx;
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    const a = footOf(h.from);
    const b = footOf(h.to);
    const seed = piece(layer, S("glow"), 90, true);
    const run = ribbon(layer, bendPts(a, b, -18), RAMP.bark, 46, "flowfibre");
    await over(layer, 0.28, (t) => pose(seed, a, 0, 0.4 + 0.6 * ease.out(t), 0.8 * t));
    await over(layer, 0.3, (k) => {
      const t = ease.in(k);
      run.set(t, 0, -k * 2, 0.9);
      pose(seed, a, 0, 1 - k * 0.5, 0.8 * (1 - k));
    });
    drop(seed);
    void over(layer, 0.4, (k) => run.set(1, ease.in(k), -0.6 - k * 1.5, 0.9)).then(() => run.done());
    // the burst: three big roots in a fan and two small side roots, growing from the card's foot
    const roots = [
      { p: piece(layer, OWN("rootburst"), 150), a: UP - 0.05, d: 0 },
      { p: piece(layer, OWN("root"), 120), a: UP + 0.55, d: 0.05 },
      { p: piece(layer, OWN("root"), 110), a: UP - 0.6, d: 0.08 },
    ];
    const glow = piece(layer, S("glow"), 120, true);
    let beat = false;
    await over(layer, 0.3, (t) => {
      pose(glow, b, 0, 0.6 + 0.6 * t, 0.85 * (1 - t * 0.5));
      roots.forEach((r, k) => {
        const f = ease.out(ramp(t, r.d, 1));
        poseRoot(r.p, shift(b, (k - 1) * 22, 0), r.a, 0.2 + 0.8 * f, ramp(t, r.d, r.d + 0.2), k === 2 ? -(0.2 + 0.8 * f) : 0.2 + 0.8 * f);
      });
      if (!beat && t > 0.5) {
        beat = true;
        ctx.onBeat?.(i);
        void twinkle(layer, shift(h.to, 0, -20), 6, 60, 0.5, 13);
      }
    });
    drop(glow);
    if (pest) await pestTornOut(layer, h.to);
    // aftermath: roots sink back and burn away along the grain (dissolve)
    roots.forEach((r, k) => {
      void dissolveAway(layer, r.p, 0.6, (t) => {
        const s = 1 - 0.25 * ease.in(t);
        poseRoot(r.p, shift(b, (k - 1) * 22, 0), r.a, s, 1, k === 2 ? -s : s);
      });
    });
  }
  await wait(layer, 0.25);
};

/** E Khien Hoa: petals stream from Malus to the ally and the woven dome of blossoms and leaves closes over its card. */
const ward = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const { at, beat } = wardOf(ctx);
  const base = footOf(at);
  const bloom = piece(layer, S("blossom"), 40);
  await over(layer, 0.25, (t) => pose(bloom, shift(ctx.from, 0, 60), t * 2, 0.3 + 0.7 * ease.out(t), t));
  void over(layer, 0.3, (t) => pose(bloom, shift(ctx.from, 0, 60), 0.5 + t * 2, 1 + t, 1 - t)).then(() => drop(bloom));
  if (dist(ctx.from, at) > 20) await flockTo(layer, shift(ctx.from, 0, 60), shift(at, 0, 10), 12, 0.5, S("petal"), [12, 20], false, 70);
  const dome = piece(layer, OWN("dome"), 196);
  const rim = piece(layer, S("glow"), 160, true);
  await over(layer, 0.35, (t) => {
    const f = ease.out(t);
    poseBase(dome, base, 0.7 + 0.3 * f, 1.7 * f, Math.min(1, t * 3));
    pose(rim, shift(base, 0, 150 * f), 0, 0.6 + 0.4 * f, 0.7 * f);
  });
  ctx.onBeat?.(beat);
  void twinkle(layer, shift(base, 0, 80), 7, 90, 0.7, 13);
  void petalBurst(layer, shift(base, 0, 120), 5, 0.9, S("petal"), [10, 16], 90);
  // the ward holds (thinning so the portrait shows) and drifts away behind the promise
  void over(layer, 1.1, (t) => {
    poseBase(dome, base, 1, 1.7, 1 - 0.45 * ramp(t, 0, 0.3) - 0.55 * ramp(t, 0.6, 1));
    pose(rim, shift(base, 0, 150), 0, 1, 0.7 * (1 - ramp(t, 0, 0.4)));
  }).then(() => drop(dome, rim));
  await wait(layer, 0.3);
};

/** Extra key: the dome breaks; its petals burst back into the attacker with amber light. */
const wardBreak = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const at = ctx.from;
  const foe = ctx.to[0] ?? shift(at, 0, 340);
  const base = footOf(at);
  const dome = piece(layer, OWN("dome"), 196);
  await over(layer, 0.22, (t) => poseBase(dome, base, 1, 1.7, 0.6 + 0.3 * t));
  void amberHit(layer, shift(base, 0, 130), 130, 0.4);
  void dissolveAway(layer, dome, 0.5, (t) => poseBase(dome, base, 1 + 0.08 * t, 1.7 * (1 + 0.08 * t), 0.9), AMBER_EDGE, 0.1, 4);
  void petalBurst(layer, shift(base, 0, 80), 8, 0.7, S("petal"), [12, 20], 100);
  const trail = piece(layer, S("trail"), 150, true);
  const dir = angleOf(at, foe);
  void over(layer, 0.45, (k) => pose(trail, mix(at, foe, ease.inOut(k)), dir, 1, 0.8 * (1 - ramp(k, 0.8, 1)), 0.8)).then(() => drop(trail));
  await flockTo(layer, shift(base, 0, 80), foe, 14, 0.5, S("petal"), [12, 22], false, 80);
  ctx.onBeat?.(0);
  void amberHit(layer, foe, 140, 0.45);
  void petalBurst(layer, foe, 6, 0.7, S("petal"), [10, 16], 70);
  await wait(layer, 0.25);
};

/** R Vuon Thieng: a glowing seed falls into the summon slot, the ground flares amber and the Guardian Tree springs up, sways and
 * blossoms; it holds a moment and fades (the board draws the token). */
const plant = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const site = summonSlotOf(ctx);
  const base = footOf(site);
  const seed = piece(layer, S("seed"), 60, true);
  const glow = piece(layer, S("glow"), 120, true);
  await over(layer, 0.4, (t) => {
    const f = ease.in(t);
    pose(seed, shift(base, 0, 220 - 210 * f), -UP, 0.5 + 0.5 * ease.out(t), Math.min(1, t * 3));
    pose(glow, shift(base, 0, 220 - 210 * f), 0, 0.6, 0.6 * t);
  });
  drop(seed);
  void amberHit(layer, base, 180, 0.5);
  void petalBurst(layer, shift(base, 0, 10), 6, 0.8, S("leaf"), [12, 18], 90);
  const tree = piece(layer, OWN("tree"), 150 * Math.min(1.25, ctx.power));
  await over(layer, 0.75, (t) => {
    const f = ease.out(t);
    const sy = f + 0.08 * Math.sin(t * Math.PI) ** 2;
    poseBase(tree, base, 0.35 + 0.65 * f, sy, Math.min(1, t * 4), Math.sin(t * 7) * 0.08 * (1 - t));
    pose(glow, base, 0, 1 + t, 0.7 * (1 - t));
  });
  drop(glow);
  const hops = ctx.hops ?? [];
  hops.forEach((_, i) => ctx.onBeat?.(i));
  void twinkle(layer, shift(base, 0, 140), 8, 80, 0.8, 14);
  void petalBurst(layer, shift(base, 0, 150), 8, 1.1, S("petal"), [10, 18], 90);
  void over(layer, 1.2, (t) => poseBase(tree, base, 1, 1, 1 - ramp(t, 0.55, 1), Math.sin(t * 5) * 0.03)).then(() => drop(tree));
  await wait(layer, 0.3);
};

/** Extra key: a CC the Apple removed bounces back to its caster: the Guardian Tree lashes, an amber
 * bolt carrying leaves strikes the CC caster. */
const bounce = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const ally = ctx.from;
  const foe = ctx.to[0] ?? shift(ally, 0, 340);
  const base = footOf(summonSlotOf(ctx));
  const tree = piece(layer, OWN("tree"), 120);
  const lash = piece(layer, OWN("lash"), 110);
  await over(layer, 0.3, (t) => {
    poseBase(tree, base, 1, 1, 0.8 * Math.min(1, t * 4), -0.15 * Math.sin(t * Math.PI));
    poseRoot(lash, shift(base, 20, 90), angleOf(shift(base, 20, 90), ally) - 0.6 + 0.6 * ease.out(t), 0.5 + 0.5 * t, t);
  });
  const trail = piece(layer, S("trail"), 150, true);
  const path = lob(ally, foe, 60);
  let prev = ally;
  await over(layer, 0.36, (k) => {
    const p = path(ease.in(k));
    if (dist(prev, p) > 0.5) span(trail, prev, p, 0.8, 0.9);
    prev = mix(prev, p, 0.5);
    poseRoot(lash, shift(base, 20, 90), angleOf(shift(base, 20, 90), ally), 1, 1 - k);
    poseBase(tree, base, 1, 1, 0.8 * (1 - ramp(k, 0.5, 1)));
  });
  drop(trail, lash, tree);
  ctx.onBeat?.(0);
  void amberHit(layer, foe, 140, 0.45);
  void petalBurst(layer, foe, 6, 0.7, S("leaf"), [12, 18], 70);
  await wait(layer, 0.25);
};

defineVariant("malus-v1", "malus", "Orchard gouache: painted apples, bark roots, blossom dome, tree; warm amber light (v4 kit)", () => {
  preload([...SHARED_PIECES, ...["lash", "root", "rootburst", "coil", "dome", "tree"].map(OWN)]);
  registerSkillVfx(basicKey("malus"), basic, "Đánh thường");
  registerSkillVfx(skillKey("malus", "p"), harvest, "Nội tại (Táo Giải)");
  registerSkillVfx(skillKey("malus", "q"), (ctx) => uproot(ctx), "Bùng Phấn (Q)");
  registerSkillVfx(skillKey("malus", "e"), ward, "Khiên Hoa (E)");
  registerSkillVfx(skillKey("malus", "r"), plant, "Vườn Thiêng (R)");
  registerSkillVfx("malus_qpollen", (ctx) => uproot(ctx, true), "Q · địch có Phấn Hoa");
  registerSkillVfx("malus_wardbreak", wardBreak, "Khiên Hoa vỡ (E)");
  registerSkillVfx("malus_bounce", bounce, "Cây dội khống chế (R)");
});
