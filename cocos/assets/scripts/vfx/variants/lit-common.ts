// Shared tools of the variants sylvaren-v1 and sangrath-v1 (docs/VFX.md sections 13, 15), generalised from ravessa-v1.ts:
// a painted piece of light drawn in three layers (dark rim, additive body, hot copy that flares at the impact), the impact on a
// card (white card flash, card shake, ray burst, sparks thrown on along the hit direction) and the charge on the caster.
// Every piece is cut from ONE Codex sheet per hero (painted on black) into resources/vfx/<variant>/.
import { Color } from "cc";
import { ease, emit, over, polar, TAU, UP } from "../helpers";
import { angleOf, dist } from "../particles";
import { canvas, col } from "../kit";
import { dissolver } from "../fx/dissolve";
import { boardCardAt } from "../swap";
import type { Pt } from "../types";
import { drop, hash, piece, pose, ramp, twinkle, type Layer, type Piece } from "./malus-common";

/** A hero's look for the lit pieces: sprite folder, which names are icon OBJECTS (painted, normal blend), rim tint, light hues. */
export interface LitStyle {
  dir: string;
  objects: Set<string>;
  rim: Color;
  hot: number;
  body: number;
  glints: number[];
}

export interface Lit {
  rim: Piece;
  body: Piece;
  hot: Piece;
  obj: boolean;
}

export const lit = (layer: Layer, st: LitStyle, name: string, w: number): Lit => {
  const obj = st.objects.has(name);
  const path = `${st.dir}/${name}`;
  const r = piece(layer, path, w, false);
  r.sprite.color = st.rim;
  return { rim: r, body: piece(layer, path, w, !obj), hot: piece(layer, path, w, true), obj };
};

/** Places a lit shape by its centre; `heat` 0..1 adds the hot copy (an object only gets a faint glow of it). */
export const place = (l: Lit, at: Pt, rad: number, s: number, a: number, heat = 0, sy = s): void => {
  pose(l.rim, at, rad, s * 1.08, a * (l.obj ? 0.85 : 0.7), sy * 1.08);
  pose(l.body, at, rad, s, a, sy);
  pose(l.hot, at, rad, s, a * heat * (l.obj ? 0.35 : 1), sy);
};

/** A pointing piece (painted pointing RIGHT) placed by its tip at `tip`. */
export const placeTip = (l: Lit, tip: Pt, rad: number, s: number, a: number, heat = 0): void =>
  place(l, polar(tip, rad, -(l.body.w * s) / 2), rad, s, a, heat);

/** An upright piece placed by its bottom centre at `base`. */
export const placeBase = (l: Lit, base: Pt, s: number, a: number, heat = 0, sy = s, lean = 0): void =>
  place(l, polar(base, UP + lean, (l.body.h * sy) / 2), lean, s, a, heat, sy);

export const dropLit = (...ls: Lit[]): void => ls.forEach((l) => drop(l.rim, l.body, l.hot));

/** Dissolves a lit shape away (burning edge `edge`), placing it with `posing(t)` meanwhile. */
export const burnOut = (layer: Layer, l: Lit, secs: number, posing: (t: number) => void, edge: number): Promise<void> => {
  const ds = [l.rim, l.body, l.hot].map((p) => dissolver(p.sprite, p.op, { edge, width: 0.1, scale: 5, additive: p.additive }));
  return over(layer, secs, (t) => {
    posing(t);
    ds.forEach((d) => d.set(ease.inOut(t)));
  }).then(() => dropLit(l));
};

/** Shakes the board's card at `at`; `dir` shoves it along the hit first. Nothing when no card is there. */
export const jolt = (layer: Layer, at: Pt, amp: number, dir: number | null, secs = 0.22): void => {
  const card = boardCardAt(layer, at);
  if (!card) return;
  const bx = card.position.x;
  const by = card.position.y;
  const push = dir ?? UP;
  void over(layer, secs, (t) => {
    const k = amp * (1 - t) * (1 - t);
    const shove = amp * 1.2 * Math.sin(Math.min(1, t * 4) * Math.PI) * (1 - t);
    if (card.isValid) card.setPosition(bx + Math.sin(t * 70) * k + Math.cos(push) * shove, by + Math.cos(t * 53) * k * 0.6 + Math.sin(push) * shove);
  }).then(() => card.isValid && card.setPosition(bx, by));
};

/** A white flash in the card's own shape (no circle), gone in 0.2 s. */
export const cardFlash = (layer: Layer, at: Pt, color: number, alpha = 0.9, secs = 0.2): void => {
  const c = canvas(layer);
  void over(layer, secs, (t) => {
    c.g.clear();
    const a = alpha * (1 - t) * (1 - t);
    for (const [grow, al] of [[14, 0.25], [6, 0.5], [0, 1]] as const) {
      c.g.fillColor = col(color, a * al);
      c.g.roundRect(at.x - 65 - grow, at.y - 65 - grow, 130 + grow * 2, 130 + grow * 2, 10 + grow);
      c.g.fill();
    }
  }).then(() => c.done());
};

/** The painted ray burst: big, hot, then gone, centred on `at`. `sy` < 1 lays it flat on the ground. */
export const flare = (layer: Layer, st: LitStyle, at: Pt, w: number, secs = 0.32, sy = 1): Promise<void> => {
  const b = lit(layer, st, "burst", w);
  const rot = hash(at.x, at.y, Math.random()) * TAU;
  return over(layer, secs, (t) => {
    const f = ease.out(Math.min(1, t * 2.5));
    const s = 0.5 + 0.65 * f;
    place(b, at, sy < 1 ? 0 : rot + t * 0.3, s, 1 - ramp(t, 0.4, 1), 1 - ramp(t, 0, 0.5), s * sy);
  }).then(() => dropLit(b));
};

/** Thin blade sparks thrown on along `dir`. */
export const sparksOn = (layer: Layer, at: Pt, dir: number, n: number, reach: number, colors: number[]): void => {
  for (let i = 0; i < n; i++) {
    const a = dir + (hash(i, at.x, Math.random()) - 0.5) * 1.1;
    emit(layer, polar(at, a, 18), { color: colors, kind: "blade", life: [0.18, 0.3], size: [60 * reach, 5], alpha: 0.95, rotation: a, stretch: 3, speed: [360 * reach, 600 * reach], angle: [a, a], drag: 3 });
  }
};

/** The direction a blow from `back` travels through `at` (straight down when there is none). */
export const hitDir = (back: Pt | null, at: Pt): number => (back && dist(back, at) > 20 ? angleOf(back, at) : -UP);

/** Charge on the caster's card: light pulled in, a burst glint swelling (anticipation). */
export const charge = (layer: Layer, st: LitStyle, at: Pt, secs: number, w = 120): Promise<void> => {
  const b = lit(layer, st, "burst", w);
  void twinkle(layer, at, 3, 60, secs + 0.1, 12, st.glints);
  return over(layer, secs, (t) => {
    const f = ease.in(t);
    place(b, at, -t * 1.5, 0.3 + 0.5 * f, 0.9 * f, f);
    if (t < 0.8) {
      const a = hash(t * 97, at.x) * TAU;
      emit(layer, polar(at, a, 90 * (1 - f) + 20), { color: [st.body, st.hot], kind: "blade", life: [0.1, 0.14], size: [30, 4], alpha: 0.8, rotation: a + Math.PI, stretch: 2 });
    }
  }).then(() => dropLit(b));
};

/** A heal hop: light rising into the card and a soft glow, no flash, nothing thrown (docs/VFX.md 5.2). */
export const healRise = (layer: Layer, at: Pt, colors: number[]): void => {
  for (let i = 0; i < 10; i++) {
    emit(layer, { x: at.x + (hash(i, at.y, Math.random()) - 0.5) * 120, y: at.y - 70 }, { color: colors, kind: "dot", life: [0.4, 0.6], size: [10, 2], alpha: 0.9, speed: [90, 160], angle: [UP, UP], drag: 1 });
  }
  emit(layer, at, { color: colors, kind: "glow", life: [0.35, 0.35], size: [150, 210], alpha: 0.35 });
};
