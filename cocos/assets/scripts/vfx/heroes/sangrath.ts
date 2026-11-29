// VFX of sangrath (Blood Blade): clean cel anime, crimson body, near-white core, a drop of blood as the recurring motif.
// Icons used: art/sangrath/final/*.png. The sword itself is never drawn: only the crescent it leaves, and blood.
//   basic_sangrath: melee, one blood-red crescent cut on the opposite foe (a drop leaves the caster: the basic hit pays blood);
//                   lifesteal heal hops show red motes rising.
//   sangrath_p:     Blood Price: a heartbeat pulse on the caster's own card, drops falling, embers rising (lower HP = stronger).
//   sangrath_q:     Crimson Cleave: pay blood (drops + ring closing), one crescent flies to the opposite foe, cut, impact.
//   sangrath_e:     Blood Guard: a heavier double cross cut on the one targeting him, then a ring closing round the caster (the shield).
//   sangrath_r:     Demon Rebirth: blood pulled in and spilled, a dark-red column, spikes round the slot, two red eye slits; self only.
// Every hop is one beat in engine order: damage = crescent + impact, heal = rising motes, shield = a ring closing (never impact).
import { registerSkillVfx, basicKey, skillKey } from "../registry";
import { canvas, col, impact, orb } from "../kit";
import { paletteOf } from "../palettes";
import { angleOf, drops, ease, flash, gather, meleeSlash, mix, motes, over, polar, ring, rise, shift, smoke, sparks, spikes, UP, wait, TAU, column, vortex } from "../helpers";
import { polyline, taper } from "../shape";
import type { Hop, Palette, Pt, VfxCtx } from "../types";

/** The hops of this play: the engine's, else one damage hop per target. */
const hopsOf = (ctx: VfxCtx): Hop[] => ctx.hops ?? ctx.to.map((to) => ({ from: ctx.from, to, kind: "damage" as const }));

/** The blood the hero pays (not damage): drops falling off the card and a small ring closing in. */
const pay = (ctx: VfxCtx, p: Palette, k = 1): void => {
  const at = ctx.from;
  ring(ctx.layer, at, [p.accent], 130 * k, 40, 0.2, 0.7);
  drops(ctx.layer, shift(at, 0, -20), Math.round(7 * k), [p.main, p.deep], { size: [8, 3], speed: [60, 220] });
  flash(ctx.layer, at, [p.deep], 90 * k, 150 * k, 0.22, 0.5, false);
};

/** A crescent of blood flying a -> b in `secs`: dark body, bright body, thin white core and rim. Resolves on contact. */
const crescent = async (layer: VfxCtx["layer"], a: Pt, b: Pt, p: Palette, secs: number, size: number): Promise<void> => {
  const body = canvas(layer, false);
  const glow = canvas(layer, true);
  const dir = angleOf(a, b);
  await over(layer, secs, (t) => {
    const u = ease.in(t);
    const head = mix(a, b, u);
    const c = polar(head, dir, -size * 0.55);
    const arcPts = (r: number, span: number): Pt[] => {
      const out: Pt[] = [];
      for (let i = 0; i <= 10; i++) out.push(polar(c, dir + (i / 10 - 0.5) * span, r));
      return out;
    };
    body.g.clear();
    glow.g.clear();
    taper(body.g, arcPts(size, 2.1), 14, 14, col(p.deep, 0.85));
    taper(body.g, arcPts(size, 2.0), 9, 9, col(p.main, 0.95));
    taper(glow.g, arcPts(size, 1.9), 22, 22, col(p.main, 0.18));
    polyline(glow.g, arcPts(size, 1.9), 3, col(p.accent, 0.9));
    polyline(glow.g, arcPts(size, 1.7), 1.5, col(p.core, 1));
    motes(layer, polar(head, dir + Math.PI, 6), 1, [p.main, p.accent], [10, 50], { angle: [0, TAU], life: [0.15, 0.3] });
  });
  body.done();
  glow.done();
};

/** Heal hop: red motes rise on the healed unit and a soft aura, no flash, nothing thrown. */
const healFx = (ctx: VfxCtx, h: Hop, p: Palette): void => {
  void rise(ctx.layer, shift(h.to, 0, -50), 80, 0.3, 40, [p.accent, p.main, p.core], { size: [9, 2] });
  flash(ctx.layer, h.to, [p.main], 60, 150, 0.35, 0.35);
};

/** Shield hop: one ring closing from large to small round the card, accent coloured. */
const shieldFx = (ctx: VfxCtx, h: Hop, p: Palette): void => {
  ring(ctx.layer, h.to, [p.accent], 220, 70, 0.3, 0.95);
  ring(ctx.layer, h.to, [p.core], 160, 60, 0.26, 0.7);
  flash(ctx.layer, h.to, [p.main], 70, 140, 0.3, 0.4);
};

/** Plays every hop in engine order with `hit` for damage; one onBeat per hop on the contact frame. */
const run = async (ctx: VfxCtx, hit: (h: Hop, i: number) => Promise<void>): Promise<void> => {
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    if (h.kind === "heal") healFx(ctx, h, ctx.palette);
    else if (h.kind === "shield") shieldFx(ctx, h, ctx.palette);
    else await hit(h, i);
    ctx.onBeat?.(i);
  }
};

registerSkillVfx(basicKey("sangrath"), async (ctx) => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  if (hops.some((h) => h.kind === "damage")) ring(ctx.layer, ctx.from, [p.accent], 100, 36, 0.14, 0.5);
  await run(ctx, async (h) => {
    const dir = angleOf(h.from, h.to);
    await meleeSlash(ctx.layer, h.to, dir, [p.main, p.accent], 1, p.core);
    flash(ctx.layer, h.to, [p.core], 30, 90, 0.14, 0.9);
    sparks(ctx.layer, h.to, 5, [p.core, p.accent], [140, 320], { angle: [dir - 0.9, dir + 0.9] });
    drops(ctx.layer, h.to, 3, [p.main, p.deep], { size: [7, 3] });
  });
});

registerSkillVfx(skillKey("sangrath", "p"), async (ctx) => {
  const p = ctx.palette;
  const at = ctx.from;
  ring(ctx.layer, at, [p.main], 70, 200, 0.4, 0.8);
  ring(ctx.layer, at, [p.accent], 50, 150, 0.3, 0.7);
  flash(ctx.layer, at, [p.main], 90, 190, 0.4, 0.45);
  drops(ctx.layer, shift(at, 0, 10), 6, [p.main, p.deep], { size: [8, 3] });
  void rise(ctx.layer, shift(at, 0, -60), 90, 0.3, 36, [p.accent, p.main], { size: [8, 2] });
  await wait(ctx.layer, 0.25);
  await run(ctx, async () => {});
});

registerSkillVfx(skillKey("sangrath", "q"), async (ctx) => {
  const p = ctx.palette;
  pay(ctx, p);
  await gather(ctx.layer, ctx.from, 90, 0.16, 70, { color: [p.accent, p.main, p.core] });
  await run(ctx, async (h) => {
    await crescent(ctx.layer, polar(h.from, angleOf(h.from, h.to), 40), h.to, p, 0.26, 62);
    const dir = angleOf(h.from, h.to);
    impact(ctx.layer, h.to, p, 1, h.from);
    void meleeSlash(ctx.layer, h.to, dir, [p.main, p.accent], 1, p.core);
    drops(ctx.layer, h.to, 5, [p.main, p.deep], { size: [8, 3] });
  });
  await wait(ctx.layer, 0.1);
});

registerSkillVfx(skillKey("sangrath", "e"), async (ctx) => {
  const p = ctx.palette;
  pay(ctx, p, 1.1);
  await gather(ctx.layer, ctx.from, 100, 0.16, 80, { color: [p.accent, p.main, p.core] });
  await run(ctx, async (h) => {
    const dir = angleOf(h.from, h.to);
    await crescent(ctx.layer, polar(h.from, dir, 40), h.to, p, 0.24, 72);
    impact(ctx.layer, h.to, p, 1.25, h.from);
    await meleeSlash(ctx.layer, h.to, dir, [p.main, p.accent], 2, p.core);
    drops(ctx.layer, h.to, 6, [p.main, p.deep], { size: [9, 3] });
  });
  await wait(ctx.layer, 0.08);
});

registerSkillVfx(skillKey("sangrath", "r"), async (ctx) => {
  const p = paletteOf("sangrath", "demon");
  const at = ctx.from;
  const L = ctx.layer;
  // pay half the blood: drops spill, then everything is drawn in
  drops(L, shift(at, 0, 10), 12, [p.main, p.deep], { size: [10, 4] });
  ring(L, at, [p.accent], 260, 60, 0.28, 0.9);
  await vortex(L, at, 160, 0.26, 120, [p.accent, p.main, p.core]);
  // eruption: dark column, spikes round the slot, bloom
  flash(L, at, [p.core], 80, 260, 0.2, 0.9);
  flash(L, at, [p.main], 160, 360, 0.55, 0.6);
  flash(L, at, [p.deep], 200, 300, 0.7, 0.65, false);
  ring(L, at, [p.accent], 40, 340, 0.45, 0.9);
  ring(L, at, [p.main], 40, 280, 0.55, 0.6);
  spikes(L, shift(at, 0, -70), 10, 95, 28, [p.deep, p.main], 120 * Math.min(1.2, ctx.power / 1.3), 0.7);
  void column(L, shift(at, 0, 220), [p.main, p.deep, p.accent], 220, 90, 0.35);
  void rise(L, shift(at, 0, -60), 150, 0.6, 70, [p.accent, p.main, p.deep], { size: [12, 3], life: [0.5, 0.9] });
  smoke(L, shift(at, 0, -40), 6, [p.deep, p.main], 60, 110, { alpha: 0.4 });
  // two red eye slits on the card, a short flare
  const c = canvas(L, true);
  await over(L, 0.5, (t) => {
    const a = Math.sin(Math.min(1, t * 1.6) * Math.PI) ** 0.6;
    c.g.clear();
    for (const sx of [-18, 18]) {
      const e = shift(at, sx, 50);
      orb(c.g, e, p, 16 * a + 2, a);
      polyline(c.g, [shift(e, -14 * a, 3), shift(e, 14 * a, -3)], 2, col(p.core, a));
    }
  });
  c.done();
  sparks(L, at, 10, [p.core, p.accent], [200, 420], { angle: [UP - 1.3, UP + 1.3] });
  motes(L, at, 8, p.dust ?? [p.main], [60, 160], { angle: [UP - 0.9, UP + 0.9], life: [0.4, 0.8] });
  ctx.hops?.forEach((_, i) => ctx.onBeat?.(i));
  if (!ctx.hops?.length) ctx.onBeat?.(0);
  await wait(L, 0.1);
});
