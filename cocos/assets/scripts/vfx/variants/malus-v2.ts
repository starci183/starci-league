// Variant "malus-v2" "Living growth" (owner 2026-12-02, one of three candidates): everything grows on screen. Long painted vine
// and root strips draw themselves along their paths (fill-reveal from the root end), leaves unfurl, buds open into blossoms in
// sequence, the tree rises from the ground up. Fewer but bigger painted pieces, more code animation. Kit, context and extra
// keys: malus-common.ts header.
// Icons: basic = a vine lashes out to the foe (the r.png branch); P = p.png apple grown on a vine; Q = q.png bark roots;
// E = e.png dome, grown as an arch of vine that blossoms; R = r.png tree rising.
// Techniques (owner upgrades 2026-12-02): every growing path carries a UV-scrolling ribbon (fx/flow.ts) of greyscale sap or
// fibre light coloured by Malus's leaf / amber ramps, flowing from root to tip as the painted vine or root reveals; dissolve for
// the eaten apple (P), the roots withdrawing (Q), the living dome breaking (E break) and the bounced CC (R bounce); greyscale
// pollen motes by the amber ramp. Painted in full colour: vine, root, bud, bloom, leaf, apple, pest, tree.
// Timings (speed 1): basic ~1.0, P ~1.3, Q ~1.4 (pest ~1.9), E ~1.8, R ~2.4; onBeat on each landing / close.
import { ease, mix, over, polar, shift, UP, wait } from "../helpers";
import { angleOf, dist } from "../particles";
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import type { Pt, VfxCtx } from "../types";
import {
  pollenQ, pestTornOut, harvestBeats, dissolveAway, drop, pollen, RAMP, ribbon, filled, flockTo, footOf, hopsOf, passiveOf, petalBurst, piece, pose, poseBase, poseRoot, preload, ramp, reveal, SHARED,
  SHARED_PIECES, summonSlotOf, twinkle, wardOf, type Layer, type Piece,
} from "./malus-common";
import { defineVariant } from "./index";

const V2 = "vfx/malus-v2";
const S = (n: string): string => `${SHARED}/${n}`;
const OWN = (n: string): string => `${V2}/${n}`;

/** A strip (vine or root) laid from `a` toward `b`, `thick` px high, revealed from `a` by `grow`. */
const strip = (layer: Layer, name: "vine" | "rootstrip", a: Pt, b: Pt, thick: number): { p: Piece; set: (from: number, to: number, alpha?: number) => void } => {
  const p = filled(piece(layer, OWN(name), Math.max(20, dist(a, b)), false, thick), "h");
  const dir = angleOf(a, b);
  return {
    p,
    set: (from, to, alpha = 1) => {
      poseRoot(p, a, dir, 1, alpha);
      reveal(p, from, to);
    },
  };
};

/** A bud that opens into a blossom at `at` (k 0..1: bud grows, swaps to the opening blossom). */
const opening = (layer: Layer, size: number): { set: (at: Pt, k: number, rot: number, alpha?: number) => void; drop: () => void; pieces: Piece[] } => {
  const bud = piece(layer, OWN("bud"), size * 0.9);
  const bloom = piece(layer, OWN("bloom"), size);
  return {
    set: (at, k, rot, alpha = 1) => {
      pose(bud, at, rot + UP, 0.3 + 0.7 * ramp(k, 0, 0.45), alpha * Math.min(ramp(k, 0, 0.15), 1 - ramp(k, 0.45, 0.65)));
      pose(bloom, at, rot, 0.3 + 0.7 * ease.out(ramp(k, 0.45, 1)), alpha * ramp(k, 0.45, 0.6));
    },
    drop: () => drop(bud, bloom),
    pieces: [bud, bloom],
  };
};

/** Small warm light at a growing tip. */
const tipLight = (layer: Layer, w = 70): Piece => piece(layer, S("glow"), w, true);

const flare = (layer: Layer, at: Pt, w: number, secs = 0.4): Promise<void> => {
  const g = piece(layer, S("burst"), w, true);
  return over(layer, secs, (t) => pose(g, at, t, 0.5 + 0.6 * ease.out(t), 1 - t)).then(() => drop(g));
};

/** Basic: a bud swells on Malus, a vine draws itself straight to the foe; leaves unfurl at the hit; the vine withers back. */
const basic = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    const a = shift(h.from, 20, 70);
    const v = strip(layer, "vine", a, h.to, 34);
    const sap = ribbon(layer, [a, h.to], RAMP.leaf, 40, "flowsap");
    const tip = tipLight(layer);
    const bud = piece(layer, OWN("bud"), 34);
    const dir = angleOf(a, h.to);
    await over(layer, 0.28, (t) => pose(bud, a, dir, 0.3 + 0.7 * ease.out(t), t));
    drop(bud);
    await over(layer, 0.32, (k) => {
      const t = ease.in(k);
      v.set(0, t);
      sap.set(t, 0, -k * 1.5, 0.9);
      pose(tip, mix(a, h.to, t), 0, 0.8, 0.9);
    });
    ctx.onBeat?.(i);
    void flare(layer, h.to, 110);
    void petalBurst(layer, h.to, 6, 0.8, OWN("unfurl"), [16, 24], 80);
    void twinkle(layer, h.to, 4, 50, 0.5, 12);
    void over(layer, 0.45, (t) => {
      v.set(ease.in(t), 1, 1 - ramp(t, 0.5, 1));
      sap.set(1, ease.in(t), -1.5 - t * 2, 0.9 * (1 - t));
      pose(tip, h.to, 0, 0.8 + t, 0.9 * (1 - t));
    }).then(() => (drop(v.p, tip), sap.done()));
  }
  await wait(layer, 0.25);
};

/** P Tao Giai (owner beat order, malus-common harvestBeats): the apple on the ally's card is eaten; leaves unfurl round the bite. */
const harvest = (ctx: VfxCtx): Promise<void> =>
  harvestBeats(ctx, (at) => {
    void flare(ctx.layer, at, 100);
    void petalBurst(ctx.layer, at, 6, 0.7, OWN("unfurl"), [14, 20], 60);
    void pollen(ctx.layer, at, 6, 0.8, 50);
  });

/** Q Nho Sau: a root draws itself under the board to the foe, three roots shoot up its card; with the Pest mark two roots wrap
 * across the card (Silence) and the pest is dragged down and out. */
const uproot = async (ctx: VfxCtx, pest = pollenQ(ctx)): Promise<void> => {
  const { layer } = ctx;
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    const a = footOf(h.from);
    const b = footOf(h.to);
    const under = strip(layer, "rootstrip", a, b, 30);
    const fibre = ribbon(layer, [a, b], RAMP.amber, 40, "flowfibre");
    void over(layer, 0.75, (k) => fibre.set(ramp(k, 0, 0.47), ramp(k, 0.47, 0.9), -k * 3, 0.85)).then(() => fibre.done());
    const tip = tipLight(layer, 80);
    await over(layer, 0.35, (k) => {
      const t = ease.inOut(k);
      under.set(0, t, 0.6);
      pose(tip, mix(a, b, t), 0, 0.8, 0.8);
    });
    const ups = [-0.32, 0, 0.36].map((d, k) => ({ s: strip(layer, "rootstrip", shift(b, (k - 1) * 30, 0), polar(shift(b, (k - 1) * 30, 0), UP + d, 170 - Math.abs(d) * 90), 30), d }));
    let beat = false;
    await over(layer, 0.28, (k) => {
      const t = ease.out(k);
      ups.forEach((u, j) => u.s.set(0, ramp(t, j * 0.08, 1)));
      under.set(0, 1, 0.6 * (1 - k));
      pose(tip, b, 0, 0.8 + k, 0.8 * (1 - k));
      if (!beat && k > 0.55) {
        beat = true;
        ctx.onBeat?.(i);
        void flare(layer, shift(h.to, 0, -40), 110);
        void twinkle(layer, shift(h.to, 0, -10), 6, 60, 0.5, 13);
      }
    });
    drop(under.p, tip);
    if (pest) await pestTornOut(layer, h.to);
    // the roots withdraw: they burn away along the grain (dissolve) while sinking a little
    ups.forEach((u) => {
      void dissolveAway(layer, u.s.p, 0.6, (t) => u.s.set(0, 1 - 0.3 * ease.in(t)));
    });
  }
  await wait(layer, 0.25);
};

/** The living dome over a card's foot: two vines arching up from both feet (half an ellipse), blossoms and leaves along it. */
const ARCH = 7;
const archOf = (layer: Layer, base: Pt) => {
  const R = { x: 96, y: 165 };
  const arc = (u: number): Pt => ({ x: base.x - Math.cos(u * Math.PI) * R.x, y: base.y + Math.sin(u * Math.PI) * R.y });
  const segs = Array.from({ length: ARCH }, (_, k) => {
    const u0 = k / ARCH;
    const u1 = (k + 1) / ARCH;
    const left = u0 < 0.5;
    const a = left ? arc(u0) : arc(u1);
    const b = left ? arc(u1) : arc(u0);
    return { s: strip(layer, "vine", a, b, 22), order: left ? k : ARCH - 1 - k };
  });
  const blooms = Array.from({ length: 9 }, (_, k) => ({ o: opening(layer, 30 + (k % 3) * 6), u: 0.08 + (0.84 * k) / 8, r: 0.55 + 0.25 * ((k * 37) % 5) / 5 }));
  const leaves = Array.from({ length: 8 }, (_, k) => ({ p: piece(layer, OWN("unfurl"), 26), u: 0.05 + (0.9 * (k + 0.5)) / 8 }));
  const half = Math.ceil(ARCH / 2);
  const bloomAt = (b: { u: number }, k: number): Pt => mix(arc(b.u), shift(base, 0, 60), 0.15 + 0.3 * (k % 2));
  return {
    /** The vines grow from both feet to the top (t 0..1). */
    grow: (t: number, alpha = 1): void => segs.forEach((g) => g.s.set(0, ramp(t, g.order / half, (g.order + 1) / half), alpha)),
    /** Buds open into blossoms and leaves unfurl, one after another (t 0..1). */
    open: (t: number, alpha = 1): void => {
      blooms.forEach((b, k) => b.o.set(bloomAt(b, k), ramp(t, (Math.abs(b.u - 0.5) < 0.2 ? 0.3 : 0) + (k % 4) * 0.12, 1), b.r, alpha));
      leaves.forEach((l, k) => {
        const p = arc(l.u);
        pose(l.p, mix(p, shift(base, 0, 60), 0.1), Math.atan2(p.y - base.y, p.x - base.x), 0.3 + 0.7 * ramp(t, k * 0.07, 0.6 + k * 0.05), alpha * ramp(t, k * 0.07, 0.3 + k * 0.07));
      });
    },
    pieces: (): Piece[] => [...segs.map((g) => g.s.p), ...blooms.flatMap((b) => b.o.pieces), ...leaves.map((l) => l.p)],
  };
};

/** E Khien Hoa: a vine runs from Malus to the ally, then two vines arch up over its card and meet; buds open into blossoms along
 * the arch one after another and leaves unfurl between them: the ward is a living dome. */
const ward = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const { at, beat } = wardOf(ctx);
  const base = footOf(at);
  if (dist(ctx.from, at) > 20) {
    const a = shift(ctx.from, 0, 40);
    const b = shift(at, 0, -40);
    const run = strip(layer, "vine", a, b, 24);
    const sap = ribbon(layer, [a, b], RAMP.leaf, 30, "flowsap");
    await over(layer, 0.32, (k) => (run.set(0, ease.inOut(k)), sap.set(ease.inOut(k), 0, -k * 2, 0.8)));
    void over(layer, 0.4, (t) => (run.set(ease.in(t), 1, 1 - t), sap.set(1, ease.in(t), -0.7 - t * 2, 0.8 * (1 - t)))).then(() => (drop(run.p), sap.done()));
  }
  const arch = archOf(layer, base);
  await over(layer, 0.4, (t) => arch.grow(t));
  await over(layer, 0.45, (t) => arch.open(t));
  ctx.onBeat?.(beat);
  void twinkle(layer, shift(base, 0, 90), 7, 90, 0.7, 13);
  void pollen(layer, shift(base, 0, 90), 8, 1.0, 80);
  void over(layer, 1.0, (t) => {
    const a = 1 - 0.4 * ramp(t, 0, 0.3) - 0.6 * ramp(t, 0.6, 1);
    arch.grow(1, a);
    arch.open(1, a);
  }).then(() => drop(...arch.pieces()));
  await wait(layer, 0.3);
};

/** Extra key: the living dome breaks; its blossoms tear off and fly back into the attacker with amber light. */
const wardBreak = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const at = ctx.from;
  const foe = ctx.to[0] ?? shift(at, 0, 340);
  const base = footOf(at);
  const arch = archOf(layer, base);
  arch.grow(1, 0.95);
  arch.open(1, 0.95);
  void flare(layer, shift(base, 0, 150), 130);
  arch.pieces().forEach((pc) => {
    if (pc.op.opacity > 0) void dissolveAway(layer, pc, 0.5, () => undefined, 0xffc75a, 0.1, 4);
    else drop(pc);
  });
  void petalBurst(layer, shift(base, 0, 90), 8, 0.7, OWN("unfurl"), [14, 22], 110);
  await flockTo(layer, shift(base, 0, 90), foe, 9, 0.5, OWN("bloom"), [20, 30], false, 90);
  ctx.onBeat?.(0);
  void flare(layer, foe, 140, 0.45);
  void petalBurst(layer, foe, 6, 0.7, S("petal"), [10, 16], 70);
  await wait(layer, 0.25);
};

/** R Vuon Thieng: a seed of light drops into the summon slot, roots spread on the ground, the tree draws itself from the ground
 * up and its crown fills; blossoms open on the crown in sequence. */
const plant = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const site = summonSlotOf(ctx);
  const base = footOf(site);
  const seed = piece(layer, S("seed"), 56, true);
  await over(layer, 0.35, (t) => pose(seed, shift(base, 0, 200 - 194 * ease.in(t)), -UP, 0.6 + 0.4 * t, Math.min(1, t * 3)));
  drop(seed);
  void flare(layer, base, 170, 0.5);
  const rl = strip(layer, "rootstrip", base, shift(base, -110, -8), 22);
  const rr = strip(layer, "rootstrip", base, shift(base, 110, -6), 22);
  const tree = filled(piece(layer, OWN("tree"), 160 * Math.min(1.25, ctx.power)), "v");
  const glow = piece(layer, S("glow"), 160, true);
  await over(layer, 0.8, (t) => {
    const f = ease.out(t);
    rl.set(0, ramp(t, 0, 0.4));
    rr.set(0, ramp(t, 0.05, 0.45));
    poseBase(tree, base, 0.55 + 0.45 * f, 1, 1, Math.sin(t * 6) * 0.05 * (1 - t));
    reveal(tree, 0, ease.inOut(t));
    pose(glow, shift(base, 0, tree.h * ease.inOut(t)), 0, 0.6, 0.7 * (1 - ramp(t, 0.8, 1)));
  });
  drop(glow);
  const crown = [shift(base, -40, tree.h * 0.72), shift(base, 34, tree.h * 0.8), shift(base, -4, tree.h * 0.95)];
  const opens = crown.map(() => opening(layer, 30));
  await over(layer, 0.35, (t) => opens.forEach((o, k) => o.set(crown[k], ramp(t, k * 0.2, 0.6 + k * 0.2), k * 0.7)));
  (ctx.hops ?? []).forEach((_, i) => ctx.onBeat?.(i));
  void twinkle(layer, shift(base, 0, tree.h * 0.8), 8, 70, 0.8, 14);
  void over(layer, 1.0, (t) => {
    const a = 1 - ramp(t, 0.5, 1);
    poseBase(tree, base, 1, 1, a, Math.sin(t * 5) * 0.03);
    opens.forEach((o, k) => o.set(crown[k], 1, k * 0.7, a));
    rl.set(0, 1, a);
    rr.set(0, 1, a);
  }).then(() => (drop(tree, rl.p, rr.p), opens.forEach((o) => o.drop())));
  await wait(layer, 0.3);
};

/** Extra key: a CC the Apple removed bounces back: a root runs from the Guardian Tree to the freed ally and
 * the root shoots on into the CC caster. */
const bounce = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const ally = ctx.from;
  const foe = ctx.to[0] ?? shift(ally, 0, 340);
  const base = footOf(summonSlotOf(ctx));
  const r1 = strip(layer, "rootstrip", base, footOf(ally), 26);
  await over(layer, 0.28, (k) => r1.set(0, ease.inOut(k), 0.8));
  const r2 = strip(layer, "vine", shift(ally, 0, 40), foe, 30);
  const sap = ribbon(layer, [shift(ally, 0, 40), foe], RAMP.amber, 36, "flowsap");
  void over(layer, 0.8, (k) => sap.set(ramp(k, 0, 0.42), ramp(k, 0.45, 1), -k * 3, 0.9)).then(() => sap.done());
  const tip = tipLight(layer);
  await over(layer, 0.34, (k) => {
    const t = ease.in(k);
    r2.set(0, t);
    r1.set(t, 1, 0.8 * (1 - k));
    pose(tip, mix(shift(ally, 0, 40), foe, t), 0, 0.8, 0.9);
  });
  ctx.onBeat?.(0);
  void flare(layer, foe, 140, 0.45);
  void petalBurst(layer, foe, 5, 0.7, OWN("unfurl"), [14, 20], 70);
  void over(layer, 0.4, (t) => {
    r2.set(ease.in(t), 1, 1 - t);
    pose(tip, foe, 0, 1, 0.9 * (1 - t));
  }).then(() => drop(r1.p, r2.p, tip));
  await wait(layer, 0.25);
};

defineVariant("malus-v2", "malus", "Living growth: vines and roots draw themselves, buds open in sequence, the tree rises (v4 kit)", () => {
  preload([...SHARED_PIECES, ...["vine", "rootstrip", "unfurl", "bud", "bloom", "tree"].map(OWN)]);
  registerSkillVfx(basicKey("malus"), basic, "Đánh thường");
  registerSkillVfx(skillKey("malus", "p"), harvest, "Nội tại (Táo Giải)");
  registerSkillVfx(skillKey("malus", "q"), (ctx) => uproot(ctx), "Bùng Phấn (Q)");
  registerSkillVfx(skillKey("malus", "e"), ward, "Khiên Hoa (E)");
  registerSkillVfx(skillKey("malus", "r"), plant, "Vườn Thiêng (R)");
  registerSkillVfx("malus_qpollen", (ctx) => uproot(ctx, true), "Q · địch có Phấn Hoa");
  registerSkillVfx("malus_wardbreak", wardBreak, "Khiên Hoa vỡ (E)");
  registerSkillVfx("malus_bounce", bounce, "Cây dội khống chế (R)");
});
