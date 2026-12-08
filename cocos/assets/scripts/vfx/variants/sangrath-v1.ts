// Variant "sangrath-v1" "Crimson price" (owner 2026-12-02): docs/VFX.md sections 13, 15. Sangrath pays HP for everything, so
// every cast starts with the PRICE: the demon eye of his sword (icon P, guide P) opens on his own card and crimson light is
// drawn out of it. Pieces (one Codex sheet on black, art/style-test/heroes/sangrath/vfx/v1, cut to resources/vfx/sangrath-v1/):
// sword (his demon greatsword with the eye near the guard, guide P; an icon OBJECT), eye (icon P), slash (crimson crescent),
// guard (the blood shield of icon E), demon (the roaring horned head of icon R / guide R), burst (blade-ray impact). Light,
// flashes, shake, sparks and fades are code; light pieces draw three times (near-black rim, crimson body, white-hot copy).
// A fighter: basic and Q hit only the enemy opposite (the hop's target). No gore: blood is light.
//
// basic_sangrath   the price flickers (a small eye glint, drops of light pulled up), one crimson crescent across the foe, hit;
//                  a heal hop (lifesteal) flows back as rising light. ~0.6 s.
// sangrath_p       Blood Price (icon P: the demon eye): the eye opens on his card, beats twice, crimson motes are drawn into it;
//                  heal hops rise into him, damage hops hit. ~0.8 s.
// sangrath_q       Crimson Cleave (guide Q: blade thrust toward the foe): the price (eye opens, light drawn out), the greatsword
//                  forms at his card pointing at the foe, quivers, thrusts into the card centre (the stab), a crescent cuts
//                  across, impact; the lifesteal hop flows back into him. ~1.5 s.
// sangrath_e       Blood Guard (guide E: blade held level in a two-handed guard; icon E: a blood shield): the price, the sword
//                  turns level across his card, then the crimson shield closes in front of it (shield hop: closing shape, accent
//                  rim, never an impact). ~1.3 s.
// sangrath_r       Demon Rebirth (guide R: head thrown up, open-jaw roar): half his HP is paid (a big drain of light), the
//                  demon head rises out of his card and roars (card shake, ray flare, light raining up); one beat at the roar.
//                  meta.form "demon" darkens the palette (palettes.ts). ~2.2 s.
import { Color } from "cc";
import { ease, emit, mix, over, polar, shift, UP, wait } from "../helpers";
import { angleOf } from "../particles";
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import type { Hop, Pt, VfxCtx } from "../types";
import { filled, hash, hopsOf, preload, ramp, reveal, twinkle, type Layer } from "./malus-common";
import { burnOut, cardFlash, charge, dropLit, flare, healRise, hitDir, jolt, lit, place, placeTip, sparksOn, type LitStyle } from "./lit-common";
import { defineVariant } from "./index";

const DIR = "vfx/sangrath-v1";
const CRIMSON = 0xc4161c;
const RED = 0xff6a5a;
const HOT = 0xffe2dc;
const ST: LitStyle = { dir: DIR, objects: new Set(["sword", "eye", "guard", "demon"]), rim: new Color(30, 2, 2, 255), hot: HOT, body: RED, glints: [HOT, 0xffffff, RED] };
const SPARKS = [HOT, RED, CRIMSON];
/** The painted head faces right; tilted this much (radians, counter-clockwise) its open jaw roars upward (guide R). */
const HEAD_UP = 0.35;
const PIECES = ["sword", "eye", "slash", "guard", "demon", "burst"];

/** The impact on a card: white flash, shake, blade-ray flare, crimson sparks along the hit. */
const hit = (layer: Layer, at: Pt, back: Pt | null, k = 1): void => {
  const dir = hitDir(back, at);
  cardFlash(layer, at, 0xfff0ec);
  jolt(layer, at, 7 * k, dir);
  void flare(layer, ST, at, 220 * k);
  sparksOn(layer, at, dir, Math.round(7 * k), k, SPARKS);
  // a few droplets of light thrown on and falling
  for (let i = 0; i < 6 * k; i++) {
    const a = dir + (hash(i, at.x, Math.random()) - 0.5) * 1.2;
    emit(layer, polar(at, a, 20), { color: [RED, HOT], kind: "dot", life: [0.3, 0.45], size: [9, 3], alpha: 0.95, speed: [200, 380], angle: [a, a], gravity: -700, drag: 1 });
  }
  void twinkle(layer, at, 3, 60 * k, 0.35, 14, ST.glints);
};

/** The price: the demon eye opens on his card, crimson light is pulled up out of the card into it. Resolves when paid. */
const price = async (layer: Layer, at: Pt, secs: number, k = 1): Promise<void> => {
  const e = lit(layer, ST, "eye", 92 * k);
  const eyeAt = shift(at, 0, 26);
  void over(layer, secs, (t) => {
    if (t > 0.85) return;
    const x = at.x + (hash(t * 77, at.y) - 0.5) * 130;
    emit(layer, { x, y: at.y - 80 }, { color: [CRIMSON, RED, HOT], kind: "dot", life: [0.25, 0.35], size: [8, 2], alpha: 0.9, speed: [160, 260], angle: [angleOf({ x, y: at.y - 80 }, eyeAt), angleOf({ x, y: at.y - 80 }, eyeAt)] });
  });
  await over(layer, secs, (t) => {
    const open = ease.out(Math.min(1, t * 2));
    const beat = 1 + 0.12 * Math.max(0, Math.sin(t * Math.PI * 4)) * (1 - t);
    place(e, eyeAt, 0, beat, Math.min(1, t * 3), 0.5 * t, 0.15 + 0.85 * open * beat);
  });
  void over(layer, 0.25, (t) => place(e, eyeAt, 0, 1 + 0.1 * t, 1 - t, 0.6 * (1 - t), 1 - 0.8 * t)).then(() => dropLit(e));
};

/** A heal hop: crimson light flowing from the foe back into him, then rising into his card. Resolves on arrival. */
const drink = async (layer: Layer, h: Hop): Promise<void> => {
  await over(layer, 0.3, (t) => {
    if (t > 0.7) return;
    for (let i = 0; i < 2; i++) {
      const s = ease.inOut(Math.min(1, t + i * 0.1));
      const p = shift(mix(h.from, h.to, s), Math.sin(s * Math.PI) * 40 * (i ? -1 : 1), 0);
      emit(layer, p, { color: [RED, HOT], kind: "dot", life: [0.15, 0.25], size: [9, 2], alpha: 0.85 });
    }
  });
  healRise(layer, h.to, [HOT, RED, CRIMSON]);
};

/** Plays the hops after the main blow: damage hits, heals flow back, shields close. `at` = his slot. */
const restHops = async (ctx: VfxCtx, hops: Hop[], from: number): Promise<void> => {
  for (let i = from; i < hops.length; i++) {
    const h = hops[i];
    if (h.kind === "heal") await drink(ctx.layer, h);
    else if (h.kind === "shield") await guardClose(ctx.layer, h.to);
    else hit(ctx.layer, h.to, h.from, 0.8);
    ctx.onBeat?.(i);
  }
};

/** The first damage hop (the foe opposite) and its index; the gallery without hops aims at `to[0]`. */
const blowOf = (ctx: VfxCtx): { hops: Hop[]; i: number; to: Pt } => {
  const hops = hopsOf(ctx);
  const i = Math.max(0, hops.findIndex((h) => h.kind === "damage"));
  return { hops, i, to: hops[i]?.kind === "damage" ? hops[i].to : ctx.to[0] ?? polar(ctx.from, UP, 280) };
};

/** Basic: a short price flicker, one crimson crescent across the foe opposite, hit; then the lifesteal. */
const basic = async (ctx: VfxCtx): Promise<void> => {
  const { layer, from } = ctx;
  const { hops, i, to } = blowOf(ctx);
  void price(layer, from, 0.16, 0.7);
  const cut = lit(layer, ST, "slash", 190);
  const dir = angleOf(from, to);
  const rot = dir + Math.PI / 2 + 0.35;
  await wait(layer, 0.08);
  await over(layer, 0.12, (t) => place(cut, polar(polar(to, rot, 50 - 100 * ease.out(t)), dir, -10), rot, 0.7 + 0.35 * t, Math.min(1, t * 3), 0.6));
  if (hops[i]?.kind === "damage") {
    hit(layer, to, from, 0.75);
    ctx.onBeat?.(i);
  }
  void burnOut(layer, cut, 0.22, () => place(cut, polar(to, dir, -10), rot, 1.05, 1, 0), RED);
  await restHops(ctx, hops, i + 1);
  for (let j = 0; j < i; j++) ctx.onBeat?.(j);
  await wait(layer, 0.15);
};

/** P Blood Price: the eye opens and beats twice on his card; heal hops rise into him, damage hops hit. */
const bloodPrice = async (ctx: VfxCtx): Promise<void> => {
  const { layer, from } = ctx;
  await price(layer, from, 0.42, 1.15);
  void twinkle(layer, shift(from, 0, 26), 3, 50, 0.35, 12, ST.glints);
  const hops = ctx.hops ?? [];
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    if (h.kind === "damage") hit(layer, h.to, from, 0.7);
    else if (h.kind === "shield") await guardClose(layer, h.to);
    else healRise(layer, h.to, [HOT, RED, CRIMSON]);
    ctx.onBeat?.(i);
  }
  if (!hops.length) ctx.onBeat?.(0);
  await wait(layer, 0.2);
};

/** Q Crimson Cleave: the price, the greatsword forms pointing at the foe, quivers, thrusts in (the stab), a crescent cuts across. */
const cleave = async (ctx: VfxCtx): Promise<void> => {
  const { layer, from } = ctx;
  const { hops, i, to } = blowOf(ctx);
  const dir = angleOf(from, to);
  void charge(layer, ST, from, 0.3, 130);
  await price(layer, from, 0.3);
  const sword = lit(layer, ST, "sword", 190);
  const ready = polar(from, dir, 80);
  await over(layer, 0.24, (t) => {
    const q = t > 0.5 ? Math.sin(t * 95) * 2.5 : 0;
    placeTip(sword, polar(polar(ready, dir, -26 * ease.out(t)), dir + Math.PI / 2, q), dir, 0.6 + 0.4 * ease.out(t), Math.min(1, t * 3), 0.3 + 0.7 * t);
  });
  // the stab: straight and fast into the card centre
  const start = polar(ready, dir, -26);
  const tip = polar(to, dir, 18);
  await over(layer, 0.13, (t) => {
    const p = mix(start, tip, ease.in(t));
    placeTip(sword, p, dir, 1, 1, 0.8);
    emit(layer, polar(p, dir, -150), { color: [RED, HOT], kind: "blade", life: [0.1, 0.18], size: [70, 5], alpha: 0.6, rotation: dir, stretch: 2.6 });
  });
  const cut = lit(layer, ST, "slash", 200);
  if (hops[i]?.kind === "damage") {
    hit(layer, to, from, 1.1);
    ctx.onBeat?.(i);
  }
  void over(layer, 0.18, (t) => place(cut, to, dir + Math.PI / 2 + 0.3, 0.8 + 0.3 * ease.out(t), 1 - ramp(t, 0.6, 1), 1 - t)).then(() => dropLit(cut));
  void burnOut(layer, sword, 0.3, (t) => placeTip(sword, polar(tip, dir, -30 * ease.out(t)), dir, 1, 1, 0.5 * (1 - t)), RED);
  for (let j = 0; j < i; j++) ctx.onBeat?.(j);
  await restHops(ctx, hops, i + 1);
  await wait(layer, 0.2);
};

/** The crimson shield closes in front of a card (a shield hop): it shrinks onto the card with a hot rim, then fades. */
const guardClose = async (layer: Layer, at: Pt): Promise<void> => {
  const g = lit(layer, ST, "guard", 150);
  await over(layer, 0.22, (t) => {
    const f = ease.out(t);
    place(g, shift(at, 0, 6), 0, 1.6 - 0.6 * f, Math.min(1, t * 3), 0.4 + 0.6 * f);
  });
  cardFlash(layer, at, RED, 0.35, 0.18);
  void twinkle(layer, at, 4, 70, 0.4, 14, ST.glints);
  void wait(layer, 0.25).then(() => burnOut(layer, g, 0.35, () => place(g, shift(at, 0, 6), 0, 1, 1, 0), RED));
};

/** E Blood Guard: the price, the sword turns level across his card (the two-handed guard), the shield closes in front of it. */
const bloodGuard = async (ctx: VfxCtx): Promise<void> => {
  const { layer, from } = ctx;
  const hops = ctx.hops ?? [];
  await price(layer, from, 0.26);
  const sword = lit(layer, ST, "sword", 180);
  await over(layer, 0.24, (t) => {
    const f = ease.out(t);
    place(sword, shift(from, 0, -10 + 6 * f), -0.9 * (1 - f), 0.7 + 0.3 * f, Math.min(1, t * 3), 0.3 + 0.5 * f);
  });
  jolt(layer, from, 3, UP, 0.15);
  const si = hops.findIndex((h) => h.kind === "shield");
  await guardClose(layer, si >= 0 ? hops[si].to : from);
  hops.forEach((_, i) => ctx.onBeat?.(i));
  if (!hops.length) ctx.onBeat?.(0);
  void burnOut(layer, sword, 0.3, () => place(sword, shift(from, 0, -4), 0, 1, 1, 0), RED);
  await wait(layer, 0.25);
};

/** R Demon Rebirth: half his HP drained into the eye, the demon head rises out of his card and roars. */
const rebirth = async (ctx: VfxCtx): Promise<void> => {
  const { layer, from } = ctx;
  const p = ctx.palette;
  const k = ctx.power;
  void charge(layer, ST, from, 0.5, 170);
  await price(layer, from, 0.5, 1.3);
  const head = lit(layer, ST, "demon", 200);
  [head.rim, head.body, head.hot].forEach((x) => filled(x, "v"));
  const at = shift(from, 0, 40);
  // rises out of the card (revealed from the bottom), head thrown up
  await over(layer, 0.4, (t) => {
    const f = ease.out(t);
    [head.rim, head.body, head.hot].forEach((x) => reveal(x, 0, f));
    place(head, shift(at, 0, -30 * (1 - f)), HEAD_UP - 0.2 * (1 - f), 0.8 + 0.2 * f, 1, 0.3 + 0.4 * f);
    if (t < 0.9) emit(layer, shift(from, (hash(t * 60) - 0.5) * 140, -90), { color: [p.main, p.accent, p.core], kind: "blade", life: [0.25, 0.4], size: [40, 4], alpha: 0.8, speed: [260, 420], angle: [UP, UP], rotation: UP, stretch: 2.4 });
  });
  // the roar: shake, ray flare, light thrown up and out
  jolt(layer, from, 9, UP, 0.35);
  cardFlash(layer, from, 0xfff0ec, 0.7, 0.24);
  void flare(layer, ST, at, 260 * (1 + 0.3 * (k - 1)), 0.4);
  sparksOn(layer, shift(at, 0, 40), UP, 10, 1.1, SPARKS);
  void twinkle(layer, at, 6, 110, 0.6, 16, ST.glints);
  const hops = ctx.hops ?? [];
  hops.forEach((h, i) => {
    if (h.kind === "heal") healRise(layer, h.to, [HOT, RED, CRIMSON]);
    ctx.onBeat?.(i);
  });
  if (!hops.length) ctx.onBeat?.(0);
  await over(layer, 0.35, (t) => place(head, shift(at, 0, 6 * Math.sin(t * 40) * (1 - t)), HEAD_UP + 0.15 * ease.out(t), 1 + 0.12 * ease.out(t), 1, 1 - t));
  void burnOut(layer, head, 0.45, (t) => place(head, shift(at, 0, 14 * t), HEAD_UP + 0.15, 1.12 + 0.05 * t, 1, 0), RED);
  for (let i = 0; i < 12; i++) {
    const a = UP + (hash(i, 5) - 0.5) * 2.2;
    emit(layer, polar(at, a, 30), { color: [p.accent, p.main, p.core], kind: "dot", life: [0.5, 0.8], size: [8, 2], alpha: 0.8, speed: [120, 260], angle: [a, a], gravity: -200, drag: 1 });
  }
  await wait(layer, 0.25);
};

defineVariant("sangrath-v1", "sangrath", "Crimson price: demon eye price, greatsword stab, blood shield, roaring demon head (VFX.md 13, 15)", () => {
  preload(PIECES.map((n) => `${DIR}/${n}`));
  registerSkillVfx(basicKey("sangrath"), basic, "Đánh thường");
  registerSkillVfx(skillKey("sangrath", "p"), bloodPrice, "Nội tại (Blood Price)");
  registerSkillVfx(skillKey("sangrath", "q"), cleave, "Crimson Cleave (Q)");
  registerSkillVfx(skillKey("sangrath", "e"), bloodGuard, "Blood Guard (E)");
  registerSkillVfx(skillKey("sangrath", "r"), rebirth, "Demon Rebirth (R)");
});
