// Variant "ravessa-v1" "Jade blades" (owner 2026-12-02, "hiệu ứng đâm chém, phóng kunai"): docs/VFX.md section 13, the way of
// malus-v4. Every main shape is LIGHT of Ravessa's material (jade and moon-silver blade light), painted on black by one Codex run
// and cut to additive sprites in resources/vfx/ravessa-v1/ by art/style-test/heroes/ravessa/vfx/v1/cut.py (split table:
// split.md there). Each shape is drawn in three layers: a dark emerald rim (normal blend, the sprite tinted dark, a little
// larger), the jade body (additive) and a hot copy (additive) that flares at the impact. One main shape per skill:
// basic = two slash arcs crossing in an X; P Lá Bài Rơi = a card of light drawn into her side; Q Chém Ngọc = a straight kunai of
// light thrust into the card (a stab) and one slash; E Bước Bóng = a shadow wisp settling on her, then the shared lift/slide move
// (vfx/swap.ts, played by the match screen) with her shadow trail; R Sen Ngọc = a jade lotus opening on her card and releasing one kunai to each target. Every
// hit: charge on Ravessa -> impact centred on the card (white card flash, card shake, blade-ray burst, slash cuts and sparks
// thrown on along the hit direction) -> fast fade. Nothing stays: the Shadow is the board's status icon.
// Section 15 (owner 2026-12-02): the kunai, lotus, card and shadow figure are the objects of her skill icons
// (art/style-test/heroes/ravessa/v8/paint), cut from sheet2.png and drawn as painted (normal blend, never tinted); light is code on
// top. Review: v1/icon-match.png.
import { Color } from "cc";
import { ease, emit, lerp, mix, over, polar, shift, TAU, UP, wait } from "../helpers";
import { angleOf, dist } from "../particles";
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import { canvas, col } from "../kit";
import { dissolver } from "../fx/dissolve";
import { boardCardAt, registerMoveTrail, type TrailMaker } from "../swap";
import type { Pt, VfxCtx } from "../types";
import { drop, filled, hash, hopsOf, piece, pose, preload, ramp, reveal, twinkle, type Layer, type Piece } from "./malus-common";
import { defineVariant } from "./index";

const V1 = "vfx/ravessa-v1";
const P = (n: string): string => `${V1}/${n}`;
/** Dark emerald rim under every light shape: darker than the teal board, so the light pops. */
const RIM = new Color(4, 26, 20, 255);
const JADE = 0x3fe0a8;
const JADE_HOT = 0xd8fff0;
const SILVER = 0xd6dde0;
const GLINTS = [JADE_HOT, 0xffffff, SILVER, JADE];

// ---- a light shape in three layers ----

interface Lit {
  rim: Piece;
  body: Piece;
  hot: Piece;
  /** An icon object (docs/VFX.md section 15): drawn as painted, normal blend, never tinted or lit by a copy of itself. */
  obj: boolean;
}

/** The objects of the skill icons (kunai, lotus, card, shadow figure): cut from sheet2.png, painted with the icons attached. */
const OBJECTS = new Set(["kunai", "lotus", "card", "shadow"]);

const lit = (layer: Layer, name: string, w: number, rim = RIM): Lit => {
  const obj = OBJECTS.has(name);
  const r = piece(layer, P(name), w, false);
  r.sprite.color = rim;
  return { rim: r, body: piece(layer, P(name), w, !obj), hot: piece(layer, P(name), w, true), obj };
};

/** Places a lit shape by its centre; `heat` 0..1 adds the hot copy (the impact flare). */
const place = (l: Lit, at: Pt, rad: number, s: number, a: number, heat = 0, sy = s): void => {
  pose(l.rim, at, rad, s * 1.1, l.obj ? 0 : a * 0.75, sy * 1.1);
  pose(l.body, at, rad, s, a, sy);
  pose(l.hot, at, rad, s, l.obj ? 0 : a * heat, sy);
};

/** A pointing shape (kunai) placed by its TIP (right edge centre) at `tip`. */
const placeTip = (l: Lit, tip: Pt, rad: number, s: number, a: number, heat = 0): void => place(l, polar(tip, rad, -(l.body.w * s) / 2), rad, s, a, heat);

const dropLit = (...ls: Lit[]): void => ls.forEach((l) => drop(l.rim, l.body, l.hot));

/** Dissolves a lit shape away (burning edge), placing it with `posing(t)` meanwhile. */
const burnOut = (layer: Layer, l: Lit, secs: number, posing: (t: number) => void, edge = JADE_HOT): Promise<void> => {
  const ds = [l.rim, l.body, l.hot].map((p) => dissolver(p.sprite, p.op, { edge, width: 0.1, scale: 5, additive: p.additive }));
  return over(layer, secs, (t) => {
    posing(t);
    ds.forEach((d) => d.set(ease.inOut(t)));
  }).then(() => dropLit(l));
};

// ---- impact: white card flash, card shake, blade-ray burst, cuts and sparks thrown on along the hit ----

/** Shakes the board's card at `at` for `secs`; `dir` pushes it along the hit first. Nothing when no card is there. */
const jolt = (layer: Layer, at: Pt, amp: number, dir: number | null, secs = 0.22): void => {
  const card = boardCardAt(layer, at);
  const cards = card ? [card] : [];
  const base = cards.map((n) => ({ n, x: n.position.x, y: n.position.y }));
  const push = dir ?? UP;
  void over(layer, secs, (t) => {
    const k = amp * (1 - t) * (1 - t);
    const shove = amp * 1.2 * Math.sin(Math.min(1, t * 4) * Math.PI) * (1 - t);
    base.forEach((b) => b.n.isValid && b.n.setPosition(b.x + Math.sin(t * 70) * k + Math.cos(push) * shove, b.y + Math.cos(t * 53) * k * 0.6 + Math.sin(push) * shove));
  }).then(() => base.forEach((b) => b.n.isValid && b.n.setPosition(b.x, b.y)));
};

/** A white flash in the card's own shape (no circle), gone in 0.2 s. */
const cardFlash = (layer: Layer, at: Pt, alpha = 0.9, secs = 0.2): void => {
  const c = canvas(layer);
  void over(layer, secs, (t) => {
    c.g.clear();
    const a = alpha * (1 - t) * (1 - t);
    for (const [grow, al] of [[14, 0.25], [6, 0.5], [0, 1]] as const) {
      c.g.fillColor = col(0xf2fff9, a * al);
      c.g.roundRect(at.x - 65 - grow, at.y - 65 - grow, 130 + grow * 2, 130 + grow * 2, 10 + grow);
      c.g.fill();
    }
  }).then(() => c.done());
};

/** The blade-ray burst: big, hot, then gone (0.32 s), centred on `at`. */
const flare = (layer: Layer, at: Pt, w: number, secs = 0.32): Promise<void> => {
  const b = lit(layer, "burst", w);
  const rot = hash(at.x, at.y, Math.random()) * TAU;
  return over(layer, secs, (t) => {
    const f = ease.out(Math.min(1, t * 2.5));
    place(b, at, rot + t * 0.3, 0.5 + 0.65 * f, 1 - ramp(t, 0.4, 1), 1 - ramp(t, 0, 0.5));
  }).then(() => dropLit(b));
};

/** The warm white-yellow core light of icon R's lotus: swells, flares, fades (additive, centred on `at`). */
const coreFlare = (layer: Layer, at: Pt, w: number, secs: number): Promise<void> => {
  const c = piece(layer, P("core"), w, true);
  return over(layer, secs, (t) => pose(c, at, t * 0.6, 0.5 + 0.7 * ease.out(Math.min(1, t * 2)), 1 - ramp(t, 0.5, 1))).then(() => drop(c));
};

/** Two slash cuts flung on past the card along the hit direction `dir`, opening and fading. */
const cutsOn = (layer: Layer, at: Pt, dir: number, w: number): Promise<void> => {
  const cs = [-0.5, 0.45].map((off, i) => ({ s: lit(layer, "slash", w * (1 - 0.2 * i)), off }));
  return over(layer, 0.34, (t) => {
    const f = ease.out(t);
    cs.forEach(({ s, off }, i) => place(s, polar(at, dir + off * 0.6, 30 + 110 * f), dir + off - Math.PI / 2 + (i ? Math.PI : 0), 0.7 + 0.4 * f, 1 - ramp(t, 0.45, 1), 0.7 * (1 - t), 0.6 + 0.3 * f));
  }).then(() => cs.forEach(({ s }) => dropLit(s)));
};

/** Thin blade sparks thrown on along `dir` (code streaks). */
const sparksOn = (layer: Layer, at: Pt, dir: number, n: number, reach: number): void => {
  for (let i = 0; i < n; i++) {
    const a = dir + (hash(i, at.x, Math.random()) - 0.5) * 1.1;
    emit(layer, polar(at, a, 18), { color: [JADE_HOT, 0xffffff, JADE], kind: "blade", life: [0.18, 0.3], size: [70 * reach, 6], alpha: 0.95, rotation: a, stretch: 3, speed: [380 * reach, 620 * reach], angle: [a, a], drag: 3 });
  }
};

/** The whole impact on a card, centred on it. `back` = where the blow came from (the hit flies on away from it). */
const hit = (layer: Layer, at: Pt, back: Pt | null, k = 1): void => {
  const dir = back && dist(back, at) > 20 ? angleOf(back, at) : -UP;
  cardFlash(layer, at);
  jolt(layer, at, 7 * k, dir);
  void flare(layer, at, 230 * k);
  void cutsOn(layer, at, dir, 150 * k);
  sparksOn(layer, at, dir, Math.round(6 * k), k);
  void twinkle(layer, at, 4, 70 * k, 0.4, 16, GLINTS);
};

/** Charge on Ravessa's card: jade light pulled in, a blade glint swelling (anticipation). */
const charge = (layer: Layer, at: Pt, secs: number, w = 120): Promise<void> => {
  const b = lit(layer, "burst", w);
  void twinkle(layer, at, 3, 60, secs + 0.1, 12, GLINTS);
  return over(layer, secs, (t) => {
    const f = ease.in(t);
    place(b, at, -t * 1.5, 0.3 + 0.5 * f, 0.9 * f, f);
    if (t < 0.8) {
      const a = hash(t * 97, at.x) * TAU;
      emit(layer, polar(at, a, 90 * (1 - f) + 20), { color: [JADE, JADE_HOT], kind: "blade", life: [0.1, 0.14], size: [30, 4], alpha: 0.8, rotation: a + Math.PI, stretch: 2 });
    }
  }).then(() => dropLit(b));
};

/** A thrown kunai: it flies tip-first from `a` to `tip` with speed streaks; resolves on contact. */
const throwKunai = async (layer: Layer, k: Lit, a: Pt, tip: Pt, secs: number, s = 1): Promise<void> => {
  const dir = angleOf(a, tip);
  await over(layer, secs, (t) => {
    const p = mix(a, tip, ease.in(t));
    placeTip(k, p, dir, s, 1, 0.5);
    emit(layer, polar(p, dir, -(k.body.w * s) * 0.6), { color: [JADE, SILVER], kind: "blade", life: [0.1, 0.18], size: [60 * s, 5], alpha: 0.6, rotation: dir, stretch: 2.6 });
  });
};

// ---- skills ----

/** Basic: two jade slash arcs sweep across the foe's card in an X (melee, ~0.4 s). */
const basic = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    const cuts = [0.7, -0.7].map(() => lit(layer, "slash", 170));
    for (let j = 0; j < 2; j++) {
      const rot = j ? -0.75 : 0.75;
      const c = cuts[j];
      await over(layer, 0.1, (t) => place(c, shift(h.to, lerp(-40, 40, t) * (j ? -1 : 1), lerp(40, -40, t)), rot, 0.8 + 0.25 * t, Math.min(1, t * 3), 0.6));
    }
    ctx.onBeat?.(i);
    hit(layer, h.to, h.from, 0.7);
    cuts.forEach((c, j) => void burnOut(layer, c, 0.22, () => place(c, shift(h.to, 0, 0), j ? -0.75 : 0.75, 1.05, 1, 0)));
  }
  await wait(layer, 0.12);
};

/** P Lá Bài Rơi: a card of light is conjured on her card (drawn bottom-up) and flies into her side's hand, glinting. */
const fallenBlades = async (ctx: VfxCtx): Promise<void> => {
  const { layer, from } = ctx;
  const card = lit(layer, "card", 92);
  [card.rim, card.body, card.hot].forEach((p) => filled(p, "v"));
  await over(layer, 0.2, (t) => {
    const f = ease.out(t);
    [card.rim, card.body, card.hot].forEach((p) => reveal(p, 0, f));
    place(card, shift(from, 0, 10 + 20 * f), 0, 0.9 + 0.1 * f, 1, 0.8 * f);
  });
  void flare(layer, shift(from, 0, 30), 130, 0.28);
  void twinkle(layer, shift(from, 0, 30), 5, 70, 0.5, 14, GLINTS);
  ctx.onBeat?.(0);
  // into her side's hand: off the board edge on her side (bottom for the bottom row, top for the top row)
  const hand = { x: from.x, y: from.y < 0 ? -500 : 500 };
  const start = shift(from, 0, 30);
  await over(layer, 0.32, (t) => {
    const e = ease.in(t);
    const p = mix(start, hand, e);
    place(card, p, (hand.x - start.x) * 0.0005 * e, 1 - 0.45 * e, 1 - ramp(t, 0.8, 1), 0.3);
    emit(layer, p, { color: [JADE, JADE_HOT], kind: "blade", life: [0.1, 0.18], size: [50, 5], alpha: 0.6, rotation: angleOf(start, hand), stretch: 2.4 });
  });
  dropLit(card);
  await wait(layer, 0.1);
};

/** Q Chém Ngọc: a kunai of light forms on her card pointing at the foe, thrusts straight into the card centre (the stab), one
 * jade slash across it, impact. */
const bladeToss = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    const dir = angleOf(h.from, h.to);
    await charge(layer, h.from, 0.16);
    const k = lit(layer, "kunai", 150);
    const ready = polar(h.from, dir, 70);
    await over(layer, 0.12, (t) => placeTip(k, polar(ready, dir, -20 * (1 - t)), dir, 0.6 + 0.4 * ease.out(t), Math.min(1, t * 3), 0.8 * t));
    await throwKunai(layer, k, ready, h.to, 0.16);
    // the stab: the kunai sinks a little into the card, one slash cuts across it
    const sl = lit(layer, "slash", 190);
    ctx.onBeat?.(i);
    hit(layer, h.to, h.from, 1);
    void over(layer, 0.16, (t) => place(sl, h.to, dir + Math.PI / 2 + 0.3, 0.8 + 0.3 * ease.out(t), 1 - ramp(t, 0.6, 1), 1 - t)).then(() => dropLit(sl));
    void burnOut(layer, k, 0.24, (t) => placeTip(k, polar(h.to, dir, 14 * ease.out(t)), dir, 1, 1, 0.6 * (1 - t)));
  }
  await wait(layer, 0.15);
};

/** A shadow wisp on a card (painted `shadow`: deep emerald body, jade rim light). */
const wisp = (layer: Layer, w: number): Lit => lit(layer, "shadow", w);

/** E Bước Bóng: a shadow wisp rises out of her card, eyes the chosen foe and settles back into her card (the Shadow, then the
 * board's status icon). The jump itself is the engine's swap, played right after the link by the match screen with the
 * shared move (vfx/swap.ts: her card lifts and flies, the ally slides) and her trail below. */
const shadowStep = async (ctx: VfxCtx): Promise<void> => {
  const { layer, from } = ctx;
  const foe = ctx.to[0];
  const w = wisp(layer, 150);
  await over(layer, 0.22, (t) => place(w, shift(from, 0, -20 + 40 * ease.out(t)), 0, 0.7 + 0.3 * ease.out(t), Math.min(1, t * 3), 0.4 * t));
  // a thin jade glint toward the foe she will stand before
  if (foe && dist(foe, from) > 20) sparksOn(layer, shift(from, 0, 30), angleOf(from, foe), 3, 0.7);
  ctx.onBeat?.(0);
  void twinkle(layer, from, 4, 60, 0.4, 14, GLINTS);
  await burnOut(layer, w, 0.3, (t) => place(w, shift(from, 0, 20 - 20 * t), 0, 1 - 0.4 * ease.in(t), 1, 0.6 * (1 - t)), JADE);
};

/** Her move trail (every lane change she makes, E's jump): shadows peel off her lifted card and fade where she was. */
const shadowTrail: TrailMaker = (layer) => {
  let last = -1;
  return (at, t) => {
    const step = Math.floor(t * 6);
    if (step === last || t > 0.9) return;
    last = step;
    const s = wisp(layer, 110);
    const here = shift(at, 0, 10);
    void burnOut(layer, s, 0.32, (k) => place(s, shift(here, 0, 16 * k), 0, 0.9, 0.85 * (1 - k), 0.2 * (1 - k)), JADE);
  };
};

/** R Sen Ngọc: the jade lotus opens over her card and releases one kunai of light to each target in engine order (one beat per
 * landing), then burns away. */
const emeraldLotus = async (ctx: VfxCtx): Promise<void> => {
  const { layer, from } = ctx;
  const hops = hopsOf(ctx);
  const k = ctx.power;
  await charge(layer, from, 0.24, 150);
  const lotus = lit(layer, "lotus", 180);
  const at = shift(from, 0, 20);
  await over(layer, 0.28, (t) => {
    const f = ease.out(t);
    place(lotus, at, 0, 0.4 + 0.7 * f, Math.min(1, t * 2.5), 0.3 + 0.5 * f, 0.2 + 0.9 * f);
  });
  // the lotus's own glowing core (icon R) flares on top of it: code-placed light, the petals keep their colour
  void coreFlare(layer, shift(at, 0, -4), 150, 0.45);
  void twinkle(layer, at, 6, 100, 0.6, 16, GLINTS);
  const flights = hops.map(async (h, i) => {
    await wait(layer, i * 0.07);
    const dir = angleOf(at, h.to);
    const kn = lit(layer, "kunai", 130);
    const start = polar(at, dir, 60);
    await throwKunai(layer, kn, start, h.to, 0.2);
    ctx.onBeat?.(i);
    // three cards side by side: a slightly bigger hit each, not 1.6x (the flares would merge)
    hit(layer, h.to, at, 1 + 0.3 * (k - 1));
    void burnOut(layer, kn, 0.2, () => placeTip(kn, h.to, dir, 1, 1, 0));
  });
  void over(layer, 0.25, (t) => place(lotus, at, 0, 1.1 + 0.1 * t, 1, 1 - t, 1.1)).then(() =>
    burnOut(layer, lotus, 0.35, () => place(lotus, at, 0, 1.2, 1, 0, 1.1)),
  );
  await Promise.all(flights);
  await wait(layer, 0.15);
};

defineVariant("ravessa-v1", "ravessa", "Jade blades: stab and slash arcs, kunai of light, lotus, shared lift move (VFX.md 13, 14)", () => {
  preload(["slash", "kunai", "lotus", "burst", "shadow", "card", "core"].map(P));
  registerSkillVfx(basicKey("ravessa"), basic, "Đánh thường");
  registerSkillVfx(skillKey("ravessa", "p"), fallenBlades, "Nội tại (Lá Bài Rơi)");
  registerSkillVfx(skillKey("ravessa", "q"), bladeToss, "Chém Ngọc (Q)");
  registerSkillVfx(skillKey("ravessa", "e"), shadowStep, "Bước Bóng (E)");
  registerMoveTrail("ravessa", shadowTrail);
  registerSkillVfx(skillKey("ravessa", "r"), emeraldLotus, "Sen Ngọc (R)");
});
