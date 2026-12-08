// Variant "malus-v3" "Seasons light" (owner 2026-12-02, one of three candidates): spring-blossom petals and golden pollen are the
// particle language; light-driven, almost no solid pieces (only the apple and the Pest mark keep their painted bodies), readable at
// card size because every moment has one bright shape: a sunbeam, a blossom of light, a dome of light, a tree of light.
// Kit, context and extra keys: malus-common.ts header.
// Icons: basic = a ray of spring light (the amber glow of p.png); P = p.png apple dissolving into light; Q = q.png roots, drawn
// in amber light; E = e.png dome as woven petal light; R = r.png tree, a tree of light rising from the seed.
// Techniques (owner upgrades 2026-12-02): gradient-mapped greyscale pieces everywhere (petals by the blossom ramp, pollen motes
// and sparks by the amber ramp, wisps by the leaf ramp); UV-scrolling sap ribbons for every ray and root path (basic, Q, R bounce);
// dissolve for the eaten apple (P), the light roots withdrawing (Q), the dome of light breaking (E break), the bounced CC (R).
// Timings (speed 1): basic ~0.9, P ~1.1, Q ~1.4 (pest ~1.8), E ~1.6, R ~2.3; onBeat on each landing / close.
import { ease, mix, over, polar, shift, UP, wait } from "../helpers";
import { angleOf, dist } from "../particles";
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import type { Pt, VfxCtx } from "../types";
import {
  pollenQ, pestTornOut, bendPts, harvestBeats, dissolveAway, drop, flock, flockTo, footOf, greyPiece, hash, hopsOf, passiveOf, petalBurst, piece, pollen, pose,
  poseBase, poseRoot, preload, RAMP, ramp, ribbon, SHARED, SHARED_PIECES, summonSlotOf, twinkle, wardOf, type Layer,
} from "./malus-common";
import { defineVariant } from "./index";

const V3 = "vfx/malus-v3";
const S = (n: string): string => `${SHARED}/${n}`;
const OWN = (n: string): string => `${V3}/${n}`;

/** A blossom of light opening and fading at `at` (the impact shape of this set: five petals, never a ring). */
const bloomFlash = (layer: Layer, at: Pt, w: number, secs = 0.45): Promise<void> => {
  const b = piece(layer, OWN("blossom"), w, true);
  const g = greyPiece(layer, "glowg", w * 1.2, RAMP.amber);
  return over(layer, secs, (t) => {
    const f = ease.out(t);
    pose(b, at, 0.4 * t, 0.3 + 0.8 * f, 1 - ramp(t, 0.4, 1));
    pose(g, at, 0, 0.5 + 0.6 * f, 0.8 * (1 - t));
  }).then(() => drop(b, g));
};

/** Light petals (greyscale petal, blossom ramp) streaming along a path behind a moving head. */
const petalStream = (layer: Layer, head: () => Pt, n: number, secs: number): Promise<void> =>
  flock(layer, n, secs, {
    path: S("petalg"),
    size: [10, 18],
    additive: true,
    ramp: RAMP.blossom,
    delay: (i) => (i / n) * 0.6,
    at: (i, t, r) => shift(head(), (hash(r, i) - 0.5) * 30 - 40 * t, (hash(i, r) - 0.5) * 30 - 30 * t),
  });

/** Basic: light gathers over Malus, a ray of spring sun flies to the foe along a flowing sap ribbon, a blossom of light opens. */
const basic = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    const a = shift(h.from, 20, 70);
    const dir = angleOf(a, h.to);
    const glow = greyPiece(layer, "glowg", 100, RAMP.amber);
    const beam = piece(layer, OWN("beam"), 130, true);
    const sap = ribbon(layer, [a, h.to], RAMP.amber, 30, "flowsap");
    await over(layer, 0.26, (t) => pose(glow, a, 0, 0.4 + 0.6 * ease.out(t), 0.9 * t));
    let head = a;
    void petalStream(layer, () => head, 5, 0.6);
    await over(layer, 0.3, (k) => {
      const t = ease.in(k);
      head = mix(a, h.to, t);
      pose(beam, polar(head, dir, -beam.w / 2), dir, 1, 1);
      sap.set(t, Math.max(0, t - 0.6), -k * 2, 0.9);
      pose(glow, a, 0, 1 - 0.5 * k, 0.9 * (1 - k));
    });
    drop(glow, beam);
    ctx.onBeat?.(i);
    void bloomFlash(layer, h.to, 90);
    void petalBurst(layer, h.to, 6, 0.8, S("petalg"), [10, 18], 80, 0, true, RAMP.blossom);
    void pollen(layer, h.to, 6, 0.8, 50);
    void over(layer, 0.3, (t) => sap.set(1, 0.4 + 0.6 * t, -0.6 - t, 0.9 * (1 - t))).then(() => sap.done());
  }
  await wait(layer, 0.25);
};

/** P Tao Giai (owner beat order, malus-common harvestBeats): the apple on the ally's card melts into a blossom of light. */
const harvest = (ctx: VfxCtx): Promise<void> =>
  harvestBeats(ctx, (at) => {
    void bloomFlash(ctx.layer, at, 90);
    void petalBurst(ctx.layer, at, 6, 0.7, S("petalg"), [10, 16], 60, 0, true, RAMP.blossom);
  }, 0xffe6a8);

/** Q Nho Sau: a ribbon of amber fibre light runs under the board, roots of light burst up round the foe; with the Pest mark two
 * light roots cross over the card (Silence) and the pest is torn out; the roots burn away (dissolve). */
const uproot = async (ctx: VfxCtx, pest = pollenQ(ctx)): Promise<void> => {
  const { layer } = ctx;
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    const a = footOf(h.from);
    const b = footOf(h.to);
    const fibre = ribbon(layer, bendPts(a, b, -20), RAMP.amber, 44, "flowfibre");
    await over(layer, 0.34, (k) => fibre.set(ease.inOut(k), 0, -k * 2.5, 0.95));
    void over(layer, 0.4, (k) => fibre.set(1, ease.in(k), -0.85 - k * 2, 0.95)).then(() => fibre.done());
    const roots = [-0.4, 0.02, 0.42].map((d, k) => ({ p: piece(layer, OWN("root"), 130 - Math.abs(d) * 40, true), a: UP + d, k }));
    let beat = false;
    await over(layer, 0.3, (t) => {
      roots.forEach((r) => {
        const f = ease.out(ramp(t, r.k * 0.08, 1));
        poseRoot(r.p, shift(b, (r.k - 1) * 22, 0), r.a, 0.2 + 0.8 * f, ramp(t, r.k * 0.08, r.k * 0.08 + 0.2), r.k === 0 ? -(0.2 + 0.8 * f) : 0.2 + 0.8 * f);
      });
      if (!beat && t > 0.5) {
        beat = true;
        ctx.onBeat?.(i);
        void bloomFlash(layer, shift(h.to, 0, -40), 80);
        void pollen(layer, shift(h.to, 0, -20), 6, 0.8, 60);
      }
    });
    if (pest) await pestTornOut(layer, h.to);
    roots.forEach((r) => {
      void dissolveAway(layer, r.p, 0.6, (t) => {
        const s = 1 - 0.2 * t;
        poseRoot(r.p, shift(b, (r.k - 1) * 22, 0), r.a, s, 1, r.k === 0 ? -s : s);
      }, 0xffe6a8, 0.12, 5);
    });
  }
  await wait(layer, 0.25);
};

/** E Khien Hoa: light petals spiral from Malus to the ally and the dome of woven petal light rises over its card; small blossoms
 * of light flare along its rim one after another. */
const ward = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const { at, beat } = wardOf(ctx);
  const base = footOf(at);
  if (dist(ctx.from, at) > 20) await flockTo(layer, shift(ctx.from, 0, 60), shift(at, 0, 20), 14, 0.5, S("petalg"), [12, 20], true, 80, RAMP.blossom);
  const dome = piece(layer, OWN("dome"), 200, true);
  await over(layer, 0.35, (t) => {
    const f = ease.out(t);
    poseBase(dome, base, 0.7 + 0.3 * f, 1.6 * f, Math.min(1, t * 3));
  });
  ctx.onBeat?.(beat);
  const rim = [0.15, 0.5, 0.85].map((u) => ({ x: base.x - Math.cos(u * Math.PI) * 92, y: base.y + Math.sin(u * Math.PI) * 150 }));
  rim.forEach((p, k) => void wait(layer, k * 0.1).then(() => bloomFlash(layer, p, 46, 0.5)));
  void flock(layer, 8, 1.0, {
    path: S("spark"), size: [14, 24], additive: true, ramp: RAMP.amber,
    delay: (i) => (i / 8) * 0.5,
    at: (i, t, r) => ({ x: base.x - Math.cos(r * Math.PI) * 94, y: base.y + Math.sin(r * Math.PI) * 152 }),
    alpha: (i, t) => Math.sin(t * Math.PI),
    rot: () => 0,
  });
  void over(layer, 1.1, (t) => poseBase(dome, base, 1, 1.6, 1 - 0.35 * ramp(t, 0, 0.3) - 0.65 * ramp(t, 0.6, 1))).then(() => drop(dome));
  await wait(layer, 0.3);
};

/** Extra key: the dome of light breaks: it burns open from the hit (dissolve) and its petals fly back into the attacker. */
const wardBreak = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const at = ctx.from;
  const foe = ctx.to[0] ?? shift(at, 0, 340);
  const base = footOf(at);
  const dome = piece(layer, OWN("dome"), 200, true);
  await over(layer, 0.18, (t) => poseBase(dome, base, 1, 1.6, 0.6 + 0.4 * t));
  void bloomFlash(layer, shift(base, 0, 140), 100);
  void dissolveAway(layer, dome, 0.5, (t) => poseBase(dome, base, 1 + 0.06 * t, 1.6 * (1 + 0.06 * t), 1), 0xffd27a, 0.12, 4);
  await flockTo(layer, shift(base, 0, 90), foe, 16, 0.5, S("petalg"), [12, 22], true, 90, RAMP.blossom);
  ctx.onBeat?.(0);
  void bloomFlash(layer, foe, 110);
  void pollen(layer, foe, 6, 0.7, 50);
  await wait(layer, 0.25);
};

/** R Vuon Thieng: a seed of light falls into the summon slot, a column of spring light rises from it and the tree of light grows
 * inside it; blossoms of light flare on the crown and pollen drifts up. */
const plant = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const site = summonSlotOf(ctx);
  const base = footOf(site);
  const seed = piece(layer, S("seed"), 56, true);
  await over(layer, 0.38, (t) => pose(seed, shift(base, 0, 220 - 214 * ease.in(t)), -UP, 0.6 + 0.4 * t, Math.min(1, t * 3)));
  drop(seed);
  void bloomFlash(layer, base, 140, 0.5);
  const column = piece(layer, OWN("beam"), 240 * Math.min(1.2, ctx.power), true);
  const tree = piece(layer, OWN("tree"), 160 * Math.min(1.25, ctx.power), true);
  await over(layer, 0.75, (t) => {
    const f = ease.out(t);
    poseRoot(column, base, UP, 0.3 + 0.7 * f, 0.9 * Math.min(ramp(t, 0, 0.2), 1 - ramp(t, 0.6, 1)), 1.5);
    poseBase(tree, base, 0.4 + 0.6 * f, f + 0.06 * Math.sin(t * Math.PI) ** 2, Math.min(1, t * 3), Math.sin(t * 7) * 0.06 * (1 - t));
  });
  drop(column);
  (ctx.hops ?? []).forEach((_, i) => ctx.onBeat?.(i));
  const crown = [shift(base, -42, tree.h * 0.7), shift(base, 36, tree.h * 0.78), shift(base, -2, tree.h * 0.92)];
  crown.forEach((p, k) => void wait(layer, k * 0.12).then(() => bloomFlash(layer, p, 50, 0.5)));
  void pollen(layer, shift(base, 0, tree.h * 0.7), 12, 1.2, 80);
  void over(layer, 1.2, (t) => poseBase(tree, base, 1, 1, 1 - ramp(t, 0.55, 1), Math.sin(t * 5) * 0.03)).then(() => drop(tree));
  await wait(layer, 0.3);
};

/** Extra key: a CC the Apple removed bounces back: a ray of light (sap ribbon) carries it to its
 * caster where it burns out and a blossom of light opens. */
const bounce = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const ally = ctx.from;
  const foe = ctx.to[0] ?? shift(ally, 0, 340);
  const site = footOf(summonSlotOf(ctx));
  const tree = piece(layer, OWN("tree"), 110, true);
  void over(layer, 0.6, (t) => poseBase(tree, site, 1, 1, 0.7 * Math.sin(t * Math.PI))).then(() => drop(tree));
  const sap = ribbon(layer, bendPts(shift(ally, 0, 30), foe, 50), RAMP.amber, 34, "flowsap");
  void over(layer, 0.8, (k) => sap.set(ramp(k, 0, 0.45), ramp(k, 0.5, 1), -k * 3, 0.9)).then(() => sap.done());
  await wait(layer, 0.38);
  ctx.onBeat?.(0);
  void bloomFlash(layer, foe, 110);
  void petalBurst(layer, foe, 6, 0.7, S("petalg"), [10, 16], 70, 0, true, RAMP.blossom);
  await wait(layer, 0.25);
};

defineVariant("malus-v3", "malus", "Seasons light: blossom petals and golden pollen, light-driven, minimal solid pieces (v4 kit)", () => {
  preload([...SHARED_PIECES, ...["petal", "blossom", "beam", "root", "dome", "tree"].map(OWN)]);
  registerSkillVfx(basicKey("malus"), basic, "Đánh thường");
  registerSkillVfx(skillKey("malus", "p"), harvest, "Nội tại (Táo Giải)");
  registerSkillVfx(skillKey("malus", "q"), (ctx) => uproot(ctx), "Bùng Phấn (Q)");
  registerSkillVfx(skillKey("malus", "e"), ward, "Khiên Hoa (E)");
  registerSkillVfx(skillKey("malus", "r"), plant, "Vườn Thiêng (R)");
  registerSkillVfx("malus_qpollen", (ctx) => uproot(ctx, true), "Q · địch có Phấn Hoa");
  registerSkillVfx("malus_wardbreak", wardBreak, "Khiên Hoa vỡ (E)");
  registerSkillVfx("malus_bounce", bounce, "Cây dội khống chế (R)");
});
