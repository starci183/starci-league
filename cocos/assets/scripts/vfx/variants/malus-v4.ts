// Variant "malus-v4" "Orchard light" (owner 2026-12-02, after "vfx hơi xấu"): docs/VFX.md section 13, the Riot way. Every main
// shape is LIGHT of Malus's material (painted on black by Codex, cut to additive sprites in resources/vfx/malus-v4/ by
// art/style-test/heroes/malus/vfx/v4/cut.py), drawn in three layers: a dark forest rim (normal blend, the sprite tinted dark and a
// little larger) under the body (additive) and a hot copy (additive) that flares at the impact. Concepts:
// art/style-test/heroes/malus/vfx/concept/{p,q,e,r}.png. One main shape per skill:
// basic = seed of light; P = whole golden apple of light, eaten, and a golden pollen puff (Phấn Hoa) on the CC caster; Q = two
// root-lashes of green light snapping shut (on a pollen carrier: a big pollen burst and a sneeze); E = petal dome of light; R = tree of light rising. Every hit: charge on Malus -> impact (white card flash, card shake, leaf-ray burst, a wave of
// light leaves, big sparks thrown back toward the caster) -> fast fade. Nothing stays on the board; CC looks and status icons
// are the board's. Kit, context and extra keys: malus-common.ts header.
import { Color, Node, UITransform } from "cc";
import { ease, lerp, lob, mix, over, polar, shift, TAU, UP, wait } from "../helpers";
import { angleOf, dist } from "../particles";
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import { canvas, col } from "../kit";
import { dissolver } from "../fx/dissolve";
import type { Pt, VfxCtx } from "../types";
import {
  ccShatter, drop, filled, flockTo, footOf, hash, hopsOf, passiveOf, pollen as pollenMotes, pollenQ, piece, pose, preload, ramp, reveal,
  SHARED_PIECES, summonSlotOf, twinkle, wardOf, type Layer, type Piece,
} from "./malus-common";
import { defineVariant } from "./index";
import { drawToken, TOKEN_SLOT, tokenArt, tokenSlotOf } from "../../ui/token-slot";
import { C } from "../../ui/kit";
import { BALANCE } from "../../shared/content/balance";

/** The engine's token kind of the Guardian Tree (content/heroes/malus.ts TREE). */
const TREE_TOKEN = "malus.tree";

const V4 = "vfx/malus-v4";
const P = (n: string): string => `${V4}/${n}`;
/** Dark forest rim under every light shape: darker than the teal board, so the light pops. */
const RIM = new Color(8, 30, 14, 255);
const GOLD = 0xffc75a;
const PINK_EDGE = 0xffd0e0;
/** The dome (cut from the icon-E sheet, 256x159) keeps its painted proportions. */
const DOME_SY = 1;

// ---- a light shape in three layers ----

interface Lit {
  rim: Piece;
  body: Piece;
  hot: Piece;
}

/** Painted OBJECTS that must match the skill icons (docs/VFX.md section 15): drawn with normal blend in their own colours; the
 * code glow (dark outline under, a soft additive copy at impact) never recolours their body. */
const SOLID = new Set(["apple", "lash", "dome", "tree"]);

const lit = (layer: Layer, name: string, w: number): Lit => {
  const rim = piece(layer, P(name), w, false);
  rim.sprite.color = RIM;
  return { rim, body: piece(layer, P(name), w, !SOLID.has(name)), hot: piece(layer, P(name), w, true) };
};

/** Places a lit shape by its centre; `heat` 0..1 adds the hot copy (the impact flare; on a solid object a soft glow only). */
const place = (l: Lit, at: Pt, rad: number, s: number, a: number, heat = 0, sy = s): void => {
  const solid = !l.body.additive;
  pose(l.rim, at, rad, s * (solid ? 1.04 : 1.1), a * (solid ? 0.6 : 0.75), sy * (solid ? 1.04 : 1.1));
  pose(l.body, at, rad, s, a, sy);
  pose(l.hot, at, rad, s * (solid ? 1.06 : 1), a * heat * (solid ? 0.35 : 1), sy * (solid ? 1.06 : 1));
};

/** A directional lit shape by its root (left edge centre). */
const placeRoot = (l: Lit, base: Pt, rad: number, s: number, a: number, heat = 0, sy = s): void =>
  place(l, polar(base, rad, (l.body.w * s) / 2), rad, s, a, heat, sy);

/** An upright lit shape by its bottom centre. */
const placeBase = (l: Lit, base: Pt, s: number, a: number, heat = 0, sy = s): void => place(l, shift(base, 0, (l.body.h * sy) / 2), 0, s, a, heat, sy);

const dropLit = (...ls: Lit[]): void => ls.forEach((l) => drop(l.rim, l.body, l.hot));

/** Dissolves a lit shape away (burning edge), placing it with `posing(t)` meanwhile. */
const burnOut = (layer: Layer, l: Lit, secs: number, posing: (t: number) => void, edge = GOLD): Promise<void> => {
  const ds = [l.rim, l.body, l.hot].map((p) => dissolver(p.sprite, p.op, { edge, width: 0.1, scale: 5, additive: p.additive }));
  return over(layer, secs, (t) => {
    posing(t);
    ds.forEach((d) => d.set(ease.inOut(t)));
  }).then(() => dropLit(l));
};

// ---- impact: card shake, white card flash, leaf-ray burst, a wave of light leaves, sparks thrown back ----

/** Shakes the board's card at `at` (the slot holder under the board node) for `secs`; nothing when no card is there. */
const jolt = (layer: Layer, at: Pt, amp: number, secs = 0.22): void => {
  const board = layer.parent?.getChildByName("board");
  if (!board) return;
  const cards = board.children.filter((n: Node) => {
    const t = n.getComponent(UITransform);
    return !!t && t.width > 60 && t.width < 200 && Math.abs(n.position.x - at.x) < 6 && Math.abs(n.position.y - at.y) < 6;
  });
  const base = cards.map((n) => ({ n, x: n.position.x, y: n.position.y }));
  void over(layer, secs, (t) => {
    const k = amp * (1 - t) * (1 - t);
    base.forEach((b) => b.n.isValid && b.n.setPosition(b.x + Math.sin(t * 70) * k, b.y + Math.cos(t * 53) * k * 0.6));
  }).then(() => base.forEach((b) => b.n.isValid && b.n.setPosition(b.x, b.y)));
};

/** A white flash in the card's own shape (no circle), gone in 0.2 s. */
const cardFlash = (layer: Layer, at: Pt, alpha = 0.9, secs = 0.2): void => {
  const c = canvas(layer);
  void over(layer, secs, (t) => {
    c.g.clear();
    const a = alpha * (1 - t) * (1 - t);
    for (const [grow, al] of [[14, 0.25], [6, 0.5], [0, 1]] as const) {
      c.g.fillColor = col(0xfffbe8, a * al);
      c.g.roundRect(at.x - 65 - grow, at.y - 65 - grow, 130 + grow * 2, 130 + grow * 2, 10 + grow);
      c.g.fill();
    }
  }).then(() => c.done());
};

/** The leaf-ray burst: big, hot, then gone (0.35 s). */
const flare = (layer: Layer, at: Pt, w: number, secs = 0.35): Promise<void> => {
  const b = lit(layer, "burst", w);
  const rot = hash(at.x, at.y, Math.random()) * TAU;
  return over(layer, secs, (t) => {
    const f = ease.out(Math.min(1, t * 2.5));
    place(b, at, rot + t * 0.4, 0.55 + 0.6 * f, 1 - ramp(t, 0.4, 1), 1 - ramp(t, 0, 0.5));
  }).then(() => dropLit(b));
};

/** A wave of light leaves spreading out from the card's centre. */
const leafWave = (layer: Layer, at: Pt, w: number, secs = 0.4): Promise<void> => {
  const wv = lit(layer, "wave", w);
  return over(layer, secs, (t) => {
    const f = ease.out(t);
    place(wv, at, 0, 0.45 + 0.75 * f, 1 - ramp(t, 0.35, 1), 0.8 * (1 - t), 0.35 + 0.45 * f);
  }).then(() => dropLit(wv));
};

/** Big sparks thrown back toward `back` (the caster's side), few and clear. */
const sparksBack = (layer: Layer, at: Pt, back: Pt | null, n = 3, reach = 130): Promise<void> => {
  const dir = back ? angleOf(at, back) : UP;
  const ss = Array.from({ length: n }, (_, i) => ({ s: lit(layer, "spark", 70 + 20 * hash(i, at.x)), a: dir + (i - (n - 1) / 2) * 0.45 + (hash(i, at.y) - 0.5) * 0.2 }));
  return over(layer, 0.32, (t) => {
    const f = ease.out(t);
    ss.forEach(({ s, a }) => place(s, polar(at, a, 20 + reach * f), a, 1 - 0.4 * t, 1 - ramp(t, 0.5, 1), 0.6 * (1 - t), 0.8));
  }).then(() => ss.forEach(({ s }) => dropLit(s)));
};

/** Light leaves (or petals) thrown out of `at`, turning, falling a little. */
const scatter = (layer: Layer, at: Pt, n: number, name = "leaf", size = 44, spread = 110, secs = 0.5): Promise<void> => {
  const seed = Math.random() * 100;
  const ps = Array.from({ length: n }, (_, i) => ({ p: piece(layer, P(name), size * (0.7 + 0.5 * hash(seed, i)), true), a: (i / n) * TAU + hash(seed, i, 2) * 0.8 }));
  return over(layer, secs, (t) => {
    const f = ease.out(t);
    ps.forEach(({ p, a }, i) => pose(p, shift(polar(at, a, spread * f * (0.6 + 0.4 * hash(seed, i, 3))), 0, -30 * t * t), a + t * 3 * (i % 2 ? 1 : -1), 1, 1 - ramp(t, 0.5, 1)));
  }).then(() => ps.forEach(({ p }) => drop(p)));
};

/** The whole impact on a card. `k` = weight (R bigger); `card` false = the ground of an empty slot (no flash, no shake). */
const hit = (layer: Layer, at: Pt, back: Pt | null, k = 1, card = true): void => {
  if (card) {
    cardFlash(layer, at);
    jolt(layer, at, 7 * k);
  }
  void flare(layer, at, 250 * k);
  void leafWave(layer, at, 280 * k);
  void sparksBack(layer, at, back, 3, 150 * k);
  void scatter(layer, at, 4, "leaf", 40 * k, 100 * k);
};

/** Charge on Malus's card: light leaves pulled in, a hot burst swelling (anticipation, `secs` <= 0.25). */
const charge = (layer: Layer, at: Pt, secs: number, name = "leaf", w = 120): Promise<void> => {
  const b = lit(layer, "burst", w);
  const ps = [0, 1, 2].map((i) => ({ p: piece(layer, P(name), 34, true), a: UP + (i - 1) * 2.1 }));
  return over(layer, secs, (t) => {
    const f = ease.in(t);
    place(b, at, t * 2, 0.3 + 0.5 * f, 0.9 * f, f);
    ps.forEach(({ p, a }) => pose(p, polar(at, a, 90 * (1 - f)), a + Math.PI, 1, Math.min(1, t * 3) * (1 - ramp(t, 0.85, 1))));
  }).then(() => {
    dropLit(b);
    ps.forEach(({ p }) => drop(p));
  });
};

// ---- skills ----

/** Basic: a seed of light grows on Malus and shoots straight at the foe. */
const basic = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    const dir = angleOf(h.from, h.to);
    const s = lit(layer, "seed", 110);
    await over(layer, 0.12, (t) => place(s, polar(h.from, dir, 30), dir, 0.4 + 0.6 * ease.out(t), t, 0.5));
    await over(layer, 0.24, (k) => place(s, mix(polar(h.from, dir, 30), h.to, ease.in(k)), dir, 1, 1, 0.3));
    dropLit(s);
    ctx.onBeat?.(i);
    hit(layer, h.to, h.from, 0.7);
  }
  await wait(layer, 0.12);
};

/** A golden pollen puff of light on a card (painted `puff`), with code sparkle: glints twinkling and pollen motes drifting. */
const puffOn = (layer: Layer, at: Pt, w: number, secs: number, grow: [number, number], heat = 0.6): Promise<void> => {
  const p = lit(layer, "puff", w);
  void twinkle(layer, at, 6, w * 0.45, secs, 14);
  void pollenMotes(layer, at, 8, secs, w * 0.4);
  return over(layer, secs, (t) => {
    const f = ease.out(Math.min(1, t * 3));
    place(p, at, 0, lerp(grow[0], grow[1], f), Math.min(1, t * 6) * (1 - ramp(t, 0.4, 1)), heat * (1 - ramp(t, 0, 0.6)));
  }).then(() => dropLit(p));
};

/** P Tao Giai: a whole golden apple of light swells on the ally and bursts into gold light (eaten: the heal, leaves rise); then
 * a puff of golden pollen (Phấn Hoa) lands on the CC caster's card with a hit (flash, shake). Everything centred on the cards. */
const harvest = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const { ally, foe, healBeat, markBeat } = passiveOf(ctx);
  const apple = lit(layer, "apple", 110);
  await over(layer, 0.16, (t) => place(apple, ally, 0, 0.5 + 0.5 * ease.out(t), t, 0.4 * t));
  // eaten: a quick squeeze, then it bursts into gold light and burns away
  void burnOut(layer, apple, 0.28, (t) => place(apple, ally, 0, 1.05 - 0.35 * ease.in(t), 1, 1 - t));
  void flare(layer, ally, 170);
  void scatter(layer, ally, 4, "leaf", 36, 80);
  void ccShatter(layer, ally, 0.4);
  // heal: three light leaves rising through the card (no white flash on a heal)
  const rise = [0, 1, 2].map(() => piece(layer, P("leaf"), 40, true));
  void over(layer, 0.6, (t) => rise.forEach((p, i) => pose(p, shift(ally, (i - 1) * 34, -30 + 120 * ease.out(t) + i * 8), UP, 1, Math.min(ramp(t, 0, 0.15), 1 - ramp(t, 0.5, 1))))).then(() => drop(...rise));
  if (healBeat >= 0) ctx.onBeat?.(healBeat);
  if (foe) {
    await wait(layer, 0.08);
    // Phấn Hoa: a gold streak from the ally to the caster, then the pollen puff bursts on its card
    const dir = angleOf(ally, foe);
    const s = lit(layer, "seed", 90);
    await over(layer, 0.16, (k) => place(s, mix(ally, foe, ease.in(k)), dir, 1, 1, 0.4));
    dropLit(s);
    cardFlash(layer, foe, 0.7);
    jolt(layer, foe, 5);
    void flare(layer, foe, 160);
    if (markBeat >= 0) ctx.onBeat?.(markBeat);
    void puffOn(layer, foe, 150, 0.7, [0.4, 1.05]);
  } else if (markBeat >= 0) ctx.onBeat?.(markBeat);
  await wait(layer, 0.15);
};

/** Q Bung Phan: green light runs from Malus to the foe; two root-lashes of light whip up from its foot and snap shut across the
 * card centre (the hit). On a Phấn Hoa carrier the pollen then bursts: a big golden puff on the card, and a quick "sneeze" (a
 * sharp second shake, a small puff blown off the card). The Silence itself is the board's look and icon. */
const uproot = async (ctx: VfxCtx, burst = pollenQ(ctx)): Promise<void> => {
  const { layer } = ctx;
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    await charge(layer, h.from, 0.15);
    // travel: a seed of light skims low from Malus to the foe's foot
    const a = footOf(h.from);
    const b = footOf(h.to);
    const run = lit(layer, "seed", 90);
    const dir = angleOf(a, b);
    await over(layer, 0.2, (t) => place(run, mix(a, b, ease.in(t)), dir, 1, 1, 0.4));
    dropLit(run);
    // the lashes: rooted left and right low on the card, sweeping from outward-up to crossing at the card's centre
    const L = lit(layer, "lash", 170);
    const R = lit(layer, "lash", 170);
    const pose2 = (t: number, heat: number, alpha = 1): void => {
      const sweep = lerp(UP + 0.25, 0.55, t);
      placeRoot(L, shift(b, -70, 40), sweep, 1, alpha, heat);
      placeRoot(R, shift(b, 70, 40), Math.PI - sweep, 1, alpha, heat, -1);
    };
    await over(layer, 0.16, (t) => pose2(ease.in(t), 0.3, Math.min(1, t * 4)));
    ctx.onBeat?.(i);
    hit(layer, h.to, h.from, 1);
    void over(layer, 0.12, (t) => pose2(1, 1 - t));
    void wait(layer, 0.12).then(() => {
      void burnOut(layer, L, 0.3, () => pose2(1, 0), 0xd8ff8a);
      void burnOut(layer, R, 0.3, () => pose2(1, 0), 0xd8ff8a);
    });
    if (burst) {
      // the pollen bursts: a big golden puff on the card centre
      await wait(layer, 0.1);
      cardFlash(layer, h.to, 0.6, 0.16);
      void flare(layer, h.to, 200);
      void puffOn(layer, h.to, 200, 0.45, [0.5, 1.15], 1);
      // the sneeze: a sharp shake and a small puff blown off the card
      await wait(layer, 0.18);
      jolt(layer, h.to, 9, 0.18);
      const sneeze = lit(layer, "puff", 80);
      const away = angleOf(h.from, h.to) + 0.5;
      void over(layer, 0.35, (t) => place(sneeze, polar(h.to, away, 30 + 110 * ease.out(t)), 0, 0.6 + 0.6 * t, 1 - ramp(t, 0.4, 1), 0.5 * (1 - t))).then(() => dropLit(sneeze));
    }
  }
  await wait(layer, 0.15);
};

/** E Khien Hoa: petals of light fly from Malus to the ally; the petal dome of light rises over its card and seals in a flare. */
const ward = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const { at, beat } = wardOf(ctx);
  await charge(layer, ctx.from, 0.12, "petal", 100);
  if (dist(ctx.from, at) > 20) await flockTo(layer, shift(ctx.from, 0, 30), shift(at, 0, 40), 6, 0.3, P("petal"), [30, 46], true, 60);
  const dome = lit(layer, "dome", 190);
  [dome.rim, dome.body, dome.hot].forEach((p) => filled(p, "v"));
  await over(layer, 0.16, (t) => {
    const f = ease.out(t);
    [dome.rim, dome.body, dome.hot].forEach((p) => reveal(p, 0, f));
    place(dome, at, 0, 0.85 + 0.15 * f, 1, 0.3 * f, DOME_SY);
  });
  ctx.onBeat?.(beat);
  // the seal: a flare on the card centre, petals ripple out
  void flare(layer, at, 170, 0.3);
  void scatter(layer, at, 6, "petal", 40, 130, 0.55);
  cardFlash(layer, at, 0.35, 0.18);
  void over(layer, 0.18, (t) => place(dome, at, 0, 1, 1, 1 - t, DOME_SY)).then(() =>
    burnOut(layer, dome, 0.3, () => place(dome, at, 0, 1, 1, 0, DOME_SY), PINK_EDGE),
  );
  await wait(layer, 0.15);
};

/** Extra key: the Bloom breaks and the PROTECTED ally strikes back: the dome shatters on the ally's card, its petals of light
 * gather on that card, then shoot straight from it into the attacker's card (a hit there, centred). The caller gives the ally as
 * hops[0].from (match-fx: the unit the breaker hit) and the attacker as hops[0].to; the gallery falls back to from / to[0]. */
const wardBreak = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const ally = ctx.hops?.[0]?.from ?? ctx.from;
  const foe = ctx.hops?.[0]?.to ?? ctx.to[0] ?? shift(ally, 0, 340);
  const dome = lit(layer, "dome", 190);
  await over(layer, 0.1, (t) => place(dome, ally, 0, 1, t, t, DOME_SY));
  void burnOut(layer, dome, 0.25, (t) => place(dome, ally, 0, 1 + 0.08 * t, 1, 1 - t, DOME_SY), PINK_EDGE);
  // the petals gather on the ally's card (it winds up)
  await charge(layer, ally, 0.16, "petal", 130);
  // and fly straight from the ally into the attacker: a petal-light bolt with petals streaming behind it
  const dir = angleOf(ally, foe);
  const s = lit(layer, "spark", 170);
  void flockTo(layer, ally, foe, 6, 0.24, P("petal"), [28, 40], true, 18);
  await over(layer, 0.22, (k) => place(s, mix(ally, foe, ease.in(k)), dir, 1, 1, 0.6));
  dropLit(s);
  ctx.onBeat?.(0);
  hit(layer, foe, ally, 1);
  void scatter(layer, foe, 5, "petal", 40, 120);
  await wait(layer, 0.12);
};

/** The summon slot of the caster's side (ui/token-slot.ts, where the board draws the token): the bottom side's river circle, or
 * the top side's. */
const tokenSlot = (ctx: VfxCtx): Pt => tokenSlotOf(ctx.from.y < TOKEN_SLOT.bottom.y);

/** R Vuon Thieng (owner 2026-12-02: "gieo hạt rồi ra cái cây"): gold light gathers on Malus, he throws a SEED of light that
 * arcs to his side's river circle (the summon slot) and lands with a flash and a sparkle puff (centred on the circle); a sprout
 * pops out and grows, then the whole token (frame, crown, HP bar) pops in with a squash-and-stretch bounce (0 -> 1.15 -> 1),
 * leaves and petals burst out, and it hands over to the identical board token. */
const plant = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const slot = tokenSlot(ctx);
  await charge(layer, ctx.from, 0.2, "leaf", 140);
  const seed = lit(layer, "seed", 90);
  const path = lob(ctx.from, slot, 120);
  let prev = ctx.from;
  await over(layer, 0.34, (k) => {
    const p = path(ease.inOut(k));
    place(seed, p, dist(prev, p) > 0.5 ? angleOf(prev, p) : 0, 1, 1, 0.5);
    prev = p;
  });
  dropLit(seed);
  // lands: the impact on the circle (no card there: no card flash, no shake) and a puff of sparkles
  hit(layer, slot, ctx.from, 0.9, false);
  void twinkle(layer, slot, 6, 50, 0.5, 14);
  // the tree of icon R grows out of the seed (revealed bottom-up), then the framed token pops in over it
  const tree = lit(layer, "tree", 80);
  [tree.rim, tree.body, tree.hot].forEach((p) => filled(p, "v"));
  const base = shift(slot, 0, -46);
  await over(layer, 0.26, (t) => {
    const f = ease.out(t);
    [tree.rim, tree.body, tree.hot].forEach((p) => reveal(p, 0, f));
    placeBase(tree, base, 0.85 + 0.15 * f, 1, 0.5 * (1 - f));
  });
  // the token pops in WHOLE (frame, crown, HP bar: ui/token-slot.ts drawToken, the very node the board draws), squash and
  // stretch 0 -> 1.15 -> 1, while the sprout hands over
  const bottom = ctx.from.y < TOKEN_SLOT.bottom.y;
  const maxHp = BALANCE.malus.r2;
  const token = drawToken(layer, { heroId: TREE_TOKEN, frame: bottom ? "slot-ally" : "slot-enemy", hp: maxHp, maxHp, hpColor: bottom ? C.teal : C.enemy }, slot.x, slot.y);
  token.setScale(0, 0, 1);
  void over(layer, 0.2, (t) => placeBase(tree, base, 1, 1 - t)).then(() => dropLit(tree));
  await over(layer, 0.32, (t) => {
    const s = t < 0.6 ? 1.15 * ease.out(t / 0.6) : 1.15 - 0.15 * ease.inOut((t - 0.6) / 0.4);
    const wob = Math.sin(t * Math.PI * 2) * 0.12 * (1 - t);
    if (token.isValid) token.setScale(s * (1 + wob), s * (1 - wob), 1);
  });
  if (token.isValid) token.setScale(1, 1, 1);
  (ctx.hops ?? []).forEach((_, i) => ctx.onBeat?.(i));
  void flare(layer, slot, 170, 0.35);
  void scatter(layer, slot, 5, "petal", 34, 120, 0.6);
  void scatter(layer, slot, 4, "leaf", 36, 110, 0.55);
  // hand-over: the board draws the identical token under this one once the link has resolved; this one leaves after that
  void wait(layer, 1.0).then(() => token.isValid && token.destroy());
  await wait(layer, 0.2);
};

/** Extra key: a CC the Apple removed bounces back to its caster: a lash of green light cracks from the freed ally into the CC
 * caster (a hit there). */
const bounce = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  // the freed ally (match-fx gives it as hops[0].from) and the CC caster
  const ally = ctx.hops?.[0]?.from ?? ctx.from;
  const foe = ctx.hops?.[0]?.to ?? ctx.to[0] ?? shift(ally, 0, 340);
  void ccShatter(layer, ally, 0.4);
  const dir = angleOf(ally, foe);
  const lash = lit(layer, "lash", dist(ally, foe));
  [lash.rim, lash.body, lash.hot].forEach((p) => filled(p, "h"));
  await over(layer, 0.2, (t) => {
    [lash.rim, lash.body, lash.hot].forEach((p) => reveal(p, 0, ease.in(t)));
    placeRoot(lash, ally, dir, 1, 1, 0.4, 0.6);
  });
  ctx.onBeat?.(0);
  hit(layer, foe, ally, 1);
  void burnOut(layer, lash, 0.25, () => placeRoot(lash, ally, dir, 1, 1, 0, 0.6), 0xd8ff8a);
  await wait(layer, 0.12);
};

defineVariant("malus-v4", "malus", "Orchard light: energy of leaf, gold and petal light, big impacts (VFX.md section 13)", () => {
  preload([...SHARED_PIECES, ...["dome", "tree", "petal", "leaf", "lash", "burst", "wave", "seed", "apple", "spark", "puff"].map(P), tokenArt(TREE_TOKEN)]);
  registerSkillVfx(basicKey("malus"), basic, "Đánh thường");
  registerSkillVfx(skillKey("malus", "p"), harvest, "Nội tại (Táo Giải)");
  registerSkillVfx(skillKey("malus", "q"), (ctx) => uproot(ctx), "Bùng Phấn (Q)");
  registerSkillVfx(skillKey("malus", "e"), ward, "Khiên Hoa (E)");
  registerSkillVfx(skillKey("malus", "r"), plant, "Vườn Thiêng (R)");
  registerSkillVfx("malus_qpollen", (ctx) => uproot(ctx, true), "Q · địch có Phấn Hoa");
  registerSkillVfx("malus_wardbreak", wardBreak, "Khiên Hoa vỡ (E)");
  registerSkillVfx("malus_bounce", bounce, "Cây dội khống chế (R)");
});
