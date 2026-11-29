// VFX of Clasp, the Brass Golem (docs/heroes/clasp.md, palette: teal core + brass accent). Clean anime cel look: a round
// brass magnet clamp (the only thing he has: no chain, hook or fist), a teal tether of static, and stolen cards (cardShape).
// Icon sources (art/clasp/final): basic = the short zap of the clamp; Q = the clamp flying out and a card dragged back along
// its tether; E = the overloaded clamp snapping shut with a lightning star; R = the stored charge bursting over the whole row;
// P = brass plates clicking onto the body.
//
// basic_clasp : one thin tether + clamp ring on the opposite foe, a light zap (1 beat per hop). Short, <= 0.35 s.
// clasp_p     : Spare Parts. A brass plate drops in and clicks onto Clasp, a closing accent ring and rising motes
//               (a buff: no impact, no flash). <= 0.5 s.
// clasp_q     : Magnet Grab. Clamp flies to the chosen foe (damage beat on contact), then a card of the foe hand is yanked
//               along a teal tether into Clasp's hand. The pulled-back foe is moved by the caller (moveUnit). <= 0.9 s.
// clasp_e     : Overload Clamp (Quick). The clamp snaps onto the enemy caster (lightning star, one beat per hop, if any), then
//               the answered card is torn off the chain and flies into Clasp. The Quick ring, negated mark and stun mark are
//               drawn by the caller. <= 0.9 s.
// clasp_r     : Static Burst. A charge gathers on Clasp, a static dome sweeps the board, then one forked bolt per enemy hop
//               (one beat each, in engine order); two cards of the foe hand crackle apart (the discard). <= 2.0 s.
// clasp_steal : the steal itself (clamp to the foe hand, card dragged back), used as its own key for the preview.
import type { Graphics, Node } from "cc";
import { registerSkillVfx, basicKey, skillKey } from "../registry";
import { bent, burst, cardShape, dist, ease, emit, flash, fly, gather, lightning, mainOf, mix, motes, oppositeOf, over, polar, ring, rise, settle, shift, sparks, star, wait } from "../helpers";
import { bolt, canvas, charge, col, groundWave, impact, orb, softBeam } from "../kit";
import { angleOf, type Pt } from "../particles";
import { polyline, TAU, UP } from "../shape";
import type { Palette, VfxCtx } from "../types";

/** The round magnet clamp: a horseshoe of brass opening toward `dir`, teal poles, a near-white rim. */
const clampHead = (body: Graphics, glow: Graphics, at: Pt, dir: number, r: number, p: Palette, a = 1): void => {
  const gap = 0.75;
  const pts: Pt[] = [];
  for (let i = 0; i <= 14; i++) pts.push(polar(at, dir + gap + ((TAU - 2 * gap) * i) / 14, r));
  polyline(body, pts, r * 0.62, col(p.deep, a));
  polyline(body, pts, r * 0.4, col(p.accent, a));
  polyline(body, pts, Math.max(1.4, r * 0.08), col(p.core, a * 0.9));
  for (const tip of [pts[0], pts[pts.length - 1]]) {
    body.fillColor = col(p.main, a);
    body.circle(tip.x, tip.y, r * 0.3);
    body.fill();
    orb(glow, tip, p, r * 0.8, 0.7 * a);
  }
  body.fillColor = col(p.deep, a);
  body.circle(at.x, at.y, r * 0.22);
  body.fill();
};

/** The clamp flying out along a tether of static a -> b, resolves on contact. */
const fireClamp = async (layer: Node, a: Pt, b: Pt, p: Palette, secs: number, r: number): Promise<void> => {
  const body = canvas(layer, false);
  const glow = canvas(layer);
  const dir = angleOf(a, b);
  await over(layer, secs, (t) => {
    const head = mix(a, b, ease.out(t));
    body.g.clear();
    glow.g.clear();
    softBeam(glow.g, a, head, p, r * 0.9, 0.7);
    clampHead(body.g, glow.g, head, dir, r * (0.8 + 0.2 * t), p);
    if (Math.random() < 0.5) lightning(layer, a, head, [p.core, p.main], 1.2, 0.07, 8);
  });
  body.done();
  glow.done();
};

/** A card dragged along a bent path src -> dst by a teal tether of static; ends with a click-shut flash at dst. */
const dragCard = async (layer: Node, src: Pt, dst: Pt, p: Palette, secs: number, size = 30): Promise<void> => {
  const path = bent(src, dst, 40);
  const hold = shift(dst, 0, 34);
  await fly(
    layer,
    path,
    secs,
    (pt, t, dir) => {
      cardShape(layer, pt, dir + t * 5, size * (1 - 0.35 * t), [p.main, p.accent], 0.05, 0.95, [p.core]);
      if (Math.random() < 0.7) lightning(layer, hold, pt, [p.core, p.main], 1.2, 0.06, 7);
    },
    ease.inOut,
  );
  flash(layer, dst, [p.core], 20, 70, 0.14, 0.9);
  ring(layer, dst, [p.accent], 70, 18, 0.2, 0.8);
  motes(layer, dst, 6, [p.core, p.accent], [60, 170], { life: [0.2, 0.4], size: [6, 1] });
};

/** Where the foe's hand sits: above the foe row, over the lane of the main target. */
const handOf = (ctx: VfxCtx): Pt => {
  const t = mainOf(ctx);
  const row = ctx.rows.foe[2] ?? t;
  return { x: t.x, y: Math.max(row.y, t.y) + 250 };
};

/** The target a skill reaches: the first foe point, else the foe opposite the caster. */
const foeOf = (ctx: VfxCtx): Pt => (ctx.to[0] && dist(ctx.from, ctx.to[0]) > 20 ? ctx.to[0] : oppositeOf(ctx));

/** The damage hits in engine order (hops when present, else one per target). */
const hitsOf = (ctx: VfxCtx): { from: Pt; to: Pt }[] => {
  const dmg = ctx.hops?.filter((h) => h.kind === "damage") ?? [];
  return dmg.length ? dmg : ctx.to.map((to) => ({ from: ctx.from, to }));
};

// ---- basic ----
registerSkillVfx(basicKey("clasp"), async (ctx) => {
  const p = ctx.palette;
  const hits = hitsOf(ctx);
  const list = hits.length ? hits : [{ from: ctx.from, to: foeOf(ctx) }];
  for (let i = 0; i < list.length; i++) {
    const h = list[i];
    emit(ctx.layer, h.from, { color: [p.core], kind: "glow", life: [0.1, 0.1], size: [20, 60], alpha: 0.9 });
    await bolt(ctx.layer, h.from, h.to, p, 0.17, 7);
    impact(ctx.layer, h.to, p, 0.7, h.from);
    ring(ctx.layer, h.to, [p.accent], 14, 70, 0.2, 0.8);
    ctx.onBeat?.(i);
  }
  await settle(ctx.layer, 0.2);
});

// ---- P: Spare Parts ----
registerSkillVfx(skillKey("clasp", "p"), async (ctx) => {
  const p = ctx.palette;
  const at = ctx.from;
  const start = shift(at, 24, 130);
  const body = canvas(ctx.layer, false);
  const glow = canvas(ctx.layer);
  // A brass plate (hexagon with a hub) drops onto the golem.
  await over(ctx.layer, 0.22, (t) => {
    const u = ease.in(t);
    const c = mix(start, shift(at, 0, 6), u);
    body.g.clear();
    glow.g.clear();
    const r = 15 * (1 - 0.25 * u);
    const rot = t * 3;
    const pts: Pt[] = [];
    for (let i = 0; i <= 6; i++) pts.push(polar(c, rot + (i * TAU) / 6, r));
    body.g.fillColor = col(p.deep, 0.95);
    body.g.moveTo(pts[0].x, pts[0].y);
    for (const q of pts) body.g.lineTo(q.x, q.y);
    body.g.close();
    body.g.fill();
    polyline(body.g, pts, 3, col(p.accent, 1));
    polyline(body.g, pts, 1.2, col(p.core, 0.9));
    body.g.fillColor = col(p.main, 1);
    body.g.circle(c.x, c.y, r * 0.3);
    body.g.fill();
    orb(glow.g, c, p, r * 1.6, 0.5);
  });
  body.done();
  glow.done();
  ring(ctx.layer, at, [p.accent], 130, 40, 0.3, 0.85);
  flash(ctx.layer, at, [p.main], 60, 130, 0.3, 0.45);
  motes(ctx.layer, shift(at, 0, 10), 8, [p.core, p.accent, p.main], [40, 120], { angle: [UP - 0.9, UP + 0.9], life: [0.3, 0.5], size: [6, 1] });
  void rise(ctx.layer, at, 70, 0.25, 20, [p.core, p.accent]);
  await settle(ctx.layer, 0.3);
});

// ---- Q / steal ----
const steal = async (ctx: VfxCtx, hit: boolean): Promise<void> => {
  const p = ctx.palette;
  const hand = handOf(ctx);
  const target = foeOf(ctx);
  await charge(ctx.layer, ctx.from, p, 0.14, 46);
  if (hit) {
    await fireClamp(ctx.layer, ctx.from, target, p, 0.22, 17);
    const hits = hitsOf(ctx);
    const list = hits.length ? hits : [{ from: ctx.from, to: target }];
    for (let i = 0; i < list.length; i++) {
      impact(ctx.layer, list[i].to, p, 0.9, ctx.from);
      ctx.onBeat?.(i);
    }
  } else {
    await fireClamp(ctx.layer, ctx.from, hand, p, 0.24, 17);
    flash(ctx.layer, hand, [p.core], 20, 80, 0.14, 0.9);
  }
  await dragCard(ctx.layer, hand, ctx.from, p, 0.32);
  await settle(ctx.layer, 0.3);
};
registerSkillVfx(skillKey("clasp", "q"), (ctx) => steal(ctx, true));
registerSkillVfx("clasp_steal", (ctx) => steal(ctx, false), "Cướp lá");

// ---- E: Overload Clamp ----
registerSkillVfx(skillKey("clasp", "e"), async (ctx) => {
  const p = ctx.palette;
  const target = foeOf(ctx);
  flash(ctx.layer, ctx.from, [p.main], 40, 120, 0.2, 0.6);
  await charge(ctx.layer, ctx.from, p, 0.1, 40);
  await fireClamp(ctx.layer, ctx.from, target, p, 0.18, 18);
  // Overload: a four-point star, a hard ring, forked static around the snapped clamp.
  flash(ctx.layer, target, [p.core], 40, 150, 0.16, 1);
  star(ctx.layer, target, 54, [p.core, p.accent], 0.22, 0.4);
  ring(ctx.layer, target, [p.main], 20, 190, 0.3, 0.9);
  for (let i = 0; i < 4; i++) lightning(ctx.layer, target, polar(target, (i * TAU) / 4 + 0.6, 70), [p.core, p.main], 1.4, 0.16, 10);
  const back = angleOf(target, ctx.from);
  sparks(ctx.layer, target, 12, [p.core, p.accent, p.main], [220, 520], { angle: [back - 1.3, back + 1.3] });
  const beats = ctx.hops?.length ?? 0;
  for (let i = 0; i < beats; i++) ctx.onBeat?.(i);
  // The answered card is torn off the chain and flies into Clasp's hand.
  await dragCard(ctx.layer, shift(target, 0, 20), ctx.from, p, 0.3, 34);
  await settle(ctx.layer, 0.3);
});

// ---- R: Static Burst ----
registerSkillVfx(skillKey("clasp", "r"), async (ctx) => {
  const p = ctx.palette;
  const k = ctx.power;
  const hits = hitsOf(ctx);
  const at = ctx.from;
  void gather(ctx.layer, at, 120, 0.28, 90, { color: [p.core, p.accent, p.main] });
  await charge(ctx.layer, at, p, 0.28, 70 * k);
  // The static dome sweeps the whole board: two ground waves and a bright flash.
  groundWave(ctx.layer, shift(at, 0, 70), p, 330, 0.5, 0.5);
  groundWave(ctx.layer, shift(at, 0, 70), p, 240, 0.4, 0.5);
  flash(ctx.layer, at, [p.core], 80, 260, 0.2, 0.9);
  void burst(ctx.layer, at, 22, { color: [p.core, p.accent, p.main], kind: "dot", life: [0.3, 0.6], size: [8, 2], alpha: 1, speed: [120, 380], drag: 1.6 });
  for (let i = 0; i < hits.length; i++) {
    const h = hits[i];
    await over(ctx.layer, 0.1, () => {
      lightning(ctx.layer, h.from, h.to, [p.core, p.main], 2.2, 0.1, 22);
      lightning(ctx.layer, h.from, h.to, [p.accent], 1.4, 0.08, 30);
    });
    impact(ctx.layer, h.to, p, k * 0.75, h.from);
    star(ctx.layer, h.to, 44, [p.core, p.accent], 0.2, 0.3);
    ctx.onBeat?.(i);
  }
  // The discard: two cards of the foe hand crackle apart (runs in the background).
  const hand = handOf(ctx);
  void (async () => {
    for (let c = 0; c < 2; c++) {
      const cp = shift(hand, (c - 0.5) * 70, 0);
      await over(ctx.layer, 0.16, (t) => {
        cardShape(ctx.layer, cp, (c ? 0.2 : -0.2) + t * 1.5, 30 * (1 - 0.4 * t), [p.main, p.deep], 0.04, 1 - t, [p.core]);
      });
      flash(ctx.layer, cp, [p.core], 20, 80, 0.14, 0.9);
      sparks(ctx.layer, cp, 8, [p.core, p.accent, p.main], [120, 320]);
    }
  })();
  await wait(ctx.layer, 0.2);
  await settle(ctx.layer, 0.3);
});
